/* =====================================================================
 * game/levels.js – Level, challenge and achievement definitions
 * ---------------------------------------------------------------------
 * Pure data + a deterministic level generator. Each level is built from
 * "sections" (flat ground, gaps, rocks, platforms, bombs…) chosen with a
 * seeded random generator, so every player sees the same layout and the
 * layout is the same after a refresh.
 * ===================================================================== */

const WORLD = { HEIGHT: 720, GROUND_Y: 590, FALL_LIMIT: 860 };

const LEVELS = [
  {
    id: "forest",
    number: 1,
    name: "Bamboo Forest",
    tagline: "Where every adventure begins",
    description: "Sunlit groves, mossy rocks and a few sleepy bombs. Meet your first Banana API challenge here.",
    theme: "forest",
    music: "forest",
    seed: 20261,
    length: 5400,
    gapRange: [80, 125],
    rockMax: 90,
    targetRatio: 0.6,
    sections: { flat: 3, rock: 3, gap: 2, platforms: 2, bombJump: 3 },
    bombStyle: "static",
    doubleJump: false,
    gateChallenge: "c2",
    gateName: "Forest Gate",
    requirementText: "Available from the start",
    accent: "#4ade80",
    accentGlow: "rgba(74, 222, 128, 0.45)"
  },
  {
    id: "valley",
    number: 2,
    name: "Mystic Bamboo Valley",
    tagline: "Moonlight, lanterns and rolling bombs",
    description: "Floating stones over deep ravines, rolling bombs and glowing crystals under a twilight sky.",
    theme: "valley",
    music: "valley",
    seed: 77031,
    length: 6800,
    gapRange: [105, 150],
    rockMax: 110,
    targetRatio: 0.6,
    sections: { flat: 2, rock: 2, gap: 2, platforms: 2, pitPlatforms: 3, patrol: 3, stairs: 1, bombJump: 2 },
    bombStyle: "patrol",
    doubleJump: false,
    gateChallenge: "c3",
    gateName: "Crystal Arch",
    requires: "c2",
    requirementText: "Solve Banana API Challenge Level 2",
    accent: "#a78bfa",
    accentGlow: "rgba(167, 139, 250, 0.5)"
  },
  {
    id: "secret",
    number: 3,
    name: "Panda's Secret World",
    tagline: "The legend of the Golden Bamboo",
    description: "Floating islands, moving clouds and bombs falling from the sky. Spirit Wings grant a double jump.",
    theme: "secret",
    music: "secret",
    seed: 424242,
    length: 8000,
    gapRange: [115, 165],
    rockMax: 110,
    targetRatio: 0.62,
    sections: { flat: 1, gap: 2, pitPlatforms: 2, patrol: 2, moving: 3, skyBombs: 3, stairs: 2, bombJump: 1 },
    bombStyle: "patrol",
    doubleJump: true,
    goldenBamboo: true,
    gateChallenge: "final",
    gateName: "Golden Shrine",
    requires: "c3",
    requirementText: "Solve Banana API Challenge Level 3",
    accent: "#fbbf24",
    accentGlow: "rgba(251, 191, 36, 0.5)"
  }
];

const LEVEL_BY_ID = Object.fromEntries(LEVELS.map((l) => [l.id, l]));

/**
 * Banana API challenge stages. The API itself has no difficulty levels –
 * progression (rounds, rewards, unlocks) is implemented by the game.
 */
const CHALLENGE_DEFS = {
  defuse: {
    progressKey: "c1",
    theme: "ember",
    tier: "API Challenge · Level 1",
    title: "Bomb Defuse",
    desc: "A bomb is ticking! Solve the University Banana API puzzle to defuse it.",
    rounds: 1,
    reward: 50,
    forfeitLabel: "Take the Hit (−1 life)",
    wrongEndsChallenge: true
  },
  c2: {
    progressKey: "c2",
    theme: "mystic",
    tier: "API Challenge · Level 2",
    title: "Valley Gate Seal",
    desc: "An ancient seal blocks the road to Mystic Bamboo Valley. Solve a fresh API puzzle to break it.",
    rounds: 1,
    reward: 150,
    unlocks: "valley",
    forfeitLabel: "Step Back"
  },
  c3: {
    progressKey: "c3",
    theme: "blossom",
    tier: "API Challenge · Level 3",
    title: "Secret World Trial",
    desc: "Solve 2 API puzzles in a row to open the path to Panda's Secret World.",
    rounds: 2,
    reward: 300,
    unlocks: "secret",
    forfeitLabel: "Step Back"
  },
  final: {
    progressKey: "final",
    theme: "golden",
    tier: "Final API Challenge",
    title: "Golden Shrine Seal",
    desc: "The last seal of the Golden Shrine. Solve it to claim the Golden Bamboo!",
    rounds: 1,
    reward: 500,
    forfeitLabel: "Step Back"
  },
  practice: {
    progressKey: null,
    theme: "rainbow",
    tier: "Live API Demo",
    title: "Banana API Live Demo",
    desc: "A real puzzle requested live from the University Banana API. No effect on your game.",
    rounds: 1,
    reward: 0,
    forfeitLabel: "Close"
  }
};

const ACHIEVEMENTS = [
  { id: "first_bamboo",   name: "First Bite",      desc: "Collect your first bamboo",              icon: "bamboo" },
  { id: "bomb_whisperer", name: "Bomb Whisperer",  desc: "Defuse a bomb with the Banana API",      icon: "bolt" },
  { id: "valley_key",     name: "Valley Key",      desc: "Solve API Challenge Level 2",            icon: "unlock" },
  { id: "secret_keeper",  name: "Secret Keeper",   desc: "Solve API Challenge Level 3",            icon: "unlock" },
  { id: "golden_panda",   name: "Golden Panda",    desc: "Break the final Golden Shrine seal",     icon: "trophy" },
  { id: "flawless",       name: "Flawless",        desc: "Finish a world without losing a life",   icon: "heart" },
  { id: "clean_sweep",    name: "Clean Sweep",     desc: "Collect every bamboo in a world",        icon: "star" },
  { id: "bamboo_hoarder", name: "Bamboo Hoarder",  desc: "Collect 150 bamboo in total",            icon: "bamboo" },
  { id: "puzzle_master",  name: "Puzzle Master",   desc: "Solve 8 Banana API puzzles",             icon: "star" }
];

/* ---------- Deterministic random numbers (mulberry32) ---------- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Level generator ---------- */
const LevelFactory = {
  build(def) {
    const rng = mulberry32(def.seed);
    const R = (a, b) => a + rng() * (b - a);
    const RI = (a, b) => Math.floor(R(a, b + 1));
    const chance = (p) => rng() < p;
    const G = WORLD.GROUND_Y;
    const special = def.goldenBamboo ? "golden" : def.theme === "valley" ? "crystal" : "bamboo";

    const L = { def, solids: [], items: [], bombs: [], spawners: [], checkpoints: [], decor: [], gate: null, length: 0 };

    const ground = (x, w) => L.solids.push({ kind: "ground", x, y: G, w, h: WORLD.HEIGHT - G + 400 });
    const platform = (x, y, w, extra = {}) => { const p = { kind: "platform", x, y, w, h: 24, ...extra }; L.solids.push(p); return p; };
    const rock = (x, w, h) => L.solids.push({ kind: "rock", x, y: G - h, w, h: h + 6 });
    const item = (x, y, type = "bamboo") => L.items.push({ x, y, type, collected: false, phase: rng() * Math.PI * 2 });
    const row = (x, y, n, sp = 58, type) => { for (let i = 0; i < n; i++) item(x + i * sp, y, type); };
    const arc = (x0, x1, yBase, height, n, type) => {
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        item(x0 + (x1 - x0) * t, yBase - Math.sin(t * Math.PI) * height, type);
      }
    };
    const bomb = (x, y, kind = "static", extra = {}) =>
      L.bombs.push({ x, y, r: 22, kind, state: "armed", vx: 0, vy: 0, rot: 0, fuse: rng() * 10, ...extra });

    const S = {
      flat(x) {
        const w = R(420, 600); ground(x, w);
        row(x + 80, G - 34, RI(3, 4), 60);
        if (chance(0.35)) item(x + w - 90, G - 150, special);
        return x + w;
      },
      rock(x) {
        const w = R(460, 580); ground(x, w);
        const rw = R(70, 100), rh = R(55, def.rockMax), rx = x + w / 2 - rw / 2;
        rock(rx, rw, rh);
        item(rx + rw / 2, G - rh - 42);
        item(rx - 70, G - 34);
        item(rx + rw + 70, G - 34);
        return x + w;
      },
      gap(x) {
        const gw = R(def.gapRange[0], def.gapRange[1]);
        arc(x - 30, x + gw + 30, G - 70, 120, 3);
        const lw = R(300, 420); ground(x + gw, lw);
        return x + gw + lw;
      },
      platforms(x) {
        const w = R(660, 820); ground(x, w);
        const p1x = x + R(120, 170);
        platform(p1x, G - 150, 170);
        row(p1x + 40, G - 150 - 36, 2, 90);
        if (chance(0.6)) {
          const p2x = p1x + R(220, 270);
          platform(p2x, G - 275, 150);
          item(p2x + 75, G - 275 - 38, special);
        }
        if (def.bombStyle !== "static" || chance(0.5)) bomb(p1x + 85, G - 22);
        return x + w;
      },
      bombJump(x) {
        const w = R(520, 640); ground(x, w);
        const bx = x + w / 2;
        bomb(bx, G - 22);
        arc(bx - 120, bx + 120, G - 60, 140, 4);
        return x + w;
      },
      pitPlatforms(x) {
        const g1 = R(110, 140), pw = R(130, 160), py = G - R(50, 110);
        platform(x + g1, py, pw);
        item(x + g1 + pw / 2, py - 38);
        let cx = x + g1 + pw;
        if (chance(0.5)) {
          const g2 = R(100, 130), pw2 = R(120, 150), py2 = G - R(90, 150);
          platform(cx + g2, py2, pw2);
          item(cx + g2 + pw2 / 2, py2 - 38, special);
          cx += g2 + pw2;
        }
        const g3 = R(100, 135), lw = R(320, 420);
        ground(cx + g3, lw);
        return cx + g3 + lw;
      },
      patrol(x) {
        const w = R(620, 760); ground(x, w);
        const x1 = x + 130, x2 = x + w - 130;
        bomb(R(x1, x2), G - 22, "patrol", { x1, x2, speed: R(90, 140) * (chance(0.5) ? 1 : -1) });
        row(x + 160, G - 150, 4, 95);
        return x + w;
      },
      moving(x) {
        const pit = R(420, 470), pw = 130, cx = x + pit / 2;
        platform(cx - pw / 2, G - R(40, 80), pw, { moving: true, baseX: cx - pw / 2, range: R(90, 120), speed: R(0.8, 1.15), phase: rng() * Math.PI * 2, dx: 0 });
        arc(x + 40, x + pit - 40, G - 150, 50, 3);
        const lw = R(320, 400); ground(x + pit, lw);
        return x + pit + lw;
      },
      skyBombs(x) {
        const w = R(640, 780); ground(x, w);
        L.spawners.push({ x1: x + 80, x2: x + w - 80, timer: R(0.4, 1.0), interval: R(1.7, 2.3) });
        row(x + 130, G - 34, 5, 110);
        item(x + w / 2, G - 175, special);
        return x + w;
      },
      stairs(x) {
        const w = R(720, 820); ground(x, w);
        const s0 = x + 120;
        for (let i = 0; i < 3; i++) {
          platform(s0 + i * 170, G - 110 - i * 95, 130);
          item(s0 + i * 170 + 65, G - 110 - i * 95 - 38, i === 2 ? special : "bamboo");
        }
        if (chance(0.6)) {
          if (def.bombStyle === "static") bomb(s0 + 255, G - 22);
          else bomb(s0 + 255, G - 22, "patrol", { x1: s0 + 60, x2: s0 + 470, speed: 110 });
        }
        return x + w;
      }
    };

    // Start area
    ground(0, 780);
    row(400, G - 34, 3, 70);
    L.checkpoints.push({ x: 140, active: true, start: true });
    let x = 780, lastCp = 0, prev = null;

    const weighted = Object.entries(def.sections);
    const totalW = weighted.reduce((s, [, w]) => s + w, 0);
    const pick = () => {
      let r = rng() * totalW;
      for (const [k, w] of weighted) { r -= w; if (r <= 0) return k; }
      return weighted[0][0];
    };

    while (x < def.length) {
      let type = pick();
      if (type === prev) type = pick();
      x = S[type](x);
      if (x - lastCp > 1400 && type !== "patrol" && type !== "skyBombs") {
        L.checkpoints.push({ x: x - 60, active: false });
        lastCp = x;
      }
      prev = type;
    }

    // Finale: the gate guarded by a Banana API seal
    ground(x, 1050);
    row(x + 140, G - 34, 4, 70);
    L.gate = { x: x + 580, y: G, w: 180, h: 250, state: "sealed", openT: 0 };
    L.length = x + 1050;

    // Merge ground segments that touch so the terrain has no seams
    const grounds = L.solids.filter((s) => s.kind === "ground").sort((a, b) => a.x - b.x);
    const merged = [];
    for (const g of grounds) {
      const last = merged[merged.length - 1];
      if (last && Math.abs(last.x + last.w - g.x) < 1) last.w = g.x + g.w - last.x;
      else merged.push(g);
    }
    L.solids = [...merged, ...L.solids.filter((s) => s.kind !== "ground")];

    // Background decoration on ground segments (no collision)
    const decorKinds = { forest: ["fern", "grass", "mushroom", "flower", "grass"], valley: ["crystal", "grass", "glowshroom", "fern"], secret: ["flower", "grass", "blossom", "crystal"] }[def.theme];
    for (const s of L.solids) {
      if (s.kind !== "ground") continue;
      for (let dx = s.x + 30 + R(0, 60); dx < s.x + s.w - 30; dx += R(80, 190)) {
        L.decor.push({ x: dx, kind: decorKinds[RI(0, decorKinds.length - 1)], scale: R(0.7, 1.25), flip: chance(0.5), phase: rng() * 6.28 });
      }
    }

    L.totalBamboo = L.items.length;
    L.target = Math.max(5, Math.round(L.totalBamboo * def.targetRatio));
    return L;
  }
};
