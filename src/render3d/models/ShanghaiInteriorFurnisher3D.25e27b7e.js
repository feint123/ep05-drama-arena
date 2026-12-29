/**
 * ShanghaiInteriorFurnisher3D — Semantic In-World Seamless Interior Layouts for ALL 58+ Shanghai Buildings
 *
 * Strictly shares layout coordinates between `buildSeamlessInteriorColliders(b)` (physics)
 * and `populateSeamlessInterior3D(...)` (Blender `Furn_*` GLB assets + live indoor NPC),
 * guaranteeing wide unobstructed entry aisles from every building's South doorway!
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import { createCitizenRig } from '../../render/CitizenRigFactory.8d2b3d80.js';
import { createNeonSignTexture } from '../HD2DTextures.8b95352e.js';
import { mountShanghaiGlbAsset, getShanghaiHydrationGeneration } from './BlenderShanghaiLandmarks3D.a09c58e2.js';

const PX = 32;
const to3D = (px) => px / PX;

/**
 * Returns local furniture items `(lxM, lzM, ry, asset, colW_M, colD_M)` strictly inside `(bwM, bdM)`,
 * keeping the South doorway corridor (`|lxM| < 1.1m, lzM > 0.2m`) wide open for effortless walk-in!
 */
export function resolveInteriorFurnitureLayout(interiorType = 'convenience', bwM = 8.0, bdM = 5.8) {
  const hw = bwM * 0.5 - 0.55;
  const hd = bdM * 0.5 - 0.55;
  const items = [];
  let npc = { role: 'shop_clerk', lx: 0, lz: -hd + 0.9, facing: 1 };
  let wallPoster = '欢迎光临';
  let rugColor = '#334155';

  switch (interiorType) {
    case 'convenience':
      items.push(
        { asset: 'Furn_CashierCounter', lx: hw - 1.35, lz: hd - 0.95, ry: Math.PI * 0.5, cw: 0.9, cd: 2.0 },
        { asset: 'Furn_DrinkCooler', lx: -hw + 1.05, lz: -hd + 0.42, ry: 0, cw: 1.7, cd: 0.72 },
        { asset: 'Furn_DrinkCooler', lx: 0.0, lz: -hd + 0.42, ry: 0, cw: 1.7, cd: 0.72 },
        { asset: 'Furn_ShelfGrocery', lx: -hw + 1.18, lz: 0.42, ry: 0, cw: 1.95, cd: 0.7 },
        { asset: 'Furn_ShelfGrocery', lx: hw - 2.35, lz: -0.45, ry: 0, cw: 1.95, cd: 0.7 },
        { asset: 'Furn_PottedPlant', lx: -hw + 0.35, lz: hd - 0.35, ry: 0, cw: 0.48, cd: 0.48 }
      );
      npc = { role: 'shop_clerk', lx: hw - 0.55, lz: hd - 1.0, facing: -1 };
      wallPoster = '24H 鲜食 · 冰饮 · 零食';
      rugColor = '#0F766E';
      break;

    case 'bbq_restaurant':
      items.push(
        { asset: 'Furn_CashierCounter', lx: 0.0, lz: -hd + 0.78, ry: 0, cw: 2.2, cd: 0.78 },
        { asset: 'Furn_DiningTableSet', lx: -hw + 1.28, lz: -0.15, ry: 0, cw: 1.5, cd: 1.2 },
        { asset: 'Furn_DiningTableSet', lx: hw - 1.28, lz: -0.15, ry: 0, cw: 1.5, cd: 1.2 },
        { asset: 'Furn_WoodenBench', lx: -hw + 1.15, lz: hd - 0.52, ry: 0, cw: 1.65, cd: 0.46 },
        { asset: 'Furn_WoodenBench', lx: hw - 1.15, lz: hd - 0.52, ry: 0, cw: 1.65, cd: 0.46 },
        { asset: 'Furn_PottedPlant', lx: hw - 0.38, lz: -hd + 0.48, ry: 0, cw: 0.48, cd: 0.48 }
      );
      npc = { role: 'izakaya_chef', lx: 0.0, lz: -hd + 0.16, facing: 1 };
      wallPoster = '招牌生煎 · 云海热菜';
      rugColor = '#7F1D1D';
      break;

    case 'cafe_florist':
      items.push(
        { asset: 'Furn_CafeBarCounter', lx: -hw + 1.65, lz: -hd + 0.75, ry: 0, cw: 2.4, cd: 0.80 },
        { asset: 'Furn_Bookshelf', lx: hw - 1.05, lz: -hd + 0.35, ry: 0, cw: 1.6, cd: 0.48 },
        { asset: 'Furn_SofaLounge', lx: hw - 1.38, lz: 0.52, ry: -Math.PI * 0.5, cw: 1.15, cd: 1.8 },
        { asset: 'Furn_DiningTableSet', lx: -hw + 1.25, lz: 0.75, ry: 0, cw: 1.45, cd: 1.15 },
        { asset: 'Furn_PottedPlant', lx: -hw + 0.35, lz: hd - 0.38, ry: 0, cw: 0.48, cd: 0.48 },
        { asset: 'Furn_PottedPlant', lx: hw - 0.35, lz: hd - 0.38, ry: 0, cw: 0.48, cd: 0.48 }
      );
      npc = { role: 'shop_clerk', lx: -hw + 1.55, lz: -hd + 0.12, facing: 1 };
      wallPoster = '手冲咖啡 · 鲜花茶点';
      rugColor = '#14532D';
      break;

    case 'bookstore_shop':
      items.push(
        { asset: 'Furn_Bookshelf', lx: -hw + 1.05, lz: -hd + 0.36, ry: 0, cw: 1.6, cd: 0.46 },
        { asset: 'Furn_Bookshelf', lx: hw - 1.05, lz: -hd + 0.36, ry: 0, cw: 1.6, cd: 0.46 },
        { asset: 'Furn_ShelfGrocery', lx: -hw + 1.18, lz: 0.55, ry: 0, cw: 1.9, cd: 0.68 },
        { asset: 'Furn_CashierCounter', lx: hw - 1.35, lz: 0.62, ry: Math.PI * 0.5, cw: 0.88, cd: 1.9 },
        { asset: 'Furn_WoodenBench', lx: 0.0, lz: -0.25, ry: 0, cw: 1.7, cd: 0.46 },
        { asset: 'Furn_PottedPlant', lx: -hw + 0.35, lz: hd - 0.35, ry: 0, cw: 0.48, cd: 0.48 }
      );
      npc = { role: 'shop_clerk', lx: hw - 0.55, lz: 0.62, facing: -1 };
      wallPoster = '云海书局 · 复古画册';
      rugColor = '#1E3A8A';
      break;

    case 'shikumen_home':
      items.push(
        { asset: 'Furn_SofaLounge', lx: -hw + 1.48, lz: -hd + 1.08, ry: 0, cw: 2.0, cd: 1.15 },
        { asset: 'Furn_Bookshelf', lx: hw - 1.05, lz: -hd + 0.36, ry: 0, cw: 1.6, cd: 0.46 },
        { asset: 'Furn_DiningTableSet', lx: hw - 1.32, lz: 0.72, ry: 0, cw: 1.45, cd: 1.15 },
        { asset: 'Furn_WoodenBench', lx: -hw + 1.18, lz: hd - 0.50, ry: 0, cw: 1.7, cd: 0.46 },
        { asset: 'Furn_PottedPlant', lx: -hw + 0.36, lz: -hd + 0.45, ry: 0, cw: 0.48, cd: 0.48 }
      );
      npc = { role: 'vip_host', lx: 0.25, lz: -hd + 1.15, facing: -1 };
      wallPoster = '赤砖老宅客堂';
      rugColor = '#7C2D12';
      break;

    case 'arcade_vinyl_studio':
      items.push(
        { asset: 'Furn_CafeBarCounter', lx: 0.0, lz: -hd + 0.72, ry: 0, cw: 2.5, cd: 0.78 },
        { asset: 'Furn_SofaLounge', lx: -hw + 1.35, lz: 0.55, ry: Math.PI * 0.5, cw: 1.15, cd: 1.85 },
        { asset: 'Furn_SofaLounge', lx: hw - 1.35, lz: 0.55, ry: -Math.PI * 0.5, cw: 1.15, cd: 1.85 },
        { asset: 'Furn_PottedPlant', lx: -hw + 0.36, lz: -hd + 0.48, ry: 0, cw: 0.48, cd: 0.48 },
        { asset: 'Furn_PottedPlant', lx: hw - 0.36, lz: -hd + 0.48, ry: 0, cw: 0.48, cd: 0.48 }
      );
      npc = { role: 'vip_host', lx: 0.0, lz: -hd + 0.14, facing: 1 };
      wallPoster = '不夜云海 · 黑胶舞厅';
      rugColor = '#581C87';
      break;

    default: // bank_auction, hotel_banquet, mecha_lab, rider_metro_hub
      items.push(
        { asset: 'Furn_OfficeDesk', lx: -hw + 1.25, lz: -hd + 0.92, ry: 0, cw: 1.7, cd: 1.05 },
        { asset: 'Furn_CashierCounter', lx: hw - 1.45, lz: -hd + 0.85, ry: 0, cw: 2.1, cd: 0.82 },
        { asset: 'Furn_SofaLounge', lx: -hw + 1.42, lz: 0.68, ry: Math.PI * 0.5, cw: 1.15, cd: 1.85 },
        { asset: 'Furn_WoodenBench', lx: hw - 1.28, lz: hd - 0.54, ry: 0, cw: 1.7, cd: 0.46 },
        { asset: 'Furn_PottedPlant', lx: 0.0, lz: -hd + 0.45, ry: 0, cw: 0.48, cd: 0.48 }
      );
      npc = { role: 'vip_host', lx: hw - 1.35, lz: -hd + 0.25, facing: 1 };
      wallPoster = '贵宾接待大厅';
      rugColor = '#1E293B';
      break;
  }

  return { items, npc, wallPoster, rugColor };
}

/**
 * Pure-math physics colliders matching placed interior furniture!
 */
export function buildSeamlessInteriorColliders(b) {
  if (!b || b.enterable === false || b.isFluidPavilion) return [];
  const bwPx = b.w || 256;
  const bdPx = b.d || 184;
  const cx = (b.x || 0) + bwPx * 0.5;
  const cy = (b.y || 96) + bdPx * 0.5;
  const { items } = resolveInteriorFurnitureLayout(b.interiorType || 'convenience', to3D(bwPx), to3D(bdPx));
  const cols = [];
  for (const it of items) {
    // Keep very small potted plants non-blocking so walking never snags
    if (it.asset === 'Furn_PottedPlant') continue;
    cols.push({
      x: cx + it.lx * PX,
      y: cy + it.lz * PX,
      w: Math.max(18, it.cw * PX * 0.82),
      h: Math.max(18, it.cd * PX * 0.82),
      invisible: true,
      buildingId: b.id,
      isInteriorFurn: true,
    });
  }
  return cols;
}

function buildInlineNpcSprite(role, sceneId, seed) {
  const g = new THREE.Group();
  const citizen = createCitizenRig(seed, { sceneId, role });
  const rig = citizen.rig || citizen;
  rig.update(0.016, { vx: 0, vy: 0, facing: 1 });

  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.scale(0.64, 0.64);
  rig.render(ctx, 75, 134, { facing: 1, hitFlash: false, isFever: false });
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.2,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.42), mat);
  mesh.position.y = 0.68;
  mesh.rotation.x = -0.58;
  g.add(mesh);
  return { group: g, tex, mesh };
}

/**
 * Hydrates a Shanghai building's hollow 1F interior with Blender `Furn_*` assets,
 * area rug, wall menu/poster, welcome doormat, and indoor NPC!
 */
export function populateSeamlessInterior3D(interiorGroup, spec, { bw, bd, genId = getShanghaiHydrationGeneration() }) {
  const iType = spec.interiorType || 'convenience';
  const { items, npc, wallPoster, rugColor } = resolveInteriorFurnitureLayout(iType, bw, bd);

  // Welcome doormat at South doorway threshold
  const matMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.025, 0.72),
    new THREE.MeshStandardMaterial({ color: '#9A3412', roughness: 0.92 })
  );
  matMesh.position.set(0, 0.205, bd * 0.5 - 0.55);
  matMesh.receiveShadow = true;
  interiorGroup.add(matMesh);

  // Center area rug matching room theme
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(1.8, bw * 0.52), 0.018, Math.max(1.4, bd * 0.44)),
    new THREE.MeshStandardMaterial({ color: rugColor, roughness: 0.95 })
  );
  rug.position.set(0, 0.198, 0.12);
  rug.receiveShadow = true;
  interiorGroup.add(rug);

  // Mount all Blender `Furn_*` assets at floor height y = 0.19m!
  for (const it of items) {
    mountShanghaiGlbAsset(interiorGroup, it.asset, {
      x: it.lx,
      y: 0.19,
      z: it.lz,
      rotationY: it.ry,
      scale: 0.96,
      generationId: genId,
      castShadow: true,
      receiveShadow: true,
    });
  }

  // Interior back-wall menu / theme sign banner (proud of rotated Mod_*_1F_Wall inner face)
  const posterTex = createNeonSignTexture(`${spec.sign || '云海小店'} · ${wallPoster}`, '#182230', '#FEF08A', false);
  const pFrame = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.7 });
  const pFace = new THREE.MeshBasicMaterial({ map: posterTex });
  const poster = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(bw * 0.60, 3.6), 0.52, 0.08),
    [pFrame, pFrame, pFrame, pFrame, pFace, pFrame]
  );
  poster.position.set(0, 1.92, -bd * 0.5 + 0.52);
  interiorGroup.add(poster);

  // Indoor NPC clerk / chef / resident
  const npcSeed = Math.abs(Math.round((spec.x || 11) * 17 + (spec.y || 23) * 31));
  const npcNode = buildInlineNpcSprite(npc.role, 'ep01_dragon_king', npcSeed);
  npcNode.group.position.set(npc.lx, 0.19, npc.lz);
  interiorGroup.add(npcNode.group);

  // Subtle warm ceiling bounce point pool mesh
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(Math.min(bw, bd) * 0.44, 20),
    new THREE.MeshBasicMaterial({
      color: '#FFE0A3', transparent: true, opacity: 0.10, depthWrite: false, blending: THREE.AdditiveBlending,
    })
  );
  pool.rotation.x = -Math.PI * 0.5;
  pool.position.set(0, 0.21, -0.2);
  pool.userData.skipNormalPass = true;
  interiorGroup.add(pool);
}
