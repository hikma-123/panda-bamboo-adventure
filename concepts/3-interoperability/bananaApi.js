/* #####################################################################
 *  CONCEPT 3 of 4 - INTEROPERABILITY
 *  ---------------------------------------------------------------
 *  IN SIMPLE WORDS:
 *  Interoperability = two different systems working together.
 *  Our game is JavaScript running in your browser. The Banana API is PHP
 *  running on a university server in another country. They were built by
 *  different people in different languages, yet they understand each other
 *  because both follow shared standards: HTTPS + GET request + JSON reply.
 *  (Like two people with different home languages both speaking English.)
 *
 *   1. Game sends:     GET https://marcconrad.com/uob/banana/api.php?out=json
 *   2. Server replies: { "question": "<puzzle image>", "solution": 7 }
 *   3. Game shows the image and checks the player's answer against "solution".
 *  Read more: the README.md in this folder.
 * ##################################################################### */

/* =====================================================================
 * bananaApi.js – University Banana API client
 * ---------------------------------------------------------------------
 * THEME: Interoperability.
 *
 * Third-party web service (NOT written by me):
 *   "Banana API" by Dr Marc Conrad, University of Bedfordshire
 *   Documentation: https://marcconrad.com/uob/banana/doc.php
 *   Endpoint:      https://marcconrad.com/uob/banana/api.php
 *   Parameters:    out=json|csv (default json), base64=yes|no (default no)
 *   JSON response: { "question": "<URL of the puzzle image>", "solution": <integer> }
 *   With base64=yes "question" holds the image itself, base64-encoded. The game
 *   asks for this form so the image is same-origin pixel data that the
 *   panda skin (js/ui/pandaSkin.js) is allowed to process, and falls back
 *   to the plain link form if needed.
 *
 * The game talks to the service over HTTPS using the Fetch API and JSON.
 * The service runs on a different server, written in a different language
 * (PHP), and our JavaScript only depends on the JSON contract above.
 *
 * Design rules for this module:
 *  - It contains NO visual / panda code. The UI (js/ui/challenge.js) calls it.
 *  - Puzzles and solutions always come from the live API. There are no
 *    generated, fake or hard-coded puzzles. If the API is unreachable the
 *    caller gets a BananaApiError and shows an error with a Retry button.
 *  - Answers are validated against the "solution" field of the API response.
 *  - No API keys or secrets are needed or stored.
 * ===================================================================== */

class BananaApiError extends Error {
  /**
   * @param {string} message  human-readable message
   * @param {"timeout"|"network"|"http"|"parse"|"schema"|"image"|"aborted"} kind
   */
  constructor(message, kind, details = {}) {
    super(message);
    this.name = "BananaApiError";
    this.kind = kind;
    this.details = details;
  }
}

const BananaApiClient = {
  BASE_URL: "https://marcconrad.com/uob/banana/api.php",
  DEFAULT_PARAMS: { out: "json" },

  stats: { requests: 0, successes: 0, failures: 0, lastLatencyMs: null },
  _controller: null,
  _requestSeq: 0,

  /**
   * Resilience testing (Banana API Lab only): "network" | "timeout" | "http500" | null.
   * When set, the request is deliberately failed BEFORE reaching the network so the
   * error handling can be demonstrated. It never produces a fake puzzle, and the
   * Lab switches it off again when you leave the Lab.
   */
  simulate: null,

  /** Builds the request URL, e.g. https://marcconrad.com/uob/banana/api.php?out=json */
  buildUrl(params = this.DEFAULT_PARAMS) {
    const url = new URL(this.BASE_URL);
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
    return url.toString();
  },

  /**
   * Requests ONE fresh puzzle from the University Banana API.
   * Any request still in flight is cancelled first, so rapid clicks never
   * produce overlapping requests.
   * @returns {Promise<{requestId:number, url:string, questionUrl:string, solution:number,
   *                    latencyMs:number, status:string, receivedAt:string, rawJson:object}>}
   */
  async fetchPuzzle({ timeoutMs = 9000, base64 = false, context = "game" } = {}) {
    this.cancel();
    const controller = new AbortController();
    this._controller = controller;
    const requestId = ++this._requestSeq;
    const url = this.buildUrl(base64 ? { ...this.DEFAULT_PARAMS, base64: "yes" } : this.DEFAULT_PARAMS);
    const t0 = performance.now();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);

    this.stats.requests += 1;
    Bus.emit("api:requested", { requestId, url, context, base64, simulated: this.simulate });

    try {
      if (this.simulate) {
        await new Promise((r) => setTimeout(r, this.simulate === "timeout" ? 1200 : 450));
        const sim = {
          network: ["SIMULATED network failure (Lab resilience test).", "network"],
          timeout: ["SIMULATED timeout (Lab resilience test).", "timeout"],
          http500: ["SIMULATED HTTP 500 server error (Lab resilience test).", "http"]
        }[this.simulate];
        throw new BananaApiError(sim[0], sim[1], { simulated: true });
      }
      let res;
      try {
        res = await fetch(url, { method: "GET", cache: "no-store", signal: controller.signal, headers: { Accept: "application/json" } });
      } catch (err) {
        if (timedOut) throw new BananaApiError(`The API did not answer within ${timeoutMs / 1000}s.`, "timeout");
        if (err.name === "AbortError") throw new BananaApiError("Request cancelled.", "aborted");
        throw new BananaApiError("Network error – check your internet connection (or the browser blocked the request).", "network", { cause: err.message });
      }

      if (!res.ok) throw new BananaApiError(`The API responded with HTTP ${res.status}.`, "http", { status: res.status });

      const text = await res.text();
      const networkMs = Math.round(performance.now() - t0);     // HTTP round trip incl. download
      const tParse = performance.now();
      let data;
      try { data = JSON.parse(text); } catch {
        throw new BananaApiError("The API response was not valid JSON.", "parse", { body: text.slice(0, 200) });
      }

      const puzzle = this.parsePuzzle(data);
      const parseMs = +(performance.now() - tParse).toFixed(2);  // JSON parse + contract validation
      const latencyMs = Math.round(performance.now() - t0);
      this.stats.successes += 1;
      this.stats.lastLatencyMs = latencyMs;

      const result = {
        requestId,
        url,
        questionUrl: puzzle.questionUrl,
        imageEncoding: puzzle.encoding,     // "url" (link) or "base64" (data)
        solution: puzzle.solution,
        latencyMs,
        networkMs,
        parseMs,
        bytes: text.length,
        contentType: res.headers.get("content-type") || "unknown",
        status: `HTTP ${res.status} ${res.statusText || "OK"}`.trim(),
        receivedAt: new Date().toISOString(),
        rawJson: data
      };
      Bus.emit("api:resolved", { requestId, latencyMs, networkMs, parseMs, bytes: text.length, status: result.status, imageEncoding: puzzle.encoding, context });
      return result;
    } catch (err) {
      const apiErr = err instanceof BananaApiError ? err : new BananaApiError(err.message, "network");
      if (apiErr.kind !== "aborted") {
        this.stats.failures += 1;
        Bus.emit("api:failed", { requestId, kind: apiErr.kind, message: apiErr.message, context, simulated: !!apiErr.details?.simulated });
      }
      throw apiErr;
    } finally {
      clearTimeout(timer);
      if (this._controller === controller) this._controller = null;
    }
  },

  /**
   * Validates the JSON contract { question: string, solution: integer }.
   * "question" may be an image URL, a data: URL, or raw base64 image data.
   */
  parsePuzzle(data) {
    if (!data || typeof data !== "object") throw new BananaApiError("Unexpected API response format.", "schema");
    const solution = Number(data.solution);
    if (typeof data.question !== "string" || data.question.trim().length === 0) {
      throw new BananaApiError("API response is missing the 'question' image.", "schema");
    }
    const q = data.question.trim();
    let questionUrl, encoding;
    if (/^https?:\/\//i.test(q)) {
      questionUrl = q; encoding = "url";
    } else if (/^data:image\//i.test(q)) {
      questionUrl = q; encoding = "base64";
    } else if (q.length > 100 && /^[A-Za-z0-9+/=\s]+$/.test(q)) {
      const b64 = q.replace(/\s/g, "");
      const mime = b64.startsWith("iVBOR") ? "image/png" : b64.startsWith("/9j/") ? "image/jpeg" : b64.startsWith("R0lG") ? "image/gif" : "image/png";
      questionUrl = `data:${mime};base64,${b64}`; encoding = "base64";
    } else {
      throw new BananaApiError("API 'question' is neither an image link nor image data.", "schema");
    }
    if (data.solution === undefined || data.solution === null || data.solution === "" || !Number.isInteger(solution) || solution < 0) {
      throw new BananaApiError("API response has an invalid 'solution' value.", "schema");
    }
    return { questionUrl, solution, encoding };
  },

  /** Loads the puzzle image returned by the API before it is shown. */
  loadImage(src, timeoutMs = 9000) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const timer = setTimeout(() => { img.src = ""; reject(new BananaApiError("The puzzle image took too long to load.", "image")); }, timeoutMs);
      img.onload = () => { clearTimeout(timer); resolve(img); };
      img.onerror = () => { clearTimeout(timer); reject(new BananaApiError("The puzzle image returned by the API could not be loaded.", "image")); };
      img.src = src;
    });
  },

  /**
   * Validates the player's answer against the solution returned by the API.
   * Pure function – easy to unit test.
   */
  checkAnswer(puzzle, answer) {
    if (!puzzle || answer === null || answer === undefined || String(answer).trim() === "") return false;
    const value = Number(String(answer).trim());
    return Number.isInteger(value) && value === puzzle.solution;
  },

  cancel() {
    if (this._controller) {
      this._controller.abort();
      this._controller = null;
    }
  }
};
