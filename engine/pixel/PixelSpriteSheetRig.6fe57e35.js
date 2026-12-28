/**
 * PixelSpriteSheetRig — 逐帧像素主体 + 程序物理次级层（Celeste / Dead Cells / Katana ZERO 融合架构）
 *
 * 核心设计：
 * 1. 主体（体块、衣褶、透视、夸张涂抹帧 Smear Frame）采用高质量逐帧像素精灵图，
 *    通过 Dead Cells 式 Pose-to-Pose 离散非均匀帧时序（蓄力短帧 -> 爆发涂抹长定格 -> 利落收招）彻底消除火柴人木偶感。
 * 2. 次级动态层（仙气飘带 / 披风 / 围巾）保留实时 Verlet 物理绳链，挂接在逐帧角色肩颈锚点，
 *    对移动速度、场景风向、闪避与连招爆发做出真实惯性甩动反馈。
 * 3. 与 PixelRigInstance 保持 100% 接口兼容（update / render / triggerAction / applyBattleDamage），
 *    任何主角、精英怪或 BOSS 均可无缝接入并热扩展。
 */

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/** Lightweight Verlet silk ribbon strip anchored to sprite local coordinates */
class HybridRibbonStrip {
  constructor(cfg = {}, idx = 0) {
    this.layer = cfg.layer || 'back';
    this.offsetX = cfg.offsetX || -8;
    this.offsetY = cfg.offsetY || -54;
    this.color = cfg.color || '#38BDF8';
    this.trimColor = cfg.trimColor || '#FFFFFF';
    this.width = cfg.width || 3;
    this.segLen = cfg.segLen || 6.5;
    this.nodeCount = cfg.nodes || 8;
    this.gravity = cfg.gravity ?? 8;
    this.buoyancy = cfg.buoyancy ?? 18;
    this.drag = cfg.drag ?? 0.9;
    this.phase = idx * 2.1 + (cfg.phase || 0);
    this.time = Math.random() * 6;
    this.nodes = Array.from({ length: this.nodeCount }, (_, i) => ({
      x: this.offsetX - i * this.segLen * 0.45,
      y: this.offsetY + i * this.segLen * 0.72,
      px: this.offsetX - i * this.segLen * 0.45,
      py: this.offsetY + i * this.segLen * 0.72,
    }));
  }

  step(dt, ax, ay, velX, velY, windX, windY, facing) {
    const safeDt = Math.min(0.032, Math.max(0.004, dt));
    const dt2 = safeDt * safeDt;
    this.time += safeDt;
    const nodes = this.nodes;
    nodes[0].x = ax;
    nodes[0].y = ay;
    nodes[0].px = ax;
    nodes[0].py = ay;

    const localWindX = windX * facing * 0.85 - velX * facing * 0.32;
    const localWindY = windY * 0.5 - velY * 0.16 + (this.gravity - this.buoyancy);

    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i];
      const vx = (n.x - n.px) * this.drag;
      const vy = (n.y - n.py) * this.drag;
      n.px = n.x;
      n.py = n.y;
      const frac = i / (nodes.length - 1);
      const flutter = Math.sin(this.time * 6.8 - i * 0.85 + this.phase) * (8 + Math.abs(localWindX) * 0.18 + this.buoyancy * 0.5) * (0.35 + frac);
      const lift = Math.cos(this.time * 4.5 - i * 0.65 + this.phase) * this.buoyancy * 0.55;
      n.x += vx + (localWindX + flutter) * dt2 * 10.5;
      n.y += vy + (localWindY + lift) * dt2 * 10.5;
    }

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
      this.nodes[i].px -= ix * (i / this.nodes.length);
      this.nodes[i].py -= iy * (i / this.nodes.length);
    }
  }

  render(ctx) {
    const nodes = this.nodes;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Dark 1px pixel-style outline behind silk ribbon
    ctx.strokeStyle = 'rgba(9, 13, 22, 0.78)';
    ctx.lineWidth = this.width + 2;
    ctx.beginPath();
    ctx.moveTo(Math.round(nodes[0].x), Math.round(nodes[0].y));
    for (let i = 1; i < nodes.length; i++) ctx.lineTo(Math.round(nodes[i].x), Math.round(nodes[i].y));
    ctx.stroke();

    // Main translucent ethereal ribbon body
    ctx.strokeStyle = this.color;
    ctx.lineWidth = this.width;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.moveTo(Math.round(nodes[0].x), Math.round(nodes[0].y));
    for (let i = 1; i < nodes.length; i++) ctx.lineTo(Math.round(nodes[i].x), Math.round(nodes[i].y));
    ctx.stroke();

    // Bright glowing tip accent
    if (nodes.length >= 3) {
      ctx.strokeStyle = this.trimColor;
      ctx.lineWidth = Math.max(1, this.width - 1);
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.moveTo(Math.round(nodes[nodes.length - 3].x), Math.round(nodes[nodes.length - 3].y));
      ctx.lineTo(Math.round(nodes[nodes.length - 2].x), Math.round(nodes[nodes.length - 2].y));
      ctx.lineTo(Math.round(nodes[nodes.length - 1].x), Math.round(nodes[nodes.length - 1].y));
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * Default 4x4 (16-frame) HD-2D Action Sprite Sheet layout:
 * Row 0 (0..3): Idle (breathing + natural blink)
 * Row 1 (4..7): Run (4-frame athletic sprint)
 * Row 2 (8..11): Attack 1 (8=windup, 9=horizontal smear) & Attack 2 (10=crouch windup, 11=rising uppercut smear)
 * Row 3 (12..15): Attack 3 (12=airborne leap windup, 13=spinning whirlwind smear), 14=dash, 15=hurt
 */
export const DEFAULT_16_CLIPS = {
  idle: {
    loop: true,
    steps: [
      { frame: 0, dur: 0.24 },
      { frame: 1, dur: 0.14 }, // crisp natural blink
      { frame: 2, dur: 0.24 },
      { frame: 3, dur: 0.22 },
    ],
  },
  run: {
    loop: true,
    steps: [
      { frame: 4, dur: 0.085 },
      { frame: 5, dur: 0.085 },
      { frame: 6, dur: 0.085 },
      { frame: 7, dur: 0.085 },
    ],
  },
  // Dead Cells / Katana ZERO uneven Pose-to-Pose timing: short coiled anticipation -> explosive smear apex hold -> crisp recovery
  attack1: {
    loop: false,
    steps: [
      { frame: 8, dur: 0.06, sx: 0.92, sy: 1.07 },
      { frame: 9, dur: 0.22, sx: 1.1, sy: 0.94 },
      { frame: 0, dur: 0.08, sx: 1.0, sy: 1.0 },
    ],
  },
  attack2: {
    loop: false,
    steps: [
      { frame: 10, dur: 0.06, sx: 1.08, sy: 0.9 },
      { frame: 11, dur: 0.23, sx: 0.94, sy: 1.1 },
      { frame: 0, dur: 0.08, sx: 1.0, sy: 1.0 },
    ],
  },
  attack3: {
    loop: false,
    steps: [
      { frame: 12, dur: 0.085, sx: 0.92, sy: 1.1 },
      { frame: 13, dur: 0.30, sx: 1.12, sy: 0.95 },
      { frame: 9, dur: 0.095, sx: 1.02, sy: 0.98 },
    ],
  },
  parry: {
    loop: false,
    steps: [
      { frame: 12, dur: 0.07, sx: 0.94, sy: 1.08 },
      { frame: 13, dur: 0.23, sx: 1.1, sy: 0.94 },
      { frame: 0, dur: 0.06, sx: 1.0, sy: 1.0 },
    ],
  },
  ult: {
    loop: false,
    steps: [
      { frame: 12, dur: 0.24, sx: 0.95, sy: 1.12 },
      { frame: 13, dur: 0.48, sx: 1.14, sy: 0.95 },
      { frame: 11, dur: 0.18, sx: 1.04, sy: 1.04 },
    ],
  },
  dash: {
    loop: false,
    steps: [
      { frame: 14, dur: 0.22, sx: 1.12, sy: 0.92 },
    ],
  },
  hurt: {
    loop: false,
    steps: [
      { frame: 15, dur: 0.28, sx: 0.92, sy: 1.06 },
    ],
  },
  victory: {
    loop: false,
    steps: [
      { frame: 12, dur: 0.35, sx: 1.0, sy: 1.04 },
      { frame: 0, dur: 0.6, sx: 1.0, sy: 1.0 },
    ],
  },
  death: {
    loop: false,
    steps: [
      { frame: 15, dur: 0.7, sx: 1.0, sy: 0.95 },
    ],
  },
};

const SHEET_CACHE = new Map();

function loadSheetCached(src) {
  if (SHEET_CACHE.has(src)) return SHEET_CACHE.get(src);
  const entry = { img: new Image(), ready: false, flashCanvas: null };
  entry.img.onload = () => {
    entry.ready = true;
    // Pre-bake white silhouette sprite sheet once for zero-cost crisp hit-flash & dash afterimages!
    const fc = document.createElement('canvas');
    fc.width = entry.img.naturalWidth || entry.img.width;
    fc.height = entry.img.naturalHeight || entry.img.height;
    const fctx = fc.getContext('2d');
    fctx.drawImage(entry.img, 0, 0);
    fctx.globalCompositeOperation = 'source-in';
    fctx.fillStyle = '#FFFFFF';
    fctx.fillRect(0, 0, fc.width, fc.height);
    entry.flashCanvas = fc;
  };
  entry.img.src = src;
  SHEET_CACHE.set(src, entry);
  return entry;
}

export class PixelSpriteSheetRig {
  constructor(cfg = {}) {
    this.src = cfg.src;
    this.cols = cfg.cols || 4;
    this.rows = cfg.rows || 4;
    this.cellW = cfg.cellW || 128;
    this.cellH = cfg.cellH || 128;
    this.drawSize = cfg.drawSize || 126; // Matches ~96px tall hero inside HD-2D arena
    this.footAnchorRatio = cfg.footAnchorRatio ?? 0.92;
    this.clips = { ...DEFAULT_16_CLIPS, ...(cfg.clips || {}) };
    this.fallbackRig = cfg.fallbackRig || null;

    this.sheet = loadSheetCached(this.src);
    this.action = 'idle';
    this.actionTimer = 0;
    this.actionDuration = 0;
    this.loopTime = 0;
    this.curFrame = 0;
    this.curSx = 1.0;
    this.curSy = 1.0;
    this.lastDamageThreshold = 1.0;
    this.headgearLabel = cfg.headgearLabel || '玉冠震裂!';
    this.debrisColor = cfg.debrisColor || '#38BDF8';
    this.debrisTrim = cfg.debrisTrim || '#FACC15';

    // Hybrid Procedural Verlet Secondary Ribbons (Celeste-style!)
    this.ribbons = (cfg.ribbons || []).map((r, i) => new HybridRibbonStrip(r, i));
  }

  triggerAction(actionName, duration = null) {
    const clip = this.clips[actionName];
    if (!clip) return;
    this.action = actionName;
    this.actionTimer = 0;
    const naturalDur = clip.steps.reduce((s, st) => s + st.dur, 0);
    this.actionDuration = duration || naturalDur;

    // Kick procedural ribbons on explosive actions!
    if (actionName === 'attack3' || actionName === 'ult' || actionName === 'dash') {
      for (const r of this.ribbons) r.kick(-9.5, -3.5);
    } else if (actionName === 'attack1' || actionName === 'attack2' || actionName === 'parry') {
      for (const r of this.ribbons) r.kick(-5.5, -1.8);
    }
    this.fallbackRig?.triggerAction(actionName, duration);
  }

  applyBattleDamage(hpRatio, { isCrit = false, fromDir = 1 } = {}) {
    const spawned = [];
    const thresholds = [0.75, 0.5, 0.25];
    for (const th of thresholds) {
      if (hpRatio <= th && this.lastDamageThreshold > th) {
        this.lastDamageThreshold = th;
        for (const r of this.ribbons) r.kick(-fromDir * 8, -3.5);
        spawned.push({
          kind: th === 0.5 ? 'topknot' : 'cloth_scrap',
          color: this.debrisColor,
          trim: this.debrisTrim,
          label: th === 0.5 ? this.headgearLabel : null,
        });
      }
    }
    return spawned;
  }

  update(dt, { vx = 0, vy = 0, aimAngle = null, facing = 1, windX = 0, windY = 0, hurt = false, dashing = false, ult = false } = {}) {
    this.fallbackRig?.update(dt, { vx, vy, aimAngle, facing, windX, windY, hurt, dashing, ult });

    const speed = Math.hypot(vx, vy);
    const curClip = this.clips[this.action] || this.clips.idle;

    if (!curClip.loop) {
      this.actionTimer += dt;
      if (this.actionTimer >= this.actionDuration) {
        this.action = speed > 18 ? 'run' : 'idle';
        this.actionTimer = 0;
      }
    } else {
      if (hurt) {
        this.triggerAction('hurt', 0.26);
      } else if (dashing) {
        this.triggerAction('dash', 0.2);
      } else if (ult) {
        this.triggerAction('ult', 0.85);
      } else {
        this.action = speed > 18 ? 'run' : 'idle';
        this.loopTime += dt;
      }
    }

    // Sample stepped Pose-to-Pose frame (NO floaty interpolation!)
    const activeClip = this.clips[this.action] || this.clips.idle;
    const totalDur = activeClip.steps.reduce((s, st) => s + st.dur, 0) || 0.4;
    let t = activeClip.loop
      ? (this.loopTime % totalDur)
      : clamp((this.actionTimer / Math.max(0.01, this.actionDuration)) * totalDur, 0, totalDur - 0.0001);

    let chosen = activeClip.steps[activeClip.steps.length - 1];
    for (const st of activeClip.steps) {
      if (t < st.dur) {
        chosen = st;
        break;
      }
      t -= st.dur;
    }
    this.curFrame = chosen.frame;
    // Snappy micro squash-and-stretch settle
    this.curSx += ((chosen.sx ?? 1.0) - this.curSx) * Math.min(1, dt * 24);
    this.curSy += ((chosen.sy ?? 1.0) - this.curSy) * Math.min(1, dt * 24);

    // Step hybrid Verlet silk ribbons anchored to shoulder/neck!
    const bobY = this.action === 'run' ? -3 : this.action === 'attack3' ? -10 : 0;
    for (const r of this.ribbons) {
      r.step(dt, r.offsetX, r.offsetY + bobY, vx, vy, windX, windY, facing);
    }
  }

  render(ctx, wx, wy, { facing = 1, hitFlash = false, scaleMult = 1.0, isFever = false } = {}) {
    if (!this.sheet.ready) {
      this.fallbackRig?.render(ctx, wx, wy, { facing, hitFlash, scaleMult, isFever });
      return;
    }

    const col = this.curFrame % this.cols;
    const row = Math.floor(this.curFrame / this.cols);
    const sx = col * this.cellW;
    const sy = row * this.cellH;
    const drawW = Math.round(this.drawSize * scaleMult * this.curSx);
    const drawH = Math.round(this.drawSize * scaleMult * this.curSy);
    const dx = -Math.round(drawW * 0.5);
    const dy = -Math.round(drawH * this.footAnchorRatio);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(wx), Math.round(wy));
    ctx.scale(facing >= 0 ? 1 : -1, 1);

    // 1. Back Verlet Ethereal Ribbons (Celeste-style live physics layer behind sprite!)
    for (const r of this.ribbons) {
      if (r.layer === 'back') r.render(ctx);
    }

    // 2. Fever Golden Aura Halo when Rage == 100%
    if (isFever && !hitFlash) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.28;
      ctx.drawImage(this.sheet.flashCanvas || this.sheet.img, sx, sy, this.cellW, this.cellH, dx - 3, dy - 3, drawW + 6, drawH + 6);
      ctx.restore();
    }

    // 3. Crisp Hand-Crafted HD-2D Frame-by-Frame Sprite!
    const sourceImg = hitFlash && this.sheet.flashCanvas ? this.sheet.flashCanvas : this.sheet.img;
    ctx.drawImage(sourceImg, sx, sy, this.cellW, this.cellH, dx, dy, drawW, drawH);

    // 4. Front Verlet Ethereal Ribbons
    for (const r of this.ribbons) {
      if (r.layer === 'front') r.render(ctx);
    }

    ctx.restore();
  }
}
