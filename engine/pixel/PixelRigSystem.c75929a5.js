/**
 * PixelRigSystem (V4 — 全身14骨层级联动 + 7头身修长英雄比例 + 可扩展高矮胖瘦体型 + 剧本/BOSS专属动作包)
 *
 * 借鉴开源 2D 骨骼项目 OpenBone / Rigby2D / Rain World 的核心运动学管线：
 * 1. 真实层级骨骼前向运动学（FK Chain）：
 *    骨盆(pelvis) → 腰部(waist) → 胸廓/背部(chest) → 独立双肩(shoulderL/R) → 脖子(neck) → 头部(head)
 *    + 双段臂肘与双段长腿膝盖，所有部位在跑步、蓄力、挥砍、大笑、抽搐时产生连贯 S 型脊柱波浪联动。
 * 2. 7 头身黄金比例与 112x112（常规）/ 144x144（BOSS）高密度像素缓冲：
 *    主角腿长大幅拉长（30px 长腿 vs 17px 躯干），高腰分衩长袍露出修长步伐，彻底告别短腿感。
 * 3. 可扩展体型系统（PixelBodyArchetypes）：
 *    支持修长主角、纤瘦敏捷、矮壮敦实、高大肥胖大肚腩、高瘦长颈诡异、巨型压迫 BOSS 六大体型与动态注册。
 * 4. 可扩展剧本与 BOSS 专属动作包（ACTION_PACKS）：
 *    不同短剧主角与 BOSS 自动绑定专属待机/步态/招式/大招动作，支持外部动态扩展。
 */

import { PixelHairSystem } from './PixelHairSystem.56aa0bd9.js';
import { PixelAnimationController } from './PixelAnimationLibrary.059057e3.js';
import { resolveBodyArchetype } from './PixelBodyArchetypes.4b2a2000.js';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hash2d(x, y, seed) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function shadeHex(hex, factor) {
  if (!hex || hex[0] !== '#' || hex.length !== 7) return hex || '#1E293B';
  const r = clamp(Math.round(parseInt(hex.slice(1, 3), 16) * factor), 0, 255);
  const g = clamp(Math.round(parseInt(hex.slice(3, 5), 16) * factor), 0, 255);
  const b = clamp(Math.round(parseInt(hex.slice(5, 7), 16) * factor), 0, 255);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

/** Multi-node Verlet physics cloth / celestial silk ribbon strip */
class VerletClothStrip {
  constructor(cfg, idx = 0) {
    this.id = cfg.id || 'cape';
    this.layer = cfg.layer || 'back';
    this.anchor = cfg.anchor || 'neck';
    this.offsetX = cfg.offsetX || 0;
    this.offsetY = cfg.offsetY || 0;
    this.color = cfg.color || '#E11D48';
    this.trimColor = cfg.trimColor || '#FACC15';
    this.width = cfg.width || 4;
    this.segLen = cfg.segLen || 4.0;
    this.nodeCount = cfg.nodes || 7;
    this.gravity = cfg.gravity ?? 26;
    this.buoyancy = cfg.buoyancy ?? 0;
    this.drag = cfg.drag ?? 0.9;
    this.zone = cfg.zone || 'outerwear';
    this.phase = idx * 1.9 + (cfg.phase || 0);
    this.time = Math.random() * 6;
    this.nodes = Array.from({ length: this.nodeCount }, (_, i) => ({
      x: 0,
      y: i * this.segLen,
      px: 0,
      py: i * this.segLen,
    }));
  }

  reset(ax, ay) {
    for (let i = 0; i < this.nodes.length; i++) {
      this.nodes[i].x = ax - i * this.segLen * 0.25;
      this.nodes[i].y = ay + i * this.segLen * 0.92;
      this.nodes[i].px = this.nodes[i].x;
      this.nodes[i].py = this.nodes[i].y;
    }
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

    const localWindX = (windX * facing * 0.65 - velX * facing * 0.22);
    const localWindY = (windY * 0.45 - velY * 0.14) + (this.gravity - this.buoyancy);

    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i];
      const vx = (n.x - n.px) * this.drag;
      const vy = (n.y - n.py) * this.drag;
      n.px = n.x;
      n.py = n.y;
      const frac = i / (nodes.length - 1);
      const flutter = Math.sin(this.time * 6.2 - i * 0.9 + this.phase) * (5 + Math.abs(localWindX) * 0.2 + this.buoyancy * 0.45) * (0.3 + frac);
      const lift = this.buoyancy > 0 ? Math.cos(this.time * 4.2 - i * 0.7 + this.phase) * this.buoyancy * 0.55 : 0;
      n.x += vx + (localWindX + flutter) * dt2 * 9.2;
      n.y += vy + (localWindY + lift) * dt2 * 9.2;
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
          a.x += dx * diff * 0.32;
          a.y += dy * diff * 0.32;
          b.x -= dx * diff * 0.68;
          b.y -= dy * diff * 0.68;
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
}

/** High-density offscreen integer pixel rasterizer buffers (112x112 standard, 144x144 boss) */
const RASTER_POOL = {
  std: null,
  boss: null,
};

function getRasterBuffer(isLarge) {
  const key = isLarge ? 'boss' : 'std';
  if (!RASTER_POOL[key]) {
    const size = isLarge ? 144 : 112;
    const raw = document.createElement('canvas');
    raw.width = size;
    raw.height = size;
    const out = document.createElement('canvas');
    out.width = size;
    out.height = size;
    RASTER_POOL[key] = {
      size,
      raw,
      rctx: raw.getContext('2d', { willReadFrequently: true }),
      out,
      octx: out.getContext('2d'),
    };
  }
  return RASTER_POOL[key];
}

function pxSeg(ctx, x0, y0, x1, y1, thickness, color) {
  ctx.fillStyle = color;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 1.4));
  const half = Math.floor(thickness * 0.5);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    ctx.fillRect(Math.round(x0 + dx * t) - half, Math.round(y0 + dy * t) - half, thickness, thickness);
  }
}

function pxTornRect(ctx, x, y, w, h, color, tearLevel = 0, seed = 1, underColor = '#F1C27D') {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const iw = Math.max(1, Math.round(w));
  const ih = Math.max(1, Math.round(h));
  if (tearLevel <= 0) {
    ctx.fillStyle = color;
    ctx.fillRect(ix, iy, iw, ih);
    return;
  }
  const tearProb = tearLevel === 1 ? 0.14 : tearLevel === 2 ? 0.34 : 0.58;
  for (let py = 0; py < ih; py++) {
    for (let px = 0; px < iw; px++) {
      const n = hash2d(px + ix, py + iy, seed);
      if (n < tearProb) {
        ctx.fillStyle = n < tearProb * 0.45 ? '#1E293B' : underColor;
        ctx.fillRect(ix + px, iy + py, 1, 1);
      } else {
        ctx.fillStyle = color;
        ctx.fillRect(ix + px, iy + py, 1, 1);
      }
    }
  }
}

/**
 * PixelRigInstance (V4 Hierarchical 14-Bone Full-Body Articulated Pixel Rig)
 */
export class PixelRigInstance {
  constructor(wardrobe = {}) {
    const bodyType = wardrobe.bodyType || (wardrobe.isLarge ? 'boss_colossus' : 'hero_slender');
    const body = resolveBodyArchetype(bodyType, wardrobe);

    this.wardrobe = {
      ...body,
      bodyType,
      actionPack: wardrobe.actionPack || 'core',
      skin: wardrobe.skin || '#F5C9A6',
      skinShadow: shadeHex(wardrobe.skin || '#F5C9A6', 0.8),
      hair: wardrobe.hair || '#1E293B',
      hairPreset: wardrobe.hairPreset || 'urban_swept',
      hairHighlight: wardrobe.hairHighlight || null,
      torso: wardrobe.torso || '#0F172A',
      torsoShadow: shadeHex(wardrobe.torso || '#0F172A', 0.72),
      torsoLight: shadeHex(wardrobe.torso || '#0F172A', 1.24),
      innerShirt: wardrobe.innerShirt || '#E2E8F0',
      torsoTrim: wardrobe.torsoTrim || '#FACC15',
      pants: wardrobe.pants || '#1E293B',
      boots: wardrobe.boots || '#090D16',
      sleeve: wardrobe.sleeve || wardrobe.torso || '#1E293B',
      wideSleeve: Boolean(wardrobe.wideSleeve),
      robeSkirt: wardrobe.robeSkirt || null,
      pauldron: wardrobe.pauldron || null,
      headgear: wardrobe.headgear || 'none',
      headgearColor: wardrobe.headgearColor || '#FACC15',
      weapon: wardrobe.weapon || 'palm',
      weaponColor: wardrobe.weaponColor || '#38BDF8',
      eyeColor: wardrobe.eyeColor || '#090D16',
      rimColor: wardrobe.rimColor || 'rgba(255, 245, 214, 0.45)',
      seed: wardrobe.seed || Math.floor(Math.random() * 999),
      cloths: wardrobe.cloths || [],
    };

    // 5 Independent Local Battle-Damage Zones
    this.damage = {
      headgear: 0,
      outerwear: 0,
      torso: 0,
      leftArm: 0,
      rightArm: 0,
    };
    this.lastDamageThreshold = 1.0;

    // Hierarchical Spring-Damper Animation Controller with Drama/BOSS Action Pack!
    this.anim = new PixelAnimationController({
      actionPack: this.wardrobe.actionPack,
      gaitWeight: this.wardrobe.gaitWeight,
      postureSlouch: this.wardrobe.postureSlouch,
    });

    // Dedicated 2D Physics Hair System
    this.hair = new PixelHairSystem({
      preset: this.wardrobe.hairPreset,
      color: this.wardrobe.hair,
      highlight: this.wardrobe.hairHighlight,
    });
    this.hair.reset(0, -this.wardrobe.bodyH - this.wardrobe.neckLen - 6);

    // Verlet Cloth Strips
    this.cloths = (this.wardrobe.cloths || []).map((c, idx) => new VerletClothStrip(c, idx));
    for (const c of this.cloths) c.reset(0, -this.wardrobe.bodyH + 2);
  }

  get pose() {
    return this.anim.pose;
  }

  get viewDir() {
    return this.anim.viewDir;
  }

  get action() {
    return this.anim.action;
  }

  triggerAction(actionName, duration = null) {
    this.anim.triggerAction(actionName, duration);
    if (actionName === 'attack3' || actionName === 'ult' || actionName === 'dash') {
      for (const c of this.cloths) c.kick(-6.0, -2.4);
      this.hair.kick(-5.8, -2.0);
    } else if (actionName === 'attack1' || actionName === 'attack2' || actionName === 'parry') {
      for (const c of this.cloths) c.kick(-3.4, -1.0);
      this.hair.kick(-3.2, -1.0);
    }
  }

  applyBattleDamage(hpRatio, { isCrit = false, fromDir = 1 } = {}) {
    const spawnedDebris = [];
    const thresholds = [0.75, 0.5, 0.25];
    let triggers = 0;
    for (const th of thresholds) {
      if (hpRatio <= th && this.lastDamageThreshold > th) {
        this.lastDamageThreshold = th;
        triggers += 1;
      }
    }
    if (isCrit && Math.random() < 0.35) triggers = Math.max(triggers, 1);

    const zones = ['headgear', 'outerwear', 'torso', 'leftArm', 'rightArm'];
    for (let t = 0; t < triggers; t++) {
      const avail = zones.filter((z) => this.damage[z] < 3);
      if (!avail.length) break;
      const zone = isCrit && this.damage.headgear < 3 && Math.random() < 0.45
        ? 'headgear'
        : avail[Math.floor(Math.random() * avail.length)];
      this.damage[zone] += 1;

      for (const c of this.cloths) c.kick(-fromDir * 6.0, -3.0);
      this.hair.kick(-fromDir * 5.8, -2.6);

      if (zone === 'headgear' && this.damage.headgear === 2 && this.wardrobe.headgear !== 'none') {
        this.damage.headgear = 3;
        spawnedDebris.push({
          kind: this.wardrobe.headgear,
          color: this.wardrobe.headgearColor,
          trim: this.wardrobe.torsoTrim,
          label: this.wardrobe.headgear === 'crown' ? '皇冠崩飞!' : this.wardrobe.headgear === 'glasses' ? '墨镜震碎!' : this.wardrobe.headgear === 'topknot' ? '玉冠震裂!' : '破甲!',
        });
      } else if (zone === 'outerwear' && this.damage.outerwear >= 2) {
        spawnedDebris.push({
          kind: 'cloth_scrap',
          color: this.cloths[0]?.color || this.wardrobe.torso,
          trim: this.wardrobe.torsoTrim,
        });
      } else if ((zone === 'leftArm' || zone === 'rightArm') && this.damage[zone] === 2 && this.wardrobe.pauldron) {
        this.damage[zone] = 3;
        spawnedDebris.push({
          kind: 'pauldron',
          color: this.wardrobe.pauldron,
          trim: this.wardrobe.torsoTrim,
        });
      }
    }
    return spawnedDebris;
  }

  /**
   * Solve the 14-bone hierarchical FK skeleton in local pixel space relative to (cx, footY).
   * Pelvis -> Waist -> Chest -> Shoulders L/R + Neck -> Head!
   */
  _solveSkeleton(cx, footY, viewDir) {
    const w = this.wardrobe;
    const p = this.anim.pose;
    const isFrontBack = viewDir === 'down' || viewDir === 'up';
    const isSide = viewDir === 'side';

    const legTotal = w.thighLen + w.shinLen;
    const pelvisX = cx + (isFrontBack ? Math.round(p.pelvisShift * 0.65) : Math.round(p.pelvisShift));
    const pelvisY = footY - legTotal + Math.round(p.pelvisY);

    // Spine chain angles: in Front/Back views, lateral sway comes from pelvisTilt & waistTwist;
    // in Side / 3-4 views, forward/back lean comes from waistBend & chestPitch!
    const waistAng = isFrontBack ? p.pelvisTilt * 0.9 + p.waistTwist * 0.25 : p.waistBend;
    const chestAng = isFrontBack ? waistAng + p.chestTwist * 0.22 : waistAng + p.chestPitch;
    const neckAng = isFrontBack ? chestAng + p.neckTilt * 1.1 : chestAng + p.neckPitch;

    const waistX = pelvisX + Math.sin(waistAng) * w.lowerBackH;
    const waistY = pelvisY - Math.cos(waistAng) * w.lowerBackH;

    const chestX = waistX + Math.sin(chestAng) * w.chestH;
    const chestY = waistY - Math.cos(chestAng) * w.chestH;

    const neckBaseX = chestX;
    const neckBaseY = chestY;
    const neckTopX = neckBaseX + Math.sin(neckAng) * w.neckLen;
    const neckTopY = neckBaseY - Math.cos(neckAng) * w.neckLen;

    const headAng = isFrontBack ? neckAng + p.neckTilt * 0.45 : neckAng + p.headPitch * 0.65;
    const headX = Math.round(neckTopX + Math.sin(headAng) * (w.headH * 0.42));
    const headY = Math.round(neckTopY - Math.cos(headAng) * (w.headH * 0.45));

    // Effective widths adapt cleanly by viewing angle + breathing chest expansion
    const widthScale = isSide ? 0.68 : isFrontBack ? 1.04 : 0.92;
    const effShoulderW = Math.max(10, Math.round((w.shoulderW + p.chestExpand * 1.4) * widthScale));
    const effWaistW = Math.max(7, Math.round(w.waistW * widthScale));
    const effHipW = Math.max(8, Math.round(w.hipW * widthScale));

    // Independent Left & Right Shoulder joints (with shrug Y & reach X + chestTwist depth!)
    const twistShift = isFrontBack ? 0 : p.chestTwist * 2.4;
    const shLX = Math.round(chestX - effShoulderW * (isFrontBack ? 0.52 : 0.42) - twistShift + (isFrontBack ? 0 : p.shoulderLReach));
    const shLY = Math.round(chestY + 2 - p.shoulderLShrug * 2.4 + (isFrontBack ? p.pelvisTilt * 2.5 : 0));

    const shRX = Math.round(chestX + effShoulderW * (isFrontBack ? 0.52 : 0.38) + twistShift + (isFrontBack ? 0 : p.shoulderRReach));
    const shRY = Math.round(chestY + 2 - p.shoulderRShrug * 2.4 - (isFrontBack ? p.pelvisTilt * 2.5 : 0));

    return {
      pelvisX: Math.round(pelvisX),
      pelvisY: Math.round(pelvisY),
      waistX: Math.round(waistX),
      waistY: Math.round(waistY),
      chestX: Math.round(chestX),
      chestY: Math.round(chestY),
      neckBaseX: Math.round(neckBaseX),
      neckBaseY: Math.round(neckBaseY),
      neckTopX: Math.round(neckTopX),
      neckTopY: Math.round(neckTopY),
      headX,
      headY,
      shLX,
      shLY,
      shRX,
      shRY,
      effShoulderW,
      effWaistW,
      effHipW,
      waistAng,
      chestAng,
      neckAng,
    };
  }

  update(dt, { vx = 0, vy = 0, aimAngle = null, facing = 1, windX = 0, windY = 0, windup = 0, hurt = false, dashing = false, ult = false } = {}) {
    const animOut = this.anim.update(dt, {
      vx,
      vy,
      aimAngle,
      facing,
      windup,
      hurt,
      dashing,
      ult,
    });

    if (animOut.hairKick) {
      this.hair.kick(animOut.hairKick.x, animOut.hairKick.y);
      for (const c of this.cloths) c.kick(animOut.hairKick.x * 0.7, animOut.hairKick.y * 0.7);
    }

    const sk = this._solveSkeleton(0, this.wardrobe.thighLen + this.wardrobe.shinLen, animOut.viewDir);
    const isFrontBack = animOut.viewDir === 'down' || animOut.viewDir === 'up';
    const physFacing = isFrontBack ? 1 : facing;

    // Step 2D Physics Hair anchored directly to the animated hierarchical head bone!
    this.hair.update(dt, sk.headX - sk.pelvisX, sk.headY - sk.pelvisY, {
      vx,
      vy,
      windX,
      windY,
      facing: physFacing,
    });

    // Step Verlet Cloth Strips anchored to hierarchical chest/waist/shoulder/head bones!
    for (const c of this.cloths) {
      let ax = (sk.chestX - sk.pelvisX) - (isFrontBack ? 0 : 2) + c.offsetX;
      let ay = (sk.chestY - sk.pelvisY) + 2 + c.offsetY;
      if (c.anchor === 'waist') {
        ax = (sk.waistX - sk.pelvisX) + c.offsetX;
        ay = (sk.waistY - sk.pelvisY) + 2 + c.offsetY;
      } else if (c.anchor === 'head') {
        ax = (sk.headX - sk.pelvisX) - (isFrontBack ? 0 : 2) + c.offsetX;
        ay = (sk.headY - sk.pelvisY) - 2 + c.offsetY;
      } else if (c.anchor === 'shoulderL') {
        ax = (sk.shLX - sk.pelvisX) + c.offsetX;
        ay = (sk.shLY - sk.pelvisY) + c.offsetY;
      }
      c.step(dt, ax, ay, vx, vy, windX, windY, physFacing);
    }
  }

  render(ctx, wx, wy, { facing = 1, hitFlash = false, scaleMult = 1.0, isFever = false, viewDirOverride = null } = {}) {
    const w = this.wardrobe;
    const p = this.anim.pose;
    const viewDir = viewDirOverride || this.anim.viewDir || 'down_side';
    const isFront = viewDir === 'down';
    const isBack = viewDir === 'up';
    const isFrontBack = isFront || isBack;
    const isBackSide = viewDir === 'up_side';
    const isSide = viewDir === 'side';

    const buf = getRasterBuffer(w.isLarge);
    const size = buf.size;
    const rctx = buf.rctx;
    const octx = buf.octx;

    rctx.clearRect(0, 0, size, size);
    rctx.imageSmoothingEnabled = false;

    const cx = Math.floor(size * 0.5);
    const footY = Math.floor(size * 0.89);
    const sk = this._solveSkeleton(cx, footY, viewDir);

    // 0. Symmetrical Ethereal Celestial Ribbon Halo behind shoulders in Front/Back Xianxia views
    if (w.wideSleeve && isFrontBack && this.damage.outerwear < 3) {
      this._drawCelestialHalo(rctx, sk.chestX, sk.chestY, sk.effShoulderW, w.torsoTrim);
    }

    // 1. Back Verlet Cloths
    this._drawClothLayer(rctx, 'back', sk.pelvisX, sk.pelvisY, isFrontBack, sk);

    // 2. Back Layer 2D Physics Hair (behind torso for non-Back views)
    if (!isBack) {
      this.hair.renderLayer(rctx, 'back', sk.pelvisX, sk.pelvisY, this.damage.headgear, viewDir);
    }

    // 3. Arms computed from independent Shoulder joints! Keep full expressive swing during attacks even in Front/Back views.
    const isAttacking = this.anim.action.startsWith('attack') || this.anim.action === 'parry' || this.anim.action === 'ult';
    const fbArmMult = isAttacking ? 0.92 : 0.44;
    const fbElbowMult = isAttacking ? 0.9 : 0.35;
    const armLAngEff = isFrontBack ? clamp(p.armLAng * fbArmMult - (isAttacking ? 0 : 0.16), -2.4, 2.4) : p.armLAng;
    const elbLX = sk.shLX + Math.round(Math.sin(armLAngEff) * w.upperArmLen);
    const elbLY = sk.shLY + Math.round(Math.cos(armLAngEff) * w.upperArmLen);
    const fAngL = armLAngEff + (isFrontBack ? p.elbowLBend * fbElbowMult : p.elbowLBend);
    const handLX = elbLX + Math.round(Math.sin(fAngL) * w.foreArmLen);
    const handLY = elbLY + Math.round(Math.cos(fAngL) * w.foreArmLen);

    const armRAngEff = isFrontBack ? clamp(p.armRAng * fbArmMult + (isAttacking ? 0 : 0.18), -2.4, 2.4) : p.armRAng;
    const elbRX = sk.shRX + Math.round(Math.sin(armRAngEff) * w.upperArmLen);
    const elbRY = sk.shRY + Math.round(Math.cos(armRAngEff) * w.upperArmLen);
    const fAngR = armRAngEff + (isFrontBack ? p.elbowRBend * fbElbowMult : p.elbowRBend);
    const handRX = elbRX + Math.round(Math.sin(fAngR) * w.foreArmLen);
    const handRY = elbRY + Math.round(Math.cos(fAngR) * w.foreArmLen);

    const drawLeftArm = () => {
      const sleeveL = this.damage.leftArm >= 2 ? w.skinShadow : shadeHex(w.sleeve, isFrontBack ? 0.92 : 0.82);
      pxSeg(rctx, sk.shLX, sk.shLY, elbLX, elbLY, w.armThick, sleeveL);
      pxSeg(rctx, elbLX, elbLY, handLX, handLY, Math.max(2, w.armThick), sleeveL);
      if (w.wideSleeve && this.damage.leftArm < 3) {
        this._drawWideSleeve(rctx, elbLX, elbLY, handLX, handLY, shadeHex(w.sleeve, 0.88), w.torsoTrim);
      }
      rctx.fillStyle = isFront ? w.skin : w.skinShadow;
      rctx.fillRect(handLX - 1, handLY - 1, 3, 3);
    };

    const drawRightArmAndWeapon = () => {
      const sleeveR = this.damage.rightArm >= 2 ? w.skin : w.sleeve;
      pxSeg(rctx, sk.shRX, sk.shRY, elbRX, elbRY, w.armThick, sleeveR);
      pxSeg(rctx, elbRX, elbRY, handRX, handRY, Math.max(2, w.armThick), sleeveR);
      if (w.wideSleeve && this.damage.rightArm < 3) {
        this._drawWideSleeve(rctx, elbRX, elbRY, handRX, handRY, w.sleeve, w.torsoTrim);
      }
      if (w.pauldron && this.damage.rightArm < 3) {
        rctx.fillStyle = w.pauldron;
        rctx.fillRect(sk.shRX - 2, sk.shRY - 2, 6, 4);
        rctx.fillStyle = w.torsoTrim;
        rctx.fillRect(sk.shRX - 1, sk.shRY - 2, 4, 1);
      }
      rctx.fillStyle = w.skin;
      rctx.fillRect(handRX - 1, handRY - 1, 3, 3);
      this._drawWeapon(rctx, handRX, handRY, fAngR, w.weapon, w.weaponColor, p.weaponGlow, w.isLarge, viewDir);
    };

    if (!isFront) drawLeftArm();
    if (isBack) drawRightArmAndWeapon();

    // 4. Long Articulated 2-Segment Legs anchored to Pelvis (with hip tilt & heroic knee flexion!)
    const drawLeg = (hipOffX, hipOffY, ang, kneeBend, shade) => {
      const hx = sk.pelvisX + hipOffX;
      const hy = sk.pelvisY + hipOffY;
      let kx, ky, fx, fy;
      if (isFrontBack) {
        const lift = Math.max(0, Math.sin(ang)) * 4.5 + kneeBend * 2.6;
        kx = hx + Math.round(Math.sin(ang) * 1.5);
        ky = hy + Math.round(w.thighLen - lift * 0.5);
        fx = kx;
        fy = ky + Math.round(w.shinLen - lift * 0.55);
      } else {
        kx = hx + Math.round(Math.sin(ang) * w.thighLen);
        ky = hy + Math.round(Math.cos(ang) * w.thighLen);
        const sAng = ang - kneeBend;
        fx = kx + Math.round(Math.sin(sAng) * w.shinLen);
        fy = ky + Math.round(Math.cos(sAng) * w.shinLen);
      }
      const pantCol = shade < 1 ? shadeHex(w.pants, shade) : w.pants;
      pxSeg(rctx, hx, hy, kx, ky, w.legThick + 1, pantCol);
      pxSeg(rctx, kx, ky, fx, fy, w.legThick, pantCol);
      // Sculpted boot
      rctx.fillStyle = w.boots;
      if (isFrontBack) {
        rctx.fillRect(fx - 2, fy - 1, Math.max(5, w.legThick + 2), 3);
        rctx.fillStyle = '#475569';
        rctx.fillRect(fx - 1, fy - 1, 3, 1);
      } else {
        rctx.fillRect(fx - 2, fy - 1, Math.max(6, w.legThick + 3), 3);
        rctx.fillStyle = '#475569';
        rctx.fillRect(fx + 1, fy - 1, 2, 1);
      }
    };
    const hipSpread = isFrontBack ? Math.max(3, Math.floor(sk.effHipW * 0.34)) : isSide ? 1 : 2;
    const hipTiltPx = isFrontBack ? Math.round(p.pelvisTilt * 4.5) : 0;
    drawLeg(-hipSpread, hipTiltPx, p.legLAng, p.kneeLBend, isFrontBack ? 0.94 : 0.82);
    drawLeg(hipSpread, -hipTiltPx, p.legRAng, p.kneeRBend, 1.0);

    // 5. Parted High-Waist Billowing Robe Skirt / Trenchcoat (exposes heroic long legs during stride!)
    if (w.robeSkirt) {
      const rs = w.robeSkirt;
      const stride = isFrontBack ? 0 : Math.round((p.legRAng - p.legLAng) * 8);
      // Keep robe length sleek (~62% of legTotal) so long boots & striding shins clearly show!
      const len = Math.max(9, Math.min(rs.length, Math.round((w.thighLen + w.shinLen) * 0.64)) - this.damage.outerwear * 2);
      const flutter = Math.sin(this.anim.breathePhase * 1.4) * 1.4;
      for (let row = 0; row < len; row++) {
        const frac = row / Math.max(1, len - 1);
        const flare = Math.round(frac * (w.wideSleeve ? 7 : 4));
        const sway = Math.round(frac * flutter);
        const y = sk.pelvisY + row;
        if (isBack) {
          const fullW = sk.effHipW + 2 + flare * 2;
          const x0 = sk.pelvisX - Math.floor(fullW * 0.5) + sway;
          const isHem = row >= len - 2 && this.damage.outerwear < 3;
          const col = isHem ? (rs.trim || w.torsoTrim) : shadeHex(rs.color, 0.92);
          pxTornRect(rctx, x0, y, fullW, 1, col, this.damage.outerwear, w.seed + row * 3, rs.lining);
          if (!isHem && this.damage.outerwear < 2) {
            rctx.fillStyle = shadeHex(rs.color, 0.78);
            rctx.fillRect(sk.pelvisX - 1 + sway, y, 2, 1);
          }
        } else {
          // Parted front slit widens smoothly down the thigh so striding legs read clearly!
          const slitHalf = Math.round(frac * (isFront ? 2.5 : 3.5));
          const panelW = Math.max(3, Math.floor(sk.effHipW * 0.52) + Math.floor(flare * 0.5) - Math.floor(slitHalf * 0.4));
          const leftX = sk.pelvisX - slitHalf - panelW - Math.max(0, Math.round(stride * frac)) + sway;
          const rightX = sk.pelvisX + slitHalf + Math.max(0, Math.round(-stride * frac)) + sway;
          const isHem = row >= len - 2 && this.damage.outerwear < 3;
          const lCol = isHem ? (rs.trim || w.torsoTrim) : shadeHex(rs.color, isFront ? 0.94 : 0.84);
          const rCol = isHem ? (rs.trim || w.torsoTrim) : rs.color;
          pxTornRect(rctx, leftX, y, panelW, 1, lCol, this.damage.outerwear, w.seed + row * 3, rs.lining);
          pxTornRect(rctx, rightX, y, panelW, 1, rCol, this.damage.outerwear, w.seed + row * 5, rs.lining);
        }
      }
    }

    // 6. ARTICULATED 2-SEGMENT TORSO (Lower Back/Waist + Upper Chest/Back + Belly Bulge for Heavy Archetypes!)
    // Segment A: Pelvis -> Waist (with bellyBulge curve for heavy_brute / stocky_brawler)
    for (let row = 0; row <= w.lowerBackH; row++) {
      const t = row / Math.max(1, w.lowerBackH);
      const bellyCurve = Math.sin(t * Math.PI) * (w.bellyBulge || 0);
      const segW = Math.round(lerp(sk.effHipW, sk.effWaistW, t) + bellyCurve);
      const centerX = lerp(sk.pelvisX, sk.waistX, t) + (isFrontBack ? 0 : Math.round(bellyCurve * 0.35));
      const rowX = Math.round(centerX - segW * 0.5);
      const rowY = Math.round(lerp(sk.pelvisY, sk.waistY, t));
      const col = isBack ? shadeHex(w.torso, 0.9) : w.torso;
      pxTornRect(rctx, rowX, rowY, segW, 1, col, this.damage.torso, w.seed + row, w.skin);
      if (this.damage.torso < 2) {
        rctx.fillStyle = w.torsoShadow;
        rctx.fillRect(rowX, rowY, 2, 1);
        rctx.fillStyle = isBack ? w.torsoShadow : w.torsoLight;
        rctx.fillRect(rowX + segW - 2, rowY, isBack ? 2 : 1, 1);
      }
    }

    // Segment B: Waist -> Chest/Upper Back (independently bends & expands with breathing/action!)
    for (let row = 0; row <= w.chestH; row++) {
      const t = row / Math.max(1, w.chestH);
      const segW = Math.round(lerp(sk.effWaistW, sk.effShoulderW, t));
      const centerX = lerp(sk.waistX, sk.chestX, t);
      const rowX = Math.round(centerX - segW * 0.5);
      const rowY = Math.round(lerp(sk.waistY, sk.chestY, t));
      const col = isBack ? shadeHex(w.torso, 0.93) : w.torso;
      pxTornRect(rctx, rowX, rowY, segW, 1, col, this.damage.torso, w.seed + 30 + row, w.skin);
      if (this.damage.torso < 2) {
        rctx.fillStyle = w.torsoShadow;
        rctx.fillRect(rowX, rowY, 2, 1);
        rctx.fillStyle = isBack ? w.torsoShadow : w.torsoLight;
        rctx.fillRect(rowX + segW - 2, rowY, isBack ? 2 : 1, 1);
      }
    }

    // Clavicle / Trapezius bridge connecting dynamic shrugging shoulders to upper chest!
    pxSeg(rctx, sk.shLX, sk.shLY, sk.chestX, sk.chestY + 1, 3, isBack ? shadeHex(w.torso, 0.9) : w.torso);
    pxSeg(rctx, sk.chestX, sk.chestY + 1, sk.shRX, sk.shRY, 3, isBack ? shadeHex(w.torso, 0.9) : w.torso);

    // Lapel / Inner Shirt / High-Waist Obi & Belt anchored to articulated chest & waist bones
    if (!isBack && !isBackSide) {
      const lapelShift = isFront ? 0 : 1;
      rctx.fillStyle = w.innerShirt;
      rctx.fillRect(sk.chestX - 2 + lapelShift, sk.chestY, 4, 5);
      rctx.fillRect(sk.chestX - 1 + lapelShift, sk.chestY + 5, 3, 4);
      if (this.damage.torso < 3) {
        pxSeg(rctx, sk.chestX - 3 + lapelShift, sk.chestY + 1, sk.waistX + 1 + lapelShift, sk.waistY + 1, 1, w.torsoTrim);
        pxSeg(rctx, sk.chestX + 3 + lapelShift, sk.chestY + 1, sk.waistX + lapelShift, sk.waistY, 1, w.torsoTrim);
        rctx.fillStyle = '#0F172A';
        rctx.fillRect(sk.waistX - Math.floor(sk.effWaistW * 0.56), sk.waistY, Math.round(sk.effWaistW * 1.12), 3);
        rctx.fillStyle = w.torsoTrim;
        rctx.fillRect(sk.waistX - 2 + lapelShift, sk.waistY, 4, 3);
        rctx.fillRect(sk.waistX + (isFront ? 0 : 2), sk.waistY + 3, 2, 5);
      }
    } else if (this.damage.torso < 3) {
      rctx.fillStyle = w.torsoTrim;
      rctx.fillRect(sk.chestX - 3, sk.chestY, 6, 2);
      rctx.fillStyle = '#0F172A';
      rctx.fillRect(sk.waistX - Math.floor(sk.effWaistW * 0.56), sk.waistY, Math.round(sk.effWaistW * 1.12), 3);
      rctx.fillStyle = w.torsoTrim;
      rctx.fillRect(sk.waistX - 2, sk.waistY, 4, 3);
      rctx.fillRect(sk.waistX - 3, sk.waistY + 3, 2, 6);
      rctx.fillRect(sk.waistX + 1, sk.waistY + 3, 2, 6);
    }

    // 7. ARTICULATED NECK BONE (independently tilts/pitches!) + SCULPTED HEAD + NATURAL BLINK
    pxSeg(rctx, sk.neckBaseX, sk.neckBaseY + 1, sk.neckTopX, sk.neckTopY, 3, w.skinShadow);

    const hw = w.headW;
    const hh = w.headH;
    const hx0 = sk.headX - Math.floor(hw * 0.5);
    const hy0 = sk.headY - Math.floor(hh * 0.5);

    if (isBack) {
      rctx.fillStyle = w.hair;
      rctx.fillRect(hx0 + 1, hy0 - 1, hw - 2, hh + 1);
      rctx.fillRect(hx0, hy0, hw, hh - 1);
      rctx.fillStyle = w.hairHighlight || shadeHex(w.hair, 1.45);
      rctx.fillRect(hx0 + 2, hy0 + 1, Math.max(2, hw - 4), 1);
    } else {
      rctx.fillStyle = w.skin;
      rctx.fillRect(hx0 + 1, hy0, hw - 2, hh);
      rctx.fillRect(hx0, hy0 + 1, hw, hh - 3);
      rctx.fillStyle = w.skinShadow;
      if (isFront) {
        rctx.fillRect(hx0, hy0 + 2, 1, hh - 4);
        rctx.fillRect(hx0 + hw - 1, hy0 + 2, 1, hh - 4);
        rctx.fillRect(hx0 + 2, hy0 + hh - 1, hw - 4, 1);
      } else {
        rctx.fillRect(hx0, hy0 + 2, 2, hh - 4);
        rctx.fillRect(hx0 + 1, hy0 + hh - 1, hw - 3, 1);
      }
      rctx.fillStyle = w.hair;
      rctx.fillRect(hx0, hy0 - 1, hw, 3);
      if (isBackSide) {
        rctx.fillRect(hx0 - 1, hy0, Math.ceil(hw * 0.65), hh - 1);
      } else if (!isFront) {
        rctx.fillRect(hx0 - 1, hy0, 2, Math.max(3, hh - 3));
      } else {
        rctx.fillRect(hx0 - 1, hy0, 2, 4);
        rctx.fillRect(hx0 + hw - 1, hy0, 2, 4);
      }
      rctx.fillStyle = w.hairHighlight || shadeHex(w.hair, 1.45);
      rctx.fillRect(hx0 + 2, hy0 - 1, Math.max(2, hw - 4), 1);

      const eyeY = hy0 + Math.floor(hh * 0.45);
      const gazeShift = Math.round(clamp(p.headTurn, -1, 1));
      if (isFront) {
        const lx = hx0 + 2 + gazeShift;
        const rx = hx0 + hw - 4 + gazeShift;
        if (this.anim.isBlinking) {
          rctx.fillStyle = '#090D16';
          rctx.fillRect(lx, eyeY + 1, 2, 1);
          rctx.fillRect(rx, eyeY + 1, 2, 1);
        } else {
          rctx.fillStyle = '#FFFFFF';
          rctx.fillRect(lx, eyeY, 2, 2);
          rctx.fillRect(rx, eyeY, 2, 2);
          rctx.fillStyle = w.eyeColor;
          rctx.fillRect(lx + (gazeShift >= 0 ? 1 : 0), eyeY, 1, 2);
          rctx.fillRect(rx + (gazeShift >= 0 ? 1 : 0), eyeY, 1, 2);
        }
      } else if (!isBackSide) {
        const ex = hx0 + hw - 4 + (gazeShift < 0 ? -1 : 0);
        if (this.anim.isBlinking) {
          rctx.fillStyle = '#090D16';
          rctx.fillRect(ex, eyeY + 1, 3, 1);
        } else {
          rctx.fillStyle = '#FFFFFF';
          rctx.fillRect(ex, eyeY, 3, 2);
          rctx.fillStyle = w.eyeColor;
          rctx.fillRect(ex + 1, eyeY, 2, 2);
        }
      }
    }

    if (isBack) {
      this.hair.renderLayer(rctx, 'back', sk.pelvisX, sk.pelvisY, this.damage.headgear, 'up');
    } else {
      this.hair.renderLayer(rctx, 'front', sk.pelvisX, sk.pelvisY, this.damage.headgear, viewDir);
    }

    if (this.damage.headgear < 3) {
      this._drawHeadgear(rctx, sk.headX, sk.headY, hw, hh, w.headgear, w.headgearColor, this.damage.headgear, viewDir);
    }

    // 8. Front Arms & Weapon
    if (isFront) drawLeftArm();
    if (!isBack) drawRightArmAndWeapon();

    // 9. Solid Connected Weapon-Tip Motion Ribbon (only for bladed/melee weapons; world-space crescent_slash handles wide arcs)
    const isBladedWeapon = w.weapon === 'sword' || w.weapon === 'crowbar' || w.weapon === 'shears' || w.weapon === 'demon_staff';
    if (isBladedWeapon && Math.abs(p.slashArc) > 0.18) {
      this._drawSlashSmear(rctx, handRX, handRY, fAngR, p.slashArc, w.weaponColor, w.isLarge);
    }

    // 10. Front Verlet Cloths
    if (!isBack) {
      this._drawClothLayer(rctx, 'front', sk.pelvisX, sk.pelvisY, isFrontBack, sk);
    }

    // 11. HD-2D Rim-Light + Crisp 1px Dark Outline Pass
    octx.clearRect(0, 0, size, size);
    octx.imageSmoothingEnabled = false;
    const imgData = rctx.getImageData(0, 0, size, size).data;

    if (hitFlash) {
      octx.fillStyle = '#FFFFFF';
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (imgData[(y * size + x) * 4 + 3] > 20) octx.fillRect(x, y, 1, 1);
        }
      }
    } else {
      const outlineColor = isFever ? '#FACC15' : '#090D16';
      octx.fillStyle = outlineColor;
      for (let y = 1; y < size - 1; y++) {
        for (let x = 1; x < size - 1; x++) {
          if (imgData[(y * size + x) * 4 + 3] > 20) continue;
          if (
            imgData[((y - 1) * size + x) * 4 + 3] > 20 ||
            imgData[((y + 1) * size + x) * 4 + 3] > 20 ||
            imgData[(y * size + (x - 1)) * 4 + 3] > 20 ||
            imgData[(y * size + (x + 1)) * 4 + 3] > 20
          ) {
            octx.fillRect(x, y, 1, 1);
          }
        }
      }
      octx.drawImage(buf.raw, 0, 0);

      octx.fillStyle = w.rimColor;
      for (let y = 2; y < size - 2; y++) {
        for (let x = 2; x < size - 2; x++) {
          if (imgData[(y * size + x) * 4 + 3] <= 20) continue;
          const emptyRight = imgData[(y * size + (x + 1)) * 4 + 3] <= 20;
          const emptyTop = imgData[((y - 1) * size + x) * 4 + 3] <= 20;
          if (emptyRight || emptyTop) octx.fillRect(x, y, 1, 1);
        }
      }
    }

    const sc = w.scale * scaleMult;
    const drawW = Math.round(size * sc);
    const drawH = Math.round(size * sc);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(wx), Math.round(wy));
    ctx.scale(isFrontBack ? 1 : facing, 1);
    ctx.drawImage(buf.out, -Math.round(drawW * 0.5), -Math.round(drawH * 0.87), drawW, drawH);
    ctx.restore();
  }

  _drawCelestialHalo(ctx, cx, shoulderY, effShoulderW, trimColor) {
    const wave = Math.sin(this.anim.breathePhase * 1.3) * 1.5;
    const span = Math.floor(effShoulderW * 0.94);
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ang = Math.PI + t * Math.PI;
      const x = Math.round(cx + Math.cos(ang) * span);
      const y = Math.round(shoulderY - 1 + Math.sin(ang) * 9 + Math.sin(t * Math.PI * 2 + wave) * 1.2);
      ctx.fillStyle = i % 3 === 0 ? '#E0F2FE' : trimColor;
      ctx.fillRect(x - 1, y, 2, 2);
    }
  }

  _drawSlashSmear(ctx, hx, hy, armAng, slashArc, color, isLarge) {
    // Solid, connected 3-stroke weapon-tip ribbon (zero floating bead artifacts after 1px outline pass!)
    const dir = slashArc >= 0 ? 1 : -1;
    const len = isLarge ? 26 : 20;
    const span = clamp(Math.abs(slashArc), 0.25, 1.45) * 0.95;
    const aLead = armAng;
    const aMid = armAng - dir * span * 0.48;
    const aTrail = armAng - dir * span;

    const tip = (a, r) => [hx + Math.round(Math.sin(a) * r), hy + Math.round(Math.cos(a) * r)];
    const [lx, ly] = tip(aLead, len);
    const [mx, my] = tip(aMid, len * 0.94);
    const [tx, ty] = tip(aTrail, len * 0.82);
    const [lxIn, lyIn] = tip(aLead, len * 0.62);
    const [mxIn, myIn] = tip(aMid, len * 0.58);

    pxSeg(ctx, tx, ty, mx, my, 3, shadeHex(color, 0.82));
    pxSeg(ctx, mx, my, lx, ly, 4, color);
    pxSeg(ctx, mxIn, myIn, lxIn, lyIn, 3, color);
    pxSeg(ctx, mx, my, lx, ly, 2, '#FFFFFF');
  }

  _drawClothLayer(rctx, layer, originX, originY, isFrontBack = false, sk = null) {
    for (const c of this.cloths) {
      if (c.layer !== layer) continue;
      if (isFrontBack && c.id === 'tie' && layer === 'front' && sk) {
        const dmg = this.damage[c.zone] || 0;
        const len = Math.max(4, 10 - dmg * 2);
        rctx.fillStyle = c.color;
        rctx.fillRect(sk.chestX - 1, sk.chestY + 4, 2, len);
        continue;
      }
      const dmg = this.damage[c.zone] || 0;
      const activeNodes = Math.max(2, c.nodes.length - (dmg >= 2 ? 1 : 0));
      for (let i = 0; i < activeNodes - 1; i++) {
        const a = c.nodes[i];
        const b = c.nodes[i + 1];
        const isLast = i === activeNodes - 2;
        const col = isLast && c.trimColor ? c.trimColor : c.color;
        const thick = Math.max(1, c.width - (dmg >= 1 && isLast ? 1 : 0));
        if (dmg >= 2 && isLast && ((i + this.wardrobe.seed) & 1) === 0) continue;
        pxSeg(rctx, originX + a.x, originY + a.y, originX + b.x, originY + b.y, thick, col);
      }
    }
  }

  _drawWideSleeve(ctx, ex, ey, hx, hy, color, trim) {
    const midX = Math.round((ex + hx) * 0.5);
    const midY = Math.round((ey + hy) * 0.5);
    const shade = shadeHex(color, 0.8);
    ctx.fillStyle = shade;
    ctx.fillRect(midX - 4, midY, 8, 9);
    ctx.fillStyle = color;
    ctx.fillRect(midX - 3, midY, 7, 8);
    ctx.fillRect(hx - 3, hy, 6, 7);
    ctx.fillStyle = trim;
    ctx.fillRect(midX - 4, midY + 8, 8, 1);
    ctx.fillRect(hx - 3, hy + 6, 6, 1);
  }

  _drawHeadgear(ctx, hx, hy, hw, hh, kind, color, dmg, viewDir = 'down_side') {
    const topY = hy - Math.floor(hh * 0.5);
    const isFront = viewDir === 'down';
    const isBack = viewDir === 'up';
    if (kind === 'glasses') {
      if (isBack) return;
      ctx.fillStyle = '#090D16';
      if (isFront) {
        ctx.fillRect(hx - Math.floor(hw * 0.5) + 1, hy - 1, hw - 2, 2);
        ctx.fillStyle = dmg > 0 ? '#94A3B8' : color;
        ctx.fillRect(hx - 3, hy - 1, 2, 1);
        ctx.fillRect(hx + 1, hy - 1, 2, 1);
      } else {
        ctx.fillRect(hx, hy - 1, Math.ceil(hw * 0.5) + 1, 2);
        ctx.fillStyle = dmg > 0 ? '#94A3B8' : color;
        ctx.fillRect(hx + 1, hy - 1, 2, 1);
      }
    } else if (kind === 'cap') {
      ctx.fillStyle = color;
      ctx.fillRect(hx - Math.floor(hw * 0.5) - 1, topY - 2, hw + 2, 3);
      if (!isBack) {
        ctx.fillRect(isFront ? hx - Math.floor(hw * 0.5) : hx, topY, isFront ? hw : Math.ceil(hw * 0.5) + 3, 2);
      }
    } else if (kind === 'crown') {
      ctx.fillStyle = color;
      ctx.fillRect(hx - Math.floor(hw * 0.5), topY - 3, hw, 3);
      ctx.fillRect(hx - Math.floor(hw * 0.5), topY - 5, 2, 2);
      ctx.fillRect(hx - 1, topY - 6, 2, 3);
      if (dmg === 0) ctx.fillRect(hx + Math.floor(hw * 0.5) - 1, topY - 5, 2, 2);
    } else if (kind === 'topknot') {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(hx - 2, topY - 4, 4, 4);
      ctx.fillStyle = color;
      ctx.fillRect(hx - 2, topY - 3, 4, 2);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(hx - 5, topY - 3, 10, 1);
    } else if (kind === 'nurse_cap') {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(hx - Math.floor(hw * 0.5), topY - 3, hw, 3);
      if (!isBack) {
        ctx.fillStyle = '#F43F5E';
        ctx.fillRect(hx - 1, topY - 2, 2, 2);
      }
    } else if (kind === 'mecha_helm') {
      ctx.fillStyle = color;
      ctx.fillRect(hx - Math.floor(hw * 0.5) - 1, topY - 2, hw + 2, Math.ceil(hh * 0.65));
      if (!isBack) {
        ctx.fillStyle = '#F43F5E';
        ctx.fillRect(isFront ? hx - 3 : hx, hy - 1, isFront ? 6 : Math.ceil(hw * 0.5) + 1, 2);
      }
    } else if (kind === 'hood') {
      ctx.fillStyle = color;
      ctx.fillRect(hx - Math.floor(hw * 0.5) - 1, topY - 2, hw + 2, hh + 2);
      if (!isBack) {
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(isFront ? hx - 2 : hx + 1, topY + 1, isFront ? 4 : Math.ceil(hw * 0.5), hh - 2);
      }
    }
  }

  _drawWeapon(ctx, hx, hy, armAng, kind, color, glow, isLarge, viewDir = 'down_side') {
    const isFrontBack = viewDir === 'down' || viewDir === 'up';
    const effAng = isFrontBack ? armAng + 0.35 : armAng;
    const dirX = Math.sin(effAng);
    const dirY = Math.cos(effAng);
    const mult = isLarge ? 1.3 : 1.0;
    if (kind === 'sword') {
      const len = Math.round(22 * mult);
      const tipX = hx + Math.round(dirX * len);
      const tipY = hy + Math.round(dirY * len);
      pxSeg(ctx, hx, hy, tipX, tipY, 2, glow > 0.25 ? '#FFFFFF' : color);
      pxSeg(ctx, hx, hy, hx + Math.round(dirX * (len - 2)), hy + Math.round(dirY * (len - 2)), 1, '#FFFFFF');
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(hx - 2, hy - 2, 5, 3);
    } else if (kind === 'palm') {
      if (glow > 0.15) {
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(hx - 2, hy - 2, 6, 6);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(hx - 1, hy - 1, 3, 3);
      }
    } else if (kind === 'flashlight') {
      const tipX = hx + Math.round(dirX * 11);
      const tipY = hy + Math.round(dirY * 11);
      pxSeg(ctx, hx, hy, tipX, tipY, 3, '#334155');
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(tipX - 1, tipY - 1, 3, 3);
    } else if (kind === 'crowbar') {
      const tipX = hx + Math.round(dirX * 15);
      const tipY = hy + Math.round(dirY * 15);
      pxSeg(ctx, hx, hy, tipX, tipY, 2, '#F43F5E');
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(tipX - 1, tipY - 2, 3, 2);
    } else if (kind === 'baton' || kind === 'taser') {
      const tipX = hx + Math.round(dirX * 14);
      const tipY = hy + Math.round(dirY * 14);
      pxSeg(ctx, hx, hy, tipX, tipY, 2, '#1E293B');
      ctx.fillStyle = kind === 'taser' ? '#22D3EE' : '#94A3B8';
      ctx.fillRect(tipX - 1, tipY - 1, 3, 3);
    } else if (kind === 'mecha_cannon') {
      const tipX = hx + Math.round(dirX * 20);
      const tipY = hy + Math.round(dirY * 20);
      pxSeg(ctx, hx, hy, tipX, tipY, 5, '#334155');
      ctx.fillStyle = color;
      ctx.fillRect(tipX - 2, tipY - 2, 5, 5);
    } else if (kind === 'shears' || kind === 'demon_staff') {
      const tipX = hx + Math.round(dirX * Math.round(22 * mult));
      const tipY = hy + Math.round(dirY * Math.round(22 * mult));
      pxSeg(ctx, hx, hy, tipX, tipY, 2, color);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(tipX - 2, tipY - 2, 5, 5);
    }
  }
}

/**
 * Factory: Build Hero Wardrobe with 7-Head Long-Legged Archetype + Episode-Specific Action Pack!
 */
export function buildHeroWardrobe(heroDna, weaponKit = 'dragon_slap') {
  const accent = heroDna?.accent || '#FACC15';
  const body = heroDna?.body || '#1E293B';
  const hair = heroDna?.hair || '#111827';

  if (weaponKit === 'cultivation_sword') {
    return {
      bodyType: 'hero_slender',
      actionPack: 'xianxia_immortal',
      skin: '#FDE4CE',
      hair: '#0F172A',
      hairHighlight: '#38BDF8',
      hairPreset: 'xianxia_immortal',
      torso: '#E0F2FE',
      innerShirt: '#FFFFFF',
      torsoTrim: '#38BDF8',
      sleeve: '#E0F2FE',
      wideSleeve: true,
      pants: '#1E3A5F',
      boots: '#0F172A',
      robeSkirt: { color: '#F0F9FF', lining: '#BAE6FD', trim: '#38BDF8', length: 19 },
      pauldron: '#38BDF8',
      headgear: 'topknot',
      headgearColor: '#FACC15',
      weapon: 'sword',
      weaponColor: '#38BDF8',
      rimColor: 'rgba(186, 230, 253, 0.58)',
      cloths: [
        { id: 'celestial_ribbon_l', layer: 'back', anchor: 'neck', offsetX: -5, offsetY: -1, color: '#38BDF8', trimColor: '#FFFFFF', width: 3, nodes: 10, segLen: 3.6, gravity: 6, buoyancy: 22, zone: 'outerwear' },
        { id: 'celestial_ribbon_r', layer: 'front', anchor: 'shoulderL', offsetX: -2, offsetY: 1, color: '#E0F2FE', trimColor: '#FACC15', width: 2, nodes: 9, segLen: 3.4, gravity: 7, buoyancy: 20, zone: 'outerwear' },
        { id: 'robe_cape', layer: 'back', anchor: 'waist', offsetX: -2, offsetY: 0, color: '#BAE6FD', trimColor: '#38BDF8', width: 6, nodes: 7, segLen: 3.5, gravity: 16, buoyancy: 10, zone: 'outerwear' },
      ],
    };
  }
  if (weaponKit === 'horror_exorcist') {
    return {
      bodyType: 'hero_slender',
      actionPack: 'horror_404',
      skin: '#F5C9A6',
      hair,
      hairPreset: 'urban_swept',
      torso: '#1E293B',
      innerShirt: '#CBD5E1',
      torsoTrim: '#F43F5E',
      sleeve: '#334155',
      pants: '#0F172A',
      boots: '#090D16',
      robeSkirt: { color: '#1E293B', lining: '#4C0519', trim: '#F43F5E', length: 14 },
      headgear: 'cap',
      headgearColor: '#334155',
      weapon: 'flashlight',
      weaponColor: '#E0F2FE',
      rimColor: 'rgba(254, 205, 211, 0.4)',
      cloths: [
        { id: 'scarf', layer: 'back', anchor: 'neck', color: '#E11D48', trimColor: '#FEF08A', width: 3, nodes: 7, segLen: 3.2, zone: 'outerwear' },
      ],
    };
  }
  if (weaponKit === 'bunker_tactical') {
    return {
      bodyType: 'hero_slender',
      actionPack: 'bunker_tactical',
      skin: '#F5C9A6',
      hair,
      hairPreset: 'tactical_short',
      torso: '#065F46',
      innerShirt: '#D1FAE5',
      torsoTrim: '#34D399',
      sleeve: '#047857',
      pants: '#1E293B',
      boots: '#090D16',
      robeSkirt: { color: '#064E3B', lining: '#1E293B', trim: '#F59E0B', length: 14 },
      pauldron: '#F59E0B',
      headgear: 'hood',
      headgearColor: '#064E3B',
      weapon: 'crowbar',
      weaponColor: '#F43F5E',
      rimColor: 'rgba(167, 243, 208, 0.45)',
      cloths: [
        { id: 'scarf', layer: 'back', anchor: 'neck', color: '#F59E0B', trimColor: '#FEF08A', width: 3, nodes: 7, segLen: 3.1, zone: 'outerwear' },
      ],
    };
  }
  return {
    bodyType: 'hero_slender',
    actionPack: 'urban_dragon_king',
    skin: '#F7CCA8',
    hair,
    hairPreset: 'urban_swept',
    torso: body,
    innerShirt: '#F8FAFC',
    torsoTrim: accent,
    sleeve: body,
    pants: '#0F172A',
    boots: '#090D16',
    robeSkirt: { color: body, lining: '#9F1239', trim: accent, length: 18 },
    pauldron: accent,
    headgear: 'glasses',
    headgearColor: '#38BDF8',
    weapon: 'palm',
    weaponColor: '#FACC15',
    rimColor: 'rgba(254, 240, 138, 0.5)',
    cloths: [
      { id: 'trench_cape', layer: 'back', anchor: 'neck', color: '#881337', trimColor: '#FACC15', width: 5, nodes: 7, segLen: 3.6, zone: 'outerwear' },
      { id: 'tie', layer: 'front', anchor: 'neck', offsetX: 3, offsetY: 2, color: '#FACC15', trimColor: '#FEF08A', width: 2, nodes: 5, segLen: 2.3, zone: 'torso' },
    ],
  };
}

/**
 * Factory: Build Enemy/Boss Wardrobe with Diverse Body Types (Tall/Short/Fat/Thin) + Boss Action Packs!
 */
export function buildEnemyWardrobe(type, { isBoss = false, isElite = false } = {}) {
  const eliteScaleMult = isElite ? 1.12 : 1.0;
  const presets = {
    security_guard: {
      bodyType: isElite ? 'heavy_brute' : 'stocky_brawler',
      actionPack: 'core',
      scale: (isElite ? 1.46 : 1.26),
      skin: '#F5C49E',
      hair: '#1E293B',
      hairPreset: 'tactical_short',
      torso: '#1E293B',
      innerShirt: '#E2E8F0',
      torsoTrim: '#38BDF8',
      sleeve: '#0F172A',
      pants: '#0F172A',
      pauldron: isElite ? '#FACC15' : null,
      headgear: isElite ? 'cap' : 'glasses',
      headgearColor: isElite ? '#1D4ED8' : '#090D16',
      weapon: 'baton',
      weaponColor: '#94A3B8',
      cloths: [{ id: 'tie', layer: 'front', anchor: 'neck', offsetX: 2, offsetY: 2, color: '#E11D48', trimColor: '#FB7185', width: 2, nodes: 4, segLen: 2.2, zone: 'outerwear' }],
    },
    snob_relative: {
      bodyType: 'stocky_brawler',
      actionPack: 'core',
      scale: 1.24 * eliteScaleMult,
      skin: '#FDE0C6',
      hair: '#78350F',
      hairHighlight: '#F59E0B',
      hairPreset: 'noble_waves',
      torso: '#9D174D',
      innerShirt: '#FCE7F3',
      torsoTrim: '#FACC15',
      sleeve: '#BE185D',
      pants: '#4C0519',
      robeSkirt: { color: '#9D174D', lining: '#F472B6', trim: '#FACC15', length: 14 },
      headgear: 'crown',
      headgearColor: '#FACC15',
      weapon: 'palm',
      weaponColor: '#FB7299',
      cloths: [{ id: 'shawl', layer: 'back', anchor: 'neck', color: '#F472B6', trimColor: '#FEF08A', width: 4, nodes: 6, segLen: 3.1, zone: 'outerwear' }],
    },
    taser_merc: {
      bodyType: 'heavy_brute',
      actionPack: 'core',
      scale: 1.44 * eliteScaleMult,
      skin: '#E5B28A',
      hair: '#334155',
      hairPreset: 'tactical_short',
      torso: '#334155',
      innerShirt: '#0F172A',
      torsoTrim: '#22D3EE',
      sleeve: '#1E293B',
      pants: '#0F172A',
      pauldron: '#22D3EE',
      headgear: 'mecha_helm',
      headgearColor: '#475569',
      weapon: 'taser',
      weaponColor: '#22D3EE',
      cloths: [{ id: 'cape', layer: 'back', anchor: 'neck', color: '#0E7490', trimColor: '#22D3EE', width: 4, nodes: 6, segLen: 3.2, zone: 'outerwear' }],
    },
    sect_disciple: {
      bodyType: 'lean_agile',
      actionPack: 'xianxia_immortal',
      scale: 1.32 * eliteScaleMult,
      skin: '#FDE0C6',
      hair: '#0F172A',
      hairPreset: 'xianxia_immortal',
      torso: '#1E3A5F',
      innerShirt: '#E0F2FE',
      torsoTrim: '#38BDF8',
      sleeve: '#E0F2FE',
      wideSleeve: true,
      pants: '#0F172A',
      robeSkirt: { color: '#1E3A5F', lining: '#E0F2FE', trim: '#38BDF8', length: 17 },
      headgear: 'topknot',
      headgearColor: '#38BDF8',
      weapon: 'sword',
      weaponColor: '#7DD3FC',
      cloths: [{ id: 'sash', layer: 'back', anchor: 'waist', color: '#38BDF8', trimColor: '#FFFFFF', width: 3, nodes: 7, segLen: 3.2, gravity: 12, buoyancy: 12, zone: 'outerwear' }],
    },
    sword_elder: {
      bodyType: 'tall_lanky',
      actionPack: 'xianxia_immortal',
      scale: 1.44 * eliteScaleMult,
      skin: '#F5D0B5',
      hair: '#E2E8F0',
      hairHighlight: '#FFFFFF',
      hairPreset: 'xianxia_immortal',
      torso: '#3B0764',
      innerShirt: '#F3E8FF',
      torsoTrim: '#FACC15',
      sleeve: '#581C87',
      wideSleeve: true,
      pants: '#1E1B4B',
      robeSkirt: { color: '#3B0764', lining: '#A855F7', trim: '#FACC15', length: 19 },
      pauldron: '#FACC15',
      headgear: 'topknot',
      headgearColor: '#FACC15',
      weapon: 'sword',
      weaponColor: '#C084FC',
      cloths: [
        { id: 'robe', layer: 'back', anchor: 'neck', color: '#581C87', trimColor: '#FACC15', width: 5, nodes: 8, segLen: 3.4, gravity: 13, buoyancy: 12, zone: 'outerwear' },
      ],
    },
    fake_neighbor: {
      bodyType: 'tall_lanky',
      actionPack: 'horror_entity',
      scale: 1.46 * eliteScaleMult,
      skin: '#CBD5E1',
      hair: '#090D16',
      hairPreset: 'horror_long',
      torso: '#334155',
      innerShirt: '#1E293B',
      torsoTrim: '#F43F5E',
      sleeve: '#475569',
      pants: '#1E293B',
      robeSkirt: { color: '#334155', lining: '#881337', trim: '#F43F5E', length: 15 },
      eyeColor: '#F43F5E',
      headgear: 'none',
      weapon: 'palm',
      weaponColor: '#F43F5E',
      cloths: [{ id: 'rag', layer: 'back', anchor: 'waist', color: '#1E293B', trimColor: '#F43F5E', width: 4, nodes: 6, segLen: 3.0, zone: 'outerwear' }],
    },
    red_shadow: {
      bodyType: 'lean_agile',
      actionPack: 'horror_entity',
      scale: 1.36 * eliteScaleMult,
      skin: '#FFE4E6',
      hair: '#090D16',
      hairHighlight: '#881337',
      hairPreset: 'horror_long',
      torso: '#881337',
      innerShirt: '#FFE4E6',
      torsoTrim: '#F43F5E',
      sleeve: '#9F1239',
      wideSleeve: true,
      pants: '#4C0519',
      robeSkirt: { color: '#881337', lining: '#F43F5E', trim: '#FDA4AF', length: 18 },
      eyeColor: '#F43F5E',
      headgear: 'nurse_cap',
      headgearColor: '#F8FAFC',
      weapon: 'shears',
      weaponColor: '#F43F5E',
      cloths: [{ id: 'veil', layer: 'back', anchor: 'head', color: '#BE123C', trimColor: '#FDA4AF', width: 4, nodes: 8, segLen: 3.3, gravity: 14, buoyancy: 10, zone: 'outerwear' }],
    },
    boss_young_master: {
      bodyType: 'boss_colossus',
      actionPack: 'boss_young_master',
      skin: '#F7C9A6',
      hair: '#FACC15',
      hairHighlight: '#FEF08A',
      hairPreset: 'urban_swept',
      torso: '#CA8A04',
      innerShirt: '#FEF9C3',
      torsoTrim: '#FEF08A',
      sleeve: '#A16207',
      pants: '#1E293B',
      robeSkirt: { color: '#CA8A04', lining: '#9F1239', trim: '#FEF08A', length: 22 },
      pauldron: '#FACC15',
      headgear: 'crown',
      headgearColor: '#FEF08A',
      weapon: 'mecha_cannon',
      weaponColor: '#F43F5E',
      rimColor: 'rgba(254, 240, 138, 0.6)',
      cloths: [
        { id: 'royal_cape', layer: 'back', anchor: 'neck', color: '#BE123C', trimColor: '#FACC15', width: 8, nodes: 8, segLen: 4.4, zone: 'outerwear' },
      ],
    },
    boss_sect_master: {
      bodyType: 'boss_colossus',
      actionPack: 'boss_sect_master',
      skin: '#E2E8F0',
      hair: '#F8FAFC',
      hairHighlight: '#C084FC',
      hairPreset: 'xianxia_boss',
      torso: '#4C1D95',
      innerShirt: '#F3E8FF',
      torsoTrim: '#FACC15',
      sleeve: '#6D28D9',
      wideSleeve: true,
      pants: '#1E1B4B',
      robeSkirt: { color: '#4C1D95', lining: '#C084FC', trim: '#FACC15', length: 24 },
      pauldron: '#C084FC',
      eyeColor: '#F43F5E',
      headgear: 'crown',
      headgearColor: '#C084FC',
      weapon: 'demon_staff',
      weaponColor: '#A855F7',
      rimColor: 'rgba(216, 180, 254, 0.62)',
      cloths: [
        { id: 'demon_cape', layer: 'back', anchor: 'neck', color: '#701A75', trimColor: '#FACC15', width: 8, nodes: 9, segLen: 4.2, gravity: 12, buoyancy: 15, zone: 'outerwear' },
        { id: 'ribbon', layer: 'front', anchor: 'shoulderL', color: '#C084FC', trimColor: '#FFFFFF', width: 3, nodes: 9, segLen: 3.8, gravity: 10, buoyancy: 16, zone: 'outerwear' },
      ],
    },
    boss_warden: {
      bodyType: 'boss_colossus',
      actionPack: 'horror_entity',
      skin: '#E2E8F0',
      hair: '#090D16',
      hairHighlight: '#F43F5E',
      hairPreset: 'horror_long',
      torso: '#4C0519',
      innerShirt: '#FFE4E6',
      torsoTrim: '#F43F5E',
      sleeve: '#881337',
      wideSleeve: true,
      pants: '#090D16',
      robeSkirt: { color: '#4C0519', lining: '#F43F5E', trim: '#FFE4E6', length: 24 },
      pauldron: '#F43F5E',
      eyeColor: '#F43F5E',
      headgear: 'nurse_cap',
      headgearColor: '#F8FAFC',
      weapon: 'shears',
      weaponColor: '#F43F5E',
      rimColor: 'rgba(251, 113, 133, 0.55)',
      cloths: [
        { id: 'apron', layer: 'front', anchor: 'waist', color: '#9F1239', trimColor: '#FFE4E6', width: 7, nodes: 7, segLen: 4.0, zone: 'outerwear' },
      ],
    },
  };
  return presets[type] || presets.security_guard;
}
