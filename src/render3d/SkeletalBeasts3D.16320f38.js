/**
 * SkeletalBeasts3D — V33 Nano Banana 三视图驱动 · 全骨骼多关节 3D 像素神兽/妖兽/灵兽系统
 *
 * 严格对标 Nano Banana 生产的 Blockbench 级三视图参考图：
 * 1. 【踏云瑞兽玉麒麟】(spirit_qilin, 26骨骼)：U型鎏金护肩胸甲、五段背脊金焰鳍、獠牙龙吻、双分叉珊瑚玉龙角、三关节四肢 + 卷云踏瑞垫 + 骑乘华贵鞍具；
 * 2. 【九霄丹顶仙鹤】(spirit_crane, 21骨骼)：颊颈墨羽过渡、朱砂丹顶、开合矛喙、双关节折叠双层羽翼（白覆羽+五枚扇形墨色初级飞羽）、三关节涉水长足；
 * 3. 【瑶池九尾天狐】(spirit_fox, 26骨骼)：彻底移除呆板石底座！尖削狐吻+墨鼻、青毫尖耳、三关节趾行四肢（支持漫步/小跑/坐姿顾盼）+ 双层九条菱面冰青焰尾；
 * 4. 【九幽赤炎魔蛟】(spirit_dragon, 28骨骼)：彻底告别断开悬浮方块！连续 S 型 8 节重叠蛟脊 + 金色腹甲 + 连贯背鳍、四只双关节三爪金龙足、龙角长须开合巨口；
 * 5. 【玄武镇渊古灵龟】(spirit_turtle, 20骨骼)：多面体六角八卦发光符甲 + 鎏金腹甲缘、四只双关节重甲利爪足、伸缩古龟首 + 盘绕龟背的 5 骨骼【玄武灵蛇】（吐信昂首）；
 * 6. 【破笼银鬃白狮】(ghost_white_lion, 24骨骼)：多层立体雕塑感冰银鬃冠/颊鬃/胸鬃、露齿猛兽吻部、皮质骑乘鞍具与行囊、强健三关节利爪狮足与银焰尾簇。
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { pixelMat } from './PixelArtMaterial3D.18ff8549.js';
import {
  createBeastScaleTexture,
  createMetalPixelTexture,
  createCarvedStoneTexture,
  createFabricPixelTexture,
  createWoodPlankTexture,
  createHexTortoiseShellTexture,
  createPixelGlowPoolTexture,
} from './HD2DTextures.d1173898.js';

let _glowTex = null;
function glowTex() {
  if (!_glowTex) _glowTex = createPixelGlowPoolTexture();
  return _glowTex;
}

function addPart(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function makeBone(parent, x = 0, y = 0, z = 0) {
  const b = new THREE.Group();
  b.position.set(x, y, z);
  parent.add(b);
  return b;
}

function addGroundAura(root, colorHex, sizeM = 2.6, opacity = 0.32) {
  const aura = new THREE.Mesh(
    new THREE.PlaneGeometry(sizeM, sizeM),
    new THREE.MeshBasicMaterial({
      map: glowTex(),
      color: colorHex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  aura.userData.skipNormalPass = true;
  aura.rotation.x = -Math.PI * 0.5;
  aura.position.y = 0.03;
  root.add(aura);
  return aura;
}

// ==================== 1. 踏云瑞兽玉麒麟 (26-Bone Jade Qilin) ====================

export function buildSkeletalQilin3D({ isMount = false } = {}) {
  const root = new THREE.Group();
  root.userData.beastKind = 'spirit_qilin';
  root.userData.isMount = isMount;

  const jadeScale = pixelMat({ map: createBeastScaleTexture('#0D9488', '#5EEAD4', '#115E59') });
  const chestArmor = pixelMat({ map: createBeastScaleTexture('#F59E0B', '#FEF9C3', '#92400E') });
  const flameMane = pixelMat({
    map: createBeastScaleTexture('#F97316', '#FEF08A', '#9A3412'),
    emissive: new THREE.Color('#D97706'),
    emissiveIntensity: 0.48,
  });
  const antlerMat = pixelMat({
    map: createMetalPixelTexture('#FACC15', '#FFFBEB', '#854D0E', false),
    emissive: new THREE.Color('#CA8A04'),
    emissiveIntensity: 0.36,
  });
  const cloudMat = pixelMat({
    map: createCarvedStoneTexture('#E0F2FE', '#7DD3FC', '#FFFFFF'),
    emissive: new THREE.Color('#38BDF8'),
    emissiveIntensity: 0.34,
  });
  const fangMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#FEF08A' });

  const aura = addGroundAura(root, '#5EEAD4', 2.7, 0.34);

  const pelvis = makeBone(root, -0.34, 0.78, 0);
  addPart(pelvis, new THREE.BoxGeometry(0.64, 0.50, 0.52), jadeScale, 0.08, 0.05, 0);
  // 2 dorsal golden spine flame-fins on hindquarters (per Sheet 1 [01])
  for (const fx of [-0.14, 0.14]) {
    addPart(pelvis, new THREE.ConeGeometry(0.08, 0.22, 4), flameMane, fx, 0.37, 0, 0, 0, -0.2);
  }

  const chest = makeBone(pelvis, 0.56, 0.04, 0);
  addPart(chest, new THREE.BoxGeometry(0.68, 0.56, 0.58), jadeScale, 0.04, 0.04, 0);
  // Ornate U-shaped golden chest armor & sculpted shoulder pauldrons!
  addPart(chest, new THREE.BoxGeometry(0.38, 0.46, 0.50), chestArmor, 0.26, -0.02, 0);
  addPart(chest, new THREE.BoxGeometry(0.46, 0.16, 0.64), chestArmor, 0.16, 0.14, 0, 0, 0, -0.18);
  for (const fx of [-0.12, 0.12]) {
    addPart(chest, new THREE.ConeGeometry(0.09, 0.24, 4), flameMane, fx, 0.40, 0, 0, 0, -0.18);
  }
  for (const sz of [-0.34, 0.34]) {
    addPart(chest, new THREE.BoxGeometry(0.38, 0.22, 0.10), flameMane, 0.02, 0.12, sz, 0, sz > 0 ? 0.28 : -0.28, 0.28);
    addPart(chest, new THREE.BoxGeometry(0.24, 0.14, 0.08), antlerMat, -0.12, 0.22, sz * 1.04, 0, sz > 0 ? 0.34 : -0.34, 0.38);
  }

  if (isMount) {
    const saddleMat = pixelMat({ map: createFabricPixelTexture('#991B1B', '#FACC15', '#450A0A') });
    addPart(chest, new THREE.BoxGeometry(0.52, 0.12, 0.62), saddleMat, -0.18, 0.30, 0);
    addPart(chest, new THREE.BoxGeometry(0.12, 0.22, 0.46), antlerMat, -0.40, 0.38, 0);
  }

  // 2-Segment Articulated Neck -> Sculpted Dragon-Qilin Head
  const neckBase = makeBone(chest, 0.30, 0.20, 0);
  addPart(neckBase, new THREE.BoxGeometry(0.36, 0.38, 0.38), jadeScale, 0.10, 0.14, 0, 0, 0, 0.35);
  addPart(neckBase, new THREE.BoxGeometry(0.24, 0.38, 0.18), flameMane, -0.06, 0.20, 0, 0, 0, 0.45);

  const neckUpper = makeBone(neckBase, 0.16, 0.26, 0);
  addPart(neckUpper, new THREE.BoxGeometry(0.30, 0.30, 0.34), jadeScale, 0.08, 0.10, 0, 0, 0, 0.24);
  addPart(neckUpper, new THREE.BoxGeometry(0.22, 0.30, 0.20), flameMane, -0.08, 0.16, 0, 0, 0, 0.40);

  const head = makeBone(neckUpper, 0.14, 0.18, 0);
  addPart(head, new THREE.BoxGeometry(0.42, 0.34, 0.38), jadeScale, 0.08, 0.04, 0);
  addPart(head, new THREE.BoxGeometry(0.36, 0.20, 0.30), jadeScale, 0.36, 0.02, 0);
  addPart(head, new THREE.BoxGeometry(0.16, 0.11, 0.26), chestArmor, 0.50, 0.06, 0);
  addPart(head, new THREE.BoxGeometry(0.28, 0.20, 0.46), flameMane, -0.10, -0.02, 0);

  const jaw = makeBone(head, 0.16, -0.10, 0);
  addPart(jaw, new THREE.BoxGeometry(0.34, 0.10, 0.24), chestArmor, 0.15, -0.01, 0);
  addPart(jaw, new THREE.BoxGeometry(0.16, 0.16, 0.14), flameMane, 0.20, -0.11, 0);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.06), eyeMat);
    eye.position.set(0.20, 0.09, side * 0.195);
    head.add(eye);
    // Crisp white canine fangs
    const fang = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.05), fangMat);
    fang.position.set(0.42, -0.09, side * 0.11);
    head.add(fang);

    addPart(head, new THREE.BoxGeometry(0.20, 0.07, 0.09), flameMane, 0.18, 0.16, side * 0.20, 0, -side * 0.2, 0.18);
    addPart(head, new THREE.BoxGeometry(0.18, 0.10, 0.08), jadeScale, -0.06, 0.16, side * 0.22, 0, -side * 0.45, 0.35);
    addPart(head, new THREE.BoxGeometry(0.32, 0.05, 0.05), antlerMat, 0.38, -0.02, side * 0.22, 0, side * 0.42, -0.18);

    const antler = makeBone(head, -0.02, 0.20, side * 0.13);
    antler.rotation.set(side * 0.18, -side * 0.16, 0.42);
    addPart(antler, new THREE.BoxGeometry(0.085, 0.46, 0.085), antlerMat, 0, 0.21, 0);
    addPart(antler, new THREE.BoxGeometry(0.07, 0.25, 0.07), antlerMat, 0.10, 0.24, 0, 0, 0, -0.68);
    addPart(antler, new THREE.BoxGeometry(0.065, 0.23, 0.065), antlerMat, -0.09, 0.35, 0, 0, 0, 0.58);
  }

  // 4 Three-Segment Digitigrade Legs + Swirling Cloud-Scroll Pads
  const buildLeg = (parentBone, ox, oy, oz) => {
    const hip = makeBone(parentBone, ox, oy, oz);
    addPart(hip, new THREE.BoxGeometry(0.23, 0.38, 0.21), jadeScale, 0, -0.16, 0);
    const knee = makeBone(hip, 0, -0.34, 0);
    addPart(knee, new THREE.BoxGeometry(0.17, 0.36, 0.16), jadeScale, 0, -0.17, 0);
    addPart(knee, new THREE.BoxGeometry(0.20, 0.14, 0.12), flameMane, -0.09, -0.26, 0, 0, 0, -0.38);
    const hoof = makeBone(knee, 0.02, -0.35, 0);
    addPart(hoof, new THREE.BoxGeometry(0.21, 0.11, 0.19), antlerMat, 0.02, -0.04, 0);
    const cloud = addPart(hoof, new THREE.BoxGeometry(0.38, 0.09, 0.34), cloudMat, -0.01, -0.09, 0);
    addPart(hoof, new THREE.BoxGeometry(0.16, 0.12, 0.26), cloudMat, -0.16, -0.05, 0, 0, 0, 0.25);
    return { hip, knee, hoof, cloud };
  };

  const legBL = buildLeg(pelvis, -0.08, 0.0, -0.21);
  const legBR = buildLeg(pelvis, -0.08, 0.0, 0.21);
  const legFL = buildLeg(chest, 0.16, -0.04, -0.22);
  const legFR = buildLeg(chest, 0.16, -0.04, 0.22);

  const tailBase = makeBone(pelvis, -0.24, 0.14, 0);
  addPart(tailBase, new THREE.BoxGeometry(0.42, 0.16, 0.16), jadeScale, -0.18, 0.08, 0, 0, 0, -0.42);
  const tailTip = makeBone(tailBase, -0.36, 0.16, 0);
  addPart(tailTip, new THREE.BoxGeometry(0.46, 0.30, 0.24), flameMane, -0.20, 0.14, 0, 0, 0, -0.48);
  addPart(tailTip, new THREE.BoxGeometry(0.26, 0.18, 0.14), antlerMat, -0.44, 0.28, 0, 0, 0, -0.55);

  root.userData.rig = {
    pelvis, chest, neckBase, neckUpper, head, jaw,
    legFL, legFR, legBL, legBR, tailBase, tailTip, aura,
  };
  return root;
}

// ==================== 2. 九霄丹顶仙鹤 (21-Bone Red-Crowned Spirit Crane) ====================

export function buildSkeletalCrane3D({ isMount = false } = {}) {
  const root = new THREE.Group();
  root.userData.beastKind = 'spirit_crane';
  root.userData.isMount = isMount;

  const whitePlume = pixelMat({ map: createBeastScaleTexture('#F8FAFC', '#FFFFFF', '#CBD5E1') });
  const inkPlume = pixelMat({ map: createBeastScaleTexture('#0F172A', '#334155', '#020617') });
  const legMat = pixelMat({ map: createMetalPixelTexture('#334155', '#94A3B8', '#0F172A', false) });
  const beakMat = pixelMat({ map: createMetalPixelTexture('#D97706', '#FEF08A', '#78350F', false) });
  const crownMat = pixelMat({
    color: '#EF4444',
    emissive: new THREE.Color('#DC2626'),
    emissiveIntensity: 0.48,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#FACC15' });

  const aura = addGroundAura(root, '#BAE6FD', 2.1, 0.28);

  const body = makeBone(root, 0, 0.86, 0);
  addPart(body, new THREE.BoxGeometry(0.78, 0.40, 0.42), whitePlume, 0.04, 0.04, 0, 0, 0, 0.08);
  addPart(body, new THREE.BoxGeometry(0.54, 0.28, 0.34), whitePlume, 0.22, 0.11, 0, 0, 0, 0.18);

  const tailFan = makeBone(body, -0.34, 0.02, 0);
  addPart(tailFan, new THREE.BoxGeometry(0.38, 0.24, 0.38), inkPlume, -0.12, -0.04, 0, 0, 0, 0.28);
  addPart(tailFan, new THREE.BoxGeometry(0.26, 0.18, 0.32), inkPlume, -0.28, -0.12, 0, 0, 0, 0.42);

  // 3-Segment S-Curve Neck (white lower base -> black mid-upper throat per Sheet 1 [02]!)
  const neck1 = makeBone(body, 0.34, 0.16, 0);
  addPart(neck1, new THREE.BoxGeometry(0.15, 0.34, 0.15), whitePlume, 0.04, 0.15, 0, 0, 0, -0.24);
  const neck2 = makeBone(neck1, 0.07, 0.30, 0);
  addPart(neck2, new THREE.BoxGeometry(0.13, 0.32, 0.13), inkPlume, -0.02, 0.15, 0, 0, 0, 0.22);
  const neck3 = makeBone(neck2, -0.03, 0.28, 0);
  addPart(neck3, new THREE.BoxGeometry(0.12, 0.24, 0.12), inkPlume, 0.02, 0.11, 0, 0, 0, -0.18);

  const head = makeBone(neck3, 0.04, 0.22, 0);
  addPart(head, new THREE.BoxGeometry(0.23, 0.18, 0.18), whitePlume, 0.04, 0.03, 0);
  addPart(head, new THREE.BoxGeometry(0.16, 0.09, 0.185), inkPlume, 0.02, -0.03, 0); // black cheek band
  addPart(head, new THREE.BoxGeometry(0.15, 0.075, 0.135), crownMat, 0.04, 0.125, 0);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.04), eyeMat);
    eye.position.set(0.09, 0.04, side * 0.096);
    head.add(eye);
  }
  addPart(head, new THREE.BoxGeometry(0.34, 0.055, 0.06), beakMat, 0.29, 0.02, 0, 0, 0, -0.04);
  const lowerBeak = makeBone(head, 0.13, -0.01, 0);
  addPart(lowerBeak, new THREE.BoxGeometry(0.30, 0.045, 0.05), beakMat, 0.15, -0.01, 0);

  const buildCraneLeg = (side) => {
    const hip = makeBone(body, -0.02, -0.12, side * 0.13);
    addPart(hip, new THREE.BoxGeometry(0.09, 0.34, 0.09), legMat, 0, -0.16, 0, 0, 0, -0.08);
    const ankle = makeBone(hip, -0.02, -0.33, 0);
    addPart(ankle, new THREE.BoxGeometry(0.065, 0.40, 0.065), legMat, 0.02, -0.19, 0, 0, 0, 0.06);
    const foot = makeBone(ankle, 0.03, -0.39, 0);
    addPart(foot, new THREE.BoxGeometry(0.19, 0.04, 0.04), legMat, 0.06, -0.01, 0);
    addPart(foot, new THREE.BoxGeometry(0.16, 0.04, 0.04), legMat, 0.04, -0.01, -0.055, 0, 0.44, 0);
    addPart(foot, new THREE.BoxGeometry(0.16, 0.04, 0.04), legMat, 0.04, -0.01, 0.055, 0, -0.44, 0);
    return { hip, ankle, foot };
  };
  const legL = buildCraneLeg(-1);
  const legR = buildCraneLeg(1);

  const buildCraneWing = (side) => {
    const shoulder = makeBone(body, 0.10, 0.14, side * 0.19);
    addPart(shoulder, new THREE.BoxGeometry(0.58, 0.075, 0.56), whitePlume, -0.04, 0, side * 0.28);
    addPart(shoulder, new THREE.BoxGeometry(0.24, 0.065, 0.54), inkPlume, -0.28, -0.01, side * 0.28);
    const wrist = makeBone(shoulder, -0.04, 0, side * 0.56);
    addPart(wrist, new THREE.BoxGeometry(0.46, 0.065, 0.52), whitePlume, -0.02, 0, side * 0.25);
    for (let f = 0; f < 5; f++) {
      addPart(
        wrist,
        new THREE.BoxGeometry(0.40 - f * 0.04, 0.045, 0.125),
        inkPlume,
        -0.16 - f * 0.045,
        -0.006,
        side * (0.44 + f * 0.105),
        0,
        side * (-0.10 - f * 0.08),
        0
      );
    }
    return { shoulder, wrist, side };
  };
  const wingL = buildCraneWing(-1);
  const wingR = buildCraneWing(1);

  root.userData.rig = {
    body, tailFan, neck1, neck2, neck3, head, lowerBeak,
    legL, legR, wingL, wingR, aura,
  };
  return root;
}

// ==================== 3. 瑶池九尾天狐 (26-Bone Nine-Tailed Spirit Fox — Free-Walking, No Pedestal!) ====================

export function buildSkeletalFox3D() {
  const root = new THREE.Group();
  root.userData.beastKind = 'spirit_fox';

  const furMat = pixelMat({ map: createBeastScaleTexture('#F8FAFC', '#FFFFFF', '#CBD5E1') });
  const shadeFurMat = pixelMat({ map: createBeastScaleTexture('#E0F2FE', '#F8FAFC', '#94A3B8') });
  const tipMat = pixelMat({
    map: createBeastScaleTexture('#38BDF8', '#CCFBF1', '#0284C7'),
    emissive: new THREE.Color('#06B6D4'),
    emissiveIntensity: 0.55,
  });
  const noseMat = new THREE.MeshBasicMaterial({ color: '#0F172A' });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#38BDF8' });

  const aura = addGroundAura(root, '#38BDF8', 2.4, 0.30);

  // Pelvis at hip height y = 0.54m (zero stone pedestal so fox roams & trots naturally!)
  const pelvis = makeBone(root, -0.22, 0.54, 0);
  addPart(pelvis, new THREE.BoxGeometry(0.50, 0.36, 0.38), furMat, 0.04, 0.04, 0);
  const chest = makeBone(pelvis, 0.44, 0.03, 0);
  addPart(chest, new THREE.BoxGeometry(0.52, 0.40, 0.42), furMat, 0.04, 0.04, 0);
  // Fluffy white chest ruff
  addPart(chest, new THREE.BoxGeometry(0.28, 0.32, 0.36), shadeFurMat, 0.22, -0.04, 0, 0, 0, 0.22);

  const neck = makeBone(chest, 0.24, 0.18, 0);
  addPart(neck, new THREE.BoxGeometry(0.24, 0.24, 0.26), furMat, 0.04, 0.06, 0, 0, 0, 0.28);
  const head = makeBone(neck, 0.08, 0.14, 0);
  // Sculpted fox cranium + cheek tufts + tapered vulpine muzzle + black nose tip (per Sheet 1 [03]!)
  addPart(head, new THREE.BoxGeometry(0.36, 0.30, 0.38), furMat, 0.06, 0.04, 0);
  addPart(head, new THREE.BoxGeometry(0.18, 0.16, 0.46), shadeFurMat, 0.02, -0.03, 0); // cheek ruffs
  addPart(head, new THREE.BoxGeometry(0.26, 0.15, 0.22), furMat, 0.29, -0.02, 0);
  addPart(head, new THREE.BoxGeometry(0.16, 0.10, 0.14), furMat, 0.44, -0.03, 0);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.08), noseMat);
  nose.position.set(0.53, -0.01, 0);
  head.add(nose);

  const ears = [];
  for (const side of [-1, 1]) {
    const ear = makeBone(head, -0.02, 0.18, side * 0.14);
    addPart(ear, new THREE.BoxGeometry(0.12, 0.28, 0.10), furMat, 0, 0.13, 0, side * 0.10, 0, -0.08);
    addPart(ear, new THREE.BoxGeometry(0.07, 0.20, 0.05), tipMat, 0.03, 0.13, 0, side * 0.10, 0, -0.08);
    ears.push({ bone: ear, side });
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.05), eyeMat);
    eye.position.set(0.20, 0.05, side * 0.18);
    head.add(eye);
  }

  // 4 Two-Joint Digitigrade Vulpine Legs with Cyan-Tinted Spirit Paws!
  const buildFoxLeg = (parentB, lx, oy, lz) => {
    const hip = makeBone(parentB, lx, oy, lz);
    addPart(hip, new THREE.BoxGeometry(0.15, 0.28, 0.14), furMat, 0, -0.12, 0);
    const knee = makeBone(hip, 0, -0.25, 0);
    addPart(knee, new THREE.BoxGeometry(0.12, 0.26, 0.12), shadeFurMat, 0.01, -0.12, 0);
    addPart(knee, new THREE.BoxGeometry(0.15, 0.08, 0.14), tipMat, 0.03, -0.25, 0);
    return { hip, knee };
  };
  const legBL = buildFoxLeg(pelvis, -0.06, -0.01, -0.15);
  const legBR = buildFoxLeg(pelvis, -0.06, -0.01, 0.15);
  const legFL = buildFoxLeg(chest, 0.15, -0.04, -0.16);
  const legFR = buildFoxLeg(chest, 0.15, -0.04, 0.16);

  // 9 Layered Two-Tier Diamond-Faceted Spirit Tails (5 upper arc + 4 lower arc per Sheet 1 [03]!)
  const tails = [];
  for (let t = 0; t < 9; t++) {
    const isUpper = t < 5;
    const tierNorm = isUpper ? ((t - 2) / 2) : ((t - 6.5) / 1.5);
    const spread = tierNorm * (isUpper ? 0.92 : 0.68);
    const pitchLift = isUpper ? -0.58 : -0.30;
    const tBase = makeBone(pelvis, -0.20, isUpper ? 0.16 : 0.08, 0);
    tBase.rotation.y = spread;
    addPart(tBase, new THREE.BoxGeometry(0.54, 0.19, 0.19), furMat, -0.25, 0.12, 0, 0.35, 0, pitchLift);
    const tTip = makeBone(tBase, -0.46, 0.24, 0);
    addPart(tTip, new THREE.BoxGeometry(0.46, 0.22, 0.22), tipMat, -0.20, 0.14, 0, 0.35, 0, pitchLift - 0.14);
    addPart(tTip, new THREE.ConeGeometry(0.13, 0.28, 4), tipMat, -0.44, 0.28, 0, 0, 0, 0.88);
    tails.push({ tBase, tTip, spread, isUpper, idx: t });
  }

  root.userData.rig = {
    pelvis, chest, neck, head, ears,
    legFL, legFR, legBL, legBR, tails, aura,
  };
  return root;
}

// ==================== 4. 九幽赤炎魔蛟 (28-Bone Connected Serpentine Flood-Dragon / Jiaolong!) ====================

export function buildSkeletalDragon3D({ variant = 'crimson' } = {}) {
  const root = new THREE.Group();
  root.userData.beastKind = 'spirit_dragon';

  const isAzure = variant === 'azure';
  const scaleMat = pixelMat({
    map: createBeastScaleTexture(
      isAzure ? '#0284C7' : '#B91C1C',
      '#FACC15',
      isAzure ? '#082F49' : '#450A0A'
    ),
  });
  const bellyMat = pixelMat({
    map: createBeastScaleTexture('#F59E0B', '#FEF08A', '#92400E'),
  });
  const finMat = pixelMat({
    map: createMetalPixelTexture('#FACC15', '#FFFBEB', '#9A3412', false),
    emissive: new THREE.Color('#D97706'),
    emissiveIntensity: 0.42,
  });
  const flameMat = pixelMat({
    map: createBeastScaleTexture('#F97316', '#FEF08A', '#9A3412'),
    emissive: new THREE.Color('#EA580C'),
    emissiveIntensity: 0.55,
  });
  const fangMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#FEF08A' });

  const aura = addGroundAura(root, isAzure ? '#38BDF8' : '#FB923C', 3.4, 0.36);

  // Connected 9-Bone Serpentine S-Arch Spine (Sheet 1 [04]: Chest Dip -> High Mid Arch -> Hip Dip -> Sweeping Flame Tail!)
  // Base profile coordinates (x, y) in local meters so segments overlap seamlessly with zero gaps!
  const spineLayout = [
    { x: 1.08, y: 1.16, r: 0.34, pitch: 0.58 },  // 0: upper neck
    { x: 0.72, y: 0.76, r: 0.38, pitch: 0.12 },  // 1: chest / forelimbs
    { x: 0.28, y: 0.72, r: 0.39, pitch: -0.36 }, // 2: lower thoracic
    { x: -0.16, y: 1.02, r: 0.37, pitch: -0.42 },// 3: rising arch
    { x: -0.62, y: 1.18, r: 0.35, pitch: 0.10 }, // 4: high dorsal arch crest
    { x: -1.06, y: 0.84, r: 0.33, pitch: 0.44 }, // 5: pelvis / hindlimbs
    { x: -1.48, y: 0.68, r: 0.27, pitch: -0.15 },// 6: tail base
    { x: -1.88, y: 0.88, r: 0.22, pitch: -0.55 },// 7: sweeping tail mid
    { x: -2.20, y: 1.28, r: 0.17, pitch: -0.92 },// 8: raised flame tail tip
  ];

  const spineBones = [];
  spineLayout.forEach((sp, i) => {
    const bone = makeBone(root, sp.x, sp.y, 0);
    bone.userData.baseX = sp.x;
    bone.userData.baseY = sp.y;
    bone.userData.basePitch = sp.pitch;
    const len = i < 8 ? 0.62 : 0.48;
    // Overlapping crimson scale body cylinder/box + golden ribbed belly plate + dorsal golden flame-fin!
    addPart(bone, new THREE.BoxGeometry(len, sp.r * 1.28, sp.r * 1.24), scaleMat, 0, 0, 0, 0, 0, sp.pitch);
    addPart(bone, new THREE.BoxGeometry(len * 0.96, sp.r * 0.42, sp.r * 0.98), bellyMat, 0, -sp.r * 0.56, 0, 0, 0, sp.pitch);
    addPart(bone, new THREE.ConeGeometry(sp.r * 0.28, sp.r * 0.72, 4), finMat, 0, sp.r * 0.84, 0, 0, 0, sp.pitch - 0.22);

    if (i === 8) {
      // Blazing multi-tongue flame tail plume!
      addPart(bone, new THREE.ConeGeometry(0.24, 0.68, 5), flameMat, -0.22, 0.34, 0, 0, 0, 0.65);
      addPart(bone, new THREE.ConeGeometry(0.16, 0.48, 4), finMat, -0.32, 0.52, 0, 0, 0, 0.55);
    }
    spineBones.push(bone);
  });

  // 4 Articulated 2-Joint Dragon Limbs with 3-Clawed Golden Talons (attached to Spine[1] Chest & Spine[5] Pelvis!)
  const buildDragonLimb = (parentBone, oy, side) => {
    const shoulder = makeBone(parentBone, 0.04, oy, side * 0.26);
    addPart(shoulder, new THREE.BoxGeometry(0.20, 0.38, 0.18), scaleMat, 0.04, -0.16, side * 0.04, side * 0.18, 0, 0.28);
    addPart(shoulder, new THREE.BoxGeometry(0.16, 0.14, 0.10), flameMat, -0.10, -0.14, side * 0.08);
    const forearm = makeBone(shoulder, 0.10, -0.32, side * 0.06);
    addPart(forearm, new THREE.BoxGeometry(0.16, 0.34, 0.15), scaleMat, 0.06, -0.14, 0, 0, 0, -0.22);
    // 3 splayed golden dragon claws planting firmly near y=0!
    for (const cAng of [-0.38, 0, 0.38]) {
      addPart(forearm, new THREE.BoxGeometry(0.22, 0.07, 0.06), finMat, 0.18, -0.30, cAng * 0.18, 0, -cAng, -0.12);
    }
    return { shoulder, forearm, side };
  };
  const limbFL = buildDragonLimb(spineBones[1], -0.10, -1);
  const limbFR = buildDragonLimb(spineBones[1], -0.10, 1);
  const limbBL = buildDragonLimb(spineBones[5], -0.14, -1);
  const limbBR = buildDragonLimb(spineBones[5], -0.14, 1);

  // Sculpted Horned Flood-Dragon Head parented above Spine[0]!
  const head = makeBone(root, 1.36, 1.48, 0);
  addPart(head, new THREE.BoxGeometry(0.54, 0.40, 0.46), scaleMat, 0.04, 0.06, 0);
  addPart(head, new THREE.BoxGeometry(0.46, 0.20, 0.36), scaleMat, 0.44, 0.04, 0);
  addPart(head, new THREE.BoxGeometry(0.16, 0.12, 0.28), finMat, 0.62, 0.09, 0); // upturned dragon snout ridge
  addPart(head, new THREE.BoxGeometry(0.32, 0.32, 0.54), flameMat, -0.20, 0.04, 0); // blazing dragon mane ruff

  const jaw = makeBone(head, 0.18, -0.10, 0);
  addPart(jaw, new THREE.BoxGeometry(0.44, 0.11, 0.30), bellyMat, 0.20, -0.02, 0);
  addPart(jaw, new THREE.BoxGeometry(0.16, 0.16, 0.14), flameMat, 0.28, -0.12, 0);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.08, 0.06), eyeMat);
    eye.position.set(0.22, 0.12, side * 0.23);
    head.add(eye);
    addPart(head, new THREE.BoxGeometry(0.24, 0.07, 0.09), finMat, 0.18, 0.20, side * 0.23, 0, -side * 0.22, 0.22);
    // Upper & lower dragon fangs
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.10, 0.05), fangMat);
    f1.position.set(0.54, -0.08, side * 0.13);
    head.add(f1);
    // Swept-back branched golden dragon horns + long flowing whiskers!
    addPart(head, new THREE.BoxGeometry(0.10, 0.56, 0.10), finMat, -0.12, 0.38, side * 0.16, side * 0.16, 0, 0.58);
    addPart(head, new THREE.BoxGeometry(0.07, 0.24, 0.07), finMat, -0.22, 0.48, side * 0.19, 0, 0, 0.12);
    addPart(head, new THREE.BoxGeometry(0.46, 0.05, 0.05), finMat, 0.52, -0.01, side * 0.26, 0, side * 0.48, -0.22);
  }

  const pearl = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.19, 1),
    new THREE.MeshBasicMaterial({ color: isAzure ? '#BAE6FD' : '#38BDF8' })
  );
  pearl.position.set(0.92, -0.04, 0);
  head.add(pearl);

  root.userData.rig = {
    spineBones, head, jaw, pearl,
    limbFL, limbFR, limbBL, limbBR, aura,
  };
  return root;
}

// ==================== 5. 玄武镇渊古灵龟 (20-Bone Xuanwu Mystic Tortoise & Coiling Spirit Serpent!) ====================

export function buildSkeletalTortoise3D() {
  const root = new THREE.Group();
  root.userData.beastKind = 'spirit_turtle';

  const { map: shellMap, emissiveMap: shellEm } = createHexTortoiseShellTexture('#1E3F3F', '#5EEAD4', '#0B1D20');
  const shellMat = pixelMat({
    map: shellMap,
    emissive: new THREE.Color('#FFFFFF'),
    emissiveMap: shellEm,
    emissiveIntensity: 0.72,
  });
  const rimMat = pixelMat({ map: createBeastScaleTexture('#B45309', '#FDE68A', '#78350F') });
  const skinMat = pixelMat({ map: createBeastScaleTexture('#2D5A52', '#5EEAD4', '#132E2B') });
  const snakeMat = pixelMat({ map: createBeastScaleTexture('#1F5F5B', '#99F6E4', '#0F2E2E') });
  const snakeBelly = pixelMat({ map: createBeastScaleTexture('#D97706', '#FEF3C7', '#78350F') });
  const clawMat = pixelMat({ map: createMetalPixelTexture('#CBD5E1', '#FFFFFF', '#475569', false) });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#FEF08A' });
  const tongueMat = new THREE.MeshBasicMaterial({ color: '#F43F5E' });

  const aura = addGroundAura(root, '#2DD4BF', 3.0, 0.34);

  // Body Root Pivot at y = 0.44m
  const body = makeBone(root, 0, 0.44, 0);

  // Multi-tiered Faceted Octagonal/Hexagonal Domed Carapace + Golden Plastron Rim (per Sheet 1 [05]!)
  const plastron = addPart(body, new THREE.CylinderGeometry(1.12, 1.04, 0.18, 8), rimMat, 0, -0.04, 0);
  plastron.scale.set(1.14, 1, 0.92);
  const domeLow = addPart(body, new THREE.CylinderGeometry(0.92, 1.10, 0.36, 8), shellMat, 0, 0.22, 0);
  domeLow.scale.set(1.14, 1, 0.92);
  const domeMid = addPart(body, new THREE.CylinderGeometry(0.62, 0.92, 0.30, 8), shellMat, 0, 0.54, 0);
  domeMid.scale.set(1.12, 1, 0.90);
  const domeCap = addPart(body, new THREE.CylinderGeometry(0.24, 0.62, 0.18, 8), shellMat, 0, 0.76, 0);
  domeCap.scale.set(1.10, 1, 0.88);

  // Articulated Ancient Tortoise Neck + Beaked Head!
  const neck = makeBone(body, 1.08, 0.02, 0);
  addPart(neck, new THREE.BoxGeometry(0.36, 0.24, 0.26), skinMat, 0.12, 0.02, 0, 0, 0, 0.12);
  const head = makeBone(neck, 0.28, 0.05, 0);
  addPart(head, new THREE.BoxGeometry(0.42, 0.30, 0.34), skinMat, 0.14, 0.04, 0);
  addPart(head, new THREE.BoxGeometry(0.18, 0.16, 0.26), rimMat, 0.36, -0.02, 0); // hooked tortoise beak
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.05), eyeMat);
    eye.position.set(0.24, 0.09, side * 0.175);
    head.add(eye);
  }

  // 4 Articulated 2-Joint Heavy Armored Tortoise Limbs with 3 Claws!
  const buildTurtleLeg = (lx, lz, side) => {
    const hip = makeBone(body, lx, -0.06, lz);
    addPart(hip, new THREE.BoxGeometry(0.30, 0.24, 0.28), skinMat, 0.04, -0.08, side * 0.08, side * 0.15, 0, 0);
    const foot = makeBone(hip, 0.06, -0.20, side * 0.10);
    addPart(foot, new THREE.BoxGeometry(0.28, 0.20, 0.26), skinMat, 0.02, -0.08, 0);
    for (const cz of [-0.08, 0, 0.08]) {
      addPart(foot, new THREE.BoxGeometry(0.14, 0.07, 0.06), clawMat, 0.18, -0.15, cz);
    }
    return { hip, foot, side };
  };
  const legFL = buildTurtleLeg(0.68, -0.76, -1);
  const legFR = buildTurtleLeg(0.68, 0.76, 1);
  const legBL = buildTurtleLeg(-0.68, -0.74, -1);
  const legBR = buildTurtleLeg(-0.68, 0.74, 1);

  // Iconic Coiling 5-Bone Xuanwu Spirit Serpent rising from rear carapace & arching overhead (Sheet 1 [05]!)
  const s1 = makeBone(body, -1.06, 0.06, 0);
  addPart(s1, new THREE.BoxGeometry(0.24, 0.56, 0.24), snakeMat, -0.14, 0.24, 0, 0, 0, 0.35);
  const s2 = makeBone(s1, -0.24, 0.48, 0);
  addPart(s2, new THREE.BoxGeometry(0.22, 0.58, 0.22), snakeMat, -0.04, 0.26, 0, 0, 0, 0.08);
  addPart(s2, new THREE.BoxGeometry(0.08, 0.54, 0.16), snakeBelly, 0.08, 0.26, 0, 0, 0, 0.08);
  const s3 = makeBone(s2, -0.04, 0.52, 0);
  addPart(s3, new THREE.BoxGeometry(0.56, 0.20, 0.20), snakeMat, 0.24, 0.16, 0, 0, 0, -0.45);
  const s4 = makeBone(s3, 0.48, 0.26, 0);
  addPart(s4, new THREE.BoxGeometry(0.52, 0.18, 0.18), snakeMat, 0.24, 0.02, 0, 0, 0, 0.08);
  const snakeHead = makeBone(s4, 0.48, 0.0, 0);
  addPart(snakeHead, new THREE.BoxGeometry(0.38, 0.22, 0.30), snakeMat, 0.14, -0.02, 0, 0, 0, -0.12);
  addPart(snakeHead, new THREE.BoxGeometry(0.22, 0.12, 0.22), snakeMat, 0.36, -0.05, 0);
  for (const side of [-1, 1]) {
    const se = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.05), eyeMat);
    se.position.set(0.24, 0.04, side * 0.155);
    snakeHead.add(se);
  }
  const tongue = makeBone(snakeHead, 0.46, -0.06, 0);
  addPart(tongue, new THREE.BoxGeometry(0.18, 0.03, 0.03), tongueMat, 0.08, 0, 0);
  addPart(tongue, new THREE.BoxGeometry(0.09, 0.03, 0.03), tongueMat, 0.18, -0.02, 0.04, 0, 0.45, 0);
  addPart(tongue, new THREE.BoxGeometry(0.09, 0.03, 0.03), tongueMat, 0.18, -0.02, -0.04, 0, -0.45, 0);

  root.userData.rig = {
    body, neck, head,
    legFL, legFR, legBL, legBR,
    serpent: { s1, s2, s3, s4, snakeHead, tongue },
    aura,
  };
  return root;
}

// ==================== 6. 破笼银鬃白狮 (24-Bone Silver-Maned Ghost White Lion — Sheet 3 [01]!) ====================

export function buildSkeletalWhiteLion3D({ isMount = true } = {}) {
  const root = new THREE.Group();
  root.userData.beastKind = 'ghost_white_lion';
  root.userData.isMount = isMount;

  const furMat = pixelMat({ map: createCarvedStoneTexture('#F1F5F9', '#94A3B8', '#FFFFFF', 1, 1) });
  const maneMat = pixelMat({ map: createBeastScaleTexture('#CBD5E1', '#BAE6FD', '#475569') });
  const leatherMat = pixelMat({ map: createWoodPlankTexture('#6B3E26', '#3B1F10', '#925836') });
  const ironMat = pixelMat({ map: createMetalPixelTexture('#64748B', '#E2E8F0', '#1E293B') });
  const noseMat = new THREE.MeshBasicMaterial({ color: '#1E293B' });
  const fangMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#F43F5E' });

  const pelvis = makeBone(root, -0.34, 0.66, 0);
  addPart(pelvis, new THREE.BoxGeometry(0.62, 0.46, 0.48), furMat, 0.06, 0.04, 0);

  const chest = makeBone(pelvis, 0.56, 0.04, 0);
  addPart(chest, new THREE.BoxGeometry(0.64, 0.54, 0.54), furMat, 0.04, 0.04, 0);

  // Leather Rider Saddle + Rolled Bedroll + Stirrup Straps (matching Sheet 3 [01]!)
  if (isMount) {
    addPart(chest, new THREE.BoxGeometry(0.52, 0.10, 0.58), leatherMat, -0.22, 0.28, 0);
    addPart(chest, new THREE.CylinderGeometry(0.11, 0.11, 0.48, 8), leatherMat, -0.46, 0.36, 0, Math.PI * 0.5, 0, 0);
    for (const sz of [-0.29, 0.29]) {
      addPart(chest, new THREE.BoxGeometry(0.08, 0.30, 0.04), leatherMat, -0.20, 0.10, sz);
      addPart(chest, new THREE.BoxGeometry(0.12, 0.08, 0.06), ironMat, -0.20, -0.06, sz);
    }
  }

  // Multi-Tier Sculpted Silver-Ice Lion Mane Ruff (Crown + Layered Side Cheek Ruffs + Chest Apron!)
  addPart(chest, new THREE.BoxGeometry(0.46, 0.58, 0.68), maneMat, 0.26, 0.12, 0);
  addPart(chest, new THREE.BoxGeometry(0.36, 0.36, 0.50), maneMat, 0.36, -0.14, 0, 0, 0, 0.28); // chest mane apron
  addPart(chest, new THREE.BoxGeometry(0.44, 0.22, 0.54), maneMat, 0.18, 0.38, 0, 0, 0, -0.22); // dorsal mane crest
  for (const sz of [-0.36, 0.36]) {
    addPart(chest, new THREE.BoxGeometry(0.36, 0.44, 0.14), maneMat, 0.26, 0.12, sz, 0, sz > 0 ? -0.22 : 0.22, 0);
  }

  const head = makeBone(chest, 0.48, 0.20, 0);
  addPart(head, new THREE.BoxGeometry(0.38, 0.34, 0.40), furMat, 0.08, 0.04, 0);
  addPart(head, new THREE.BoxGeometry(0.34, 0.24, 0.52), maneMat, -0.06, 0.06, 0); // head framing ruff
  // Expressive Feline Muzzle + Dark Nose + Fangs + Rounded Lion Ears!
  addPart(head, new THREE.BoxGeometry(0.24, 0.16, 0.26), furMat, 0.32, -0.01, 0);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.10), noseMat);
  nose.position.set(0.44, 0.04, 0);
  head.add(nose);

  const jaw = makeBone(head, 0.16, -0.11, 0);
  addPart(jaw, new THREE.BoxGeometry(0.26, 0.09, 0.22), furMat, 0.12, -0.01, 0);
  addPart(jaw, new THREE.BoxGeometry(0.14, 0.10, 0.16), maneMat, 0.10, -0.07, 0);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.06), eyeMat);
    eye.position.set(0.25, 0.08, side * 0.155);
    head.add(eye);
    // Fierce feline brow + rounded ears + white canine fangs
    addPart(head, new THREE.BoxGeometry(0.14, 0.05, 0.08), maneMat, 0.24, 0.13, side * 0.16, 0, 0, -0.16);
    addPart(head, new THREE.BoxGeometry(0.10, 0.12, 0.12), furMat, 0.02, 0.23, side * 0.18);
    const fang = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.085, 0.045), fangMat);
    fang.position.set(0.38, -0.10, side * 0.09);
    head.add(fang);
  }

  // 4 Muscular 3-Joint Feline Legs with Broad Clawed White Paws!
  const buildLionLeg = (parentB, lx, oy, lz) => {
    const hip = makeBone(parentB, lx, oy, lz);
    addPart(hip, new THREE.BoxGeometry(0.22, 0.34, 0.21), furMat, 0, -0.15, 0);
    const knee = makeBone(hip, 0, -0.31, 0);
    addPart(knee, new THREE.BoxGeometry(0.18, 0.28, 0.18), furMat, 0.01, -0.13, 0);
    addPart(knee, new THREE.BoxGeometry(0.24, 0.10, 0.22), furMat, 0.05, -0.28, 0); // broad feline paw
    for (const cz of [-0.06, 0, 0.06]) {
      addPart(knee, new THREE.BoxGeometry(0.06, 0.05, 0.035), ironMat, 0.18, -0.30, cz);
    }
    return { hip, knee };
  };
  const legBL = buildLionLeg(pelvis, -0.06, -0.01, -0.19);
  const legBR = buildLionLeg(pelvis, -0.06, -0.01, 0.19);
  const legFL = buildLionLeg(chest, 0.16, -0.05, -0.20);
  const legFR = buildLionLeg(chest, 0.16, -0.05, 0.20);

  // 2-Joint Feline Tail with Silver-Blue Tuft!
  const tail = makeBone(pelvis, -0.24, 0.12, 0);
  addPart(tail, new THREE.BoxGeometry(0.44, 0.09, 0.09), furMat, -0.20, -0.06, 0, 0, 0, 0.32);
  const tailTip = makeBone(tail, -0.40, -0.12, 0);
  addPart(tailTip, new THREE.BoxGeometry(0.32, 0.08, 0.08), furMat, -0.14, 0.04, 0, 0, 0, -0.28);
  addPart(tailTip, new THREE.BoxGeometry(0.22, 0.15, 0.15), maneMat, -0.30, 0.10, 0, 0, 0, -0.35);

  root.userData.rig = {
    pelvis, chest, head, jaw,
    legFL, legFR, legBL, legBR, tail, tailTip,
  };
  return root;
}

// ==================== 7. HIERARCHICAL SKELETAL ANIMATION DRIVER ====================

export function animateSkeletalBeast3D(group, state = {}, steppedT = 0) {
  const kind = group?.userData?.beastKind;
  const rig = group?.userData?.rig;
  if (!rig) return false;

  const phase = state.phase || 0;
  const t = steppedT + phase;
  const speed = Math.hypot(state.vx || 0, state.vy || 0);
  const excited = (state.excitedTimer || 0) > 0;

  if (kind === 'spirit_qilin') {
    const isGalloping = speed > 140;
    const isWalking = !isGalloping && speed > 10;

    rig.pelvis.position.y = 0.78;
    rig.pelvis.rotation.set(0, 0, 0);
    rig.chest.rotation.set(0, 0, 0);
    rig.neckBase.rotation.set(0, 0, 0);
    rig.neckUpper.rotation.set(0, 0, 0);
    rig.head.rotation.set(0, 0, 0);
    rig.jaw.rotation.set(0, 0, 0);

    if (isGalloping) {
      const cyc = t * 11.5;
      const bound = Math.sin(cyc);
      rig.pelvis.position.y = 0.80 + Math.abs(bound) * 0.12;
      rig.pelvis.rotation.z = bound * 0.14;
      rig.chest.rotation.z = -bound * 0.11;
      rig.neckBase.rotation.z = -0.14 + bound * 0.10;
      rig.head.rotation.z = 0.10;

      const fSwing = Math.sin(cyc + 0.35) * 0.62;
      const fLag = Math.sin(cyc + 0.75) * 0.62;
      const bSwing = -Math.sin(cyc - 0.25) * 0.64;
      const bLag = -Math.sin(cyc + 0.15) * 0.64;

      rig.legFL.hip.rotation.z = fSwing;
      rig.legFL.knee.rotation.z = -Math.max(0, fSwing) * 0.78;
      rig.legFR.hip.rotation.z = fLag;
      rig.legFR.knee.rotation.z = -Math.max(0, fLag) * 0.78;
      rig.legBL.hip.rotation.z = bSwing;
      rig.legBL.knee.rotation.z = Math.max(0, -bSwing) * 0.65;
      rig.legBR.hip.rotation.z = bLag;
      rig.legBR.knee.rotation.z = Math.max(0, -bLag) * 0.65;

      rig.tailBase.rotation.z = 0.28 + Math.sin(cyc * 1.5) * 0.16;
      rig.tailTip.rotation.z = 0.22 + Math.cos(cyc * 1.5) * 0.24;
    } else if (isWalking) {
      const cyc = t * 7.2;
      const sA = Math.sin(cyc) * 0.44;
      const sB = Math.sin(cyc + Math.PI) * 0.44;
      rig.pelvis.position.y = 0.78 + Math.abs(Math.sin(cyc)) * 0.045;
      rig.neckBase.rotation.z = Math.sin(cyc * 2) * 0.06;

      rig.legFL.hip.rotation.z = sA;
      rig.legFL.knee.rotation.z = -Math.max(0, sA) * 0.75;
      rig.legBR.hip.rotation.z = sA * 0.9;
      rig.legBR.knee.rotation.z = Math.max(0, -sA) * 0.55;

      rig.legFR.hip.rotation.z = sB;
      rig.legFR.knee.rotation.z = -Math.max(0, sB) * 0.75;
      rig.legBL.hip.rotation.z = sB * 0.9;
      rig.legBL.knee.rotation.z = Math.max(0, -sB) * 0.55;

      rig.tailBase.rotation.y = Math.sin(cyc) * 0.28;
      rig.tailTip.rotation.y = Math.cos(cyc) * 0.34;
    } else {
      const loop = t % 11.0;
      if (excited || (!group.userData.isMount && loop > 4.2 && loop < 6.8)) {
        const u = excited ? 0.92 : Math.sin(((loop - 4.2) / 2.6) * Math.PI);
        rig.pelvis.position.y = 0.78 - u * 0.08;
        rig.pelvis.rotation.z = u * 0.46;
        rig.chest.rotation.z = u * 0.12;
        rig.legBL.hip.rotation.z = -u * 0.44;
        rig.legBL.knee.rotation.z = u * 0.32;
        rig.legBR.hip.rotation.z = -u * 0.44;
        rig.legBR.knee.rotation.z = u * 0.32;
        const paw = Math.sin(t * 10.0) * 0.38 * u;
        rig.legFL.hip.rotation.z = u * 0.45 + paw;
        rig.legFL.knee.rotation.z = -u * 0.85;
        rig.legFR.hip.rotation.z = u * 0.45 - paw;
        rig.legFR.knee.rotation.z = -u * 0.85;
        rig.neckBase.rotation.z = u * 0.22;
        rig.head.rotation.z = u * 0.24;
        rig.jaw.rotation.z = -u * (0.28 + Math.abs(Math.sin(t * 12)) * 0.12);
        rig.tailBase.rotation.z = 0.35 * u;
        rig.tailTip.rotation.y = Math.sin(t * 8) * 0.42;
      } else if (!group.userData.isMount && loop >= 7.6 && loop < 10.2) {
        const u = Math.sin(((loop - 7.6) / 2.6) * Math.PI);
        rig.pelvis.rotation.z = -u * 0.16;
        rig.legFL.hip.rotation.z = -u * 0.28;
        rig.legFL.knee.rotation.z = -u * 0.42;
        rig.legFR.hip.rotation.z = u * 0.22;
        rig.legFR.knee.rotation.z = 0;
        rig.legBL.hip.rotation.z = 0;
        rig.legBL.knee.rotation.z = 0;
        rig.legBR.hip.rotation.z = 0;
        rig.legBR.knee.rotation.z = 0;
        rig.neckBase.rotation.z = -u * 0.24;
        rig.neckUpper.rotation.y = Math.sin(t * 2.8) * 0.38 * u;
        rig.head.rotation.y = Math.sin(t * 2.8) * 0.25 * u;
      } else {
        const br = Math.sin(t * 2.4);
        rig.pelvis.position.y = 0.78 + br * 0.02;
        rig.chest.rotation.z = br * 0.03;
        rig.neckBase.rotation.z = br * 0.05;
        rig.neckUpper.rotation.y = Math.sin(t * 1.3) * 0.22;
        rig.head.rotation.y = Math.sin(t * 1.3 + 0.4) * 0.18;
        rig.legFL.hip.rotation.z = 0;
        rig.legFL.knee.rotation.z = 0;
        rig.legFR.hip.rotation.z = 0;
        rig.legFR.knee.rotation.z = 0;
        rig.legBL.hip.rotation.z = 0;
        rig.legBL.knee.rotation.z = 0;
        rig.legBR.hip.rotation.z = 0;
        rig.legBR.knee.rotation.z = 0;
      }
      rig.tailBase.rotation.y = Math.sin(t * 2.6) * 0.24;
      rig.tailTip.rotation.y = Math.sin(t * 2.6 - 0.8) * 0.32;
    }
    return true;
  }

  if (kind === 'spirit_crane') {
    const isFlying = Boolean(state.flying) || Boolean(group.userData.isMount);
    const isWalking = !isFlying && speed > 8;

    rig.body.position.y = 0.86;
    rig.body.rotation.set(0, 0, 0);
    rig.tailFan.rotation.set(0, 0, 0);
    rig.neck1.rotation.set(0, 0, 0);
    rig.neck2.rotation.set(0, 0, 0);
    rig.neck3.rotation.set(0, 0, 0);
    rig.head.rotation.set(0, 0, 0);
    rig.lowerBeak.rotation.set(0, 0, 0);
    rig.legL.hip.rotation.set(0, 0, 0);
    rig.legL.ankle.rotation.set(0, 0, 0);
    rig.legR.hip.rotation.set(0, 0, 0);
    rig.legR.ankle.rotation.set(0, 0, 0);

    if (isFlying) {
      const flapSpd = speed > 120 ? 11.0 : 7.5;
      const flap = Math.sin(t * flapSpd);
      const wristLag = Math.sin(t * flapSpd - 0.65);

      rig.body.position.y = 0.72 - flap * 0.08;
      rig.body.rotation.z = -0.14;
      rig.neck1.rotation.z = -0.52;
      rig.neck2.rotation.z = 0.28;
      rig.neck3.rotation.z = 0.18;
      rig.head.rotation.z = 0.08;
      rig.legL.hip.rotation.z = -1.18;
      rig.legL.ankle.rotation.z = -0.15;
      rig.legR.hip.rotation.z = -1.18;
      rig.legR.ankle.rotation.z = -0.15;

      for (const w of [rig.wingL, rig.wingR]) {
        w.shoulder.rotation.set(w.side * flap * 0.62, 0, 0);
        const fold = flap < 0 ? (-flap * 0.42) : 0;
        w.wrist.rotation.set(w.side * (wristLag * 0.48 - fold), 0, 0);
      }
      rig.aura.visible = !group.userData.isMount;
    } else if (isWalking) {
      const cyc = t * 5.6;
      const sL = Math.sin(cyc);
      const sR = Math.sin(cyc + Math.PI);
      rig.body.position.y = 0.86 + Math.abs(sL) * 0.04;
      rig.body.rotation.x = Math.sin(cyc) * 0.04;
      const headBob = Math.sin(cyc * 2) * 0.10;
      rig.neck1.rotation.z = -0.10 + headBob;
      rig.neck2.rotation.z = 0.14 - headBob * 1.2;
      rig.head.rotation.z = headBob * 0.5;
      rig.legL.hip.rotation.z = sL * 0.42;
      rig.legL.ankle.rotation.z = Math.max(0, sL) * 0.62;
      rig.legR.hip.rotation.z = sR * 0.42;
      rig.legR.ankle.rotation.z = Math.max(0, sR) * 0.62;
      for (const w of [rig.wingL, rig.wingR]) {
        w.shoulder.rotation.set(-w.side * 1.18, -w.side * 0.18, 0);
        w.wrist.rotation.set(w.side * 0.35, -w.side * 0.42, 0);
      }
    } else {
      const loop = t % 12.0;
      for (const w of [rig.wingL, rig.wingR]) {
        w.shoulder.rotation.set(-w.side * 1.18, -w.side * 0.18, 0);
        w.wrist.rotation.set(w.side * 0.35, -w.side * 0.42, 0);
      }
      if (loop < 4.2) {
        const u = Math.min(1, Math.sin((loop / 4.2) * Math.PI) * 1.6);
        rig.legL.hip.rotation.z = u * 0.72;
        rig.legL.ankle.rotation.z = -u * 1.45;
        rig.neck1.rotation.z = Math.sin(t * 2.0) * 0.05;
        rig.head.rotation.y = Math.sin(t * 1.4) * 0.28;
      } else if (loop < 7.8) {
        const u = Math.sin(((loop - 4.2) / 3.6) * Math.PI);
        rig.neck1.rotation.y = u * 0.85;
        rig.neck2.rotation.y = u * 0.75;
        rig.neck2.rotation.z = u * 0.48;
        rig.neck3.rotation.z = u * 0.42;
        rig.head.rotation.z = -u * 0.55 + Math.sin(t * 16) * 0.08 * u;
        rig.wingL.shoulder.rotation.set(0.65 * u - 1.18 * (1 - u), 0.15, 0);
        rig.tailFan.rotation.z = Math.sin(t * 9) * 0.08 * u;
      } else if (loop < 10.8) {
        const u = Math.sin(((loop - 7.8) / 3.0) * Math.PI);
        rig.body.rotation.z = u * 0.22;
        rig.neck1.rotation.z = u * 0.26;
        rig.neck2.rotation.z = -u * 0.22;
        rig.neck3.rotation.z = u * 0.34;
        rig.head.rotation.z = u * 0.58;
        rig.lowerBeak.rotation.z = -u * (0.26 + Math.abs(Math.sin(t * 14)) * 0.12);
        const displayFlap = Math.sin(t * 7.5) * 0.24 * u;
        for (const w of [rig.wingL, rig.wingR]) {
          w.shoulder.rotation.set(w.side * (0.25 + displayFlap) * u - w.side * 1.18 * (1 - u), 0, 0);
          w.wrist.rotation.set(w.side * 0.18 * u, 0, 0);
        }
      }
    }
    return true;
  }

  if (kind === 'spirit_fox') {
    const isWalking = speed > 8;
    if (isWalking) {
      const cyc = t * 8.4;
      const sA = Math.sin(cyc) * 0.48;
      const sB = Math.sin(cyc + Math.PI) * 0.48;
      rig.pelvis.position.y = 0.54 + Math.abs(Math.sin(cyc)) * 0.04;
      rig.pelvis.rotation.z = Math.sin(cyc * 2) * 0.05;
      rig.legFL.hip.rotation.z = sA;
      rig.legFL.knee.rotation.z = -Math.max(0, sA) * 0.65;
      rig.legBR.hip.rotation.z = sA * 0.9;
      rig.legBR.knee.rotation.z = Math.max(0, -sA) * 0.55;
      rig.legFR.hip.rotation.z = sB;
      rig.legFR.knee.rotation.z = -Math.max(0, sB) * 0.65;
      rig.legBL.hip.rotation.z = sB * 0.9;
      rig.legBL.knee.rotation.z = Math.max(0, -sB) * 0.55;
      rig.neck.rotation.y = Math.sin(t * 2.2) * 0.14;
      rig.head.rotation.z = Math.sin(cyc * 2) * 0.06;
    } else {
      const br = Math.sin(t * 2.6);
      rig.pelvis.position.y = 0.54 + br * 0.02 + (excited ? Math.abs(Math.sin(t * 10)) * 0.08 : 0);
      rig.pelvis.rotation.z = excited ? 0.18 : 0;
      rig.neck.rotation.y = Math.sin(t * (excited ? 5.5 : 1.5)) * 0.28;
      rig.head.rotation.z = Math.cos(t * 1.9) * 0.09;
      for (const l of [rig.legFL, rig.legFR, rig.legBL, rig.legBR]) {
        l.hip.rotation.z = 0;
        l.knee.rotation.z = 0;
      }
    }
    for (const e of rig.ears) {
      e.bone.rotation.z = -0.08 + Math.sin(t * (excited ? 12.0 : 5.2) + e.side) * 0.16;
    }
    const tailFreq = excited ? 7.2 : 3.4;
    for (const tl of rig.tails) {
      const wv = Math.sin(t * tailFreq + tl.idx * 0.55);
      tl.tBase.rotation.y = tl.spread + wv * 0.18;
      tl.tBase.rotation.z = Math.cos(t * 2.4 + tl.idx * 0.4) * 0.10;
      tl.tTip.rotation.y = Math.sin(t * tailFreq + tl.idx * 0.55 - 0.8) * 0.26;
    }
    return true;
  }

  if (kind === 'spirit_dragon') {
    const waveSpd = excited ? 5.2 : 3.0;
    rig.spineBones.forEach((b, idx) => {
      const wY = Math.sin(t * waveSpd - idx * 0.62) * 0.13;
      const wZ = Math.cos(t * (waveSpd * 0.8) - idx * 0.55) * (0.06 + idx * 0.025);
      b.position.y = b.userData.baseY + wY;
      b.position.z = wZ;
      b.rotation.z = Math.cos(t * waveSpd - idx * 0.62) * 0.12;
      b.rotation.y = -Math.sin(t * (waveSpd * 0.8) - idx * 0.55) * 0.14;
    });
    rig.head.position.y = 1.48 + Math.sin(t * waveSpd + 0.5) * 0.14;
    rig.head.position.z = Math.cos(t * (waveSpd * 0.8) + 0.4) * 0.08;
    rig.head.rotation.y = Math.sin(t * 1.9) * 0.20;
    rig.head.rotation.z = Math.sin(t * waveSpd + 0.6) * 0.08;
    rig.jaw.rotation.z = -0.08 - Math.max(0, Math.sin(t * 2.4)) * 0.30;
    rig.pearl.rotation.y = t * 4.2;
    rig.pearl.position.y = -0.04 + Math.sin(t * 4.8) * 0.05;

    for (const [lb, off] of [[rig.limbFL, 0], [rig.limbFR, 1.5], [rig.limbBL, 3.1], [rig.limbBR, 4.6]]) {
      const sw = Math.sin(t * waveSpd + off) * 0.24;
      lb.shoulder.rotation.z = sw;
      lb.forearm.rotation.z = -Math.max(0, sw) * 0.45;
    }
    return true;
  }

  if (kind === 'spirit_turtle') {
    const isWalking = speed > 5;
    const cyc = t * (isWalking ? 4.2 : 1.6);
    rig.body.position.y = 0.44 + Math.sin(cyc) * 0.025;
    rig.neck.position.x = 1.08 + Math.sin(t * 1.5) * 0.05;
    rig.head.rotation.y = Math.sin(t * 1.3) * 0.24;
    rig.head.rotation.z = Math.cos(t * 1.7) * 0.08;

    const stride = isWalking ? 0.32 : 0.08;
    rig.legFL.hip.rotation.y = Math.sin(cyc) * stride;
    rig.legBR.hip.rotation.y = Math.sin(cyc) * stride;
    rig.legFR.hip.rotation.y = -Math.sin(cyc) * stride;
    rig.legBL.hip.rotation.y = -Math.sin(cyc) * stride;

    // Coiling Spirit Serpent S-sway & forked tongue flick!
    const sp = rig.serpent;
    sp.s1.rotation.x = Math.sin(t * 2.4) * 0.14;
    sp.s2.rotation.z = Math.cos(t * 2.2) * 0.12;
    sp.s3.rotation.y = Math.sin(t * 2.4 - 0.6) * 0.22;
    sp.s4.rotation.z = Math.sin(t * 2.8 - 1.1) * 0.16;
    sp.snakeHead.rotation.y = Math.sin(t * 2.4 - 1.4) * 0.26;
    const flick = (t * 2.5) % 1 < 0.35 ? (0.85 + Math.sin(t * 32) * 0.35) : 0.15;
    sp.tongue.scale.x = flick;
    return true;
  }

  if (kind === 'ghost_white_lion') {
    if (speed > 25) {
      const cyc = t * 11.2;
      const bnd = Math.sin(cyc);
      rig.pelvis.position.y = 0.67 + Math.abs(bnd) * 0.10;
      rig.pelvis.rotation.z = bnd * 0.13;
      rig.chest.rotation.z = -bnd * 0.10;
      const fL = Math.sin(cyc + 0.3) * 0.58;
      const fR = Math.sin(cyc + 0.7) * 0.58;
      const bL = -Math.sin(cyc - 0.2) * 0.58;
      const bR = -Math.sin(cyc + 0.2) * 0.58;
      rig.legFL.hip.rotation.z = fL;
      rig.legFL.knee.rotation.z = -Math.max(0, fL) * 0.68;
      rig.legFR.hip.rotation.z = fR;
      rig.legFR.knee.rotation.z = -Math.max(0, fR) * 0.68;
      rig.legBL.hip.rotation.z = bL;
      rig.legBL.knee.rotation.z = Math.max(0, -bL) * 0.58;
      rig.legBR.hip.rotation.z = bR;
      rig.legBR.knee.rotation.z = Math.max(0, -bR) * 0.58;
      rig.jaw.rotation.z = -0.18;
    } else {
      rig.pelvis.position.y = 0.66 + Math.sin(t * 2.6) * 0.02;
      rig.pelvis.rotation.z = 0;
      rig.chest.rotation.z = Math.sin(t * 2.6) * 0.025;
      rig.head.rotation.y = Math.sin(t * 1.5) * 0.22;
      rig.jaw.rotation.z = -Math.max(0, Math.sin(t * 1.9) - 0.55) * 0.52;
      for (const l of [rig.legFL, rig.legFR, rig.legBL, rig.legBR]) {
        l.hip.rotation.z = 0;
        l.knee.rotation.z = 0;
      }
    }
    rig.tail.rotation.y = Math.sin(t * 4.0) * 0.30;
    if (rig.tailTip) rig.tailTip.rotation.y = Math.sin(t * 4.0 - 0.8) * 0.36;
    return true;
  }

  return false;
}
