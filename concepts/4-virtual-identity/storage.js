/* #####################################################################
 *  CONCEPT 4 of 4 - VIRTUAL IDENTITY (where identity data is kept)
 *  ---------------------------------------------------------------
 *  IN SIMPLE WORDS:
 *  - Cookies    -> small values: who is logged in + session token.
 *  - localStorage -> bigger data: accounts (salt + hash) and save games.
 *  - ProgressStore -> every player gets their OWN save ("pba_progress_<name>"),
 *    so unlocked worlds and scores belong to your identity and survive a
 *    page refresh.
 *  Read more: the README.md in this folder.
 * ##################################################################### */

/* =====================================================================
 * storage.js – Cookies, localStorage and player progress
 * ---------------------------------------------------------------------
 * THEME: Virtual identity (persistence side).
 *  - CookieStorageRepository: kept from the original game. Cookies hold the
 *    small identity values (username, session token, consent).
 *    Falls back to localStorage because Chrome blocks cookies on file:// pages.
 *  - LocalStore: safe JSON wrapper around localStorage.
 *  - ProgressStore: per-player progress (unlocked locations, challenges,
 *    scores, achievements). Saved under "pba_progress_<player>" so every
 *    virtual identity has its own save game that survives a refresh.
 * ===================================================================== */

class CookieStorageRepository {
  static setCookie(name, value, days = 30) {
    const expires = days > 0 ? `; expires=${new Date(Date.now() + days * 864e5).toUTCString()}` : "";
    document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}${expires}; path=/; SameSite=Lax`;
    try { localStorage.setItem("ck_" + name, value); } catch { /* storage disabled */ }
  }

  static getCookie(name) {
    const target = encodeURIComponent(name) + "=";
    for (const part of document.cookie.split("; ")) {
      if (part.startsWith(target)) return decodeURIComponent(part.slice(target.length));
    }
    try { return localStorage.getItem("ck_" + name); } catch { return null; }
  }

  static deleteCookie(name) {
    document.cookie = `${encodeURIComponent(name)}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
    try { localStorage.removeItem("ck_" + name); } catch { /* ignore */ }
  }

  static setJSON(key, obj, days = 30) { this.setCookie(key, JSON.stringify(obj), days); }

  static getJSON(key, fallback = null) {
    try {
      const raw = this.getCookie(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  }
}

const LocalStore = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  },
  remove(key) {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  }
};

/* ---------- Player progress ---------- */

const LOCATION_IDS = ["forest", "valley", "secret"];

/**
 * Declarative unlock rules – the single source of truth for the
 * location unlock system. Each rule receives the progress data.
 */
const UNLOCK_RULES = {
  forest: () => true,                         // available from the start
  valley: (p) => p.challenges.c2 === true,    // Banana API Challenge Level 2
  secret: (p) => p.challenges.c3 === true     // Banana API Challenge Level 3 (trial)
};

function defaultProgress() {
  return {
    version: 2,
    unlocked: { forest: true, valley: false, secret: false },
    completed: { forest: false, valley: false, secret: false },
    challenges: { c1: false, c2: false, c3: false, final: false },
    bestScores: { forest: 0, valley: 0, secret: 0 },
    bestStars: { forest: 0, valley: 0, secret: 0 },
    rewardPoints: 0,       // points earned from API challenges
    totalBamboo: 0,
    puzzlesSolved: 0,
    puzzlesAttempted: 0,
    achievements: [],
    pendingUnlock: null,   // location waiting for its unlock animation
    gameCompleted: false,
    finalScore: 0,
    updatedAt: null
  };
}

class ProgressStore {
  constructor() {
    this.owner = "guest";
    this.data = defaultProgress();
  }

  static keyFor(owner) { return `pba_progress_${owner}`; }

  /** Load the save game for a virtual identity (or "guest"). */
  load(owner = "guest") {
    this.owner = owner || "guest";
    const saved = LocalStore.get(ProgressStore.keyFor(this.owner), null);
    const base = defaultProgress();
    if (saved && typeof saved === "object") {
      // Merge so that saves from older versions still get new fields.
      for (const k of Object.keys(base)) {
        if (saved[k] === undefined) continue;
        base[k] = (base[k] && typeof base[k] === "object" && !Array.isArray(base[k]))
          ? { ...base[k], ...saved[k] }
          : saved[k];
      }
    }
    this.data = base;
    this.evaluateUnlocks(false);
    Bus.emit("progress:loaded", { owner: this.owner, unlocked: { ...this.data.unlocked } });
    return this.data;
  }

  save() {
    this.data.updatedAt = new Date().toISOString();
    LocalStore.set(ProgressStore.keyFor(this.owner), this.data);
    Bus.emit("progress:saved", { owner: this.owner });
  }

  isUnlocked(id) { return !!this.data.unlocked[id]; }

  /** Apply UNLOCK_RULES. Newly unlocked locations queue an unlock animation. */
  evaluateUnlocks(announce = true) {
    const newly = [];
    for (const id of LOCATION_IDS) {
      if (!this.data.unlocked[id] && UNLOCK_RULES[id](this.data)) {
        this.data.unlocked[id] = true;
        newly.push(id);
      }
    }
    if (newly.length && announce) {
      this.data.pendingUnlock = newly[newly.length - 1];
      this.save();
      newly.forEach((id) => Bus.emit("location:unlocked", { id }));
    }
    return newly;
  }

  completeChallenge(id) {
    if (!(id in this.data.challenges)) return [];
    const first = !this.data.challenges[id];
    this.data.challenges[id] = true;
    this.save();
    if (first) Bus.emit("progress:challengeCompleted", { id });
    return this.evaluateUnlocks(true);
  }

  recordPuzzle(correct) {
    this.data.puzzlesAttempted += 1;
    if (correct) this.data.puzzlesSolved += 1;
    this.save();
  }

  addReward(points) {
    this.data.rewardPoints += points;
    this.save();
  }

  recordLevel(levelId, { score, bamboo, stars }) {
    this.data.completed[levelId] = true;
    this.data.bestScores[levelId] = Math.max(this.data.bestScores[levelId] || 0, score);
    this.data.bestStars[levelId] = Math.max(this.data.bestStars[levelId] || 0, stars);
    this.data.totalBamboo += bamboo;
    this.save();
  }

  /** Returns true when the achievement is new. */
  addAchievement(id) {
    if (this.data.achievements.includes(id)) return false;
    this.data.achievements.push(id);
    this.save();
    return true;
  }

  consumePendingUnlock() {
    const id = this.data.pendingUnlock;
    if (id) { this.data.pendingUnlock = null; this.save(); }
    return id;
  }

  bestTotal() {
    return Object.values(this.data.bestScores).reduce((a, b) => a + b, 0);
  }

  reset() {
    this.data = defaultProgress();
    this.save();
    Bus.emit("progress:reset", { owner: this.owner });
  }
}

const Progress = new ProgressStore();
