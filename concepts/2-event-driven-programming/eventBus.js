/* #####################################################################
 *  CONCEPT 2 of 4 - EVENT-DRIVEN PROGRAMMING
 *  ---------------------------------------------------------------
 *  IN SIMPLE WORDS:
 *  Think of the EventBus as a school notice board.
 *  - One part of the game pins up a notice:      Bus.emit("game:bombHit")
 *  - Any part that cares reads that notice:      Bus.on("game:bombHit", ...)
 *  The game engine never has to know WHO is listening. The puzzle window,
 *  the sound effects and the save system each react on their own. That is
 *  "loose coupling": you can add or remove a listener without breaking
 *  anything else. The program waits for things to happen (events) instead
 *  of running straight from top to bottom.
 *  Read more: the README.md in this folder.
 * ##################################################################### */

/* =====================================================================
 * eventBus.js – Publish/Subscribe EventBus
 * ---------------------------------------------------------------------
 * THEME: Event-driven programming.
 * Every module talks to the others through named events instead of
 * calling each other directly. Example flow when the panda touches a bomb:
 *
 *   GameEngine  --emit("game:bombHit")-->  ChallengeController (opens modal)
 *   ChallengeController --emit("challenge:resolved")--> GameEngine (resumes)
 *                                                    --> Audio (plays SFX)
 *                                                    --> ProgressStore (saves)
 *
 * Kept from the original game (same on/emit API) and extended with
 * once() and off() helpers.
 * ===================================================================== */
class EventBus {
  constructor() {
    this.listeners = new Map();   // event name -> Set of handlers
    this.history = [];            // recent events, shown in System & Diagnostics
    this.maxHistory = 60;
  }

  /** Subscribe to an event. Returns an unsubscribe function. */
  on(event, handler) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(handler);
    return () => this.off(event, handler);
  }

  /** Subscribe for a single delivery only. */
  once(event, handler) {
    const off = this.on(event, (payload) => {
      off();
      handler(payload);
    });
    return off;
  }

  off(event, handler) {
    this.listeners.get(event)?.delete(handler);
  }

  /** Publish an event. A failing handler never breaks the other handlers. */
  emit(event, payload = {}) {
    const entry = { ts: new Date().toLocaleTimeString(), event, payload };
    if (!event.startsWith("hud:")) {           // HUD ticks are too frequent to log
      this.history.unshift(entry);
      if (this.history.length > this.maxHistory) this.history.pop();
    }
    this.listeners.get(event)?.forEach((fn) => {
      try { fn(payload); } catch (err) { console.error(`[EventBus:${event}]`, err); }
    });
    this.listeners.get("*")?.forEach((fn) => {
      try { fn(entry); } catch (err) { console.error("[EventBus:*]", err); }
    });
  }
}

const Bus = new EventBus();
