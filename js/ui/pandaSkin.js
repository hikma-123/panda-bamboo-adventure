/* =====================================================================
 * ui/pandaSkin.js – "Panda skin" for the Banana API puzzle image
 * ---------------------------------------------------------------------
 * Visual layer only. The University Banana API returns a puzzle image in
 * which bananas mark the hidden digits. This module finds the banana
 * shapes (yellow pixel regions) and paints a panda face over each one,
 * so the puzzle matches the game's panda theme.
 *
 *  - The puzzle itself is unchanged: digits, operators and grid stay the
 *    same, and the answer is still checked against the API's "solution".
 *  - The image must be same-origin pixel data to be processed. That's why
 *    the game requests the image with base64=yes (see bananaApi.js). For a
 *    cross-origin image link the browser forbids pixel access, and the
 *    original image is simply shown instead.
 *  - The player can always switch back to the original API image.
 * ===================================================================== */
const PandaSkin = {
  enabled: LocalStore.get("pba_settings", {})?.pandaSkin !== false,

  /** Pastel background colours per challenge theme (diagonal gradient). */
  TINTS: {
    ember:   ["#ffc4ad", "#ffe98f"],
    mystic:  ["#cbb8ff", "#adf0dd"],
    blossom: ["#ffbde0", "#ffeb8a"],
    golden:  ["#ffe97a", "#ffc894"],
    rainbow: ["#ffc2e3", "#bcd6ff"]
  },

  hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  },

  /**
   * Colours the white background with a pastel gradient using a "multiply"
   * blend: white becomes the tint, while the blue digits, red operators and
   * their smooth edges keep their colour, so the puzzle stays readable.
   */
  tintBackground(imgData, w, h, tint) {
    const a = this.hexToRgb(tint[0]), b = this.hexToRgb(tint[1]);
    const d = imgData.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const t = (x / w + y / h) / 2;                       // diagonal gradient
        const p = (y * w + x) * 4;
        d[p]     = (d[p]     * (a[0] + (b[0] - a[0]) * t)) / 255;
        d[p + 1] = (d[p + 1] * (a[1] + (b[1] - a[1]) * t)) / 255;
        d[p + 2] = (d[p + 2] * (a[2] + (b[2] - a[2]) * t)) / 255;
      }
    }
  },

  setEnabled(on) {
    this.enabled = on;
    const s = LocalStore.get("pba_settings", {}) || {};
    s.pandaSkin = on;
    LocalStore.set("pba_settings", s);
  },

  /** Yellow banana body (not the blue digits, red operators, green grid or white cells). */
  isBananaPixel(r, g, b, a) {
    return a > 120 && r > 185 && g > 145 && b < 140 && r - b > 85 && g - b > 55;
  },

  /** Connected regions of banana-coloured pixels → bounding boxes. */
  findBananas(data, w, h) {
    const mask = new Uint8Array(w * h);
    for (let i = 0, p = 0; i < mask.length; i++, p += 4) {
      if (this.isBananaPixel(data[p], data[p + 1], data[p + 2], data[p + 3])) mask[i] = 1;
    }
    const boxes = [];
    const stack = [];
    for (let start = 0; start < mask.length; start++) {
      if (mask[start] !== 1) continue;
      let x0 = w, y0 = h, x1 = 0, y1 = 0, count = 0;
      mask[start] = 2;
      stack.push(start);
      while (stack.length) {
        const i = stack.pop();
        const x = i % w, y = (i - x) / w;
        count++;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
        // 8-neighbourhood so thin banana tips stay connected
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= w) continue;
            const j = ny * w + nx;
            if (mask[j] === 1) { mask[j] = 2; stack.push(j); }
          }
        }
      }
      boxes.push({ x0, y0, x1, y1, count });
    }
    // Ignore specks and anything too large to be a single icon
    const minArea = Math.max(18, (w * h) / 6000);
    const valid = boxes.filter((b) => {
      const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1;
      return b.count >= minArea && bw >= 5 && bh >= 5 && bw <= w * 0.35 && bh <= h * 0.5;
    });
    return this.mergeClose(valid);
  },

  /** Joins pieces of the same banana (e.g. split by a dark outline). */
  mergeClose(boxes) {
    let merged = true;
    while (merged) {
      merged = false;
      outer: for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i], b = boxes[j];
          const gap = 4;
          if (a.x0 - gap <= b.x1 && b.x0 - gap <= a.x1 && a.y0 - gap <= b.y1 && b.y0 - gap <= a.y1) {
            boxes[i] = { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), count: a.count + b.count };
            boxes.splice(j, 1);
            merged = true;
            break outer;
          }
        }
      }
    }
    return boxes;
  },

  /** Most common colour just outside a box = the cell background. */
  backgroundAround(data, w, h, x0, y0, x1, y1) {
    const counts = new Map();
    const sample = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const p = (y * w + x) * 4;
      const key = `${data[p] >> 3},${data[p + 1] >> 3},${data[p + 2] >> 3}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    };
    for (let x = x0; x <= x1; x++) { sample(x, y0); sample(x, y1); }
    for (let y = y0; y <= y1; y++) { sample(x0, y); sample(x1, y); }
    let best = "31,31,31", n = -1;
    counts.forEach((v, k) => { if (v > n) { n = v; best = k; } });
    const [r, g, b] = best.split(",").map((v) => (Number(v) << 3) + 4);
    return `rgb(${r},${g},${b})`;
  },

  drawPandaFace(c, cx, cy, size) {
    const s = size / 60;
    c.save();
    c.translate(cx, cy);
    c.scale(s, s);
    c.fillStyle = "#18181b";
    c.beginPath(); c.arc(-19, -18, 11, 0, Math.PI * 2); c.arc(19, -18, 11, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#ffffff";
    c.strokeStyle = "#18181b"; c.lineWidth = 2.2;
    c.beginPath(); c.ellipse(0, 2, 27, 24, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = "#18181b";
    c.beginPath(); c.ellipse(-10, 0, 7, 9, -0.35, 0, Math.PI * 2); c.ellipse(10, 0, 7, 9, 0.35, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#ffffff";
    c.beginPath(); c.arc(-9, -1, 3, 0, Math.PI * 2); c.arc(9, -1, 3, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#18181b";
    c.beginPath(); c.ellipse(0, 10, 4.2, 2.8, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "#18181b"; c.lineWidth = 1.8; c.lineCap = "round";
    c.beginPath(); c.moveTo(-3.5, 15); c.quadraticCurveTo(0, 18, 3.5, 15); c.stroke();
    c.fillStyle = "rgba(251, 113, 133, 0.55)";
    c.beginPath(); c.ellipse(-17, 10, 4.5, 2.6, 0, 0, Math.PI * 2); c.ellipse(17, 10, 4.5, 2.6, 0, 0, Math.PI * 2); c.fill();
    c.restore();
  },

  /**
   * Replaces bananas on a canvas in place (and optionally tints the white
   * background). Returns how many bananas were replaced.
   */
  processCanvas(canvas, tint = null) {
    const c = canvas.getContext("2d", { willReadFrequently: true });
    const { width: w, height: h } = canvas;
    const imgData = c.getImageData(0, 0, w, h);      // throws if the image is cross-origin
    const boxes = this.findBananas(imgData.data, w, h);   // detect on the original colours
    if (tint) {
      this.tintBackground(imgData, w, h, tint);
      c.putImageData(imgData, 0, 0);
    }
    const data = imgData.data;
    for (const b of boxes) {
      const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1;
      const pad = Math.round(Math.max(bw, bh) * 0.2) + 2;   // also covers brown tips / outline
      const x0 = Math.max(0, b.x0 - pad), y0 = Math.max(0, b.y0 - pad);
      const x1 = Math.min(w - 1, b.x1 + pad), y1 = Math.min(h - 1, b.y1 + pad);
      c.fillStyle = this.backgroundAround(data, w, h, x0 - 1, y0 - 1, x1 + 1, y1 + 1);
      c.fillRect(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
      this.drawPandaFace(c, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, Math.max(bw, bh) * 1.15);
    }
    return boxes.length;
  },

  /* ------------------------------------------------------------------
   * FULL RESTYLE: rebuilds the puzzle picture in the game's own look.
   * The equations are NOT retyped – every digit and operator is copied
   * pixel-for-pixel from the API image (only recoloured), so the question
   * reads exactly the same. The grid becomes coloured tiles, the bananas
   * become pandas on gold "mystery" tiles.
   * ------------------------------------------------------------------ */
  THEMES: {
    ember:   { bg: ["#2a0f1c", "#12060c"], tiles: ["#ff7a59", "#ffcc4d", "#ff4d8d"], op: "#ffe066", glow: "#ff9a6b" },
    mystic:  { bg: ["#1d1752", "#090620"], tiles: ["#a78bfa", "#5eead4", "#60a5fa"], op: "#fde047", glow: "#a5f3fc" },
    blossom: { bg: ["#3a1034", "#140513"], tiles: ["#f472b6", "#fde047", "#c084fc"], op: "#fde047", glow: "#fbcfe8" },
    golden:  { bg: ["#3a2606", "#120b02"], tiles: ["#fde047", "#fb923c", "#f472b6"], op: "#fff7c2", glow: "#fde68a" },
    rainbow: { bg: ["#1a1846", "#070616"], tiles: ["#f472b6", "#60a5fa", "#4ade80"], op: "#fde047", glow: "#c4b5fd" }
  },

  rgba(hex, a) {
    const [r, g, b] = this.hexToRgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  },

  /** Light-green grid line pixel of the puzzle sheet. */
  isGridPixel(r, g, b) {
    return g >= 180 && g > r + 5 && g >= b - 6 && r >= 140 && b >= 140 && !(r > 242 && g > 242 && b > 242);
  },

  /** Finds the puzzle grid (vertical & horizontal line positions). */
  findGrid(data, w, h) {
    const col = new Uint32Array(w), row = new Uint32Array(h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        if (this.isGridPixel(data[p], data[p + 1], data[p + 2])) { col[x]++; row[y]++; }
      }
    }
    const cluster = (arr, min) => {
      const out = [];
      let start = -1;
      for (let i = 0; i <= arr.length; i++) {
        const on = i < arr.length && arr[i] >= min;
        if (on && start < 0) start = i;
        if (!on && start >= 0) { out.push((start + i - 1) / 2); start = -1; }
      }
      return out;
    };
    const xs = cluster(col, h * 0.3), ys = cluster(row, w * 0.3);
    if (xs.length < 3 || ys.length < 2) return null;
    return { xs, ys };
  },

  restyle(img, themeName) {
    try {
      const th = this.THEMES[themeName] || this.THEMES.rainbow;
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h) return null;
      const src = document.createElement("canvas");
      src.width = w; src.height = h;
      const sc = src.getContext("2d", { willReadFrequently: true });
      sc.drawImage(img, 0, 0);
      const data = sc.getImageData(0, 0, w, h).data;   // throws for cross-origin images

      const bananas = this.findBananas(data, w, h);
      const grid = this.findGrid(data, w, h);

      // Mask out banana areas (incl. brown tips) – pandas go there
      const skip = new Uint8Array(w * h);
      for (const b of bananas) {
        const pad = Math.round(Math.max(b.x1 - b.x0, b.y1 - b.y0) * 0.22) + 2;
        for (let y = Math.max(0, b.y0 - pad); y <= Math.min(h - 1, b.y1 + pad); y++)
          for (let x = Math.max(0, b.x0 - pad); x <= Math.min(w - 1, b.x1 + pad); x++) skip[y * w + x] = 1;
      }

      // Ink layer: the API's digits/operators/text, recoloured, same shapes
      const inkC = document.createElement("canvas");
      inkC.width = w; inkC.height = h;
      const ic = inkC.getContext("2d");
      const ink = ic.createImageData(w, h);
      const alphaMap = new Uint8Array(w * h);
      const op = this.hexToRgb(th.op);
      const headerBottom = grid ? grid.ys[0] - 2 : -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x, p = i * 4;
          if (skip[i]) continue;
          const r = data[p], g = data[p + 1], b = data[p + 2];
          if (this.isGridPixel(r, g, b)) continue;
          let a = (255 - Math.min(r, g, b)) / 255;
          if (a < 0.14) continue;
          a = Math.min(1, (a - 0.14) / 0.55);
          let col;
          if (y < headerBottom) col = [226, 232, 240];          // title line (e.g. "www.sanfoh.com")
          else if (b > r + 25) col = [255, 255, 255];          // digits (blue in the original)
          else if (r > b + 25) col = op;                       // operators (red in the original)
          else col = [255, 255, 255];
          ink.data[p] = col[0]; ink.data[p + 1] = col[1]; ink.data[p + 2] = col[2];
          ink.data[p + 3] = Math.round(a * 255);
          alphaMap[i] = Math.round(a * 255);
        }
      }
      ic.putImageData(ink, 0, 0);

      // Output at 2× for crisp tiles and pandas
      const S = 2;
      const out = document.createElement("canvas");
      out.width = w * S; out.height = h * S;
      const c = out.getContext("2d");
      const bg = c.createLinearGradient(0, 0, out.width, out.height);
      bg.addColorStop(0, th.bg[0]); bg.addColorStop(1, th.bg[1]);
      c.fillStyle = bg; c.fillRect(0, 0, out.width, out.height);
      const glowSpot = c.createRadialGradient(out.width * 0.5, out.height * 0.45, 10, out.width * 0.5, out.height * 0.45, out.width * 0.6);
      glowSpot.addColorStop(0, this.rgba(th.tiles[1], 0.18)); glowSpot.addColorStop(1, this.rgba(th.tiles[1], 0));
      c.fillStyle = glowSpot; c.fillRect(0, 0, out.width, out.height);

      // Coloured tiles for every grid cell
      if (grid) {
        const { xs, ys } = grid;
        for (let j = 0; j < ys.length - 1; j++) {
          for (let i = 0; i < xs.length - 1; i++) {
            const x0 = xs[i], x1 = xs[i + 1], y0 = ys[j], y1 = ys[j + 1];
            let inkSum = 0;
            for (let y = Math.ceil(y0); y < y1; y++) for (let x = Math.ceil(x0); x < x1; x++) inkSum += alphaMap[y * w + x];
            const mystery = bananas.some((b) => { const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; return cx > x0 && cx < x1 && cy > y0 && cy < y1; });
            const filled = inkSum > 255 * 6;
            const tx = (x0 + 2) * S, ty = (y0 + 2) * S, tw = (x1 - x0 - 4) * S, tH = (y1 - y0 - 4) * S;
            c.beginPath(); c.roundRect(tx, ty, tw, tH, 7 * S);
            if (mystery) {
              const g = c.createLinearGradient(0, ty, 0, ty + tH);
              g.addColorStop(0, "rgba(253,224,71,0.55)"); g.addColorStop(1, "rgba(245,158,11,0.35)");
              c.fillStyle = g; c.shadowColor = "#fde047"; c.shadowBlur = 14 * S; c.fill(); c.shadowBlur = 0;
              c.lineWidth = 2.2 * S; c.strokeStyle = "#fde047"; c.stroke();
            } else if (filled) {
              const tc = th.tiles[(i + j) % 3];
              const g = c.createLinearGradient(0, ty, 0, ty + tH);
              g.addColorStop(0, this.rgba(tc, 0.42)); g.addColorStop(1, this.rgba(tc, 0.16));
              c.fillStyle = g; c.fill();
              c.lineWidth = 1.4 * S; c.strokeStyle = this.rgba(tc, 0.85); c.stroke();
            } else {
              c.fillStyle = "rgba(255,255,255,0.05)"; c.fill();
            }
          }
        }
      }

      // The API's equations, glowing
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
      c.shadowColor = th.glow; c.shadowBlur = 9 * S;
      c.drawImage(inkC, 0, 0, w * S, h * S);
      c.shadowBlur = 0;
      c.drawImage(inkC, 0, 0, w * S, h * S);

      // Pandas where the bananas were
      for (const b of bananas) {
        const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1;
        this.drawPandaFace(c, ((b.x0 + b.x1) / 2) * S, ((b.y0 + b.y1) / 2) * S, Math.max(bw, bh) * 1.2 * S);
      }

      Bus.emit("pandaSkin:restyled", { bananasReplaced: bananas.length, gridFound: !!grid, theme: themeName });
      return { src: out.toDataURL("image/png"), count: bananas.length, grid: !!grid };
    } catch (err) {
      Bus.emit("pandaSkin:skipped", { reason: err.name || "error" });
      return null;
    }
  },

  /**
   * @param {HTMLImageElement} img a loaded API puzzle image
   * @returns {{src:string,count:number}|null} null if nothing could/should be replaced
   */
  skin(img, tint = null) {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      if (!canvas.width || !canvas.height) return null;
      canvas.getContext("2d", { willReadFrequently: true }).drawImage(img, 0, 0);
      const count = this.processCanvas(canvas, tint);
      if (!count && !tint) return null;
      Bus.emit("pandaSkin:applied", { bananasReplaced: count });
      return { src: canvas.toDataURL("image/png"), count };
    } catch (err) {
      // Cross-origin (tainted) image or canvas unsupported → keep the original
      Bus.emit("pandaSkin:skipped", { reason: err.name || "error" });
      return null;
    }
  }
};
