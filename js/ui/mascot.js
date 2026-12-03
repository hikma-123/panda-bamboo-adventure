/* =====================================================================
 * ui/mascot.js – Full-body panda mascot (SVG) with moods
 * ---------------------------------------------------------------------
 * Replaces the old puzzle icon. The mascot sits beside the Banana API
 * puzzle, on the title screen and on the completion screen.
 * Moods: idle, thinking, happy, sad, wow, dance – switched by a CSS class,
 * each with its own eyes, mouth and body animation (see style.css).
 * Its pupils follow the mouse pointer. Purely visual: it never talks to
 * the Banana API itself.
 * ===================================================================== */

function pandaMascotSVG(id) {
  const g = (n) => `${id}-${n}`;
  const u = (n) => `url(#${g(n)})`;
  return `
<svg class="panda-svg mood-idle" viewBox="0 0 260 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Panda mascot">
  <defs>
    <radialGradient id="${g("fw")}" cx="38%" cy="30%" r="72%"><stop offset="0%" stop-color="#ffffff"/><stop offset="60%" stop-color="#f1f5f3"/><stop offset="100%" stop-color="#bfc9c4"/></radialGradient>
    <radialGradient id="${g("fd")}" cx="32%" cy="26%" r="80%"><stop offset="0%" stop-color="#4c4c58"/><stop offset="55%" stop-color="#1b1b22"/><stop offset="100%" stop-color="#050507"/></radialGradient>
    <radialGradient id="${g("pad")}" cx="40%" cy="35%" r="65%"><stop offset="0%" stop-color="#fbcfe8"/><stop offset="100%" stop-color="#ec7fb3"/></radialGradient>
    <radialGradient id="${g("cheek")}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fb7185" stop-opacity="0.7"/><stop offset="100%" stop-color="#fb7185" stop-opacity="0"/></radialGradient>
    <radialGradient id="${g("eye")}" cx="40%" cy="35%" r="65%"><stop offset="0%" stop-color="#3b4256"/><stop offset="70%" stop-color="#0b0d14"/><stop offset="100%" stop-color="#000"/></radialGradient>
    <linearGradient id="${g("bam")}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#2f7a2b"/><stop offset="45%" stop-color="#a3e66b"/><stop offset="100%" stop-color="#256b22"/></linearGradient>
    <linearGradient id="${g("scarf")}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#5eead4"/><stop offset="100%" stop-color="#0d9488"/></linearGradient>
  </defs>

  <ellipse class="p-shadow" cx="130" cy="276" rx="74" ry="12" fill="rgba(0,0,0,0.35)"/>

  <g class="p-body">
    <circle cx="80" cy="214" r="12" fill="${u("fd")}"/>

    <g class="p-foot-l">
      <rect x="86" y="208" width="34" height="40" rx="17" fill="${u("fd")}"/>
      <ellipse cx="103" cy="248" rx="21" ry="13" fill="${u("fd")}"/>
      <ellipse cx="103" cy="250" rx="10" ry="5.5" fill="${u("pad")}"/>
      <circle cx="94" cy="242" r="3" fill="${u("pad")}"/><circle cx="103" cy="240" r="3" fill="${u("pad")}"/><circle cx="112" cy="242" r="3" fill="${u("pad")}"/>
    </g>
    <g class="p-foot-r">
      <rect x="140" y="208" width="34" height="40" rx="17" fill="${u("fd")}"/>
      <ellipse cx="157" cy="248" rx="21" ry="13" fill="${u("fd")}"/>
      <ellipse cx="157" cy="250" rx="10" ry="5.5" fill="${u("pad")}"/>
      <circle cx="148" cy="242" r="3" fill="${u("pad")}"/><circle cx="157" cy="240" r="3" fill="${u("pad")}"/><circle cx="166" cy="242" r="3" fill="${u("pad")}"/>
    </g>

    <ellipse cx="130" cy="180" rx="56" ry="57" fill="${u("fw")}"/>
    <ellipse cx="117" cy="176" rx="23" ry="27" fill="#ffffff" opacity="0.55"/>
    <path d="M78 150 Q130 178 182 150 Q177 124 130 123 Q83 124 78 150 Z" fill="${u("fd")}"/>
    <path d="M90 134 Q130 156 170 134 Q167 146 130 160 Q93 146 90 134 Z" fill="${u("scarf")}"/>
    <path class="p-scarf-tail" d="M150 146 L170 176 L152 179 L141 152 Z" fill="${u("scarf")}"/>

    <g class="p-arm-l">
      <rect x="54" y="140" width="42" height="26" rx="13" transform="rotate(-38 76 152)" fill="${u("fd")}"/>
      <circle cx="58" cy="134" r="14" fill="${u("fd")}"/>
      <ellipse cx="58" cy="134" rx="6" ry="5" fill="${u("pad")}" opacity="0.85"/>
    </g>

    <g class="p-head">
      <circle class="p-ear-l" cx="86" cy="56" r="23" fill="${u("fd")}"/>
      <circle class="p-ear-r" cx="174" cy="56" r="23" fill="${u("fd")}"/>
      <circle cx="84" cy="52" r="9" fill="#5b5b66" opacity="0.4"/>
      <circle cx="172" cy="52" r="9" fill="#5b5b66" opacity="0.4"/>

      <ellipse cx="130" cy="94" rx="60" ry="52" fill="${u("fw")}"/>
      <ellipse cx="114" cy="70" rx="30" ry="17" fill="#ffffff" opacity="0.6"/>

      <ellipse cx="105" cy="90" rx="18" ry="21" transform="rotate(-16 105 90)" fill="${u("fd")}"/>
      <ellipse cx="155" cy="90" rx="18" ry="21" transform="rotate(16 155 90)" fill="${u("fd")}"/>

      <g class="eyes-normal">
        <g class="p-blink">
          <g class="p-pupils">
            <circle cx="107" cy="89" r="9" fill="${u("eye")}"/>
            <circle cx="153" cy="89" r="9" fill="${u("eye")}"/>
            <circle cx="104" cy="85.5" r="3.4" fill="#ffffff"/>
            <circle cx="150" cy="85.5" r="3.4" fill="#ffffff"/>
            <circle cx="110" cy="92.5" r="1.6" fill="#99f6e4"/>
            <circle cx="156" cy="92.5" r="1.6" fill="#99f6e4"/>
          </g>
        </g>
      </g>
      <g class="eyes-happy" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round">
        <path d="M98 92 Q107 80 116 92"/>
        <path d="M144 92 Q153 80 162 92"/>
      </g>
      <g class="eyes-sad">
        <circle cx="107" cy="92" r="7.5" fill="${u("eye")}"/>
        <circle cx="153" cy="92" r="7.5" fill="${u("eye")}"/>
        <circle cx="105" cy="90" r="2.4" fill="#ffffff"/>
        <circle cx="151" cy="90" r="2.4" fill="#ffffff"/>
        <path d="M96 83 L117 87" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
        <path d="M164 83 L143 87" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
      </g>
      <g class="eyes-wow">
        <circle cx="107" cy="89" r="10.5" fill="#ffffff"/>
        <circle cx="153" cy="89" r="10.5" fill="#ffffff"/>
        <circle cx="107" cy="90" r="4" fill="#0b0d14"/>
        <circle cx="153" cy="90" r="4" fill="#0b0d14"/>
      </g>
      <path class="tear" d="M100 104 q-5 9 0 12 q5 -3 0 -12z" fill="#7dd3fc"/>

      <ellipse cx="84" cy="110" rx="13" ry="8" fill="${u("cheek")}"/>
      <ellipse cx="176" cy="110" rx="13" ry="8" fill="${u("cheek")}"/>

      <ellipse cx="130" cy="103" rx="9" ry="5.6" fill="${u("fd")}"/>
      <ellipse cx="127.5" cy="101.3" rx="3.2" ry="1.4" fill="#ffffff" opacity="0.6"/>

      <g class="mouth-smile">
        <path d="M119 112 Q124.5 119 130 113 Q135.5 119 141 112" fill="none" stroke="#18181b" stroke-width="3" stroke-linecap="round"/>
      </g>
      <g class="mouth-open">
        <path d="M117 111 Q130 132 143 111 Z" fill="#9f1239"/>
        <path d="M122 120 Q130 128 138 120 Q130 117 122 120 Z" fill="#fb7185"/>
      </g>
      <path class="mouth-sad" d="M120 121 Q130 112 140 121" fill="none" stroke="#18181b" stroke-width="3" stroke-linecap="round"/>
      <ellipse class="mouth-o" cx="130" cy="118" rx="6" ry="7.5" fill="#3a1d24"/>
    </g>

    <g class="p-arm-r">
      <g transform="translate(186 70) rotate(-18)">
        <rect x="0" y="0" width="13" height="92" rx="6" fill="${u("bam")}" stroke="#14532d" stroke-width="1.5"/>
        <line x1="0" y1="26" x2="13" y2="26" stroke="#d9f99d" stroke-width="2.5"/>
        <line x1="0" y1="58" x2="13" y2="58" stroke="#d9f99d" stroke-width="2.5"/>
        <path d="M13 14 Q31 1 34 16 Q22 24 13 14 Z" fill="#4ade80"/>
        <path d="M0 38 Q-18 27 -16 41 Q-4 46 0 38 Z" fill="#34d399"/>
      </g>
      <rect x="164" y="138" width="44" height="26" rx="13" transform="rotate(26 178 150)" fill="${u("fd")}"/>
      <circle cx="198" cy="150" r="14" fill="${u("fd")}"/>
    </g>
  </g>

  <g class="think-dots" fill="#ecfdf5">
    <circle cx="200" cy="40" r="6"/><circle cx="218" cy="26" r="7.5"/><circle cx="238" cy="12" r="9"/>
  </g>
  <g class="sparkles" fill="#fde68a">
    <path d="M40 60 l4 9 9 4 -9 4 -4 9 -4 -9 -9 -4 9 -4z"/>
    <path d="M222 100 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z"/>
    <path d="M210 30 l2.5 5.5 5.5 2.5 -5.5 2.5 -2.5 5.5 -2.5 -5.5 -5.5 -2.5 5.5 -2.5z"/>
  </g>
</svg>`;
}

class Mascot {
  static count = 0;
  static instances = new Set();
  static pointerBound = false;

  constructor(container, bubbleEl = null) {
    this.id = `pm${++Mascot.count}`;
    container.innerHTML = pandaMascotSVG(this.id);
    this.svg = container.querySelector("svg");
    this.pupils = this.svg.querySelector(".p-pupils");
    this.bubble = bubbleEl;
    this.mood = "idle";
    this.timer = null;
    Mascot.instances.add(this);
    Mascot.bindPointer();
  }

  /** @param {"idle"|"thinking"|"happy"|"sad"|"wow"|"dance"} mood */
  setMood(mood, say = null, revertMs = 0) {
    clearTimeout(this.timer);
    this.svg.classList.remove(`mood-${this.mood}`);
    this.mood = mood;
    // restart CSS animations so the new mood plays from the start
    void this.svg.getBoundingClientRect();
    this.svg.classList.add(`mood-${mood}`);
    if (say) this.say(say);
    if (revertMs) this.timer = setTimeout(() => this.setMood("idle"), revertMs);
  }

  say(text) {
    if (!this.bubble) return;
    this.bubble.textContent = text;
    this.bubble.classList.remove("pop");
    void this.bubble.offsetWidth;
    this.bubble.classList.add("pop");
  }

  /** Small bounce reaction, e.g. when the player types an answer. */
  nudge() {
    if (this.mood !== "idle" && this.mood !== "thinking") return;
    this.setMood("wow", null, 380);
  }

  static bindPointer() {
    if (Mascot.pointerBound) return;
    Mascot.pointerBound = true;
    window.addEventListener("pointermove", (e) => {
      for (const m of Mascot.instances) {
        if (!m.pupils || !m.svg.isConnected) continue;
        const r = m.svg.getBoundingClientRect();
        if (!r.width) continue;
        const cx = r.left + r.width / 2, cy = r.top + r.height * 0.3;
        const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / (window.innerWidth / 2)));
        const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / (window.innerHeight / 2)));
        m.pupils.style.transform = `translate(${dx * 3.2}px, ${dy * 2.6}px)`;
      }
    }, { passive: true });
  }
}
