/* =====================================================================
 * services/audio.js – Procedural music & sound effects (Web Audio API)
 * ---------------------------------------------------------------------
 * No audio files are needed: every sound is synthesised in the browser.
 * Music: a generative pentatonic "bamboo flute & guzheng" loop per world.
 * SFX are triggered by EventBus events (see bindEvents) – the game engine
 * never calls the audio module directly.
 * Browsers only allow audio after a user gesture, so unlock() is called
 * from the first click / key press.
 * ===================================================================== */

const AudioManager = (() => {
  const SETTINGS_KEY = "pba_settings";
  const settings = Object.assign({ music: true, sfx: true }, LocalStore.get(SETTINGS_KEY, {}));

  let ctx = null, master = null, musicBus = null, sfxBus = null, reverb = null, noiseBuf = null;
  let schedulerId = null, currentTrack = null, nextNoteTime = 0, step = 0, rngState = 1;

  /* Music definitions: root MIDI note, tempo, scale (semitones), chord degrees per bar */
  const TRACKS = {
    title:     { bpm: 92,  root: 57, scale: [0, 2, 4, 7, 9],  chords: [0, 3, 4, 2], density: 0.55, perc: 0.5 },
    forest:    { bpm: 108, root: 60, scale: [0, 2, 4, 7, 9],  chords: [0, 4, 3, 4], density: 0.65, perc: 1 },
    valley:    { bpm: 96,  root: 57, scale: [0, 3, 5, 7, 10], chords: [0, 3, 4, 1], density: 0.6,  perc: 0.8 },
    secret:    { bpm: 116, root: 62, scale: [0, 2, 4, 7, 9],  chords: [0, 2, 3, 4], density: 0.75, perc: 1 },
    challenge: { bpm: 84,  root: 55, scale: [0, 3, 5, 7, 10], chords: [0, 0, 3, 4], density: 0.35, perc: 0.4, tick: true }
  };

  const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const rand = () => { rngState = (rngState * 16807) % 2147483647; return (rngState - 1) / 2147483646; };

  function ensureContext() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = settings.music ? 0.32 : 0; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = settings.sfx ? 0.6 : 0; sfxBus.connect(master);

    // Simple generated reverb impulse for a "forest" ambience.
    reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.2;
    const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = impulse.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    reverb.buffer = impulse;
    const revGain = ctx.createGain(); revGain.gain.value = 0.35;
    reverb.connect(revGain); revGain.connect(master);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    return ctx;
  }

  /* ---------- Low-level voices ---------- */
  function tone({ freq, type = "sine", start, dur = 0.2, vol = 0.3, attack = 0.005, bus, glideTo, rev = 0.25, detune = 0, filter }) {
    if (!ctx) return;
    const t = start ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.detune.value = detune;
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, glideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (filter) {
      const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = filter;
      osc.connect(f); node = f;
    }
    node.connect(g);
    g.connect(bus || sfxBus);
    if (rev > 0 && reverb) { const s = ctx.createGain(); s.gain.value = rev; g.connect(s); s.connect(reverb); }
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  function noise({ start, dur = 0.2, vol = 0.3, freq = 1200, q = 0.8, type = "bandpass", sweepTo, bus }) {
    if (!ctx) return;
    const t = start ?? ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(bus || sfxBus);
    src.start(t); src.stop(t + dur + 0.05);
  }

  /* ---------- Generative music scheduler ---------- */
  function scaleNote(track, degree, octave = 0) {
    const s = track.scale;
    const idx = ((degree % s.length) + s.length) % s.length;
    const oct = Math.floor(degree / s.length) + octave;
    return track.root + s[idx] + 12 * oct;
  }

  let melodyDegree = 4;
  function scheduleStep(track, t) {
    const sixteenth = 60 / track.bpm / 4;
    const bar = Math.floor(step / 16);
    const inBar = step % 16;
    const chordDeg = track.chords[bar % track.chords.length];

    if (inBar === 0) {
      // Pad chord (root, third-ish, fifth-ish of the pentatonic chord)
      [0, 2, 4].forEach((o, i) => {
        tone({ freq: midiToHz(scaleNote(track, chordDeg + o, -1)), type: "triangle", start: t, dur: sixteenth * 16, vol: 0.05, attack: 0.6, bus: musicBus, rev: 0.6, detune: i * 6 - 6, filter: 1400 });
      });
      tone({ freq: midiToHz(scaleNote(track, chordDeg, -2)), type: "sine", start: t, dur: sixteenth * 7, vol: 0.16, attack: 0.02, bus: musicBus, rev: 0.1 });
    }
    if (inBar === 8) tone({ freq: midiToHz(scaleNote(track, chordDeg, -2)), type: "sine", start: t, dur: sixteenth * 7, vol: 0.13, attack: 0.02, bus: musicBus, rev: 0.1 });

    // Guzheng-like pluck melody on 8th notes
    if (inBar % 2 === 0 && rand() < track.density) {
      melodyDegree += Math.round((rand() - 0.5) * 4);
      melodyDegree = Math.max(0, Math.min(9, melodyDegree));
      const f = midiToHz(scaleNote(track, melodyDegree, 1));
      tone({ freq: f * 1.02, glideTo: f, type: "triangle", start: t, dur: sixteenth * 5, vol: 0.12, attack: 0.004, bus: musicBus, rev: 0.45 });
      tone({ freq: f * 2, type: "sine", start: t, dur: sixteenth * 2, vol: 0.025, attack: 0.002, bus: musicBus, rev: 0.4 });
    }
    // Soft bamboo flute long note occasionally
    if (inBar === 4 && rand() < 0.35) {
      const f = midiToHz(scaleNote(track, chordDeg + 4, 1));
      tone({ freq: f, type: "sine", start: t, dur: sixteenth * 10, vol: 0.05, attack: 0.25, bus: musicBus, rev: 0.7 });
    }
    // Percussion: woodblock + shaker
    if (track.perc > 0) {
      if (inBar % 4 === 2) tone({ freq: 1200, type: "sine", start: t, dur: 0.05, vol: 0.06 * track.perc, bus: musicBus, rev: 0.15 });
      if (inBar % 8 === 0) tone({ freq: 140, glideTo: 60, type: "sine", start: t, dur: 0.18, vol: 0.18 * track.perc, bus: musicBus, rev: 0 });
      if (inBar % 2 === 1) noise({ start: t, dur: 0.04, vol: 0.025 * track.perc, freq: 7000, type: "highpass", bus: musicBus });
    }
    if (track.tick && inBar % 4 === 0) tone({ freq: 2000, type: "square", start: t, dur: 0.02, vol: 0.02, bus: musicBus, rev: 0 });
  }

  function scheduler() {
    if (!ctx || !currentTrack) return;
    const track = TRACKS[currentTrack];
    const sixteenth = 60 / track.bpm / 4;
    while (nextNoteTime < ctx.currentTime + 0.15) {
      scheduleStep(track, nextNoteTime);
      nextNoteTime += sixteenth;
      step++;
    }
  }

  /* ---------- Sound effect library ---------- */
  const SFX = {
    click:    () => tone({ freq: 880, type: "sine", dur: 0.06, vol: 0.12, rev: 0 }),
    collect:  () => { const t = ctx.currentTime; tone({ freq: 1318, type: "triangle", start: t, dur: 0.1, vol: 0.18 }); tone({ freq: 1975, type: "triangle", start: t + 0.06, dur: 0.16, vol: 0.16 }); },
    golden:   () => { const t = ctx.currentTime; [1046, 1318, 1568, 2093].forEach((f, i) => tone({ freq: f, type: "triangle", start: t + i * 0.05, dur: 0.25, vol: 0.16 })); },
    crystal:  () => { const t = ctx.currentTime; [1568, 2349, 3136].forEach((f, i) => tone({ freq: f, type: "sine", start: t + i * 0.04, dur: 0.4, vol: 0.12, rev: 0.6 })); },
    jump:     () => tone({ freq: 320, glideTo: 640, type: "sine", dur: 0.14, vol: 0.14, rev: 0.05 }),
    doubleJump: () => { tone({ freq: 520, glideTo: 1040, type: "triangle", dur: 0.16, vol: 0.12 }); noise({ dur: 0.12, vol: 0.06, freq: 3000 }); },
    land:     () => tone({ freq: 140, glideTo: 70, type: "sine", dur: 0.08, vol: 0.12, rev: 0 }),
    bomb:     () => { noise({ dur: 0.6, vol: 0.5, freq: 1800, sweepTo: 120, type: "lowpass", q: 0.5 }); tone({ freq: 130, glideTo: 35, type: "sine", dur: 0.5, vol: 0.4, rev: 0.3 }); },
    hurt:     () => tone({ freq: 420, glideTo: 140, type: "square", dur: 0.28, vol: 0.08, filter: 1800 }),
    correct:  () => { const t = ctx.currentTime; [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, type: "triangle", start: t + i * 0.08, dur: 0.35, vol: 0.18 })); },
    wrong:    () => { const t = ctx.currentTime; tone({ freq: 311, type: "sawtooth", start: t, dur: 0.18, vol: 0.07, filter: 1200 }); tone({ freq: 233, type: "sawtooth", start: t + 0.16, dur: 0.3, vol: 0.07, filter: 1000 }); },
    defuse:   () => { noise({ dur: 0.35, vol: 0.12, freq: 4000, sweepTo: 600 }); SFX.correct(); },
    checkpoint: () => { const t = ctx.currentTime; tone({ freq: 1568, type: "sine", start: t, dur: 0.6, vol: 0.14, rev: 0.6 }); tone({ freq: 2093, type: "sine", start: t + 0.1, dur: 0.7, vol: 0.1, rev: 0.6 }); },
    blocked:  () => tone({ freq: 160, type: "square", dur: 0.22, vol: 0.06, filter: 600 }),
    fall:     () => tone({ freq: 600, glideTo: 80, type: "triangle", dur: 0.6, vol: 0.15 }),
    apiRequest: () => tone({ freq: 1760, type: "sine", dur: 0.05, vol: 0.06, rev: 0 }),
    apiOk:    () => { const t = ctx.currentTime; tone({ freq: 1760, type: "sine", start: t, dur: 0.06, vol: 0.07 }); tone({ freq: 2349, type: "sine", start: t + 0.07, dur: 0.08, vol: 0.07 }); },
    unlock:   () => {
      const t = ctx.currentTime;
      noise({ start: t, dur: 0.25, vol: 0.2, freq: 5000, type: "highpass" });
      [523, 784, 1046, 1318, 1568, 2093].forEach((f, i) => tone({ freq: f, type: "sine", start: t + 0.2 + i * 0.07, dur: 1.4, vol: 0.12, rev: 0.8 }));
    },
    levelComplete: () => {
      const t = ctx.currentTime;
      [[659, 0], [784, 0.12], [880, 0.24], [1046, 0.4], [880, 0.56], [1046, 0.68], [1318, 0.84]].forEach(([f, d]) => tone({ freq: f, type: "triangle", start: t + d, dur: 0.3, vol: 0.17, rev: 0.4 }));
    },
    victory: () => {
      const t = ctx.currentTime;
      [[523, 0], [659, 0.15], [784, 0.3], [1046, 0.45], [784, 0.7], [1046, 0.85], [1318, 1.0], [1568, 1.25]].forEach(([f, d]) => {
        tone({ freq: f, type: "triangle", start: t + d, dur: 0.5, vol: 0.18, rev: 0.6 });
        tone({ freq: f / 2, type: "sine", start: t + d, dur: 0.5, vol: 0.1, rev: 0.3 });
      });
    }
  };

  /* ---------- Public API ---------- */
  return {
    settings,

    /** Must be called from a user gesture. Safe to call repeatedly. */
    unlock() {
      if (!ensureContext()) return;
      if (ctx.state === "suspended") ctx.resume();
    },

    playTrack(name) {
      if (!TRACKS[name] || currentTrack === name) return;
      currentTrack = name;
      if (!ctx) return; // will start after unlock()
      step = 0; rngState = name.length * 7919;
      nextNoteTime = ctx.currentTime + 0.1;
      if (!schedulerId) schedulerId = setInterval(scheduler, 25);
    },

    /** Called after unlock() to start the track that was requested before audio was allowed. */
    resumeTrack() {
      if (!ctx || !currentTrack) return;
      const t = currentTrack; currentTrack = null; this.playTrack(t);
    },

    stopMusic() {
      currentTrack = null;
      if (schedulerId) { clearInterval(schedulerId); schedulerId = null; }
    },

    sfx(name) {
      if (!ctx || !settings.sfx || !SFX[name]) return;
      try { SFX[name](); } catch (e) { /* never let audio break the game */ }
    },

    setMusic(on) {
      settings.music = on;
      LocalStore.set(SETTINGS_KEY, settings);
      if (musicBus) musicBus.gain.setTargetAtTime(on ? 0.32 : 0, ctx.currentTime, 0.15);
      Bus.emit("settings:changed", { ...settings });
    },
    setSfx(on) {
      settings.sfx = on;
      LocalStore.set(SETTINGS_KEY, settings);
      if (sfxBus) sfxBus.gain.setTargetAtTime(on ? 0.6 : 0, ctx.currentTime, 0.05);
      Bus.emit("settings:changed", { ...settings });
    },
    toggleMusic() { this.setMusic(!settings.music); },
    toggleSfx() { this.setSfx(!settings.sfx); },

    /** Event-driven SFX: the audio layer reacts to game events. */
    bindEvents() {
      Bus.on("game:itemCollected", (e) => this.sfx(e.type === "golden" ? "golden" : e.type === "crystal" ? "crystal" : "collect"));
      Bus.on("game:jump", (e) => this.sfx(e.double ? "doubleJump" : "jump"));
      Bus.on("game:land", () => this.sfx("land"));
      Bus.on("game:bombHit", () => this.sfx("bomb"));
      Bus.on("game:lifeLost", () => this.sfx("hurt"));
      Bus.on("game:fell", () => this.sfx("fall"));
      Bus.on("game:checkpoint", () => this.sfx("checkpoint"));
      Bus.on("game:gateBlocked", () => this.sfx("blocked"));
      Bus.on("api:requested", () => this.sfx("apiRequest"));
      Bus.on("api:resolved", () => this.sfx("apiOk"));
      Bus.on("challenge:answer", (e) => this.sfx(e.correct ? "correct" : "wrong"));
      Bus.on("location:unlockAnimation", () => this.sfx("unlock"));
      Bus.on("level:completed", () => this.sfx("levelComplete"));
      Bus.on("game:finished", () => this.sfx("victory"));
      Bus.on("ui:click", () => this.sfx("click"));
    }
  };
})();
