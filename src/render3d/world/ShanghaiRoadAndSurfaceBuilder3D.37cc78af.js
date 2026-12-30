/**
 * ShanghaiRoadAndSurfaceBuilder3D — 【云海天穹 · 黄金环岛】360° 圆形城市台地、4 条同心环岛公路、8 条放射状星光大道与中心万层金库广场构建器
 *
 * 严格分层高度杜绝 Z-Fighting：
 *   y = 0.000m : WorldFloorCanvas3D 基础圆盘
 *   y = 0.045m : 圆形花岗岩街区台地 (`R = 0 .. 89.0m`)
 *   y = 0.058m : 内环护卫塔翡翠草坪公园带 (`R = 17.5m .. 33.2m`)
 *   y = 0.072m : 4 条同心环岛沥青大道 + 8 条放射状沥青主干道 (`asphalt_road`)
 *   y = 0.084m : 双黄中心线、环岛白色虚线、放射路口白色斑马线
 *   y = 0.098m : 岛心【万层通天金库巨塔】鎏金花岗岩圣殿圆盘 (`R = 0 .. 17.5m`) + 外环滨海花岗岩堤岸步道环
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  ISLAND_CENTER_X,
  ISLAND_CENTER_Y,
  R_CITADEL_PLAZA,
  R_RING_ROAD_INNER,
  R_CITY_APRON_EDGE,
  R_COASTAL_PROMENADE,
  RADIAL_AVENUE_COUNT,
  RADIAL_ROAD_HALF_W_PX,
  RING_ROADS,
} from '../../data/circularIslandGeography.b73d6b15.js';
import { getShanghaiSurfaceMaterial } from '../textures/ShanghaiSurfaceMaterials3D.6853a4f5.js';

const PX = 32;
const to3D = (px) => px / PX;

function applyWorldPlanarUVs(geo, tileSizeM = 2.4, centerX = 0, centerZ = 0) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!pos || !uv || !tileSizeM) return;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (centerX + pos.getX(i)) / tileSizeM, (centerZ + pos.getZ(i)) / tileSizeM);
  }
  uv.needsUpdate = true;
}

function buildFlatAnnulusGeo(rInM, rOutM, segTheta = 96, tileSizeM = 2.4, cxM = 120, czM = 120) {
  const geo = new THREE.RingGeometry(Math.max(0.01, rInM), rOutM, segTheta, 1);
  geo.rotateX(-Math.PI * 0.5);
  applyWorldPlanarUVs(geo, tileSizeM, cxM, czM);
  return geo;
}

export function buildShanghaiMultiMaterialSurfaces3D(worldGroup) {
  const root = new THREE.Group();
  root.name = 'CircularIslandMultiMaterialSurfaces3D';

  const cxM = to3D(ISLAND_CENTER_X);
  const czM = to3D(ISLAND_CENTER_Y);

  const graniteMat = getShanghaiSurfaceMaterial('sidewalk_granite');
  const bundMat = getShanghaiSurfaceMaterial('bund_granite');
  const promenadeMat = getShanghaiSurfaceMaterial('nanjing_promenade');
  const turfMat = getShanghaiSurfaceMaterial('park_lawn_turf');
  const asphaltMat = getShanghaiSurfaceMaterial('asphalt_road');

  const paintYellowMat = new THREE.MeshStandardMaterial({
    color: '#FACC15', roughness: 0.65, metalness: 0.08, polygonOffset: true, polygonOffsetFactor: -1,
  });
  const paintWhiteMat = new THREE.MeshStandardMaterial({
    color: '#F1F5F9', roughness: 0.72, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: -1,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: '#D8A642', roughness: 0.30, metalness: 0.82,
  });
  const curbRimMat = new THREE.MeshStandardMaterial({
    color: '#94A3B8', roughness: 0.72, metalness: 0.05,
  });
  paintYellowMat.userData.sharedPixelMat = true;
  paintWhiteMat.userData.sharedPixelMat = true;
  goldTrimMat.userData.sharedPixelMat = true;
  curbRimMat.userData.sharedPixelMat = true;

  // ==================== 1. CIRCULAR CITY GRANITE BASE TERRACE (`R = 0 .. 89.0m`) ====================
  const cityDiscGeo = new THREE.CylinderGeometry(to3D(R_CITY_APRON_EDGE), to3D(R_CITY_APRON_EDGE + 18), 0.09, 96);
  applyWorldPlanarUVs(cityDiscGeo, 2.2, cxM, czM);
  const cityDisc = new THREE.Mesh(cityDiscGeo, graniteMat);
  cityDisc.position.set(cxM, 0.045, czM);
  cityDisc.receiveShadow = true;
  cityDisc.userData.skipNormalPass = true;
  root.add(cityDisc);

  // Outer Coastal Seawall Granite Curb Ring separating City Promenade from Golden Sand Beach!
  const seawallCurb = new THREE.Mesh(
    new THREE.TorusGeometry(to3D(R_CITY_APRON_EDGE), 0.18, 8, 96),
    curbRimMat
  );
  seawallCurb.rotation.x = Math.PI * 0.5;
  seawallCurb.position.set(cxM, 0.095, czM);
  seawallCurb.userData.skipNormalPass = true;
  root.add(seawallCurb);

  // Warm Sandstone Coastal Boardwalk Belt just inside beach edge
  const boardwalkMesh = new THREE.Mesh(
    buildFlatAnnulusGeo(to3D(R_COASTAL_PROMENADE + 74), to3D(R_CITY_APRON_EDGE - 4), 96, 2.4, cxM, czM),
    promenadeMat
  );
  boardwalkMesh.position.set(cxM, 0.094, czM);
  boardwalkMesh.receiveShadow = true;
  boardwalkMesh.userData.skipNormalPass = true;
  root.add(boardwalkMesh);

  // ==================== 2. INNER GUARDIAN TOWER EMERALD LAWN RING (`R = 17.5m .. 33.1m`) ====================
  const lawnMesh = new THREE.Mesh(
    buildFlatAnnulusGeo(to3D(R_CITADEL_PLAZA), to3D(R_RING_ROAD_INNER - 74), 80, 3.8, cxM, czM),
    turfMat
  );
  lawnMesh.position.set(cxM, 0.058, czM);
  lawnMesh.receiveShadow = true;
  lawnMesh.userData.skipNormalPass = true;
  root.add(lawnMesh);

  // ==================== 3. 4 CONCENTRIC RING ASPHALT BOULEVARDS ====================
  for (const rr of RING_ROADS) {
    const rMidM = to3D(rr.radiusPx);
    const hwM = to3D(rr.halfWidthPx);
    const ringAsphalt = new THREE.Mesh(
      buildFlatAnnulusGeo(rMidM - hwM, rMidM + hwM, 96, 3.6, cxM, czM),
      asphaltMat
    );
    ringAsphalt.position.set(cxM, 0.072, czM);
    ringAsphalt.receiveShadow = true;
    ringAsphalt.userData.skipNormalPass = true;
    root.add(ringAsphalt);

    // Crisp double-yellow circular centerline!
    for (const offM of [-0.11, 0.11]) {
      const yLine = new THREE.Mesh(
        buildFlatAnnulusGeo(rMidM + offM - 0.045, rMidM + offM + 0.045, 96, 2.0, cxM, czM),
        paintYellowMat
      );
      yLine.position.set(cxM, 0.083, czM);
      yLine.userData.skipNormalPass = true;
      root.add(yLine);
    }
  }

  // ==================== 4. 8 RADIAL GRAND BOULEVARDS CONVERGING TO THE 10,000-FLOOR SPIRE ====================
  const rStartM = to3D(R_CITADEL_PLAZA - 16);
  const rEndM = to3D(R_COASTAL_PROMENADE + 72);
  const radialLenM = rEndM - rStartM;
  const radialMidRM = (rStartM + rEndM) * 0.5;
  const radialWM = to3D(RADIAL_ROAD_HALF_W_PX * 2);

  for (let k = 0; k < RADIAL_AVENUE_COUNT; k++) {
    const theta = (k * Math.PI * 2) / RADIAL_AVENUE_COUNT;
    const rx = cxM + Math.cos(theta) * radialMidRM;
    const rz = czM + Math.sin(theta) * radialMidRM;
    const rotY = -theta;

    const aveGeo = new THREE.PlaneGeometry(radialLenM, radialWM);
    aveGeo.rotateX(-Math.PI * 0.5);
    applyWorldPlanarUVs(aveGeo, 3.6, rx, rz);
    const aveMesh = new THREE.Mesh(aveGeo, asphaltMat);
    aveMesh.position.set(rx, 0.074, rz);
    aveMesh.rotation.y = rotY;
    aveMesh.receiveShadow = true;
    aveMesh.userData.skipNormalPass = true;
    root.add(aveMesh);

    // Radial double-yellow lines pointing straight like a giant compass arrow at the 10,000-Floor Spire!
    for (const sideOff of [-0.11, 0.11]) {
      const lineGeo = new THREE.PlaneGeometry(radialLenM - 1.8, 0.09);
      lineGeo.rotateX(-Math.PI * 0.5);
      const lineMesh = new THREE.Mesh(lineGeo, paintYellowMat);
      lineMesh.position.set(
        rx - Math.sin(theta) * sideOff,
        0.085,
        rz + Math.cos(theta) * sideOff
      );
      lineMesh.rotation.y = rotY;
      lineMesh.userData.skipNormalPass = true;
      root.add(lineMesh);
    }

    // Zebra crosswalk stripes at each ring-road intersection along the 8 radial avenues
    for (const rr of RING_ROADS) {
      const crossRM = to3D(rr.radiusPx - rr.halfWidthPx - 36);
      if (crossRM <= rStartM + 1.2) continue;
      for (let s = -3; s <= 3; s++) {
        const lat = s * 0.62;
        const zx = cxM + Math.cos(theta) * crossRM - Math.sin(theta) * lat;
        const zz = czM + Math.sin(theta) * crossRM + Math.cos(theta) * lat;
        const zGeo = new THREE.PlaneGeometry(1.45, 0.30);
        zGeo.rotateX(-Math.PI * 0.5);
        const zMesh = new THREE.Mesh(zGeo, paintWhiteMat);
        zMesh.position.set(zx, 0.086, zz);
        zMesh.rotation.y = rotY;
        zMesh.userData.skipNormalPass = true;
        root.add(zMesh);
      }
    }
  }

  // ==================== 5. CENTRAL 10,000-FLOOR SPIRE IMPERIAL GOLDEN PLAZA (`R = 0 .. 17.5m`) ====================
  const plazaR = to3D(R_CITADEL_PLAZA);
  const plazaGeo = new THREE.CylinderGeometry(plazaR - 0.15, plazaR + 0.15, 0.10, 64);
  applyWorldPlanarUVs(plazaGeo, 2.4, cxM, czM);
  const plazaDisc = new THREE.Mesh(plazaGeo, bundMat);
  plazaDisc.position.set(cxM, 0.050, czM);
  plazaDisc.receiveShadow = true;
  plazaDisc.userData.skipNormalPass = true;
  root.add(plazaDisc);

  // Concentric inlaid brushed-gold compass rings framing the 10,000-Floor Spire!
  for (const ringRM of [plazaR - 0.35, plazaR * 0.68, 7.6]) {
    const gRing = new THREE.Mesh(
      buildFlatAnnulusGeo(ringRM - 0.16, ringRM + 0.16, 64, 1.5, cxM, czM),
      goldTrimMat
    );
    gRing.position.set(cxM, 0.103, czM);
    gRing.userData.skipNormalPass = true;
    root.add(gRing);
  }

  worldGroup.add(root);
  return root;
}
