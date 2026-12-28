/**
 * ProceduralPixelCritterRig (V36) — 44x44 纯整数像素网格 16 物种 8 方向离散关键帧生物图集烘焙与表情系统
 *
 * 严格对标 Nano Banana Sheet 3（8 方向生态生物设定表）与主角 `PixelModularPoseRig` 离散像素姿态体系：
 * - 升级至 44x44 逻辑像素网格 + 7 帧离散动作（`idle0`, `idle1`, `walk0`, `walk1`, `walk2`, `walk3`, `special`）；
 * - 精准区分 5 向不对称透视（`S` 正面、`SE` 3/4前斜、`E` 正侧、`NE` 3/4背斜背脑无眼、`N` 正背）+ 水平镜像构成完整 8 方向。
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { canvasToPixelTexture } from '../render3d/HD2DTextures.e67b1d15.js';
import { getAlphaCutoutDepthMaterial } from '../render3d/PixelArtMaterial3D.18ff8549.js';
import { createGrid, setPx, rectPx, ellipsePx, flushGridWithOutline } from './critters/CritterPixelGrid.04ea37d0.js';
import {
  drawCatFrame,
  drawDogFrame,
  drawBirdFrame,
  drawDuckFrame,
  drawKoiFrame,
  drawDeerFrame,
  drawRabbitFrame,
} from './critters/CritterPaintersCore.10e37ea1.js';
import {
  drawSquirrelFrame,
  drawButterflyFrame,
  drawFrogFrame,
  drawHedgehogFrame,
  drawTanukiFrame,
  drawFoxCubFrame,
  drawSlimeFrame,
  drawLampCatFrame,
  drawCapybaraFrame,
} from './critters/CritterPaintersWild.799123b0.js';

export { ECOLOGY_SPECIES_LIST, TOTAL_ECOLOGY_SPECIES, generateCritterDna } from './critters/CritterDna.c9aa0cef.js';

const POSES = ['idle0', 'idle1', 'walk0', 'walk1', 'walk2', 'walk3', 'special'];

function renderCritterPoseCanvas(dna, view, pose, mirrorX = false) {
  const gridW = 44;
  const gridH = 44;
  const scale = 2;
  const g = createGrid(gridW, gridH);

  if (dna.species === 'cat') drawCatFrame(g, dna, view, pose);
  else if (dna.species === 'dog') drawDogFrame(g, dna, view, pose);
  else if (dna.species === 'bird') drawBirdFrame(g, dna, view, pose);
  else if (dna.species === 'duck') drawDuckFrame(g, dna, view, pose);
  else if (dna.species === 'koi') drawKoiFrame(g, dna, view, pose);
  else if (dna.species === 'deer') drawDeerFrame(g, dna, view, pose);
  else if (dna.species === 'squirrel') drawSquirrelFrame(g, dna, view, pose);
  else if (dna.species === 'butterfly') drawButterflyFrame(g, dna, view, pose);
  else if (dna.species === 'frog') drawFrogFrame(g, dna, view, pose);
  else if (dna.species === 'hedgehog') drawHedgehogFrame(g, dna, view, pose);
  else if (dna.species === 'raccoon_tanuki') drawTanukiFrame(g, dna, view, pose);
  else if (dna.species === 'flame_fox_cub') drawFoxCubFrame(g, dna, view, pose);
  else if (dna.species === 'jade_spirit_slime') drawSlimeFrame(g, dna, view, pose);
  else if (dna.species === 'shadow_lamp_cat') drawLampCatFrame(g, dna, view, pose);
  else if (dna.species === 'capybara') drawCapybaraFrame(g, dna, view, pose);
  else drawRabbitFrame(g, dna, view, pose);

  const c = document.createElement('canvas');
  c.width = gridW * scale;
  c.height = gridH * scale;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    if (mirrorX) {
      ctx.translate(c.width, 0);
      ctx.scale(-1, 1);
    }
    flushGridWithOutline(ctx, g, '#0B101D', scale);
  }
  return c;
}

const _critterAtlasCache = new Map();

export function getOrBakeCritterAtlas(dna) {
  const key = `v36_${dna.archetypeKey}`;
  if (_critterAtlasCache.has(key)) return _critterAtlasCache.get(key);

  // Dir 0: E, 1: SE, 2: S, 3: SW (mirror SE), 4: W (mirror E), 5: NW (mirror NE), 6: N, 7: NE
  const dirSpecs = [
    { view: 'E', mirror: false },
    { view: 'SE', mirror: false },
    { view: 'S', mirror: false },
    { view: 'SE', mirror: true },
    { view: 'E', mirror: true },
    { view: 'NE', mirror: true },
    { view: 'N', mirror: false },
    { view: 'NE', mirror: false },
  ];

  const dirs = dirSpecs.map(({ view, mirror }) => {
    const poseMap = {};
    for (const pose of POSES) {
      const canvas = renderCritterPoseCanvas(dna, view, pose, mirror);
      const tex = canvasToPixelTexture(canvas);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.22,
        side: THREE.DoubleSide,
      });
      mat.userData.sharedPixelMat = true;
      const depthMat = getAlphaCutoutDepthMaterial(tex, 0.25);
      poseMap[pose] = { tex, mat, depthMat };
    }
    return poseMap;
  });

  const entry = { dna, dirs };
  _critterAtlasCache.set(key, entry);
  return entry;
}

const _emoteMatCache = new Map();

export function getOrBakePixelEmoteMaterial(kind = 'heart') {
  if (_emoteMatCache.has(kind)) return _emoteMatCache.get(kind);
  const g = createGrid(16, 16);
  ellipsePx(g, 8, 7, 6.2, 5.2, '#FFFFFF');
  rectPx(g, 7, 12, 2, 2, '#FFFFFF');
  if (kind === '!') {
    rectPx(g, 7, 3, 2, 5, '#EF4444');
    rectPx(g, 7, 9, 2, 2, '#EF4444');
  } else if (kind === '?') {
    rectPx(g, 6, 3, 4, 1, '#0284C7');
    rectPx(g, 9, 4, 2, 2, '#0284C7');
    rectPx(g, 7, 6, 2, 2, '#0284C7');
    rectPx(g, 7, 9, 2, 2, '#0284C7');
  } else if (kind === 'zzz') {
    rectPx(g, 5, 4, 6, 1, '#6366F1');
    rectPx(g, 8, 5, 2, 1, '#6366F1');
    rectPx(g, 6, 6, 2, 1, '#6366F1');
    rectPx(g, 5, 8, 6, 1, '#6366F1');
  } else if (kind === 'star') {
    rectPx(g, 7, 3, 2, 8, '#F59E0B');
    rectPx(g, 4, 6, 8, 2, '#F59E0B');
    rectPx(g, 7, 6, 2, 2, '#FEF08A');
  } else {
    rectPx(g, 5, 4, 2, 3, '#F43F5E');
    rectPx(g, 9, 4, 2, 3, '#F43F5E');
    rectPx(g, 4, 5, 8, 2, '#F43F5E');
    rectPx(g, 5, 7, 6, 2, '#F43F5E');
    rectPx(g, 7, 9, 2, 2, '#F43F5E');
    setPx(g, 5, 5, '#FFE4E6');
  }
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    flushGridWithOutline(ctx, g, '#0F172A', 2);
  }
  const tex = canvasToPixelTexture(c);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  mat.userData.sharedPixelMat = true;
  const res = { tex, mat };
  _emoteMatCache.set(kind, res);
  return res;
}

export function markCritterAtlasTexturesNeedsUpdate() {
  for (const entry of _critterAtlasCache.values()) {
    for (const d of entry.dirs) {
      for (const p of Object.values(d)) {
        if (p.tex) p.tex.needsUpdate = true;
      }
    }
  }
  for (const em of _emoteMatCache.values()) {
    if (em.tex) em.tex.needsUpdate = true;
  }
}

export function headingTo8DirIndex(headingRad = 0) {
  let a = headingRad % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return Math.round((a / (Math.PI * 2)) * 8) % 8;
}
