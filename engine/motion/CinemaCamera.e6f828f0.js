/**
 * CinemaCamera — Reusable 2D/2.5D Cinematic Camera Rig for Bilibili Toy Games.
 * Adapted from botChatVideo/engine/core/camera_canvas.js & math_easing.js:
 * - Dolly Zoom (smooth spring zoom & impact punchZoom)
 * - Focus Pan (cinematic camera cut to Boss/POI with hold, letterbox & speedlines)
 * - #243 Velocity Skew & Impact Roll (subtle reactive tilt clamped for zero motion sickness)
 * - Cinema Letterbox bars (widescreen bars on Boss entrances / finishers)
 * - Kinetic Impact Cut-in (anime radial speedlines + tapered chromatic energy slash +
 *   4-point starburst flare + streaking sparks — replacing blunt flat lines)
 */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutExpo(x) {
  const u = clamp(x, 0, 1);
  return u === 1 ? 1 : 1 - Math.pow(2, -10 * u);
}

function easeInOutExpo(x) {
  const u = clamp(x, 0, 1);
  if (u === 0 || u === 1) return u;
  return u < 0.5 ? Math.pow(2, 20 * u - 10) / 2 : (2 - Math.pow(2, -20 * u + 10)) / 2;
}

export class CinemaCamera {
  constructor({
    maxSkewDeg = 2.2,
    letterboxHeight = 42,
    followSmooth = 10,
  } = {}) {
    this.maxSkewDeg = maxSkewDeg;
    this.letterboxHeight = letterboxHeight;
    this.followSmooth = followSmooth;

    this.x = 0;
    this.y = 0;
    this.zoom = 1.0;
    this.targetZoom = 1.0;
    this.zoomVel = 0;

    this.skewX = 0;
    this.rollDeg = 0;
    this.rollVel = 0;
    this.letterbox = 0; // 0..1
    this.letterboxColor = '#FB7299';

    // Focus pan sequence (e.g. Boss Entrance showcase)
    this._focus = null;
    // Kinetic Impact Cut-in (radial speedlines + tapered chromatic slash + sparks)
    this._impact = null;
    // Persistent radial speedlines burst (e.g. Fever / Boost / Boss cut)
    this._speedlines = null;
  }

  reset(x = 0, y = 0) {
    this.x = x;
    this.y = y;
    this.zoom = 1.0;
    this.targetZoom = 1.0;
    this.zoomVel = 0;
    this.skewX = 0;
    this.rollDeg = 0;
    this.rollVel = 0;
    this.letterbox = 0;
    this.letterboxColor = '#FB7299';
    this._focus = null;
    this._impact = null;
    this._speedlines = null;
  }

  /**
   * Dramatic opening dolly-out from startZoom -> 1.0
   */
  dollyIntro(startZoom = 1.2) {
    this.zoom = startZoom;
    this.targetZoom = 1.0;
    this.zoomVel = 0;
  }

  /**
   * Spring zoom impulse for Chain Overdrive, Evo, or Heavy Finisher
   */
  punchZoom(delta = 0.08) {
    this.zoomVel += delta * 15;
  }

  /**
   * Brief Dutch-angle roll impulse (clamped for comfort)
   */
  punchRoll(deg = 2.2) {
    this.rollVel += deg * 18;
  }

  /**
   * Trigger anime radial speedlines around the viewport edges
   */
  triggerSpeedlines(color = '#22D3EE', duration = 0.55, intensity = 0.85) {
    this._speedlines = {
      t: 0,
      dur: Math.max(0.05, Number.isFinite(duration) ? duration : 0.55),
      color,
      intensity: Number.isFinite(intensity) ? intensity : 0.85,
      seed: Math.random() * 100,
    };
  }

  /**
   * Trigger a full anime-style kinetic impact spectacle:
   * radial speedlines + tapered chromatic crescent slash + starburst + streaking sparks.
   */
  triggerImpactCutin({
    color = '#22D3EE',
    secondary = '#FB7299',
    duration = 0.48,
    intensity = 1.0,
    angleDeg = -20,
    yRatio = 0.5,
    morphExpand = false,
    roll = 2.0,
    zoomPunch = 0.09,
  } = {}) {
    const sparks = [];
    const count = Math.round(18 + 10 * intensity);
    const rad = (angleDeg * Math.PI) / 180;
    for (let i = 0; i < count; i++) {
      const along = (Math.random() - 0.5) * 0.95;
      const spread = (Math.random() - 0.5) * 0.42;
      const dir = rad + spread;
      sparks.push({
        along,
        perp: (Math.random() - 0.5) * 34,
        vx: Math.cos(dir) * (420 + Math.random() * 680),
        vy: Math.sin(dir) * (420 + Math.random() * 680),
        len: 16 + Math.random() * 34,
        width: 2 + Math.random() * 2.5,
        isWhite: Math.random() < 0.4,
      });
    }
    this._impact = {
      t: 0,
      dur: duration,
      color,
      secondary,
      intensity,
      angleRad: rad,
      yRatio,
      morphExpand,
      sparks,
      seed: Math.random() * 100,
    };
    this.triggerSpeedlines(color, duration * 1.25, intensity * 0.95);
    if (zoomPunch) this.punchZoom(zoomPunch);
    if (roll) this.punchRoll((Math.random() < 0.5 ? -1 : 1) * roll);
  }

  /**
   * Backwards-compatible alias upgrading old triggerSlash() calls to kinetic impact cut-in.
   */
  triggerSlash(color = '#22D3EE', duration = 0.44, _thickness = 22) {
    this.triggerImpactCutin({
      color,
      secondary: color === '#FACC15' ? '#FB7299' : '#FACC15',
      duration,
      intensity: 0.9,
      angleDeg: -18,
      roll: 1.6,
      zoomPunch: 0.07,
    });
  }

  /**
   * Cinematic focus pan toward a world coordinate (e.g., Boss spawn) with widescreen letterbox
   */
  focusOn(targetX, targetY, {
    zoom = 1.24,
    inSec = 0.24,
    holdSec = 0.78,
    outSec = 0.34,
    letterbox = true,
    slashColor = '',
  } = {}) {
    this._focus = {
      tx: targetX,
      ty: targetY,
      zoom,
      inSec,
      holdSec,
      outSec,
      letterbox,
      t: 0,
      total: inSec + holdSec + outSec,
    };
    this.letterboxColor = slashColor || '#FB7299';
    this.triggerSpeedlines(slashColor || '#FB7299', inSec + holdSec, 0.92);
    this.punchRoll(1.8);
  }

  /**
   * Dramatic Victory / Defeat Finale Camera Choreography (dolly-in + widescreen letterbox + mood tilt)
   */
  playFinaleCamera({
    victory = true,
    targetX = this.x,
    targetY = this.y,
    duration = 2.4,
  } = {}) {
    this.letterboxColor = victory ? '#FACC15' : '#F43F5E';
    this._focus = {
      tx: targetX,
      ty: targetY,
      zoom: victory ? 1.34 : 1.26,
      inSec: victory ? 0.42 : 0.28,
      holdSec: Math.max(0.8, duration - 0.42),
      outSec: 0.2,
      letterbox: true,
      t: 0,
      total: duration + 0.15,
    };
    if (victory) {
      this.punchZoom(0.14);
      this.triggerSpeedlines('#FACC15', Math.min(1.6, duration * 0.72), 1.05);
    } else {
      this.punchZoom(0.1);
      this.punchRoll(-3.2);
      this.triggerSpeedlines('#F43F5E', 0.55, 0.95);
    }
  }

  update(dt, followX, followY, vx = 0, { velocitySkewEnabled = true, baseZoom = 1.0 } = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const safeFollowX = Number.isFinite(followX) ? followX : this.x;
    const safeFollowY = Number.isFinite(followY) ? followY : this.y;
    let desiredX = safeFollowX;
    let desiredY = safeFollowY;
    let desiredZoom = clamp(baseZoom || 1.0, 0.84, 1.15);
    let desiredLetterbox = 0;

    if (this._focus) {
      const f = this._focus;
      f.t += dt;
      if (f.t >= f.total) {
        this._focus = null;
      } else {
        let blend = 0;
        if (f.t < f.inSec) {
          blend = easeOutExpo(f.t / Math.max(0.01, f.inSec));
        } else if (f.t < f.inSec + f.holdSec) {
          blend = 1;
        } else {
          const u = (f.t - f.inSec - f.holdSec) / Math.max(0.01, f.outSec);
          blend = 1 - easeInOutExpo(u);
        }
        desiredX = lerp(followX, f.tx, blend * 0.88);
        desiredY = lerp(followY, f.ty, blend * 0.88);
        desiredZoom = lerp(clamp(baseZoom || 1.0, 0.84, 1.15), f.zoom, blend);
        if (f.letterbox) desiredLetterbox = blend;
      }
    }

    // Smooth camera follow (faster snap during focus cut)
    const smooth = this._focus ? this.followSmooth * 1.45 : this.followSmooth;
    const k = 1 - Math.exp(-smooth * dt);
    this.x = lerp(this.x, desiredX, k);
    this.y = lerp(this.y, desiredY, k);

    // Critically damped spring for zoom + punchZoom
    this.targetZoom = desiredZoom;
    const stiffness = 155;
    const damping = 18;
    const accel = (this.targetZoom - this.zoom) * stiffness - this.zoomVel * damping;
    this.zoomVel += accel * dt;
    this.zoom = clamp(this.zoom + this.zoomVel * dt, 0.82, 1.42);

    // Spring for brief impact roll
    const rollAcc = -this.rollDeg * 170 - this.rollVel * 19;
    this.rollVel += rollAcc * dt;
    this.rollDeg = clamp(this.rollDeg + this.rollVel * dt, -3.5, 3.5);

    // Subtle #243 Velocity Skew clamped to prevent motion fatigue
    const targetSkew = velocitySkewEnabled
      ? clamp((-vx / 380) * this.maxSkewDeg, -this.maxSkewDeg, this.maxSkewDeg)
      : 0;
    this.skewX = lerp(this.skewX, targetSkew, 1 - Math.exp(-10 * dt));

    // Letterbox blend
    this.letterbox = lerp(this.letterbox, desiredLetterbox, 1 - Math.exp(-13 * dt));

    // Kinetic impact & speedline timers
    if (this._impact) {
      this._impact.t += dt;
      if (this._impact.t >= this._impact.dur) this._impact = null;
    }
    if (this._speedlines) {
      this._speedlines.t += dt;
      if (this._speedlines.t >= this._speedlines.dur) this._speedlines = null;
    }
  }

  /**
   * Apply zoom + subtle velocity skew + impact roll around screen center BEFORE world translate.
   */
  applyViewportTransform(ctx, viewW, viewH) {
    const hasZoom = Math.abs(this.zoom - 1) > 0.0008;
    const hasSkew = Math.abs(this.skewX) > 0.04;
    const hasRoll = Math.abs(this.rollDeg) > 0.03;
    if (!hasZoom && !hasSkew && !hasRoll) return;

    ctx.translate(viewW * 0.5, viewH * 0.5);
    if (hasZoom) ctx.scale(this.zoom, this.zoom);
    if (hasRoll) ctx.rotate((this.rollDeg * Math.PI) / 180);
    if (hasSkew) {
      const rad = (this.skewX * Math.PI) / 180;
      ctx.transform(1, 0, Math.tan(rad), 1, 0, 0);
    }
    ctx.translate(-viewW * 0.5, -viewH * 0.5);
  }

  _drawSpeedlines(ctx, viewW, viewH, color, alpha, seed, tNorm) {
    if (!viewW || !viewH || viewW <= 0 || viewH <= 0) return;
    if (!Number.isFinite(alpha) || alpha <= 0.001) return;
    const safeAlpha = clamp(alpha, 0, 1);
    const cx = viewW * 0.5;
    const cy = viewH * 0.5;
    const maxR = Math.hypot(cx, cy) * 1.12;
    if (!Number.isFinite(maxR) || maxR <= 2) return;
    const count = 34;

    ctx.save();
    // Subtle dramatic vignette around perimeter
    const grad = ctx.createRadialGradient(cx, cy, maxR * 0.34, cx, cy, maxR);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(4, 8, 18, ${(safeAlpha * 0.45).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    for (let i = 0; i < count; i++) {
      const frac = i / count;
      const jitter = Math.sin(seed * 7.1 + i * 19.3) * 0.045;
      const ang = frac * Math.PI * 2 + jitter;
      const pulse = 0.5 + 0.5 * Math.sin(tNorm * 22 + i * 3.7);
      const innerR = maxR * (0.48 + (i % 3) * 0.09 - pulse * 0.06);
      const outerR = maxR * 1.06;
      const halfSpread = (0.008 + (i % 4) * 0.0035) * (0.7 + pulse * 0.5);

      ctx.fillStyle = i % 5 === 0 ? '#FFFFFF' : color;
      ctx.globalAlpha = alpha * (i % 5 === 0 ? 0.48 : 0.34) * (0.65 + pulse * 0.35);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
      ctx.lineTo(cx + Math.cos(ang - halfSpread) * outerR, cy + Math.sin(ang - halfSpread) * outerR);
      ctx.lineTo(cx + Math.cos(ang + halfSpread) * outerR, cy + Math.sin(ang + halfSpread) * outerR);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Draw screen-space cinematic overlays (Speedlines + Tapered Impact Slash + Sparks + Letterbox)
   */
  renderOverlays(ctx, viewW, viewH) {
    // 1. Radial Anime Speedlines (active during Focus Cut, Overdrive, Fever, or Boost)
    if (this._speedlines) {
      const s = this._speedlines;
      const u = clamp(s.t / s.dur, 0, 1);
      const env = u < 0.16 ? easeOutExpo(u / 0.16) : Math.max(0, 1 - (u - 0.16) / 0.84);
      this._drawSpeedlines(ctx, viewW, viewH, s.color, env * s.intensity, s.seed, u);
    }

    // 2. Tapered Chromatic Energy Slash + Starburst + Sparks (supports Morph-Expand into Cut-in Ribbon)
    if (this._impact) {
      const imp = this._impact;
      const u = clamp(imp.t / imp.dur, 0, 1);
      const sweep = easeOutExpo(Math.min(1, u * (imp.morphExpand ? 3.8 : 2.1)));
      const fade = imp.morphExpand
        ? (u < 0.42 ? 1 : Math.max(0, 1 - (u - 0.42) / 0.58))
        : (u < 0.32 ? 1 : Math.max(0, 1 - (u - 0.32) / 0.68));
      const cx = viewW * 0.5;
      const cy = viewH * (imp.yRatio ?? 0.5);
      const span = Math.hypot(viewW, viewH) * 0.62;
      const halfThick = (16 + 10 * imp.intensity) * (1 - u * 0.68);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(imp.angleRad);

      // Brief impact flash ring at center
      if (u < 0.45) {
        const ringT = u / 0.45;
        ctx.strokeStyle = imp.color;
        ctx.globalAlpha = (1 - ringT) * 0.72;
        ctx.lineWidth = 4.5 * (1 - ringT) + 1;
        ctx.beginPath();
        ctx.arc(0, 0, 26 + ringT * 145, 0, Math.PI * 2);
        ctx.stroke();
      }

      const drawTaperedBlade = (offsetY, fill, widthMult, alphaVal) => {
        const xLeft = -span * (0.25 + 0.75 * sweep);
        const xRight = span * sweep;
        const midX = lerp(xLeft, xRight, 0.56);
        const h = Math.max(1.5, halfThick * widthMult);
        ctx.globalAlpha = alphaVal;
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(xLeft, offsetY);
        ctx.quadraticCurveTo(midX, offsetY - h, xRight, offsetY);
        ctx.quadraticCurveTo(midX, offsetY + h, xLeft, offsetY);
        ctx.closePath();
        ctx.fill();
      };

      if (imp.morphExpand && u >= 0.2) {
        // Phase 2: The single manga slash violently splits into upper & lower blazing edges
        // tearing open the exact 52px half-height slot for the cut-in banner!
        const splitU = clamp((u - 0.2) / 0.36, 0, 1);
        const splitDist = easeOutExpo(splitU) * 52;
        const edgeFade = fade * (1 - splitU * 0.28);
        if (splitU < 0.85) {
          ctx.globalAlpha = (1 - splitU / 0.85) * 0.65;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(-span, -splitDist, span * 2, splitDist * 2);
        }
        drawTaperedBlade(-splitDist, imp.color, 0.72, edgeFade * 0.9);
        drawTaperedBlade(-splitDist, '#FFFFFF', 0.28, edgeFade);
        drawTaperedBlade(splitDist, imp.secondary, 0.72, edgeFade * 0.9);
        drawTaperedBlade(splitDist, '#FFFFFF', 0.28, edgeFade);
      } else {
        // Phase 1 (or standalone slash): Razor-sharp chromatic crescent slash across axis
        drawTaperedBlade(-6 * (1 - u * 0.4), imp.secondary, 0.78, fade * 0.58);
        drawTaperedBlade(6 * (1 - u * 0.4), imp.color, 1.2, fade * 0.85);
        drawTaperedBlade(0, '#FFFFFF', 0.44, fade * 0.98);
      }

      // 4-point anime starburst lens flare at impact center
      if (u < 0.5) {
        const starFade = 1 - u / 0.5;
        const armLong = (82 + 44 * imp.intensity) * (0.5 + 0.5 * starFade);
        const armShort = 11 * starFade;
        ctx.globalAlpha = starFade * 0.94;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(-armLong, 0);
        ctx.lineTo(-armShort, -armShort);
        ctx.lineTo(0, -armLong * 0.58);
        ctx.lineTo(armShort, -armShort);
        ctx.lineTo(armLong, 0);
        ctx.lineTo(armShort, armShort);
        ctx.lineTo(0, armLong * 0.58);
        ctx.lineTo(-armShort, armShort);
        ctx.closePath();
        ctx.fill();
      }

      // High-velocity streaking sparks along the slash & tearing edges
      const sparkSplit = imp.morphExpand && u >= 0.2 ? easeOutExpo(clamp((u - 0.2) / 0.36, 0, 1)) * 46 : 0;
      for (let i = 0; i < imp.sparks.length; i++) {
        const sp = imp.sparks[i];
        const sx = sp.along * span * 0.75 + sp.vx * imp.t * 0.46;
        const sy = sp.perp + (sp.perp >= 0 ? sparkSplit : -sparkSplit) + sp.vy * imp.t * 0.24;
        ctx.globalAlpha = fade * (sp.isWhite ? 0.95 : 0.84);
        ctx.strokeStyle = sp.isWhite ? '#FFFFFF' : (i % 2 === 0 ? imp.color : imp.secondary);
        ctx.lineWidth = sp.width * (1 - u * 0.42);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - sp.len * (1 - u * 0.45), sy - sp.perp * 0.08);
        ctx.stroke();
      }

      ctx.restore();
    }

    // 3. Widescreen Cinema Letterbox Bars (during Boss Focus Cut)
    if (this.letterbox > 0.01) {
      const h = Math.round(this.letterboxHeight * this.letterbox);
      ctx.save();
      ctx.fillStyle = '#05070D';
      ctx.fillRect(0, 0, viewW, h);
      ctx.fillRect(0, viewH - h, viewW, h);
      ctx.globalAlpha = 0.82 * this.letterbox;
      ctx.fillStyle = this.letterboxColor || '#FB7299';
      ctx.fillRect(0, h - 2, viewW, 2);
      ctx.fillRect(0, viewH - h, viewW, 2);
      ctx.restore();
    }
  }
}
