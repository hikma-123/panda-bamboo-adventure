/* =====================================================================
 * game/environment.js – World art: parallax backdrops, terrain, props
 * ---------------------------------------------------------------------
 * Every world is drawn procedurally with layered parallax (sky → mountains
 * → far bamboo → mid bamboo → play layer → foreground bamboo), atmospheric
 * fog between layers, light rays and ambient particles. That layering is
 * what gives the 2D canvas its "3D" depth.
 * ===================================================================== */

// roundRect polyfill (kept from the original game) for older browsers
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const rad = Math.min(typeof r === "number" ? r : (r?.[0] ?? 0), w / 2, h / 2);
    this.moveTo(x + rad, y);
    this.arcTo(x + w, y, x + w, y + h, rad);
    this.arcTo(x + w, y + h, x, y + h, rad);
    this.arcTo(x, y + h, x, y, rad);
    this.arcTo(x, y, x + w, y, rad);
    this.closePath();
    return this;
  };
}

const THEMES = {
  forest: {
    sky: ["#3f8f9a", "#9fd6c0", "#f8eec0"],
    sun: { x: 0.8, y: 0.17, r: 46, core: "#fffbe6", glow: "255, 236, 170" },
    rays: "255, 244, 200",
    mountains: [
      { base: 420, amp: 150, color: "#9cc9b6", p: 0.05, f: 0.0019, seed: 1 },
      { base: 495, amp: 120, color: "#6aa892", p: 0.11, f: 0.003, seed: 2 }
    ],
    fog: "228, 246, 226",
    bambooFar: { pal: ["#88c096", "#b7e2b2", "#6aa37a", "rgba(235,255,235,0.4)"], p: 0.24, spacing: 62, w: [8, 13], alpha: 0.6, base: 575 },
    bambooMid: { pal: ["#3f8f4f", "#86d67a", "#2a6a39", "rgba(225,255,205,0.45)"], p: 0.5, spacing: 108, w: [14, 22], alpha: 1, base: 600 },
    bambooNear: { pal: ["#173f28", "#2f6f43", "#0b2618", "rgba(200,255,200,0.12)"], p: 1.4, spacing: 440, w: [30, 46] },
    leafColor: "#5fb85a",
    ground: { top: "#62bf4f", lip: "#b2e57a", soil: ["#7a5232", "#2f1d10"], stone: "rgba(255,235,200,0.12)" },
    rock: ["#c3cbbf", "#7d877b", "#4e574d"], moss: "#6cc04f",
    platform: "bamboo",
    particles: "leaves", particleColors: ["#9be37f", "#6cc35c", "#d4f59a", "#f7d774"],
    scarf: ["#2dd4bf", "#0f766e"],
    abyss: ["#2b5338", "#06150c"],
    gate: { pillar: ["#e4572e", "#9a2f12"], beam: "#7c2d12", roof: "#3f1d0b", seal: "#fde68a", glow: "253, 230, 138" },
    lantern: "255, 190, 90",
    rim: "rgba(255, 245, 210, 0.35)"
  },
  valley: {
    sky: ["#0d0a2e", "#36297a", "#3fb3a8"],
    moon: { x: 0.24, y: 0.2, r: 40, core: "#f5f3ff", glow: "196, 181, 253" },
    stars: true,
    mountains: [
      { base: 410, amp: 170, color: "#40368a", p: 0.05, f: 0.0022, seed: 3 },
      { base: 495, amp: 130, color: "#2c2566", p: 0.11, f: 0.0031, seed: 4 }
    ],
    fog: "94, 234, 212",
    bambooFar: { pal: ["#3e6390", "#6390c0", "#2a4166", "rgba(170,225,255,0.35)"], p: 0.24, spacing: 66, w: [8, 13], alpha: 0.65, base: 575 },
    bambooMid: { pal: ["#1f5a63", "#46b0a8", "#123a42", "rgba(150,255,230,0.5)"], p: 0.5, spacing: 112, w: [14, 22], alpha: 1, base: 600 },
    bambooNear: { pal: ["#0d2232", "#1b4152", "#06101a", "rgba(150,255,230,0.12)"], p: 1.4, spacing: 440, w: [30, 46] },
    leafColor: "#2f9d92",
    ground: { top: "#2c7d76", lip: "#5eead4", soil: ["#2d2856", "#0d0b1f"], stone: "rgba(196,181,253,0.12)", glow: "94, 234, 212" },
    rock: ["#6d68aa", "#3f3a78", "#24204a"], crystal: "#c4b5fd",
    platform: "stone",
    particles: "fireflies", particleColors: ["#99f6e4", "#c4b5fd", "#fef08a"],
    lanterns: true,
    scarf: ["#c4b5fd", "#7c3aed"],
    abyss: ["#1d1745", "#04030d"],
    gate: { pillar: ["#c4b5fd", "#6d28d9"], beam: "#3b2a78", roof: "#251a52", seal: "#99f6e4", glow: "153, 246, 228" },
    lantern: "255, 170, 90",
    rim: "rgba(153, 246, 228, 0.35)"
  },
  secret: {
    sky: ["#2a0b4d", "#c2417f", "#ffcf7a"],
    sun: { x: 0.7, y: 0.3, r: 70, core: "#fff4d6", glow: "255, 200, 120" },
    rays: "255, 220, 170",
    stars: true, aurora: true, islands: true,
    mountains: [
      { base: 440, amp: 120, color: "#8a4590", p: 0.05, f: 0.0021, seed: 5 },
      { base: 515, amp: 100, color: "#62306f", p: 0.11, f: 0.003, seed: 6 }
    ],
    fog: "255, 205, 170",
    bambooFar: { pal: ["#d8a2c6", "#f6d3e8", "#b07aa6", "rgba(255,240,250,0.45)"], p: 0.24, spacing: 70, w: [8, 13], alpha: 0.55, base: 575 },
    bambooMid: { pal: ["#cf9d3a", "#f8e08f", "#9a6f1f", "rgba(255,252,225,0.6)"], p: 0.5, spacing: 115, w: [14, 22], alpha: 1, base: 600 },
    bambooNear: { pal: ["#3b1741", "#5d2c61", "#1f0a23", "rgba(255,200,240,0.12)"], p: 1.4, spacing: 440, w: [30, 46] },
    leafColor: "#e9a93a",
    ground: { top: "#e8b54a", lip: "#fde68a", soil: ["#8a4a6a", "#2e0f26"], stone: "rgba(255,220,240,0.12)", flowers: true },
    rock: ["#f6dfaa", "#cfa85e", "#8a6a2e"], gem: "#f472b6",
    platform: "cloud",
    particles: "petals", particleColors: ["#fbcfe8", "#f9a8d4", "#fde68a", "#ffffff"],
    scarf: ["#fde68a", "#f59e0b"],
    abyss: ["#4a1f4f", "#12051a"],
    gate: { pillar: ["#fde68a", "#d97706"], beam: "#b45309", roof: "#7c2d12", seal: "#fff7d6", glow: "255, 236, 170" },
    lantern: "255, 214, 140",
    rim: "rgba(255, 220, 170, 0.4)"
  }
};

/** Deterministic pseudo-random 0..1 from a number (for stable scenery). */
function hash01(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

class Environment {
  constructor(themeId = "forest") {
    this.setTheme(themeId);
  }

  setTheme(id) {
    this.id = id;
    this.theme = THEMES[id] || THEMES.forest;
    this.ambient = [];
    this.stars = [];
    for (let i = 0; i < 120; i++) {
      this.stars.push({ x: hash01(i * 3.1), y: hash01(i * 7.7) * 0.62, r: 0.5 + hash01(i * 1.3) * 1.6, tw: hash01(i * 9.1) * 6.28 });
    }
  }

  /* =================== BACKDROP (screen space) =================== */
  drawBackdrop(c, camX, camY, vw, vh, t) {
    const th = this.theme;
    // Sky
    const sky = c.createLinearGradient(0, 0, 0, vh);
    sky.addColorStop(0, th.sky[0]);
    sky.addColorStop(0.55, th.sky[1]);
    sky.addColorStop(1, th.sky[2]);
    c.fillStyle = sky;
    c.fillRect(0, 0, vw, vh);

    if (th.stars) {
      for (const s of this.stars) {
        const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + s.tw));
        c.fillStyle = `rgba(255,255,255,${a * (th.aurora ? 0.6 : 0.85)})`;
        c.beginPath(); c.arc(((s.x * vw * 1.4 - camX * 0.01) % (vw * 1.4) + vw * 1.4) % (vw * 1.4), s.y * vh * 0.8, s.r, 0, Math.PI * 2); c.fill();
      }
    }
    if (th.aurora) this.drawAurora(c, vw, vh, t);

    // Sun / moon
    const orb = th.sun || th.moon;
    if (orb) {
      const ox = orb.x * vw - camX * 0.02, oy = orb.y * vh;
      const glow = c.createRadialGradient(ox, oy, orb.r * 0.3, ox, oy, orb.r * 5);
      glow.addColorStop(0, `rgba(${orb.glow}, 0.65)`);
      glow.addColorStop(0.3, `rgba(${orb.glow}, 0.18)`);
      glow.addColorStop(1, `rgba(${orb.glow}, 0)`);
      c.fillStyle = glow;
      c.fillRect(ox - orb.r * 5, oy - orb.r * 5, orb.r * 10, orb.r * 10);
      c.fillStyle = orb.core;
      c.beginPath(); c.arc(ox, oy, orb.r, 0, Math.PI * 2); c.fill();
      if (th.moon) {
        c.fillStyle = "rgba(167, 139, 250, 0.25)";
        c.beginPath(); c.arc(ox - 12, oy - 8, 9, 0, Math.PI * 2); c.arc(ox + 14, oy + 10, 6, 0, Math.PI * 2); c.arc(ox + 4, oy - 18, 4, 0, Math.PI * 2); c.fill();
      }
      if (th.rays) this.drawRays(c, ox, oy, vw, vh, t, th.rays);
    }

    // Mountains with atmospheric haze
    th.mountains.forEach((m, i) => {
      this.drawMountains(c, m, camX, camY, vw, vh);
      this.fogBand(c, m.base - camY - 40, 160, 0.22 + i * 0.05, vw);
    });

    if (th.islands) this.drawIslands(c, camX, camY, vw, t);
    for (const p of this.ambient) if (p.lantern) this.drawSkyLantern(c, p, t);

    // Far & mid bamboo groves
    this.drawBambooLayer(c, th.bambooFar, camX, camY, vw, vh, t, false, 1);
    this.fogBand(c, 470 - camY, 200, 0.3, vw);
    this.drawBambooLayer(c, th.bambooMid, camX, camY, vw, vh, t, true, 2);
    this.fogBand(c, 540 - camY, 120, 0.18, vw);
  }

  drawRays(c, ox, oy, vw, vh, t, rgb) {
    c.save();
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 5; i++) {
      const a = 0.04 + 0.03 * Math.sin(t * 0.5 + i * 1.7);
      const ang = 1.9 + i * 0.16 + Math.sin(t * 0.1) * 0.03;
      const len = vh * 1.6;
      const spread = 0.05 + i * 0.008;
      const g = c.createLinearGradient(ox, oy, ox + Math.cos(ang) * len, oy + Math.sin(ang) * len);
      g.addColorStop(0, `rgba(${rgb}, ${a * 2})`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(ox, oy);
      c.lineTo(ox + Math.cos(ang - spread) * len, oy + Math.sin(ang - spread) * len);
      c.lineTo(ox + Math.cos(ang + spread) * len, oy + Math.sin(ang + spread) * len);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  drawAurora(c, vw, vh, t) {
    c.save();
    c.globalCompositeOperation = "lighter";
    const bands = [["134, 239, 172", 0.16, 0.0], ["244, 114, 182", 0.22, 2.0]];
    for (const [rgb, yy, ph] of bands) {
      const g = c.createLinearGradient(0, vh * (yy - 0.08), 0, vh * (yy + 0.14));
      g.addColorStop(0, `rgba(${rgb}, 0)`);
      g.addColorStop(0.5, `rgba(${rgb}, 0.18)`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, vh * yy);
      for (let x = 0; x <= vw + 40; x += 40) c.lineTo(x, vh * yy + Math.sin(x * 0.006 + t * 0.4 + ph) * 26 - 30);
      for (let x = vw + 40; x >= 0; x -= 40) c.lineTo(x, vh * (yy + 0.12) + Math.sin(x * 0.005 + t * 0.35 + ph) * 22);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  ridge(m, wx) {
    const s = m.seed;
    return (
      Math.sin(wx * m.f + s) * 0.5 +
      Math.sin(wx * m.f * 2.3 + s * 2.1) * 0.25 +
      Math.sin(wx * m.f * 5.1 + s * 3.7) * 0.12 +
      Math.abs(Math.sin(wx * m.f * 0.7 + s)) * 0.35
    );
  }

  drawMountains(c, m, camX, camY, vw, vh) {
    const off = camX * m.p;
    c.fillStyle = m.color;
    c.beginPath();
    c.moveTo(0, vh);
    for (let x = 0; x <= vw + 24; x += 24) {
      const y = m.base - camY - m.amp * (0.45 + 0.55 * this.ridge(m, x + off));
      c.lineTo(x, y);
    }
    c.lineTo(vw + 24, vh);
    c.closePath();
    c.fill();
    // Rim light along ridges
    c.strokeStyle = this.theme.rim;
    c.lineWidth = 1.5;
    c.beginPath();
    for (let x = 0; x <= vw + 24; x += 24) {
      const y = m.base - camY - m.amp * (0.45 + 0.55 * this.ridge(m, x + off));
      if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.stroke();
  }

  fogBand(c, y, h, a, vw) {
    const g = c.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    g.addColorStop(0, `rgba(${this.theme.fog}, 0)`);
    g.addColorStop(0.5, `rgba(${this.theme.fog}, ${a})`);
    g.addColorStop(1, `rgba(${this.theme.fog}, 0)`);
    c.fillStyle = g;
    c.fillRect(0, y - h / 2, vw, h);
  }

  drawIslands(c, camX, camY, vw, t) {
    const p = 0.12, spacing = 520, off = camX * p;
    const first = Math.floor(off / spacing) - 1;
    for (let i = first; i < first + vw / spacing + 3; i++) {
      if (hash01(i * 4.4) < 0.35) continue;
      const x = i * spacing - off + hash01(i) * 200;
      const y = 180 + hash01(i * 2.2) * 140 - camY + Math.sin(t * 0.6 + i) * 6;
      const w = 90 + hash01(i * 3.3) * 110;
      c.fillStyle = "rgba(110, 50, 110, 0.55)";
      c.beginPath();
      c.moveTo(x - w / 2, y);
      c.quadraticCurveTo(x, y - 18, x + w / 2, y);
      c.lineTo(x + w * 0.2, y + w * 0.35);
      c.lineTo(x, y + w * 0.6);
      c.lineTo(x - w * 0.25, y + w * 0.3);
      c.closePath();
      c.fill();
      c.fillStyle = "rgba(253, 230, 138, 0.45)";
      c.beginPath(); c.ellipse(x, y - 2, w / 2, 6, 0, Math.PI, 0); c.fill();
      // tiny golden bamboo on islands
      c.fillStyle = "rgba(253, 224, 138, 0.55)";
      for (let k = 0; k < 3; k++) c.fillRect(x - w * 0.25 + k * w * 0.22, y - 40 - k * 6, 4, 40 + k * 6);
    }
  }

  drawBambooLayer(c, L, camX, camY, vw, vh, t, leafy, layerSeed) {
    const off = camX * L.p;
    const first = Math.floor(off / L.spacing) - 2;
    const count = Math.ceil(vw / L.spacing) + 4;
    for (let i = first; i < first + count; i++) {
      const h = hash01(i * 13.37 + layerSeed * 101);
      if (h < 0.18) continue;
      const x = i * L.spacing - off + (hash01(i * 3.1 + layerSeed) - 0.5) * L.spacing * 0.7;
      const w = L.w[0] + (L.w[1] - L.w[0]) * hash01(i * 5.3 + layerSeed);
      const baseY = L.base - camY + hash01(i * 2.9) * 10;
      const topY = -camY - 80 - hash01(i * 8.1) * 120 + (layerSeed === 1 ? 60 * hash01(i) : 0);
      this.drawStalk(c, x, baseY, Math.min(topY, -20), w, L.pal, t, i * 1.7 + layerSeed, leafy, L.alpha);
    }
  }

  drawStalk(c, x, baseY, topY, w, pal, t, phase, leafy, alpha = 1) {
    const segH = w * 6 + 24;
    const total = baseY - topY;
    const n = Math.ceil(total / segH);
    const sway = Math.sin(t * 0.8 + phase) * w * 0.9;
    const grad = c.createLinearGradient(-w / 2, 0, w / 2, 0);
    grad.addColorStop(0, pal[2]);
    grad.addColorStop(0.32, pal[1]);
    grad.addColorStop(0.68, pal[0]);
    grad.addColorStop(1, pal[2]);
    c.save();
    c.globalAlpha = alpha;
    for (let i = 0; i < n; i++) {
      const y1 = baseY - i * segH;
      const y0 = y1 - segH;
      const k = (baseY - (y0 + y1) / 2) / total;
      const dx = sway * k * k;
      c.save();
      c.translate(x + dx, 0);
      c.fillStyle = grad;
      c.fillRect(-w / 2, y0 + 2, w, segH - 2);
      c.fillStyle = pal[3];
      c.fillRect(-w / 2 - 1.5, y0, w + 3, 3);
      c.fillStyle = "rgba(0,0,0,0.22)";
      c.fillRect(-w / 2, y0 + 3, w, 2);
      if (leafy && i > 1 && hash01(phase * 31 + i) > 0.6) {
        const side = hash01(phase + i * 2) > 0.5 ? 1 : -1;
        this.drawLeafCluster(c, side, y0, w, t, phase + i);
      }
      c.restore();
    }
    c.restore();
  }

  drawLeafCluster(c, side, y, w, t, ph) {
    c.fillStyle = this.theme.leafColor;
    for (let j = 0; j < 3; j++) {
      const len = w * 2 + j * w * 0.55;
      c.save();
      c.translate(side * w * 0.45, y + 2);
      c.scale(side, 1);
      c.rotate(0.25 + j * 0.32 + Math.sin(t * 1.4 + ph + j) * 0.07);
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(len * 0.5, -len * 0.17, len, 0);
      c.quadraticCurveTo(len * 0.5, len * 0.17, 0, 0);
      c.fill();
      c.restore();
    }
  }

  /* =================== FOREGROUND (screen space) =================== */
  drawForeground(c, camX, camY, vw, vh, t, focusX = null) {
    const L = this.theme.bambooNear;
    const off = camX * L.p;
    const first = Math.floor(off / L.spacing) - 1;
    for (let i = first; i < first + Math.ceil(vw / L.spacing) + 3; i++) {
      if (hash01(i * 7.77) < 0.45) continue;
      const x = i * L.spacing - off + hash01(i * 2.2) * 200;
      const w = L.w[0] + (L.w[1] - L.w[0]) * hash01(i * 5.5);
      // Fade stalks that would hide the panda
      const fade = focusX === null ? 1 : Math.max(0.18, Math.min(1, (Math.abs(x - focusX) - 40) / 160));
      this.drawStalk(c, x, vh + 40, -40, w, L.pal, t, i * 2.3, true, 0.9 * fade);
    }
    // Low mist hugging the ground
    const g = c.createLinearGradient(0, vh - 140, 0, vh);
    g.addColorStop(0, `rgba(${this.theme.fog}, 0)`);
    g.addColorStop(1, `rgba(${this.theme.fog}, 0.16)`);
    c.fillStyle = g;
    c.fillRect(0, vh - 140, vw, 140);
  }

  /* =================== AMBIENT PARTICLES (screen space) =================== */
  updateAmbient(dt, vw, vh) {
    const kind = this.theme.particles;
    const target = kind === "fireflies" ? 46 : 38;
    while (this.ambient.length < target) this.ambient.push(this.spawnAmbient(vw, vh, true));
    if (this.theme.lanterns && !this.ambient.some((p) => p.lantern)) {
      for (let i = 0; i < 6; i++) this.ambient.push({ lantern: true, x: Math.random() * vw, y: vh * (0.15 + Math.random() * 0.6), vy: -8 - Math.random() * 8, ph: Math.random() * 6, s: 0.5 + Math.random() * 0.6 });
    }
    for (const p of this.ambient) {
      if (p.lantern) {
        p.y += p.vy * dt; p.x += Math.sin(p.ph + p.y * 0.01) * 6 * dt;
        if (p.y < -60) { p.y = vh * 0.8; p.x = Math.random() * vw; }
        continue;
      }
      p.life += dt;
      p.x += p.vx * dt + Math.sin(p.life * p.wf + p.ph) * p.wa * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const out = p.firefly ? (p.y > vh * 0.8 || p.y < vh * 0.12) : p.y > vh + 30 || p.y < -60;
      if (out || p.x < -40 || p.x > vw + 40) Object.assign(p, this.spawnAmbient(vw, vh, false));
    }
  }

  spawnAmbient(vw, vh, anywhere) {
    const kind = this.theme.particles;
    const cols = this.theme.particleColors;
    const col = cols[Math.floor(Math.random() * cols.length)];
    if (kind === "fireflies") {
      return { x: Math.random() * vw, y: vh * (0.2 + Math.random() * 0.58), vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 14, wf: 1 + Math.random(), wa: 20, ph: Math.random() * 6, rot: 0, vr: 0, life: 0, size: 1.5 + Math.random() * 2.2, col, firefly: true };
    }
    return {
      x: Math.random() * (vw + 200) - 100,
      y: anywhere ? Math.random() * vh : -20 - Math.random() * 60,
      vx: kind === "petals" ? 25 + Math.random() * 35 : -10 + Math.random() * 30,
      vy: 30 + Math.random() * 45,
      wf: 1 + Math.random() * 2, wa: 30 + Math.random() * 30, ph: Math.random() * 6,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 4, life: 0,
      size: kind === "petals" ? 4 + Math.random() * 3 : 6 + Math.random() * 5, col
    };
  }

  drawAmbient(c, vw, vh, t) {
    for (const p of this.ambient) {
      if (p.lantern) continue; // drawn behind the world in drawBackdrop()
      if (p.firefly) {
        const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 2 + p.ph));
        const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 5);
        g.addColorStop(0, p.col);
        g.addColorStop(1, "rgba(0,0,0,0)");
        c.globalAlpha = a * 0.5; c.fillStyle = g;
        c.fillRect(p.x - p.size * 5, p.y - p.size * 5, p.size * 10, p.size * 10);
        c.globalAlpha = a; c.fillStyle = "#fff";
        c.beginPath(); c.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2); c.fill();
        c.globalAlpha = 1;
        continue;
      }
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.scale(1, Math.abs(Math.sin(p.life * 3 + p.ph)) * 0.6 + 0.4);
      c.fillStyle = p.col;
      c.globalAlpha = 0.85;
      c.beginPath();
      if (this.theme.particles === "petals") {
        c.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, Math.PI * 2);
      } else {
        c.moveTo(-p.size, 0);
        c.quadraticCurveTo(0, -p.size * 0.45, p.size, 0);
        c.quadraticCurveTo(0, p.size * 0.45, -p.size, 0);
      }
      c.fill();
      c.restore();
    }
  }

  drawSkyLantern(c, p, t) {
    const s = p.s, flick = 0.85 + Math.sin(t * 8 + p.ph) * 0.15;
    const g = c.createRadialGradient(p.x, p.y, 2, p.x, p.y, 40 * s);
    g.addColorStop(0, `rgba(255, 190, 110, ${0.5 * flick})`);
    g.addColorStop(1, "rgba(255, 150, 80, 0)");
    c.fillStyle = g;
    c.fillRect(p.x - 40 * s, p.y - 40 * s, 80 * s, 80 * s);
    c.fillStyle = `rgba(255, 200, 120, ${0.9 * flick})`;
    c.beginPath(); c.roundRect(p.x - 7 * s, p.y - 10 * s, 14 * s, 20 * s, 5 * s); c.fill();
    c.fillStyle = "rgba(120, 50, 20, 0.6)";
    c.fillRect(p.x - 7 * s, p.y + 8 * s, 14 * s, 2 * s);
  }

  /* =================== WORLD LAYER (world coordinates) =================== */
  drawAbyss(c, camX, camY, vw, vh) {
    const G = WORLD.GROUND_Y;
    const g = c.createLinearGradient(0, G, 0, camY + vh);
    g.addColorStop(0, this.theme.abyss[0]);
    g.addColorStop(1, this.theme.abyss[1]);
    c.fillStyle = g;
    c.fillRect(camX - 10, G + 30, vw + 20, camY + vh - G);
  }

  drawGround(c, s, t) {
    const th = this.theme.ground;
    const { x, y, w } = s;
    const depth = 420;
    const soil = c.createLinearGradient(0, y, 0, y + depth);
    soil.addColorStop(0, th.soil[0]);
    soil.addColorStop(1, th.soil[1]);
    c.fillStyle = soil;
    c.beginPath();
    c.roundRect(x, y + 4, w, depth, 14);
    c.fill();
    // Edge shading for depth
    const side = c.createLinearGradient(x, 0, x + 26, 0);
    side.addColorStop(0, "rgba(0,0,0,0.35)"); side.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = side; c.fillRect(x, y + 10, 26, depth);
    const side2 = c.createLinearGradient(x + w, 0, x + w - 26, 0);
    side2.addColorStop(0, "rgba(0,0,0,0.35)"); side2.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = side2; c.fillRect(x + w - 26, y + 10, 26, depth);
    // Embedded stones
    c.fillStyle = th.stone;
    for (let i = 0; i < w / 55; i++) {
      const sx = x + 14 + hash01(x * 0.017 + i * 3.7) * (w - 28);
      const sy = y + 40 + hash01(x * 0.031 + i * 5.1) * 110;
      c.beginPath(); c.ellipse(sx, sy, 8 + hash01(i + x) * 10, 5 + hash01(i * 2 + x) * 5, 0, 0, Math.PI * 2); c.fill();
    }
    // Grass / moss cap with scalloped edge
    const capG = c.createLinearGradient(0, y - 8, 0, y + 22);
    capG.addColorStop(0, th.lip); capG.addColorStop(0.35, th.top); capG.addColorStop(1, th.top);
    c.fillStyle = capG;
    c.beginPath();
    c.moveTo(x - 3, y + 22);
    c.lineTo(x - 3, y + 2);
    for (let px = x - 3; px < x + w + 3; px += 14) {
      const bump = 4 + hash01(px * 0.37) * 6;
      c.quadraticCurveTo(px + 7, y - bump, Math.min(px + 14, x + w + 3), y + 1);
    }
    c.lineTo(x + w + 3, y + 22);
    // drips over the edge
    for (let px = x + w - 10; px > x; px -= 26) c.quadraticCurveTo(px + 6, y + 30 + hash01(px) * 10, px, y + 20);
    c.closePath();
    c.fill();
    if (th.glow) {
      c.strokeStyle = `rgba(${th.glow}, ${0.55 + Math.sin(t * 2) * 0.15})`;
      c.lineWidth = 2;
      c.beginPath(); c.moveTo(x + 4, y + 1); c.lineTo(x + w - 4, y + 1); c.stroke();
    }
    if (th.flowers) {
      for (let i = 0; i < w / 70; i++) {
        const fx = x + 20 + hash01(x + i * 9.3) * (w - 40);
        c.fillStyle = hash01(fx) > 0.5 ? "#f9a8d4" : "#ffffff";
        c.beginPath(); c.arc(fx, y + 2, 3, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#fde047"; c.beginPath(); c.arc(fx, y + 2, 1.2, 0, Math.PI * 2); c.fill();
      }
    }
  }

  drawRock(c, s, t) {
    const [hi, mid, lo] = this.theme.rock;
    const { x, y, w, h } = s;
    // Contact shadow
    c.fillStyle = "rgba(0,0,0,0.25)";
    c.beginPath(); c.ellipse(x + w / 2, y + h - 4, w * 0.62, 9, 0, 0, Math.PI * 2); c.fill();
    const g = c.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, hi); g.addColorStop(0.5, mid); g.addColorStop(1, lo);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x + 4, y + h);
    c.quadraticCurveTo(x - 4, y + h * 0.4, x + w * 0.18, y + 6);
    c.quadraticCurveTo(x + w * 0.5, y - 8, x + w * 0.84, y + 4);
    c.quadraticCurveTo(x + w + 6, y + h * 0.45, x + w - 3, y + h);
    c.closePath();
    c.fill();
    // Specular highlight
    c.fillStyle = "rgba(255,255,255,0.22)";
    c.beginPath(); c.ellipse(x + w * 0.35, y + h * 0.25, w * 0.18, h * 0.1, -0.4, 0, Math.PI * 2); c.fill();
    // Crack
    c.strokeStyle = "rgba(0,0,0,0.25)"; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(x + w * 0.6, y + h * 0.3); c.lineTo(x + w * 0.52, y + h * 0.55); c.lineTo(x + w * 0.62, y + h * 0.75); c.stroke();
    if (this.theme.moss) {
      c.fillStyle = this.theme.moss;
      c.beginPath(); c.ellipse(x + w * 0.5, y + 3, w * 0.36, 7, 0, Math.PI, 0); c.fill();
    }
    if (this.theme.crystal) this.drawCrystal(c, x + w * 0.5, y + 4, 0.9, t, this.theme.crystal);
    if (this.theme.gem) {
      c.fillStyle = this.theme.gem;
      c.beginPath(); c.moveTo(x + w / 2, y + h * 0.35); c.lineTo(x + w / 2 + 8, y + h * 0.48); c.lineTo(x + w / 2, y + h * 0.62); c.lineTo(x + w / 2 - 8, y + h * 0.48); c.closePath(); c.fill();
    }
  }

  drawCrystal(c, x, y, s, t, color) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    const glow = c.createRadialGradient(0, -16, 2, 0, -16, 34);
    glow.addColorStop(0, `rgba(196, 181, 253, ${0.35 + Math.sin(t * 2 + x) * 0.15})`);
    glow.addColorStop(1, "rgba(196, 181, 253, 0)");
    c.fillStyle = glow; c.fillRect(-34, -50, 68, 68);
    c.fillStyle = color;
    [[-8, 22, -0.25], [0, 32, 0], [9, 20, 0.3]].forEach(([dx, h, r]) => {
      c.save(); c.translate(dx, 0); c.rotate(r);
      c.beginPath(); c.moveTo(-5, 0); c.lineTo(-4, -h * 0.7); c.lineTo(0, -h); c.lineTo(4, -h * 0.7); c.lineTo(5, 0); c.closePath(); c.fill();
      c.fillStyle = "rgba(255,255,255,0.45)"; c.beginPath(); c.moveTo(-1, -2); c.lineTo(-1, -h * 0.75); c.lineTo(0, -h); c.lineTo(1.5, -h * 0.7); c.closePath(); c.fill();
      c.fillStyle = color;
      c.restore();
    });
    c.restore();
  }

  drawPlatform(c, p, t) {
    const style = this.theme.platform;
    const { x, y, w, h } = p;
    c.fillStyle = "rgba(0,0,0,0.18)";
    c.beginPath(); c.ellipse(x + w / 2, y + h + 14, w * 0.45, 6, 0, 0, Math.PI * 2); c.fill();
    if (p.moving) {
      c.save(); c.globalCompositeOperation = "lighter";
      const g = c.createRadialGradient(x + w / 2, y + h, 4, x + w / 2, y + h, w * 0.7);
      g.addColorStop(0, `rgba(${this.theme.gate.glow}, 0.45)`); g.addColorStop(1, `rgba(${this.theme.gate.glow}, 0)`);
      c.fillStyle = g; c.fillRect(x - w * 0.2, y - 10, w * 1.4, h + 60);
      c.restore();
    }
    if (style === "bamboo") {
      for (let i = 0; i < 3; i++) {
        const ly = y + i * 8;
        const g = c.createLinearGradient(0, ly, 0, ly + 9);
        g.addColorStop(0, "#b7e37a"); g.addColorStop(0.5, "#6cb446"); g.addColorStop(1, "#3c7a2a");
        c.fillStyle = g;
        c.beginPath(); c.roundRect(x - (i === 1 ? 4 : 0), ly, w + (i === 1 ? 8 : 0), 9, 4.5); c.fill();
      }
      c.fillStyle = "#c9a26a";
      for (let rx = x + 18; rx < x + w - 10; rx += 52) c.fillRect(rx, y - 1, 6, h + 2);
      c.fillStyle = "rgba(255,255,255,0.3)"; c.fillRect(x + 6, y + 2, w - 12, 2);
    } else if (style === "stone") {
      const g = c.createLinearGradient(0, y, 0, y + h + 30);
      g.addColorStop(0, "#5c58a0"); g.addColorStop(1, "#1f1b44");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x, y + 6);
      c.quadraticCurveTo(x + w / 2, y - 4, x + w, y + 6);
      c.lineTo(x + w - 14, y + h + 6);
      c.lineTo(x + w * 0.6, y + h + 26);
      c.lineTo(x + w * 0.35, y + h + 14);
      c.lineTo(x + 12, y + h + 4);
      c.closePath(); c.fill();
      c.fillStyle = "#2c7d76"; c.beginPath(); c.roundRect(x - 2, y - 2, w + 4, 9, 5); c.fill();
      c.strokeStyle = `rgba(94, 234, 212, ${0.55 + Math.sin(t * 3 + x) * 0.25})`; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x + w * 0.3, y + 14); c.lineTo(x + w * 0.4, y + 22); c.lineTo(x + w * 0.5, y + 14); c.lineTo(x + w * 0.62, y + 22); c.stroke();
    } else {
      // cloud with golden rim
      c.fillStyle = "#fff1f7";
      c.beginPath();
      for (let i = 0; i <= 4; i++) c.arc(x + 12 + (w - 24) * (i / 4), y + 10, 13 + (i % 2) * 4, Math.PI, 0);
      c.fill();
      c.beginPath(); c.roundRect(x, y + 6, w, h, 12); c.fill();
      c.fillStyle = "rgba(251, 191, 36, 0.85)";
      c.fillRect(x + 8, y + h + 2, w - 16, 3);
      c.fillStyle = "rgba(244, 114, 182, 0.25)";
      c.beginPath(); c.roundRect(x + 4, y + h - 4, w - 8, 8, 4); c.fill();
    }
  }

  drawDecor(c, d, t) {
    const G = WORLD.GROUND_Y;
    c.save();
    c.translate(d.x, G + 2);
    c.scale(d.flip ? -d.scale : d.scale, d.scale);
    const sway = Math.sin(t * 1.6 + d.phase) * 0.08;
    switch (d.kind) {
      case "grass":
        c.fillStyle = this.theme.ground.lip;
        for (let i = -2; i <= 2; i++) {
          c.save(); c.rotate(i * 0.22 + sway);
          c.beginPath(); c.moveTo(-2, 0); c.quadraticCurveTo(0, -18 - Math.abs(i) * -3, 1, -26 + Math.abs(i) * 5); c.lineTo(2, 0); c.fill();
          c.restore();
        }
        break;
      case "fern":
        c.strokeStyle = this.theme.leafColor; c.lineWidth = 3; c.lineCap = "round";
        for (let i = -2; i <= 2; i++) {
          c.save(); c.rotate(i * 0.38 + sway);
          c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(6, -20, 2, -40); c.stroke();
          c.fillStyle = this.theme.leafColor;
          for (let k = 1; k < 5; k++) { c.beginPath(); c.ellipse(3, -k * 8, 6 - k, 2, 0.5, 0, Math.PI * 2); c.fill(); }
          c.restore();
        }
        break;
      case "mushroom":
      case "glowshroom": {
        const glow = d.kind === "glowshroom";
        c.fillStyle = "#f5f0e6"; c.fillRect(-3, -14, 6, 14);
        if (glow) {
          const g = c.createRadialGradient(0, -16, 2, 0, -16, 26);
          g.addColorStop(0, `rgba(94, 234, 212, ${0.5 + Math.sin(t * 2 + d.phase) * 0.2})`); g.addColorStop(1, "rgba(94,234,212,0)");
          c.fillStyle = g; c.fillRect(-26, -42, 52, 52);
        }
        c.fillStyle = glow ? "#5eead4" : "#e2553b";
        c.beginPath(); c.ellipse(0, -14, 12, 9, 0, Math.PI, 0); c.fill();
        c.fillStyle = "rgba(255,255,255,0.85)";
        c.beginPath(); c.arc(-4, -18, 2, 0, Math.PI * 2); c.arc(4, -16, 1.6, 0, Math.PI * 2); c.fill();
        break;
      }
      case "flower":
      case "blossom": {
        c.strokeStyle = "#3f8f3f"; c.lineWidth = 2;
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(3, -12, 0, -24); c.stroke();
        c.translate(0, -26); c.rotate(sway * 2);
        c.fillStyle = d.kind === "blossom" ? "#f9a8d4" : ["#fde047", "#f9a8d4", "#ffffff"][Math.floor(d.phase) % 3];
        for (let k = 0; k < 5; k++) { c.rotate(Math.PI * 2 / 5); c.beginPath(); c.ellipse(0, -5, 3, 5, 0, 0, Math.PI * 2); c.fill(); }
        c.fillStyle = "#f59e0b"; c.beginPath(); c.arc(0, 0, 2.5, 0, Math.PI * 2); c.fill();
        break;
      }
      case "crystal":
        this.drawCrystal(c, 0, 0, 0.7, t, this.theme.crystal || "#f9a8d4");
        break;
    }
    c.restore();
  }

  drawItem(c, it, t) {
    const bob = Math.sin(t * 3 + it.phase) * 5;
    const x = it.x, y = it.y + bob;
    const type = it.type;
    const glowRGB = type === "golden" ? "253, 224, 71" : type === "crystal" ? "196, 181, 253" : "190, 242, 100";
    const pulse = 0.55 + Math.sin(t * 4 + it.phase) * 0.2;
    const g = c.createRadialGradient(x, y, 2, x, y, type === "bamboo" ? 30 : 42);
    g.addColorStop(0, `rgba(${glowRGB}, ${0.45 * pulse})`);
    g.addColorStop(1, `rgba(${glowRGB}, 0)`);
    c.fillStyle = g;
    c.fillRect(x - 44, y - 44, 88, 88);

    c.save();
    c.translate(x, y);
    if (type === "crystal") {
      c.rotate(Math.sin(t * 2 + it.phase) * 0.15);
      const cg = c.createLinearGradient(-12, -18, 12, 18);
      cg.addColorStop(0, "#ede9fe"); cg.addColorStop(0.5, "#a78bfa"); cg.addColorStop(1, "#5b21b6");
      c.fillStyle = cg;
      c.beginPath(); c.moveTo(0, -20); c.lineTo(13, -4); c.lineTo(0, 20); c.lineTo(-13, -4); c.closePath(); c.fill();
      c.fillStyle = "rgba(255,255,255,0.6)";
      c.beginPath(); c.moveTo(0, -20); c.lineTo(4, -4); c.lineTo(0, 8); c.lineTo(-5, -4); c.closePath(); c.fill();
    } else {
      c.rotate(-0.2 + Math.sin(t * 2 + it.phase) * 0.08);
      const gold = type === "golden";
      const bg = c.createLinearGradient(-6, 0, 6, 0);
      bg.addColorStop(0, gold ? "#b7791f" : "#2f8a33");
      bg.addColorStop(0.45, gold ? "#fff3b0" : "#b6f07a");
      bg.addColorStop(1, gold ? "#a16207" : "#2a7a2c");
      c.fillStyle = bg;
      c.beginPath(); c.roundRect(-6, -20, 12, 40, 5); c.fill();
      c.fillStyle = gold ? "#fef3c7" : "#e8ffc2";
      c.fillRect(-7, -6, 14, 3); c.fillRect(-7, 8, 14, 3);
      c.fillStyle = gold ? "#fbbf24" : "#4ade80";
      c.beginPath(); c.moveTo(4, -14); c.quadraticCurveTo(18, -24, 24, -14); c.quadraticCurveTo(14, -10, 4, -14); c.fill();
      c.beginPath(); c.moveTo(-4, 2); c.quadraticCurveTo(-18, -6, -22, 4); c.quadraticCurveTo(-12, 8, -4, 2); c.fill();
      if (gold) {
        const sp = Math.sin(t * 6 + it.phase);
        if (sp > 0.3) {
          c.fillStyle = `rgba(255,255,255,${sp})`;
          c.beginPath(); c.moveTo(10, -26); c.lineTo(12, -22); c.lineTo(16, -20); c.lineTo(12, -18); c.lineTo(10, -14); c.lineTo(8, -18); c.lineTo(4, -20); c.lineTo(8, -22); c.closePath(); c.fill();
        }
      }
    }
    c.restore();
  }

  drawBomb(c, b, t) {
    if (b.state === "gone") return;
    const { x, y, r } = b;
    // Ground warning for falling bombs
    if (b.kind === "sky" && b.state === "armed" && b.falling) {
      const a = 0.35 + Math.sin(t * 14) * 0.2;
      c.strokeStyle = `rgba(239, 68, 68, ${a})`; c.lineWidth = 3;
      c.beginPath(); c.ellipse(x, WORLD.GROUND_Y + 2, 28, 7, 0, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = "rgba(255, 200, 200, 0.25)"; c.lineWidth = 6;
      c.beginPath(); c.moveTo(x, y - 30); c.lineTo(x, y - 90); c.stroke();
    }
    // Shadow
    if (!b.falling) {
      c.fillStyle = "rgba(0,0,0,0.3)";
      c.beginPath(); c.ellipse(x, WORLD.GROUND_Y + 2, r * 1.1, 6, 0, 0, Math.PI * 2); c.fill();
    }
    // Danger aura
    const pulse = 0.5 + Math.sin(t * 8 + b.fuse) * 0.5;
    const aura = c.createRadialGradient(x, y, r * 0.6, x, y, r * 2.4);
    aura.addColorStop(0, `rgba(239, 68, 68, ${0.25 + pulse * 0.2})`);
    aura.addColorStop(1, "rgba(239, 68, 68, 0)");
    c.fillStyle = aura;
    c.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);

    c.save();
    c.translate(x, y);
    // Fuse
    c.strokeStyle = "#c8a46a"; c.lineWidth = 3; c.lineCap = "round";
    c.beginPath(); c.moveTo(0, -r + 2); c.quadraticCurveTo(6, -r - 12, 14, -r - 12); c.stroke();
    const sparkR = 4 + pulse * 3;
    const sg = c.createRadialGradient(14, -r - 12, 0, 14, -r - 12, sparkR * 3);
    sg.addColorStop(0, "#fff7cc"); sg.addColorStop(0.3, "#fbbf24"); sg.addColorStop(1, "rgba(249, 115, 22, 0)");
    c.fillStyle = sg; c.beginPath(); c.arc(14, -r - 12, sparkR * 3, 0, Math.PI * 2); c.fill();

    c.rotate(b.rot || 0);
    const body = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
    body.addColorStop(0, "#6b7280"); body.addColorStop(0.45, "#2b2f3a"); body.addColorStop(1, "#08090c");
    c.fillStyle = body;
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
    // Band with rivets
    c.strokeStyle = `rgba(239, 68, 68, ${0.7 + pulse * 0.3})`; c.lineWidth = 3;
    c.beginPath(); c.ellipse(0, 0, r, r * 0.32, 0, 0, Math.PI * 2); c.stroke();
    c.fillStyle = "#fca5a5";
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; c.beginPath(); c.arc(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.29, 1.8, 0, Math.PI * 2); c.fill(); }
    c.restore();
    // Specular (not rotated)
    c.fillStyle = "rgba(255,255,255,0.4)";
    c.beginPath(); c.ellipse(x - r * 0.38, y - r * 0.42, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2); c.fill();
    // Cap
    c.fillStyle = "#4b5563"; c.fillRect(x - 5, y - r - 4, 10, 6);
  }

  drawCheckpoint(c, cp, t) {
    if (cp.start) return;
    const x = cp.x, G = WORLD.GROUND_Y;
    c.fillStyle = "#6b4a2b";
    c.fillRect(x - 3, G - 110, 6, 110);
    c.fillRect(x - 3, G - 110, 28, 5);
    const lx = x + 22, ly = G - 86;
    if (cp.active) {
      const flick = 0.85 + Math.sin(t * 9 + x) * 0.15;
      const g = c.createRadialGradient(lx, ly, 3, lx, ly, 70);
      g.addColorStop(0, `rgba(${this.theme.lantern}, ${0.55 * flick})`);
      g.addColorStop(1, `rgba(${this.theme.lantern}, 0)`);
      c.fillStyle = g; c.fillRect(lx - 70, ly - 70, 140, 140);
    }
    c.strokeStyle = "#3f2a16"; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(lx, G - 105); c.lineTo(lx, ly - 18); c.stroke();
    c.fillStyle = cp.active ? `rgb(${this.theme.lantern})` : "#7c7c84";
    c.beginPath(); c.roundRect(lx - 12, ly - 18, 24, 34, 10); c.fill();
    c.fillStyle = cp.active ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.15)";
    c.fillRect(lx - 12, ly - 6, 24, 2); c.fillRect(lx - 12, ly + 4, 24, 2);
    c.fillStyle = "#3f2a16"; c.fillRect(lx - 8, ly - 21, 16, 4); c.fillRect(lx - 8, ly + 15, 16, 4);
  }

  drawGate(c, gate, t, info = {}) {
    const g = this.theme.gate;
    const { x, w, h } = gate;
    const G = WORLD.GROUND_Y;
    const cx = x + w / 2;
    const open = gate.state === "open" || gate.state === "opening";
    const openK = gate.state === "opening" ? Math.min(1, gate.openT / 1.4) : gate.state === "open" ? 1 : 0;

    // Portal light inside the gate
    const portal = c.createRadialGradient(cx, G - h * 0.45, 10, cx, G - h * 0.45, h * 0.8);
    portal.addColorStop(0, `rgba(${g.glow}, ${0.25 + openK * 0.6})`);
    portal.addColorStop(1, `rgba(${g.glow}, 0)`);
    c.fillStyle = portal;
    c.fillRect(cx - h, G - h * 1.3, h * 2, h * 1.4);

    // Pillars
    const pg = c.createLinearGradient(0, 0, 22, 0);
    pg.addColorStop(0, g.pillar[1]); pg.addColorStop(0.45, g.pillar[0]); pg.addColorStop(1, g.pillar[1]);
    [x + 4, x + w - 26].forEach((px) => {
      c.save(); c.translate(px, 0);
      c.fillStyle = pg; c.fillRect(0, G - h + 30, 22, h - 30);
      c.fillStyle = "rgba(0,0,0,0.3)"; c.fillRect(-3, G - 14, 28, 14);
      c.restore();
    });
    // Beams
    c.fillStyle = g.beam;
    c.fillRect(x - 6, G - h + 62, w + 12, 12);
    c.fillStyle = g.roof;
    c.beginPath();
    c.moveTo(x - 30, G - h + 30);
    c.quadraticCurveTo(cx, G - h + 18, x + w + 30, G - h + 30);
    c.lineTo(x + w + 40, G - h + 14);
    c.quadraticCurveTo(cx, G - h - 2, x - 40, G - h + 14);
    c.closePath(); c.fill();
    c.fillStyle = g.pillar[0];
    c.fillRect(x - 24, G - h + 30, w + 48, 8);

    // Plaque – highlights the Banana API seal
    c.fillStyle = "#1c1206";
    c.beginPath(); c.roundRect(cx - 52, G - h + 40, 104, 22, 6); c.fill();
    c.strokeStyle = "#fbbf24"; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = "#fde68a";
    c.font = "800 11px Nunito, system-ui, sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(open ? "SEAL BROKEN" : "BANANA API SEAL", cx, G - h + 51.5);

    // The seal itself
    if (openK < 1) {
      const sr = 66 * (1 - openK);
      const sy = G - h * 0.42;
      c.save();
      c.translate(cx, sy);
      c.globalAlpha = 1 - openK * 0.6;
      const sealGlow = c.createRadialGradient(0, 0, sr * 0.2, 0, 0, sr * 1.5);
      sealGlow.addColorStop(0, `rgba(${g.glow}, 0.5)`); sealGlow.addColorStop(1, `rgba(${g.glow}, 0)`);
      c.fillStyle = sealGlow; c.beginPath(); c.arc(0, 0, sr * 1.5, 0, Math.PI * 2); c.fill();
      c.strokeStyle = g.seal; c.lineWidth = 3;
      c.save(); c.rotate(t * 0.6);
      c.beginPath(); c.arc(0, 0, sr, 0, Math.PI * 2); c.stroke();
      for (let k = 0; k < 12; k++) { c.rotate(Math.PI / 6); c.fillStyle = g.seal; c.fillRect(sr - 10, -2, 8, 4); }
      c.restore();
      c.save(); c.rotate(-t * 0.9);
      c.beginPath();
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; const px = Math.cos(a) * sr * 0.66, py = Math.sin(a) * sr * 0.66; if (k === 0) c.moveTo(px, py); else c.lineTo(px, py); }
      c.closePath(); c.stroke();
      c.restore();
      // Panda emblem of the Banana API seal
      const k = sr / 66;
      c.save(); c.scale(k, k);
      c.fillStyle = "#18181b";
      c.beginPath(); c.arc(-20, -20, 11, 0, Math.PI * 2); c.arc(20, -20, 11, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#ffffff";
      c.beginPath(); c.arc(0, 0, 28, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#18181b";
      c.beginPath(); c.ellipse(-10, -2, 7, 9, -0.35, 0, Math.PI * 2); c.ellipse(10, -2, 7, 9, 0.35, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#ffffff";
      c.beginPath(); c.arc(-9, -2, 2.6, 0, Math.PI * 2); c.arc(9, -2, 2.6, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#18181b";
      c.beginPath(); c.ellipse(0, 9, 4, 2.6, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = "rgba(251, 113, 133, 0.5)";
      c.beginPath(); c.ellipse(-17, 9, 4, 2.4, 0, 0, Math.PI * 2); c.ellipse(17, 9, 4, 2.4, 0, 0, Math.PI * 2); c.fill();
      c.restore();
      c.restore();
    }
    // Opening burst
    if (gate.state === "opening") {
      c.save(); c.globalCompositeOperation = "lighter";
      for (let k = 0; k < 10; k++) {
        const a = k * Math.PI / 5 + t;
        c.strokeStyle = `rgba(${g.glow}, ${0.5 * (1 - openK)})`; c.lineWidth = 6;
        c.beginPath(); c.moveTo(cx, G - h * 0.42); c.lineTo(cx + Math.cos(a) * 260 * openK, G - h * 0.42 + Math.sin(a) * 260 * openK); c.stroke();
      }
      c.restore();
    }
    // Need-more-bamboo hint above the gate
    if (info.hint) {
      c.fillStyle = "rgba(0,0,0,0.55)";
      c.beginPath(); c.roundRect(cx - 90, G - h - 44, 180, 30, 10); c.fill();
      c.fillStyle = "#fff";
      c.font = "800 14px Nunito, system-ui, sans-serif";
      c.fillText(info.hint, cx, G - h - 29);
    }
    c.textAlign = "start"; c.textBaseline = "alphabetic";
  }

  /* =================== Thumbnails for the location cards =================== */
  static renderThumbnail(canvas, themeId, t = 2, opts = {}) {
    const c = canvas.getContext("2d");
    const env = new Environment(themeId);
    const scale = canvas.height / 640;
    const vw = canvas.width / scale, vh = canvas.height / scale;
    const camX = opts.camX ?? 300, camY = WORLD.HEIGHT - vh - 30;
    c.save();
    c.setTransform(scale, 0, 0, scale, 0, 0);
    env.drawBackdrop(c, camX, camY, vw, vh, t);
    c.save();
    c.translate(-camX, -camY);
    env.drawAbyss(c, camX, camY, vw, vh);
    env.drawGround(c, { x: camX - 50, y: WORLD.GROUND_Y, w: vw + 100 }, t);
    for (let i = 0; i < 6; i++) {
      const kinds = { forest: ["fern", "mushroom", "grass", "flower"], valley: ["crystal", "glowshroom", "fern"], secret: ["blossom", "flower", "crystal"] }[themeId];
      env.drawDecor(c, { x: camX + 60 + i * (vw / 6), kind: kinds[i % kinds.length], scale: 1.1, flip: i % 2 === 0, phase: i }, t);
    }
    env.drawItem(c, { x: camX + vw * 0.72, y: WORLD.GROUND_Y - 120, type: themeId === "secret" ? "golden" : themeId === "valley" ? "crystal" : "bamboo", phase: 1 }, t);
    if (opts.panda !== false) {
      PandaRenderer.draw(c, camX + vw * 0.4, WORLD.GROUND_Y, { facing: 1, t, mood: "happy", scale: 1.25, scarf: env.theme.scarf });
    }
    c.restore();
    env.drawForeground(c, camX, camY, vw, vh, t);
    c.restore();
  }
}
