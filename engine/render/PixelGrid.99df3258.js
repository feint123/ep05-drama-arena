/**
 * PixelGrid — 16-Bit Integer Pixel-Art Baker & Sprite Utility
 *
 * Provides crisp, zero-blur procedural pixel art generation for 2D Canvas games:
 * - `bakeSprite(rows, palette, pixelSize, whiteFlash)`: ASCII matrix -> offscreen Canvas
 * - `makeWhiteSilhouette(src)`: Generates hit-flash white silhouette Canvas
 * - `PixelGrid`: Integer pixel canvas with `bevelBox`, `ditherRect`, `hazard`, `oval`, `line`, `bitmap`, `autoOutline`, `toCanvas`
 * - `bakePixelStateSet(...)`: Multi-state (e.g., idle0/idle1/windup/cast) sprite baker with hit-flash frames
 * - `createSpriteUrlCache(bank, idToSpriteKey)`: Lazy memoized PNG DataURL resolver for DOM/HUD icons
 */

export function bakeSprite(rows, palette, pixelSize = 3, whiteFlash = false) {
  const h = rows.length;
  const w = rows[0].length;
  const c = document.createElement('canvas');
  c.width = w * pixelSize;
  c.height = h * pixelSize;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < h; y++) {
    const line = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = line[x];
      if (ch === '.' || ch === ' ') continue;
      const color = whiteFlash ? '#FFFFFF' : palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
    }
  }
  return c;
}

export function makeWhiteSilhouette(src) {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

/**
 * Low-Resolution Integer Pixel Grid for Authentic 16-Bit Pixel Art Sprites & Props.
 * Every primitive snaps to integer grid cells and upscales cleanly by pixelSize (default 3x).
 */
export class PixelGrid {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.buf = new Array(w * h).fill(null);
  }

  get(x, y) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return null;
    return this.buf[iy * this.w + ix];
  }

  set(x, y, color) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    this.buf[iy * this.w + ix] = color;
  }

  rect(x, y, w, h, color) {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = x0 + Math.round(w);
    const y1 = y0 + Math.round(h);
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        this.set(px, py, color);
      }
    }
  }

  /** Stepped beveled pixel box (cuts corners by 1px for crisp retro silhouette) */
  bevelBox(x, y, w, h, main, hi = null, shade = null) {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = x0 + Math.round(w) - 1;
    const y1 = y0 + Math.round(h) - 1;
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const isCorner = (px === x0 || px === x1) && (py === y0 || py === y1);
        if (isCorner && w >= 4 && h >= 4) continue;
        let col = main;
        if (hi && (py === y0 || (px === x0 && py < y1))) col = hi;
        else if (shade && (py === y1 || px === x1)) col = shade;
        this.set(px, py, col);
      }
    }
  }

  /** Checkerboard Bayer dithering for authentic 16-bit shading */
  ditherRect(x, y, w, h, c1, c2) {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = x0 + Math.round(w);
    const y1 = y0 + Math.round(h);
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        this.set(px, py, (px + py) % 2 === 0 ? c1 : c2);
      }
    }
  }

  /** Diagonal hazard stripe plate */
  hazard(x, y, w, h, c1 = '#FACC15', c2 = '#0F172A') {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.set(x0 + dx, y0 + dy, ((dx + dy) >> 1) % 2 === 0 ? c1 : c2);
      }
    }
  }

  oval(cx, cy, rx, ry, color, hi = null, shade = null) {
    const x0 = Math.floor(cx - rx);
    const x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const nx = (px - cx) / rx;
        const ny = (py - cy) / ry;
        if (nx * nx + ny * ny <= 1.0) {
          let col = color;
          if (hi && ny < -0.35 && nx < 0.3) col = hi;
          else if (shade && (ny > 0.45 || nx > 0.55)) col = shade;
          this.set(px, py, col);
        }
      }
    }
  }

  line(x0, y0, x1, y1, color) {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;
    while (true) {
      this.set(ix0, iy0, color);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = err * 2;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  bitmap(x, y, rows, pal) {
    for (let r = 0; r < rows.length; r++) {
      const line = rows[r];
      for (let c = 0; c < line.length; c++) {
        const ch = line[c];
        if (ch === '.' || ch === ' ') continue;
        const col = pal[ch];
        if (col) this.set(x + c, y + r, col);
      }
    }
  }

  /** Crisp 1-art-pixel dark outline around every non-empty pixel */
  autoOutline(outlineColor = '#090D16') {
    const copy = this.buf.slice();
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (copy[y * this.w + x] !== null) continue;
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < this.w && ny >= 0 && ny < this.h && copy[ny * this.w + nx] !== null) {
            this.buf[y * this.w + x] = outlineColor;
            break;
          }
        }
      }
    }
  }

  toCanvas(pixelSize = 3) {
    const c = document.createElement('canvas');
    c.width = this.w * pixelSize;
    c.height = this.h * pixelSize;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const col = this.buf[y * this.w + x];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
      }
    }
    return c;
  }
}

/**
 * Bakes a multi-state PixelGrid sprite set (e.g. 4-state Boss: idle0/idle1/windup/cast)
 * along with white hit-flash silhouettes for every frame.
 */
export function bakePixelStateSet(
  gridW,
  gridH,
  pixelSize,
  drawFn,
  { states = ['idle0', 'idle1', 'windup', 'cast'], outlineColor = '#090D16' } = {}
) {
  const frames = states.map((st) => {
    const g = new PixelGrid(gridW, gridH);
    drawFn(g, st);
    if (outlineColor) g.autoOutline(outlineColor);
    return g.toCanvas(pixelSize);
  });
  const flashFrames = frames.map(makeWhiteSilhouette);
  return {
    frames,
    flashFrames,
    normal: frames[0],
    flash: flashFrames[0],
    is4State: states.length === 4,
  };
}

/**
 * Creates a lazy memoized PNG DataURL resolver for a baked sprite bank,
 * useful for displaying pixel-art Canvas sprites inside DOM cards, HUDs, and codex modals.
 */
export function createSpriteUrlCache(bank, idToSpriteKey = {}) {
  const urlCache = new Map();
  return (idOrKey) => {
    const key = idToSpriteKey[idOrKey] || idOrKey;
    if (urlCache.has(key)) return urlCache.get(key);
    const entry = bank[key];
    const spr = entry?.normal || (entry && typeof entry.toDataURL === 'function' ? entry : null);
    if (!spr) return '';
    const url = spr.toDataURL('image/png');
    urlCache.set(key, url);
    return url;
  };
}
