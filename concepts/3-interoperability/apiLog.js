/* #####################################################################
 *  CONCEPT 3 of 4 - INTEROPERABILITY (evidence log)
 *  ---------------------------------------------------------------
 *  IN SIMPLE WORDS:
 *  Every conversation between our game and the Banana API is recorded
 *  here: what we asked, how long the server took, the HTTP status and the
 *  size of the reply. The "Banana API Lab" screen draws charts from this
 *  log, so you can SEE the two systems talking to each other. It listens to
 *  events only, so it also uses Concept 2 (event-driven).
 *  Read more: the README.md in this folder.
 * ##################################################################### */

/* =====================================================================
 * apiLog.js – Banana API request log & analytics (Observer)
 * ---------------------------------------------------------------------
 * Records every request the game makes to the University Banana API by
 * listening to EventBus events. It never calls the API itself:
 *
 *   api:requested  → new entry (URL, parameters, which part of the game asked)
 *   api:resolved   → HTTP status, latency, payload size, parse time
 *   api:failed     → error kind (network / timeout / http / schema …)
 *   api:pipeline   → image decode time, panda restyle time, bananas replaced
 *   api:answered   → player's answer, the API's solution, correct or not
 *
 * The Banana API Lab (js/ui/lab.js) visualises this data. Summaries are kept
 * in localStorage; puzzle images are kept in memory for this session only.
 * ===================================================================== */
const ApiLog = {
  KEY: "pba_api_log",
  MAX: 60,
  session: Date.now().toString(36),
  entries: [],
  images: new Map(),          // key -> { original, panda } (memory only)
  _saveTimer: null,

  init() {
    const saved = LocalStore.get(this.KEY, []);
    this.entries = Array.isArray(saved) ? saved : [];
    // Requests interrupted by a page reload can never finish
    this.entries.forEach((e) => { if (e.status === "pending") e.status = "cancelled"; });

    Bus.on("api:requested", (e) => {
      this.entries.forEach((x) => { if (x.status === "pending" && x.session === this.session) x.status = "cancelled"; });
      const url = new URL(e.url);
      this.entries.unshift({
        key: `${this.session}-${e.requestId}`,
        session: this.session,
        requestId: e.requestId,
        ts: Date.now(),
        url: e.url,
        params: Object.fromEntries(url.searchParams.entries()),
        context: e.context || "game",
        mode: e.base64 ? "base64" : "link",
        simulated: e.simulated || null,
        status: "pending"
      });
      if (this.entries.length > this.MAX) {
        const removed = this.entries.splice(this.MAX);
        removed.forEach((r) => this.images.delete(r.key));
      }
      this.changed(e.requestId);
    });
    Bus.on("api:resolved", (e) => this.update(e.requestId, {
      status: "ok", httpStatus: e.status, latencyMs: e.latencyMs, networkMs: e.networkMs,
      parseMs: e.parseMs, bytes: e.bytes, encoding: e.imageEncoding
    }));
    Bus.on("api:failed", (e) => this.update(e.requestId, { status: "failed", errorKind: e.kind, error: e.message, simulated: e.simulated ? e.kind : null }));
    Bus.on("api:pipeline", (e) => {
      this.update(e.requestId, { imageMs: e.imageMs, restyleMs: e.restyleMs, bananas: e.bananas, encoding: e.encoding });
      this.images.set(`${this.session}-${e.requestId}`, { original: e.originalSrc, panda: e.pandaSrc });
    });
    Bus.on("api:answered", (e) => this.update(e.requestId, { answer: e.answer, correct: e.correct, solution: e.solution, solveTimeMs: e.solveTimeMs }));
  },

  find(requestId) {
    return this.entries.find((x) => x.session === this.session && x.requestId === requestId);
  },

  update(requestId, patch) {
    const entry = this.find(requestId);
    if (!entry) return;
    Object.assign(entry, patch);
    this.changed(requestId);
  },

  changed(requestId) {
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => LocalStore.set(this.KEY, this.entries), 300);
    Bus.emit("apilog:changed", { requestId });
  },

  clear() {
    this.entries = [];
    this.images.clear();
    LocalStore.set(this.KEY, []);
    Bus.emit("apilog:changed", {});
  },

  summary() {
    const done = this.entries.filter((e) => e.status === "ok" || e.status === "failed");
    const ok = done.filter((e) => e.status === "ok");
    const answered = this.entries.filter((e) => typeof e.correct === "boolean");
    const lat = ok.map((e) => e.latencyMs).filter((v) => typeof v === "number").sort((a, b) => a - b);
    const digits = new Array(10).fill(0);
    answered.forEach((e) => { if (Number.isInteger(e.solution) && e.solution >= 0 && e.solution <= 9) digits[e.solution]++; });
    return {
      requests: this.entries.length,
      completed: done.length,
      ok: ok.length,
      failed: done.length - ok.length,
      successRate: done.length ? Math.round((ok.length / done.length) * 100) : null,
      avgLatency: lat.length ? Math.round(lat.reduce((a, b) => a + b, 0) / lat.length) : null,
      p95Latency: lat.length ? lat[Math.min(lat.length - 1, Math.floor(lat.length * 0.95))] : null,
      avgKB: ok.length ? +(ok.reduce((a, e) => a + (e.bytes || 0), 0) / ok.length / 1024).toFixed(1) : null,
      answered: answered.length,
      correct: answered.filter((e) => e.correct).length,
      accuracy: answered.length ? Math.round((answered.filter((e) => e.correct).length / answered.length) * 100) : null,
      digits
    };
  }
};
