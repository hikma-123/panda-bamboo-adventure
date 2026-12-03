/* =====================================================================
 * ui/challenge.js – Banana API Challenge interface & flow
 * ---------------------------------------------------------------------
 * Presentation layer for the University Banana API puzzles. Data comes
 * ONLY from BananaApiClient (concepts/3-interoperability/bananaApi.js); this file just
 * shows the returned puzzle image untouched, collects the answer and
 * validates it with BananaApiClient.checkAnswer() against the API's own
 * "solution" field.
 *
 * Opened by events:   game:bombHit     -> "defuse" (API Challenge Level 1)
 *                     game:gateReached -> "c2" | "c3" | "final"
 *                     UI demo button   -> "practice"
 * Publishes:          challenge:opened, challenge:answer, api:answered,
 *                     challenge:resolved, challenge:duplicateBlocked
 *
 * Only ONE challenge window can be open at a time (isOpen guard), so
 * repeated bomb collisions can never stack puzzle windows.
 * ===================================================================== */

const ChallengeController = {
  isOpen: false,
  context: null,
  def: null,
  roundsDone: 0,
  puzzle: null,
  phase: "idle",           // idle | loading | ready | checking | error
  loadToken: 0,
  loadedAt: 0,
  showingJson: false,
  resolving: false,
  answered: false,
  mascot: null,
  els: {},

  init() {
    const $ = (id) => document.getElementById(id);
    this.els = {
      modal: $("challengeModal"), card: $("challengeCard"), tier: $("challengeTier"), title: $("challengeTitle"),
      desc: $("challengeDesc"), rounds: $("challengeRounds"), lamp: $("chApiLamp"), endpoint: $("chEndpoint"),
      meta: $("chApiMeta"), frame: $("puzzleFrame"), loading: $("puzzleLoading"), loadingText: $("puzzleLoadingText"),
      img: $("puzzleImg"), error: $("puzzleError"), errorTitle: $("puzzleErrorTitle"), errorMsg: $("puzzleErrorMsg"),
      json: $("jsonView"), form: $("answerForm"), input: $("answerInput"), submit: $("answerSubmit"),
      keypad: $("keypad"), feedback: $("challengeFeedback"), jsonBtn: $("jsonToggleBtn"),
      retryBtn: $("retryPuzzleBtn"), forfeitBtn: $("forfeitBtn"), bubble: $("challengeBubble"),
      board: $("puzzleBoard"), sparkles: $("challengeSparkles"),
      skinBtn: $("skinToggleBtn"), skinBadge: $("skinBadge"), skinBadgeText: $("skinBadgeText")
    };
    this.els.endpoint.textContent = `GET ${BananaApiClient.buildUrl().replace(/^https?:\/\//, "")}`;
    this.mascot = new Mascot($("challengeMascot"), this.els.bubble);

    // Number keypad (0-9). Every Banana API solution is a single digit.
    for (let n = 0; n <= 9; n++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "key";
      b.textContent = n;
      b.style.setProperty("--h", String((n * 36 + 330) % 360));   // every digit its own colour
      b.addEventListener("click", () => {
        if (this.phase !== "ready") return;
        this.els.input.value = String(n);
        this.submit();
      });
      this.els.keypad.appendChild(b);
    }

    // Floating colourful leaves & stars behind the puzzle
    for (let i = 0; i < 18; i++) {
      const s = document.createElement("span");
      s.className = i % 3 === 0 ? "spark star" : "spark leaf";
      s.style.left = `${Math.random() * 100}%`;
      s.style.animationDuration = `${7 + Math.random() * 8}s`;
      s.style.animationDelay = `${-Math.random() * 12}s`;
      s.style.setProperty("--c", `var(--c${1 + (i % 3)})`);
      this.els.sparkles.appendChild(s);
    }

    this.els.form.addEventListener("submit", (e) => { e.preventDefault(); this.submit(); });
    this.els.input.addEventListener("input", () => {
      this.els.input.value = this.els.input.value.replace(/\D/g, "").slice(0, 2);
      this.mascot.nudge();
    });
    this.els.retryBtn.addEventListener("click", () => this.loadPuzzle());
    this.els.forfeitBtn.addEventListener("click", () => this.forfeit());
    this.els.jsonBtn.addEventListener("click", () => this.toggleJson());
    this.els.skinBtn.addEventListener("click", () => {
      PandaSkin.setEnabled(!PandaSkin.enabled);
      this.showImage();
      Bus.emit("pandaSkin:toggled", { panda: PandaSkin.enabled });
    });

    window.addEventListener("keydown", (e) => {
      if (!this.isOpen) return;
      if (e.target !== this.els.input && /^[0-9]$/.test(e.key) && this.phase === "ready") {
        this.els.input.value = e.key;
        this.highlightKey(e.key);
        this.submit();
      } else if (e.key === "Escape" && this.context !== "defuse") {
        this.forfeit();
      }
    });

    // Event-driven triggers from the game engine
    Bus.on("game:bombHit", (e) => this.open("defuse", e));
    Bus.on("game:gateReached", (e) => this.open(e.context, e));
  },

  /** Opens a challenge. Returns false if one is already open (duplicate guard). */
  open(context, meta = {}) {
    if (this.isOpen) {
      Bus.emit("challenge:duplicateBlocked", { context, current: this.context });
      return false;
    }
    const def = CHALLENGE_DEFS[context];
    if (!def) return false;

    this.isOpen = true;
    this.context = context;
    this.def = def;
    this.meta = meta;
    this.roundsDone = 0;
    this.resolving = false;
    this.showingJson = false;

    const firstDefuse = context === "defuse" && !Progress.data.challenges.c1;
    this.els.tier.textContent = context === "defuse" && !firstDefuse ? "Bomb Defuse · Banana API" : def.tier;
    this.els.title.textContent = def.title;
    const target = meta.unlockTarget ? LEVEL_BY_ID[meta.unlockTarget] : null;
    const desc = target
      ? `Solve ${def.rounds > 1 ? `${def.rounds} live puzzles in a row` : "this live puzzle"} from the University Banana API to unlock ${target.name}!`
      : def.desc;
    this.els.desc.textContent = desc + (def.reward ? `  Reward: +${def.reward} pts.` : "");
    this.els.modal.className = `challenge theme-${def.theme || "rainbow"}`;
    this.els.board.classList.remove("cheer", "sad");
    this.els.forfeitBtn.textContent = def.forfeitLabel;
    this.els.forfeitBtn.className = `btn btn-sm ${context === "defuse" ? "btn-danger" : "btn-ghost"}`;
    this.els.json.hidden = true;
    this.els.jsonBtn.querySelector("span").textContent = "View API JSON";
    this.els.card.classList.remove("correct", "wrong");
    this.renderRounds();

    UIUtil.show(this.els.modal);
    this.mascot.setMood(context === "defuse" ? "wow" : "thinking", context === "defuse" ? "Yikes! Let's defuse it!" : "A Banana API seal! Let's solve it.");
    Bus.emit("challenge:opened", { context, first: firstDefuse });
    this.loadPuzzle();
    return true;
  },

  /** Requests a brand-new puzzle from the University Banana API. */
  async loadPuzzle() {
    const token = ++this.loadToken;
    this.puzzle = null;
    this.answered = false;
    this.setPhase("loading");
    try {
      const { puzzle, img } = await this.fetchAndLoad(token);
      if (token !== this.loadToken || !this.isOpen) return;

      this.puzzle = puzzle;
      // Panda skin: bananas → pandas (visual layer). The original stays available.
      const tStyle = performance.now();
      const skinned = PandaSkin.restyle(img, this.def.theme) || PandaSkin.skin(img, PandaSkin.TINTS[this.def.theme] || null);
      const restyleMs = Math.round(performance.now() - tStyle);
      this.originalSrc = puzzle.questionUrl;
      this.pandaSrc = skinned ? skinned.src : null;
      this.pandaCount = skinned ? skinned.count : 0;
      this.showImage();
      this.loadedAt = performance.now();
      this.setPhase("ready");
      this.mascot.setMood("idle", this.roundsDone > 0 ? `Round ${this.roundsDone + 1}! You've got this.` : "Count carefully… what's the hidden number?");
      Bus.emit("challenge:puzzleShown", { context: this.context, requestId: puzzle.requestId, latencyMs: puzzle.latencyMs });
      Bus.emit("api:pipeline", {
        requestId: puzzle.requestId, context: this.context, networkMs: puzzle.networkMs, parseMs: puzzle.parseMs,
        imageMs: puzzle.imageMs, restyleMs, bananas: this.pandaCount, encoding: puzzle.imageEncoding,
        originalSrc: puzzle.questionUrl, pandaSrc: this.pandaSrc
      });
    } catch (err) {
      if (token !== this.loadToken || !this.isOpen || err.kind === "aborted") return;
      this.setPhase("error", err);
      this.mascot.setMood("sad", "I can't reach the Banana API…");
    }
  },

  /**
   * Requests the puzzle as base64 image data (so the panda skin may process it).
   * If that form is not understood, falls back to the classic image-link form.
   */
  async fetchAndLoad(token) {
    const attempt = async (base64) => {
      const puzzle = await BananaApiClient.fetchPuzzle({ base64, context: this.context });
      if (token !== this.loadToken) throw new BananaApiError("stale", "aborted");
      this.els.endpoint.textContent = `GET ${puzzle.url.replace(/^https?:\/\//, "")}`;
      this.els.meta.textContent = `${puzzle.status} · ${puzzle.latencyMs} ms · request #${puzzle.requestId}`;
      this.renderJson(puzzle);
      this.els.loadingText.textContent = "Loading the puzzle image…";
      const tImg = performance.now();
      const img = await BananaApiClient.loadImage(puzzle.questionUrl);
      puzzle.imageMs = Math.round(performance.now() - tImg);
      return { puzzle, img };
    };
    try {
      return await attempt(true);
    } catch (err) {
      if (!["schema", "parse", "image"].includes(err.kind)) throw err;
      Bus.emit("api:fallbackToLink", { reason: err.kind });
      return attempt(false);
    }
  },

  /** Shows the panda-skinned image or the original API image. */
  showImage() {
    const usePanda = PandaSkin.enabled && !!this.pandaSrc;
    this.els.img.src = usePanda ? this.pandaSrc : this.originalSrc;
    this.els.img.alt = usePanda ? "Banana API puzzle with bananas shown as pandas" : "Original puzzle image returned by the University Banana API";
    this.els.skinBtn.hidden = !this.pandaSrc;
    this.els.skinBtn.querySelector("span").textContent = usePanda ? "Show original API image" : "Show panda version";
    Icons.set(this.els.skinBtn, usePanda ? "image" : "pandaApi");
    this.els.skinBadge.hidden = !this.pandaSrc;
    this.els.skinBadgeText.textContent = usePanda
      ? (this.pandaCount ? `Panda style · ${this.pandaCount} banana${this.pandaCount === 1 ? "" : "s"} → panda${this.pandaCount === 1 ? "" : "s"}` : "Panda style")
      : "Original University Banana API image";
  },

  setPhase(phase, err = null) {
    this.phase = phase;
    const e = this.els;
    const ready = phase === "ready";
    e.loading.hidden = phase !== "loading" && phase !== "checking-hidden";
    e.img.hidden = !(ready || phase === "checking");
    if (!(ready || phase === "checking")) { e.skinBadge.hidden = true; e.skinBtn.hidden = true; }
    e.error.hidden = phase !== "error";
    e.input.disabled = !ready;
    e.submit.disabled = !ready;
    e.keypad.querySelectorAll(".key").forEach((k) => (k.disabled = !ready));
    e.retryBtn.hidden = !(phase === "error" || (ready && this.context === "practice"));
    e.lamp.dataset.state = phase === "loading" ? "loading" : phase === "error" ? "error" : "ok";

    if (phase === "loading") {
      e.loadingText.textContent = this.roundsDone > 0 ? "Fetching a fresh puzzle for the next round…" : "Requesting a fresh puzzle from the University Banana API…";
      e.meta.textContent = "requesting…";
      e.input.value = "";
      this.setFeedback("", "");
      e.card.classList.remove("correct", "wrong");
      e.board.classList.remove("cheer", "sad");
    }
    if (ready) {
      e.input.value = "";
      if (!matchMedia("(pointer: coarse)").matches) setTimeout(() => e.input.focus({ preventScroll: true }), 60);
      this.setFeedback(this.def.rounds > 1 ? `Round ${this.roundsDone + 1} of ${this.def.rounds}` : "Type the hidden number or tap the keypad", "info");
    }
    if (phase === "error" && err) {
      e.meta.textContent = `error: ${err.kind}`;
      e.errorTitle.textContent = err.kind === "image" ? "The puzzle image didn't load" : "Couldn't reach the Banana API";
      e.errorMsg.textContent = `${err.message} This game only uses real puzzles from the University API, so please check your connection and try again.`;
      this.setFeedback("", "");
    }
  },

  submit() {
    if (this.phase !== "ready" || !this.puzzle || this.answered) return;
    const raw = this.els.input.value.trim();
    if (!/^\d{1,2}$/.test(raw)) {
      this.setFeedback("Enter a number from 0 to 9", "info");
      this.els.input.focus();
      return;
    }
    this.answered = true;
    this.setPhase("checking");
    const correct = BananaApiClient.checkAnswer(this.puzzle, raw);   // validated against the API's solution
    const solveTimeMs = Math.round(performance.now() - this.loadedAt);

    Bus.emit("api:answered", {
      context: this.context, requestId: this.puzzle.requestId, answer: Number(raw), correct,
      solveTimeMs, latencyMs: this.puzzle.latencyMs, solution: this.puzzle.solution
    });
    Bus.emit("challenge:answer", { context: this.context, correct });
    this.renderJson(this.puzzle, true);

    if (correct) {
      this.roundsDone += 1;
      this.renderRounds();
      this.els.card.classList.add("correct");
      this.celebrate();
      const more = this.roundsDone < this.def.rounds;
      this.setFeedback(`Correct! The API's solution was ${this.puzzle.solution}.${more ? " Next round…" : ""}`, "ok");
      this.mascot.setMood(more ? "happy" : this.context === "final" ? "dance" : "happy",
        ["Brilliant!", "You're amazing!", "Bamboo-tastic!", "Panda power!"][Math.floor(Math.random() * 4)]);
      setTimeout(() => {
        if (!this.isOpen) return;
        if (more) this.loadPuzzle();
        else this.finish(true);
      }, more ? 1300 : 1500);
    } else {
      this.els.card.classList.add("wrong");
      this.els.board.classList.remove("cheer"); this.els.board.classList.add("sad");
      this.setFeedback(`Not quite – the API's solution was ${this.puzzle.solution}.`, "bad");
      this.mascot.setMood("sad", this.context === "defuse" ? "Oh no, it's going to pop!" : "So close! Let's try another.");
      if (this.def.wrongEndsChallenge) {
        setTimeout(() => this.isOpen && this.finish(false), 1700);
      } else if (this.context === "practice") {
        this.els.retryBtn.hidden = false;
      } else {
        const hadProgress = this.roundsDone > 0;
        this.roundsDone = 0;
        this.renderRounds();
        setTimeout(() => {
          if (!this.isOpen) return;
          this.setFeedback(hadProgress ? "The trial restarts – fresh puzzle incoming!" : "Fresh puzzle incoming!", "info");
          this.loadPuzzle();
        }, 1800);
      }
    }
  },

  forfeit() {
    if (!this.isOpen || this.resolving) return;
    this.finish(false, true);
  },

  finish(success, forfeited = false) {
    if (this.resolving) return;
    this.resolving = true;
    this.loadToken++;
    BananaApiClient.cancel();
    const def = this.def, context = this.context;
    UIUtil.hide(this.els.modal).then(() => {
      this.isOpen = false;
      this.phase = "idle";
      Bus.emit("challenge:resolved", {
        context, success, forfeited,
        reward: success ? def.reward : 0,
        progressKey: def.progressKey,
        unlocks: def.unlocks || null
      });
    });
  },

  /** Colourful burst + the peeking panda cheers. */
  celebrate() {
    const board = this.els.board;
    board.classList.remove("sad", "cheer"); void board.offsetWidth; board.classList.add("cheer");
    const cols = ["var(--c1)", "var(--c2)", "var(--c3)", "#ffffff"];
    for (let i = 0; i < 34; i++) {
      const p = document.createElement("span");
      p.className = "burst-piece";
      const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 220;
      p.style.setProperty("--dx", `${Math.cos(a) * d}px`);
      p.style.setProperty("--dy", `${Math.sin(a) * d - 60}px`);
      p.style.setProperty("--rot", `${Math.random() * 720 - 360}deg`);
      p.style.background = cols[i % cols.length];
      board.appendChild(p);
      setTimeout(() => p.remove(), 1200);
    }
  },

  renderRounds() {
    const total = this.def?.rounds || 1;
    this.els.rounds.innerHTML = "";
    if (total < 2) return;
    for (let i = 0; i < total; i++) {
      const pip = document.createElement("span");
      pip.className = "round-pip" + (i < this.roundsDone ? " done" : i === this.roundsDone ? " current" : "");
      pip.textContent = i + 1;
      this.els.rounds.appendChild(pip);
    }
  },

  setFeedback(text, kind) {
    this.els.feedback.textContent = text;
    this.els.feedback.className = `challenge-feedback ${kind || ""}`;
  },

  highlightKey(d) {
    const k = this.els.keypad.children[Number(d)];
    if (!k) return;
    k.classList.add("pressed");
    setTimeout(() => k.classList.remove("pressed"), 160);
  },

  toggleJson() {
    this.showingJson = !this.showingJson;
    this.els.json.hidden = !this.showingJson;
    this.els.jsonBtn.querySelector("span").textContent = this.showingJson ? "View Puzzle" : "View API JSON";
    Icons.set(this.els.jsonBtn, this.showingJson ? "image" : "code");
  },

  /** Shows the real request & response. The solution is masked until answered. */
  renderJson(puzzle, reveal = false) {
    const esc = (s) => String(s).replace(/[&<>]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[ch]));
    const shown = { ...puzzle.rawJson };
    if (typeof shown.question === "string" && shown.question.length > 120) {
      shown.question = `${shown.question.slice(0, 60)}… (${shown.question.length.toLocaleString()} chars of base64 image data)`;
    }
    if (!reveal && "solution" in shown) shown.solution = "•";
    const body = esc(JSON.stringify(shown, null, 2))
      .replace(/"(\w+)":/g, '<span class="k">"$1"</span>:')
      .replace(/: "(.*?)"/g, ': <span class="s">"$1"</span>')
      .replace(/: (\d+)/g, ': <span class="n">$1</span>');
    this.els.json.innerHTML =
      `<span class="c">// Request (Fetch API, HTTPS GET)</span>\nGET ${esc(puzzle.url)}\n\n` +
      `<span class="c">// Response · ${esc(puzzle.status)} · ${puzzle.latencyMs} ms · ${esc(puzzle.receivedAt)}</span>\n${body}` +
      (reveal ? "" : `\n\n<span class="c">// "solution" is hidden until you answer</span>`);
  }
};
