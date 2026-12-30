/**
 * InteractiveProps3D — 全 23 类 3D 交互/可破坏场景道具构建器
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import { getAlphaCutoutDepthMaterial } from '../PixelArtMaterial3D.d8230da1.js';
import {
  createWoodPlankTexture,
  createMetalPixelTexture,
  createCarvedStoneTexture,
  createFabricPixelTexture,
  createVendingFrontTexture,
  createBronzeRuneTexture,
  createInscribedBoardTexture,
  createBushFoliageTexture,
  createPagodaRoofTexture,
  createShelfTexture,
  createFreezerWallTexture,
  createNeonSignTexture,
  createTreeCanopyTexture,
} from '../HD2DTextures.8b95352e.js';
import { buildPixelMountOrBeastGroup } from '../../render/ProceduralPixelMountBeastRig.4e84122a.js';
import { buildRedEyedRabbit3D } from '../Critters3D.498c29ef.js';
import { glowTex, pMat, addShadowMesh } from './propMeshHelpers.778677b2.js';
import { build3DCarGroup, build3DScooterGroup, build3DBicycleGroup } from './Vehicles3D.e77967d6.js';

// ==================== 2. 全 23 类 3D 交互/可破坏道具构建器 ====================

export function buildInteractiveProp3D(pr, sceneId, animatedNodes = []) {
  const kind = pr.kind || '';
  const g = new THREE.Group();

  // 1) Cars (8-Directional Crisp Pixel Sedan & Taxi matching Nano Banana Sheet 2 Row 05!)
  if (kind === 'car' || kind === 'sedan' || kind === 'taxi' || kind === 'limo') {
    const isTaxi = kind === 'taxi' || pr.isTaxi;
    const bodyCol = pr.style?.body || pr.color || (isTaxi ? '#EAB308' : '#DC2626');
    const roofCol = pr.style?.roof || (isTaxi ? '#FEF08A' : '#E2E8F0');
    const yaw = pr.rotY !== undefined ? -pr.rotY : (pr.facing < 0 ? Math.PI : 0);
    const car = buildPixelMountOrBeastGroup(THREE, isTaxi ? 'urban_taxi' : 'urban_sedan', {
      customColors: { primary: bodyCol, accent: roofCol, isTaxi },
      scale: 1.04,
      initialYaw: yaw,
      showPromptRing: false,
    });
    if (car.userData?.billboard && car.userData?.mat?.map) {
      car.userData.billboard.customDepthMaterial = getAlphaCutoutDepthMaterial(car.userData.mat.map, 0.3);
    }
    g.add(car);
    return g;
  }

  // 2) E-Scooter (8-Directional Crisp Pixel Scooter matching Nano Banana Sheet 2 Row 01!)
  if (kind === 'scooter') {
    const yaw = pr.rotY !== undefined ? -pr.rotY : (pr.x % 2 === 0 ? 0.45 : 2.65);
    const sc = buildPixelMountOrBeastGroup(THREE, 'flash_scooter', {
      customColors: { primary: pr.color || '#FACC15' },
      scale: 0.96,
      initialYaw: yaw,
      showPromptRing: false,
    });
    if (sc.userData?.billboard && sc.userData?.mat?.map) {
      sc.userData.billboard.customDepthMaterial = getAlphaCutoutDepthMaterial(sc.userData.mat.map, 0.3);
    }
    g.add(sc);
    return g;
  }

  // 3) Shared Bike Row (5 docked colorful 3D shared bikes + metal docking curb!)
  if (kind === 'shared_bike_row') {
    const railMat = pMat({ map: createMetalPixelTexture('#475569', '#94A3B8', '#1E293B') });
    addShadowMesh(g, new THREE.BoxGeometry(3.5, 0.12, 0.28), railMat, 0, 0.06, -0.28);
    const cols = ['#FACC15', '#38BDF8', '#22C55E', '#FACC15', '#FB923C'];
    for (let i = 0; i < 5; i++) {
      const bk = build3DBicycleGroup(cols[i]);
      bk.position.set(-1.32 + i * 0.66, 0, 0);
      bk.rotation.y = 1.28;
      bk.scale.setScalar(0.88);
      g.add(bk);
      addShadowMesh(g, new THREE.BoxGeometry(0.10, 0.42, 0.10), railMat, -1.32 + i * 0.66, 0.24, -0.28);
    }
    return g;
  }

  // 4) Lush Multi-Layered 3D Tree (textured bark trunk + roots + 3 crossed 3D canopy clusters)
  if (kind === 'tree' || kind === 'pine' || kind === 'sakura' || kind === 'willow') {
    const barkMat = pMat({ map: createWoodPlankTexture('#5C361E', '#381E0E', '#7C4D2E', 1, 2) });
    addShadowMesh(g, new THREE.BoxGeometry(0.68, 0.18, 0.68), barkMat, 0, 0.09, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(0.22, 0.36, 1.72, 7), barkMat, 0, 0.88, 0);

    const cols = (kind === 'sakura' || pr.sakura)
      ? ['#9D174D', '#EC4899', '#F9A8D4', '#FCE7F3']
      : sceneId === 'ep02_cultivation_sys'
        ? ['#0F5132', '#0D9488', '#34D399', '#CCFBF1']
        : sceneId === 'ep03_rule_horror'
          ? ['#132A2E', '#1E434A', '#2D6A6A', '#5EEAD4']
          : ['#14532D', '#15803D', '#22C55E', '#86EFAC'];
    const canopyTex = createTreeCanopyTexture(cols);
    const canopyMat = pMat({ map: canopyTex, alphaTest: 0.4, side: THREE.DoubleSide });
    const depthMat = getAlphaCutoutDepthMaterial(canopyTex, 0.4);

    const specs = [
      { x: 0, y: 2.68, z: 0.10, sz: 3.45, ry: 0, rx: -0.36 },
      { x: -0.35, y: 2.48, z: -0.22, sz: 2.85, ry: 0.58, rx: -0.32 },
      { x: 0.38, y: 2.55, z: -0.18, sz: 2.75, ry: -0.54, rx: -0.32 },
    ];
    specs.forEach((sp, idx) => {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(sp.sz, sp.sz), canopyMat);
      c.userData.skipNormalPass = true;
      if (depthMat) c.customDepthMaterial = depthMat;
      c.position.set(sp.x, sp.y, sp.z);
      c.rotation.set(sp.rx, sp.ry, 0);
      c.castShadow = true;
      g.add(c);
      if (idx === 0) animatedNodes.push({ kind: 'sway', mesh: c, phase: (pr.x || 0) * 0.03 });
    });
    return g;
  }

  // 5) 3D Sculpted Flower Bush / Planter Shrub
  if (kind === 'bush') {
    const flw = sceneId === 'ep02_cultivation_sys' ? '#5EEAD4' : (sceneId === 'ep03_rule_horror' ? '#F43F5E' : '#FB7185');
    const bushMat = pMat({
      map: createBushFoliageTexture(
        sceneId === 'ep03_rule_horror' ? '#1E434A' : '#15803D',
        sceneId === 'ep02_cultivation_sys' ? '#34D399' : '#4ADE80',
        '#0F2E1D',
        flw
      ),
    });
    const stoneMat = pMat({ map: createCarvedStoneTexture('#94A3B8', '#475569', '#E2E8F0') });
    addShadowMesh(g, new THREE.BoxGeometry(1.76, 0.28, 0.96), stoneMat, 0, 0.14, 0);
    addShadowMesh(g, new THREE.BoxGeometry(1.56, 0.62, 0.78), bushMat, 0, 0.54, 0);
    addShadowMesh(g, new THREE.BoxGeometry(1.06, 0.36, 0.58), bushMat, 0, 0.92, 0);
    return g;
  }

  // 6) 3D Illuminated Vending Machine
  if (kind === 'vending') {
    const col = pr.color || '#0284C7';
    const { map, emissiveMap } = createVendingFrontTexture(col);
    const sideMat = pMat({ map: createMetalPixelTexture(col, '#E0F2FE', '#0F172A') });
    const frontMat = pMat({
      map,
      emissive: new THREE.Color('#FFFFFF'),
      emissiveMap,
      emissiveIntensity: 0.88,
    });
    const vm = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 2.18, 0.92),
      [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat]
    );
    vm.position.y = 1.09;
    vm.castShadow = true;
    vm.receiveShadow = true;
    g.add(vm);
    addShadowMesh(g, new THREE.BoxGeometry(1.44, 0.14, 1.02), sideMat, 0, 2.22, 0.04);
    return g;
  }

  // 7) 3D Streetlamp (cast-iron base, fluted pole, curved bracket, glass lantern & ground glow halo)
  if (kind === 'streetlamp' || kind === 'lantern') {
    const poleMat = pMat({ map: createMetalPixelTexture('#334155', '#64748B', '#0F172A') });
    addShadowMesh(g, new THREE.BoxGeometry(0.56, 0.24, 0.56), poleMat, 0, 0.12, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(0.16, 0.22, 0.55, 8), poleMat, 0, 0.48, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(0.09, 0.12, 3.6, 8), poleMat, 0, 2.35, 0);
    addShadowMesh(g, new THREE.BoxGeometry(0.14, 0.14, 0.88), poleMat, 0, 4.12, 0.34);
    addShadowMesh(g, new THREE.ConeGeometry(0.36, 0.24, 6), poleMat, 0, 4.02, 0.68);
    const bulbCol = sceneId === 'ep03_rule_horror' ? '#FDA4AF' : (sceneId === 'ep02_cultivation_sys' ? '#99F6E4' : '#FEF08A');
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.38), new THREE.MeshBasicMaterial({ color: bulbCol }));
    bulb.position.set(0, 3.74, 0.68);
    g.add(bulb);
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      new THREE.MeshBasicMaterial({ map: glowTex(), color: bulbCol, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    halo.userData.skipNormalPass = true;
    halo.rotation.x = -Math.PI * 0.5;
    halo.position.set(0, 0.05, 0.5);
    g.add(halo);
    return g;
  }

  // 8) 3D Cast-Iron Fire Hydrant
  if (kind === 'hydrant') {
    const redMat = pMat({ map: createMetalPixelTexture('#DC2626', '#FCA5A5', '#7F1D1D') });
    const capMat = pMat({ map: createMetalPixelTexture('#E2E8F0', '#FFFFFF', '#64748B') });
    addShadowMesh(g, new THREE.CylinderGeometry(0.28, 0.32, 0.18, 8), capMat, 0, 0.09, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(0.22, 0.24, 0.72, 8), redMat, 0, 0.52, 0);
    addShadowMesh(g, new THREE.SphereGeometry(0.23, 8, 6), redMat, 0, 0.90, 0);
    addShadowMesh(g, new THREE.BoxGeometry(0.62, 0.16, 0.16), capMat, 0, 0.64, 0);
    addShadowMesh(g, new THREE.BoxGeometry(0.16, 0.16, 0.20), capMat, 0, 0.64, 0.20);
    addShadowMesh(g, new THREE.BoxGeometry(0.12, 0.14, 0.12), capMat, 0, 1.08, 0);
    return g;
  }

  // 9) 3D Banquet / Outdoor Dining Table (embroidered tablecloth + porcelain dishes + wine goblets + 4 stools)
  if (kind === 'banquet') {
    const clothCol = pr.cloth || '#B91C1C';
    const clothMat = pMat({ map: createFabricPixelTexture(clothCol, '#FACC15', '#7F1D1D') });
    const woodMat = pMat({ map: createWoodPlankTexture('#6B3E26', '#3E2010', '#8C5535') });
    const plateMat = pMat({ map: createCarvedStoneTexture('#F8FAFC', '#CBD5E1', '#FFFFFF') });
    const goldMat = pMat({ map: createMetalPixelTexture('#EAB308', '#FEF08A', '#854D0E') });

    addShadowMesh(g, new THREE.CylinderGeometry(0.18, 0.32, 0.86, 8), woodMat, 0, 0.43, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(1.08, 1.14, 0.24, 12), clothMat, 0, 0.88, 0);
    // Center lazy-susan turntable + dishes + golden centerpiece
    addShadowMesh(g, new THREE.CylinderGeometry(0.56, 0.56, 0.06, 10), plateMat, 0, 1.03, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(0.12, 0.16, 0.28, 6), goldMat, 0, 1.18, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.78;
      addShadowMesh(g, new THREE.CylinderGeometry(0.18, 0.16, 0.06, 8), plateMat, Math.cos(a) * 0.72, 1.03, Math.sin(a) * 0.72);
      // 4 cushioned stools around the table
      addShadowMesh(g, new THREE.CylinderGeometry(0.22, 0.20, 0.48, 8), woodMat, Math.cos(a) * 1.32, 0.24, Math.sin(a) * 1.32);
      addShadowMesh(g, new THREE.CylinderGeometry(0.24, 0.24, 0.08, 8), clothMat, Math.cos(a) * 1.32, 0.50, Math.sin(a) * 1.32);
    }
    return g;
  }

  // 10) Xianxia Nine-Dragon Bronze Pill Cauldron (九龙炼丹鼎炉)
  if (kind === 'cauldron') {
    const { map, emissiveMap } = createBronzeRuneTexture('#92400E', '#38BDF8');
    const bronzeMat = pMat({
      map,
      emissive: new THREE.Color('#FFFFFF'),
      emissiveMap,
      emissiveIntensity: 0.9,
    });
    const goldMat = pMat({ map: createMetalPixelTexture('#D97706', '#FDE047', '#78350F') });
    const stoneMat = pMat({ map: createCarvedStoneTexture('#CBD5E1', '#64748B', '#F8FAFC') });

    addShadowMesh(g, new THREE.CylinderGeometry(1.05, 1.18, 0.22, 8), stoneMat, 0, 0.11, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      addShadowMesh(g, new THREE.CylinderGeometry(0.14, 0.10, 0.65, 6), goldMat, Math.cos(a) * 0.62, 0.48, Math.sin(a) * 0.62);
    }
    addShadowMesh(g, new THREE.SphereGeometry(0.84, 10, 8), bronzeMat, 0, 1.06, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(0.74, 0.66, 0.26, 10), goldMat, 0, 1.66, 0);
    // Twin dragon-ear handles
    for (const hx of [-0.88, 0.88]) {
      addShadowMesh(g, new THREE.BoxGeometry(0.22, 0.56, 0.18), goldMat, hx, 1.56, 0);
    }
    // Blazing cyan spirit-fire core inside cauldron mouth!
    const fire = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), new THREE.MeshBasicMaterial({ color: '#5EEAD4' }));
    fire.position.set(0, 1.92, 0);
    g.add(fire);
    animatedNodes.push({ kind: 'spin_float', mesh: fire, baseY: 1.92, phase: (pr.x || 0) * 0.04 });
    return g;
  }

  // 11) Xianxia Spirit Sword Rack (灵剑架 + 4 把发光仙剑)
  if (kind === 'sword_rack') {
    const woodMat = pMat({ map: createWoodPlankTexture('#5C2D16', '#331609', '#854625') });
    const goldMat = pMat({ map: createMetalPixelTexture('#EAB308', '#FEF08A', '#854D0E') });
    addShadowMesh(g, new THREE.BoxGeometry(1.96, 0.16, 0.62), woodMat, 0, 0.08, 0);
    for (const px of [-0.78, 0.78]) {
      addShadowMesh(g, new THREE.BoxGeometry(0.16, 1.56, 0.18), woodMat, px, 0.84, 0);
    }
    addShadowMesh(g, new THREE.BoxGeometry(1.86, 0.14, 0.16), woodMat, 0, 0.62, 0);
    addShadowMesh(g, new THREE.BoxGeometry(1.86, 0.14, 0.16), woodMat, 0, 1.28, 0);

    const bladeCols = ['#38BDF8', '#E2E8F0', '#5EEAD4', '#A855F7'];
    for (let i = 0; i < 4; i++) {
      const sx = -0.54 + i * 0.36;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.48, 0.04), new THREE.MeshBasicMaterial({ color: bladeCols[i] }));
      blade.position.set(sx, 0.98, 0.06);
      blade.rotation.z = -0.06;
      g.add(blade);
      addShadowMesh(g, new THREE.BoxGeometry(0.28, 0.08, 0.10), goldMat, sx - 0.03, 1.46, 0.06);
      addShadowMesh(g, new THREE.BoxGeometry(0.08, 0.24, 0.08), woodMat, sx - 0.04, 1.62, 0.06);
    }
    return g;
  }

  // 12) Xianxia Grand Incense Burner (仙门青铜香炉)
  if (kind === 'incense_burner') {
    const { map, emissiveMap } = createBronzeRuneTexture('#78350F', '#FACC15');
    const bMat = pMat({ map, emissive: new THREE.Color('#FFFFFF'), emissiveMap, emissiveIntensity: 0.78 });
    const stoneMat = pMat({ map: createCarvedStoneTexture('#D6CFC2', '#786E5E', '#F5F0E6') });
    addShadowMesh(g, new THREE.BoxGeometry(1.36, 0.26, 1.06), stoneMat, 0, 0.13, 0);
    addShadowMesh(g, new THREE.BoxGeometry(1.12, 0.72, 0.82), bMat, 0, 0.72, 0);
    addShadowMesh(g, new THREE.ConeGeometry(0.68, 0.48, 4), bMat, 0, 1.38, 0, 0, Math.PI * 0.25, 0);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: '#FDE047' }));
    orb.position.set(0, 1.72, 0);
    g.add(orb);
    return g;
  }

  // 13) Xianxia Carved Stone Lantern (青云石灯笼)
  if (kind === 'stone_lantern') {
    const stoneMat = pMat({ map: createCarvedStoneTexture('#CBD5E1', '#64748B', '#F8FAFC') });
    addShadowMesh(g, new THREE.BoxGeometry(0.76, 0.22, 0.76), stoneMat, 0, 0.11, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(0.14, 0.18, 1.18, 6), stoneMat, 0, 0.80, 0);
    addShadowMesh(g, new THREE.BoxGeometry(0.64, 0.14, 0.64), stoneMat, 0, 1.44, 0);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.42), new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
    core.position.set(0, 1.74, 0);
    g.add(core);
    addShadowMesh(g, new THREE.ConeGeometry(0.58, 0.38, 4), stoneMat, 0, 2.14, 0, 0, Math.PI * 0.25, 0);
    return g;
  }

  // 14) Xianxia Spirit Stele (镇宗剑意灵碑)
  if (kind === 'spirit_stele') {
    const stoneMat = pMat({ map: createCarvedStoneTexture('#94A3B8', '#475569', '#E2E8F0') });
    const { map, emissiveMap } = createInscribedBoardTexture('stele');
    const faceMat = pMat({ map, emissive: new THREE.Color('#FFFFFF'), emissiveMap, emissiveIntensity: 0.95 });
    // Carved tortoise-plinth base (赑屃碑座)
    addShadowMesh(g, new THREE.BoxGeometry(1.42, 0.34, 0.98), stoneMat, 0, 0.17, 0);
    addShadowMesh(g, new THREE.BoxGeometry(1.16, 0.22, 0.74), stoneMat, 0, 0.44, 0);
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 2.12, 0.34),
      [stoneMat, stoneMat, stoneMat, stoneMat, faceMat, faceMat]
    );
    slab.position.y = 1.60;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);
    addShadowMesh(g, new THREE.ConeGeometry(0.76, 0.42, 4), stoneMat, 0, 2.84, 0, 0, Math.PI * 0.25, 0);
    return g;
  }

  // 15) Xianxia Multi-Cluster Spirit Crystal (灵脉晶簇矿)
  if (kind === 'spirit_crystal') {
    const stoneMat = pMat({ map: createCarvedStoneTexture('#475569', '#1E293B', '#94A3B8') });
    const crysMat = pMat({
      map: createMetalPixelTexture('#22D3EE', '#CCFBF1', '#0284C7', false),
      emissive: new THREE.Color('#06B6D4'),
      emissiveIntensity: 0.85,
    });
    addShadowMesh(g, new THREE.CylinderGeometry(0.72, 0.88, 0.28, 7), stoneMat, 0, 0.14, 0);
    const main = addShadowMesh(g, new THREE.OctahedronGeometry(0.68, 0), crysMat, 0, 1.38, 0);
    main.scale.set(0.72, 1.75, 0.72);
    const s1 = addShadowMesh(g, new THREE.OctahedronGeometry(0.42, 0), crysMat, -0.46, 0.78, 0.18, 0.15, 0, 0.36);
    s1.scale.set(0.68, 1.55, 0.68);
    const s2 = addShadowMesh(g, new THREE.OctahedronGeometry(0.38, 0), crysMat, 0.44, 0.72, -0.14, -0.12, 0, -0.34);
    s2.scale.set(0.68, 1.50, 0.68);
    animatedNodes.push({ kind: 'spin_float', mesh: main, baseY: 1.42, phase: (pr.x || 0) * 0.05 });
    return g;
  }

  // 16) Xianxia Immortal Cave Grotto (紫霞仙人洞府)
  if (kind === 'cave_grotto') {
    const rockMat = pMat({ map: createCarvedStoneTexture('#475569', '#1E293B', '#94A3B8', 2, 2) });
    const jadeMat = pMat({ map: createCarvedStoneTexture('#5EEAD4', '#0F766E', '#CCFBF1') });
    addShadowMesh(g, new THREE.BoxGeometry(3.8, 2.4, 2.2), rockMat, 0, 1.2, -0.2);
    addShadowMesh(g, new THREE.BoxGeometry(2.6, 0.9, 1.6), rockMat, -0.2, 2.75, -0.3);
    // Glowing spirit portal archway
    addShadowMesh(g, new THREE.BoxGeometry(1.9, 1.85, 0.36), jadeMat, 0, 0.95, 0.88);
    const portal = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.52), new THREE.MeshBasicMaterial({ color: '#22D3EE' }));
    portal.position.set(0, 0.88, 1.08);
    g.add(portal);
    const plaqueTex = createNeonSignTexture('紫霞洞天', '#0F172A', '#5EEAD4', false);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.42, 0.16), new THREE.MeshBasicMaterial({ map: plaqueTex }));
    plaque.position.set(0, 2.08, 1.04);
    g.add(plaque);
    return g;
  }

  // 17) Xianxia Double-Eave Jade Pavilion (飞檐八角仙亭)
  if (kind === 'jade_pavilion') {
    const jadeMat = pMat({ map: createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF') });
    const pilMat = pMat({ map: createWoodPlankTexture('#991B1B', '#581313', '#DC2626') });
    const rMat = pMat({ map: createPagodaRoofTexture('#0F766E', '#5EEAD4') });

    addShadowMesh(g, new THREE.CylinderGeometry(2.15, 2.35, 0.42, 8), jadeMat, 0, 0.21, 0);
    // Stone tea table + 4 stone stools inside pavilion!
    addShadowMesh(g, new THREE.CylinderGeometry(0.54, 0.42, 0.56, 8), jadeMat, 0, 0.68, 0);
    for (const [px, pz] of [[-1.32, -1.32], [1.32, -1.32], [-1.32, 1.32], [1.32, 1.32]]) {
      addShadowMesh(g, new THREE.CylinderGeometry(0.16, 0.18, 2.4, 8), pilMat, px, 1.60, pz);
      addShadowMesh(g, new THREE.CylinderGeometry(0.20, 0.20, 0.34, 6), jadeMat, px * 0.58, 0.56, pz * 0.58);
    }
    addShadowMesh(g, new THREE.ConeGeometry(2.85, 1.05, 8), rMat, 0, 3.22, 0);
    addShadowMesh(g, new THREE.ConeGeometry(1.78, 0.88, 8), rMat, 0, 4.04, 0);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: '#FACC15' }));
    finial.position.y = 4.62;
    g.add(finial);
    return g;
  }

  // 18) Horror Haunted Zoo Iron Cage (怪谈动物园铁笼 — 月光银铁栏 + 警戒牌 + 红眼白兔 / 诡异白狮 3D 像素实体！)
  if (kind === 'zoo_cage') {
    const stoneMat = pMat({ map: createCarvedStoneTexture('#64748B', '#334155', '#CBD5E1') });
    const barMat = pMat({ map: createMetalPixelTexture('#94A3B8', '#E2E8F0', '#334155') });
    const roofMat = pMat({ map: createMetalPixelTexture('#475569', '#94A3B8', '#1E293B') });
    const isLion = ((pr.x || 0) > 900);

    addShadowMesh(g, new THREE.BoxGeometry(3.3, 0.34, 2.1), stoneMat, 0, 0.17, 0);
    addShadowMesh(g, new THREE.BoxGeometry(3.38, 0.24, 2.18), roofMat, 0, 2.24, 0);
    // Glowing warning plaque mounted on front top beam facing camera
    const warnTex = createNeonSignTexture(isLion ? '禁区·第5头白狮' : '警告·红眼白兔', '#4C0519', '#FB7185', false);
    const warnSign = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 0.14), new THREE.MeshBasicMaterial({ map: warnTex }));
    warnSign.position.set(0, 2.46, 1.12);
    warnSign.rotation.x = -0.24;
    g.add(warnSign);

    // Eerie crimson internal floor glow inside the cage so bars & white fur stand out crisply!
    const cageGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 1.8),
      new THREE.MeshBasicMaterial({ map: glowTex(), color: '#FB7185', transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    cageGlow.userData.skipNormalPass = true;
    cageGlow.rotation.x = -Math.PI * 0.5;
    cageGlow.position.set(0, 0.36, 0);
    g.add(cageGlow);

    // Corner heavy posts + vertical silvered iron bars around perimeter
    for (const [cx, cz] of [[-1.52, -0.94], [1.52, -0.94], [-1.52, 0.94], [1.52, 0.94]]) {
      addShadowMesh(g, new THREE.BoxGeometry(0.18, 1.88, 0.18), barMat, cx, 1.24, cz);
    }
    for (let bx = -1.20; bx <= 1.21; bx += 0.40) {
      addShadowMesh(g, new THREE.CylinderGeometry(0.045, 0.045, 1.84, 6), barMat, bx, 1.24, 0.94);
      addShadowMesh(g, new THREE.CylinderGeometry(0.045, 0.045, 1.84, 6), barMat, bx, 1.24, -0.94);
    }
    for (const bz of [-0.46, 0, 0.46]) {
      addShadowMesh(g, new THREE.CylinderGeometry(0.045, 0.045, 1.84, 6), barMat, -1.52, 1.24, bz);
      addShadowMesh(g, new THREE.CylinderGeometry(0.045, 0.045, 1.84, 6), barMat, 1.52, 1.24, bz);
    }
    // V35 8-Way 2D Modular Pixel Living Creature inside the Cage (Ghost White Lion or Red-Eyed White Rabbit)!
    if (isLion) {
      const lion = buildPixelMountOrBeastGroup(THREE, 'ghost_white_lion', { scale: 0.88, initialYaw: 0.65 });
      if (lion.userData?.billboard && lion.userData?.mat?.map) {
        lion.userData.billboard.customDepthMaterial = getAlphaCutoutDepthMaterial(lion.userData.mat.map, 0.3);
      }
      lion.position.set(-0.06, 0.34, 0.06);
      g.add(lion);
      animatedNodes.push({ kind: 'caged_beast', mesh: lion, phase: (pr.x || 0) * 0.02, worldX: pr.x || 0, worldY: pr.y || 0 });
    } else {
      const rabbit = buildRedEyedRabbit3D();
      rabbit.scale.setScalar(1.65);
      rabbit.position.set(-0.06, 0.34, 0.05);
      rabbit.rotation.y = -0.55;
      g.add(rabbit);
      animatedNodes.push({ kind: 'caged_rabbit', mesh: rabbit, phase: (pr.x || 0) * 0.03, worldX: pr.x || 0, worldY: pr.y || 0 });
    }
    return g;
  }

  // 19) Horror 404 Rule Notice Board (血字守则立牌)
  if (kind === 'rule_board') {
    const postMat = pMat({ map: createMetalPixelTexture('#334155', '#64748B', '#0F172A') });
    const { map, emissiveMap } = createInscribedBoardTexture('rule');
    const faceMat = pMat({ map, emissive: new THREE.Color('#FFFFFF'), emissiveMap, emissiveIntensity: 0.92 });
    for (const px of [-0.62, 0.62]) {
      addShadowMesh(g, new THREE.BoxGeometry(0.12, 2.05, 0.12), postMat, px, 1.02, 0);
    }
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 1.24, 0.16),
      [postMat, postMat, postMat, postMat, faceMat, faceMat]
    );
    board.position.y = 1.38;
    board.castShadow = true;
    g.add(board);
    addShadowMesh(g, new THREE.BoxGeometry(1.58, 0.14, 0.34), postMat, 0, 2.06, 0);
    return g;
  }

  // 20) Stocked Supermarket / Convenience Shelf
  if (kind === 'shelf') {
    const sTex = createShelfTexture('market');
    const sMat = pMat({ map: sTex, emissive: new THREE.Color('#FFFFFF'), emissiveMap: sTex, emissiveIntensity: 0.34 });
    const sideMat = pMat({ map: createMetalPixelTexture('#475569', '#94A3B8', '#1E293B') });
    const shelf = new THREE.Mesh(
      new THREE.BoxGeometry(3.35, 2.15, 1.12),
      [sideMat, sideMat, sideMat, sideMat, sMat, sMat]
    );
    shelf.position.y = 1.08;
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    g.add(shelf);
    return g;
  }

  // 21) Illuminated Chest / Upright Cold Freezer (超市发光冰柜)
  if (kind === 'freezer') {
    const { map, emissiveMap } = createFreezerWallTexture();
    const glassMat = pMat({ map, emissive: new THREE.Color('#FFFFFF'), emissiveMap, emissiveIntensity: 0.88 });
    const bodyMat = pMat({ map: createMetalPixelTexture('#E2E8F0', '#FFFFFF', '#64748B') });
    addShadowMesh(g, new THREE.BoxGeometry(2.85, 0.92, 1.36), bodyMat, 0, 0.46, 0);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.16, 1.22), glassMat);
    lid.position.set(0, 0.96, 0.04);
    lid.rotation.x = 0.12;
    g.add(lid);
    return g;
  }

  // 22) Checkout / Reception Counter (收银台 / 值班登记台 + POS 收银屏)
  if (kind === 'counter') {
    const bodyMat = pMat({ map: createWoodPlankTexture('#334155', '#1E293B', '#475569') });
    const topMat = pMat({ map: createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF') });
    const beltMat = pMat({ map: createMetalPixelTexture('#0F172A', '#334155', '#020617') });
    addShadowMesh(g, new THREE.BoxGeometry(3.15, 1.02, 1.22), bodyMat, 0, 0.51, 0);
    addShadowMesh(g, new THREE.BoxGeometry(3.26, 0.10, 1.32), topMat, 0, 1.06, 0);
    addShadowMesh(g, new THREE.BoxGeometry(1.90, 0.06, 0.64), beltMat, -0.45, 1.13, 0);
    addShadowMesh(g, new THREE.BoxGeometry(0.56, 0.44, 0.36), beltMat, 0.95, 1.32, 0);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.32), new THREE.MeshBasicMaterial({ color: '#38BDF8' }));
    scr.position.set(0.95, 1.34, 0.19);
    g.add(scr);
    return g;
  }

  // 23) Retro Apartment Mailbox Bank (404 老旧信箱柜)
  if (kind === 'mailbox') {
    const greenMat = pMat({ map: createMetalPixelTexture('#166534', '#4ADE80', '#052E16') });
    const postMat = pMat({ map: createMetalPixelTexture('#334155', '#64748B', '#0F172A') });
    for (const px of [-0.62, 0.62]) {
      addShadowMesh(g, new THREE.BoxGeometry(0.12, 0.72, 0.12), postMat, px, 0.36, 0);
    }
    addShadowMesh(g, new THREE.BoxGeometry(1.62, 1.18, 0.58), greenMat, 0, 1.24, 0);
    // Red cursed letter sticking out of slot 404!
    const letter = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.22), new THREE.MeshBasicMaterial({ color: '#F43F5E' }));
    letter.position.set(0.24, 1.36, 0.34);
    letter.rotation.z = -0.14;
    g.add(letter);
    return g;
  }

  // Fallback textured crate (guaranteed zero untextured fallback!)
  const crateMat = pMat({ map: createWoodPlankTexture('#854D0E', '#422006', '#CA8A04') });
  addShadowMesh(g, new THREE.BoxGeometry(1.1, 1.1, 1.1), crateMat, 0, 0.55, 0);
  return g;
}

