/**
 * VoxelRubbleLoot3D — 双 DrawCall 3D 体素碎砖/金砖磁吸池 + 3D 自动拆迁军团（无人机 + 黄金挖掘机 + 流星破拆铁球 + 天基龙王炮）
 *
 * 性能与架构保证：
 * 1. 零动态碎片 Mesh 分配：预分配 1 个体素砖块/玻璃碎渣 `THREE.InstancedMesh`（上限 320）+ 1 个 3D 梯形金砖 `THREE.InstancedMesh`（上限 240），
 *    稠密活跃队列（Swap-Pop + `mesh.count = activeCount`），满屏拆楼爆金仅消耗 2 个 DrawCalls，稳锁 >= 60 FPS！
 * 2. 3D 真空磁吸风暴（Vacuum Magnet Vortex）：落地二次弹跳后拉出漩涡流光飞入主角怀中，零漏捡防丢回收！
 * 3. 第四步完整 3D 自动拆迁军团与蓝图神兵可视化：
 *    - `0..6` 架 3D 黑金四旋翼破拆无人机（空中巡航 + 黄金脉冲激光）；
 *    - `0..4` 台 3D 履带式【蓝翔黄金液压挖掘机】（履带底盘 + 旋转驾驶室 + 往复式黄金液压破拆锤地面推进砸楼！）；
 *    - `0..2` 颗 3D 锁链【电驴流星破拆大铁球】（4 节锁链 + 黑金尖刺流星锤环身旋转撞楼！）；
 *    - `28m` 擎天 3D【天基龙王轨道激光柱】（双层等离子光柱 + 地面旋转星环准星，从天而降蒸发摩天楼层！）。
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;

const MAX_RUBBLE = 320;
const MAX_GOLD_BARS = 240;
const MAX_DRONES = 6;
const MAX_EXCAVATORS = 4;
const MAX_WRECKING_BALLS = 2;

const RUBBLE_PALETTE = [
  new THREE.Color('#CBD5E1'),
  new THREE.Color('#94A3B8'),
  new THREE.Color('#B45309'),
  new THREE.Color('#38BDF8'),
  new THREE.Color('#FACC15'),
  new THREE.Color('#334155'),
];

function buildGoldBullionGeometry() {
  const geo = new THREE.CylinderGeometry(0.13, 0.19, 0.12, 4, 1);
  geo.rotateY(Math.PI * 0.25);
  geo.scale(1.65, 1.0, 0.88);
  geo.computeVertexNormals();
  geo.userData.sharedGeo = true;
  return geo;
}

function buildDroneRig3D(slotIdx = 0) {
  const root = new THREE.Group();
  root.name = `DemolitionDrone3D_${slotIdx}`;
  root.visible = false;

  const chassisMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.35, metalness: 0.78 });
  const goldArmorMat = new THREE.MeshStandardMaterial({
    color: '#FACC15', emissive: '#B45309', emissiveIntensity: 0.32, roughness: 0.28, metalness: 0.85,
  });
  const coreGlowMat = new THREE.MeshBasicMaterial({ color: slotIdx % 2 === 0 ? '#22D3EE' : '#FDE047' });
  const rotorMat = new THREE.MeshBasicMaterial({ color: '#BAE6FD', transparent: true, opacity: 0.72 });

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const core = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.62), chassisMat);
  core.castShadow = true;
  bodyGroup.add(core);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.44), goldArmorMat);
  hood.position.y = 0.15;
  bodyGroup.add(hood);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.10, 0.10), coreGlowMat);
  visor.position.set(0, 0.01, 0.31);
  visor.userData.skipNormalPass = true;
  bodyGroup.add(visor);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.36, 6), goldArmorMat);
  barrel.rotation.x = Math.PI * 0.5;
  barrel.position.set(0, -0.10, 0.24);
  bodyGroup.add(barrel);

  const rotors = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.06), chassisMat);
    arm.position.set(sx * 0.34, 0.04, sz * 0.30);
    arm.rotation.y = sx * sz * 0.62;
    bodyGroup.add(arm);

    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.10, 6), goldArmorMat);
    motor.position.set(sx * 0.48, 0.08, sz * 0.42);
    bodyGroup.add(motor);

    const bladeGroup = new THREE.Group();
    bladeGroup.position.set(sx * 0.48, 0.14, sz * 0.42);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.015, 0.055), rotorMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.015, 0.44), rotorMat);
    b1.userData.skipNormalPass = true;
    b2.userData.skipNormalPass = true;
    bladeGroup.add(b1, b2);
    bodyGroup.add(bladeGroup);
    rotors.push(bladeGroup);
  }

  const beamGeo = new THREE.CylinderGeometry(0.055, 0.09, 1.0, 6);
  beamGeo.rotateX(Math.PI * 0.5);
  const beamMat = new THREE.MeshBasicMaterial({ color: '#FDE047', transparent: true, opacity: 0.9 });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.visible = false;
  beamMesh.userData.skipNormalPass = true;

  const hitFlare = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
  hitFlare.visible = false;
  hitFlare.userData.skipNormalPass = true;

  return { root, bodyGroup, rotors, beamMesh, hitFlare };
}

function buildGoldenExcavatorRig3D(slotIdx = 0) {
  const root = new THREE.Group();
  root.name = `GoldenExcavator3D_${slotIdx}`;
  root.visible = false;

  const trackMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.72, metalness: 0.55 });
  const goldBodyMat = new THREE.MeshStandardMaterial({
    color: '#F59E0B', emissive: '#92400E', emissiveIntensity: 0.24, roughness: 0.34, metalness: 0.82,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.45, metalness: 0.72 });
  const glassMat = new THREE.MeshBasicMaterial({ color: '#38BDF8' });
  const tipGlowMat = new THREE.MeshBasicMaterial({ color: '#FEF08A' });

  // Twin voxel caterpillar tracks (+Z is forward!)
  for (const sx of [-0.46, 0.46]) {
    const track = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.30, 1.24), trackMat);
    track.position.set(sx, 0.15, 0);
    track.castShadow = true;
    root.add(track);
  }
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.96), darkSteelMat);
  chassis.position.set(0, 0.28, 0);
  root.add(chassis);

  // Turntable Cab + Articulated Hydraulic Breaker Boom
  const turret = new THREE.Group();
  turret.position.set(0, 0.38, -0.06);
  root.add(turret);

  const engineDeck = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.44, 0.98), goldBodyMat);
  engineDeck.position.set(0, 0.22, -0.08);
  engineDeck.castShadow = true;
  turret.add(engineDeck);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.54), darkSteelMat);
  cab.position.set(-0.20, 0.58, 0.10);
  turret.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.08), glassMat);
  windshield.position.set(-0.20, 0.60, 0.36);
  windshield.userData.skipNormalPass = true;
  turret.add(windshield);

  // Articulated Hydraulic Boom & Reciprocating Golden Breaker Hammer
  const boomPivot = new THREE.Group();
  boomPivot.position.set(0.18, 0.40, 0.28);
  turret.add(boomPivot);

  const upperBoom = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.92), goldBodyMat);
  upperBoom.position.set(0, 0.26, 0.36);
  upperBoom.rotation.x = -0.45;
  boomPivot.add(upperBoom);

  const hammerSlide = new THREE.Group();
  hammerSlide.position.set(0, 0.18, 0.86);
  boomPivot.add(hammerSlide);

  const breakerHousing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.46), darkSteelMat);
  hammerSlide.add(breakerHousing);

  const drillSpike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 6), tipGlowMat);
  drillSpike.rotation.x = Math.PI * 0.5;
  drillSpike.position.set(0, 0, 0.42);
  drillSpike.userData.skipNormalPass = true;
  hammerSlide.add(drillSpike);

  return { root, turret, boomPivot, hammerSlide };
}

function buildWreckingBallRig3D(slotIdx = 0) {
  const root = new THREE.Group();
  root.name = `WreckingBall3D_${slotIdx}`;
  root.visible = false;

  const ballHead = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#1E293B', emissive: '#0F172A', roughness: 0.32, metalness: 0.88,
  });
  const spikeMat = new THREE.MeshBasicMaterial({ color: '#FACC15' });

  const sphere = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 1), ironMat);
  sphere.castShadow = true;
  ballHead.add(sphere);

  const dirs = [
    [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
  ];
  for (const [dx, dy, dz] of dirs) {
    const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), spikeMat);
    sp.position.set(dx * 0.48, dy * 0.48, dz * 0.48);
    sp.userData.skipNormalPass = true;
    ballHead.add(sp);
  }
  root.add(ballHead);

  const chainLinks = [];
  const linkMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.35, metalness: 0.85 });
  for (let c = 0; c < 4; c++) {
    const lk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.18), linkMat);
    root.add(lk);
    chainLinks.push(lk);
  }

  return { root, ballHead, chainLinks };
}

function buildOrbitalDragonLaser3D() {
  const root = new THREE.Group();
  root.name = 'OrbitalDragonLaserPillar3D';
  root.visible = false;

  const coreMat = new THREE.MeshBasicMaterial({
    color: '#FFFBEB',
    transparent: true,
    opacity: 0.96,
  });
  const sheathMat = new THREE.MeshBasicMaterial({
    color: '#FACC15',
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cyanHaloMat = new THREE.MeshBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const coreCol = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 28.0, 10), coreMat);
  coreCol.position.y = 14.0;
  coreCol.userData.skipNormalPass = true;
  root.add(coreCol);

  const outerCol = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.45, 28.0, 12), sheathMat);
  outerCol.position.y = 14.0;
  outerCol.userData.skipNormalPass = true;
  root.add(outerCol);

  const groundRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.35, 18), sheathMat);
  groundRing.rotation.x = -Math.PI * 0.5;
  groundRing.position.y = 0.08;
  groundRing.userData.skipNormalPass = true;
  root.add(groundRing);

  const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.1, 12), cyanHaloMat);
  innerRing.rotation.x = -Math.PI * 0.5;
  innerRing.position.y = 0.11;
  innerRing.userData.skipNormalPass = true;
  root.add(innerRing);

  return { root, coreCol, outerCol, groundRing, innerRing };
}

export class VoxelRubbleLoot3D {
  constructor(parentGroup = null) {
    this.group = new THREE.Group();
    this.group.name = 'VoxelRubbleAndDrones3D';
    if (parentGroup) parentGroup.add(this.group);

    this._dummy = new THREE.Object3D();
    this._vecA = new THREE.Vector3();
    this._vecB = new THREE.Vector3();

    // 1. Single-DrawCall 3D Voxel Masonry & Glass Rubble Pool
    const rubbleGeo = new THREE.BoxGeometry(0.28, 0.22, 0.26);
    rubbleGeo.userData.sharedGeo = true;
    const rubbleMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.68,
      metalness: 0.14,
    });
    this.rubbleMesh = new THREE.InstancedMesh(rubbleGeo, rubbleMat, MAX_RUBBLE);
    this.rubbleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rubbleMesh.castShadow = true;
    this.rubbleMesh.receiveShadow = true;
    this.rubbleMesh.frustumCulled = false;
    this.rubbleMesh.count = 0;
    for (let i = 0; i < MAX_RUBBLE; i++) {
      this.rubbleMesh.setColorAt(i, RUBBLE_PALETTE[0]);
    }
    if (this.rubbleMesh.instanceColor) this.rubbleMesh.instanceColor.needsUpdate = true;
    this.group.add(this.rubbleMesh);
    this.rubbleItems = [];

    // 2. Single-DrawCall 3D Gold Bullion Bar Magnet Pool
    const goldGeo = buildGoldBullionGeometry();
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      emissive: new THREE.Color('#D97706'),
      emissiveIntensity: 0.46,
      roughness: 0.22,
      metalness: 0.88,
    });
    this.goldMesh = new THREE.InstancedMesh(goldGeo, goldMat, MAX_GOLD_BARS);
    this.goldMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.goldMesh.castShadow = true;
    this.goldMesh.receiveShadow = false;
    this.goldMesh.frustumCulled = false;
    this.goldMesh.count = 0;
    this.group.add(this.goldMesh);
    this.goldItems = [];

    // 3. Pre-Allocated 3D Autonomous Demolition Drone Fleet (0..6 Drones)
    this.droneRigs = [];
    for (let d = 0; d < MAX_DRONES; d++) {
      const rig = buildDroneRig3D(d);
      this.group.add(rig.root, rig.beamMesh, rig.hitFlare);
      this.droneRigs.push(rig);
    }

    // 4. Pre-Allocated 3D Golden Excavators (0..4 Tracked Diggers)
    this.excavatorRigs = [];
    for (let e = 0; e < MAX_EXCAVATORS; e++) {
      const ex = buildGoldenExcavatorRig3D(e);
      this.group.add(ex.root);
      this.excavatorRigs.push(ex);
    }

    // 5. Pre-Allocated 3D Chained Wrecking Balls (0..2 Orbiting Balls)
    this.wreckingRigs = [];
    for (let w = 0; w < MAX_WRECKING_BALLS; w++) {
      const wb = buildWreckingBallRig3D(w);
      this.group.add(wb.root);
      this.wreckingRigs.push(wb);
    }

    // 6. Pre-Allocated 28m 3D Orbital Dragon Laser Pillar
    this.orbitalLaser = buildOrbitalDragonLaser3D();
    this.group.add(this.orbitalLaser.root);
  }

  attachTo(parentGroup) {
    if (parentGroup && this.group.parent !== parentGroup) {
      parentGroup.add(this.group);
    }
  }

  clear() {
    this.rubbleItems.length = 0;
    this.goldItems.length = 0;
    this.rubbleMesh.count = 0;
    this.goldMesh.count = 0;
    for (const dr of this.droneRigs) {
      dr.root.visible = false;
      dr.beamMesh.visible = false;
      dr.hitFlare.visible = false;
    }
    for (const ex of this.excavatorRigs) ex.root.visible = false;
    for (const wb of this.wreckingRigs) wb.root.visible = false;
    this.orbitalLaser.root.visible = false;
  }

  spawnRubbleBurst({
    x,
    y,
    zM = 1.2,
    floorZM = 0,
    count = 14,
    spreadPx = 44,
    speedMult = 1.0,
    preferGlass = false,
    preferGold = false,
  } = {}) {
    const n = Math.min(count, 64);
    for (let i = 0; i < n; i++) {
      if (this.rubbleItems.length >= MAX_RUBBLE) {
        this.rubbleItems.shift();
      }
      const ang = Math.random() * Math.PI * 2;
      const spd = (75 + Math.random() * 195) * speedMult;
      let colIdx = i % RUBBLE_PALETTE.length;
      if (preferGold && i % 2 === 0) colIdx = 4;
      else if (preferGlass && i % 2 === 0) colIdx = 3;

      this.rubbleItems.push({
        x: x + (Math.random() - 0.5) * spreadPx,
        y: y + (Math.random() - 0.5) * spreadPx,
        zM: Math.max(floorZM + 0.15, zM + (Math.random() - 0.3) * 0.9),
        floorZM,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vzM: (3.2 + Math.random() * 5.8) * speedMult,
        rotX: Math.random() * 6.28,
        rotY: Math.random() * 6.28,
        vRotX: (Math.random() - 0.5) * 11,
        vRotY: (Math.random() - 0.5) * 11,
        scaleX: 0.72 + Math.random() * 0.95,
        scaleY: 0.65 + Math.random() * 0.85,
        scaleZ: 0.72 + Math.random() * 0.95,
        colorIdx: colIdx,
        bounces: 0,
        life: 1.05 + Math.random() * 0.75,
        maxLife: 1.8,
      });
    }
  }

  spawnGoldFountain({
    x,
    y,
    zM = 1.1,
    floorZM = 0,
    barCount = 8,
    totalValue = 24,
    spreadPx = 36,
    fountainBoost = 1.0,
  } = {}) {
    const count = Math.max(1, Math.min(64, Math.round(barCount)));
    const baseVal = Math.max(1, Math.floor(totalValue / count));
    let remainder = Math.max(0, Math.round(totalValue) - baseVal * count);

    for (let i = 0; i < count; i++) {
      if (this.goldItems.length >= MAX_GOLD_BARS) {
        const evicted = this.goldItems.shift();
        remainder += evicted?.value || 0;
      }
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      const bonusOverflow = (i === count - 1 && remainder > 0) ? remainder : 0;
      if (bonusOverflow > 0) remainder = 0;

      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = (68 + Math.random() * 165) * fountainBoost;
      const barVal = baseVal + extra + bonusOverflow;

      this.goldItems.push({
        x: x + Math.cos(ang) * (Math.random() * spreadPx * 0.5),
        y: y + Math.sin(ang) * (Math.random() * spreadPx * 0.5),
        zM: Math.max(floorZM + 0.25, zM + Math.random() * 0.65),
        floorZM,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vzM: (4.4 + Math.random() * 5.2) * fountainBoost,
        rotY: Math.random() * Math.PI * 2,
        rotX: (Math.random() - 0.5) * 0.5,
        vRotY: 3.6 + Math.random() * 4.5,
        scale: barVal >= 50 ? 1.32 : barVal >= 15 ? 1.15 : 0.98,
        value: barVal,
        age: 0,
        magneted: false,
      });
    }
  }

  updateAndSync({
    dt = 0.016,
    elapsed = 0,
    player = null,
    magnetRadiusPx = 180,
    drones = [],
    excavators = [],
    wreckingBalls = [],
    orbitalStrike = null,
    onCollectGold = null,
  } = {}) {
    const dummy = this._dummy;

    // ==================== 1. UPDATE & UPLOAD 3D VOXEL RUBBLE ====================
    let rubbleColorDirty = false;
    for (let i = this.rubbleItems.length - 1; i >= 0; i--) {
      const rb = this.rubbleItems[i];
      rb.life -= dt;
      if (rb.life <= 0) {
        const last = this.rubbleItems.pop();
        if (i < this.rubbleItems.length) this.rubbleItems[i] = last;
        continue;
      }
      rb.vzM -= 21.0 * dt;
      rb.x += rb.vx * dt;
      rb.y += rb.vy * dt;
      rb.zM += rb.vzM * dt;
      rb.rotX += rb.vRotX * dt;
      rb.rotY += rb.vRotY * dt;

      if (rb.zM <= rb.floorZM + 0.11) {
        rb.zM = rb.floorZM + 0.11;
        if (rb.bounces < 2 && Math.abs(rb.vzM) > 1.2) {
          rb.vzM = Math.abs(rb.vzM) * 0.42;
          rb.vx *= 0.64;
          rb.vy *= 0.64;
          rb.vRotX *= 0.6;
          rb.vRotY *= 0.6;
          rb.bounces += 1;
        } else {
          rb.vzM = 0;
          rb.vx *= Math.exp(-dt * 10);
          rb.vy *= Math.exp(-dt * 10);
          rb.vRotX = 0;
        }
      }
    }

    const rCount = this.rubbleItems.length;
    this.rubbleMesh.count = rCount;
    for (let i = 0; i < rCount; i++) {
      const rb = this.rubbleItems[i];
      const shrink = rb.life < 0.28 ? (rb.life / 0.28) : 1.0;
      dummy.position.set(to3D(rb.x), rb.zM, to3D(rb.y));
      dummy.rotation.set(rb.rotX, rb.rotY, 0);
      dummy.scale.set(rb.scaleX * shrink, rb.scaleY * shrink, rb.scaleZ * shrink);
      dummy.updateMatrix();
      this.rubbleMesh.setMatrixAt(i, dummy.matrix);
      this.rubbleMesh.setColorAt(i, RUBBLE_PALETTE[rb.colorIdx] || RUBBLE_PALETTE[0]);
      rubbleColorDirty = true;
    }
    if (rCount > 0) {
      this.rubbleMesh.instanceMatrix.needsUpdate = true;
      if (rubbleColorDirty && this.rubbleMesh.instanceColor) {
        this.rubbleMesh.instanceColor.needsUpdate = true;
      }
    }

    // ==================== 2. UPDATE & UPLOAD 3D GOLD BULLION BARS ====================
    const px = player?.x ?? 0;
    const py = player?.y ?? 0;
    const playerZM = ((player?.elevationPx || 0) + (player?.zLiftPx || 0)) / PX_PER_UNIT + 0.82;

    for (let i = this.goldItems.length - 1; i >= 0; i--) {
      const gb = this.goldItems[i];
      gb.age += dt;
      const dx = px - gb.x;
      const dy = py - gb.y;
      const d2D = Math.hypot(dx, dy);

      if (!gb.magneted && player && gb.age >= 0.16 && (d2D <= magnetRadiusPx || gb.age >= 1.95)) {
        gb.magneted = true;
      }

      if (gb.magneted && player) {
        const pullSpeed = Math.min(1680, 480 + gb.age * 620 + Math.max(0, magnetRadiusPx - d2D) * 1.6);
        const invD = 1 / Math.max(1, d2D);
        const swirl = d2D > 42 ? 0.22 : 0.0;
        const dirX = dx * invD - (dy * invD) * swirl;
        const dirY = dy * invD + (dx * invD) * swirl;
        gb.vx = dirX * pullSpeed;
        gb.vy = dirY * pullSpeed;
        gb.x += gb.vx * dt;
        gb.y += gb.vy * dt;
        gb.zM += (playerZM - gb.zM) * Math.min(1, dt * 11.5);
        gb.rotY += dt * 14.0;
        gb.rotX *= Math.exp(-dt * 8);

        if (Math.hypot(px - gb.x, py - gb.y) <= 28) {
          onCollectGold?.(gb.value, gb.x, gb.y);
          const last = this.goldItems.pop();
          if (i < this.goldItems.length) this.goldItems[i] = last;
          continue;
        }
      } else {
        gb.vzM -= 19.5 * dt;
        gb.x += gb.vx * dt;
        gb.y += gb.vy * dt;
        gb.zM += gb.vzM * dt;
        gb.rotY += gb.vRotY * dt;

        if (gb.zM <= gb.floorZM + 0.10) {
          gb.zM = gb.floorZM + 0.10;
          if (Math.abs(gb.vzM) > 1.1) {
            gb.vzM = Math.abs(gb.vzM) * 0.48;
            gb.vx *= 0.65;
            gb.vy *= 0.65;
          } else {
            gb.vzM = 0;
            gb.vx *= Math.exp(-dt * 9);
            gb.vy *= Math.exp(-dt * 9);
            gb.rotX = 0;
            gb.zM = gb.floorZM + 0.14 + Math.sin(elapsed * 5.2 + i) * 0.04;
          }
        }
      }
    }

    const gCount = this.goldItems.length;
    this.goldMesh.count = gCount;
    for (let i = 0; i < gCount; i++) {
      const gb = this.goldItems[i];
      const pop = gb.age < 0.10 ? (0.45 + (gb.age / 0.10) * 0.55) : 1.0;
      const sc = gb.scale * pop;
      dummy.position.set(to3D(gb.x), gb.zM, to3D(gb.y));
      dummy.rotation.set(gb.rotX, gb.rotY, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      this.goldMesh.setMatrixAt(i, dummy.matrix);
    }
    if (gCount > 0) {
      this.goldMesh.instanceMatrix.needsUpdate = true;
    }

    // ==================== 3. SYNC 3D AUTONOMOUS DEMOLITION DRONES ====================
    for (let i = 0; i < MAX_DRONES; i++) {
      const rig = this.droneRigs[i];
      const st = drones[i];
      if (!st) {
        rig.root.visible = false;
        rig.beamMesh.visible = false;
        rig.hitFlare.visible = false;
        continue;
      }

      rig.root.visible = true;
      const dxM = to3D(st.x);
      const dyM = st.zM || 2.8;
      const dzM = to3D(st.y);
      rig.root.position.set(dxM, dyM + Math.sin(elapsed * 4.5 + i * 1.3) * 0.11, dzM);
      rig.root.rotation.y = -(st.yaw || 0) + Math.PI * 0.5;
      rig.bodyGroup.rotation.x = Math.min(0.28, Math.hypot(st.vx || 0, st.vy || 0) * 0.0009);
      rig.bodyGroup.rotation.z = Math.sin(elapsed * 3.2 + i) * 0.08;

      for (let r = 0; r < rig.rotors.length; r++) {
        rig.rotors[r].rotation.y = elapsed * (28 + r * 3) * (r % 2 === 0 ? 1 : -1);
      }

      if (st.laserTimer > 0 && st.laserTarget) {
        const startV = this._vecA.set(dxM, rig.root.position.y - 0.10, dzM);
        const endV = this._vecB.set(
          to3D(st.laserTarget.x),
          st.laserTarget.zM ?? 1.8,
          to3D(st.laserTarget.y)
        );
        const beamLen = startV.distanceTo(endV);
        if (beamLen > 0.15) {
          rig.beamMesh.visible = true;
          rig.beamMesh.position.copy(startV).lerp(endV, 0.5);
          rig.beamMesh.lookAt(endV);
          const pulse = Math.max(0.25, st.laserTimer / 0.18);
          rig.beamMesh.scale.set(pulse, pulse, beamLen);

          rig.hitFlare.visible = true;
          rig.hitFlare.position.copy(endV);
          rig.hitFlare.rotation.y = elapsed * 14;
          rig.hitFlare.scale.setScalar(0.65 + pulse * 0.75);
        } else {
          rig.beamMesh.visible = false;
          rig.hitFlare.visible = false;
        }
      } else {
        rig.beamMesh.visible = false;
        rig.hitFlare.visible = false;
      }
    }

    // ==================== 4. SYNC 3D TRACKED GOLDEN EXCAVATORS ====================
    for (let i = 0; i < MAX_EXCAVATORS; i++) {
      const exRig = this.excavatorRigs[i];
      const st = excavators[i];
      if (!st) {
        exRig.root.visible = false;
        continue;
      }
      exRig.root.visible = true;
      exRig.root.position.set(to3D(st.x), st.elevM || 0.04, to3D(st.y));
      exRig.root.rotation.y = -(st.yaw || 0) + Math.PI * 0.5;
      // Reciprocating hydraulic jackhammer thrust during strike!
      const thrust = st.strikeAnim > 0 ? Math.sin((st.strikeAnim / 0.24) * Math.PI) * 0.42 : 0;
      exRig.boomPivot.rotation.x = thrust * 0.35;
      exRig.hammerSlide.position.z = 0.86 + thrust;
    }

    // ==================== 5. SYNC 3D CHAINED WRECKING BALLS ====================
    for (let i = 0; i < MAX_WRECKING_BALLS; i++) {
      const wbRig = this.wreckingRigs[i];
      const st = wreckingBalls[i];
      if (!st || !player) {
        wbRig.root.visible = false;
        continue;
      }
      wbRig.root.visible = true;
      const pXM = to3D(px);
      const pZM = to3D(py);
      const bXM = to3D(st.x);
      const bZM = to3D(st.y);
      const bYM = (st.elevM || 0) + 0.65;
      wbRig.ballHead.position.set(bXM, bYM, bZM);
      wbRig.ballHead.scale.setScalar(st.scale || 1.0);
      wbRig.ballHead.rotation.y = elapsed * 8.5;
      wbRig.ballHead.rotation.x = elapsed * 5.2;

      for (let c = 0; c < wbRig.chainLinks.length; c++) {
        const u = (c + 1) / (wbRig.chainLinks.length + 1);
        const lk = wbRig.chainLinks[c];
        lk.position.set(
          pXM + (bXM - pXM) * u,
          playerZM * (1 - u) + bYM * u - Math.sin(u * Math.PI) * 0.14,
          pZM + (bZM - pZM) * u
        );
        lk.rotation.y = -(st.angle || 0) + Math.PI * 0.5;
      }
    }

    // ==================== 6. SYNC 28m 3D ORBITAL DRAGON LASER PILLAR ====================
    if (orbitalStrike && orbitalStrike.timer > 0) {
      const ol = this.orbitalLaser;
      ol.root.visible = true;
      ol.root.position.set(to3D(orbitalStrike.x), orbitalStrike.elevM || 0, to3D(orbitalStrike.y));
      const frac = clamp01(orbitalStrike.timer / Math.max(0.1, orbitalStrike.maxTimer || 0.62));
      const beamScale = Math.sin(frac * Math.PI);
      const wScale = Math.max(0.15, beamScale * (orbitalStrike.scale || 1.15));
      ol.coreCol.scale.set(wScale, 1.0, wScale);
      ol.outerCol.scale.set(wScale * 1.25, 1.0, wScale * 1.25);
      const ringExpand = 1.0 + (1.0 - frac) * 1.85;
      ol.groundRing.scale.setScalar(ringExpand);
      ol.groundRing.rotation.z = elapsed * 6.0;
      ol.innerRing.scale.setScalar(0.85 + beamScale * 0.8);
      ol.innerRing.rotation.z = -elapsed * 9.0;
    } else {
      this.orbitalLaser.root.visible = false;
    }
  }
}

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}
