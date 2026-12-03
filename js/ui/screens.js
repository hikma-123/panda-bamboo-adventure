/* =====================================================================
 * ui/screens.js – Menus, HUD, overlays, location select & identity UI
 * ---------------------------------------------------------------------
 * Everything the player sees in HTML (the world itself is the canvas).
 * The UI reacts to EventBus events (hud:update, api:*, game:*) and calls
 * App (main.js) for navigation.
 * ===================================================================== */

/* ---------- Small helpers ---------- */
const UIUtil = {
  /** Unhide an overlay and fade it in. */
  show(el) {
    if (!el) return;
    clearTimeout(el._hideTimer);
    el.hidden = false;
    void el.offsetWidth;
    el.classList.add("is-visible");
  },
  /** Fade an overlay out, then hide it. Resolves when hidden. */
  hide(el) {
    return new Promise((resolve) => {
      if (!el || el.hidden) return resolve();
      el.classList.remove("is-visible");
      clearTimeout(el._hideTimer);
      el._hideTimer = setTimeout(() => { el.hidden = true; resolve(); }, 320);
    });
  },
  isVisible(el) { return el && !el.hidden; },
  escape(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
};

const UI = {
  els: {},
  currentUser: null,
  lastHud: {},
  authMode: "login",

  init() {
    const $ = (id) => document.getElementById(id);
    this.$ = $;
    [
      "hud", "hudLevelTag", "hudLevelName", "hudProgress", "hudBamboo", "hudBambooTarget", "hudBambooBox", "hudLives", "hudScore",
      "hudApi", "hudApiStatus", "hudChallenges", "hudMusicBtn", "hudSfxBtn", "hudPauseBtn", "objective", "reaction", "touchControls",
      "titleScreen", "mapScreen", "mapCards", "challengeTrack", "pauseOverlay", "levelCompleteOverlay", "gameOverOverlay",
      "unlockOverlay", "completionOverlay", "authModal", "devPanel", "toasts", "cookieBanner", "screenFlash"
    ].forEach((id) => (this.els[id] = $(id)));

    this.titleMascot = new Mascot($("titleMascot"), $("titleBubble"));
    this.titleMascot.setMood("dance");
    this.completionMascot = new Mascot($("completionMascot"));

    Icons.set(this.els.hudPauseBtn, "pause");
    Icons.set($("closeDevBtn"), "close");
    this.syncSoundButtons();
    this.bindBusEvents();
    this.bindAuth();
    this.renderLives(3);
    this.renderChallengeChips();
    this.syncIdentity();

    if (!CookieStorageRepository.getCookie("panda_cookie_ok")) {
      setTimeout(() => this.els.cookieBanner.classList.remove("hidden"), 1200);
    }
    $("acceptCookieBtn").addEventListener("click", () => {
      CookieStorageRepository.setCookie("panda_cookie_ok", "1", 180);
      this.els.cookieBanner.classList.add("hidden");
      Bus.emit("cookie:consent", { accepted: true });
    });
  },

  /* =================== Screens =================== */
  showScreen(id) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
    this.els.hud.hidden = true;
    this.els.touchControls.hidden = true;
    this.els.objective.hidden = true;
    Bus.emit("ui:screen", { id });
  },

  enterGame(def) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    this.els.hud.hidden = false;
    const touch = matchMedia("(pointer: coarse)").matches;
    this.els.touchControls.hidden = !touch;
    document.querySelector(".rotate-hint")?.remove();
    if (touch && window.innerHeight > window.innerWidth) {
      const hint = document.createElement("div");
      hint.className = "rotate-hint";
      hint.textContent = "Tip: rotate your phone for a wider view";
      document.getElementById("app").appendChild(hint);
      setTimeout(() => hint.remove(), 4500);
    }
    this.els.hudLevelTag.textContent = `LEVEL ${def.number}`;
    this.els.hudLevelName.textContent = def.name;
    document.documentElement.style.setProperty("--level-accent", def.accent);
    this.lastHud = {};
    this.renderChallengeChips();
    Bus.emit("ui:screen", { id: "game", level: def.id });
  },

  /* =================== HUD =================== */
  updateHud(e) {
    const h = this.lastHud;
    if (h.score !== e.score) this.els.hudScore.textContent = e.score;
    if (h.bamboo !== e.bamboo || h.target !== e.target) {
      this.els.hudBamboo.textContent = e.bamboo;
      this.els.hudBambooTarget.textContent = e.target;
      const box = this.els.hudBambooBox;
      box.classList.toggle("ready", e.bamboo >= e.target);
      if (h.bamboo !== undefined && e.bamboo > h.bamboo) { box.classList.remove("bump"); void box.offsetWidth; box.classList.add("bump"); }
    }
    if (h.lives !== e.lives) this.renderLives(e.lives, h.lives);
    this.els.hudProgress.style.width = `${(e.progress * 100).toFixed(1)}%`;
    this.lastHud = { ...e };
  },

  renderLives(lives, prev) {
    const box = this.els.hudLives;
    box.innerHTML = "";
    for (let i = 0; i < 3; i++) {
      box.insertAdjacentHTML("beforeend", Icons.svg("heart"));
      const ico = box.lastElementChild;
      if (i >= lives) ico.classList.add("lost");
      if (prev !== undefined && i >= lives && i < prev) ico.classList.add("losing");
    }
  },

  renderChallengeChips() {
    const ch = Progress.data.challenges;
    const items = [["c1", "1", "API Challenge Level 1 – Bomb Defuse"], ["c2", "2", "API Challenge Level 2 – Valley Gate Seal"], ["c3", "3", "API Challenge Level 3 – Secret World Trial"], ["final", "★", "Final API Challenge – Golden Shrine Seal"]];
    this.els.hudChallenges.innerHTML = items.map(([k, label, title]) =>
      `<span class="cchip ${ch[k] ? "done" : ""}" title="${title}${ch[k] ? " (solved)" : ""}">${label}</span>`).join("");
  },

  setApiStatus(state, text) {
    this.els.hudApi.dataset.state = state;
    this.els.hudApiStatus.textContent = text;
  },

  showObjective(title, sub, ms = 4200) {
    const el = this.els.objective;
    el.innerHTML = `${UIUtil.escape(title)}${sub ? `<small>${UIUtil.escape(sub)}</small>` : ""}`;
    el.classList.remove("out");
    el.hidden = false;
    clearTimeout(this._objTimer);
    this._objTimer = setTimeout(() => {
      el.classList.add("out");
      setTimeout(() => (el.hidden = true), 500);
    }, ms);
  },

  showReaction(e) {
    if (this.els.hud.hidden) return;
    const el = this.els.reaction;
    el.textContent = e.text;
    el.style.left = `${e.x}px`;
    el.style.top = `${e.y}px`;
    el.hidden = false;
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
    clearTimeout(this._reactTimer);
    this._reactTimer = setTimeout(() => (el.hidden = true), 1150);
  },

  flash() {
    const f = this.els.screenFlash;
    f.classList.remove("go"); void f.offsetWidth; f.classList.add("go");
  },

  /* =================== Toasts =================== */
  toast(title, { sub = "", icon = "check", kind = "", ms = 3200 } = {}) {
    const t = document.createElement("div");
    t.className = `toast ${kind}`;
    t.innerHTML = `<span class="t-ico">${Icons.svg(icon)}</span><div>${UIUtil.escape(title)}${sub ? `<small>${UIUtil.escape(sub)}</small>` : ""}</div>`;
    this.els.toasts.appendChild(t);
    while (this.els.toasts.children.length > 4) this.els.toasts.firstElementChild.remove();
    setTimeout(() => { t.classList.add("leaving"); setTimeout(() => t.remove(), 360); }, ms);
  },

  /* =================== Sound buttons =================== */
  syncSoundButtons() {
    const s = AudioManager.settings;
    const set = (id, on, onIcon, offIcon) => {
      const el = this.$(id);
      if (!el) return;
      Icons.set(el, on ? onIcon : offIcon);
      el.classList.toggle("off", !on);
    };
    set("hudMusicBtn", s.music, "music", "musicOff");
    set("hudSfxBtn", s.sfx, "sound", "soundOff");
    set("titleMusicBtn", s.music, "music", "musicOff");
    this.$("pauseMusicToggle")?.classList.toggle("on", s.music);
    this.$("pauseSfxToggle")?.classList.toggle("on", s.sfx);
  },

  /* =================== Location select =================== */
  renderMap() {
    const p = Progress.data;
    this.$("mapTotalBamboo").textContent = p.totalBamboo;
    this.$("mapRewardPoints").textContent = p.rewardPoints;
    this.$("mapAchievements").textContent = `${p.achievements.length}/${ACHIEVEMENTS.length}`;

    const box = this.els.mapCards;
    box.innerHTML = "";
    LEVELS.forEach((def, idx) => {
      const unlocked = Progress.isUnlocked(def.id);
      const prev = LEVELS[idx - 1];
      const canChallenge = !unlocked && (!prev || Progress.isUnlocked(prev.id));
      const apiRounds = def.requires ? CHALLENGE_DEFS[def.requires].rounds : 1;
      const done = p.completed[def.id];
      const stars = p.bestStars[def.id] || 0;
      const card = document.createElement("button");
      card.type = "button";
      card.className = `loc-card ${unlocked ? "" : "locked"} ${canChallenge ? "challengeable" : ""}`;
      card.dataset.level = def.id;
      card.style.setProperty("--accent", def.accent);
      card.style.setProperty("--accent-glow", def.accentGlow);
      card.setAttribute("aria-label", `${def.name}${unlocked ? "" : " (locked)"}`);
      const challengeText = { c2: "Gate: API Challenge Lv 2", c3: "Gate: API Challenge Lv 3", final: "Gate: Final API Challenge" }[def.gateChallenge];
      card.innerHTML = `
        <div class="loc-thumb">
          <canvas></canvas>
          <span class="loc-num">WORLD ${def.number}</span>
          ${done ? `<span class="loc-badge">${Icons.svg("check")}Cleared</span>` : ""}
          ${unlocked ? "" : `<div class="loc-lock">
              <div class="lock-icon">${Icons.svg("lock")}</div>
              <div class="lock-text">${UIUtil.escape(def.requirementText)}</div>
              ${canChallenge
                ? `<span class="unlock-cta">${Icons.svg("pandaApi")}Play Banana API Challenge to Unlock${apiRounds > 1 ? ` · ${apiRounds} puzzles` : ""}</span>`
                : `<span class="unlock-cta disabled">${Icons.svg("lock")}Unlock ${UIUtil.escape(prev.name)} first</span>`}
            </div>`}
        </div>
        <div class="loc-body">
          <h3>${UIUtil.escape(def.name)}</h3>
          <p>${UIUtil.escape(unlocked ? def.description : def.tagline)}</p>
          <div class="loc-meta">
            <span class="mini-stars" title="${stars}/3 stars">${[0, 1, 2].map((i) => Icons.svg("star").replace('class="ico"', `class="ico ${i < stars ? "lit" : ""}"`)).join("")}</span>
            <span>Best ${p.bestScores[def.id] || 0}</span>
            <span class="api-req">${Icons.svg("pandaApi")}${challengeText}</span>
          </div>
        </div>`;
      card.addEventListener("click", () => {
        Bus.emit("ui:click");
        if (!unlocked) {
          Bus.emit("location:lockedClick", { id: def.id });
          if (canChallenge) {
            // Play the Banana API challenge right here to unlock this world
            ChallengeController.open(def.requires, { from: "map", unlockTarget: def.id });
            return;
          }
          const lock = card.querySelector(".lock-icon");
          lock.style.animation = "none"; void lock.offsetWidth; lock.style.animation = "lockShake 0.5s ease";
          this.toast(`${def.name} is locked`, { sub: `Unlock ${prev.name} first`, icon: "lock", kind: "api" });
          return;
        }
        App.startLevel(def.id);
      });
      card.addEventListener("pointerenter", () => { if (unlocked && App.game.state === "attract") App.game.setAttract(def.theme); });
      box.appendChild(card);
    });
    requestAnimationFrame(() => this.drawMapThumbnails());
    this.renderChallengeTrack();
  },

  drawMapThumbnails() {
    this.els.mapCards.querySelectorAll(".loc-card").forEach((card) => {
      const canvas = card.querySelector("canvas");
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(200, Math.round(r.width * dpr));
      canvas.height = Math.max(120, Math.round(r.height * dpr));
      Environment.renderThumbnail(canvas, LEVEL_BY_ID[card.dataset.level].theme, 2.2);
    });
  },

  renderChallengeTrack() {
    const ch = Progress.data.challenges;
    const steps = [["c1", "1", "Bomb Defuse"], ["c2", "2", "Valley Gate Seal"], ["c3", "3", "Secret World Trial"], ["final", "★", "Golden Shrine Seal"]];
    this.els.challengeTrack.innerHTML =
      `<span class="track-label"><span class="api-panda sm"><i>${Icons.svg("pandaApi")}</i><span class="api-lamp live"></span></span>University Banana API challenges</span>` +
      steps.map(([k, n, name], i) =>
        `${i ? `<span class="track-arrow">${Icons.svg("right")}</span>` : ""}<span class="track-step ${ch[k] ? "done" : ""}"><span class="n">${n}</span>${name}</span>`).join("");
  },

  /* =================== Unlock animation =================== */
  playUnlockAnimation(id) {
    const def = LEVEL_BY_ID[id];
    const ov = this.els.unlockOverlay;
    const lock = this.$("unlockLock");
    const shards = this.$("unlockShards");
    return new Promise((resolve) => {
      this.$("unlockName").textContent = def.name;
      this.$("unlockDesc").textContent = def.description;
      Environment.renderThumbnail(this.$("unlockThumb"), def.theme, 3);
      ov.classList.remove("burst");
      lock.className = "unlock-lock";
      shards.innerHTML = "";
      UIUtil.show(ov);
      setTimeout(() => lock.classList.add("shake"), 650);
      setTimeout(() => {
        lock.classList.add("gone");
        for (let i = 0; i < 26; i++) {
          const s = document.createElement("span");
          s.className = "shard";
          const a = Math.random() * Math.PI * 2, d = 140 + Math.random() * 260;
          s.style.setProperty("--dx", `${Math.cos(a) * d}px`);
          s.style.setProperty("--dy", `${Math.sin(a) * d}px`);
          s.style.setProperty("--rot", `${Math.random() * 720 - 360}deg`);
          s.style.width = s.style.height = `${6 + Math.random() * 12}px`;
          shards.appendChild(s);
        }
        ov.classList.add("burst");
        this.flash();
        Bus.emit("location:unlockAnimation", { id });
      }, 1600);
      const btn = this.$("unlockContinueBtn");
      const done = () => {
        btn.removeEventListener("click", done);
        UIUtil.hide(ov).then(resolve);
      };
      btn.addEventListener("click", done);
    });
  },

  /* =================== Overlays =================== */
  showLevelComplete(e, opts) {
    const def = LEVEL_BY_ID[e.levelId];
    this.$("lcKicker").textContent = `World ${def.number} complete`;
    this.$("lcTitle").textContent = `${def.name} cleared!`;
    this.$("lcBamboo").textContent = `${e.bamboo}/${e.total}`;
    this.$("lcReward").textContent = `+${e.reward}`;
    this.$("lcLives").textContent = `+${e.livesBonus}`;
    this.$("lcScore").textContent = e.score;
    this.$("lcStars").querySelectorAll(".ico").forEach((s, i) => s.classList.toggle("lit", i < e.stars));
    this.$("lcNote").textContent = opts.note || "";
    const next = this.$("lcNextBtn");
    next.hidden = !opts.nextId;
    next.lastChild.textContent = opts.newUnlock ? "Unlock Next World" : "Next World";
    UIUtil.show(this.els.levelCompleteOverlay);
  },

  showGameOver(e) {
    this.$("goScore").textContent = e.score;
    this.$("goBamboo").textContent = e.bamboo;
    UIUtil.show(this.els.gameOverOverlay);
  },

  showCompletion(stats) {
    this.$("finalScore").textContent = stats.finalScore;
    this.$("finalBamboo").textContent = stats.totalBamboo;
    this.$("finalPuzzles").textContent = stats.puzzlesSolved;
    const owned = Progress.data.achievements;
    this.$("achGrid").innerHTML = ACHIEVEMENTS.map((a, i) => `
      <div class="ach ${owned.includes(a.id) ? "got" : ""}" style="animation-delay:${i * 0.08}s">
        <span class="ach-ico">${Icons.svg(a.icon)}</span>
        <div><b>${a.name}</b><small>${a.desc}</small></div>
      </div>`).join("");
    UIUtil.show(this.els.completionOverlay);
    this.completionMascot.setMood("dance");
    Confetti.start(this.$("confettiCanvas"));
  },

  /* =================== Virtual identity UI =================== */
  syncIdentity() {
    const user = this.currentUser;
    this.$("identityLabel").textContent = user ? `Signed in as ${user}` : "Playing as Guest";
    this.$("identityAvatar").textContent = user ? user[0].toUpperCase() : "G";
    this.$("authBtnLabel").textContent = user ? "Logout" : "Login";
    Icons.set(this.$("authBtn"), user ? "logout" : "user");
    this.$("titleBest").textContent = AuthIdentityService.getHighScore(user);
    this.$("titleUnlocked").textContent = LOCATION_IDS.filter((id) => Progress.isUnlocked(id)).length;
    const anyProgress = Progress.data.completed.forest || Progress.data.puzzlesAttempted > 0;
    this.$("playBtnLabel").textContent = anyProgress ? "Continue" : "Play";
    this.renderIdentityState();
  },

  renderIdentityState() {
    const box = this.$("identityStateBox");
    if (!box) return;
    const accounts = AuthIdentityService.getAccounts();
    const rec = this.currentUser ? accounts[this.currentUser] : null;
    const row = (k, v) => `<div class="log-entry"><span>${k}:</span> ${UIUtil.escape(v)}</div>`;
    box.innerHTML = [
      row("Active identity", this.currentUser || "Guest (unauthenticated)"),
      row("Session cookie bp_session", CookieStorageRepository.getCookie("bp_session") || "none"),
      row("Username cookie panda_user", CookieStorageRepository.getCookie("panda_user") || "none"),
      row("Cookie consent panda_cookie_ok", CookieStorageRepository.getCookie("panda_cookie_ok") || "pending"),
      row("Password digest (salted SHA-256)", rec ? rec.hash.slice(0, 32) + "…" : "n/a"),
      row("Salt", rec ? rec.salt : "n/a"),
      row("Accounts in localStorage", Object.keys(accounts).join(", ") || "none"),
      row("Progress key", ProgressStore.keyFor(Progress.owner)),
      row("Unlocked locations", LOCATION_IDS.filter((id) => Progress.isUnlocked(id)).join(", ")),
      row("API challenges solved", Object.entries(Progress.data.challenges).filter(([, v]) => v).map(([k]) => k).join(", ") || "none")
    ].join("");
  },

  openAuth() {
    this.$("authError").textContent = "";
    this.$("usernameInput").value = "";
    this.$("passwordInput").value = "";
    UIUtil.show(this.els.authModal);
    setTimeout(() => this.$("usernameInput").focus(), 80);
  },

  bindAuth() {
    const $ = this.$;
    const setMode = (mode) => {
      this.authMode = mode;
      $("authError").textContent = "";
      $("tabLogin").classList.toggle("active", mode === "login");
      $("tabRegister").classList.toggle("active", mode === "register");
      $("authModalTitle").textContent = mode === "login" ? "Panda Account Login" : "Create Virtual Identity";
      $("authSubmitBtn").textContent = mode === "login" ? "Login" : "Create & Login";
      $("passwordInput").autocomplete = mode === "login" ? "current-password" : "new-password";
    };
    $("tabLogin").addEventListener("click", () => setMode("login"));
    $("tabRegister").addEventListener("click", () => setMode("register"));
    $("closeAuthBtn").addEventListener("click", () => UIUtil.hide(this.els.authModal));
    $("togglePassBtn").addEventListener("click", () => {
      const inp = $("passwordInput");
      inp.type = inp.type === "password" ? "text" : "password";
      Icons.set($("togglePassBtn"), inp.type === "password" ? "eye" : "eyeOff");
    });
    $("authForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const username = $("usernameInput").value.trim();
      const password = $("passwordInput").value;
      const days = $("rememberCookie").checked ? 30 : 0;
      try {
        if (!username || password.length < 4) throw new Error("Username and a 4+ character password are required.");
        const session = this.authMode === "register"
          ? await AuthIdentityService.register(username, password, days)
          : await AuthIdentityService.login(username, password, days);
        CookieStorageRepository.setCookie("panda_cookie_ok", "1", 180);
        this.els.cookieBanner.classList.add("hidden");
        await UIUtil.hide(this.els.authModal);
        App.onIdentityChanged(session.username);
        this.toast(`Welcome, ${session.username}!`, { sub: "Your progress is now saved to this identity", icon: "user" });
      } catch (err) {
        $("authError").textContent = err.message;
      }
    });
  },

  /* =================== Event subscriptions =================== */
  bindBusEvents() {
    Bus.on("hud:update", (e) => this.updateHud(e));
    Bus.on("panda:react", (e) => this.showReaction(e));
    Bus.on("api:requested", () => this.setApiStatus("loading", "Requesting…"));
    Bus.on("api:resolved", (e) => this.setApiStatus("ok", `Live · ${e.latencyMs} ms`));
    Bus.on("api:failed", (e) => {
      this.setApiStatus("error", "Unreachable");
      this.toast("Banana API unreachable", { sub: e.message, icon: "alert", kind: "error", ms: 4200 });
    });
    Bus.on("game:gateBlocked", (e) => this.showObjective(`Collect ${e.need} more bamboo`, "The gate's Banana API seal needs more bamboo power", 2400));
    Bus.on("game:targetReached", () => this.toast("Bamboo target reached!", { sub: "Head to the gate to face the Banana API seal", icon: "bamboo" }));
    Bus.on("challenge:duplicateBlocked", () => console.info("[Challenge] duplicate window prevented"));
    Bus.on("settings:changed", () => this.syncSoundButtons());
    Bus.on("progress:challengeCompleted", () => { this.renderChallengeChips(); this.renderChallengeTrack(); });
    Bus.on("*", () => this.renderEventLog());
  },

  renderEventLog() {
    const box = this.$("eventLogBox");
    if (!box || this.els.devPanel.hidden) return;
    box.innerHTML = Bus.history.slice(0, 40).map((e) =>
      `<div class="log-entry"><em>[${e.ts}]</em> <span>${UIUtil.escape(e.event)}</span> → ${UIUtil.escape(JSON.stringify(e.payload))}</div>`).join("");
  }
};

/* ---------- Confetti for the completion screen ---------- */
const Confetti = {
  running: false,
  start(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    const resize = () => { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; };
    resize();
    this.pieces = Array.from({ length: 160 }, () => this.make(true));
    if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame((t) => this.tick(t)); }
  },
  make(any) {
    const cols = ["#fde68a", "#f59e0b", "#86efac", "#f9a8d4", "#ffffff", "#5eead4"];
    return { x: Math.random() * this.canvas.width, y: any ? Math.random() * -this.canvas.height : -20, vy: 80 + Math.random() * 140, vx: (Math.random() - 0.5) * 60, r: Math.random() * 6, vr: (Math.random() - 0.5) * 8, s: 5 + Math.random() * 7, c: cols[Math.floor(Math.random() * cols.length)], bamboo: Math.random() < 0.2 };
  },
  tick(t) {
    if (!this.running) return;
    const dt = Math.min(0.05, (t - this.last) / 1000); this.last = t;
    const c = this.ctx, W = this.canvas.width, H = this.canvas.height;
    c.clearRect(0, 0, W, H);
    for (const p of this.pieces) {
      p.x += p.vx * dt + Math.sin(t / 400 + p.r) * 0.6; p.y += p.vy * dt; p.r += p.vr * dt;
      if (p.y > H + 20) Object.assign(p, this.make(false));
      c.save(); c.translate(p.x, p.y); c.rotate(p.r);
      if (p.bamboo) { c.fillStyle = "#4ade80"; c.fillRect(-2.5, -p.s, 5, p.s * 2); c.fillStyle = "#d9f99d"; c.fillRect(-2.5, -1, 5, 2); }
      else { c.fillStyle = p.c; c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); }
      c.restore();
    }
    if (document.getElementById("completionOverlay").hidden) { this.running = false; c.clearRect(0, 0, W, H); return; }
    requestAnimationFrame((tt) => this.tick(tt));
  }
};
