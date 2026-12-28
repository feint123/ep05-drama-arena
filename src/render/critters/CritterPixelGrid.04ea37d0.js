/**
 * CritterPixelGrid — 36x36 像素画布绘制原语与 1px 选择性描边工具
 */
// ==================== PIXEL DRAWING PRIMITIVES WITH CRISP SELECTIVE 1PX OUTLINE ====================

export function createGrid(w = 36, h = 36) {
  return {
    w,
    h,
    px: new Array(w * h).fill(null),
  };
}

export function setPx(g, x, y, col) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= g.w || iy < 0 || iy >= g.h || !col) return;
  g.px[iy * g.w + ix] = col;
}

export function rectPx(g, x, y, w, h, col) {
  const x0 = Math.round(x);
  const y0 = Math.round(y);
  for (let yy = y0; yy < y0 + Math.round(h); yy++) {
    for (let xx = x0; xx < x0 + Math.round(w); xx++) {
      setPx(g, xx, yy, col);
    }
  }
}

export function ellipsePx(g, cx, cy, rx, ry, col) {
  const x0 = Math.floor(cx - rx);
  const x1 = Math.ceil(cx + rx);
  const y0 = Math.floor(cy - ry);
  const y1 = Math.ceil(cy + ry);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const nx = (x - cx) / Math.max(0.5, rx);
      const ny = (y - cy) / Math.max(0.5, ry);
      if (nx * nx + ny * ny <= 1.05) setPx(g, x, y, col);
    }
  }
}

export function flushGridWithOutline(ctx, g, outlineCol = '#141824', scale = 2) {
  const { w, h, px } = g;
  const out = px.slice();
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (px[y * w + x]) continue;
      if (
        px[(y - 1) * w + x] ||
        px[(y + 1) * w + x] ||
        px[y * w + (x - 1)] ||
        px[y * w + (x + 1)]
      ) {
        out[y * w + x] = outlineCol;
      }
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = out[y * w + x];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
}
