/**
 * LobbyStage3D — V32 上帝视角微缩沙盘片场舞台 + GTA5 切换主角式卫星三级拉升转场系统
 *
 * V32 核心升级：
 * 1. 上帝视角微缩景观沙盘镜头（Elevated God's-Eye Diorama Camera）：
 *    - 摄像机高度由 9.4m 拉升至 18.2m（窄竖屏自动按纵横比智能拉远拉高至 ~24m，彻底告别竖屏贴脸怼墙），
 *      完整展现【夜猫24H街区 / 青云仙宗剑阵 / 404午夜钟楼】三大微缩片场全景、周边绿化行道树、斑马线车流、主角选角转台与 3D 激光碟匣！
 * 2. GTA5 切换主角式卫星三级拉升运镜（`startGtaLaunch`）：
 *    - 点击【立即开拍】或【自由漫游】时，不再简单前推白闪，而是执行标志性的 GTA V 卫星切场三连跳拉升：
 *      Step 1（18m -> 36m 脱离片场）-> Step 2（36m -> 66m 爬升云层）-> Step 3（66m -> 106m 卫星俯瞰轨道），
 *      每级伴随机械快门重低音轰鸣与战术 GPS 高度遥测回调，并在 106m 高空无缝移交给 `FinaleCinematicDirector.beginGtaDescent` 横移掠过 160m×112m 大地图穿云俯冲落位！
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import {
  Spring1D,
  Easing,
  PixelModularPoseRig,
  buildModularHeroWardrobe,
} from '../../engine/index.12c00f05.js';
import {
  makePixelCanvas,
  canvasToPixelTexture,
  createCarvedStoneTexture,
  createMetalPixelTexture,
  createNeonSignTexture,
  createPagodaRoofTexture,
  createSkyscraperTexture,
  createCelestialFormationRingTexture,
  createTyndallShaftTexture,
  createBushFoliageTexture,
} from './HD2DTextures.d1173898.js';
import { pixelMat, getAlphaCutoutDepthMaterial } from './PixelArtMaterial3D.18ff8549.js';
import { build3DScooterGroup, build3DCarGroup } from './PropsAndBeasts3D.b5126f13.js';
import { buildMount3DGroup, animateMount3DGroup } from '../game/MountSystem.8fe8c353.js';
import {
  buildPixelMountOrBeastGroup,
  animatePixelMountOrBeastGroup,
} from '../render/ProceduralPixelMountBeastRig.ead7e17d.js';
import {
  buildCritter3D,
  animateCritter3D,
} from './Critters3D.c5b1d8e7.js';

const SET_CENTERS_X = [-12.2, 0.0, 12.2];
const SERIES_TO_SCENE = {
  series_urban_reborn: 'ep01_dragon_king',
  series_xianxia_sys: 'ep02_cultivation_sys',
  series_rule_horror: 'ep03_rule_horror',
};

function createStudioFloorTexture() {
  const { c, ctx } = makePixelCanvas(128, 128);
  ctx.fillStyle = '#131928';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    for (let x = 0; x < 128; x += 16) {
      const alt = ((x + y) / 16) % 2 === 0;
      ctx.fillStyle = alt ? '#182135' : '#111726';
      ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#24314D';
      ctx.fillRect(x, y, 16, 2);
      ctx.fillRect(x, y, 2, 16);
    }
  }
  // Studio dolly track & miniature avenue crosswalk stripes visible from God's-eye view!
  ctx.fillStyle = '#1F293D';
  ctx.fillRect(0, 82, 128, 34);
  ctx.fillStyle = '#FACC15';
  for (let x = 4; x < 128; x += 16) {
    ctx.fillRect(x, 98, 10, 2);
  }
  for (let x = 0; x < 128; x += 16) {
    ctx.fillStyle = (x / 16) % 2 === 0 ? '#CA8A04' : '#090D16';
    ctx.fillRect(x, 118, 16, 5);
  }
  return canvasToPixelTexture(c, 14, 8);
}

function createPixelLaserdiscTexture(accentHex = '#FACC15') {
  const { c, ctx } = makePixelCanvas(64, 64);
  const cols = ['#E2E8F0', '#38BDF8', '#F472B6', accentHex, '#A7F3D0', '#C4B5FD'];
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const dx = x + 1 - 32;
      const dy = y + 1 - 32;
      const d = Math.hypot(dx, dy);
      if (d > 30 || d < 7) continue;
      if (d > 28 || (d >= 7 && d < 10)) {
        ctx.fillStyle = '#090D16';
      } else if (d < 13) {
        ctx.fillStyle = accentHex;
      } else {
        const ang = Math.atan2(dy, dx);
        const band = Math.abs(Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 12)) % cols.length;
        ctx.fillStyle = cols[band];
      }
      ctx.fillRect(x, y, 2, 2);
    }
  }
  return canvasToPixelTexture(c);
}

function createVhsCoverPixelTexture(seriesId, accentHex) {
  const { c, ctx } = makePixelCanvas(64, 96);
  ctx.fillStyle = '#0B101D';
  ctx.fillRect(0, 0, 64, 96);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 64, 6);
  ctx.fillRect(0, 90, 64, 6);
  ctx.fillRect(0, 0, 4, 96);
  ctx.fillRect(60, 0, 4, 96);

  if (seriesId === 'series_urban_reborn') {
    ctx.fillStyle = '#7C2D12';
    ctx.fillRect(6, 8, 52, 56);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(18, 16, 28, 22);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(22, 20, 20, 14);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(8, 34, 14, 30);
    ctx.fillRect(42, 28, 14, 36);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(46, 34, 4, 4);
    ctx.fillRect(46, 44, 4, 4);
  } else if (seriesId === 'series_xianxia_sys') {
    ctx.fillStyle = '#0F2942';
    ctx.fillRect(6, 8, 52, 56);
    ctx.fillStyle = '#5EEAD4';
    ctx.fillRect(30, 14, 4, 38);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(31, 16, 2, 34);
    ctx.fillStyle = '#A855F7';
    ctx.fillRect(16, 22, 4, 28);
    ctx.fillRect(44, 22, 4, 28);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(24, 50, 16, 4);
  } else {
    ctx.fillStyle = '#260B15';
    ctx.fillRect(6, 8, 52, 56);
    ctx.fillStyle = '#881337';
    ctx.fillRect(18, 16, 28, 44);
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(24, 30, 5, 4);
    ctx.fillRect(35, 30, 5, 4);
    ctx.fillStyle = '#FACC15';
    for (let x = 8; x < 54; x += 8) {
      ctx.fillRect(x, 56, 4, 4);
    }
  }
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(6, 68, 52, 18);
  ctx.fillStyle = accentHex;
  ctx.fillRect(10, 73, 36, 4);
  ctx.fillRect(10, 80, 24, 3);
  return canvasToPixelTexture(c);
}

export class LobbyStage3D {
  constructor(hd2d, opts = {}) {
    this.hd2d = hd2d;
    this.audio = opts.audio || null;
    this.seriesList = opts.seriesList || [];
    this.selectedSeriesId = opts.selectedSeriesId || (this.seriesList[0]?.id ?? 'series_urban_reborn');
    this.heroDna = opts.heroDna || null;
    this.onLaunchReady = opts.onLaunchReady || (() => {});
    this.onGtaStep = opts.onGtaStep || null;

    this.running = false;
    this.rafId = 0;
    this.lastTs = 0;
    this.elapsed = 0;

    this.camXSpring = new Spring1D(SET_CENTERS_X[0], { stiffness: 155, damping: 18 });
    this.camZoomSpring = new Spring1D(1.0, { stiffness: 180, damping: 19 });
    this.turntableSpinSpring = new Spring1D(0, { stiffness: 190, damping: 15 });
    this.turntableTargetSpin = 0;
    this.hoverDiscBoost = 0;
    this.gtaLaunch = null;

    this.vhsCases = [];
    this.animatedProps = [];
    this.skeletalActors = [];
    this.mountActors = [];
    this.stageTextures = [];

    this._buildStageScene();
    if (this.hd2d) {
      this.hd2d.onContextRestored = () => {
        if (this.keyLight?.shadow?.map) {
          try {
            this.keyLight.shadow.map.dispose();
          } catch {
            // ignore lost GL disposal error
          }
          this.keyLight.shadow.map = null;
        }
        if (this.heroTex) this.heroTex.needsUpdate = true;
        for (const tex of this.stageTextures) {
          if (tex?.isTexture) tex.needsUpdate = true;
        }
      };
    }
  }

  _getSelectedIndex() {
    const idx = this.seriesList.findIndex((s) => s.id === this.selectedSeriesId);
    return idx >= 0 ? idx : 0;
  }

  _buildStageScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#1D1830', 0.0085);

    this.camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.8, 260);
    this.outlineGroup = new THREE.Group();
    this.scene.add(this.outlineGroup);

    this.ambientLight = new THREE.AmbientLight('#8C9EFF', 0.68);
    this.hemiLight = new THREE.HemisphereLight('#FFE8C2', '#262B44', 0.84);
    this.keyLight = new THREE.DirectionalLight('#FFF0C8', 1.38);
    this.keyLight.position.set(-8, 24, 16);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    const d = 22;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;

    this.stageSpot = new THREE.PointLight('#FACC15', 2.5, 19, 1.5);
    this.stageSpot.position.set(SET_CENTERS_X[0], 5.4, 2.5);
    this.turntableGlow = new THREE.PointLight('#38BDF8', 2.0, 10, 1.6);
    this.turntableGlow.position.set(SET_CENTERS_X[0] - 2.3, 1.6, 3.6);

    this.scene.add(this.ambientLight, this.hemiLight, this.keyLight, this.keyLight.target, this.stageSpot, this.turntableGlow);
    for (let i = 0; i < 4; i++) {
      const fillPl = new THREE.PointLight('#FFE4B5', 0.0, 8.0, 1.7);
      this.scene.add(fillPl);
    }

    // 1. Wide Soundstage Diorama Floor (76m x 44m so elevated God's-Eye & GTA5 Sky-Pull look expansive!)
    const floorGeo = new THREE.PlaneGeometry(76, 44);
    floorGeo.rotateX(-Math.PI * 0.5);
    const studioFloorTex = createStudioFloorTexture();
    this.stageTextures.push(studioFloorTex);
    const floorMesh = new THREE.Mesh(floorGeo, pixelMat({ map: studioFloorTex, isGround: true }));
    floorMesh.userData.skipNormalPass = true;
    floorMesh.receiveShadow = true;
    floorMesh.position.set(0, 0, 1.5);
    this.scene.add(floorMesh);

    const trussMat = pixelMat({ map: createMetalPixelTexture('#273043', '#64748B', '#0F172A') });
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(42, 0.42, 0.48), trussMat);
    topBeam.position.set(0, 8.2, -4.4);
    this.scene.add(topBeam);
    for (let sx = -18; sx <= 18; sx += 6) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.65), trussMat);
      lamp.position.set(sx, 7.8, -4.2);
      const lens = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.14, 0.48),
        new THREE.MeshBasicMaterial({ color: sx < -5 ? '#FACC15' : sx > 5 ? '#FB7185' : '#5EEAD4' })
      );
      lens.position.set(sx, 7.54, -4.15);
      lens.userData.skipNormalPass = true;
      this.scene.add(lamp, lens);
    }

    // Volumetric God-Rays
    const shaftTex = createTyndallShaftTexture();
    SET_CENTERS_X.forEach((cx, i) => {
      const col = i === 0 ? '#FDE047' : i === 1 ? '#5EEAD4' : '#FB7185';
      const shaft = new THREE.Mesh(
        new THREE.PlaneGeometry(5.2, 11.5),
        new THREE.MeshBasicMaterial({
          map: shaftTex,
          color: col,
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      shaft.userData.skipNormalPass = true;
      shaft.position.set(cx, 4.8, 0.6);
      shaft.rotation.z = -0.24;
      this.scene.add(shaft);
    });

    // 2. Build the 3 Rich Miniature Diorama Film Sets!
    this._buildUrbanSet3D(SET_CENTERS_X[0]);
    this._buildXianxiaSet3D(SET_CENTERS_X[1]);
    this._buildHorrorSet3D(SET_CENTERS_X[2]);

    // 3. Miniature Studio Avenue Passing Cars along Foreground Road (`z = 5.4m`) for lively God's-eye diorama motion!
    for (let c = 0; c < 3; c++) {
      const car = build3DCarGroup(c === 0 ? '#FACC15' : c === 1 ? '#38BDF8' : '#E11D48', '#F8FAFC', c === 0);
      car.scale.setScalar(0.82);
      car.position.set(-22 + c * 16, 0, 5.4);
      this.scene.add(car);
      this.animatedProps.push({ kind: 'ave_car', mesh: car, speed: 3.4 + c * 0.6 });
    }

    // 4. Build 3D Voxel VHS Monoliths + Spinning 3D Rainbow Laserdiscs
    this.seriesList.forEach((s, idx) => {
      const cx = SET_CENTERS_X[idx] ?? idx * 12.2;
      const vhsGroup = this._build3DVhsMonolith(s);
      vhsGroup.position.set(cx + 3.25, 0.25, 1.15);
      vhsGroup.rotation.y = -0.36;
      this.scene.add(vhsGroup);
      this.vhsCases.push(vhsGroup);
    });

    // 5. Build Live 3D Hero Casting Turntable
    this._buildHeroCastingTurntable3D();
    this._rebuildHeroRig();
  }

  _buildUrbanSet3D(cx) {
    const g = new THREE.Group();
    g.position.set(cx, 0, 0);

    const stoneMat = pixelMat({ map: createCarvedStoneTexture('#334155', '#1E293B', '#64748B') });
    const wallMat = pixelMat({ map: createCarvedStoneTexture('#7C2D12', '#431407', '#EA580C') });
    const hotelMat = pixelMat({ map: createCarvedStoneTexture('#E2D4B7', '#A89674', '#FEF3C7') });
    const metalMat = pixelMat({ map: createMetalPixelTexture('#334155', '#94A3B8', '#0F172A') });
    const foliageMat = pixelMat({ map: createBushFoliageTexture('#15803D', '#4ADE80', '#14532D', '#FB7185') });

    // Raised Urban Block & Green Park Strip Diorama Plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.26, 7.6), stoneMat);
    plinth.position.set(0, 0.13, 0.5);
    plinth.receiveShadow = true;
    g.add(plinth);

    // Lush Miniature Green Lawn Strip & Bushes along left/front edge of diorama
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 2.8), foliageMat);
    lawn.position.set(-3.4, 0.28, 2.3);
    const bush1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), foliageMat);
    bush1.position.set(-4.1, 0.58, 1.4);
    const bush2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), foliageMat);
    bush2.position.set(-4.1, 0.52, 2.9);
    g.add(lawn, bush1, bush2);

    // 3D Retro Convenience Store + Adjacent Royal Hotel Wing
    const shop = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.1, 2.2), wallMat);
    shop.position.set(-1.7, 1.80, -1.35);
    shop.castShadow = true;
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.25, 0.12), new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
    win.position.set(-1.7, 1.32, -0.20);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.28, 0.88), pixelMat({ color: '#E11D48' }));
    awning.position.set(-1.7, 2.28, 0.12);
    const signTex = createNeonSignTexture('江城夜猫 24H', '#1E1B4B', '#FACC15', false);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 0.76), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.position.set(-1.7, 2.98, -0.18);

    const hotelWing = new THREE.Mesh(new THREE.BoxGeometry(2.9, 4.1, 2.1), hotelMat);
    hotelWing.position.set(2.35, 2.30, -1.45);
    hotelWing.castShadow = true;
    const hotelSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.58),
      new THREE.MeshBasicMaterial({ map: createNeonSignTexture('盛世大酒店', '#7F1D1D', '#FDE047', false) })
    );
    hotelSign.position.set(2.35, 3.75, -0.36);
    g.add(shop, win, awning, sign, hotelWing, hotelSign);

    // Glowing Background Skyscrapers
    for (let i = 0; i < 5; i++) {
      const { map, emissiveMap } = createSkyscraperTexture('#1E1B4B', i % 2 === 0 ? '#FDE047' : '#38BDF8', false);
      const th = 5.4 + (i % 3) * 1.6;
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, th, 1.55),
        pixelMat({ map, emissive: new THREE.Color('#FFFFFF'), emissiveMap, emissiveIntensity: 0.95 })
      );
      tower.position.set(-3.8 + i * 1.95, th * 0.5, -3.8);
      g.add(tower);
    }

    const chopper = buildMount3DGroup('flame_chopper');
    chopper.position.set(1.15, 0.26, 0.85);
    chopper.rotation.y = -0.55;
    g.add(chopper);
    this.mountActors.push(chopper);

    const scooter = build3DScooterGroup('#FACC15', true);
    scooter.position.set(2.65, 0.26, -0.05);
    scooter.rotation.y = -0.85;
    g.add(scooter);

    // Wagging Shiba Inu & Calico Cat on the Urban Miniature Set!
    this.critterActors = this.critterActors || [];
    const shiba = buildCritter3D('shiba_inu');
    shiba.position.set(-0.25, 0.26, 2.35);
    shiba.rotation.y = -0.75;
    const calico = buildCritter3D('calico_cat');
    calico.position.set(-3.15, 0.36, 1.85);
    calico.rotation.y = -1.1;
    g.add(shiba, calico);
    this.critterActors.push({ mesh: shiba, phase: 0.3, excitedTimer: 1.0 }, { mesh: calico, phase: 1.9, excitedTimer: 0 });

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 3.4, 6), metalMat);
    pole.position.set(4.1, 1.9, 2.2);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.28), new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
    bulb.position.set(3.85, 3.55, 2.2);
    g.add(pole, bulb);

    this.scene.add(g);
  }

  _buildXianxiaSet3D(cx) {
    const g = new THREE.Group();
    g.position.set(cx, 0, 0);

    const jadeMat = pixelMat({ map: createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF') });
    const roofMat = pixelMat({ map: createPagodaRoofTexture('#0D9488', '#5EEAD4') });
    const bronzeMat = pixelMat({ map: createMetalPixelTexture('#D97706', '#FEF08A', '#78350F') });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.4, 0.28, 12), jadeMat);
    plinth.position.set(0, 0.14, 0.5);
    plinth.receiveShadow = true;
    g.add(plinth);

    const ringGeo = new THREE.PlaneGeometry(7.4, 7.4);
    ringGeo.rotateX(-Math.PI * 0.5);
    const ringMesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        map: createCelestialFormationRingTexture('middle'),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ringMesh.userData.skipNormalPass = true;
    ringMesh.position.set(0, 0.30, 0.5);
    g.add(ringMesh);
    this.animatedProps.push({ kind: 'spin_y', mesh: ringMesh, speed: -0.36 });

    const pavBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 2.3), jadeMat);
    pavBody.position.set(0, 1.38, -1.95);
    const pavRoof1 = new THREE.Mesh(new THREE.ConeGeometry(2.95, 0.98, 4), roofMat);
    pavRoof1.rotation.y = Math.PI * 0.25;
    pavRoof1.position.set(0, 2.88, -1.95);
    const pavRoof2 = new THREE.Mesh(new THREE.ConeGeometry(2.1, 0.84, 4), roofMat);
    pavRoof2.rotation.y = Math.PI * 0.25;
    pavRoof2.position.set(0, 3.92, -1.95);
    const signTex = createNeonSignTexture('青云剑宗', '#0F2942', '#5EEAD4', false);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.58), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.position.set(0, 2.22, -0.78);
    g.add(pavBody, pavRoof1, pavRoof2, sign);

    const qilin = buildPixelMountOrBeastGroup(THREE, 'spirit_qilin', { scale: 0.86, initialYaw: 2.25 });
    qilin.position.set(1.55, 0.28, 0.85);
    const fox = buildPixelMountOrBeastGroup(THREE, 'spirit_fox', { scale: 0.86, initialYaw: 0.85 });
    fox.position.set(-0.65, 0.28, 2.35);
    g.add(qilin, fox);
    this.skeletalActors.push({ mesh: qilin, phase: 0.4, yaw: 2.25 }, { mesh: fox, phase: 1.5, yaw: 0.85 });

    const crane = buildPixelMountOrBeastGroup(THREE, 'spirit_crane', { scale: 0.90, initialYaw: 0.45 });
    crane.position.set(-2.75, 0.28, -0.15);
    g.add(crane);
    this.skeletalActors.push({ mesh: crane, phase: 2.1, yaw: 0.45 });

    for (let s = 0; s < 4; s++) {
      const sw = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 0.05), new THREE.MeshBasicMaterial({ color: '#5EEAD4' }));
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.08), bronzeMat);
      guard.position.y = 0.44;
      blade.userData.skipNormalPass = true;
      guard.userData.skipNormalPass = true;
      sw.add(blade, guard);
      g.add(sw);
      this.animatedProps.push({ kind: 'orbit_sword', mesh: sw, radius: 3.5, baseY: 3.5, offset: (s / 4) * Math.PI * 2 });
    }

    this.scene.add(g);
  }

  _buildHorrorSet3D(cx) {
    const g = new THREE.Group();
    g.position.set(cx, 0, 0);

    const darkStone = pixelMat({ map: createCarvedStoneTexture('#334155', '#0F172A', '#64748B') });
    const crimsonMetal = pixelMat({ map: createMetalPixelTexture('#881337', '#FB7185', '#1E293B') });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.26, 7.4), darkStone);
    plinth.position.set(0, 0.13, 0.5);
    plinth.receiveShadow = true;
    g.add(plinth);

    const tower = new THREE.Mesh(new THREE.BoxGeometry(1.55, 4.3, 1.55), darkStone);
    tower.position.set(1.25, 2.38, -1.45);
    const clockHead = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.08, 1.9), crimsonMetal);
    clockHead.position.set(1.25, 4.72, -1.45);
    const dialTex = createNeonSignTexture('04:04 禁行', '#4C0519', '#FB7185', false);
    const dial = new THREE.Mesh(new THREE.PlaneGeometry(1.68, 0.82), new THREE.MeshBasicMaterial({ map: dialTex }));
    dial.position.set(1.25, 4.72, -0.48);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.28, 1.38, 4), crimsonMetal);
    spire.rotation.y = Math.PI * 0.25;
    spire.position.set(1.25, 5.9, -1.45);
    g.add(tower, clockHead, dial, spire);

    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.1, 1.2), crimsonMetal);
    doorFrame.position.set(-1.95, 1.8, -1.55);
    const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.3, 0.12), new THREE.MeshBasicMaterial({ color: '#E11D48' }));
    doorGlow.position.set(-1.95, 1.45, -0.92);
    const sign404 = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.48),
      new THREE.MeshBasicMaterial({ map: createNeonSignTexture('404 宿管室', '#1F0812', '#22D3EE', false) })
    );
    sign404.position.set(-1.95, 2.95, -0.92);
    g.add(doorFrame, doorGlow, sign404);

    for (let t = 0; t < 2; t++) {
      const crt = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.78, 0.82), darkStone);
      crt.position.set(0.35 + t * 0.2, 0.65 + t * 0.78, 0.95);
      crt.rotation.y = t === 0 ? -0.25 : 0.18;
      const scr = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.54, 0.08),
        new THREE.MeshBasicMaterial({ color: t === 0 ? '#22D3EE' : '#FB7185' })
      );
      scr.position.set(0.35 + t * 0.2, 0.65 + t * 0.78, 1.36);
      g.add(crt, scr);
    }

    const lion = buildPixelMountOrBeastGroup(THREE, 'ghost_white_lion', { scale: 0.84, initialYaw: 0.72 });
    lion.position.set(-0.65, 0.26, 2.05);
    g.add(lion);
    this.skeletalActors.push({ mesh: lion, phase: 0.8, yaw: 0.72 });

    this.critterActors = this.critterActors || [];
    const rabbit = buildRedEyedRabbitForLobby();
    function buildRedEyedRabbitForLobby() {
      const r = buildCritter3D('red_eyed_rabbit');
      r.position.set(1.65, 0.26, 2.35);
      r.rotation.y = -2.1;
      return r;
    }
    g.add(rabbit);
    this.critterActors.push({ mesh: rabbit, phase: 2.3, excitedTimer: 1.0 });

    const moon = new THREE.Mesh(new THREE.SphereGeometry(1.95, 12, 12), new THREE.MeshBasicMaterial({ color: '#E11D48', fog: false }));
    moon.position.set(-0.4, 5.6, -4.8);
    g.add(moon);

    this.scene.add(g);
  }

  _build3DVhsMonolith(series) {
    const g = new THREE.Group();
    const accent = series.boxColor || '#FACC15';
    const coverTex = createVhsCoverPixelTexture(series.id, accent);
    this.stageTextures.push(coverTex);
    const spineMat = pixelMat({ color: accent });
    const darkMat = pixelMat({ color: '#111827' });
    const coverMat = pixelMat({ map: coverTex });

    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 2.28, 0.38),
      [darkMat, spineMat, darkMat, darkMat, coverMat, coverMat]
    );
    box.position.y = 1.32;
    box.castShadow = true;
    g.add(box);

    const discTex = createPixelLaserdiscTexture(accent);
    this.stageTextures.push(discTex);
    const disc = new THREE.Mesh(
      new THREE.PlaneGeometry(1.52, 1.52),
      new THREE.MeshBasicMaterial({ map: discTex, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide })
    );
    disc.userData.skipNormalPass = true;
    disc.position.set(0.72, 1.32, -0.04);
    g.add(disc);

    g.userData = { box, disc, seriesId: series.id };
    return g;
  }

  _buildHeroCastingTurntable3D() {
    this.turntableGroup = new THREE.Group();
    const brassMat = pixelMat({ map: createMetalPixelTexture('#B45309', '#FACC15', '#451A03') });
    const darkMat = pixelMat({ map: createCarvedStoneTexture('#1E293B', '#0F172A', '#475569') });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.56, 0.24, 12), brassMat);
    base.position.y = 0.12;
    base.receiveShadow = true;
    const stageTop = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.28, 0.12, 12), darkMat);
    stageTop.position.y = 0.28;

    const ringGeo = new THREE.PlaneGeometry(2.55, 2.55);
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
    this.turntableRune.position.y = 0.35;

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
      new THREE.PlaneGeometry(2.25, 2.25),
      new THREE.MeshBasicMaterial({ map: this.heroTex, transparent: true, alphaTest: 0.18, side: THREE.DoubleSide })
    );
    this.heroMesh.rotation.x = -0.62;
    this.heroMesh.position.set(0, 1.32, 0.12);
    this.heroMesh.castShadow = true;
    this.heroMesh.customDepthMaterial = getAlphaCutoutDepthMaterial(this.heroTex, 0.25);

    this.turntableGroup.add(base, stageTop, this.turntableRune, this.heroMesh);
    this.turntableGroup.position.set(SET_CENTERS_X[0] - 2.15, 0.26, 1.25);
    this.outlineGroup.add(this.turntableGroup);
  }

  _rebuildHeroRig() {
    const kit = this.selectedSeriesId === 'series_xianxia_sys'
      ? 'cultivation_sword'
      : this.selectedSeriesId === 'series_rule_horror'
        ? 'horror_exorcist'
        : 'dragon_slap';
    const spec = buildModularHeroWardrobe(this.heroDna, kit);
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
    this.camZoomSpring.value = 1.07;
  }

  setSelectedSeries(seriesId) {
    if (seriesId && seriesId !== this.selectedSeriesId) {
      this.selectedSeriesId = seriesId;
      this._rebuildHeroRig();
      this.heroRig?.triggerAction?.('sword_iaido_draw', 0.75);
    }
  }

  setDiscHover(active) {
    this.hoverDiscBoost = active ? 0.05 : 0;
  }

  /**
   * Iconic GTA V Character-Switch 3-Step Vertical Satellite Ascent (`18m -> 36m -> 66m -> 106m`),
   * handing off seamlessly to `DramaEngine`'s 106m satellite lateral whip & 3-step cloud plunge!
   */
  startGtaLaunch(payloadId, { mode = 'episode', district = '', heroName = '主角' } = {}) {
    if (this.gtaLaunch) return;
    this.heroRig?.triggerAction?.('sword_iaido_draw', 0.6);
    this.gtaLaunch = {
      payloadId,
      mode,
      district,
      heroName,
      elapsed: 0,
      duration: 0.92,
      stepFired: -1,
      done: false,
    };
  }

  // Backward-compatible alias
  startPortalLaunch(epId) {
    this.startGtaLaunch(epId, { mode: 'episode' });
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
  }

  update(dt) {
    this.elapsed += dt;
    const selIdx = this._getSelectedIndex();
    const targetX = SET_CENTERS_X[selIdx] ?? 0;

    this.camXSpring.setTarget(targetX);
    this.camXSpring.update(dt);

    this.camZoomSpring.setTarget(1.0 + this.hoverDiscBoost);
    this.camZoomSpring.update(dt);

    this.turntableSpinSpring.setTarget(this.turntableTargetSpin);
    this.turntableSpinSpring.update(dt);

    const tx = this.camXSpring.value - 2.15;
    this.turntableGroup.position.x = tx;
    this.turntableGroup.rotation.y = this.turntableSpinSpring.value;
    this.turntableRune.rotation.y = this.elapsed * 0.9;

    if (this.heroRig) {
      if (Math.floor((this.elapsed - dt) / 3.2) !== Math.floor(this.elapsed / 3.2)) {
        const acts = ['sword_iaido_draw', 'palm_forehand', 'victory'];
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
    this.vhsCases.forEach((vg, idx) => {
      const isSel = idx === selIdx;
      const targetY = isSel ? 1.56 + Math.sin(this.elapsed * 3.2) * 0.08 : 1.24;
      vg.userData.box.position.y += (targetY - vg.userData.box.position.y) * Math.min(1, dt * 10);
      vg.userData.disc.position.y = vg.userData.box.position.y;
      const targetDiscX = isSel ? 0.98 : 0.15;
      vg.userData.disc.position.x += (targetDiscX - vg.userData.disc.position.x) * Math.min(1, dt * 9);
      vg.userData.disc.rotation.z = -this.elapsed * (isSel ? 2.6 : 0.4);
    });

    for (const sa of this.skeletalActors) {
      animatePixelMountOrBeastGroup(sa.mesh, steppedT + (sa.phase || 0), {
        moving: false,
        speed: 0,
        yaw: sa.yaw ?? 0.6,
      });
    }
    for (const ca of (this.critterActors || [])) {
      animateCritter3D(ca.mesh, ca, steppedT);
    }
    for (const ma of this.mountActors) {
      animateMount3DGroup(ma, { vx: 0, vy: 0, flying: false, phase: 0 }, steppedT);
    }
    for (const ap of this.animatedProps) {
      if (ap.kind === 'spin_y') {
        ap.mesh.rotation.y = steppedT * ap.speed;
      } else if (ap.kind === 'orbit_sword') {
        const a = steppedT * 0.85 + ap.offset;
        ap.mesh.position.set(Math.cos(a) * ap.radius, ap.baseY + Math.sin(steppedT * 2.4 + ap.offset) * 0.16, Math.sin(a) * ap.radius - 0.6);
        ap.mesh.rotation.y = -a;
      } else if (ap.kind === 'ave_car') {
        ap.mesh.position.x += ap.speed * dt;
        if (ap.mesh.position.x > 26) ap.mesh.position.x = -26;
      }
    }

    const activeSeries = this.seriesList[selIdx];
    const spotHex = activeSeries?.boxColor || '#FACC15';
    this.stageSpot.color.set(spotHex);
    this.stageSpot.position.x = this.camXSpring.value + 0.6;
    this.turntableGlow.position.x = tx;
    this.keyLight.position.set(this.camXSpring.value - 7, 22, 14);
    this.keyLight.target.position.set(this.camXSpring.value, 0, 0);
    this.keyLight.target.updateMatrixWorld();

    // GTA5 3-Step Sky-Satellite Pull-Up Choreography!
    if (this.gtaLaunch) {
      const g = this.gtaLaunch;
      g.elapsed += dt;
      const nextStep = g.elapsed < 0.30 ? 0 : (g.elapsed < 0.60 ? 1 : 2);
      if (nextStep !== g.stepFired) {
        g.stepFired = nextStep;
        this.audio?.playGtaSwitchStep?.(nextStep, false, false);
        const altitudes = [36, 66, 106];
        const statuses = [
          'SAT-UPLINK // 脱离微缩摄影棚',
          'ALT 66M // 爬升城市云层轨道',
          'ORBIT 106M // 卫星跨域锁定主演',
        ];
        this.onGtaStep?.({
          kind: 'gta_switch',
          phase: 'ascent',
          stepIdx: nextStep,
          altitudeM: altitudes[nextStep],
          coords: `SET-0${selIdx + 1} -> LIVE WORLD`,
          statusText: statuses[nextStep],
          district: g.district || activeSeries?.title || '160m×112m 实景大世界',
          heroName: g.heroName || this.heroDna?.codename || '主演',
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

    const cx = this.camXSpring.value;
    const zoom = this.camZoomSpring.value;
    const breathX = Math.sin(this.elapsed * 0.65) * 0.28;

    // Elevated God's-Eye Miniature Diorama View!
    // Automatically scales up on narrow portrait mobile screens so the entire miniature set & street diorama is visible!
    const portraitScale = aspect < 1.0
      ? THREE.MathUtils.clamp(1.0 / Math.pow(aspect, 0.44), 1.0, 1.44)
      : 1.0;

    let camY = (17.8 * portraitScale) / zoom;
    let camZ = (18.4 * portraitScale) / zoom;
    let lookY = 0.85;
    let lookZ = 0.25;
    let camRoll = 0;

    if (this.gtaLaunch) {
      const t = this.gtaLaunch.elapsed;
      if (t < 0.30) {
        const u = Easing.outQuart(t / 0.30);
        camY = 34.0 + u * 4.5;
        camZ = 14.2 - u * 1.2;
        lookY = 0.4;
        camRoll = -0.035;
      } else if (t < 0.60) {
        const u = Easing.outQuart((t - 0.30) / 0.30);
        camY = 64.0 + u * 5.0;
        camZ = 11.5 - u * 1.0;
        lookY = 0.2;
        camRoll = 0.03;
      } else {
        const u = Easing.outQuart(Math.min(1, (t - 0.60) / 0.32));
        camY = 98.0 + u * 10.0;
        camZ = 9.5 - u * 1.2;
        lookY = 0.0;
        camRoll = -0.02 * (1 - u);
      }
    }

    this.camera.up.set(0, 1, 0);
    this.camera.position.set(cx + breathX * 0.2, camY, camZ);
    this.camera.lookAt(cx, lookY, lookZ);
    if (camRoll) {
      this.camera.rotateZ(camRoll);
    }
    this.camera.updateMatrixWorld();

    const activeSceneId = SERIES_TO_SCENE[this.selectedSeriesId] || 'ep01_dragon_king';
    this.hd2d.renderCustomStage(this.scene, this.camera, [this.outlineGroup], activeSceneId);
  }
}
