/**
 * ShanghaiRoadAndSurfaceBuilder3D — Dedicated Multi-Material 3D Ground Layer Builder
 *
 * Strict vertical layering prevents ALL z-fighting:
 *   y = 0.000m : WorldFloorCanvas3D base bed (riverbeds, pond bed, twilight slate margin)
 *   y = 0.025m : Asphalt roads (`asphalt_road` — fine mineral grain, NOT cobblestone!)
 *   y = 0.036m : Painted road markings (double yellow, lane dashes, white zebra crosswalks)
 *   y = 0.055m : Landscaped park lawn turf pads (`park_lawn_turf` — matte botanical grass!)
 *   y = 0.075m : Painted Tennis & Basketball court acrylic surfaces (1:1 UV linework!)
 *   y = 0.00..0.11m : Solid 3D raised sidewalks, plazas & beveled granite curb rims + yellow blind paths (`盲道`)
 *   y = 0.190m : Building interior floor slabs (built in `ShanghaiModularAssembler3D`)
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  SHANGHAI_CAR_ROADS,
  SHANGHAI_SIDEWALK_ZONES,
  SHANGHAI_SPORTS_COURTS,
  SHANGHAI_LAWN_REGIONS,
  getHuangpuRibbon,
  getRoadIntersections,
  getResolvedRoadCrosswalks,
  sampleShanghaiRiverAt,
} from '../../data/shanghaiGeography.e518aa23.js';
import { getShanghaiSurfaceMaterial } from '../textures/ShanghaiSurfaceMaterials3D.bcb90cf6.js';

const PX = 32;
const to3D = (px) => px / PX;

const TILE_SIZE_M = {
  asphalt_road: 3.6,
  sidewalk_granite: 2.0,       // 4x4 => 0.50m x 0.50m pavers
  shikumen_bluestone: 1.8,     // 4x8 => 0.45m x 0.225m bluestone bricks
  bund_granite: 2.4,           // 4x6 => 0.60m x 0.40m granite slabs
  nanjing_promenade: 2.4,      // 6x6 => 0.40m x 0.40m sandstone tiles
  yuyuan_pebble_flagstone: 2.4,// 4x4 => 0.60m x 0.60m flagstones
  blind_path_yellow: 0.64,
  park_lawn_turf: 4.0,
};

function applyWorldSpaceBoxUVs(geo, tileSizeM, rotateTop90 = false) {
  if (!tileSizeM || !geo?.attributes?.position || !geo?.attributes?.normal || !geo?.attributes?.uv) return;
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    if (ny > 0.5) {
      if (rotateTop90) {
        uv.setXY(i, z / tileSizeM, x / tileSizeM);
      } else {
        uv.setXY(i, x / tileSizeM, z / tileSizeM);
      }
    } else if (nx > 0.5) {
      uv.setXY(i, z / tileSizeM, y / tileSizeM);
    } else {
      uv.setXY(i, x / tileSizeM, y / tileSizeM);
    }
  }
  uv.needsUpdate = true;
}

function applyWorldSpacePlanarUVs(geo, tileSizeM) {
  if (!tileSizeM || !geo?.attributes?.position || !geo?.attributes?.uv) return;
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / tileSizeM, pos.getZ(i) / tileSizeM);
  }
  uv.needsUpdate = true;
}

function addSlab(parent, x0Px, y0Px, wPx, hPx, topY, thickness, mat, {
  receiveShadow = true,
  castShadow = false,
  tileSizeM = 0,
  rotateTop90 = false,
} = {}) {
  const wM = to3D(wPx);
  const dM = to3D(hPx);
  const geo = new THREE.BoxGeometry(wM, thickness, dM);
  if (tileSizeM > 0) applyWorldSpaceBoxUVs(geo, tileSizeM, rotateTop90);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(to3D(x0Px + wPx * 0.5), topY - thickness * 0.5, to3D(y0Px + hPx * 0.5));
  mesh.receiveShadow = receiveShadow;
  mesh.castShadow = castShadow;
  mesh.userData.skipNormalPass = true;
  parent.add(mesh);
  return mesh;
}

function subtractIntervals(start, end, cuts) {
  let intervals = [[start, end]];
  for (const [c0, c1] of cuts) {
    const next = [];
    for (const [a, b] of intervals) {
      if (c1 <= a || c0 >= b) {
        next.push([a, b]);
      } else {
        if (c0 > a) next.push([a, c0]);
        if (c1 < b) next.push([c1, b]);
      }
    }
    intervals = next;
  }
  return intervals.filter(([a, b]) => b - a >= 16);
}

export function buildShanghaiMultiMaterialSurfaces3D(worldGroup) {
  const root = new THREE.Group();
  root.name = 'ShanghaiMultiMaterialSurfaces3D';

  const paintYellowMat = new THREE.MeshStandardMaterial({
    color: '#F2BD4B', roughness: 0.72, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: -1,
  });
  const paintWhiteMat = new THREE.MeshStandardMaterial({
    color: '#EBF0F5', roughness: 0.74, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: -1,
  });
  const curbRimMat = new THREE.MeshStandardMaterial({
    color: '#A7ACB2', roughness: 0.72, metalness: 0.04,
  });
  const tramRailMat = new THREE.MeshStandardMaterial({
    color: '#D4A53C', roughness: 0.34, metalness: 0.82,
  });
  paintYellowMat.userData.sharedPixelMat = true;
  paintWhiteMat.userData.sharedPixelMat = true;
  curbRimMat.userData.sharedPixelMat = true;
  tramRailMat.userData.sharedPixelMat = true;

  // ==================== 1. ASPHALT ROADS & PAINTED LANE MARKINGS ====================
  const asphaltMat = getShanghaiSurfaceMaterial('asphalt_road');
  for (const r of SHANGHAI_CAR_ROADS) {
    const rw = r.x1 - r.x0;
    const rh = r.y1 - r.y0;
    const cx = (r.x0 + r.x1) * 0.5;
    const cy = (r.y0 + r.y1) * 0.5;
    const roadStart = r.axis === 'h' ? r.x0 : r.y0;
    const roadEnd = r.axis === 'h' ? r.x1 : r.y1;
    const roadTopY = r.axis === 'v' ? 0.026 : 0.025;

    // Detect contiguous river-crossing spans so no asphalt or double-yellow lines render underwater!
    const waterSpans = [];
    let inW = false;
    let wStart = roadStart;
    for (let p = roadStart; p <= roadEnd; p += 16) {
      const hitW = r.axis === 'h'
        ? sampleShanghaiRiverAt(p, cy, 0).inWater
        : sampleShanghaiRiverAt(cx, p, 0).inWater;
      if (hitW && !inW) {
        inW = true;
        wStart = p;
      } else if (!hitW && inW) {
        inW = false;
        waterSpans.push([wStart, p]);
      }
    }
    if (inW) waterSpans.push([wStart, roadEnd]);

    const asphaltCuts = waterSpans.map(([a, b]) => [a + 16, b - 16]).filter(([a, b]) => b > a);
    const asphaltSpans = asphaltCuts.length ? subtractIntervals(roadStart, roadEnd, asphaltCuts) : [[roadStart, roadEnd]];
    for (const [s0, s1] of asphaltSpans) {
      if (r.axis === 'h') {
        addSlab(root, s0, r.y0, s1 - s0, rh, roadTopY, roadTopY, asphaltMat, {
          receiveShadow: true,
          castShadow: false,
          tileSizeM: TILE_SIZE_M.asphalt_road,
          rotateTop90: false,
        });
      } else {
        addSlab(root, r.x0, s0, rw, s1 - s0, roadTopY, roadTopY, asphaltMat, {
          receiveShadow: true,
          castShadow: false,
          tileSizeM: TILE_SIZE_M.asphalt_road,
          rotateTop90: true,
        });
      }
    }

    const intersections = getRoadIntersections(r);
    const crosswalks = getResolvedRoadCrosswalks(r);

    // Cut double yellow centerlines cleanly across intersection boxes, zebra crosswalks, stop lines & river water!
    const yellowCuts = [];
    for (const ix of intersections) yellowCuts.push([ix.start - 4, ix.end + 4]);
    for (const [w0, w1] of waterSpans) yellowCuts.push([w0 - 24, w1 + 24]);
    for (const cw of crosswalks) {
      const c0 = cw.stopSide < 0 ? cw.pos - 48 : cw.pos - 36;
      const c1 = cw.stopSide > 0 ? cw.pos + 48 : cw.pos + 36;
      yellowCuts.push([c0, c1]);
    }
    const yellowSpans = subtractIntervals(roadStart + 24, roadEnd - 24, yellowCuts);

    if (r.axis === 'h') {
      // Double yellow centerline segments (never crossing intersections or zebra stripes!)
      for (const [s0, s1] of yellowSpans) {
        addSlab(root, s0, cy - 6, s1 - s0, 3.5, 0.036, 0.008, paintYellowMat, { receiveShadow: false });
        addSlab(root, s0, cy + 2.5, s1 - s0, 3.5, 0.036, 0.008, paintYellowMat, { receiveShadow: false });
      }
      if (r.lanes >= 4) {
        for (let sx = r.x0 + 48; sx < r.x1 - 64; sx += 112) {
          const sx1 = sx + 48;
          let blocked = false;
          for (const ix of intersections) {
            if (sx1 > ix.start - 10 && sx < ix.end + 10) { blocked = true; break; }
          }
          if (!blocked) {
            for (const cw of crosswalks) {
              if (sx1 > cw.pos - 48 && sx < cw.pos + 48) { blocked = true; break; }
            }
          }
          if (blocked) continue;
          addSlab(root, sx, r.y0 + rh * 0.25 - 1.5, 48, 3.2, 0.036, 0.008, paintWhiteMat, { receiveShadow: false });
          addSlab(root, sx, r.y0 + rh * 0.75 - 1.5, 48, 3.2, 0.036, 0.008, paintWhiteMat, { receiveShadow: false });
        }
      }
      // Crisp white zebra crosswalks + approaching-lane stop lines
      const spanY = (r.y1 - 14) - (r.y0 + 14);
      const stripeT = 12;
      const countY = Math.max(1, Math.floor((spanY + 12) / 24));
      const pitchY = countY > 1 ? (spanY - stripeT) / (countY - 1) : 0;
      for (const cw of crosswalks) {
        for (let i = 0; i < countY; i++) {
          addSlab(root, cw.pos - 26, r.y0 + 14 + i * pitchY, 52, stripeT, 0.038, 0.008, paintWhiteMat, { receiveShadow: false });
        }
        if (cw.stopSide !== 0) {
          const stopX = cw.pos + cw.stopSide * 38;
          const sy0 = cw.stopSide < 0 ? cy + 8 : r.y0 + 12;
          const sy1 = cw.stopSide < 0 ? r.y1 - 12 : cy - 8;
          addSlab(root, stopX - 3.5, sy0, 7, sy1 - sy0, 0.038, 0.008, paintWhiteMat, { receiveShadow: false });
        }
      }
    } else {
      for (const [s0, s1] of yellowSpans) {
        addSlab(root, cx - 5.5, s0, 3.2, s1 - s0, 0.036, 0.008, paintYellowMat, { receiveShadow: false });
        addSlab(root, cx + 2.5, s0, 3.2, s1 - s0, 0.036, 0.008, paintYellowMat, { receiveShadow: false });
      }
      const spanX = (r.x1 - 14) - (r.x0 + 14);
      const stripeT = 12;
      const countX = Math.max(1, Math.floor((spanX + 12) / 24));
      const pitchX = countX > 1 ? (spanX - stripeT) / (countX - 1) : 0;
      for (const cw of crosswalks) {
        for (let i = 0; i < countX; i++) {
          addSlab(root, r.x0 + 14 + i * pitchX, cw.pos - 26, stripeT, 52, 0.038, 0.008, paintWhiteMat, { receiveShadow: false });
        }
        if (cw.stopSide !== 0) {
          const stopY = cw.pos + cw.stopSide * 38;
          const sx0 = cw.stopSide < 0 ? r.x0 + 12 : cx + 8;
          const sx1 = cw.stopSide < 0 ? cx - 8 : r.x1 - 12;
          addSlab(root, sx0, stopY - 3.5, sx1 - sx0, 7, 0.038, 0.008, paintWhiteMat, { receiveShadow: false });
        }
      }
    }
  }

  // ==================== 2. RAISED 3D SIDEWALKS, DISTRICT PLAZAS & BLIND PATHS (`盲道`) ====================
  const blindPathMat = getShanghaiSurfaceMaterial('blind_path_yellow');
  for (const sw of SHANGHAI_SIDEWALK_ZONES) {
    const mat = getShanghaiSurfaceMaterial(sw.material);
    const tileM = TILE_SIZE_M[sw.material] || 2.0;
    addSlab(root, sw.x, sw.y, sw.w, sw.h, 0.11, 0.11, mat, {
      receiveShadow: true,
      castShadow: false,
      tileSizeM: tileM,
    });

    // Subtle raised bevel curbstone trim along all 4 edges
    addSlab(root, sw.x, sw.y, sw.w, 10, 0.12, 0.025, curbRimMat, { receiveShadow: true });
    addSlab(root, sw.x, sw.y + sw.h - 10, sw.w, 10, 0.12, 0.025, curbRimMat, { receiveShadow: true });
    addSlab(root, sw.x, sw.y, 10, sw.h, 0.12, 0.025, curbRimMat, { receiveShadow: true });
    addSlab(root, sw.x + sw.w - 10, sw.y, 10, sw.h, 0.12, 0.025, curbRimMat, { receiveShadow: true });

    // Tactile yellow ridged blind path (`盲道`) inlaid flush into main sidewalks!
    if (sw.hasBlindPath) {
      if (sw.blindAxis === 'h') {
        addSlab(root, sw.x + 28, sw.y + (sw.blindOffset || 36), sw.w - 56, 20, 0.118, 0.012, blindPathMat, {
          receiveShadow: true,
          tileSizeM: TILE_SIZE_M.blind_path_yellow,
        });
      } else {
        addSlab(root, sw.x + (sw.blindOffset || 36), sw.y + 28, 20, sw.h - 56, 0.118, 0.012, blindPathMat, {
          receiveShadow: true,
          tileSizeM: TILE_SIZE_M.blind_path_yellow,
          rotateTop90: true,
        });
      }
    }
  }

  // Nanjing East Rd inlaid brass tram rails on the raised promenade (`y = 2270`)
  addSlab(root, 1100, 2254, 2400, 5.5, 0.122, 0.016, tramRailMat, { receiveShadow: false });
  addSlab(root, 1100, 2282, 2400, 5.5, 0.122, 0.016, tramRailMat, { receiveShadow: false });

  // ==================== 3. PARK LAWN TURF PADS (WORLD-SPACE METER UVs!) ====================
  const turfMat = getShanghaiSurfaceMaterial('park_lawn_turf');
  const bundMat = getShanghaiSurfaceMaterial('bund_granite');
  const ps = SHANGHAI_LAWN_REGIONS.peoplesSquare;
  const lj = SHANGHAI_LAWN_REGIONS.lujiazuiOval;
  const op = SHANGHAI_LAWN_REGIONS.orientalPearlPad;

  // People's Square Circular Green Plaza (sits cleanly ABOVE `sw_peoples_sq` granite slab at y = 0.11m!)
  const psTurfGeo = new THREE.CylinderGeometry(to3D(ps.r), to3D(ps.r + 4), 0.04, 32);
  applyWorldSpacePlanarUVs(psTurfGeo, TILE_SIZE_M.park_lawn_turf);
  const psTurf = new THREE.Mesh(psTurfGeo, turfMat);
  psTurf.position.set(to3D(ps.x), ps.turfTopY - 0.02, to3D(ps.y));
  psTurf.receiveShadow = true;
  psTurf.userData.skipNormalPass = true;
  root.add(psTurf);

  const psCurb = new THREE.Mesh(
    new THREE.TorusGeometry(to3D(ps.r + 2), 0.16, 8, 36),
    curbRimMat
  );
  psCurb.rotation.x = Math.PI * 0.5;
  psCurb.position.set(to3D(ps.x), 0.12, to3D(ps.y));
  psCurb.userData.skipNormalPass = true;
  root.add(psCurb);

  // Lujiazui Central Park Large Oval Emerald Lawn wrapping Oriental Pearl & Trio!
  const ljGeo = new THREE.CylinderGeometry(1, 1, lj.turfTopY, 40);
  ljGeo.scale(to3D(lj.rx), 1, to3D(lj.ry));
  applyWorldSpacePlanarUVs(ljGeo, TILE_SIZE_M.park_lawn_turf);
  const ljTurf = new THREE.Mesh(ljGeo, turfMat);
  ljTurf.position.set(to3D(lj.x), lj.turfTopY * 0.5, to3D(lj.y));
  ljTurf.receiveShadow = true;
  ljTurf.userData.skipNormalPass = true;
  root.add(ljTurf);

  // Oriental Pearl Luminous Plaza Pad seated over the park lawn
  const opPadGeo = new THREE.CylinderGeometry(to3D(op.r - 10), to3D(op.r), 0.09, 36);
  applyWorldSpacePlanarUVs(opPadGeo, TILE_SIZE_M.bund_granite);
  const opPad = new THREE.Mesh(opPadGeo, bundMat);
  opPad.position.set(to3D(op.x), 0.045, to3D(op.y));
  opPad.receiveShadow = true;
  opPad.userData.skipNormalPass = true;
  root.add(opPad);

  // Curved Huangpu Bund granite edge accent along west embankment (`y = 0.09m`)
  const hp = getHuangpuRibbon();
  for (let i = 2; i < hp.leftBank.length - 2; i += 2) {
    const a = hp.leftBank[i];
    const b = hp.leftBank[Math.min(hp.leftBank.length - 1, i + 2)];
    const mx = (a.x + b.x) * 0.5 + hp.normals[i].x * 70;
    const my = (a.y + b.y) * 0.5 + hp.normals[i].y * 70;
    if (mx < 80 || mx > 7600 || my < 80 || my > 5280) continue;
    const segLen = Math.hypot(b.x - a.x, b.y - a.y) + 22;
    const yaw = Math.atan2(b.x - a.x, b.y - a.y);
    const slabGeo = new THREE.BoxGeometry(to3D(142), 0.09, to3D(segLen));
    applyWorldSpaceBoxUVs(slabGeo, TILE_SIZE_M.bund_granite);
    const slab = new THREE.Mesh(slabGeo, bundMat);
    slab.position.set(to3D(mx), 0.045, to3D(my));
    slab.rotation.y = yaw;
    slab.receiveShadow = true;
    slab.userData.skipNormalPass = true;
    root.add(slab);
  }

  // ==================== 4. PAINTED SPORTS COURTS (2 TENNIS + 2 BASKETBALL — 1:1 UV!) ====================
  for (const c of SHANGHAI_SPORTS_COURTS) {
    const matKey = c.kind === 'tennis'
      ? `tennis_court_acrylic_${c.orientation}`
      : `basketball_court_acrylic_${c.orientation}`;
    const cMat = getShanghaiSurfaceMaterial(matKey);
    const plane = new THREE.Mesh(new THREE.BoxGeometry(to3D(c.w), 0.035, to3D(c.h)), cMat);
    plane.position.set(to3D(c.x + c.w * 0.5), 0.125, to3D(c.y + c.h * 0.5));
    plane.receiveShadow = true;
    plane.userData.skipNormalPass = true;
    root.add(plane);
  }

  worldGroup.add(root);
  return root;
}
