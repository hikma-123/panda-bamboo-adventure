/* =====================================================================
 * game/engine.js – Game loop, physics, collisions and game state
 * ---------------------------------------------------------------------
 * Replaces the original BambooGameEngine (falling-items catcher) with a
 * side-scrolling platformer while keeping the same ideas: a
 * requestAnimationFrame loop, delta-time movement, particle effects and
 * circle/box collision with bombs.
 *
 * State machine:
 *   attract   – scenic backdrop behind the menus
 *   playing   – normal gameplay
 *   paused    – player paused (P / Esc / tab hidden)
 *   challenge – frozen while a Bomb Defuse API puzzle is open
 *   gate      – frozen while a gate API challenge is open
 *   celebrate – gate opening animation
 *   complete  – level finished
 *   over      – out of lives
 *
 * The engine never touches the Banana API or the DOM menus. It publishes
 * events (game:bombHit, game:gateReached, level:completed…) and listens for
 * challenge:resolved.
 * ===================================================================== */

const PHYS = {
  GRAVITY: 2350,
  MOVE: 360,
  ACCEL: 2800,
  AIR_ACCEL: 1900,
  FRICTION: 3200,
  JUMP_V: 920,
  DOUBLE_JUMP_V: 820,
  MAX_FALL: 1250,
  COYOTE: 0.1,       // seconds you can still jump after leaving a ledge
  BUFFER: 0.13,      // seconds a jump press is remembered before landing
  LOW_JUMP_MULT: 2.2 // extra gravity when the jump key is released early
};
const PLAYER = { W: 44, H: 74 };
const ITEM_POINTS = { bamboo: 10, crystal: 25, golden: 50 };

class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.env = new Environment("forest");
    this.state = "attract";
    this.level = null;
    this.def = null;
    this.t = 0;
    this.time = 0;
    this.last = performance.now();
    this.particles = [];
    this.floaters = [];
    this.shake = 0;
    this.camX = 0;
    this.camY = 0;
    this.attractSpeed = 38;
    this.hudTimer = 0;

    this.resize();
    window.addEventListener("resize", () => this.resize());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && this.state === "playing") this.pause("tab hidden");
    });

    Bus.on("challenge:resolved", (e) => this.onChallengeResolved(e));
    this.setAttract("forest");
    requestAnimationFrame((ts) => this.frame(ts));
  }

  /* ---------------- Setup ---------------- */
  resize() {
    const cssW = this.canvas.clientWidth || window.innerWidth;
    const cssH = this.canvas.clientHeight || window.innerHeight;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(cssW * this.dpr);
    this.canvas.height = Math.round(cssH * this.dpr);
    // Portrait phones zoom in and lift the ground above the touch controls.
    const portrait = cssH > cssW * 1.1;
    this.scale = portrait ? cssW / 520 : Math.min(cssH / WORLD.HEIGHT, cssW / 600);
    this.vw = cssW / this.scale;
    this.vh = cssH / this.scale;
    const touchPad = portrait && matchMedia("(pointer: coarse)").matches ? 170 / this.scale : 0;
    this.camY = WORLD.HEIGHT - this.vh + touchPad; // negative on tall screens = more sky
  }

  setState(s) {
    const prev = this.state;
    this.state = s;
    Bus.gameActive = s === "playing";
    if (prev !== s) Bus.emit("game:state", { from: prev, to: s });
  }

  setAttract(themeId) {
    const def = LEVELS.find((l) => l.theme === themeId) || LEVELS[0];
    this.def = def;
    this.level = LevelFactory.build(def);
    this.env.setTheme(def.theme);
    this.player = null;
    this.particles = [];
    this.floaters = [];
    if (this.state !== "attract") this.camX = 200;
    this.setState("attract");
  }

  makePlayer(x) {
    return {
      x: x - PLAYER.W / 2, y: WORLD.GROUND_Y - PLAYER.H, w: PLAYER.W, h: PLAYER.H,
      vx: 0, vy: 0, onGround: true, ground: null, facing: 1,
      coyote: 0, buffer: 0, jumps: 0, invuln: 0,
      walkPhase: 0, squash: 0, mood: "normal", moodT: 0, dance: false,
      blinkT: 2.5, blink: false, wingGlow: 0
    };
  }

  start(levelId) {
    const def = LEVEL_BY_ID[levelId];
    if (!def) return;
    this.def = def;
    this.level = LevelFactory.build(def);
    this.env.setTheme(def.theme);
    this.player = this.makePlayer(this.level.checkpoints[0].x);
    this.respawnX = this.level.checkpoints[0].x;
    this.score = 0;
    this.bamboo = 0;
    this.lives = 3;
    this.livesLost = 0;
    this.challengeReward = 0;
    this.challengeLock = false;
    this.gateHintCd = 0;
    this.celebrateT = 0;
    this.collectCount = 0;
    this.time = 0;
    this.camX = 0;
    this.particles = [];
    this.floaters = [];
    Input.reset();
    this.setState("playing");
    Bus.emit("level:started", { levelId: def.id, name: def.name, target: this.level.target, total: this.level.totalBamboo });
    this.emitHud(true);
  }

  restart() { if (this.def) this.start(this.def.id); }

  pause(reason = "player") {
    if (this.state !== "playing") return false;
    this.setState("paused");
    Input.reset();
    Bus.emit("game:paused", { reason });
    return true;
  }

  resume() {
    if (this.state !== "paused") return false;
    this.last = performance.now();
    this.setState("playing");
    Bus.emit("game:resumed", {});
    return true;
  }

  get isRunning() { return ["playing", "paused", "challenge", "gate", "celebrate"].includes(this.state); }

  /* ---------------- Main loop ---------------- */
  frame(ts) {
    const dt = Math.min(0.05, (ts - this.last) / 1000);
    this.last = ts;
    this.t += dt;

    if (this.state === "attract") {
      this.camX += this.attractSpeed * dt;
      if (this.camX > this.level.length - this.vw) this.camX = 0;
    } else if (this.state === "playing" || this.state === "celebrate") {
      this.time += dt;
      const steps = Math.ceil(dt / (1 / 120));
      for (let i = 0; i < steps; i++) this.update(dt / steps);
    }
    // Particles keep animating while paused for challenges (looks alive behind the modal)
    if (this.state !== "paused") this.updateParticles(dt);
    this.env.updateAmbient(dt, this.vw, this.vh);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);

    this.render();
    requestAnimationFrame((t) => this.frame(t));
  }

  update(dt) {
    const L = this.level, p = this.player, G = WORLD.GROUND_Y;
    const controllable = this.state === "playing";

    // Moving platforms
    for (const s of L.solids) {
      if (!s.moving) continue;
      const nx = s.baseX + Math.sin(this.time * s.speed + s.phase) * s.range;
      s.dx = nx - s.x;
      s.x = nx;
    }
    if (p.ground?.moving) p.x += p.ground.dx;

    // Horizontal input
    const dir = controllable ? (Input.state.right ? 1 : 0) - (Input.state.left ? 1 : 0) : 0;
    if (dir) {
      p.vx += dir * (p.onGround ? PHYS.ACCEL : PHYS.AIR_ACCEL) * dt;
      p.vx = Math.max(-PHYS.MOVE, Math.min(PHYS.MOVE, p.vx));
      p.facing = dir;
    } else {
      const f = (p.onGround ? PHYS.FRICTION : PHYS.FRICTION * 0.35) * dt;
      p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f;
    }

    // Jumping (with coyote time, jump buffer and the Secret World double jump)
    if (controllable && Input.consumeJump()) p.buffer = PHYS.BUFFER;
    p.buffer -= dt;
    p.coyote = p.onGround ? PHYS.COYOTE : p.coyote - dt;
    if (p.buffer > 0) {
      if (p.coyote > 0) {
        p.vy = -PHYS.JUMP_V; p.onGround = false; p.coyote = 0; p.buffer = 0; p.jumps = 1; p.squash = -0.6;
        this.burst(p.x + p.w / 2, p.y + p.h, "#e7e5d5", 8, 120, "dust");
        Bus.emit("game:jump", { double: false });
      } else if (this.def.doubleJump && p.jumps < 2) {
        p.vy = -PHYS.DOUBLE_JUMP_V; p.jumps = 2; p.buffer = 0; p.wingGlow = 1;
        this.burst(p.x + p.w / 2, p.y + p.h * 0.6, "#fde68a", 14, 180, "spark");
        Bus.emit("game:jump", { double: true });
      }
    }
    const lowJump = p.vy < 0 && !Input.state.jumpHeld ? PHYS.LOW_JUMP_MULT : 1;
    p.vy = Math.min(PHYS.MAX_FALL, p.vy + PHYS.GRAVITY * lowJump * dt);

    // --- Move X and resolve against solid blocks (ground & rocks) ---
    p.x += p.vx * dt;
    p.x = Math.max(0, Math.min(L.length - p.w, p.x));
    for (const s of L.solids) {
      if (s.kind === "platform") continue;
      if (this.overlaps(p, s)) {
        if (p.x + p.w / 2 < s.x + s.w / 2) p.x = s.x - p.w; else p.x = s.x + s.w;
        p.vx = 0;
      }
    }

    // --- Move Y and resolve (platforms are one-way: land on them from above) ---
    const wasOnGround = p.onGround;
    const impactVy = p.vy;
    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    let landed = null;
    for (const s of L.solids) {
      if (!this.overlaps(p, s)) continue;
      if (s.kind === "platform") {
        if (p.vy >= 0 && prevBottom <= s.y + 8) { p.y = s.y - p.h; landed = s; }
        continue;
      }
      if (p.vy > 0) { p.y = s.y - p.h; landed = s; }
      else if (p.vy < 0) { p.y = s.y + s.h; p.vy = 0; }
    }
    if (landed) {
      if (!wasOnGround && impactVy > 450) {
        p.squash = Math.min(1, impactVy / 1200);
        this.burst(p.x + p.w / 2, p.y + p.h, "#e7e5d5", 6, 90, "dust");
        Bus.emit("game:land", { vy: Math.round(impactVy) });
      }
      p.vy = 0; p.onGround = true; p.ground = landed; p.jumps = 0;
    } else {
      p.onGround = false; p.ground = null;
    }

    // Animation state
    if (p.onGround && Math.abs(p.vx) > 20) p.walkPhase += dt * Math.abs(p.vx) * 0.045;
    p.squash += (0 - p.squash) * Math.min(1, dt * 12);
    p.blinkT -= dt;
    if (p.blinkT <= 0) { p.blink = !p.blink; p.blinkT = p.blink ? 0.12 : 2 + Math.random() * 3; }
    if (p.moodT > 0) { p.moodT -= dt; if (p.moodT <= 0) p.mood = "normal"; }
    if (p.invuln > 0) p.invuln -= dt;
    p.wingGlow = Math.max(0, p.wingGlow - dt * 2);

    // Falling into a ravine
    if (p.y > WORLD.FALL_LIMIT && controllable) { this.onFall(); return; }

    // Bamboo / crystals / golden bamboo
    const pcx = p.x + p.w / 2, pcy = p.y + p.h / 2;
    for (const it of L.items) {
      if (it.collected) continue;
      if (Math.hypot(it.x - pcx, it.y - pcy) < 46) this.collect(it);
    }

    // Bombs
    this.updateBombs(dt, p, pcx, pcy);

    // Checkpoints
    for (const cp of L.checkpoints) {
      if (!cp.active && pcx > cp.x) {
        cp.active = true;
        this.respawnX = cp.x;
        this.floatText(cp.x + 22, G - 140, "Checkpoint!", "#fde68a", 22);
        Bus.emit("game:checkpoint", { x: Math.round(cp.x) });
        this.react("Saved!");
      }
    }

    // Gate guarded by a Banana API challenge
    const gate = L.gate;
    if (gate.state === "sealed" && controllable && p.x + p.w > gate.x + 34) {
      if (this.bamboo < L.target) {
        if (this.gateHintCd <= 0) {
          Bus.emit("game:gateBlocked", { need: L.target - this.bamboo });
          this.react(`Need ${L.target - this.bamboo} more bamboo!`);
          this.gateHintCd = 2.5;
        }
        p.x = gate.x + 34 - p.w - 2;
        p.vx = -170;
      } else {
        this.onGateReached();
      }
    }
    if (this.gateHintCd > 0) this.gateHintCd -= dt;
    if (gate.state === "opening") {
      gate.openT += dt;
      if (gate.openT > 1.4) gate.state = "open";
    }
    if (this.state === "celebrate") {
      this.celebrateT -= dt;
      if (Math.random() < dt * 10) this.burst(gate.x + gate.w / 2 + (Math.random() - 0.5) * 200, G - 120 - Math.random() * 120, Math.random() < 0.5 ? "#fde68a" : this.def.accent, 10, 220, "spark");
      if (this.celebrateT <= 0) this.completeLevel();
    }

    // Camera follows the panda with a little look-ahead
    const target = pcx - this.vw * 0.4 + p.facing * 50;
    this.camX += (Math.max(0, Math.min(L.length - this.vw, target)) - this.camX) * Math.min(1, dt * 5);

    this.hudTimer -= dt;
    if (this.hudTimer <= 0) { this.emitHud(); this.hudTimer = 0.12; }
  }

  updateBombs(dt, p, pcx, pcy) {
    const L = this.level, G = WORLD.GROUND_Y;
    // Sky bomb spawners (Secret World)
    const activeSky = L.bombs.filter((b) => b.kind === "sky" && b.state === "armed").length;
    for (const sp of L.spawners) {
      if (pcx < sp.x1 - 380 || pcx > sp.x2 + 120) continue;
      sp.timer -= dt;
      if (sp.timer <= 0 && activeSky < 3) {
        sp.timer = sp.interval;
        const bx = Math.max(sp.x1, Math.min(sp.x2, pcx + p.facing * (90 + Math.random() * 220)));
        L.bombs.push({ x: bx, y: this.camY - 60, r: 20, kind: "sky", state: "armed", falling: true, vx: 0, vy: 60, rot: 0, fuse: Math.random() * 10 });
      }
    }
    for (const b of L.bombs) {
      if (b.state !== "armed") continue;
      if (b.kind === "patrol") {
        b.x += b.speed * dt;
        if (b.x < b.x1) { b.x = b.x1; b.speed = Math.abs(b.speed); }
        if (b.x > b.x2) { b.x = b.x2; b.speed = -Math.abs(b.speed); }
        b.rot += (b.speed / b.r) * dt;
      } else if (b.kind === "sky") {
        if (b.falling) {
          b.vy += 900 * dt;
          b.y += b.vy * dt;
          b.rot += dt * 3;
          if (b.y >= G - b.r) { b.y = G - b.r; b.falling = false; b.landT = 1.1; this.burst(b.x, G, "#e7e5d5", 8, 120, "dust"); }
        } else {
          b.landT -= dt;
          if (b.landT <= 0) { b.state = "gone"; this.burst(b.x, b.y, "#fb923c", 14, 200, "spark"); this.ring(b.x, b.y, "#fb923c"); }
        }
      }
      if (Math.random() < dt * 8 && Math.abs(b.x - pcx) < this.vw) {
        this.particles.push({ x: b.x + 14, y: b.y - b.r - 12, vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 60, life: 0.35, max: 0.35, size: 2, color: "#fde68a", grav: 200, kind: "spark" });
      }
      // Circle vs box collision (slightly forgiving)
      const cx = Math.max(p.x, Math.min(b.x, p.x + p.w));
      const cy = Math.max(p.y, Math.min(b.y, p.y + p.h));
      if (Math.hypot(b.x - cx, b.y - cy) < b.r - 3 && this.state === "playing" && !this.challengeLock && p.invuln <= 0) {
        this.onBombHit(b);
        break;
      }
    }
    if (L.bombs.length > 60) L.bombs = L.bombs.filter((b) => b.state !== "gone");
  }

  overlaps(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  /* ---------------- Gameplay events ---------------- */
  collect(it) {
    it.collected = true;
    this.bamboo += 1;
    this.collectCount += 1;
    const pts = ITEM_POINTS[it.type] || 10;
    this.score += pts;
    const col = it.type === "golden" ? "#fde047" : it.type === "crystal" ? "#c4b5fd" : "#bef264";
    this.burst(it.x, it.y, col, 14, 220, "spark");
    this.ring(it.x, it.y, col);
    this.floatText(it.x, it.y - 24, `+${pts}`, col, it.type === "bamboo" ? 20 : 26);
    const p = this.player;
    p.mood = "munch"; p.moodT = 0.5;
    Bus.emit("game:itemCollected", { type: it.type, pts, bamboo: this.bamboo, target: this.level.target });
    if (this.collectCount === 1) this.react("Yum, bamboo!");
    else if (it.type === "golden") this.react("Golden bamboo!");
    else if (it.type === "crystal") this.react("Shiny!");
    else if (this.collectCount % 7 === 0) this.react(["Crunchy!", "Delicious!", "More please!", "Nom nom!"][Math.floor(Math.random() * 4)]);
    if (this.bamboo === this.level.target) {
      this.floatText(p.x + p.w / 2, p.y - 70, "Gate can open!", "#fde68a", 26);
      Bus.emit("game:targetReached", { levelId: this.def.id });
    }
    this.emitHud(true);
  }

  onBombHit(b) {
    const p = this.player;
    this.challengeLock = true;               // blocks duplicate puzzle windows
    b.state = "gone";
    this.burst(b.x, b.y, "#ef4444", 26, 360, "spark");
    this.burst(b.x, b.y, "#fbbf24", 16, 260, "spark");
    this.ring(b.x, b.y, "#f97316");
    this.shake = 0.45;
    p.mood = "shock"; p.moodT = 99;
    p.vx = 0;
    Input.reset();
    this.react("Eek! A bomb!");
    this.setState("challenge");
    Bus.emit("game:bombHit", { levelId: this.def.id, x: Math.round(b.x), firstEver: !Progress.data.challenges.c1 });
  }

  onGateReached() {
    const p = this.player;
    this.challengeLock = true;
    p.vx = 0;
    Input.reset();
    this.setState("gate");
    Bus.emit("game:gateReached", { levelId: this.def.id, context: this.def.gateChallenge });
  }

  /** Reaction to the result of a Banana API challenge (published by the UI). */
  onChallengeResolved(e) {
    if (!this.level || !this.player) return;
    const p = this.player;
    if (e.context === "defuse" && this.state === "challenge") {
      this.challengeLock = false;
      if (e.success) {
        this.score += e.reward;
        this.challengeReward += e.reward;
        p.mood = "happy"; p.moodT = 1.4; p.invuln = 1.2;
        this.floatText(p.x + p.w / 2, p.y - 40, `Defused! +${e.reward}`, "#86efac", 26);
        this.burst(p.x + p.w / 2, p.y + 20, "#86efac", 20, 260, "spark");
        this.react("Phew, defused!");
        this.setState("playing");
      } else {
        this.setState("playing");
        this.loseLife("bomb");
      }
      this.emitHud(true);
    } else if (["c2", "c3", "final"].includes(e.context) && this.state === "gate") {
      if (e.success) {
        this.score += e.reward;
        this.challengeReward += e.reward;
        this.level.gate.state = "opening";
        this.level.gate.openT = 0;
        p.dance = true; p.mood = "happy"; p.moodT = 99;
        this.react("The seal is broken!");
        this.celebrateT = 2.6;
        this.setState("celebrate");
      } else {
        p.x -= 150; p.vx = 0; p.mood = "normal";
        this.challengeLock = false;
        this.setState("playing");
      }
      this.emitHud(true);
    }
  }

  loseLife(reason) {
    const p = this.player;
    this.lives -= 1;
    this.livesLost += 1;
    p.mood = "hurt"; p.moodT = 1; p.invuln = 2;
    this.shake = Math.max(this.shake, 0.3);
    Bus.emit("game:lifeLost", { lives: this.lives, reason });
    this.react(this.lives > 0 ? "Ouch!" : "Oh no…");
    this.emitHud(true);
    if (this.lives <= 0) {
      this.setState("over");
      Bus.emit("game:over", { levelId: this.def.id, score: this.score, bamboo: this.bamboo });
    }
  }

  onFall() {
    Bus.emit("game:fell", { x: Math.round(this.player.x) });
    this.loseLife("fall");
    if (this.lives > 0) {
      const p = this.player;
      p.x = this.respawnX - p.w / 2;
      p.y = WORLD.GROUND_Y - p.h - 120;
      p.vx = 0; p.vy = 0;
      this.camX = Math.max(0, p.x - this.vw * 0.4);
      this.burst(p.x + p.w / 2, p.y + p.h / 2, "#fde68a", 18, 200, "spark");
    }
  }

  completeLevel() {
    const L = this.level;
    const livesBonus = this.lives * 100;
    const allBamboo = this.bamboo >= L.totalBamboo;
    const stars = 1 + (this.livesLost === 0 ? 1 : 0) + (this.bamboo >= Math.ceil(L.totalBamboo * 0.85) ? 1 : 0);
    const finalScore = this.score + livesBonus;
    this.player.dance = true;
    this.setState("complete");
    Bus.emit("level:completed", {
      levelId: this.def.id, score: finalScore, bamboo: this.bamboo, total: L.totalBamboo,
      livesLeft: this.lives, livesLost: this.livesLost, reward: this.challengeReward, livesBonus, stars, allBamboo
    });
  }

  emitHud(force = false) {
    if (!this.level || !this.player) return;
    const gate = this.level.gate;
    Bus.emit("hud:update", {
      score: this.score, bamboo: this.bamboo, target: this.level.target, lives: this.lives,
      progress: Math.max(0, Math.min(1, (this.player.x + this.player.w) / (gate.x + 40))), force
    });
  }

  react(text) {
    const p = this.player;
    if (!p) return;
    Bus.emit("panda:react", {
      text,
      x: (p.x + p.w / 2 - this.camX) * this.scale,
      y: (p.y - 34 - this.camY) * this.scale
    });
  }

  /* ---------------- Particles ---------------- */
  burst(x, y, color, n, speed, kind = "spark") {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.65);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (kind === "dust" ? 40 : 60),
        life: kind === "dust" ? 0.45 : 0.6 + Math.random() * 0.4, max: 1,
        size: kind === "dust" ? 4 + Math.random() * 5 : 2 + Math.random() * 3.5,
        color, grav: kind === "dust" ? 0 : 520, kind
      });
    }
    if (this.particles.length > 500) this.particles.splice(0, this.particles.length - 500);
  }

  ring(x, y, color) { this.particles.push({ x, y, life: 0.45, max: 0.45, size: 6, color, kind: "ring", vx: 0, vy: 0, grav: 0 }); }

  floatText(x, y, text, color = "#fff", size = 20) { this.floaters.push({ x, y, text, color, size, life: 1.1 }); }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const q = this.particles[i];
      q.life -= dt;
      if (q.life <= 0) { this.particles.splice(i, 1); continue; }
      q.vy += (q.grav || 0) * dt;
      q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.kind === "dust") { q.vx *= 0.92; q.vy *= 0.92; q.size += dt * 10; }
      if (q.kind === "ring") q.size += dt * 160;
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt; f.y -= 46 * dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }
  }

  /* ---------------- Rendering ---------------- */
  render() {
    const c = this.ctx, L = this.level;
    c.setTransform(this.dpr * this.scale, 0, 0, this.dpr * this.scale, 0, 0);
    const sx = this.shake > 0 ? (Math.random() - 0.5) * 18 * this.shake : 0;
    const sy = this.shake > 0 ? (Math.random() - 0.5) * 18 * this.shake : 0;
    const t = this.t;
    c.save();
    c.translate(sx, sy);

    this.env.drawBackdrop(c, this.camX, this.camY, this.vw, this.vh, t);

    c.save();
    c.translate(-this.camX, -this.camY);
    const x0 = this.camX - 220, x1 = this.camX + this.vw + 220;
    const vis = (x, w = 0) => x + w > x0 && x < x1;

    this.env.drawAbyss(c, this.camX, this.camY, this.vw, this.vh);
    for (const s of L.solids) if (s.kind === "ground" && vis(s.x, s.w)) this.env.drawGround(c, s, t);
    for (const d of L.decor) if (vis(d.x)) this.env.drawDecor(c, d, t);
    for (const cp of L.checkpoints) if (vis(cp.x)) this.env.drawCheckpoint(c, cp, t);
    if (vis(L.gate.x, L.gate.w)) {
      const hint = this.player && this.state === "playing" && this.bamboo < L.target && Math.abs(this.player.x - L.gate.x) < 600
        ? `Need ${L.target - this.bamboo} more bamboo` : null;
      this.env.drawGate(c, L.gate, t, { hint });
    }
    for (const s of L.solids) {
      if (!vis(s.x, s.w)) continue;
      if (s.kind === "rock") this.env.drawRock(c, s, t);
      else if (s.kind === "platform") this.env.drawPlatform(c, s, t);
    }
    for (const it of L.items) if (!it.collected && vis(it.x)) this.env.drawItem(c, it, t);
    for (const b of L.bombs) if (b.state === "armed" && vis(b.x)) this.env.drawBomb(c, b, t);

    if (this.player) this.drawPlayer(c, t);

    // Particles
    for (const q of this.particles) {
      const a = Math.max(0, q.life / (q.max || 1));
      c.globalAlpha = Math.min(1, a * 1.4);
      if (q.kind === "ring") {
        c.strokeStyle = q.color; c.lineWidth = 3 * a + 0.5;
        c.beginPath(); c.arc(q.x, q.y, q.size, 0, Math.PI * 2); c.stroke();
      } else if (q.kind === "dust") {
        c.fillStyle = q.color; c.globalAlpha = a * 0.5;
        c.beginPath(); c.arc(q.x, q.y, q.size, 0, Math.PI * 2); c.fill();
      } else {
        c.fillStyle = q.color;
        c.beginPath(); c.arc(q.x, q.y, q.size, 0, Math.PI * 2); c.fill();
      }
    }
    c.globalAlpha = 1;
    // Floating score text
    c.textAlign = "center";
    for (const f of this.floaters) {
      c.globalAlpha = Math.min(1, f.life * 2);
      c.font = `800 ${f.size}px "Baloo 2", system-ui, sans-serif`;
      c.lineWidth = 4; c.strokeStyle = "rgba(0,0,0,0.55)";
      c.strokeText(f.text, f.x, f.y);
      c.fillStyle = f.color;
      c.fillText(f.text, f.x, f.y);
    }
    c.globalAlpha = 1;
    c.textAlign = "start";
    c.restore();

    const focusX = this.player ? this.player.x + this.player.w / 2 - this.camX : null;
    this.env.drawForeground(c, this.camX, this.camY, this.vw, this.vh, t, focusX);
    this.env.drawAmbient(c, this.vw, this.vh, t);
    c.restore();
  }

  drawPlayer(c, t) {
    const p = this.player, L = this.level;
    const fx = p.x + p.w / 2, fy = p.y + p.h;
    // Shadow on the surface below the panda
    let surf = Infinity;
    for (const s of L.solids) if (fx > s.x && fx < s.x + s.w && s.y >= fy - 4 && s.y < surf) surf = s.y;
    if (surf < Infinity) {
      const hgt = surf - fy;
      const k = Math.max(0.25, 1 - hgt / 300);
      c.fillStyle = `rgba(0,0,0,${0.32 * k})`;
      c.beginPath(); c.ellipse(fx, surf + 2, 30 * k, 7 * k, 0, 0, Math.PI * 2); c.fill();
    }
    // Invulnerability flicker
    const alpha = p.invuln > 0 && this.state === "playing" ? (Math.sin(t * 40) > 0 ? 0.35 : 0.95) : 1;
    PandaRenderer.draw(c, fx, fy, {
      facing: p.facing, t, walkPhase: p.walkPhase, speed: Math.min(1, Math.abs(p.vx) / PHYS.MOVE), speedRaw: Math.abs(p.vx),
      air: !p.onGround, vy: p.vy, squash: p.squash, mood: p.mood, dance: p.dance, blink: p.blink,
      scarf: this.env.theme.scarf, alpha, wings: this.def.doubleJump, wingGlow: p.wingGlow, scale: 1.05
    });
  }
}
