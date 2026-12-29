/**
 * LobbyStage3D — 【云海天穹 · 黄金环岛】360° 微缩环形海岛 + 10,000 层通天巨塔 + Blender 破拆舰队全景沙盘
 *
 * 纯净单入口增量模式开场沙盘：
 * - 外圈 360° 碧蓝大洋、白浪浅滩、金色环形沙滩与汉白玉海堤；
 * - 放射状同心环形大道与由外向内层层拔高的微缩街铺、摩天护卫塔；
 * - 正中央直刺云霄的【云海天穹 · 10,000 层通天金库巨塔】（含三道旋转鎏金穿云光环与全息星盘塔冠）；
 * - 环绕巨塔巡航的 Blender 5.3.1 重工四旋翼无人机 (`Armada_HeavyDrone`)、黄金液压挖掘机 (`Armada_GoldenExcavator`) 与 999.9 足金砖堆；
 * - 前景主演 3D 选角转台 + 一键穿云俯冲登岛 GTA5 三级卫星运镜！
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import {
  Spring1D,
  Easing,
  PixelModularPoseRig,
  buildModularHeroWardrobe,
} from '../../engine/index.bac09bba.js';
import {
  makePixelCanvas,
  canvasToPixelTexture,
  createCarvedStoneTexture,
  createMetalPixelTexture,
  createSkyscraperTexture,
  createCelestialFormationRingTexture,
  createTyndallShaftTexture,
  createBushFoliageTexture,
  createVolumetricCloudMistTexture,
} from './HD2DTextures.8b95352e.js';
import { pixelMat, getAlphaCutoutDepthMaterial } from './PixelArtMaterial3D.d8230da1.js';
import { buildCgaModularBuildingGroup } from './EnterableBuildings3D.8b752afd.js';
import { buildMiniatureYunhaiLandmark3D } from './world/ProceduralLandmarkAssembler3D.e9f6d86e.js';
import {
  mountShanghaiGlbAsset,
  getShanghaiHydrationGeneration,
} from './models/BlenderShanghaiLandmarks3D.a09c58e2.js';
import { buildMount3DGroup, animateMount3DGroup } from '../game/MountSystem.7f4b7832.js';
import {
  buildPixelMountOrBeastGroup,
  animatePixelMountOrBeastGroup,
} from '../render/ProceduralPixelMountBeastRig.32e41a14.js';

function createCircularIslandDioramaTexture() {
  const { c, ctx } = makePixelCanvas(256, 256);
  const cx = 128;
  const cy = 128;
  ctx.fillStyle = '#0B4F7C';
  ctx.fillRect(0, 0, 256, 256);

  // Concentric radial city stone, ring boulevards & golden citadel compass!
  const rings = [
    [126, '#384659'],
    [116, '#222B3A'],
    [104, '#3D4B5C'],
    [84, '#202938'],
    [72, '#435063'],
    [50, '#1E2736'],
    [38, '#5C4B2A'],
    [22, '#F59E0B'],
    [17, '#2A2438'],
  ];
  for (const [r, col] of rings) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 8 Radial Avenues converging on the 10,000-Floor Spire!
  ctx.strokeStyle = '#222B3A';
  ctx.lineWidth = 7;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20);
    ctx.lineTo(cx + Math.cos(a) * 120, cy + Math.sin(a) * 120);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24);
    ctx.lineTo(cx + Math.cos(a) * 114, cy + Math.sin(a) * 114);
    ctx.stroke();
    ctx.strokeStyle = '#222B3A';
    ctx.lineWidth = 7;
  }

  // Dashed gold ring lane dividers
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.62)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 4]);
  for (const rr of [44, 78, 110]) {
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  return canvasToPixelTexture(c, 1, 1);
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
    this.buildingHooks = { acFans: [], lanternNodes: [] };

    this._buildCircularIslandStageScene();

    if (this.hd2d) {
      this.hd2d.onContextRestored = () => {
        if (this.keyLight?.shadow?.map) {
          try { this.keyLight.shadow.map.dispose(); } catch { /* ignore */ }
          this.keyLight.shadow.map = null;
        }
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
    // Keep total PointLights strictly = 6 (matches HD2DRenderer DYNAMIC_3D_LIGHT_COUNT = 6)
    for (let i = 0; i < 4; i++) {
      this.scene.add(new THREE.PointLight('#FFE4B5', 0.0, 8.0, 1.7));
    }

    // 1. 360° Deep Sapphire Ocean Horizon + Turquoise Surf Foam + Golden Sandy Beach Ring!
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

    const goldenBeach = new THREE.Mesh(
      new THREE.CylinderGeometry(14.2, 15.8, 0.24, 48),
      pixelMat({ color: '#EBC278', isGround: true })
    );
    goldenBeach.position.set(0, 0.02, -1.6);
    goldenBeach.receiveShadow = true;
    this.scene.add(goldenBeach);

    // South Wooden Arrival Pier extending into ocean (`南岸登岛栈桥`)
    const woodPier = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.18, 3.6),
      pixelMat({ color: '#925B32' })
    );
    woodPier.position.set(0, 0.16, 14.2);
    this.scene.add(woodPier);

    // 2. Circular White-Stone Seawall & 360° Radial City Island Terrace (`r = 12.2m`)
    const stoneMat = pixelMat({ map: createCarvedStoneTexture('#E2DDD2', '#8B8378', '#FFFFFF') });
    const seawall = new THREE.Mesh(new THREE.CylinderGeometry(12.45, 12.7, 0.34, 48), stoneMat);
    seawall.position.set(0, 0.17, -1.6);
    seawall.receiveShadow = true;
    this.scene.add(seawall);

    const islandTex = createCircularIslandDioramaTexture();
    this.stageTextures.push(islandTex);
    const cityDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(12.15, 12.2, 0.08, 48),
      pixelMat({ map: islandTex, isGround: true })
    );
    cityDisc.position.set(0, 0.36, -1.6);
    cityDisc.receiveShadow = true;
    this.scene.add(cityDisc);

    // Palm Trees & Colorful Beach Umbrellas around the 360° Sandy Beach Ring!
    const foliageMat = pixelMat({ map: createBushFoliageTexture('#1E8E45', '#6EE7B7', '#14532D', '#FEF08A') });
    const trunkMat = pixelMat({ color: '#784B2A' });
    const umbColors = ['#F43F5E', '#38BDF8', '#FACC15', '#34D399'];
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + 0.18;
      if (Math.abs(Math.sin(ang) - 1) < 0.08 && Math.abs(Math.cos(ang)) < 0.24) continue;
      const pr = 13.45 + (i % 2) * 0.55;
      const px = Math.cos(ang) * pr;
      const pz = -1.6 + Math.sin(ang) * pr;
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 1.05, 6), trunkMat);
      tr.position.set(px, 0.62, pz);
      const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 0), foliageMat);
      cr.position.set(px, 1.24, pz);
      this.scene.add(tr, cr);

      if (i % 2 === 0) {
        const ua = ang + 0.16;
        const ux = Math.cos(ua) * 14.3;
        const uz = -1.6 + Math.sin(ua) * 14.3;
        const canopy = new THREE.Mesh(
          new THREE.ConeGeometry(0.46, 0.26, 8),
          pixelMat({ color: umbColors[(i / 2) % umbColors.length] })
        );
        canopy.position.set(ux, 0.62, uz);
        this.scene.add(canopy);
      }
    }

    // 3. Concentric Radial Outer & Mid-Ring Buildings (Taller & Denser Closer to the Center!)
    this._buildRadialIslandBuildings();

    // 4. Inner Ring-4 Guardian Modular Skyscrapers + CENTER 10,000-FLOOR CITADEL SPIRE!
    this._buildInnerTowersAndTenThousandSpire();

    // 5. Blender 5.3.1 High-Detail Demolition Armada (`Armada_HeavyDrone`, `Armada_GoldenExcavator`, `Armada_GoldBullion`)
    this._buildBlenderArmadaShowcase();

    // 6. Circular Ring-Road Cars, Coastal Scooter/Chopper & Volumetric Cloud-Punch Deck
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

    // Volumetric Sunbeam on the 10,000-Floor Spire + High-Altitude GTA Cloud Decks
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

    // 7. Foreground Hero Turntable
    this._buildHeroCastingTurntable3D();
    this._rebuildHeroRig();
  }

  _buildRadialIslandBuildings() {
    // 4 Showcase Hero CGA Modular Storefronts along the South-Facing Foreground Arc
    const heroShops = [
      { x: -6.2, z: 3.1, rot: 0.35, floors: 2, sign: '海风生煎铺', wall: '#F3EAD8', awning: '#D97706' },
      { x: 6.1, z: 2.9, rot: -0.35, floors: 2, sign: '阳光椰饮吧', wall: '#E0F2FE', awning: '#0284C7' },
      { x: -4.6, z: -0.2, rot: 0.22, floors: 3, sign: '黄金湾饭店', wall: '#EAE0CE', awning: '#B45309' },
      { x: 4.7, z: -0.1, rot: -0.22, floors: 3, sign: '万国金库行', wall: '#D6D3CD', awning: '#78350F' },
    ];
    heroShops.forEach((s, idx) => {
      const entry = buildCgaModularBuildingGroup({
        id: `lobby_ring_shop_${idx}`,
        localOrigin: true,
        w: 176,
        d: 148,
        doorW: 68,
        floors: s.floors,
        wall: s.wall,
        sideWall: '#B8A990',
        trim: '#78350F',
        awning: s.awning,
        sign: s.sign,
        blade: '黄金环岛',
        signBg: '#451A03',
        signFg: '#FEF08A',
        cga: {
          floors: s.floors,
          bayCount: 2,
          roofStyle: idx < 2 ? 'ceramic_pitched' : 'parapet_penthouse',
          hasArcadeColonnade: true,
          hasBalcony2F: true,
          acCount: 1,
        },
      }, idx, 'ep01_dragon_king', this.buildingHooks);
      entry.root.scale.setScalar(0.36);
      entry.root.position.set(s.x, 0.40, s.z);
      entry.root.rotation.y = s.rot;
      this.scene.add(entry.root);
    });

    // Instanced concentric Ring 1 (2F), Ring 2 (3F), Ring 3 (4.5F) radial city blocks around all 360°!
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const { map: bMap, emissiveMap: bEm } = createSkyscraperTexture('#6B7D8F', '#FEF08A', false);
    const bMat = pixelMat({ map: bMap, emissive: new THREE.Color('#FFFFFF'), emissiveMap: bEm, emissiveIntensity: 0.55 });

    const transforms = [];
    const ringConfigs = [
      { r: 11.0, count: 22, h: 1.05, w: 1.15, d: 0.92 },
      { r: 8.5, count: 18, h: 1.75, w: 1.25, d: 1.02 },
      { r: 5.8, count: 14, h: 2.75, w: 1.32, d: 1.12 },
    ];
    for (const rc of ringConfigs) {
      for (let i = 0; i < rc.count; i++) {
        const a = (i / rc.count) * Math.PI * 2 + rc.r * 0.12;
        const bx = Math.cos(a) * rc.r;
        const bz = -1.6 + Math.sin(a) * rc.r;
        // Keep foreground turntable & CGA hero storefront slots unobstructed
        if (bz > 1.8 && Math.abs(bx) < 7.2) continue;
        if (Math.abs(bx + 4.6) < 1.6 && Math.abs(bz + 0.2) < 1.5) continue;
        if (Math.abs(bx - 4.7) < 1.6 && Math.abs(bz + 0.1) < 1.5) continue;
        transforms.push({ x: bx, y: 0.40 + rc.h * 0.5, z: bz, rotY: -a + Math.PI * 0.5, sx: rc.w, sy: rc.h, sz: rc.d });
      }
    }

    const inst = new THREE.InstancedMesh(boxGeo, bMat, transforms.length);
    const dummy = new THREE.Object3D();
    transforms.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.sx, t.sy, t.sz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    this.scene.add(inst);
  }

  _buildInnerTowersAndTenThousandSpire() {
    // 6 Ring-4 Guardian Modular Skyscrapers encircling the Citadel Plaza (`r = 3.35m`)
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

    // THE ICONIC CENTERPIECE: 10,000-Floor Central Citadel Spire (`(0, 0.40, -1.6)`)!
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

    // Towering Golden-Glass Stratosphere Upper Mega-Spire + 3 Rotating Cloud-Piercing Golden Halos!
    const spireMat = pixelMat({
      color: '#1E3A5F',
      emissive: new THREE.Color('#FACC15'),
      emissiveIntensity: 0.35,
    });
    const upperShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.78, 12.5, 8), spireMat);
    upperShaft.position.set(0, 11.4, -1.6);
    const needle = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 3.8, 8),
      new THREE.MeshBasicMaterial({ color: '#FEF08A' })
    );
    needle.position.set(0, 19.3, -1.6);
    this.scene.add(upperShaft, needle);

    for (let h = 0; h < 3; h++) {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(1.55 - h * 0.28, 0.055, 8, 28),
        new THREE.MeshBasicMaterial({ color: h === 1 ? '#38BDF8' : '#FACC15' })
      );
      halo.rotation.x = Math.PI * 0.5;
      halo.position.set(0, 6.2 + h * 3.4, -1.6);
      halo.userData.skipNormalPass = true;
      this.scene.add(halo);
      this.animatedProps.push({ kind: 'spin_z', mesh: halo, speed: (h % 2 === 0 ? 1 : -1) * (0.9 + h * 0.3) });
    }
  }

  _buildBlenderArmadaShowcase() {
    const genId = getShanghaiHydrationGeneration();

    // 2 Orbiting Blender `Armada_HeavyDrone` units scanning the 10,000-Floor Spire with golden plasma beams!
    for (let i = 0; i < 2; i++) {
      const droneGroup = new THREE.Group();
      mountShanghaiGlbAsset(droneGroup, 'Armada_HeavyDrone', {
        x: 0, y: 0, z: 0, scale: 0.58, generationId: genId, castShadow: true,
      });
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

    // Foreground Blender `Armada_GoldenExcavator` + Stacked `Armada_GoldBullion` & `Armada_MegaGoldCrate`!
    const excavatorHolder = new THREE.Group();
    mountShanghaiGlbAsset(excavatorHolder, 'Armada_GoldenExcavator', {
      x: 0, y: 0, z: 0, scale: 0.52, rotationY: 0.65, generationId: genId, castShadow: true,
    });
    excavatorHolder.position.set(-1.35, 0.40, 3.65);
    this.scene.add(excavatorHolder);

    const crateHolder = new THREE.Group();
    mountShanghaiGlbAsset(crateHolder, 'Armada_MegaGoldCrate', {
      x: 0, y: 0, z: 0, scale: 0.62, rotationY: -0.4, generationId: genId, castShadow: true,
    });
    for (let b = 0; b < 5; b++) {
      const ba = (b / 5) * Math.PI * 2;
      mountShanghaiGlbAsset(crateHolder, 'Armada_GoldBullion', {
        x: Math.cos(ba) * 0.58, y: 0.02, z: Math.sin(ba) * 0.48,
        scale: 0.85, rotationY: ba, generationId: genId, castShadow: true,
      });
    }
    crateHolder.position.set(0.25, 0.40, 4.15);
    this.scene.add(crateHolder);
  }

  _buildHeroCastingTurntable3D() {
    this.turntableGroup = new THREE.Group();
    const brassMat = pixelMat({ map: createMetalPixelTexture('#B45309', '#FACC15', '#451A03') });
    const darkMat = pixelMat({ map: createCarvedStoneTexture('#1E293B', '#0F172A', '#475569') });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.34, 0.22, 12), brassMat);
    base.position.y = 0.11;
    base.receiveShadow = true;
    const stageTop = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.10, 0.10, 12), darkMat);
    stageTop.position.y = 0.25;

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
    this.turntableRune.position.y = 0.32;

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
    this.heroMesh.position.set(0, 1.16, 0.10);
    this.heroMesh.castShadow = true;
    this.heroMesh.customDepthMaterial = getAlphaCutoutDepthMaterial(this.heroTex, 0.25);

    this.turntableGroup.add(base, stageTop, this.turntableRune, this.heroMesh);
    this.turntableGroup.position.set(-3.15, 0.40, 4.35);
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
    for (let i = 0; i < this.buildingHooks.acFans.length; i++) {
      this.buildingHooks.acFans[i].rotation.z = this.elapsed * 9.0;
    }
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
        ap.mesh.position.set(cx, 0.40, cz);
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
          'SAT-UPLINK // 掠过万层通天巨塔穿云层',
          'ALT 72M // 360° 黄金环岛放射全景锁定',
          'ORBIT 112M // 空降南岸金色沙滩开拆!',
        ];
        this.onGtaStep?.({
          kind: 'gta_switch',
          phase: 'ascent',
          stepIdx: nextStep,
          altitudeM: altitudes[nextStep],
          coords: 'ISLAND RING -> 10,000F SPIRE',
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
