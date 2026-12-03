/* =====================================================================
 * ui/icons.js – Inline SVG icon set
 * ---------------------------------------------------------------------
 * Replaces the emoji icons of the original interface with a consistent,
 * crisp SVG icon set. Any element with data-icon="name" gets the icon.
 * ===================================================================== */
const Icons = {
  paths: {
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" stroke="none"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    musicOff: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/><path d="M3 3l18 18"/>',
    sound: '<path d="M11 5L6 9H3v6h3l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    soundOff: '<path d="M11 5L6 9H3v6h3l5 4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    up: '<path d="M5 15l7-7 7 7"/>',
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5" fill="currentColor" fill-opacity="0.25"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/><circle cx="12" cy="15.5" r="1.6" fill="currentColor" stroke="none"/>',
    unlock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5" fill="currentColor" fill-opacity="0.25"/><path d="M8 10.5V7a4 4 0 0 1 7.7-1.6"/>',
    bamboo: '<rect x="9.5" y="2" width="5" height="20" rx="2" fill="currentColor" stroke="none"/><path d="M9 8.5h6M9 15.5h6" stroke="rgba(0,0,0,0.45)" stroke-width="1.6"/><path d="M14.5 6.5c3-2.2 5.6-1.6 6.6 0-2 1.6-4.6 1.6-6.6 0z" fill="currentColor" stroke="none"/><path d="M9.5 12.5c-3-2.2-5.6-1.6-6.6 0 2 1.6 4.6 1.6 6.6 0z" fill="currentColor" stroke="none"/>',
    heart: '<path d="M12 21s-7.5-4.6-9.5-9.3C1.2 8.4 3.3 5 6.8 5c2 0 3.6 1.1 5.2 3 1.6-1.9 3.2-3 5.2-3 3.5 0 5.6 3.4 4.3 6.7C19.5 16.4 12 21 12 21z" fill="currentColor" stroke="none"/>',
    star: '<path d="M12 2.8l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.6l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z" fill="currentColor" stroke="none"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z" fill="currentColor" fill-opacity="0.3"/><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5a3 3 0 0 1-3.5 4M12 13v4M8.5 20h7M10 17h4"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    terminal: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 9l3 3-3 3M12.5 15H17"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="currentColor" fill-opacity="0.3"/>',
    check: '<path d="M4.5 12.5l5 5L20 7"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5"/><circle cx="12" cy="18" r="0.8" fill="currentColor"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M2 12s3.6-7 10-7c2 0 3.8.7 5.3 1.7M22 12s-3.6 7-10 7c-2 0-3.8-.7-5.3-1.7"/><path d="M3 3l18 18"/>',
    pandaApi: '<circle cx="6" cy="6.5" r="3.4" fill="#18181b" stroke="none"/><circle cx="18" cy="6.5" r="3.4" fill="#18181b" stroke="none"/><circle cx="12" cy="13" r="9" fill="#ffffff" stroke="none"/><ellipse cx="8.5" cy="12.3" rx="2.4" ry="3.1" transform="rotate(-20 8.5 12.3)" fill="#18181b" stroke="none"/><ellipse cx="15.5" cy="12.3" rx="2.4" ry="3.1" transform="rotate(20 15.5 12.3)" fill="#18181b" stroke="none"/><circle cx="9" cy="12" r="1" fill="#ffffff" stroke="none"/><circle cx="15" cy="12" r="1" fill="#ffffff" stroke="none"/><ellipse cx="12" cy="16.2" rx="1.6" ry="1.1" fill="#18181b" stroke="none"/>',
    logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>'
  },

  svg(name) {
    return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${this.paths[name] || ""}</svg>`;
  },

  hydrate(root = document) {
    root.querySelectorAll("[data-icon]").forEach((el) => {
      if (el.querySelector(":scope > svg.ico")) return;
      el.insertAdjacentHTML("afterbegin", this.svg(el.dataset.icon));
    });
  },

  /** Swap the icon of a button (works for <button data-icon> and <button><i data-icon></i>…). */
  set(el, name) {
    if (!el) return;
    const holder = el.querySelector(":scope > i[data-icon]") || el;
    holder.querySelector(":scope > svg.ico")?.remove();
    holder.insertAdjacentHTML("afterbegin", this.svg(name));
  }
};
