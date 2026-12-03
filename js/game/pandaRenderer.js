/* =====================================================================
 * game/pandaRenderer.js – Full-body animated panda (canvas)
 * ---------------------------------------------------------------------
 * Draws the playable panda from simple shapes with gradient shading so it
 * reads as a soft 3D character. Poses: idle (breathing + blinking), walk,
 * jump / fall, dance, munch (eating bamboo), hurt, shock and happy.
 * Origin (0,0) is the point between the panda's feet.
 * ===================================================================== */

const PandaRenderer = {
  /**
   * @param {CanvasRenderingContext2D} c
   * @param {number} x feet x
   * @param {number} y feet y
   * @param {object} s state: { facing, t, walkPhase, speed (0..1), air (bool), vy,
   *                    squash, mood ('normal'|'munch'|'hurt'|'shock'|'happy'), dance (bool),
   *                    scarf [c1,c2], scale, alpha, wingGlow }
   */
  draw(c, x, y, s) {
    const t = s.t || 0;
    const facing = s.facing || 1;
    const scale = s.scale || 1;
    const speed = s.speed || 0;
    const dance = !!s.dance;
    const air = !!s.air;
    const mood = s.mood || "normal";

    // Pose parameters --------------------------------------------------
    const walk = s.walkPhase || 0;
    const legSwing = air ? 0 : Math.sin(walk) * 0.55 * speed;
    let bob = air ? 0 : Math.abs(Math.sin(walk)) * 4 * speed;
    let tilt = air ? Math.max(-0.12, Math.min(0.12, (s.vy || 0) / 4000)) : speed * 0.06;
    let armL = Math.sin(walk + Math.PI) * 0.6 * speed + 0.15;
    let armR = Math.sin(walk) * 0.6 * speed + 0.15;
    let legL = legSwing, legR = -legSwing;
    let legLift = 0;
    const breathe = Math.sin(t * 2.4) * 1.2;

    if (air) {
      const rising = (s.vy || 0) < 0;
      armL = rising ? -2.5 : -1.9; armR = rising ? -2.3 : -1.7;
      legL = rising ? -0.5 : 0.25; legR = rising ? 0.35 : -0.25; legLift = rising ? 5 : 2;
    }
    if (dance) {
      const d = t * 7;
      bob = Math.abs(Math.sin(d)) * 9;
      tilt = Math.sin(d) * 0.14;
      armL = -1.6 + Math.sin(d) * 1.1;
      armR = -1.6 - Math.sin(d) * 1.1;
      legL = Math.sin(d) * 0.35; legR = -Math.sin(d) * 0.35;
    }
    if (mood === "hurt") { tilt = -0.25 * facing; armL = -2.6; armR = -2.8; }
    if (mood === "shock") { armL = -2.8 + Math.sin(t * 30) * 0.15; armR = -2.8 - Math.sin(t * 30) * 0.15; bob += 3; }
    if (mood === "happy" && !dance) { armL = -2.4 + Math.sin(t * 14) * 0.4; armR = -2.4 - Math.sin(t * 14) * 0.4; bob = Math.abs(Math.sin(t * 9)) * 7; }
    if (mood === "munch") { armR = -1.2; armL = -1.0; }

    const sq = s.squash || 0; // + = squashed (landing), - = stretched (jumping)

    c.save();
    c.globalAlpha = s.alpha ?? 1;
    c.translate(x, y);
    c.scale(scale, scale);
    c.scale(1 + sq * 0.16, 1 - sq * 0.16);
    c.translate(0, -bob);
    c.rotate(tilt * facing);
    c.scale(facing, 1);

    // Spirit wings (double jump power in the Secret World)
    if (s.wings) this.drawWings(c, t, s.wingGlow || 0);

    const DARK0 = "#3a3a44", DARK1 = "#17171c", DARK2 = "#060608";

    // ---- Back leg ----
    this.drawLeg(c, -11, -26, legR, legLift, DARK0, DARK1, DARK2, true);
    // ---- Back arm ----
    this.drawArm(c, -17, -60 + breathe * 0.3, armL, DARK0, DARK1, true);

    // ---- Body ----
    const bodyG = c.createRadialGradient(-8, -58, 4, 0, -44, 34);
    bodyG.addColorStop(0, "#ffffff");
    bodyG.addColorStop(0.6, "#f2f4f3");
    bodyG.addColorStop(1, "#c9d1cd");
    c.fillStyle = bodyG;
    c.beginPath(); c.ellipse(0, -42 + breathe * 0.2, 26, 27 + breathe * 0.25, 0, 0, Math.PI * 2); c.fill();
    // Belly highlight
    c.fillStyle = "rgba(255,255,255,0.7)";
    c.beginPath(); c.ellipse(-6, -40, 11, 14, -0.2, 0, Math.PI * 2); c.fill();
    // Shoulder band (classic panda marking)
    const bandG = c.createLinearGradient(0, -70, 0, -52);
    bandG.addColorStop(0, DARK0); bandG.addColorStop(1, DARK1);
    c.fillStyle = bandG;
    c.beginPath();
    c.moveTo(-25, -50); c.quadraticCurveTo(0, -38, 25, -50);
    c.quadraticCurveTo(24, -70, 0, -71); c.quadraticCurveTo(-24, -70, -25, -50);
    c.fill();

    // ---- Tail ----
    c.fillStyle = DARK1;
    c.beginPath(); c.arc(-24, -30, 6, 0, Math.PI * 2); c.fill();

    // ---- Front leg ----
    this.drawLeg(c, 11, -26, legL, legLift, DARK0, DARK1, DARK2, false);

    // ---- Scarf (colour per world) ----
    const sc = s.scarf || ["#2dd4bf", "#0f766e"];
    const scarfG = c.createLinearGradient(-20, -70, 20, -60);
    scarfG.addColorStop(0, sc[0]); scarfG.addColorStop(1, sc[1]);
    c.fillStyle = scarfG;
    c.beginPath();
    c.moveTo(-21, -68); c.quadraticCurveTo(0, -58, 21, -68);
    c.lineTo(20, -61); c.quadraticCurveTo(0, -51, -20, -61); c.closePath(); c.fill();
    // Tail of scarf flutters behind
    const flutter = Math.sin(t * 9) * 4 + (s.speedRaw || 0) * 0.02;
    c.beginPath();
    c.moveTo(-14, -64);
    c.quadraticCurveTo(-30, -66 + flutter, -42 - Math.min(14, (s.speedRaw || 0) * 0.03), -58 + flutter * 1.4);
    c.quadraticCurveTo(-30, -58 + flutter * 0.5, -12, -58);
    c.closePath(); c.fill();

    // ---- Head ----
    c.save();
    const headBob = Math.sin(t * 2.4 + 0.6) * 0.8;
    c.translate(2, -88 + headBob);
    if (dance) c.rotate(Math.sin(t * 7 + 0.8) * 0.12);
    this.drawHead(c, t, mood, s.blink, DARK0, DARK1);
    c.restore();

    // ---- Front arm (holds bamboo when munching) ----
    this.drawArm(c, 17, -60 + breathe * 0.3, armR, DARK0, DARK1, false, mood === "munch");

    c.restore();
  },

  drawLeg(c, hx, hy, angle, lift, D0, D1, D2, back) {
    c.save();
    c.translate(hx, hy);
    c.rotate(angle);
    const g = c.createLinearGradient(-8, 0, 8, 0);
    g.addColorStop(0, back ? D1 : D0); g.addColorStop(1, D2);
    c.fillStyle = g;
    c.beginPath(); c.roundRect(-8.5, -4, 17, 26 - lift, 8); c.fill();
    // Foot with paw pad
    c.fillStyle = back ? D1 : D0;
    c.beginPath(); c.ellipse(1.5, 22 - lift, 11, 6.5, 0, 0, Math.PI * 2); c.fill();
    if (!back) {
      c.fillStyle = "rgba(244, 143, 177, 0.8)";
      c.beginPath(); c.ellipse(2, 24 - lift, 5, 2.4, 0, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  },

  drawArm(c, sx, sy, angle, D0, D1, back, holding) {
    c.save();
    c.translate(sx, sy);
    c.rotate(angle);
    const g = c.createLinearGradient(-7, 0, 7, 0);
    g.addColorStop(0, back ? D1 : D0); g.addColorStop(1, D1);
    c.fillStyle = g;
    c.beginPath(); c.roundRect(-7.5, -4, 15, 28, 7.5); c.fill();
    c.fillStyle = back ? D1 : "#2a2a32";
    c.beginPath(); c.arc(0, 23, 8, 0, Math.PI * 2); c.fill();
    if (holding) {
      // A bamboo stick to munch
      c.save(); c.translate(2, 26); c.rotate(-1.2);
      const bg = c.createLinearGradient(-4, 0, 4, 0);
      bg.addColorStop(0, "#3f9d3a"); bg.addColorStop(0.5, "#9be36d"); bg.addColorStop(1, "#2f7a2b");
      c.fillStyle = bg; c.beginPath(); c.roundRect(-4, -26, 8, 34, 3); c.fill();
      c.fillStyle = "#d9f99d"; c.fillRect(-4, -12, 8, 2);
      c.fillStyle = "#4ade80";
      c.beginPath(); c.ellipse(7, -24, 9, 3, -0.6, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    c.restore();
  },

  drawHead(c, t, mood, blink, D0, D1) {
    // Ears
    c.fillStyle = D1;
    c.beginPath(); c.arc(-21, -22, 11.5, 0, Math.PI * 2); c.arc(22, -22, 11.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#4b4b56";
    c.beginPath(); c.arc(-22, -23, 5.5, 0, Math.PI * 2); c.arc(21, -23, 5.5, 0, Math.PI * 2); c.fill();

    // Head sphere
    const hg = c.createRadialGradient(-10, -12, 4, 0, 0, 38);
    hg.addColorStop(0, "#ffffff");
    hg.addColorStop(0.62, "#f3f5f4");
    hg.addColorStop(1, "#c6cfcb");
    c.fillStyle = hg;
    c.beginPath(); c.ellipse(0, 0, 31, 27, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "rgba(255,255,255,0.65)";
    c.beginPath(); c.ellipse(-10, -13, 12, 7, -0.3, 0, Math.PI * 2); c.fill();

    // Eye patches
    c.fillStyle = D1;
    c.beginPath(); c.ellipse(-11.5, -1, 8.5, 10.5, -0.35, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(13, -1, 8.5, 10.5, 0.35, 0, Math.PI * 2); c.fill();

    // Eyes by mood
    const blinkScale = blink ? 0.12 : 1;
    if (mood === "happy" || mood === "munch") {
      c.strokeStyle = "#ffffff"; c.lineWidth = 2.6; c.lineCap = "round";
      c.beginPath(); c.arc(-11, 1, 4.2, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
      c.beginPath(); c.arc(13, 1, 4.2, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    } else if (mood === "hurt") {
      c.strokeStyle = "#ffffff"; c.lineWidth = 2.4; c.lineCap = "round";
      [[-11, -1], [13, -1]].forEach(([ex, ey]) => {
        c.beginPath(); c.moveTo(ex - 3.5, ey - 3.5); c.lineTo(ex + 3.5, ey + 3.5); c.moveTo(ex + 3.5, ey - 3.5); c.lineTo(ex - 3.5, ey + 3.5); c.stroke();
      });
    } else {
      const big = mood === "shock";
      c.save();
      c.translate(0, -1); c.scale(1, blinkScale);
      c.fillStyle = "#ffffff";
      c.beginPath(); c.arc(-10.5, 0, big ? 5.6 : 4.6, 0, Math.PI * 2); c.arc(13.5, 0, big ? 5.6 : 4.6, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#0c0c10";
      const pr = big ? 2.2 : 3.4;
      c.beginPath(); c.arc(-9.5, 0.4, pr, 0, Math.PI * 2); c.arc(14.5, 0.4, pr, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#ffffff";
      c.beginPath(); c.arc(-11, -1.6, 1.4, 0, Math.PI * 2); c.arc(13, -1.6, 1.4, 0, Math.PI * 2); c.fill();
      c.restore();
    }

    // Blush
    c.fillStyle = "rgba(251, 113, 133, 0.42)";
    c.beginPath(); c.ellipse(-20, 9, 5.5, 3.2, 0, 0, Math.PI * 2); c.ellipse(22, 9, 5.5, 3.2, 0, 0, Math.PI * 2); c.fill();

    // Nose
    c.fillStyle = "#121216";
    c.beginPath(); c.ellipse(1.5, 6, 4.6, 3, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "rgba(255,255,255,0.5)";
    c.beginPath(); c.ellipse(0.4, 5, 1.6, 0.8, 0, 0, Math.PI * 2); c.fill();

    // Mouth
    c.strokeStyle = "#121216"; c.lineWidth = 1.8; c.lineCap = "round";
    if (mood === "munch") {
      const open = 2.5 + Math.abs(Math.sin(t * 22)) * 3;
      c.fillStyle = "#e85d75";
      c.beginPath(); c.ellipse(1.5, 13, 4.5, open, 0, 0, Math.PI * 2); c.fill();
    } else if (mood === "shock" || mood === "hurt") {
      c.fillStyle = "#3a1d24";
      c.beginPath(); c.ellipse(1.5, 14, 3.4, 4.2, 0, 0, Math.PI * 2); c.fill();
    } else if (mood === "happy") {
      c.fillStyle = "#e85d75";
      c.beginPath(); c.moveTo(-4, 10.5); c.quadraticCurveTo(1.5, 20, 7, 10.5); c.closePath(); c.fill();
    } else {
      c.beginPath();
      c.moveTo(-3.5, 10); c.quadraticCurveTo(-1, 13, 1.5, 10.5); c.quadraticCurveTo(4, 13, 6.5, 10);
      c.stroke();
    }
  },

  drawWings(c, t, glow) {
    const flap = Math.sin(t * 10) * 0.25 + glow * 0.4;
    c.save();
    c.globalCompositeOperation = "lighter";
    [-1, 1].forEach((side) => {
      c.save();
      c.translate(side * -4 - 6, -62);
      c.rotate(side * (0.35 + flap) - 0.2);
      const g = c.createLinearGradient(0, 0, -40, -20);
      g.addColorStop(0, `rgba(253, 230, 138, ${0.55 + glow * 0.4})`);
      g.addColorStop(1, "rgba(251, 191, 36, 0)");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(-26, -34, -48, -18);
      c.quadraticCurveTo(-30, -12, -40, 2);
      c.quadraticCurveTo(-22, 0, 0, 6);
      c.fill();
      c.restore();
    });
    c.restore();
  }
};
