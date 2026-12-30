/**
 * LobbyStage3D — 【云海天穹 · 黄金环岛】100% 微体素 360° 微缩环形海岛 + 万层体素通天巨塔 + 微体素破拆舰队全景沙盘
 *
 * 严格遵循「除水体、人物外全部由体素组成」：
 * - 水体保留：外圈 360° 碧蓝大洋、浅滩海浪与碎浪泡沫环；
 * - 人物保留：前景选角转台上的 2D 模块化像素主角 (`PixelModularPoseRig`)；
 * - 其余全部 100% 贪心网格 3D 微体素构建：
 *   * 阶梯式 3D 体素黄金沙滩环、体素南岸木栈桥、体素汉白玉环形海堤与同心放射体素城市岛盘；
 *   * 3D 微体素椰林、遮阳伞、4 栋首帧 3.48cm 微体素环岛街铺 (`buildFrame0VoxelBuildingEntry`) 与同心体素楼宇群；
 *   * 6 座内环 3D 微体素摩天护卫塔 + 正中央直刺云霄的【云海天穹 · 10,000 层微体素通天金库巨塔】；
 *   * 环绕巨塔巡航的 3D 微体素重工四旋翼无人机、微体素黄金液压挖掘机、微体素 999.9 金砖堆、微体素电驴/重机与环道体素车流！
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import {
  Spring1D,
  Easing,
  PixelModularPoseRig,
  buildModularHeroWardrobe,
} from '../../engine/index.cd099254.js';
import {
  createCelestialFormationRingTexture,
  createTyndallShaftTexture,
  createVolumetricCloudMistTexture,
} from './HD2DTextures.8b95352e.js';
import { pixelMat, getAlphaCutoutDepthMaterial } from './PixelArtMaterial3D.d8230da1.js';
import {
  buildFrame0VoxelBuildingEntry,
} from './world/VoxelBuildingFracture3D.fa1a108d.js';
import {
  buildMiniatureYunhaiLandmark3D,
} from './world/ProceduralLandmarkAssembler3D.d2a828f3.js';
import {
  buildVoxelStratosphereSpireExtension3D,
  getArmadaVoxelMaterial,
  getVoxelArmadaGeometry,
} from './world/VoxelSkyscraperModules3D.b38d0dc2.js';
import {
  createMicroVoxelBevelMaterial,
  buildRgbPaletteFromHexMap,
  createVoxelGridBuilder,
  bakeDenseVoxelGridToGeometry,
} from './world/VoxelMicroShader3D.831c5370.js';
import { markAllMicroVoxelMaterialsNeedsUpdate } from './world/VoxelMicroShader3D.831c5370.js';
import { buildMount3DGroup, animateMount3DGroup } from '../game/MountSystem.71dd0758.js';
import {
  buildPixelMountOrBeastGroup,
  animatePixelMountOrBeastGroup,
} from '../render/ProceduralPixelMountBeastRig.4e84122a.js';

let _cachedLobbyIslandGeo = null;
let _cachedLobbyPalmGeo = null;
let _cachedLobbyUmbrellaGeo = null;
let _cachedLobbyTurntableGeo = null;

function getLobbyVoxelMaterial() {
  return createMicroVoxelBevelMaterial({
    subDiv: 1.0,
    brickBond: false,
    roughness: 0.72,
    metalness: 0.14,
    envMapIntensity: 0.65,
    cacheKey: 'ep05_lobby_voxel_island_v1',
  });
}

const LOBBY_PAL_RGB = buildRgbPaletteFromHexMap({
  1: '#D6AD60', // wet golden sand
  2: '#F3CF82', // dry golden sand
  3: '#E5E0D8', // white granite seawall
  4: '#232C3B', // asphalt ring road
  5: '#3E4C5E', // city slate sidewalk
  6: '#1D8348', // emerald citadel park
  7: '#FACC15', // gold lane / compass trim
  8: '#925B32', // wooden pier plank
  9: '#5A3A22', // palm trunk
  10: '#22C55E', // palm frond lush
  11: '#DC2626', // umbrella crimson
  12: '#F8FAFC', // umbrella cream
  13: '#1E293B', // dark turntable slate
}, 15);

function getOrBakeLobbyVoxelIslandGeometry() {
  if (_cachedLobbyIslandGeo) return _cachedLobbyIslandGeo;
  // 128 x 8 x 136 stepped 3D voxel circular island terrace (`cellM = 0.25m` -> `32m x 34m`)!
  const nx = 128, ny = 8, nz = 136;
  const cx = 64, cz = 64;
  const g = createVoxelGridBuilder(nx, ny, nz);

  for (let z = 0; z < nz; z++) {
    for (let x = 0; x < nx; x++) {
      const dx = (x + 0.5 - cx) * 0.25;
      const dz = (z + 0.5 - cz) * 0.25;
      const r = Math.hypot(dx, dz);
      const theta = Math.atan2(dz, dx);

      if (r <= 15.8) {
        if (r > 12.6) {
          // Stepped 360° Golden Sand Beach Ring (`y = 0..1`)
          const sandTop = r < 14.3 ? 1 : 0;
          g.fillBox(x, 0, z, x, sandTop, z, r > 14.6 ? 1 : 2);
        } else if (r > 12.15) {
          // White Granite Voxel Seawall (`y = 0..2`)
          g.fillBox(x, 0, z, x, 2, z, 3);
        } else {
          // Concentric Radial City Terrace (`y = 0..2`, raised curbs `y = 3`)
          let isRoad = (Math.abs(r - 10.2) < 0.68) || (Math.abs(r - 6.9) < 0.62) || (Math.abs(r - 4.2) < 0.55);
          for (let k = 0; k < 8; k++) {
            const ga = (k * Math.PI) / 4;
            const dAng = Math.abs(Math.atan2(Math.sin(theta - ga), Math.cos(theta - ga)));
            if (r > 2.2 && r < 12.0 && dAng * r < 0.52) isRoad = true;
          }
          if (r < 2.35) {
            g.fillBox(x, 0, z, x, 2, z, r > 1.95 ? 7 : 3);
          } else if (isRoad) {
            const isGoldDash = Math.abs(r - 10.2) < 0.11 || Math.abs(r - 6.9) < 0.11;
            g.fillBox(x, 0, z, x, 1, z, isGoldDash ? 7 : 4);
          } else if (r < 4.0) {
            g.fillBox(x, 0, z, x, 2, z, 6);
          } else {
            g.fillBox(x, 0, z, x, 2, z, 5);
          }
        }
      }
    }
  }

  // South Voxel Wooden Arrival Pier (`x = 60..67, z = 114..132`)
  g.fillBox(60, 0, 114, 67, 2, 132, 8);
  for (let pz = 116; pz <= 131; pz += 5) {
    g.fillBox(60, 3, pz, 60, 4, pz, 7);
    g.fillBox(67, 3, pz, 67, 4, pz, 7);
  }

  _cachedLobbyIslandGeo = bakeDenseVoxelGridToGeometry(nx, ny, nz, g.cells, LOBBY_PAL_RGB, {
    voxOffX: -cx,
    voxOffY: -0.5,
    voxOffZ: -cz,
  });
  return _cachedLobbyIslandGeo;
}

function getOrBakeLobbyPalmGeo() {
  if (_cachedLobbyPalmGeo) return _cachedLobbyPalmGeo;
  const g = createVoxelGridBuilder(15, 22, 15);
  for (let y = 0; y <= 15; y++) {
    const ox = Math.round(Math.sin((y / 15) * 1.1) * 2);
    g.fillBox(6 + ox, y, 6, 8 + ox, y, 8, 9);
  }
  for (let f = 0; f < 6; f++) {
    const a = (f / 6) * Math.PI * 2;
    for (let s = 1; s <= 6; s++) {
      const fx = Math.round(9 + Math.cos(a) * s);
      const fz = Math.round(7 + Math.sin(a) * s);
      const fy = Math.round(16 + Math.sin((s / 6) * 1.6) * 2 - (s > 4 ? 1 : 0));
      g.fillBox(fx, fy, fz, fx + 1, fy + 1, fz + 1, 10);
    }
  }
  _cachedLobbyPalmGeo = bakeDenseVoxelGridToGeometry(15, 22, 15, g.cells, LOBBY_PAL_RGB, {
    voxOffX: -7.5, voxOffY: 0, voxOffZ: -7.5,
  });
  return _cachedLobbyPalmGeo;
}

function getOrBakeLobbyUmbrellaGeo() {
  if (_cachedLobbyUmbrellaGeo) return _cachedLobbyUmbrellaGeo;
  const g = createVoxelGridBuilder(13, 14, 13);
  g.fillBox(6, 0, 6, 6, 10, 6, 12);
  for (let z = 1; z < 12; z++) {
    for (let x = 1; x < 12; x++) {
      const r = Math.hypot(x - 6, z - 6);
      if (r <= 5.4) {
        const w = Math.floor(((Math.atan2(z - 6, x - 6) + Math.PI) / (Math.PI * 2)) * 8) & 1;
        const dy = Math.round(12 - (r / 5.4) * 3);
        g.set(x, dy, z, w === 0 ? 11 : 12);
      }
    }
  }
  _cachedLobbyUmbrellaGeo = bakeDenseVoxelGridToGeometry(13, 14, 13, g.cells, LOBBY_PAL_RGB, {
    voxOffX: -6.5, voxOffY: 0, voxOffZ: -6.5,
  });
  return _cachedLobbyUmbrellaGeo;
}

function getOrBakeLobbyTurntableGeo() {
  if (_cachedLobbyTurntableGeo) return _cachedLobbyTurntableGeo;
  const g = createVoxelGridBuilder(32, 6, 32);
  g.fillCylY(15.5, 15.5, 0, 2, 14.5, 7);
  g.fillCylY(15.5, 15.5, 3, 4, 12.5, 13);
  _cachedLobbyTurntableGeo = bakeDenseVoxelGridToGeometry(32, 6, 32, g.cells, LOBBY_PAL_RGB, {
    voxOffX: -16, voxOffY: 0, voxOffZ: -16,
  });
  return _cachedLobbyTurntableGeo;
}

export class LobbyStage3D {
  constructor(hd2d, opts = {}) {
    this.hd2d = hd2d;
    this.audio = opts.audio || null;
    this.heroDna = opts.heroDna || null;
    this.onLaunchReady = opts.onLaunchReady || (() => {});
    this.onGtaStep = opts.onGtaStep || null;

    this.running = false;
    this.rafId = 0;
    this.lastTs = 0;
    this.elapsed = 0;

    this.camZoomSpring = new Spring1D(1.0, { stiffness: 170, damping: 19 });
    this.turntableSpinSpring = new Spring1D(0, { stiffness: 190, damping: 15 });
    this.turntableTargetSpin = 0;
    this.hoverDiscBoost = 0;
    this.gtaLaunch = null;

    this.animatedProps = [];
    this.mountActors = [];
    this.stageTextures = [];

    this._buildCircularIslandStageScene();

    if (this.hd2d) {
      this.hd2d.onContextRestored = () => {
        if (this.keyLight?.shadow?.map) {
          try { this.keyLight.shadow.map.dispose(); } catch { /* ignore */ }
          this.keyLight.shadow.map = null;
        }
        markAllMicroVoxelMaterialsNeedsUpdate();
        if (this.heroTex) this.heroTex.needsUpdate = true;
        for (const tex of this.stageTextures) {
          if (tex?.isTexture) tex.needsUpdate = true;
        }
      };
    }
  }

  _buildCircularIslandStageScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#4B9CD3');
    this.scene.fog = new THREE.FogExp2('#88C0E0', 0.0038);

    this.camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.8, 380);
    this.outlineGroup = new THREE.Group();
    this.scene.add(this.outlineGroup);

    this.ambientLight = new THREE.AmbientLight('#A5C8E8', 0.62);
    this.hemiLight = new THREE.HemisphereLight('#FFF8E1', '#1E5B7A', 0.84);
    this.keyLight = new THREE.DirectionalLight('#FFE5A8', 1.58);
    this.keyLight.position.set(-10, 26, 18);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    const d = 24;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;

    this.spireBeaconLight = new THREE.PointLight('#FACC15', 2.6, 26, 1.4);
    this.spireBeaconLight.position.set(0, 8.5, -1.6);
    this.turntableGlow = new THREE.PointLight('#38BDF8', 1.9, 11, 1.6);
    this.turntableGlow.position.set(-3.4, 1.6, 4.6);

    this.scene.add(this.ambientLight, this.hemiLight, this.keyLight, this.keyLight.target, this.spireBeaconLight, this.turntableGlow);
    for (let i = 0; i < 4; i++) {
      this.scene.add(new THREE.PointLight('#FFE4B5', 0.0, 8.0, 1.7));
    }

    // 1. Water Bodies (Kept as animated 360° Deep Sapphire Ocean + Turquoise Lagoon + Surf Foam!)
    const oceanGeo = new THREE.PlaneGeometry(360, 320);
    oceanGeo.rotateX(-Math.PI * 0.5);
    const oceanMesh = new THREE.Mesh(oceanGeo, pixelMat({ color: '#0A5E94', isGround: true }));
    oceanMesh.position.set(0, -0.18, -1.6);
    oceanMesh.userData.skipNormalPass = true;
    this.scene.add(oceanMesh);

    const shallowLagoon = new THREE.Mesh(
      new THREE.CylinderGeometry(19.2, 20.5, 0.10, 48),
      pixelMat({ color: '#1497B8', isGround: true })
    );
    shallowLagoon.position.set(0, -0.12, -1.6);
    shallowLagoon.userData.skipNormalPass = true;
    this.scene.add(shallowLagoon);

    this.surfFoamRing = new THREE.Mesh(
      new THREE.RingGeometry(15.6, 16.5, 48),
      new THREE.MeshBasicMaterial({ color: '#E0F2FE', transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    this.surfFoamRing.rotation.x = -Math.PI * 0.5;
    this.surfFoamRing.position.set(0, -0.05, -1.6);
    this.surfFoamRing.userData.skipNormalPass = true;
    this.scene.add(this.surfFoamRing);

    // 2. 100% 3D Micro-Voxel Stepped Circular Golden Island Terrace, Seawall, Ring Roads & South Wooden Pier!
    const voxMat = getLobbyVoxelMaterial();
    const islandMesh = new THREE.Mesh(getOrBakeLobbyVoxelIslandGeometry(), voxMat);
    islandMesh.scale.set(0.25, 0.16, 0.25);
    islandMesh.position.set(0, 0.0, -1.6);
    islandMesh.receiveShadow = true;
    islandMesh.castShadow = true;
    this.scene.add(islandMesh);

    // 3D Micro-Voxel Palm Trees & Beach Umbrellas around the 360° Voxel Sandy Beach Ring!
    const palmGeo = getOrBakeLobbyPalmGeo();
    const umbGeo = getOrBakeLobbyUmbrellaGeo();
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + 0.18;
      if (Math.abs(Math.sin(ang) - 1) < 0.08 && Math.abs(Math.cos(ang)) < 0.24) continue;
      const pr = 13.45 + (i % 2) * 0.55;
      const px = Math.cos(ang) * pr;
      const pz = -1.6 + Math.sin(ang) * pr;

      const palm = new THREE.Mesh(palmGeo, voxMat);
      palm.scale.setScalar(0.085);
      palm.position.set(px, 0.22, pz);
      palm.rotation.y = i * 1.1;
      palm.castShadow = true;
      this.scene.add(palm);

      if (i % 2 === 0) {
        const ua = ang + 0.16;
        const umb = new THREE.Mesh(umbGeo, voxMat);
        umb.scale.setScalar(0.075);
        umb.position.set(Math.cos(ua) * 14.3, 0.16, -1.6 + Math.sin(ua) * 14.3);
        umb.castShadow = true;
        this.scene.add(umb);
      }
    }

    // 3. Concentric Radial 3D Micro-Voxel Buildings
    this._buildRadialIslandBuildings();

    // 4. Inner Ring-4 Voxel Guardian Skyscrapers + CENTER 10,000-FLOOR VOXEL CITADEL SPIRE!
    this._buildInnerTowersAndTenThousandSpire();

    // 5. 3D Micro-Voxel Demolition Armada Showcase
    this._buildVoxelArmadaShowcase();

    // 6. Circular Ring-Road 3D Micro-Voxel Cars, Voxel Scooter & Voxel Chopper
    for (let c = 0; c < 4; c++) {
      const car = buildPixelMountOrBeastGroup(THREE, c % 2 === 0 ? 'urban_taxi' : 'urban_sedan', {
        scale: 0.62,
        initialYaw: 0,
        customColors: c % 2 === 0
          ? { primary: '#FACC15', secondary: '#1E293B', accent: '#38BDF8', isTaxi: true }
          : { primary: c === 1 ? '#38BDF8' : '#FB7185', secondary: '#334155', accent: '#FEF08A' },
      });
      this.scene.add(car);
      this.animatedProps.push({
        kind: 'ring_car',
        mesh: car,
        radius: c < 2 ? 10.2 : 6.9,
        angle: (c / 4) * Math.PI * 2,
        speed: (c % 2 === 0 ? 1 : -1) * (0.42 + c * 0.05),
      });
    }

    const scooter = buildMount3DGroup('flash_scooter', { scale: 0.86, initialYaw: -0.3 });
    scooter.position.set(1.65, 0.40, 4.75);
    const chopper = buildMount3DGroup('flame_chopper', { scale: 0.84, initialYaw: -0.6 });
    chopper.position.set(3.55, 0.40, 3.85);
    this.scene.add(scooter, chopper);
    this.mountActors.push(scooter, chopper);

    const shaft = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 18.0),
      new THREE.MeshBasicMaterial({
        map: createTyndallShaftTexture(),
        color: '#FEF08A',
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    shaft.userData.skipNormalPass = true;
    shaft.position.set(0, 7.6, -1.5);
    shaft.rotation.z = -0.18;
    this.scene.add(shaft);

    const cloudTex = createVolumetricCloudMistTexture();
    this.stageTextures.push(cloudTex);
    this.cloudPunchTex = cloudTex;
    this.cloudPunchMat = new THREE.MeshBasicMaterial({
      map: cloudTex,
      color: '#FFFBEB',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (const cy of [34.0, 64.0]) {
      const deck = new THREE.Mesh(new THREE.PlaneGeometry(320, 260), this.cloudPunchMat);
      deck.rotation.x = -Math.PI * 0.5;
      deck.position.set(0, cy, -1.6);
      deck.userData.skipNormalPass = true;
      this.scene.add(deck);
    }

    // 7. Foreground Voxel Hero Turntable + Pixel Character
    this._buildHeroCastingTurntable3D();
    this._rebuildHeroRig();
  }

  _buildRadialIslandBuildings() {
    const heroShops = [
      { x: -6.2, z: 3.1, rot: 0.35, floors: 2, tier: 1, tpl: 'shikumen_red' },
      { x: 6.1, z: 2.9, rot: -0.35, floors: 2, tier: 1, tpl: 'neon_arcade' },
      { x: -4.6, z: -0.2, rot: 0.22, floors: 3, tier: 2, tpl: 'french_cream' },
      { x: 4.7, z: -0.1, rot: -0.22, floors: 4, tier: 3, tpl: 'bund_neoclassic' },
    ];
    heroShops.forEach((s, idx) => {
      const entry = buildFrame0VoxelBuildingEntry({
        id: `lobby_vox_shop_${idx}`,
        x: 0,
        y: 0,
        w: 192,
        d: 160,
        floors: s.floors,
        forcedHardnessTier: s.tier,
        shStyle: s.tpl,
      });
      entry.root.scale.setScalar(0.36);
      entry.root.position.set(s.x, 0.38, s.z);
      entry.root.rotation.y = s.rot;
      this.scene.add(entry.root);
    });

    // Concentric Ring 1 (2F), Ring 2 (3F), Ring 3 (4F) miniature 3D micro-voxel city buildings!
    const ringConfigs = [
      { r: 11.0, count: 18, floors: 2, tier: 1, scale: 0.20, tpl: 'shikumen_red' },
      { r: 8.5, count: 14, floors: 3, tier: 2, scale: 0.22, tpl: 'neon_arcade' },
      { r: 5.8, count: 12, floors: 4, tier: 3, scale: 0.24, tpl: 'bund_neoclassic' },
    ];
    for (const rc of ringConfigs) {
      for (let i = 0; i < rc.count; i++) {
        const a = (i / rc.count) * Math.PI * 2 + rc.r * 0.12;
        const bx = Math.cos(a) * rc.r;
        const bz = -1.6 + Math.sin(a) * rc.r;
        if (bz > 1.8 && Math.abs(bx) < 7.2) continue;
        if (Math.abs(bx + 4.6) < 1.6 && Math.abs(bz + 0.2) < 1.5) continue;
        if (Math.abs(bx - 4.7) < 1.6 && Math.abs(bz + 0.1) < 1.5) continue;

        const bEntry = buildFrame0VoxelBuildingEntry({
          id: `lobby_ring_${rc.tier}_${i}`,
          x: 0,
          y: 0,
          w: 192,
          d: 160,
          floors: rc.floors,
          forcedHardnessTier: rc.tier,
          shStyle: rc.tpl,
        });
        bEntry.root.scale.setScalar(rc.scale);
        bEntry.root.position.set(bx, 0.38, bz);
        bEntry.root.rotation.y = -a + Math.PI * 0.5;
        this.scene.add(bEntry.root);
      }
    }
  }

  _buildInnerTowersAndTenThousandSpire() {
    const guardianRecipes = [
      { podium: 'Mod_Mega_Podium_VaultBank', shafts: ['Mod_Mega_Shaft_ArtDecoFluted', 'Mod_Mega_Belt_GoldVault'], crown: 'Mod_Mega_Crown_GothicClock' },
      { podium: 'Mod_Mega_Podium_MechaBunker', shafts: ['Mod_Mega_Shaft_DiamondGlass', 'Mod_Mega_Belt_ShieldCore'], crown: 'Mod_Mega_Crown_TwinHornHelipad' },
      { podium: 'Mod_Mega_Podium_DynastyHall', shafts: ['Mod_Mega_Shaft_DiamondGlass', 'Mod_Mega_Shaft_ArtDecoFluted'], crown: 'Mod_Mega_Crown_HoloAstrolabe' },
      { podium: 'Mod_Mega_Podium_NeonMall', shafts: ['Mod_Mega_Shaft_TwinSkybridge', 'Mod_Mega_Belt_GoldVault'], crown: 'Mod_Mega_Crown_TwinHornHelipad' },
      { podium: 'Mod_Mega_Podium_VaultBank', shafts: ['Mod_Mega_Shaft_DiamondGlass', 'Mod_Mega_Shaft_ArtDecoFluted'], crown: 'Mod_Mega_Crown_HoloAstrolabe' },
      { podium: 'Mod_Mega_Podium_MechaBunker', shafts: ['Mod_Mega_Shaft_TwinSkybridge', 'Mod_Mega_Belt_ShieldCore'], crown: 'Mod_Mega_Crown_MechaRailgun' },
    ];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.52;
      const rec = guardianRecipes[i];
      const tower = buildMiniatureYunhaiLandmark3D({
        scale: 0.22,
        podiumAsset: rec.podium,
        shaftAssets: rec.shafts,
        crownAsset: rec.crown,
        animatedProps: this.animatedProps,
      });
      tower.position.set(Math.cos(a) * 3.35, 0.40, -1.6 + Math.sin(a) * 3.35);
      tower.rotation.y = -a;
      this.scene.add(tower);
    }

    const centerSpire = buildMiniatureYunhaiLandmark3D({
      scale: 0.34,
      podiumAsset: 'Mod_Mega_Podium_VaultBank',
      shaftAssets: [
        'Mod_Mega_Shaft_DiamondGlass',
        'Mod_Mega_Belt_GoldVault',
        'Mod_Mega_Shaft_TwinSkybridge',
        'Mod_Mega_Belt_ShieldCore',
        'Mod_Mega_Shaft_ArtDecoFluted',
        'Mod_Mega_Belt_GoldVault',
      ],
      crownAsset: 'Mod_Mega_Crown_HoloAstrolabe',
      animatedProps: this.animatedProps,
    });
    centerSpire.position.set(0, 0.40, -1.6);
    this.scene.add(centerSpire);

    // 100% 3D Voxel Cloud-Piercing Stratosphere Upper Mega-Spire!
    const voxSpireExt = buildVoxelStratosphereSpireExtension3D(0);
    voxSpireExt.scale.setScalar(0.24);
    voxSpireExt.position.set(0, 7.6, -1.6);
    this.scene.add(voxSpireExt);
  }

  _buildVoxelArmadaShowcase() {
    const armadaMat = getArmadaVoxelMaterial();

    // 2 Orbiting 3D Micro-Voxel `Drone_Body` + `Drone_Rotor` units scanning the 10,000-Floor Spire!
    for (let i = 0; i < 2; i++) {
      const droneGroup = new THREE.Group();
      const body = new THREE.Mesh(getVoxelArmadaGeometry('Drone_Body'), armadaMat);
      body.castShadow = true;
      droneGroup.add(body);
      const rotorGeo = getVoxelArmadaGeometry('Drone_Rotor');
      for (const [rx, rz] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) {
        const rMesh = new THREE.Mesh(rotorGeo, armadaMat);
        rMesh.position.set(rx, 0.18, rz);
        droneGroup.add(rMesh);
        this.animatedProps.push({ kind: 'spin_y', mesh: rMesh, speed: 24.0 });
      }
      droneGroup.scale.setScalar(0.65);
      this.scene.add(droneGroup);
      this.animatedProps.push({
        kind: 'orbit_drone',
        mesh: droneGroup,
        radius: 2.35 + i * 0.55,
        baseY: 3.8 + i * 1.6,
        offset: i * Math.PI,
        speed: 1.05,
      });
    }

    // Foreground 3D Micro-Voxel Golden Excavator + Stacked 3D Micro-Voxel Gold Bullion & Mega Gold Crate!
    const excavatorHolder = new THREE.Group();
    const exChassis = new THREE.Mesh(getVoxelArmadaGeometry('Excavator_Chassis'), armadaMat);
    const exBoom = new THREE.Mesh(getVoxelArmadaGeometry('Excavator_Boom'), armadaMat);
    exBoom.position.set(0, 0.90, 0.22);
    const exHammer = new THREE.Mesh(getVoxelArmadaGeometry('Excavator_Hammer'), armadaMat);
    exHammer.position.set(0, 1.12, 1.30);
    excavatorHolder.add(exChassis, exBoom, exHammer);
    excavatorHolder.scale.setScalar(0.56);
    excavatorHolder.rotation.y = 0.65;
    excavatorHolder.position.set(-1.35, 0.40, 3.65);
    this.scene.add(excavatorHolder);

    const crateHolder = new THREE.Group();
    const crateMesh = new THREE.Mesh(getVoxelArmadaGeometry('Armada_MegaGoldCrate'), armadaMat);
    crateMesh.scale.setScalar(0.72);
    crateMesh.rotation.y = -0.4;
    crateHolder.add(crateMesh);
    const barGeo = getVoxelArmadaGeometry('Armada_GoldBullion');
    for (let b = 0; b < 5; b++) {
      const ba = (b / 5) * Math.PI * 2;
      const bar = new THREE.Mesh(barGeo, armadaMat);
      bar.position.set(Math.cos(ba) * 0.58, 0.02, Math.sin(ba) * 0.48);
      bar.rotation.y = ba;
      bar.scale.setScalar(0.92);
      crateHolder.add(bar);
    }
    crateHolder.position.set(0.25, 0.40, 4.15);
    this.scene.add(crateHolder);
  }

  _buildHeroCastingTurntable3D() {
    this.turntableGroup = new THREE.Group();
    const base = new THREE.Mesh(getOrBakeLobbyTurntableGeo(), getLobbyVoxelMaterial());
    base.scale.set(0.082, 0.075, 0.082);
    base.receiveShadow = true;
    base.castShadow = true;

    const ringGeo = new THREE.PlaneGeometry(2.25, 2.25);
    ringGeo.rotateX(-Math.PI * 0.5);
    this.turntableRune = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        map: createCelestialFormationRingTexture('core'),
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.turntableRune.userData.skipNormalPass = true;
    this.turntableRune.position.y = 0.38;

    this.heroCanvas = document.createElement('canvas');
    this.heroCanvas.width = 112;
    this.heroCanvas.height = 112;
    this.heroCtx = this.heroCanvas.getContext('2d');
    this.heroCtx.imageSmoothingEnabled = false;
    this.heroTex = new THREE.CanvasTexture(this.heroCanvas);
    this.heroTex.magFilter = THREE.NearestFilter;
    this.heroTex.minFilter = THREE.NearestFilter;
    this.heroTex.generateMipmaps = false;
    if ('colorSpace' in this.heroTex && THREE.SRGBColorSpace) this.heroTex.colorSpace = THREE.SRGBColorSpace;

    this.heroMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.92, 1.92),
      new THREE.MeshBasicMaterial({ map: this.heroTex, transparent: true, alphaTest: 0.18, side: THREE.DoubleSide })
    );
    this.heroMesh.rotation.x = -0.58;
    this.heroMesh.position.set(0, 1.18, 0.10);
    this.heroMesh.castShadow = true;
    this.heroMesh.customDepthMaterial = getAlphaCutoutDepthMaterial(this.heroTex, 0.25);

    this.turntableGroup.add(base, this.turntableRune, this.heroMesh);
    this.turntableGroup.position.set(-3.15, 0.38, 4.35);
    this.outlineGroup.add(this.turntableGroup);
  }

  _rebuildHeroRig() {
    const spec = buildModularHeroWardrobe(this.heroDna, 'dragon_slap');
    this.heroRig = new PixelModularPoseRig({
      wardrobe: spec.wardrobe,
      ribbons: spec.ribbons,
      pixelScale: 2,
      scaleMult: 0.64,
    });
    this.heroRig.triggerAction('victory', 0.8);
  }

  setHeroDna(dna) {
    this.heroDna = dna;
    this._rebuildHeroRig();
    this.turntableTargetSpin += Math.PI * 2;
    this.camZoomSpring.value = 1.06;
  }

  setSelectedSeries() {}

  setDiscHover(active) {
    this.hoverDiscBoost = active ? 0.04 : 0;
  }

  startGtaLaunch(payloadId = 'series_urban_reborn', { mode = 'freeroam', district = '黄金环岛 · 南岸金色沙滩', heroName = '拆迁王' } = {}) {
    if (this.gtaLaunch) return;
    this.heroRig?.triggerAction?.('sword_iaido_draw', 0.6);
    this.gtaLaunch = {
      payloadId,
      mode,
      district,
      heroName,
      elapsed: 0,
      duration: 0.86,
      stepFired: -1,
      done: false,
    };
  }

  startPortalLaunch(epId) {
    this.startGtaLaunch(epId, { mode: 'freeroam' });
  }

  start() {
    if (this.running) return;
    if (this._sceneDisposed) {
      this._sceneDisposed = false;
      this.animatedProps = [];
      this.mountActors = [];
      this.stageTextures = [];
      this._buildCircularIslandStageScene();
    }
    this.running = true;
    this.gtaLaunch = null;
    this.lastTs = performance.now();
    const tick = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    this.gtaLaunch = null;
    cancelAnimationFrame(this.rafId);
    if (this.keyLight?.shadow?.map) {
      try { this.keyLight.shadow.map.dispose(); } catch { /* ignore */ }
      this.keyLight.shadow.map = null;
    }
    if (this.scene && !this._sceneDisposed) {
      this._sceneDisposed = true;
      for (const tex of this.stageTextures) {
        try { tex?.dispose?.(); } catch { /* ignore */ }
      }
      this.stageTextures = [];
      if (this.heroTex) {
        try { this.heroTex.dispose(); } catch { /* ignore */ }
        this.heroTex = null;
      }
      if (this.heroCanvas) {
        this.heroCanvas.width = 0;
        this.heroCanvas.height = 0;
        this.heroCanvas = null;
      }
      this.scene.traverse((obj) => {
        if (obj.geometry && !obj.geometry.userData?.sharedGeo) {
          try { obj.geometry.dispose(); } catch { /* ignore */ }
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m && !m.userData?.sharedPixelMat) {
              try { m.dispose(); } catch { /* ignore */ }
            }
          }
        }
      });
      while (this.scene.children.length) this.scene.remove(this.scene.children[0]);
      this.animatedProps = [];
      this.mountActors = [];
    }
  }

  update(dt) {
    this.elapsed += dt;
    this.camZoomSpring.setTarget(1.0 + this.hoverDiscBoost);
    this.camZoomSpring.update(dt);

    this.turntableSpinSpring.setTarget(this.turntableTargetSpin);
    this.turntableSpinSpring.update(dt);
    this.turntableGroup.rotation.y = this.turntableSpinSpring.value;
    this.turntableRune.rotation.y = this.elapsed * 0.9;

    if (this.surfFoamRing) {
      const pulse = 1.0 + Math.sin(this.elapsed * 2.1) * 0.025;
      this.surfFoamRing.scale.set(pulse, pulse, 1);
      this.surfFoamRing.material.opacity = 0.58 + Math.sin(this.elapsed * 2.1) * 0.22;
    }

    if (this.cloudPunchTex) {
      this.cloudPunchTex.offset.x = (this.elapsed * 0.010) % 1;
      this.cloudPunchTex.offset.y = (this.elapsed * 0.004) % 1;
    }

    if (this.heroRig) {
      if (Math.floor((this.elapsed - dt) / 3.0) !== Math.floor(this.elapsed / 3.0)) {
        const acts = ['palm_forehand', 'sword_iaido_draw', 'victory'];
        this.heroRig.triggerAction(acts[Math.floor(this.elapsed) % acts.length], 0.72);
      }
      this.heroRig.update(dt, { vx: 0, vy: 0, facing: 1, windX: 18, windY: 3, ult: false });
      const ctx = this.heroCtx;
      ctx.clearRect(0, 0, 112, 112);
      ctx.save();
      ctx.scale(0.75, 0.75);
      this.heroRig.render(ctx, 75, 134, { facing: 1, hitFlash: false, isFever: Boolean(this.gtaLaunch) });
      ctx.restore();
      this.heroTex.needsUpdate = true;
    }

    const steppedT = Math.floor(this.elapsed * 10) / 10;
    for (const ma of this.mountActors) {
      animateMount3DGroup(ma, { vx: 0, vy: 0, flying: false, phase: 0 }, steppedT);
    }

    for (const ap of this.animatedProps) {
      if (ap.kind === 'spin_y') {
        ap.mesh.rotation.y = steppedT * ap.speed;
      } else if (ap.kind === 'spin_z') {
        ap.mesh.rotation.z = this.elapsed * ap.speed;
      } else if (ap.kind === 'orbit_drone') {
        const a = this.elapsed * ap.speed + ap.offset;
        ap.mesh.position.set(
          Math.cos(a) * ap.radius,
          ap.baseY + Math.sin(this.elapsed * 2.8 + ap.offset) * 0.22,
          -1.6 + Math.sin(a) * ap.radius
        );
        ap.mesh.rotation.y = -a + Math.PI;
      } else if (ap.kind === 'ring_car') {
        ap.angle += ap.speed * dt;
        const cx = Math.cos(ap.angle) * ap.radius;
        const cz = -1.6 + Math.sin(ap.angle) * ap.radius;
        const tangentYaw = ap.speed > 0 ? (ap.angle + Math.PI * 0.5) : (ap.angle - Math.PI * 0.5);
        ap.mesh.position.set(cx, 0.36, cz);
        animatePixelMountOrBeastGroup(ap.mesh, this.elapsed, {
          moving: true,
          speed: 140,
          vx: Math.cos(tangentYaw) * 140,
          vy: Math.sin(tangentYaw) * 140,
          yaw: tangentYaw,
        });
      }
    }

    if (this.gtaLaunch) {
      const g = this.gtaLaunch;
      g.elapsed += dt;
      const nextStep = g.elapsed < 0.28 ? 0 : (g.elapsed < 0.56 ? 1 : 2);
      if (nextStep !== g.stepFired) {
        g.stepFired = nextStep;
        this.audio?.playGtaSwitchStep?.(nextStep, false, false);
        const altitudes = [38, 72, 112];
        const statuses = [
          'SAT-UPLINK // 掠过万层微体素通天巨塔穿云层',
          'ALT 72M // 360° 全体素黄金环岛全景锁定',
          'ORBIT 112M // 空降南岸金色沙滩开拆!',
        ];
        this.onGtaStep?.({
          kind: 'gta_switch',
          phase: 'ascent',
          stepIdx: nextStep,
          altitudeM: altitudes[nextStep],
          coords: 'VOXEL ISLAND -> 10,000F SPIRE',
          statusText: statuses[nextStep],
          district: g.district || '云海天穹 · 黄金环岛',
          heroName: g.heroName || this.heroDna?.codename || '拆迁王',
          pulse: true,
        });
      }

      if (g.elapsed >= g.duration && !g.done) {
        g.done = true;
        const { payloadId, mode } = g;
        this.gtaLaunch = null;
        this.onLaunchReady(payloadId, mode);
      }
    }
  }

  render() {
    if (!this.hd2d?.isReady?.()) return;
    const w = this.hd2d.viewW || window.innerWidth || 1280;
    const h = this.hd2d.viewH || window.innerHeight || 720;
    const aspect = w / Math.max(1, h);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    const zoom = this.camZoomSpring.value;
    const orbitX = Math.sin(this.elapsed * 0.35) * 1.45;
    const portraitScale = aspect < 1.0
      ? THREE.MathUtils.clamp(1.0 / Math.pow(aspect, 0.44), 1.0, 1.42)
      : 1.0;

    let camY = (18.5 * portraitScale) / zoom;
    let camZ = (21.5 * portraitScale) / zoom;
    let lookY = 2.6;
    let lookZ = -1.2;
    let camRoll = 0;

    if (this.gtaLaunch) {
      const t = this.gtaLaunch.elapsed;
      if (t < 0.28) {
        const u = Easing.outQuart(t / 0.28);
        camY = 35.0 + u * 5.0;
        camZ = 16.5 - u * 1.5;
        lookY = 1.6;
        camRoll = -0.03;
      } else if (t < 0.56) {
        const u = Easing.outQuart((t - 0.28) / 0.28);
        camY = 66.0 + u * 6.0;
        camZ = 13.0 - u * 1.5;
        lookY = 0.6;
        camRoll = 0.025;
      } else {
        const u = Easing.outQuart(Math.min(1, (t - 0.56) / 0.30));
        camY = 98.0 + u * 12.0;
        camZ = 10.5 - u * 1.5;
        lookY = 0.0;
        camRoll = -0.02 * (1 - u);
      }
    }

    this.camera.up.set(0, 1, 0);
    this.camera.position.set(orbitX, camY, camZ);
    this.camera.lookAt(0, lookY, lookZ);
    if (camRoll) this.camera.rotateZ(camRoll);
    this.camera.updateMatrixWorld();

    this.hd2d.renderCustomStage(this.scene, this.camera, [this.outlineGroup], 'ep01_dragon_king');
  }
}
