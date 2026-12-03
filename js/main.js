/* =====================================================================
 * main.js – Application bootstrap & orchestration
 * ---------------------------------------------------------------------
 * Wires the modules together through the EventBus:
 *   GameEngine  ──events──►  ChallengeController (Banana API UI)
 *        ▲                          │
 *        └──── challenge:resolved ──┘──► App: progress, unlocks, rewards
 * App owns navigation (title ↔ locations ↔ game) and the reward /
 * achievement rules.
 * ===================================================================== */

const App = {
  game: null,
  lastLevelId: "forest",

  init() {
    Icons.hydrate();
    Input.init();
    AudioManager.bindEvents();
    ApiLog.init();

    // Virtual identity: restore the session from cookies, then load that player's save.
    AuthIdentityService.ensureDemoAccount();
    const user = AuthIdentityService.restoreSession();
    UI.currentUser = user;
    Progress.load(user || "guest");

    this.game = new GameEngine(document.getElementById("gameCanvas"));
    ChallengeController.init();
    UI.init();
    Lab.init();
    DiagnosticsSuite.renderSkeleton();
    Telemetry.render();

    this.bindNavigation();
    this.bindGameFlow();

    // Browsers only allow sound after a user gesture.
    const unlockAudio = () => { AudioManager.unlock(); AudioManager.resumeTrack(); };
    window.addEventListener("pointerdown", unlockAudio, { once: true });
    window.addEventListener("keydown", unlockAudio, { once: true });
    AudioManager.playTrack("title");

    // The app is a fixed full-screen surface: never let focus() or scrollIntoView() shift it.
    const app = document.getElementById("app");
    app.addEventListener("scroll", () => { app.scrollTop = 0; app.scrollLeft = 0; });

    Bus.emit("app:ready", { user: user || "guest", unlocked: { ...Progress.data.unlocked } });
  },

  /* ---------------- Navigation ---------------- */
  goToTitle() {
    Lab.close();
    this.hideAllOverlays();
    this.game.setAttract(LEVEL_BY_ID[this.lastLevelId].theme);
    UI.showScreen("titleScreen");
    UI.syncIdentity();
    UI.titleMascot.setMood("dance");
    AudioManager.playTrack("title");
  },

  async goToMap() {
    Lab.close();
    this.hideAllOverlays();
    this.game.setAttract(LEVEL_BY_ID[this.lastLevelId].theme);
    UI.showScreen("mapScreen");
    UI.renderMap();
    AudioManager.playTrack("title");
    const pending = Progress.consumePendingUnlock();
    if (pending) {
      await UI.playUnlockAnimation(pending);
      const card = document.querySelector(`.loc-card[data-level="${pending}"]`);
      card?.classList.add("unlocking");
    }
  },

  goToLab() {
    this.hideAllOverlays();
    this.game.setAttract("valley");
    UI.showScreen("labScreen");
    AudioManager.playTrack("challenge");
    Lab.open();
  },

  openReset() {
    const who = UI.currentUser ? `player "${UI.currentUser}"` : "the Guest player";
    document.getElementById("resetNote").textContent = `This resets the saved game for ${who} so you can play the whole adventure again from World 1.`;
    UIUtil.show(document.getElementById("resetModal"));
  },

  /** Play from the beginning: wipes this identity's progress (not the account). */
  resetProgress() {
    Progress.reset();
    const user = UI.currentUser;
    if (user) {
      const accounts = AuthIdentityService.getAccounts();
      if (accounts[user]) { accounts[user].highScore = 0; AuthIdentityService.saveAccounts(accounts); }
    } else {
      CookieStorageRepository.deleteCookie("panda_guest_highscore");
    }
    this.lastLevelId = "forest";
    UIUtil.hide(document.getElementById("resetModal"));
    UI.syncIdentity();
    UI.renderChallengeChips();
    if (document.getElementById("mapScreen").classList.contains("active")) { UI.renderMap(); this.game.setAttract("forest"); }
    UI.toast("Fresh start!", { sub: "All worlds locked again – the adventure begins in Bamboo Forest", icon: "refresh" });
    Bus.emit("progress:resetByPlayer", { owner: Progress.owner });
  },

  async revealUnlockOnMap() {
    const pending = Progress.consumePendingUnlock();
    if (!pending) { UI.renderMap(); return; }
    await UI.playUnlockAnimation(pending);
    UI.renderMap();
    document.querySelector(`.loc-card[data-level="${pending}"]`)?.classList.add("unlocking");
    this.game.setAttract(LEVEL_BY_ID[pending].theme);
  },

  startLevel(id) {
    if (!Progress.isUnlocked(id)) {
      UI.toast("That location is still locked", { sub: LEVEL_BY_ID[id].requirementText, icon: "lock", kind: "api" });
      return;
    }
    const def = LEVEL_BY_ID[id];
    Lab.close();
    this.lastLevelId = id;
    this.hideAllOverlays();
    UI.enterGame(def);
    this.game.start(id);
    AudioManager.playTrack(def.music);
    const gateText = { c2: "Banana API Challenge Level 2", c3: "Banana API Challenge Level 3", final: "the Final Banana API Challenge" }[def.gateChallenge];
    UI.showObjective(`World ${def.number}: ${def.name}`, `Collect ${this.game.level.target} bamboo, then break the gate seal with ${gateText}`, 4600);
  },

  /** Continue = the furthest unlocked world that hasn't been cleared yet. */
  continueTarget() {
    const p = Progress.data;
    for (const id of LOCATION_IDS) if (p.unlocked[id] && !p.completed[id]) return id;
    for (const id of [...LOCATION_IDS].reverse()) if (p.unlocked[id]) return id;
    return "forest";
  },

  hideAllOverlays() {
    ["pauseOverlay", "levelCompleteOverlay", "gameOverOverlay", "completionOverlay", "devPanel", "resetModal"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el.hidden) UIUtil.hide(el);
    });
  },

  togglePause() {
    if (ChallengeController.isOpen) return;
    if (this.game.state === "playing") this.game.pause("player");
    else if (this.game.state === "paused") this.resumeGame();
  },

  resumeGame() {
    UIUtil.hide(document.getElementById("pauseOverlay"));
    this.game.resume();
  },

  onIdentityChanged(username) {
    UI.currentUser = username;
    Progress.load(username || "guest");
    UI.syncIdentity();
    UI.renderChallengeChips();
    if (document.getElementById("mapScreen").classList.contains("active")) UI.renderMap();
  },

  /* ---------------- Rewards & achievements ---------------- */
  award(id) {
    if (!Progress.addAchievement(id)) return;
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    UI.toast(`Achievement: ${a.name}`, { sub: a.desc, icon: a.icon, kind: "achievement", ms: 3800 });
    Bus.emit("achievement:unlocked", { id });
  },

  /* ---------------- Event wiring ---------------- */
  bindNavigation() {
    const $ = (id) => document.getElementById(id);
    const click = (id, fn) => $(id).addEventListener("click", () => { Bus.emit("ui:click"); fn(); });

    click("playBtn", () => this.startLevel(this.continueTarget()));
    click("mapBtn", () => this.goToMap());
    click("mapBackBtn", () => this.goToTitle());
    click("practiceApiBtn", () => ChallengeController.open("practice"));
    click("labBtn", () => this.goToLab());
    click("mapLabBtn", () => this.goToLab());
    click("labBackBtn", () => this.goToTitle());
    click("resetBtn", () => this.openReset());
    click("mapResetBtn", () => this.openReset());
    click("resetCancelBtn", () => UIUtil.hide($("resetModal")));
    click("resetConfirmBtn", () => this.resetProgress());
    click("devBtn", () => { UIUtil.show($("devPanel")); UI.renderEventLog(); UI.renderIdentityState(); Telemetry.render(); });
    click("closeDevBtn", () => UIUtil.hide($("devPanel")));
    click("runDiagnosticsBtn", () => DiagnosticsSuite.runAll());
    click("exportJsonBtn", () => {
      const blob = new Blob([JSON.stringify({ telemetry: Telemetry.data, apiStats: BananaApiClient.stats, progress: Progress.data }, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "panda_bamboo_adventure_telemetry.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    click("authBtn", () => {
      if (UI.currentUser) {
        AuthIdentityService.logout();
        this.onIdentityChanged(null);
        UI.toast("Logged out", { sub: "Playing as Guest", icon: "logout" });
      } else UI.openAuth();
    });
    click("fullscreenBtn", () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });
    click("titleMusicBtn", () => AudioManager.toggleMusic());

    // HUD
    click("hudPauseBtn", () => this.togglePause());
    click("hudMusicBtn", () => AudioManager.toggleMusic());
    click("hudSfxBtn", () => AudioManager.toggleSfx());

    // Pause overlay
    click("resumeBtn", () => this.resumeGame());
    click("restartLevelBtn", () => { UIUtil.hide($("pauseOverlay")); this.startLevel(this.game.def.id); });
    click("pauseMapBtn", () => this.goToMap());
    click("pauseMusicToggle", () => AudioManager.toggleMusic());
    click("pauseSfxToggle", () => AudioManager.toggleSfx());

    // Level complete
    click("lcReplayBtn", () => this.startLevel(this.lastLevelId));
    click("lcMapBtn", () => this.goToMap());
    click("lcNextBtn", async () => {
      const idx = LOCATION_IDS.indexOf(this.lastLevelId);
      const next = LOCATION_IDS[idx + 1];
      if (!next) return;
      await UIUtil.hide($("levelCompleteOverlay"));
      const pending = Progress.consumePendingUnlock();
      if (pending) await UI.playUnlockAnimation(pending);
      this.startLevel(next);
    });

    // Game over
    click("goRetryBtn", () => this.startLevel(this.lastLevelId));
    click("goMapBtn", () => this.goToMap());

    // Completion
    click("completionMapBtn", () => this.goToMap());
    click("completionTitleBtn", () => this.goToTitle());

    // Keyboard shortcuts published by Input
    Bus.on("input:pause", () => this.togglePause());
    Bus.on("input:toggleMusic", () => AudioManager.toggleMusic());
    Bus.on("input:toggleSfx", () => AudioManager.toggleSfx());
  },

  bindGameFlow() {
    Bus.on("game:paused", () => UIUtil.show(document.getElementById("pauseOverlay")));
    Bus.on("game:state", (e) => {
      if (e.to === "playing" && e.from === "paused") UIUtil.hide(document.getElementById("pauseOverlay"));
    });

    Bus.on("game:itemCollected", () => this.award("first_bamboo"));

    Bus.on("challenge:opened", () => AudioManager.playTrack("challenge"));

    // Result of any Banana API challenge
    Bus.on("challenge:resolved", (e) => {
      if (this.game.isRunning) AudioManager.playTrack(this.game.def.music);
      else AudioManager.playTrack("title");

      if (e.success && e.progressKey) {
        Progress.completeChallenge(e.progressKey);   // may unlock a location (UNLOCK_RULES)
        const map = { c1: "bomb_whisperer", c2: "valley_key", c3: "secret_keeper", final: "golden_panda" };
        this.award(map[e.progressKey]);
      }
      if (e.success && e.reward) {
        Progress.addReward(e.reward);
        UI.toast(`Banana API reward +${e.reward}`, { sub: CHALLENGE_DEFS[e.context].title, icon: "pandaApi", kind: "api" });
      }
      if (e.context === "practice") {
        UI.toast(e.success ? "Live API puzzle solved!" : "Live API demo closed", { sub: "Banana API demo – no effect on your game", icon: "pandaApi", kind: "api" });
      }
      UI.renderChallengeChips();
      UI.syncIdentity();

      // Unlocked from the location screen → play the unlock animation right away
      if (e.success && e.unlocks && !this.game.isRunning && document.getElementById("mapScreen").classList.contains("active")) {
        this.revealUnlockOnMap();
      }
    });

    Bus.on("api:answered", (e) => {
      Progress.recordPuzzle(e.correct);
      if (Progress.data.puzzlesSolved >= 8) this.award("puzzle_master");
    });

    Bus.on("location:unlocked", (e) => {
      UI.toast(`${LEVEL_BY_ID[e.id].name} unlocked!`, { sub: "Unlocked by the University Banana API challenge", icon: "unlock", kind: "achievement", ms: 4200 });
    });

    Bus.on("level:completed", (e) => {
      Progress.recordLevel(e.levelId, { score: e.score, bamboo: e.bamboo, stars: e.stars });
      AuthIdentityService.saveHighScore(UI.currentUser, e.score);
      if (e.livesLost === 0) this.award("flawless");
      if (e.allBamboo) this.award("clean_sweep");
      if (Progress.data.totalBamboo >= 150) this.award("bamboo_hoarder");
      UI.syncIdentity();

      if (e.levelId === "secret") {
        Progress.data.gameCompleted = true;
        Progress.data.finalScore = Progress.bestTotal();
        Progress.save();
        Bus.emit("game:finished", { finalScore: Progress.data.finalScore });
        setTimeout(() => {
          UI.els.hud.hidden = true;
          UI.showCompletion({ finalScore: Progress.data.finalScore, totalBamboo: Progress.data.totalBamboo, puzzlesSolved: Progress.data.puzzlesSolved });
        }, 700);
        return;
      }
      const idx = LOCATION_IDS.indexOf(e.levelId);
      const nextId = LOCATION_IDS[idx + 1];
      const nextUnlocked = nextId && Progress.isUnlocked(nextId);
      const newUnlock = Progress.data.pendingUnlock === nextId;
      setTimeout(() => UI.showLevelComplete(e, {
        nextId: nextUnlocked ? nextId : null,
        newUnlock,
        note: newUnlock ? `New location unlocked: ${LEVEL_BY_ID[nextId].name}!` : ""
      }), 500);
    });

    Bus.on("game:over", (e) => setTimeout(() => UI.showGameOver(e), 700));
  }
};

window.addEventListener("DOMContentLoaded", () => App.init());
