/**
 * PixelVfxRenderer — 100% integer-snapped 16-bit pixel-art combat VFX
 * Replaces smooth anti-aliased ctx.arc() / vector strokes with crisp stepped
 * pixel-art energy blades, Bayer-dithered slash arcs, pixel shockwaves,
 * starburst sparks, pixel lightning, and pixel projectiles.
 */

const BAYER_2X2 = [
  [0, 2],
  [3, 1],
];

function snap(v, px = 2) {
  return Math.round(v / px) * px;
}

/** Midpoint integer pixel circle outline (zero anti-aliasing). */
export function drawPixelRing(ctx, cx, cy, radius, color, px = 2, thickness = 1, alpha = 1) {
  const rCells = Math.max(1, Math.round(radius / px));
  const sx = snap(cx, px);
  const sy = snap(cy, px);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  for (let t = 0; t < thickness; t++) {
    const r = Math.max(1, rCells - t);
    let x = r;
    let y = 0;
    let err = 1 - x;
    while (x >= y) {
      ctx.fillRect(sx + x * px, sy + y * px, px, px);
      ctx.fillRect(sx + y * px, sy + x * px, px, px);
      ctx.fillRect(sx - y * px, sy + x * px, px, px);
      ctx.fillRect(sx - x * px, sy + y * px, px, px);
      ctx.fillRect(sx - x * px, sy - y * px, px, px);
      ctx.fillRect(sx - y * px, sy - x * px, px, px);
      ctx.fillRect(sx + y * px, sy - x * px, px, px);
      ctx.fillRect(sx + x * px, sy - y * px, px, px);
      y++;
      if (err < 0) err += 2 * y + 1;
      else {
        x--;
        err += 2 * (y - x) + 1;
      }
    }
  }
  ctx.restore();
}

/** Filled integer pixel disc. */
export function drawPixelDisc(ctx, cx, cy, radius, color, px = 2, alpha = 1) {
  const rCells = Math.max(0, Math.round(radius / px));
  const sx = snap(cx, px);
  const sy = snap(cy, px);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  for (let gy = -rCells; gy <= rCells; gy++) {
    const span = Math.floor(Math.sqrt(rCells * rCells - gy * gy));
    ctx.fillRect(sx - span * px, sy + gy * px, (span * 2 + 1) * px, px);
  }
  ctx.restore();
}

/** Bresenham pixel line (crisp stepped pixels). */
export function drawPixelLine(ctx, x0, y0, x1, y1, color, px = 2, thickness = 1) {
  let gx0 = Math.round(x0 / px);
  let gy0 = Math.round(y0 / px);
  const gx1 = Math.round(x1 / px);
  const gy1 = Math.round(y1 / px);
  const dx = Math.abs(gx1 - gx0);
  const dy = Math.abs(gy1 - gy0);
  const sx = gx0 < gx1 ? 1 : -1;
  const sy = gy0 < gy1 ? 1 : -1;
  let err = dx - dy;
  const sz = px * thickness;
  const off = thickness > 1 ? -Math.floor((thickness - 1) * 0.5) * px : 0;

  ctx.fillStyle = color;
  for (let guard = 0; guard < 240; guard++) {
    ctx.fillRect(gx0 * px + off, gy0 * px + off, sz, sz);
    if (gx0 === gx1 && gy0 === gy1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      gx0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      gy0 += sy;
    }
  }
}

/**
 * True 16-bit pixel-art crescent energy blade / weapon slash.
 * Rasterizes the crescent directly onto an integer world-pixel grid with:
 * - Razor-sharp white-hot leading pixel edge
 * - Vivid primary energy band
 * - Secondary rim & Bayer 2x2 dithered fading tail
 * - Detached trailing pixel sparks
 */
export function drawPixelCrescentSlash(ctx, fx) {
  const px = 2;
  const t = 1 - fx.life / Math.max(0.01, fx.maxLife);
  const alpha = Math.max(0, Math.min(1, 1 - t * 0.92));
  if (alpha <= 0.04) return;

  const baseAngle = fx.angle || 0;
  const dir = fx.swingDir ?? (fx.flip ? -1 : 1);
  const baseRadius = Math.min(44, (fx.radius || 38)) * (0.88 + t * 0.18);
  const span = Math.min(1.52, fx.span || fx.arcSpan || 1.42);
  const thickness = Math.min(9, (fx.thick || fx.thickness || 8)) * (1 - t * 0.45);
  const outerR = baseRadius + thickness * 0.52;
  const innerR = Math.max(10, baseRadius - thickness * 0.55);

  const cx = snap(fx.x, px);
  const cy = snap(fx.y, px);
  const bound = Math.ceil((outerR + 8) / px);

  // Sweep window progresses slightly forward with swing
  const headAngle = baseAngle + dir * (span * 0.52);
  const tailAngle = baseAngle - dir * (span * 0.52 - t * 0.28);

  const primary = fx.color || '#FACC15';
  const rim = fx.rimColor || '#FB923C';
  const core = '#FFFFFF';
  const darkEdge = 'rgba(15, 23, 42, 0.72)';

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Rasterize crescent onto discrete px×px lattice
  for (let gy = -bound; gy <= bound; gy++) {
    const wy = gy * px;
    for (let gx = -bound; gx <= bound; gx++) {
      const wx = gx * px;
      const dist = Math.hypot(wx, wy);
      if (dist > outerR + px || dist < innerR - px) continue;

      let ang = Math.atan2(wy, wx);
      // Angular delta relative to baseAngle wrapped to [-PI, PI]
      let rel = ang - baseAngle;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;

      // Directional normalized progress along the arc: 0 = tail, 1 = leading razor tip
      const along = dir >= 0
        ? (rel + span * 0.52) / span
        : (span * 0.52 - rel) / span;
      if (along < 0 || along > 1) continue;

      // Taper thickness smoothly at tail and sharp point at leading edge
      const taper = Math.sin(Math.pow(along, 0.65) * Math.PI);
      const localThick = thickness * (0.28 + 0.72 * taper);
      const localOuter = baseRadius + localThick * 0.55;
      const localInner = Math.max(6, baseRadius - localThick * 0.55);

      if (dist > localOuter || dist < localInner) {
        // 1px dark contrast pixel outline near bright leading half
        if (along > 0.35 && dist <= localOuter + px * 0.9 && dist >= localOuter - px * 0.2) {
          ctx.globalAlpha = alpha * 0.65;
          ctx.fillStyle = darkEdge;
          ctx.fillRect(cx + wx, cy + wy, px, px);
        }
        continue;
      }

      // Radial position inside crescent: 0 = inner edge, 1 = outer razor edge
      const radial = (dist - localInner) / Math.max(1, localOuter - localInner);

      // Bayer 2x2 dithering in tail / fade-out region for authentic 16-bit arcade feel
      const bayerVal = BAYER_2X2[Math.abs(gy) & 1][Math.abs(gx) & 1] / 4;
      const density = alpha * (0.35 + 0.85 * along) * (0.55 + 0.45 * radial);
      if (density < bayerVal + 0.14) continue;

      if (radial > 0.78 && along > 0.28) {
        ctx.globalAlpha = Math.min(1, alpha * 1.15);
        ctx.fillStyle = core;
      } else if (radial > 0.42) {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = primary;
      } else {
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = rim;
      }
      ctx.fillRect(cx + wx, cy + wy, px, px);
    }
  }

  // Trailing pixel energy motes along the arc
  const moteCount = 6;
  for (let i = 0; i < moteCount; i++) {
    const f = 0.12 + (i / moteCount) * 0.76;
    const a = tailAngle + (headAngle - tailAngle) * f;
    const rOff = baseRadius + ((i % 2 === 0 ? 1 : -1) * (4 + t * 10));
    const mx = snap(cx + Math.cos(a) * rOff, px);
    const my = snap(cy + Math.sin(a) * rOff, px);
    ctx.globalAlpha = alpha * 0.9;
    ctx.fillStyle = i % 2 === 0 ? core : primary;
    ctx.fillRect(mx, my, px * (i % 3 === 0 ? 2 : 1), px);
  }

  ctx.restore();
}

/** Pixel-art flying sword crescent projectile. */
export function drawPixelSwordCrescent(ctx, fx) {
  const px = 2;
  const alpha = Math.max(0, Math.min(1, fx.life / Math.max(0.01, fx.maxLife)));
  const ang = fx.angle || 0;
  const r = fx.radius || 28;
  const cx = snap(fx.x, px);
  const cy = snap(fx.y, px);
  const bound = Math.ceil((r + 6) / px);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (let gy = -bound; gy <= bound; gy++) {
    for (let gx = -bound; gx <= bound; gx++) {
      const wx = gx * px;
      const wy = gy * px;
      // Rotate into projectile local space
      const lx = wx * Math.cos(-ang) - wy * Math.sin(-ang);
      const ly = wx * Math.sin(-ang) + wy * Math.cos(-ang);
      // Crescent shape: inside outer disc centered at (0,0), outside inner disc shifted back (-r*0.36, 0)
      const dOuter = Math.hypot(lx, ly);
      const dInner = Math.hypot(lx + r * 0.36, ly);
      if (dOuter <= r && dInner >= r * 0.76 && lx > -r * 0.35) {
        const edge = dOuter > r - px * 2.2;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = edge ? '#FFFFFF' : (fx.color || '#38BDF8');
        ctx.fillRect(cx + wx, cy + wy, px, px);
      }
    }
  }
  ctx.restore();
}

/** Crisp pixel starburst hit spark. */
export function drawPixelHitSpark(ctx, fx) {
  const px = 2;
  const t = 1 - fx.life / Math.max(0.01, fx.maxLife);
  const alpha = Math.max(0, 1 - t);
  const r = Math.round((fx.radius || 18) * (0.45 + t * 0.85));
  const cx = snap(fx.x, px);
  const cy = snap(fx.y, px);
  const color = fx.color || '#FACC15';

  ctx.save();
  ctx.globalAlpha = alpha;
  // Cross rays
  drawPixelLine(ctx, cx - r, cy, cx + r, cy, color, px, 1);
  drawPixelLine(ctx, cx, cy - r, cx, cy + r, color, px, 1);
  // Diagonal rays (shorter)
  const dr = Math.round(r * 0.68);
  drawPixelLine(ctx, cx - dr, cy - dr, cx + dr, cy + dr, '#FFFFFF', px, 1);
  drawPixelLine(ctx, cx - dr, cy + dr, cx + dr, cy - dr, '#FFFFFF', px, 1);
  // Bright center pixel diamond
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(cx - px, cy - px, px * 3, px * 3);
  ctx.restore();
}

/** Stepped pixel dust/smoke puff. */
export function drawPixelDustPuff(ctx, fx) {
  const px = 2;
  const t = 1 - fx.life / Math.max(0.01, fx.maxLife);
  const alpha = Math.max(0, (1 - t) * 0.65);
  const r = Math.max(2, (fx.radius || 10) * (1 - t * 0.55));
  drawPixelDisc(ctx, fx.x, fx.y, r, fx.color || '#E2E8F0', px, alpha);
}

/** Stepped pixel shockwave / golden boom ring. */
export function drawPixelShockwave(ctx, fx, doubleRing = false) {
  const px = 2;
  const t = 1 - fx.life / Math.max(0.01, fx.maxLife);
  const alpha = Math.max(0, 1 - t);
  const r = (fx.radius || 80) * (0.25 + t * 0.85);
  drawPixelRing(ctx, fx.x, fx.y, r, fx.color || '#FACC15', px, 2, alpha);
  if (doubleRing) {
    drawPixelRing(ctx, fx.x, fx.y, Math.max(6, r * 0.68), '#FFFFFF', px, 1, alpha * 0.85);
  }
}

/** Pixel-art golden dragon palm stamp. */
export function drawPixelPalmStamp(ctx, fx) {
  const px = 3;
  const t = 1 - fx.life / Math.max(0.01, fx.maxLife);
  const alpha = Math.max(0, 1 - t);
  const cx = snap(fx.x, px);
  const cy = snap(fx.y, px);
  const col = fx.color || '#FACC15';

  ctx.save();
  ctx.globalAlpha = alpha;
  // Shock ring around palm
  drawPixelRing(ctx, cx, cy, (fx.radius || 44) * (0.5 + t * 0.55), col, 2, 2, alpha * 0.85);
  // Pixel palm silhouette (5 fingers + palm pad)
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(cx - 4 * px, cy - 1 * px, 8 * px, 6 * px);
  ctx.fillStyle = col;
  ctx.fillRect(cx - 5 * px, cy - 6 * px, 2 * px, 5 * px);
  ctx.fillRect(cx - 2 * px, cy - 8 * px, 2 * px, 7 * px);
  ctx.fillRect(cx + 1 * px, cy - 7 * px, 2 * px, 6 * px);
  ctx.fillRect(cx + 4 * px, cy - 5 * px, 2 * px, 5 * px);
  ctx.fillRect(cx - 7 * px, cy + 1 * px, 3 * px, 2 * px);
  ctx.restore();
}

/** Pixel-art Taoist rune ring + floating pixel talisman sparks. */
export function drawPixelSwordRune(ctx, fx) {
  const px = 2;
  const t = 1 - fx.life / Math.max(0.01, fx.maxLife);
  const alpha = Math.max(0, 1 - t);
  const r = (fx.radius || 52) * (0.4 + t * 0.72);
  const col = fx.color || '#38BDF8';
  drawPixelRing(ctx, fx.x, fx.y, r, col, px, 2, alpha);
  drawPixelRing(ctx, fx.x, fx.y, r * 0.65, '#FFFFFF', px, 1, alpha * 0.75);
  // 4 cardinal pixel talisman pips
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#E0F2FE';
  for (let i = 0; i < 4; i++) {
    const a = t * 2.2 + (i * Math.PI) / 2;
    const rx = snap(fx.x + Math.cos(a) * r, px);
    const ry = snap(fx.y + Math.sin(a) * r, px);
    ctx.fillRect(rx - px, ry - px * 2, px * 2, px * 4);
  }
  ctx.restore();
}

/** Pixel-art ice burst crystal spikes. */
export function drawPixelIceBurst(ctx, fx) {
  const px = 2;
  const t = 1 - fx.life / Math.max(0.01, fx.maxLife);
  const alpha = Math.max(0, 1 - t);
  const r = (fx.radius || 54) * (0.45 + t * 0.65);
  drawPixelRing(ctx, fx.x, fx.y, r, '#67E8F9', px, 2, alpha * 0.9);
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + t * 0.35;
    drawPixelLine(
      ctx,
      fx.x + Math.cos(a) * (r * 0.25),
      fx.y + Math.sin(a) * (r * 0.25),
      fx.x + Math.cos(a) * r,
      fx.y + Math.sin(a) * r,
      i % 2 === 0 ? '#FFFFFF' : '#38BDF8',
      px,
      2
    );
  }
  ctx.restore();
}

/** Pixel-art stepped flame cone. */
export function drawPixelFlameCone(ctx, fx) {
  const px = 3;
  const t = 1 - fx.life / Math.max(0.01, fx.maxLife);
  const alpha = Math.max(0, 1 - t);
  const ang = fx.angle || 0;
  const len = fx.radius || 76;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 14; i++) {
    const f = (i + 1) / 14;
    const spread = (Math.sin(i * 7.3 + t * 12) * 0.44) * f;
    const pxX = snap(fx.x + Math.cos(ang + spread) * len * f, px);
    const pxY = snap(fx.y + Math.sin(ang + spread) * len * f, px);
    const sz = Math.max(px, Math.round((1 - f * 0.5) * 4) * px);
    ctx.fillStyle = f < 0.35 ? '#FEF08A' : f < 0.7 ? '#FB923C' : '#EF4444';
    ctx.fillRect(pxX - sz * 0.5, pxY - sz * 0.5, sz, sz);
  }
  ctx.restore();
}

/** Pixel-art flashlight / holy beam cone. */
export function drawPixelFlashlightBlast(ctx, fx) {
  const px = 3;
  const t = 1 - fx.life / Math.max(0.01, fx.maxLife);
  const alpha = Math.max(0, (1 - t) * 0.75);
  const ang = fx.angle || 0;
  const len = fx.radius || 96;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let step = 2; step <= 14; step++) {
    const f = step / 14;
    const halfW = f * 34;
    const bx = fx.x + Math.cos(ang) * len * f;
    const by = fx.y + Math.sin(ang) * len * f;
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    drawPixelLine(
      ctx,
      bx - nx * halfW,
      by - ny * halfW,
      bx + nx * halfW,
      by + ny * halfW,
      f < 0.4 ? '#FFFFFF' : (fx.color || '#FDE68A'),
      px,
      1
    );
  }
  ctx.restore();
}

/** Pixel-art red cross slash. */
export function drawPixelRedCross(ctx, fx) {
  const px = 2;
  const t = 1 - fx.life / Math.max(0.01, fx.maxLife);
  const alpha = Math.max(0, 1 - t);
  const r = (fx.radius || 34) * (0.7 + t * 0.45);
  ctx.save();
  ctx.globalAlpha = alpha;
  drawPixelLine(ctx, fx.x - r, fx.y - r, fx.x + r, fx.y + r, '#EF4444', px, 2);
  drawPixelLine(ctx, fx.x + r, fx.y - r, fx.x - r, fx.y + r, '#EF4444', px, 2);
  drawPixelLine(ctx, fx.x - r * 0.7, fx.y - r * 0.7, fx.x + r * 0.7, fx.y + r * 0.7, '#FFFFFF', px, 1);
  drawPixelLine(ctx, fx.x + r * 0.7, fx.y - r * 0.7, fx.x - r * 0.7, fx.y + r * 0.7, '#FFFFFF', px, 1);
  ctx.restore();
}

/** Pixel-art jagged lightning bolt / volt chain. */
export function drawPixelLightning(ctx, fx) {
  const px = 2;
  const kind = fx.kind || fx.type;
  const alpha = Math.max(0, fx.life / Math.max(0.01, fx.maxLife));
  ctx.save();
  ctx.globalAlpha = alpha;
  if (kind === 'volt_chain' && Array.isArray(fx.points) && fx.points.length >= 2) {
    for (let pIdx = 0; pIdx < fx.points.length - 1; pIdx++) {
      const a = fx.points[pIdx];
      const b = fx.points[pIdx + 1];
      const segs = 5;
      let prevX = a.x;
      let prevY = a.y;
      for (let i = 1; i <= segs; i++) {
        const f = i / segs;
        const jitter = i === segs ? 0 : Math.sin(i * 17.3 + pIdx * 5.1 + fx.life * 60) * 12;
        const nx = a.x + (b.x - a.x) * f + jitter;
        const ny = a.y + (b.y - a.y) * f + jitter * 0.5;
        drawPixelLine(ctx, prevX, prevY, nx, ny, fx.color || '#22D3EE', px, 2);
        drawPixelLine(ctx, prevX, prevY, nx, ny, '#FFFFFF', px, 1);
        prevX = nx;
        prevY = ny;
      }
    }
    ctx.restore();
    return;
  }

  const x0 = fx.x;
  const y0 = kind === 'lightning' ? fx.y - 210 : fx.y;
  const x1 = fx.tx ?? fx.x;
  const y1 = fx.ty ?? fx.y;
  const segs = 7;
  let prevX = x0;
  let prevY = y0;
  for (let i = 1; i <= segs; i++) {
    const f = i / segs;
    const jitter = i === segs ? 0 : Math.sin(i * 19.7 + fx.life * 60) * 14;
    const nx = x0 + (x1 - x0) * f + jitter;
    const ny = y0 + (y1 - y0) * f + (kind === 'volt_chain' ? jitter * 0.5 : 0);
    drawPixelLine(ctx, prevX, prevY, nx, ny, fx.color || '#38BDF8', px, 2);
    drawPixelLine(ctx, prevX, prevY, nx, ny, '#FFFFFF', px, 1);
    prevX = nx;
    prevY = ny;
  }
  ctx.restore();
}

/** Pixel-art enemy projectile orb / blade. */
export function drawPixelProjectile(ctx, b) {
  const px = 2;
  const r = Math.max(4, b.radius || 7);
  drawPixelDisc(ctx, b.x, b.y, r + 2, '#0F172A', px, 0.85);
  drawPixelDisc(ctx, b.x, b.y, r, b.color || '#EF4444', px, 1);
  drawPixelDisc(ctx, b.x - px, b.y - px, Math.max(2, r * 0.42), '#FFFFFF', px, 0.95);
}

/** Pixel-art boss red-telegraph hazard circle. */
export function drawPixelBossHazard(ctx, h) {
  const px = 2;
  const cur = h.fuse ?? h.delay ?? 0;
  const max = h.maxFuse ?? h.maxDelay ?? 1;
  const ratio = Math.max(0, Math.min(1, 1 - cur / Math.max(0.01, max)));
  drawPixelDisc(ctx, h.x, h.y, h.radius, 'rgba(239, 68, 68, 0.16)', px, 1);
  drawPixelRing(ctx, h.x, h.y, h.radius, '#EF4444', px, 2, 0.92);
  drawPixelRing(ctx, h.x, h.y, Math.max(6, h.radius * ratio), '#FCA5A5', px, 1, 0.88);
}

/** Directional razor thrust needle lance (2D fallback). */
export function drawPixelThrustBeam(ctx, fx) {
  const px = 2;
  const t = 1 - fx.life / Math.max(0.01, fx.maxLife);
  const alpha = Math.max(0, 1 - t);
  const ang = fx.angle || 0;
  const len = Math.min(58, (fx.radius || 46) * (0.82 + t * 0.26));
  const x0 = snap(fx.x - Math.cos(ang) * 8, px);
  const y0 = snap(fx.y - Math.sin(ang) * 8, px);
  const x1 = snap(fx.x + Math.cos(ang) * len, px);
  const y1 = snap(fx.y + Math.sin(ang) * len, px);
  ctx.save();
  ctx.globalAlpha = alpha;
  drawPixelLine(ctx, x0, y0, x1, y1, fx.color || '#38BDF8', px, 2);
  drawPixelLine(ctx, x0, y0, x1, y1, '#FFFFFF', px, 1);
  drawPixelRing(ctx, x0 + Math.cos(ang) * 10, y0 + Math.sin(ang) * 10, 8 + t * 6, fx.color || '#38BDF8', px, 1, alpha * 0.85);
  ctx.restore();
}

/** Intersecting twin X-cut razor slashes (2D fallback). */
export function drawPixelTwinCrossSlash(ctx, fx) {
  const px = 2;
  const t = 1 - fx.life / Math.max(0.01, fx.maxLife);
  const alpha = Math.max(0, 1 - t);
  const base = fx.angle || 0;
  const r = Math.min(38, (fx.radius || 34) * (0.84 + t * 0.22));
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const off of [-0.46, 0.46]) {
    const a = base + off;
    const x0 = snap(fx.x - Math.cos(a) * r * 0.72, px);
    const y0 = snap(fx.y - Math.sin(a) * r * 0.72, px);
    const x1 = snap(fx.x + Math.cos(a) * r, px);
    const y1 = snap(fx.y + Math.sin(a) * r, px);
    drawPixelLine(ctx, x0, y0, x1, y1, fx.color || '#FACC15', px, 2);
    drawPixelLine(ctx, x0, y0, x1, y1, '#FFFFFF', px, 1);
  }
  ctx.restore();
}

/** Unified dispatcher for all DramaEngine VFX items. */
export function renderPixelVfxItem(ctx, fx) {
  const kind = fx.kind || fx.type;
  const norm = fx.radius == null && fx.size != null ? { ...fx, radius: fx.size } : fx;
  switch (kind) {
    case 'crescent_slash':
    case 'slash':
    case 'heavy_cleave':
      drawPixelCrescentSlash(ctx, norm);
      break;
    case 'thrust_beam':
      drawPixelThrustBeam(ctx, norm);
      break;
    case 'twin_cross_slash':
      drawPixelTwinCrossSlash(ctx, norm);
      break;
    case 'sword_crescent':
      drawPixelSwordCrescent(ctx, norm);
      break;
    case 'hit_spark':
      drawPixelHitSpark(ctx, norm);
      break;
    case 'dust_puff':
      drawPixelDustPuff(ctx, norm);
      break;
    case 'shockwave':
      drawPixelShockwave(ctx, norm, false);
      break;
    case 'gold_boom':
      drawPixelShockwave(ctx, norm, true);
      break;
    case 'palm_stamp':
      drawPixelPalmStamp(ctx, norm);
      break;
    case 'sword_rune':
      drawPixelSwordRune(ctx, norm);
      break;
    case 'ice_burst':
      drawPixelIceBurst(ctx, norm);
      break;
    case 'flame_cone':
      drawPixelFlameCone(ctx, norm);
      break;
    case 'flashlight_blast':
      drawPixelFlashlightBlast(ctx, norm);
      break;
    case 'red_cross':
      drawPixelRedCross(ctx, norm);
      break;
    case 'lightning':
    case 'volt_chain':
      drawPixelLightning(ctx, norm);
      break;
    default:
      drawPixelHitSpark(ctx, norm);
      break;
  }
}
