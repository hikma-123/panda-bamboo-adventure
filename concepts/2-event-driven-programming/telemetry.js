/* #####################################################################
 *  CONCEPT 2 of 4 - EVENT-DRIVEN PROGRAMMING (Observer pattern)
 *  ---------------------------------------------------------------
 *  IN SIMPLE WORDS:
 *  This file is a quiet "observer". It only LISTENS to events
 *  (api:answered, api:failed, level:completed, game:over) and writes down
 *  statistics. The game does not even know this file exists - if you
 *  deleted it, the game would still work. That shows how events keep
 *  modules independent of each other.
 *  Read more: the README.md in this folder.
 * ##################################################################### */

/* =====================================================================
 * telemetry.js – API & gameplay telemetry (Observer pattern)
 * ---------------------------------------------------------------------
 * Kept from the original game. It only *listens* to EventBus events and
 * never calls game code directly – a clear example of loose coupling.
 * ===================================================================== */
class TelemetryService {
  constructor() {
    this.data = LocalStore.get("pba_telemetry", null) || { apiCalls: [], sessions: [], apiErrors: 0 };
    this.data.apiErrors = this.data.apiErrors || 0;

    Bus.on("api:answered", (e) => {
      this.data.apiCalls.push({ ts: Date.now(), ...e });
      if (this.data.apiCalls.length > 60) this.data.apiCalls.shift();
      this.persist();
    });
    Bus.on("api:failed", () => { this.data.apiErrors += 1; this.persist(); });
    Bus.on("level:completed", (e) => this.logSession({ result: "completed", ...e }));
    Bus.on("game:over", (e) => this.logSession({ result: "game over", ...e }));
  }

  logSession(entry) {
    this.data.sessions.push({ ts: Date.now(), ...entry });
    if (this.data.sessions.length > 60) this.data.sessions.shift();
    this.persist();
  }

  persist() {
    LocalStore.set("pba_telemetry", this.data);
    this.render();
  }

  summary() {
    const calls = this.data.apiCalls;
    const n = calls.length;
    return {
      avgLatency: n ? Math.round(calls.reduce((s, c) => s + (c.latencyMs || 0), 0) / n) : null,
      accuracy: n ? Math.round((calls.filter((c) => c.correct).length / n) * 100) : null,
      avgSolve: n ? (calls.reduce((s, c) => s + (c.solveTimeMs || 0), 0) / n / 1000).toFixed(2) : null,
      requests: BananaApiClient.stats.requests,   // this browser session
      errors: BananaApiClient.stats.failures      // this browser session
    };
  }

  render() {
    const s = this.summary();
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set("kpiLatency", s.avgLatency !== null ? `${s.avgLatency} ms` : "-- ms");
    set("kpiAccuracy", s.accuracy !== null ? `${s.accuracy} %` : "-- %");
    set("kpiSolveTime", s.avgSolve !== null ? `${s.avgSolve} s` : "-- s");
    set("kpiRequests", `${s.requests} / ${s.errors}`);
  }
}

const Telemetry = new TelemetryService();
