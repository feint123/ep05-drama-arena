/**
 * PixelHairSystem — 2D 像素艺术多股物理发丝系统（Verlet 动力学 + 多阶高光着色 + 仙侠浮力）
 *
 * 专为 HD-2D 高密度写实像素角色设计：
 * - 多股独立发束（后发长丝、侧鬓发、额前刘海、高马尾、散落长发）
 * - 每股发丝由多节点 Verlet 质点链驱动，实时响应：
 *   1. 角色移动速度与急停/闪避/受击加速度惯性
 *   2. 头部骨骼俯仰摆动
 *   3. 场景实时天气风场（微风、暴雨阵风、极寒暴雪）
 *   4. 仙侠专属「灵气微浮力」（buoyancy）与独立相位湍流，呈现仙气飘飘的丝滑层次
 * - 支持 3 阶像素发丝着色（发根暗部、主发色、30% 处天使光环高光、1px 精细收尖）
 */

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/** 轻量 1px 整数像素线段（支持逐段收细宽度） */
function drawHairSeg(ctx, x0, y0, x1, y1, width, color) {
  ctx.fillStyle = color;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 1.35));
  const half = Math.floor(width * 0.5);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = Math.round(x0 + dx * t);
    const py = Math.round(y0 + dy * t);
    ctx.fillRect(px - half, py - half, width, width);
  }
}

class HairStrand {
  constructor(cfg, seedIndex = 0) {
    this.layer = cfg.layer || 'back'; // 'back' | 'front'
    this.offsetX = cfg.offsetX || 0;
    this.offsetY = cfg.offsetY || 0;
    this.nodesCount = cfg.nodes || 7;
    this.segLen = cfg.segLen || 2.8;
    this.baseWidth = cfg.width || 2;
    this.taperAt = cfg.taperAt ?? 0.55;
    this.gravity = cfg.gravity ?? 24;
    this.buoyancy = cfg.buoyancy ?? 0; // Positive values create ethereal Xianxia floating hair!
    this.stiffness = cfg.stiffness ?? 0.14; // Return tendency toward rest angle
    this.restDirX = cfg.restDirX ?? -0.25;
    this.restDirY = cfg.restDirY ?? 0.96;
    this.drag = cfg.drag ?? 0.89;
    this.windScale = cfg.windScale ?? 1.0;
    this.phase = seedIndex * 1.73 + (cfg.phase || 0);
    this.nodes = [];
    this.reset(0, 0);
  }

  reset(ax, ay) {
    this.nodes = Array.from({ length: this.nodesCount }, (_, i) => ({
      x: ax + this.restDirX * i * this.segLen,
      y: ay + this.restDirY * i * this.segLen,
      px: ax + this.restDirX * i * this.segLen,
      py: ay + this.restDirY * i * this.segLen,
    }));
  }

  step(dt, ax, ay, { vx = 0, vy = 0, windX = 0, windY = 0, facing = 1, time = 0 } = {}) {
    const safeDt = Math.min(0.032, Math.max(0.004, dt));
    const dt2 = safeDt * safeDt;
    const nodes = this.nodes;

    nodes[0].x = ax;
    nodes[0].y = ay;
    nodes[0].px = ax;
    nodes[0].py = ay;

    // Facing-normalized local airflow & inertia
    const localAirX = (windX * facing * 0.72 - vx * facing * 0.19) * this.windScale;
    const localAirY = (windY * 0.45 - vy * 0.12) * this.windScale + (this.gravity - this.buoyancy);

    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i];
      const nvx = (n.x - n.px) * this.drag;
      const nvy = (n.y - n.py) * this.drag;
      n.px = n.x;
      n.py = n.y;

      const frac = i / (nodes.length - 1);
      // Organic traveling wave along hair length (silky S-curve flutter)
      const waveFreq = 5.4 + this.buoyancy * 0.12;
      const waveAmp = (2.8 + Math.abs(localAirX) * 0.22 + this.buoyancy * 0.35) * (0.35 + frac * 0.9);
      const turbX = Math.sin(time * waveFreq - i * 0.85 + this.phase) * waveAmp;
      const turbY = Math.cos(time * (waveFreq * 0.7) - i * 0.65 + this.phase) * (waveAmp * 0.32);

      // Gentle stiffness pull toward natural drape direction (stronger near root)
      const rootBias = (1 - frac * 0.75) * this.stiffness * 36;
      const fx = localAirX + turbX + this.restDirX * rootBias;
      const fy = localAirY + turbY + this.restDirY * rootBias;

      n.x += nvx + fx * dt2 * 9.0;
      n.y += nvy + fy * dt2 * 9.0;
    }

    // Distance constraints (4 relaxation passes -> zero rubber-band stretching)
    for (let iter = 0; iter < 4; iter++) {
      nodes[0].x = ax;
      nodes[0].y = ay;
      for (let i = 1; i < nodes.length; i++) {
        const a = nodes[i - 1];
        const b = nodes[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const diff = (d - this.segLen) / d;
        if (i === 1) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          a.x += dx * diff * 0.3;
          a.y += dy * diff * 0.3;
          b.x -= dx * diff * 0.7;
          b.y -= dy * diff * 0.7;
        }
      }
    }
  }

  kick(ix, iy) {
    for (let i = 1; i < this.nodes.length; i++) {
      const w = i / this.nodes.length;
      this.nodes[i].px -= ix * w;
      this.nodes[i].py -= iy * w;
    }
  }

  render(ctx, originX, originY, palette, damageLevel = 0) {
    const nodes = this.nodes;
    const count = Math.max(2, nodes.length - (damageLevel >= 3 ? 2 : damageLevel >= 2 ? 1 : 0));
    for (let i = 0; i < count - 1; i++) {
      const frac = i / Math.max(1, count - 2);
      const a = nodes[i];
      const b = nodes[i + 1];
      const w = frac >= this.taperAt ? 1 : this.baseWidth;
      // 3-tone HD-2D hair shading: root dark -> specular sheen band around 25-42% -> midtone -> dark tip
      let col = palette.base;
      if (i === 0) col = palette.dark;
      else if (frac >= 0.2 && frac <= 0.42) col = palette.highlight;
      else if (frac > 0.82) col = palette.dark;
      drawHairSeg(ctx, originX + a.x, originY + a.y, originX + b.x, originY + b.y, w, col);
    }
  }
}

/**
 * 预设发型库（覆盖仙侠飘逸长发、都市背头/碎发、豪门大波浪、404 诡异垂发、BOSS 长鬃）
 */
export const HAIR_PRESETS = {
  // 仙侠主角：高束发冠 + 5 股及腰长发 + 双侧飘逸鬓发 + 灵气微浮力
  xianxia_immortal: {
    strands: [
      { layer: 'back', offsetX: -3, offsetY: -2, nodes: 11, segLen: 2.6, width: 2, taperAt: 0.65, gravity: 16, buoyancy: 10, stiffness: 0.08, restDirX: -0.45, restDirY: 0.88, windScale: 1.25 },
      { layer: 'back', offsetX: -2, offsetY: -3, nodes: 12, segLen: 2.7, width: 2, taperAt: 0.6, gravity: 15, buoyancy: 11, stiffness: 0.07, restDirX: -0.62, restDirY: 0.78, windScale: 1.35 },
      { layer: 'back', offsetX: -4, offsetY: -1, nodes: 10, segLen: 2.5, width: 2, taperAt: 0.55, gravity: 17, buoyancy: 9, stiffness: 0.09, restDirX: -0.3, restDirY: 0.95, windScale: 1.15 },
      { layer: 'back', offsetX: -1, offsetY: -4, nodes: 9, segLen: 2.5, width: 1, taperAt: 0.3, gravity: 12, buoyancy: 12, stiffness: 0.06, restDirX: -0.75, restDirY: 0.65, windScale: 1.45 },
      { layer: 'front', offsetX: -2, offsetY: 0, nodes: 6, segLen: 2.1, width: 1, taperAt: 0.4, gravity: 20, buoyancy: 4, stiffness: 0.16, restDirX: -0.15, restDirY: 0.98, windScale: 0.9 },
      { layer: 'front', offsetX: 3, offsetY: -2, nodes: 5, segLen: 1.9, width: 1, taperAt: 0.3, gravity: 22, buoyancy: 3, stiffness: 0.22, restDirX: 0.2, restDirY: 0.95, windScale: 0.8 },
    ],
  },
  // 仙侠邪宗主 BOSS：狂放银白长发瀑
  xianxia_boss: {
    strands: [
      { layer: 'back', offsetX: -4, offsetY: -3, nodes: 13, segLen: 2.9, width: 3, taperAt: 0.62, gravity: 15, buoyancy: 13, stiffness: 0.06, restDirX: -0.55, restDirY: 0.82, windScale: 1.4 },
      { layer: 'back', offsetX: -2, offsetY: -4, nodes: 14, segLen: 3.0, width: 2, taperAt: 0.58, gravity: 14, buoyancy: 14, stiffness: 0.05, restDirX: -0.72, restDirY: 0.68, windScale: 1.5 },
      { layer: 'back', offsetX: -5, offsetY: 0, nodes: 11, segLen: 2.7, width: 2, taperAt: 0.55, gravity: 17, buoyancy: 11, stiffness: 0.07, restDirX: -0.35, restDirY: 0.93, windScale: 1.25 },
      { layer: 'front', offsetX: -3, offsetY: 0, nodes: 7, segLen: 2.3, width: 2, taperAt: 0.45, gravity: 18, buoyancy: 6, stiffness: 0.14, restDirX: -0.2, restDirY: 0.97, windScale: 1.0 },
      { layer: 'front', offsetX: 3, offsetY: -2, nodes: 6, segLen: 2.1, width: 1, taperAt: 0.3, gravity: 20, buoyancy: 4, stiffness: 0.18, restDirX: 0.25, restDirY: 0.96, windScale: 0.9 },
    ],
  },
  // 都市战神主角：利落飘逸碎发 + 后颈发梢 + 额前微风刘海
  urban_swept: {
    strands: [
      { layer: 'back', offsetX: -4, offsetY: -2, nodes: 5, segLen: 2.2, width: 2, taperAt: 0.55, gravity: 26, buoyancy: 0, stiffness: 0.26, restDirX: -0.55, restDirY: 0.82, windScale: 0.95 },
      { layer: 'back', offsetX: -3, offsetY: -4, nodes: 5, segLen: 2.1, width: 2, taperAt: 0.5, gravity: 24, buoyancy: 0, stiffness: 0.28, restDirX: -0.7, restDirY: 0.7, windScale: 1.0 },
      { layer: 'front', offsetX: 3, offsetY: -3, nodes: 4, segLen: 1.7, width: 1, taperAt: 0.3, gravity: 28, buoyancy: 0, stiffness: 0.34, restDirX: 0.45, restDirY: 0.88, windScale: 0.75 },
      { layer: 'front', offsetX: -2, offsetY: -1, nodes: 4, segLen: 1.8, width: 1, taperAt: 0.3, gravity: 28, buoyancy: 0, stiffness: 0.3, restDirX: -0.1, restDirY: 0.99, windScale: 0.7 },
    ],
  },
  // 豪门贵妇 / 势利亲戚：复古波浪披肩卷发
  noble_waves: {
    strands: [
      { layer: 'back', offsetX: -4, offsetY: -1, nodes: 8, segLen: 2.3, width: 2, taperAt: 0.65, gravity: 25, buoyancy: 2, stiffness: 0.14, restDirX: -0.35, restDirY: 0.94, windScale: 1.0 },
      { layer: 'back', offsetX: -2, offsetY: -2, nodes: 9, segLen: 2.4, width: 2, taperAt: 0.6, gravity: 24, buoyancy: 2, stiffness: 0.12, restDirX: -0.5, restDirY: 0.86, windScale: 1.1 },
      { layer: 'front', offsetX: -1, offsetY: 0, nodes: 6, segLen: 2.0, width: 1, taperAt: 0.4, gravity: 26, buoyancy: 1, stiffness: 0.18, restDirX: -0.1, restDirY: 0.99, windScale: 0.85 },
    ],
  },
  // 404 规则怪谈 / 红衣厉影：垂落凌乱诡异长发
  horror_long: {
    strands: [
      { layer: 'back', offsetX: -4, offsetY: -2, nodes: 11, segLen: 2.5, width: 2, taperAt: 0.55, gravity: 22, buoyancy: 6, stiffness: 0.06, restDirX: -0.22, restDirY: 0.97, windScale: 1.2 },
      { layer: 'back', offsetX: -2, offsetY: -3, nodes: 12, segLen: 2.6, width: 2, taperAt: 0.5, gravity: 20, buoyancy: 7, stiffness: 0.05, restDirX: -0.4, restDirY: 0.91, windScale: 1.3 },
      { layer: 'front', offsetX: 2, offsetY: -2, nodes: 8, segLen: 2.1, width: 1, taperAt: 0.35, gravity: 24, buoyancy: 4, stiffness: 0.1, restDirX: 0.12, restDirY: 0.99, windScale: 1.05 },
      { layer: 'front', offsetX: -2, offsetY: -1, nodes: 9, segLen: 2.2, width: 1, taperAt: 0.4, gravity: 23, buoyancy: 5, stiffness: 0.09, restDirX: -0.12, restDirY: 0.99, windScale: 1.1 },
    ],
  },
  // 精干短发（保安、佣兵、末世主角）
  tactical_short: {
    strands: [
      { layer: 'back', offsetX: -4, offsetY: -2, nodes: 4, segLen: 1.9, width: 2, taperAt: 0.5, gravity: 30, buoyancy: 0, stiffness: 0.36, restDirX: -0.5, restDirY: 0.85, windScale: 0.65 },
      { layer: 'front', offsetX: 3, offsetY: -3, nodes: 3, segLen: 1.6, width: 1, taperAt: 0.3, gravity: 32, buoyancy: 0, stiffness: 0.42, restDirX: 0.4, restDirY: 0.9, windScale: 0.55 },
    ],
  },
};

function shadeHex(hex, factor) {
  if (!hex || hex[0] !== '#' || hex.length !== 7) return hex || '#1E293B';
  const r = clamp(Math.round(parseInt(hex.slice(1, 3), 16) * factor), 0, 255);
  const g = clamp(Math.round(parseInt(hex.slice(3, 5), 16) * factor), 0, 255);
  const b = clamp(Math.round(parseInt(hex.slice(5, 7), 16) * factor), 0, 255);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export class PixelHairSystem {
  constructor({ preset = 'urban_swept', color = '#1E293B', highlight = null, dark = null } = {}) {
    const def = HAIR_PRESETS[preset] || HAIR_PRESETS.urban_swept;
    this.preset = preset;
    this.palette = {
      base: color,
      highlight: highlight || shadeHex(color, 1.55),
      dark: dark || shadeHex(color, 0.58),
    };
    this.strands = def.strands.map((s, idx) => new HairStrand(s, idx));
    this.time = Math.random() * 10;
  }

  reset(headX, headY) {
    for (const s of this.strands) {
      s.reset(headX + s.offsetX, headY + s.offsetY);
    }
  }

  kick(ix, iy) {
    for (const s of this.strands) s.kick(ix, iy);
  }

  update(dt, headX, headY, env = {}) {
    this.time += dt;
    const opts = {
      vx: env.vx || 0,
      vy: env.vy || 0,
      windX: env.windX || 0,
      windY: env.windY || 0,
      facing: env.facing || 1,
      time: this.time,
    };
    for (const s of this.strands) {
      s.step(dt, headX + s.offsetX, headY + s.offsetY, opts);
    }
  }

  renderLayer(ctx, layer, originX, originY, damageLevel = 0, viewDir = 'down_side') {
    const isFront = viewDir === 'down';
    const isBack = viewDir === 'up';

    if (isBack) {
      // 背面视角：后发长丝在背部中央与双肩铺开成瀑布（对称镜像 + 中央主束），不绘制前脸刘海
      if (layer !== 'front') return; // 背面时发丝位于角色身体最外层（遮住后背）
      for (const s of this.strands) {
        if (s.layer !== 'back') continue;
        // Center-draping copy
        s.render(ctx, originX + 3, originY, this.palette, damageLevel);
        // Mirrored opposite-shoulder copy for lush symmetrical back-hair curtain
        const nodes = s.nodes;
        const count = Math.max(2, nodes.length - (damageLevel >= 3 ? 2 : damageLevel >= 2 ? 1 : 0));
        for (let i = 0; i < count - 1; i++) {
          const frac = i / Math.max(1, count - 2);
          const a = nodes[i];
          const b = nodes[i + 1];
          const w = frac >= s.taperAt ? 1 : s.baseWidth;
          let col = this.palette.base;
          if (i === 0) col = this.palette.dark;
          else if (frac >= 0.2 && frac <= 0.42) col = this.palette.highlight;
          else if (frac > 0.82) col = this.palette.dark;
          drawHairSeg(ctx, originX - a.x - 1, originY + a.y, originX - b.x - 1, originY + b.y, w, col);
        }
      }
      return;
    }

    if (isFront) {
      // 正面视角：后发在双肩后对称垂落，前发鬓角在左右脸颊对称垂落
      for (const s of this.strands) {
        if (s.layer !== layer) continue;
        s.render(ctx, originX, originY, this.palette, damageLevel);
        const nodes = s.nodes;
        const count = Math.max(2, nodes.length - (damageLevel >= 3 ? 2 : damageLevel >= 2 ? 1 : 0));
        for (let i = 0; i < count - 1; i++) {
          const frac = i / Math.max(1, count - 2);
          const a = nodes[i];
          const b = nodes[i + 1];
          const w = frac >= s.taperAt ? 1 : s.baseWidth;
          let col = this.palette.base;
          if (i === 0) col = this.palette.dark;
          else if (frac >= 0.2 && frac <= 0.42) col = this.palette.highlight;
          else if (frac > 0.82) col = this.palette.dark;
          drawHairSeg(ctx, originX - a.x, originY + a.y, originX - b.x, originY + b.y, w, col);
        }
      }
      return;
    }

    // 侧身 / 前斜3/4 / 后斜3/4
    for (const s of this.strands) {
      if (s.layer === layer) {
        s.render(ctx, originX, originY, this.palette, damageLevel);
      }
    }
  }
}
