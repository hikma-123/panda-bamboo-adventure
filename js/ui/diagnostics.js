/* =====================================================================
 * ui/diagnostics.js – Automated unit & integration tests (in-browser)
 * ---------------------------------------------------------------------
 * Kept and extended from the original DiagnosticsSuite. Run them from
 * "System & Diagnostics" → "Run Automated Tests". Tests use temporary
 * storage keys and never change the player's real progress.
 * NOTE: the small objects passed to parsePuzzle() below are test fixtures
 * for the validator only – they are never shown to players.
 * ===================================================================== */
const DiagnosticsSuite = {
  TESTS: [
    {
      name: "EventBus publish / subscribe / unsubscribe",
      run: async () => {
        let total = 0;
        const off = Bus.on("diag:ping", (v) => (total += v));
        Bus.emit("diag:ping", 7); off(); Bus.emit("diag:ping", 7);
        return total === 7 ? { ok: true, msg: "Delivered 1 event, unsubscribed cleanly" } : { ok: false, msg: `Expected 7, got ${total}` };
      }
    },
    {
      name: "Salted SHA-256 identity hashing",
      run: async () => {
        const salt = AuthIdentityService.generateSalt();
        const h1 = await AuthIdentityService.sha256(`${salt}:1234`);
        const h2 = await AuthIdentityService.sha256(`${salt}:1234`);
        const h3 = await AuthIdentityService.sha256(`${salt}:12345`);
        return h1 === h2 && h1 !== h3 ? { ok: true, msg: `Digest ${h1.slice(0, 16)}… (salt ${salt.slice(0, 6)}…)` } : { ok: false, msg: "Hash mismatch" };
      }
    },
    {
      name: "Cookie repository round-trip",
      run: async () => {
        CookieStorageRepository.setCookie("diag_ck", "ok_42", 1);
        const v = CookieStorageRepository.getCookie("diag_ck");
        CookieStorageRepository.deleteCookie("diag_ck");
        return v === "ok_42" ? { ok: true, msg: "Cookie write / read / delete verified" } : { ok: false, msg: "Cookie storage failed" };
      }
    },
    {
      name: "Banana API response contract validation",
      run: async () => {
        const good = BananaApiClient.parsePuzzle({ question: "https://example.org/x.png", solution: 4 });
        let rejected = 0;
        for (const bad of [{}, { question: "x.png" }, { question: "x.png", solution: "abc" }, { solution: 3 }, null]) {
          try { BananaApiClient.parsePuzzle(bad); } catch { rejected++; }
        }
        return good.solution === 4 && rejected === 5 ? { ok: true, msg: "Valid JSON accepted, 5 malformed responses rejected" } : { ok: false, msg: `Rejected ${rejected}/5` };
      }
    },
    {
      name: "Base64 image response accepted (base64=yes)",
      run: async () => {
        const raw = "iVBORw0KGgo" + "A".repeat(200);
        const p = BananaApiClient.parsePuzzle({ question: raw, solution: 3 });
        const d = BananaApiClient.parsePuzzle({ question: "data:image/png;base64," + raw, solution: 3 });
        return p.encoding === "base64" && p.questionUrl.startsWith("data:image/png;base64,") && d.encoding === "base64"
          ? { ok: true, msg: "Raw base64 and data: URLs both turned into displayable images" } : { ok: false, msg: "base64 parsing failed" };
      }
    },
    {
      name: "Panda skin replaces bananas (visual only)",
      run: async () => {
        const cv = document.createElement("canvas"); cv.width = 300; cv.height = 120;
        const c = cv.getContext("2d");
        c.fillStyle = "#ffffff"; c.fillRect(0, 0, 300, 120);
        c.fillStyle = "#2233cc"; c.font = "bold 40px sans-serif"; c.fillText("1", 20, 70); c.fillText("7", 250, 70);
        c.fillStyle = "#f5d33b";               // two banana-coloured shapes
        c.beginPath(); c.ellipse(110, 60, 22, 9, -0.5, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(180, 60, 22, 9, 0.5, 0, Math.PI * 2); c.fill();
        const n = PandaSkin.processCanvas(cv);
        const px = c.getImageData(250, 60, 1, 1).data;   // inside the "7": must be untouched
        return n === 2 && px[2] > 150 ? { ok: true, msg: "2 bananas → pandas, digits left untouched" } : { ok: false, msg: `found ${n}` };
      }
    },
    {
      name: "API request log records events (observer)",
      run: async () => {
        const before = ApiLog.entries.length;
        const id = 900000 + Math.floor(Math.random() * 1000);
        Bus.emit("api:requested", { requestId: id, url: "https://marcconrad.com/uob/banana/api.php?out=json&base64=yes", context: "lab", base64: true });
        Bus.emit("api:resolved", { requestId: id, latencyMs: 123, networkMs: 120, parseMs: 0.4, bytes: 2048, status: "HTTP 200 OK", imageEncoding: "base64" });
        const e = ApiLog.find(id);
        const ok = e && e.status === "ok" && e.latencyMs === 123 && e.params.base64 === "yes";
        ApiLog.entries = ApiLog.entries.filter((x) => x !== e);      // remove the test entry again
        Bus.emit("apilog:changed", {});
        return ok && ApiLog.entries.length === before ? { ok: true, msg: "Request → response captured with parameters and timings" } : { ok: false, msg: "log entry missing" };
      }
    },
    {
      name: "Answer validated against the API solution",
      run: async () => {
        const p = { solution: 6 };
        const ok = BananaApiClient.checkAnswer(p, "6") && BananaApiClient.checkAnswer(p, 6) && !BananaApiClient.checkAnswer(p, "5") && !BananaApiClient.checkAnswer(p, "") && !BananaApiClient.checkAnswer(null, "6");
        return ok ? { ok: true, msg: "checkAnswer() matches only the returned solution" } : { ok: false, msg: "checkAnswer() mismatch" };
      }
    },
    {
      name: "Location unlock rules",
      run: async () => {
        const store = new ProgressStore();
        store.owner = "__diag__";
        store.data = defaultProgress();
        const lockedAtStart = !store.isUnlocked("valley") && !store.isUnlocked("secret") && store.isUnlocked("forest");
        store.data.challenges.c1 = true; store.evaluateUnlocks(false);
        const stillLocked = !store.isUnlocked("valley");
        store.data.challenges.c2 = true; store.evaluateUnlocks(false);
        const valleyOpen = store.isUnlocked("valley") && !store.isUnlocked("secret");
        store.data.challenges.c3 = true; store.evaluateUnlocks(false);
        const allOpen = store.isUnlocked("secret");
        return lockedAtStart && stillLocked && valleyOpen && allOpen
          ? { ok: true, msg: "Valley needs Challenge 2, Secret World needs Challenge 3" }
          : { ok: false, msg: `start:${lockedAtStart} c1:${stillLocked} c2:${valleyOpen} c3:${allOpen}` };
      }
    },
    {
      name: "Progress persists in localStorage",
      run: async () => {
        const a = new ProgressStore();
        a.owner = "__diag__"; a.data = defaultProgress();
        a.data.challenges.c2 = true; a.evaluateUnlocks(false); a.save();
        const b = new ProgressStore();
        b.load("__diag__");
        LocalStore.remove(ProgressStore.keyFor("__diag__"));
        return b.isUnlocked("valley") ? { ok: true, msg: "Saved progress reloaded after a fresh load()" } : { ok: false, msg: "Progress was not restored" };
      }
    },
    {
      name: "Duplicate puzzle window guard",
      run: async () => {
        if (ChallengeController.isOpen) return { ok: true, msg: "A challenge is open right now – guard active" };
        let blocked = false;
        const off = Bus.on("challenge:duplicateBlocked", () => (blocked = true));
        ChallengeController.isOpen = true;                 // simulate an open window
        const opened = ChallengeController.open("defuse");
        ChallengeController.isOpen = false;
        off();
        return !opened && blocked ? { ok: true, msg: "Second open() refused while a window is open" } : { ok: false, msg: "Guard failed" };
      }
    },
    {
      name: "Level generator is deterministic & completable",
      run: async () => {
        const msgs = [];
        for (const def of LEVELS) {
          const a = LevelFactory.build(def), b = LevelFactory.build(def);
          if (a.items.length !== b.items.length || a.length !== b.length) return { ok: false, msg: `${def.id} not deterministic` };
          if (a.target > a.totalBamboo) return { ok: false, msg: `${def.id} target too high` };
          msgs.push(`${def.id}: ${a.target}/${a.totalBamboo}`);
        }
        return { ok: true, msg: msgs.join(" · ") };
      }
    },
    {
      name: "Live University Banana API request",
      run: async () => {
        try {
          const r = await BananaApiClient.fetchPuzzle({ timeoutMs: 8000 });
          return { ok: true, msg: `${r.status} · ${r.latencyMs} ms · image + integer solution received` };
        } catch (err) {
          return { ok: false, msg: `${err.kind}: ${err.message}` };
        }
      }
    }
  ],

  renderSkeleton() {
    document.getElementById("diagnosticsList").innerHTML = this.TESTS.map((t, i) =>
      `<div class="test-row" id="diag-${i}"><span>${t.name}</span><span class="badge badge-wait">READY</span></div>`).join("");
  },

  async runAll() {
    this.renderSkeleton();
    let pass = 0;
    for (let i = 0; i < this.TESTS.length; i++) {
      let res;
      try { res = await this.TESTS[i].run(); } catch (err) { res = { ok: false, msg: err.message }; }
      if (res.ok) pass++;
      document.getElementById(`diag-${i}`).innerHTML =
        `<div><strong>${this.TESTS[i].name}</strong><br><small>${UIUtil.escape(res.msg)}</small></div>
         <span class="badge ${res.ok ? "badge-pass" : "badge-fail"}">${res.ok ? "PASS" : "FAIL"}</span>`;
    }
    Bus.emit("diagnostics:completed", { pass, total: this.TESTS.length });
    return { pass, total: this.TESTS.length };
  }
};
