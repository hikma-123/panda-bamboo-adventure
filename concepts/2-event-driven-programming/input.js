/* #####################################################################
 *  CONCEPT 2 of 4 - EVENT-DRIVEN PROGRAMMING (browser events)
 *  ---------------------------------------------------------------
 *  IN SIMPLE WORDS:
 *  Every key press, key release or screen tap is an EVENT that the
 *  browser announces. We LISTEN for it with addEventListener("keydown", ...)
 *  and react: move the panda, jump, or pause. Nothing happens until the
 *  player does something - that is event-driven programming in its
 *  simplest form. One-shot actions (pause, music on/off) are passed on to
 *  the rest of the game through the EventBus.
 *  Read more: the README.md in this folder.
 * ##################################################################### */

/* =====================================================================
 * input.js – Keyboard & touch input
 * ---------------------------------------------------------------------
 * Low-level DOM events (keydown, keyup, pointerdown…) are translated into
 * game actions. Continuous actions (move, hold jump) are kept as state;
 * one-shot actions (pause, toggle music) are published on the EventBus.
 * ===================================================================== */
const Input = {
  state: { left: false, right: false, jumpHeld: false },
  jumpQueued: false,

  isTyping(e) {
    const tag = e.target?.tagName;
    return tag === "INPUT" || tag === "TEXTAREA";
  },

  init() {
    const LEFT = ["ArrowLeft", "a", "A"], RIGHT = ["ArrowRight", "d", "D"], JUMP = [" ", "ArrowUp", "w", "W"];

    window.addEventListener("keydown", (e) => {
      if (this.isTyping(e)) return;
      if (LEFT.includes(e.key)) this.state.left = true;
      if (RIGHT.includes(e.key)) this.state.right = true;
      if (JUMP.includes(e.key)) {
        if (!this.state.jumpHeld) this.jumpQueued = true;
        this.state.jumpHeld = true;
      }
      if ([" ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key) && Bus.gameActive) e.preventDefault();
      if (e.repeat) return;
      if (e.key === "p" || e.key === "P" || e.key === "Escape") Bus.emit("input:pause", { key: e.key });
      if (e.key === "m" || e.key === "M") Bus.emit("input:toggleMusic");
      if (e.key === "n" || e.key === "N") Bus.emit("input:toggleSfx");
    });

    window.addEventListener("keyup", (e) => {
      if (LEFT.includes(e.key)) this.state.left = false;
      if (RIGHT.includes(e.key)) this.state.right = false;
      if (JUMP.includes(e.key)) this.state.jumpHeld = false;
    });

    // Losing focus must not leave the panda running forever.
    window.addEventListener("blur", () => this.reset());

    const bindHold = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      const down = (e) => {
        e.preventDefault();
        el.classList.add("pressed");
        if (key === "jump") { this.jumpQueued = true; this.state.jumpHeld = true; }
        else this.state[key] = true;
      };
      const up = () => {
        el.classList.remove("pressed");
        if (key === "jump") this.state.jumpHeld = false; else this.state[key] = false;
      };
      el.addEventListener("pointerdown", down);
      ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => el.addEventListener(ev, up));
    };
    bindHold("touchLeft", "left");
    bindHold("touchRight", "right");
    bindHold("touchJump", "jump");
  },

  consumeJump() {
    const j = this.jumpQueued;
    this.jumpQueued = false;
    return j;
  },

  reset() {
    this.state.left = this.state.right = this.state.jumpHeld = false;
    this.jumpQueued = false;
  }
};
