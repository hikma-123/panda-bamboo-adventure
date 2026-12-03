/* =====================================================================
 * ui/lab.js – Banana API Lab (interoperability showcase)
 * ---------------------------------------------------------------------
 * A dedicated screen that makes the integration with the University
 * Banana API visible:
 *   1. Live architecture diagram – packets animate on every real request
 *      (driven by EventBus events, so it also reacts to in-game requests).
 *   2. API Playground – build the request (out / base64), send it live,
 *      inspect the JSON, compare original vs panda image, answer it.
 *   3. Resilience test – deliberately simulate network / timeout / HTTP 500
 *      failures to demonstrate the error handling (never fakes a puzzle).
 *   4. Request pipeline – milliseconds spent in each stage of a request.
 *   5. Request log + analytics charts (latency, accuracy, solution digits).
 * Data comes from BananaApiClient (requests) and ApiLog (history).
 * ===================================================================== */
const Lab = {
  els: {},
  base64: true,
  current: null,          // last playground puzzle
  selectedKey: null,      // log entry shown in the pipeline/inspector
  view: "panda",
  answeredCurrent: false,

  CONTEXT_LABELS: {
    defuse: "Bomb Defuse (L1)", c2: "Valley Gate (L2)", c3: "Secret Trial (L3)",
    final: "Golden Shrine", practice: "Live Demo", lab: "Lab Playground", game: "Game"
  },

  init() {
    const $ = (id) => document.getElementById(id);
    this.$ = $;
    this.els = {
      screen: $("labScreen"), kpis: $("labKpis"), arch: $("archWrap"), url: $("playUrl"),
      sendBtn: $("playSendBtn"), sim: $("playSimulate"), result: $("playResult"), status: $("playStatus"),
      preview: $("playPreview"), json: $("playJson"), answerRow: $("playAnswerRow"), answer: $("playAnswer"),
      check: $("playCheckBtn"), feedback: $("playFeedback"), pipe: $("pipeBars"), pipeTitle: $("pipeTitle"),
      log: $("logTable"), latency: $("chartLatency"), accuracy: $("chartAccuracy"), digits: $("chartDigits")
    };
    this.els.arch.innerHTML = this.archSVG();

    document.querySelectorAll("[data-b64]").forEach((b) => b.addEventListener("click", () => {
      this.base64 = b.dataset.b64 === "yes";
      document.querySelectorAll("[data-b64]").forEach((x) => x.classList.toggle("on", x === b));
      this.updateUrl();
    }));
    document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => {
      this.view = b.dataset.view;
      document.querySelectorAll("[data-view]").forEach((x) => x.classList.toggle("on", x === b));
      this.renderPreview();
    }));
    this.els.sim.addEventListener("change", () => {
      BananaApiClient.simulate = this.els.sim.value || null;
      this.els.sim.closest(".param-row").classList.toggle("warn", !!BananaApiClient.simulate);
      Bus.emit("lab:simulation", { mode: BananaApiClient.simulate });
    });
    this.els.sendBtn.addEventListener("click", () => this.send());
    this.els.check.addEventListener("click", () => this.checkAnswer());
    this.els.answer.addEventListener("keydown", (e) => { if (e.key === "Enter") this.checkAnswer(); });
    this.els.answer.addEventListener("input", () => { this.els.answer.value = this.els.answer.value.replace(/\D/g, "").slice(0, 2); });
    $("logClearBtn").addEventListener("click", () => { ApiLog.clear(); this.selectedKey = null; this.refresh(); });
    $("playChallengeBtn").addEventListener("click", () => ChallengeController.open("practice"));

    // Event-driven: the Lab reacts to every API event, from the Lab or the game
    Bus.on("api:requested", (e) => this.animateRequest(e));
    Bus.on("api:resolved", (e) => this.animateResponse(e, true));
    Bus.on("api:failed", (e) => this.animateResponse(e, false));
    Bus.on("api:pipeline", () => this.pulse("node-skin"));
    Bus.on("apilog:changed", () => { if (this.isVisible()) this.refresh(); });
    window.addEventListener("resize", () => { if (this.isVisible()) this.drawCharts(); });
    this.updateUrl();
  },

  isVisible() { return this.els.screen.classList.contains("active"); },

  open() {
    this.refresh();
    requestAnimationFrame(() => this.drawCharts());
  },

  /** Leaving the Lab always switches the failure simulation off. */
  close() {
    BananaApiClient.simulate = null;
    this.els.sim.value = "";
    this.els.sim.closest(".param-row").classList.remove("warn");
  },

  updateUrl() {
    const params = this.base64 ? { out: "json", base64: "yes" } : { out: "json" };
    this.els.url.textContent = `GET ${BananaApiClient.buildUrl(params)}`;
  },

  /* ------------------------- Playground ------------------------- */
  async send() {
    const btn = this.els.sendBtn;
    btn.disabled = true;
    this.answeredCurrent = false;
    this.current = null;
    this.els.result.dataset.state = "loading";
    this.els.status.innerHTML = `<span class="spin-dot"></span> Sending ${this.base64 ? "base64" : "link"} request…`;
    this.els.preview.innerHTML = "";
    this.els.json.textContent = "";
    this.els.answerRow.hidden = true;
    this.els.feedback.textContent = "";
    try {
      const puzzle = await BananaApiClient.fetchPuzzle({ base64: this.base64, context: "lab" });
      const tImg = performance.now();
      const img = await BananaApiClient.loadImage(puzzle.questionUrl);
      const imageMs = Math.round(performance.now() - tImg);
      const tStyle = performance.now();
      const styled = PandaSkin.restyle(img, "rainbow");
      const restyleMs = Math.round(performance.now() - tStyle);
      this.current = { ...puzzle, imageMs, restyleMs, pandaSrc: styled?.src || null, bananas: styled?.count || 0, shownAt: performance.now() };
      Bus.emit("api:pipeline", {
        requestId: puzzle.requestId, context: "lab", networkMs: puzzle.networkMs, parseMs: puzzle.parseMs, imageMs, restyleMs,
        bananas: this.current.bananas, encoding: puzzle.imageEncoding, originalSrc: puzzle.questionUrl, pandaSrc: this.current.pandaSrc
      });
      this.selectedKey = `${ApiLog.session}-${puzzle.requestId}`;
      this.els.result.dataset.state = "ok";
      this.els.status.innerHTML = `<b class="ok">${UIUtil.escape(puzzle.status)}</b> · ${puzzle.latencyMs} ms · ${(puzzle.bytes / 1024).toFixed(1)} KB · image as <b>${puzzle.imageEncoding}</b>` +
        (puzzle.imageEncoding === "url" ? " <em>(link mode: panda style needs base64)</em>" : "");
      this.view = this.current.pandaSrc ? this.view : "original";
      document.querySelectorAll("[data-view]").forEach((x) => x.classList.toggle("on", x.dataset.view === this.view));
      this.renderPreview();
      this.renderJson(false);
      this.els.answerRow.hidden = false;
      this.els.answer.value = "";
      this.els.answer.focus({ preventScroll: true });
    } catch (err) {
      if (err.kind === "aborted") return;
      this.els.result.dataset.state = "error";
      this.els.status.innerHTML = `<b class="bad">${err.details?.simulated ? "SIMULATED " : ""}${UIUtil.escape(err.kind.toUpperCase())} ERROR</b> · ${UIUtil.escape(err.message)}`;
      this.els.preview.innerHTML = `<div class="play-error">${Icons.svg("alert")}<p>The game handled this safely: no fake puzzle was created, the player sees an error with a retry button, and the request was logged.</p></div>`;
      this.els.json.textContent = JSON.stringify({ error: err.kind, message: err.message, simulated: !!err.details?.simulated }, null, 2);
    } finally {
      btn.disabled = false;
      this.refresh();
    }
  },

  renderPreview() {
    const p = this.current;
    if (!p) return;
    if (this.view === "json") {
      this.els.preview.hidden = true;
      this.els.json.hidden = false;
      return;
    }
    this.els.preview.hidden = false;
    this.els.json.hidden = true;
    const src = this.view === "panda" && p.pandaSrc ? p.pandaSrc : p.questionUrl;
    this.els.preview.innerHTML = `<img src="${src}" alt="${this.view === "panda" ? "Panda style version" : "Original Banana API image"}">
      <span class="preview-tag">${this.view === "panda" && p.pandaSrc ? `Panda style · ${p.bananas} bananas → pandas` : "Original API image"}</span>`;
  },

  renderJson(reveal) {
    const p = this.current;
    const shown = { ...p.rawJson };
    if (typeof shown.question === "string" && shown.question.length > 120) {
      shown.question = `${shown.question.slice(0, 48)}… (${shown.question.length.toLocaleString()} chars of base64 image data)`;
    }
    if (!reveal) shown.solution = "• hidden until you answer •";
    this.els.json.textContent =
      `// Request\nGET ${p.url}\nAccept: application/json\n\n` +
      `// Response · ${p.status} · ${p.contentType} · ${p.bytes.toLocaleString()} bytes · ${p.latencyMs} ms\n` +
      JSON.stringify(shown, null, 2);
  },

  checkAnswer() {
    const p = this.current;
    if (!p || this.answeredCurrent) return;
    const raw = this.els.answer.value.trim();
    if (!/^\d{1,2}$/.test(raw)) { this.els.feedback.textContent = "Enter a number"; return; }
    this.answeredCurrent = true;
    const correct = BananaApiClient.checkAnswer(p, raw);
    Bus.emit("api:answered", {
      context: "lab", requestId: p.requestId, answer: Number(raw), correct, solution: p.solution,
      solveTimeMs: Math.round(performance.now() - p.shownAt), latencyMs: p.latencyMs
    });
    Bus.emit("challenge:answer", { context: "lab", correct });
    this.els.feedback.className = `play-feedback ${correct ? "ok" : "bad"}`;
    this.els.feedback.textContent = correct ? `Correct! The API's solution field is ${p.solution}.` : `Not quite – the API's solution field is ${p.solution}.`;
    this.renderJson(true);
  },

  /* ------------------------- Architecture diagram ------------------------- */
  archSVG() {
    const node = (id, x, y, w, h, title, sub, cls = "") =>
      `<g class="arch-node ${cls}" id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12"/>
        <text x="${x + w / 2}" y="${y + h / 2 - (sub ? 4 : -4)}" class="t">${title}</text>
        ${sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 13}" class="s">${sub}</text>` : ""}</g>`;
    return `<svg viewBox="0 0 760 300" class="arch-svg" role="img" aria-label="Architecture of the game and the University Banana API">
      <defs>
        <marker id="arrowHead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#94a3b8"/></marker>
      </defs>
      <!-- zones -->
      <rect x="150" y="14" width="330" height="272" rx="18" class="zone zone-client"/>
      <text x="166" y="36" class="zone-label">BROWSER · Game client (JavaScript)</text>
      <rect x="540" y="14" width="210" height="272" rx="18" class="zone zone-server"/>
      <text x="556" y="36" class="zone-label">INTERNET · Third-party service</text>

      <!-- nodes -->
      <g class="arch-node player" id="node-player"><circle cx="70" cy="150" r="44"/><text x="70" y="146" class="t">Player</text><text x="70" y="163" class="s">keys · touch</text></g>
      ${node("node-bus", 175, 50, 135, 46, "EventBus", "game:* · api:*")}
      ${node("node-ctrl", 330, 50, 135, 46, "Challenge UI", "challenge.js")}
      ${node("node-client", 250, 128, 140, 50, "BananaApiClient", "fetch · JSON · validate", "hot")}
      ${node("node-skin", 175, 214, 135, 46, "Panda Style", "pandaSkin.js")}
      ${node("node-store", 330, 214, 135, 46, "Progress & Log", "localStorage")}
      ${node("node-api", 565, 92, 165, 62, "University Banana API", "PHP · marcconrad.com", "api")}
      ${node("node-img", 565, 196, 165, 56, "Puzzle image", "base64 inside JSON")}

      <!-- links -->
      <path id="link-input" d="M114,150 C140,150 140,73 175,73" class="link"/>
      <path d="M310,73 L330,73" class="link"/>
      <path d="M398,96 C398,112 360,118 345,128" class="link"/>
      <path id="link-req" d="M390,142 C470,120 500,112 565,112" class="link link-req" marker-end="url(#arrowHead)"/>
      <path id="link-res" d="M565,138 C500,150 470,160 390,162" class="link link-res" marker-end="url(#arrowHead)"/>
      <path d="M647,154 L647,196" class="link dashed"/>
      <path id="link-skin" d="M300,178 C290,192 260,200 250,214" class="link" marker-end="url(#arrowHead)"/>
      <path d="M340,178 C350,192 380,200 395,214" class="link" marker-end="url(#arrowHead)"/>

      <text x="492" y="78" class="link-label" id="labelReq"><tspan x="492">HTTPS GET</tspan><tspan x="492" dy="13">?out=json&amp;base64=yes</tspan></text>
      <text x="492" y="180" class="link-label" id="labelRes"><tspan x="492">JSON response</tspan><tspan x="492" dy="13">{question, solution}</tspan></text>
      <g id="packets"></g>
    </svg>`;
  },

  setLabel(el, line1, line2) {
    const [a, b] = el.querySelectorAll("tspan");
    a.textContent = line1;
    b.textContent = line2;
  },

  pulse(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("pulse"); void el.getBoundingClientRect(); el.classList.add("pulse");
  },

  movePacket(pathId, cls, ms) {
    if (!this.isVisible()) return;
    const path = document.getElementById(pathId);
    const layer = document.getElementById("packets");
    if (!path || !layer) return;
    const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    dot.setAttribute("r", "7");
    dot.setAttribute("class", `packet ${cls}`);
    layer.appendChild(dot);
    const len = path.getTotalLength(), t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const pt = path.getPointAtLength(len * k);
      dot.setAttribute("cx", pt.x); dot.setAttribute("cy", pt.y);
      if (k < 1) requestAnimationFrame(step); else dot.remove();
    };
    requestAnimationFrame(step);
  },

  animateRequest(e) {
    const label = document.getElementById("labelReq");
    if (label) this.setLabel(label, `HTTPS GET #${e.requestId}`, `?${new URL(e.url).search.slice(1)}`);
    this.pulse("node-client");
    this.movePacket("link-req", e.simulated ? "sim" : "req", 650);
  },

  animateResponse(e, ok) {
    const label = document.getElementById("labelRes");
    const api = document.getElementById("node-api");
    if (label) {
      if (ok) this.setLabel(label, `${e.status} · ${e.latencyMs} ms`, `${((e.bytes || 0) / 1024).toFixed(1)} KB JSON`);
      else this.setLabel(label, `FAILED · ${e.kind}`, e.simulated ? "(simulated)" : "handled safely");
      label.classList.toggle("bad", !ok);
    }
    if (!ok) { api?.classList.add("down"); setTimeout(() => api?.classList.remove("down"), 1600); return; }
    this.pulse("node-api");
    this.movePacket("link-res", "res", 650);
    setTimeout(() => this.movePacket("link-skin", "res", 450), 650);
  },

  /* ------------------------- KPIs, pipeline, log ------------------------- */
  refresh() {
    const s = ApiLog.summary();
    const kpi = (label, value, hint = "") => `<div class="lab-kpi"><small>${label}</small><b>${value}</b>${hint ? `<em>${hint}</em>` : ""}</div>`;
    this.els.kpis.innerHTML =
      kpi("Requests", s.requests) +
      kpi("Success rate", s.successRate === null ? "--" : `${s.successRate}%`, `${s.failed} failed`) +
      kpi("Avg latency", s.avgLatency === null ? "--" : `${s.avgLatency} ms`, s.p95Latency ? `p95 ${s.p95Latency} ms` : "") +
      kpi("Avg payload", s.avgKB === null ? "--" : `${s.avgKB} KB`) +
      kpi("Answer accuracy", s.accuracy === null ? "--" : `${s.accuracy}%`, `${s.correct}/${s.answered}`);
    this.renderPipeline();
    this.renderLog();
    this.drawCharts();
  },

  renderPipeline() {
    const e = ApiLog.entries.find((x) => x.key === this.selectedKey) || ApiLog.entries.find((x) => x.status === "ok");
    if (!e) {
      this.els.pipeTitle.textContent = "no requests yet";
      this.els.pipe.innerHTML = `<p class="lab-empty">Send a request in the Playground (or play the game) to see each stage timed.</p>`;
      return;
    }
    this.els.pipeTitle.textContent = `request #${e.requestId} · ${this.CONTEXT_LABELS[e.context] || e.context}`;
    if (e.status !== "ok") {
      this.els.pipe.innerHTML = `<p class="lab-empty bad">${e.status === "failed" ? `Failed: ${UIUtil.escape(e.error || e.errorKind)}` : e.status}</p>`;
      return;
    }
    const stages = [
      ["HTTP round trip", e.networkMs, "network + server (PHP) + download", "c-net"],
      ["JSON parse & validate", e.parseMs, "JSON.parse + contract check", "c-parse"],
      ["Image decode", e.imageMs, e.encoding === "base64" ? "base64 → image" : "download image link", "c-img"],
      ["Panda style", e.restyleMs, `${e.bananas ?? 0} bananas → pandas`, "c-skin"]
    ];
    const total = stages.reduce((a, st) => a + (Number(st[1]) || 0), 0) || 1;
    this.els.pipe.innerHTML = stages.map(([name, ms, hint, cls]) => {
      const v = Number(ms);
      const known = Number.isFinite(v);
      return `<div class="pipe-row">
        <div class="pipe-name"><b>${name}</b><small>${hint}</small></div>
        <div class="pipe-track"><span class="pipe-bar ${cls}" style="width:${known ? Math.max(2, (v / total) * 100) : 0}%"></span></div>
        <div class="pipe-ms">${known ? (v < 10 ? v.toFixed(1) : Math.round(v)) + " ms" : "–"}</div>
      </div>`;
    }).join("") +
      `<div class="pipe-total">From request to puzzle on screen: <b>${Math.round(total)} ms</b>${typeof e.solveTimeMs === "number" ? ` · player solved in <b>${(e.solveTimeMs / 1000).toFixed(1)} s</b> (${e.correct ? "correct" : "wrong"})` : ""}</div>`;
  },

  renderLog() {
    const rows = ApiLog.entries.slice(0, 25);
    if (!rows.length) { this.els.log.innerHTML = `<p class="lab-empty">No API requests yet.</p>`; return; }
    const status = (e) => {
      if (e.status === "ok") return `<span class="st ok">${UIUtil.escape((e.httpStatus || "200").replace("HTTP ", ""))}</span>`;
      if (e.status === "failed") return `<span class="st bad">${e.simulated ? "SIM " : ""}${UIUtil.escape(e.errorKind || "error")}</span>`;
      return `<span class="st wait">${e.status}</span>`;
    };
    const result = (e) => typeof e.correct === "boolean" ? (e.correct ? `<span class="res ok">✓ ${e.answer}</span>` : `<span class="res bad">✗ ${e.answer}</span>`) : "–";
    this.els.log.innerHTML = `<table><thead><tr><th>#</th><th>Time</th><th>Source</th><th>Mode</th><th>Status</th><th>Latency</th><th>Size</th><th>Pandas</th><th>Answer</th></tr></thead><tbody>` +
      rows.map((e) => `<tr data-key="${e.key}" class="${e.key === this.selectedKey ? "sel" : ""}">
        <td>${e.requestId}</td><td>${new Date(e.ts).toLocaleTimeString()}</td><td>${this.CONTEXT_LABELS[e.context] || e.context}</td>
        <td>${e.mode}</td><td>${status(e)}</td><td>${e.latencyMs ? e.latencyMs + " ms" : "–"}</td>
        <td>${e.bytes ? (e.bytes / 1024).toFixed(1) + " KB" : "–"}</td><td>${e.bananas ?? "–"}</td><td>${result(e)}</td></tr>`).join("") +
      `</tbody></table>`;
    this.els.log.querySelectorAll("tr[data-key]").forEach((tr) => tr.addEventListener("click", () => {
      this.selectedKey = tr.dataset.key;
      const e = ApiLog.entries.find((x) => x.key === this.selectedKey);
      const imgs = ApiLog.images.get(this.selectedKey);
      if (e && imgs && e.status === "ok") {
        // Show that request's images in the Playground preview (solution stays hidden unless answered)
        this.current = { ...(this.current || {}), requestId: e.requestId, questionUrl: imgs.original, pandaSrc: imgs.panda, bananas: e.bananas || 0 };
        this.els.result.dataset.state = "ok";
        this.els.status.innerHTML = `Viewing logged request <b>#${e.requestId}</b> · ${UIUtil.escape(this.CONTEXT_LABELS[e.context] || e.context)} · ${e.latencyMs} ms`;
        this.els.answerRow.hidden = true;
        if (this.view === "json") this.view = "panda";
        document.querySelectorAll("[data-view]").forEach((x) => x.classList.toggle("on", x.dataset.view === this.view));
        this.renderPreview();
      }
      this.renderPipeline();
      this.renderLog();
    }));
  },

  /* ------------------------- Charts (Canvas 2D) ------------------------- */
  setupCanvas(cv) {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.max(10, Math.round(r.width * dpr));
    cv.height = Math.max(10, Math.round(r.height * dpr));
    const c = cv.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, r.width, r.height);
    return { c, w: r.width, h: r.height };
  },

  drawCharts() {
    if (!this.isVisible()) return;
    const s = ApiLog.summary();
    this.drawLatency();
    this.drawDonut(s);
    this.drawDigits(s);
  },

  drawLatency() {
    const { c, w, h } = this.setupCanvas(this.els.latency);
    const data = ApiLog.entries.filter((e) => e.status === "ok" || e.status === "failed").slice(0, 20).reverse();
    c.font = "700 11px Nunito, sans-serif";
    if (!data.length) { c.fillStyle = "#8fb5a3"; c.fillText("No data yet", 10, h / 2); return; }
    const pad = { l: 38, r: 10, t: 12, b: 20 };
    const max = Math.max(200, ...data.map((e) => e.latencyMs || 0)) * 1.15;
    const X = (i) => pad.l + (data.length === 1 ? (w - pad.l - pad.r) / 2 : (i / (data.length - 1)) * (w - pad.l - pad.r));
    const Y = (v) => h - pad.b - (v / max) * (h - pad.t - pad.b);
    c.strokeStyle = "rgba(255,255,255,0.08)"; c.fillStyle = "#8fb5a3";
    for (let k = 0; k <= 3; k++) {
      const v = (max / 3) * k, y = Y(v);
      c.beginPath(); c.moveTo(pad.l, y); c.lineTo(w - pad.r, y); c.stroke();
      c.fillText(`${Math.round(v)}`, 4, y + 4);
    }
    const ok = data.map((e, i) => ({ i, e })).filter((d) => d.e.status === "ok");
    const grad = c.createLinearGradient(0, pad.t, 0, h - pad.b);
    grad.addColorStop(0, "rgba(251,191,36,0.35)"); grad.addColorStop(1, "rgba(251,191,36,0)");
    if (ok.length > 1) {
      c.beginPath();
      ok.forEach((d, k) => (k ? c.lineTo(X(d.i), Y(d.e.latencyMs)) : c.moveTo(X(d.i), Y(d.e.latencyMs))));
      c.lineTo(X(ok[ok.length - 1].i), h - pad.b); c.lineTo(X(ok[0].i), h - pad.b); c.closePath();
      c.fillStyle = grad; c.fill();
      c.beginPath();
      ok.forEach((d, k) => (k ? c.lineTo(X(d.i), Y(d.e.latencyMs)) : c.moveTo(X(d.i), Y(d.e.latencyMs))));
      c.strokeStyle = "#fbbf24"; c.lineWidth = 2.5; c.stroke();
    }
    data.forEach((e, i) => {
      c.beginPath();
      if (e.status === "ok") { c.fillStyle = "#fde68a"; c.arc(X(i), Y(e.latencyMs), 3.5, 0, Math.PI * 2); }
      else { c.fillStyle = "#f43f5e"; c.arc(X(i), h - pad.b - 4, 4.5, 0, Math.PI * 2); }
      c.fill();
    });
  },

  drawDonut(s) {
    const { c, w, h } = this.setupCanvas(this.els.accuracy);
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - 10;
    c.lineWidth = 16; c.lineCap = "round";
    c.strokeStyle = "rgba(255,255,255,0.08)";
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
    if (s.answered) {
      const k = s.correct / s.answered;
      if (s.correct) { c.strokeStyle = "#4ade80"; c.beginPath(); c.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); c.stroke(); }
      if (s.correct < s.answered) { c.strokeStyle = "#f43f5e"; c.beginPath(); c.arc(cx, cy, r, -Math.PI / 2 + Math.PI * 2 * k + 0.12, Math.PI * 1.5 - 0.12); c.stroke(); }
    }
    c.textAlign = "center"; c.fillStyle = "#fff";
    c.font = "800 22px 'Baloo 2', sans-serif";
    c.fillText(s.accuracy === null ? "--" : `${s.accuracy}%`, cx, cy + 4);
    c.font = "700 11px Nunito, sans-serif"; c.fillStyle = "#8fb5a3";
    c.fillText(`${s.correct} of ${s.answered} correct`, cx, cy + 22);
    c.textAlign = "start";
  },

  drawDigits(s) {
    const { c, w, h } = this.setupCanvas(this.els.digits);
    const max = Math.max(1, ...s.digits);
    const pad = { l: 8, r: 8, t: 10, b: 20 };
    const bw = (w - pad.l - pad.r) / 10;
    c.font = "800 11px Nunito, sans-serif"; c.textAlign = "center";
    s.digits.forEach((v, d) => {
      const bh = (v / max) * (h - pad.t - pad.b);
      const x = pad.l + d * bw + 3, y = h - pad.b - bh;
      c.fillStyle = `hsl(${(d * 36 + 330) % 360} 85% 62%)`;
      c.beginPath(); c.roundRect(x, y, bw - 6, Math.max(2, bh), 4); c.fill();
      c.fillStyle = "#cbd5e1"; c.fillText(String(d), x + (bw - 6) / 2, h - 5);
      if (v) { c.fillStyle = "#fff"; c.fillText(String(v), x + (bw - 6) / 2, Math.max(10, y - 3)); }
    });
    c.textAlign = "start";
  }
};
