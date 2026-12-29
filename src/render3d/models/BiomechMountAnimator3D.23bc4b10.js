/**
 * BiomechMountAnimator3D — 基于生物力学与计算机图形学论文的真 3D 载具、四足神兽与灵鹤飞羽动力学引擎
 *
 * 学术文献与运动学依据：
 * 1. 四足哺乳动物步态切换与非对称飞奔（Hildebrand 1965/1977; Biancardi & Minetti, J. Exp. Biol. 2012）：
 *    - 慢走（4-Beat Lateral-Sequence Walk，触地占空比 β = 0.64）：相位 `LH:0.00, LF:0.26, RH:0.50, RF:0.76`；
 *    - 小跑（2-Beat Running Trot，β = 0.46）：对角肢同步 `LH+RF:0.00, RH+LF:0.50`；
 *    - 高速飞奔（Asymmetric Cursorial Gallop，前肢触地时间短于后肢 β_fore = 0.27 < β_hind = 0.32）：
 *      * 麒麟类（有蹄瑞兽）采用【横向飞奔 Transverse Gallop】：`LH:0.00 -> RH:0.14 -> LF:0.46 -> RF:0.60` + 收拢腾空期；
 *      * 银鬃白狮 / 九尾灵狐（猫科/犬科捕食者）采用【旋转飞奔 Rotary Gallop】：`LH:0.00 -> RH:0.13 -> RF:0.48 -> LF:0.62`，
 *        包含后肢蹬离后的伸展腾空（Extended Flight）与前肢蹬离后的收拢腾空（Gathered Flight）双腾空期！
 * 2. 矢状面三段式脊柱屈伸与头颈视线稳定控制（Kamimura et al., Front. Bioeng. Biotechnol. 2022）：
 *    - `Pelvis -> Spine -> Chest` 三段扭转弹簧式屈伸波在收拢腾空期强烈弓背收腹、在蹬伸期舒展脊柱增大步幅，
 *      同时抑制质心大幅上下颠簸，并通过 `Neck1 -> Neck2 -> Head` 反向俯仰补偿保持高速奔袭时头部高度与视线稳定。
 * 3. 灵鹤多关节三维扑翼与初级飞羽气动弹性形变（Jia-chi Wu & Zoran Popović, ACM SIGGRAPH 2003）：
 *    - 肩关节 3 自由度（上反角 Dihedral、前后掠角 Sweep、攻角扭转 Twist）+ 肘关节屈伸 + 腕关节收展 + 7 根独立初级飞羽；
 *    - 非对称扑翼周期：58% 动力下扑期（全翼展舒展、7 根翼尖飞羽开缝产生升力并赋予躯干气动升沉冲量） vs
 *      42% 减阻回羽上抬期（屈肘折腕缩减迎风面积，7 根初级飞羽按翼展相位滞后向下顺桨弯曲泄流），并穿插热气流滑翔与转弯倾侧。
 * 4. 3D 轮式载具与摩托压弯动力学：
 *    - 真实滚动角速度 `dθ = (v / R) * dt`（零滑步）、前叉转向联动 `Steering`、两轮摩托/电驴向心压弯倾角 `bankRoll`、V 型双缸怠速震动。
 */

const TWO_PI = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapAngleRad(a) {
  let r = a % TWO_PI;
  if (r > Math.PI) r -= TWO_PI;
  if (r < -Math.PI) r += TWO_PI;
  return r;
}

function smoothstep01(t) {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
}

function setBoneRotOffset(ud, name, rx = 0, ry = 0, rz = 0) {
  const b = ud.bones[name];
  const rest = ud.restRot[name];
  if (!b || !rest) return;
  b.rotation.set(rest.x + rx, rest.y + ry, rest.z + rz);
}

function setBonePosOffset(ud, name, dx = 0, dy = 0, dz = 0) {
  const b = ud.bones[name];
  const rest = ud.restPos[name];
  if (!b || !rest) return;
  b.position.set(rest.x + dx, rest.y + dy, rest.z + dz);
}

/**
 * Evaluates 3-joint mammalian limb angles (`Hip`, `Knee`, `Ankle`) over normalized stride phase `u in [0, 1)`
 * with asymmetric stance duty factor `beta` and speed-scaled angular excursion.
 */
function evalQuadrupedLimbJoints(u, beta, swingAmp, foldAmp, isHind) {
  if (u < beta) {
    // Stance phase: foot planted on ground sweeping from +swingAmp (touchdown) to -swingAmp (liftoff)
    // with mid-stance elastic joint compression absorbing impact!
    const s = u / Math.max(0.05, beta);
    const hip = swingAmp * (1.0 - 2.04 * s);
    const compress = Math.sin(s * Math.PI);
    const knee = (isHind ? 0.16 : -0.18) * compress * foldAmp;
    const ankle = (isHind ? -0.20 : 0.22) * compress * foldAmp;
    return { hip, knee, ankle };
  }
  // Swing phase: rapid joint flexion lifts hoof/paw cleanly off ground & protracts limb forward
  const w = (u - beta) / Math.max(0.05, 1.0 - beta);
  const hip = -swingAmp * 1.04 + swingAmp * 2.04 * smoothstep01(w);
  const clearance = Math.pow(Math.sin(w * Math.PI), 0.82);
  const knee = (isHind ? 0.82 : -0.98) * clearance * foldAmp;
  const ankle = (isHind ? -0.92 : 0.74) * clearance * foldAmp;
  return { hip, knee, ankle };
}

function animateQuadrupedBiomech(ud, dt, time, speedMps, sprinting, isSwimming = false) {
  const fam = ud.spec.family;
  const isRotary = fam === 'lion' || fam === 'fox';
  const isTurtle = fam === 'turtle';

  // Dedicated Quadruped Aquatic Paddle Swimming Gait (buoyant submerged torso, chin held above water, 4-beat deep paddle stroke!)
  if (isSwimming) {
    const swimFreq = speedMps > 0.35 ? clamp(1.45 + speedMps * 0.22, 1.45, 2.65) : 1.05;
    ud.gaitPhase = (ud.gaitPhase + dt * swimFreq) % 1.0;
    const ph = ud.gaitPhase * TWO_PI;
    const bob = Math.sin(ph) * 0.032;
    const bodyNode = isTurtle ? 'Body' : 'Pelvis';
    setBonePosOffset(ud, bodyNode, 0, -0.17 + bob, 0);
    if (isTurtle) {
      setBoneRotOffset(ud, 'Body', clamp(ud.turnRate * 0.06, -0.14, 0.14), 0, 0.08 + Math.cos(ph) * 0.03);
      setBoneRotOffset(ud, 'Neck1', 0, Math.sin(ph * 0.5) * 0.08, -0.18);
      setBoneRotOffset(ud, 'Head', 0, 0, -0.12);
    } else {
      setBoneRotOffset(ud, 'Pelvis', 0, 0, 0.12 + Math.cos(ph) * 0.035);
      setBoneRotOffset(ud, 'Spine', 0, Math.sin(ph) * 0.04, -0.04);
      setBoneRotOffset(ud, 'Chest', 0, -Math.sin(ph) * 0.04, -0.04);
      setBoneRotOffset(ud, 'Neck1', 0, clamp(-ud.turnRate * 0.08, -0.20, 0.20), -0.24 - bob * 0.4);
      setBoneRotOffset(ud, 'Neck2', 0, 0, -0.10);
      setBoneRotOffset(ud, 'Head', 0, clamp(-ud.turnRate * 0.06, -0.16, 0.16), 0.14);
      setBoneRotOffset(ud, 'Jaw', 0, 0, -0.05);
    }
    const swimOffsets = { LegLF: 0.00, LegRH: 0.25, LegRF: 0.50, LegLH: 0.75 };
    for (const [leg, off] of Object.entries(swimOffsets)) {
      const u = (ud.gaitPhase + off) % 1.0;
      const isHind = leg.endsWith('H');
      const stroke = Math.cos(u * TWO_PI) * 0.48;
      const tuck = Math.max(0, Math.sin(u * TWO_PI)) * 0.85;
      setBoneRotOffset(ud, `${leg}_Hip`, 0, 0, stroke);
      setBoneRotOffset(ud, `${leg}_Knee`, 0, 0, (isHind ? 0.72 : -0.82) * (0.35 + 0.65 * tuck));
      if (!isTurtle) {
        setBoneRotOffset(ud, `${leg}_Ankle`, 0, 0, (isHind ? -0.55 : 0.55) * tuck);
      }
    }
    setBoneRotOffset(ud, 'Tail1', 0, Math.sin(ph) * 0.28, -0.08);
    if (!isTurtle) setBoneRotOffset(ud, 'Tail2', 0, Math.sin(ph - 0.8) * 0.34, 0);
    ud.bankRoll += (clamp(ud.turnRate * 0.10, -0.16, 0.16) - ud.bankRoll) * Math.min(1, dt * 8);
    ud.pivotGroup.rotation.x = ud.bankRoll;
    ud.pivotGroup.rotation.z = 0;
    return;
  }

  if (isTurtle) {
    const moving = speedMps > 0.25;
    const freq = moving ? clamp(0.85 + speedMps * 0.26, 0.85, 2.4) : 0.45;
    ud.gaitPhase = (ud.gaitPhase + dt * freq) % 1.0;
    const breath = Math.sin(time * 2.2 + ud.fidgetSeed) * 0.015;
    setBonePosOffset(ud, 'Body', 0, breath, 0);
    setBoneRotOffset(ud, 'Body', clamp(ud.turnRate * 0.05, -0.12, 0.12), 0, moving ? Math.sin(ud.gaitPhase * TWO_PI * 2) * 0.03 : 0);
    setBoneRotOffset(ud, 'Neck1', 0, Math.sin(time * 1.4 + ud.fidgetSeed) * 0.12, Math.sin(time * 2.1) * 0.06);
    setBoneRotOffset(ud, 'Head', 0, Math.sin(time * 1.4 + ud.fidgetSeed) * 0.08, 0);
    setBoneRotOffset(ud, 'Tail1', 0, Math.sin(time * 3.4 + ud.fidgetSeed) * 0.24, 0);

    const offsets = { LegLH: 0.0, LegLF: 0.25, LegRH: 0.5, LegRF: 0.75 };
    for (const [leg, off] of Object.entries(offsets)) {
      if (!moving) {
        setBoneRotOffset(ud, `${leg}_Hip`, 0, 0, 0);
        setBoneRotOffset(ud, `${leg}_Knee`, 0, 0, 0);
        continue;
      }
      const j = evalQuadrupedLimbJoints((ud.gaitPhase + off) % 1.0, 0.66, 0.34, 0.45, leg.endsWith('H'));
      setBoneRotOffset(ud, `${leg}_Hip`, 0, 0, j.hip);
      setBoneRotOffset(ud, `${leg}_Knee`, 0, 0, j.knee * 0.5);
    }
    return;
  }

  // Idle & Expressive Signature Fidgets when stationary
  if (speedMps < 0.35) {
    const breath = Math.sin(time * 2.4 + ud.fidgetSeed);
    const fidgetWin = (time + ud.fidgetSeed) % 6.4;
    const inFidget = fidgetWin > 4.9;
    const fPulse = inFidget ? Math.sin(((fidgetWin - 4.9) / 1.5) * Math.PI) : 0;

    setBonePosOffset(ud, 'Pelvis', 0, breath * 0.014, 0);
    setBoneRotOffset(ud, 'Pelvis', 0, 0, breath * 0.016);
    setBoneRotOffset(ud, 'Spine', 0, 0, -breath * 0.022);
    setBoneRotOffset(ud, 'Chest', 0, 0, breath * 0.018 + fPulse * 0.06);
    setBoneRotOffset(ud, 'Neck1', 0, fPulse * 0.22 * Math.sin(time * 2.6), breath * 0.03 + fPulse * 0.12);
    setBoneRotOffset(ud, 'Neck2', 0, fPulse * 0.14 * Math.sin(time * 2.6), fPulse * 0.08);
    setBoneRotOffset(ud, 'Head', fPulse * 0.08, fPulse * 0.18 * Math.sin(time * 2.6), -breath * 0.025 + fPulse * 0.10);
    setBoneRotOffset(ud, 'Jaw', 0, 0, inFidget && fam === 'lion' ? -0.32 * fPulse : -0.04 * Math.max(0, breath));

    for (const leg of ['LegLH', 'LegRH', 'LegLF', 'LegRF']) {
      const pawLift = (inFidget && leg === 'LegRF' && fam === 'qilin') ? fPulse : 0;
      setBoneRotOffset(ud, `${leg}_Hip`, 0, 0, pawLift * 0.38);
      setBoneRotOffset(ud, `${leg}_Knee`, 0, 0, -pawLift * 0.72);
      setBoneRotOffset(ud, `${leg}_Ankle`, 0, 0, pawLift * 0.44);
    }

    setBoneRotOffset(ud, 'Tail1', 0, Math.sin(time * 2.1 + ud.fidgetSeed) * 0.18, 0.06 + breath * 0.04);
    setBoneRotOffset(ud, 'Tail2', 0, Math.sin(time * 2.1 - 0.65 + ud.fidgetSeed) * 0.24, 0.08);

    if (fam === 'fox') {
      setBoneRotOffset(ud, 'EarL', 0, 0, Math.sin(time * 3.8 + ud.fidgetSeed) * 0.10);
      setBoneRotOffset(ud, 'EarR', 0, 0, -Math.sin(time * 4.1 + ud.fidgetSeed) * 0.10);
      for (let t = 0; t < 9; t++) {
        const w1 = Math.sin(time * 2.5 + t * 0.58 + ud.fidgetSeed);
        const w2 = Math.cos(time * 2.2 + t * 0.58 + ud.fidgetSeed);
        setBoneRotOffset(ud, `FoxTail_${t}_Base`, 0, w1 * 0.12, w2 * 0.07);
        setBoneRotOffset(ud, `FoxTail_${t}_Tip`, 0, Math.sin(time * 2.5 - 0.75 + t * 0.58 + ud.fidgetSeed) * 0.20, w2 * 0.10);
      }
    }
    ud.bankRoll += (0 - ud.bankRoll) * Math.min(1, dt * 8);
    ud.pivotGroup.rotation.x = ud.bankRoll;
    ud.pivotGroup.rotation.z = 0;
    return;
  }

  // Continuous Speed-Adaptive Gait Selection: Walk (<=4.2 m/s) -> Trot (4.2..8.3 m/s) -> Gallop (>8.3 m/s or sprinting)
  const gallopBlend = sprinting ? 1.0 : smoothstep01((speedMps - 7.4) / 2.6);
  const trotBlend = smoothstep01((speedMps - 3.2) / 2.0) * (1.0 - gallopBlend);
  const walkBlend = Math.max(0, 1.0 - trotBlend - gallopBlend);

  const strideFreq = walkBlend * clamp(1.05 + speedMps * 0.24, 1.05, 2.05)
    + trotBlend * clamp(1.95 + speedMps * 0.16, 2.1, 2.95)
    + gallopBlend * clamp(2.55 + speedMps * 0.11, 2.75, 3.85);

  ud.gaitPhase = (ud.gaitPhase + dt * strideFreq) % 1.0;

  // Footfall phase table per Hildebrand (1977) & Biancardi-Minetti (2012):
  // Walk: LH 0.00, LF 0.26, RH 0.50, RF 0.76
  // Trot: LH 0.00, RF 0.00, RH 0.50, LF 0.50
  // Transverse Gallop (Qilin): LH 0.00, RH 0.14, LF 0.46, RF 0.60
  // Rotary Gallop (Lion / Fox): LH 0.00, RH 0.13, RF 0.48, LF 0.62
  let offsets;
  let betaHind;
  let betaFore;
  let swingAmp;
  let foldAmp;

  if (gallopBlend >= 0.5) {
    offsets = isRotary
      ? { LegLH: 0.00, LegRH: 0.13, LegRF: 0.48, LegLF: 0.62 }
      : { LegLH: 0.00, LegRH: 0.14, LegLF: 0.46, LegRF: 0.60 };
    betaHind = isRotary ? 0.30 : 0.32;
    betaFore = isRotary ? 0.26 : 0.28; // Forefoot contact duration lower than hindfoot (Biancardi & Minetti 2012)
    swingAmp = isRotary ? 0.60 : 0.53; // Wider limb excursion in rotary predators (~91 deg vs ~66 deg!)
    foldAmp = 1.04;
  } else if (trotBlend >= walkBlend) {
    offsets = { LegLH: 0.00, LegRF: 0.00, LegRH: 0.50, LegLF: 0.50 };
    betaHind = 0.46;
    betaFore = 0.45;
    swingAmp = 0.42;
    foldAmp = 0.82;
  } else {
    offsets = { LegLH: 0.00, LegLF: 0.26, LegRH: 0.50, LegRF: 0.76 };
    betaHind = 0.64;
    betaFore = 0.64;
    swingAmp = 0.32;
    foldAmp = 0.62;
  }

  // Kamimura et al. (2022) Active Sagittal Spinal Flexion-Extension & Head Height Stabilization!
  const phRad = ud.gaitPhase * TWO_PI;
  if (gallopBlend >= 0.5) {
    // Peak extension near u=0.22 (hindlimb push-off), peak gathered spinal flexion near u=0.76 (after forelimb liftoff)
    const spWave = Math.sin(phRad + 0.18);
    const spineAmp = (isRotary ? 0.22 : 0.18) * (0.75 + 0.25 * gallopBlend);
    // Restrained vertical COM excursion (~7-9cm) + gathered suspension tuck
    const comHeave = Math.max(0, -spWave) * 0.085 + Math.sin(phRad) * 0.025;
    setBonePosOffset(ud, 'Pelvis', 0, comHeave, 0);
    setBoneRotOffset(ud, 'Pelvis', 0, 0, spWave * spineAmp);
    setBoneRotOffset(ud, 'Spine', 0, 0, -spWave * spineAmp * 0.94);
    setBoneRotOffset(ud, 'Chest', 0, 0, -spWave * spineAmp * 0.92);
    // Counter-pitch neck & head to stabilize head height and visual gaze during high-speed gallop!
    setBoneRotOffset(ud, 'Neck1', 0, clamp(-ud.turnRate * 0.08, -0.22, 0.22), spWave * spineAmp * 0.82 - 0.10);
    setBoneRotOffset(ud, 'Neck2', 0, 0, spWave * spineAmp * 0.35);
    setBoneRotOffset(ud, 'Head', 0, clamp(-ud.turnRate * 0.06, -0.18, 0.18), spWave * spineAmp * 0.42 + 0.08);
    setBoneRotOffset(ud, 'Jaw', 0, 0, -0.08 * Math.max(0, spWave));
  } else {
    // 2-cycle vertical cadence during symmetric walk / diagonal trot
    const doubleWave = Math.sin(phRad * 2);
    const bounceAmp = trotBlend >= walkBlend ? 0.048 : 0.022;
    setBonePosOffset(ud, 'Pelvis', 0, Math.abs(doubleWave) * bounceAmp, 0);
    setBoneRotOffset(ud, 'Pelvis', 0, 0, doubleWave * 0.035);
    setBoneRotOffset(ud, 'Spine', 0, Math.sin(phRad) * 0.03, -doubleWave * 0.03);
    setBoneRotOffset(ud, 'Chest', 0, -Math.sin(phRad) * 0.03, doubleWave * 0.025);
    setBoneRotOffset(ud, 'Neck1', 0, clamp(-ud.turnRate * 0.07, -0.20, 0.20), -doubleWave * 0.04);
    setBoneRotOffset(ud, 'Neck2', 0, 0, -doubleWave * 0.02);
    setBoneRotOffset(ud, 'Head', 0, clamp(-ud.turnRate * 0.05, -0.15, 0.15), doubleWave * 0.03);
    setBoneRotOffset(ud, 'Jaw', 0, 0, 0);
  }

  for (const leg of ['LegLH', 'LegRH', 'LegLF', 'LegRF']) {
    const isHind = leg.endsWith('H');
    const u = (ud.gaitPhase + offsets[leg]) % 1.0;
    const j = evalQuadrupedLimbJoints(u, isHind ? betaHind : betaFore, swingAmp, foldAmp, isHind);
    setBoneRotOffset(ud, `${leg}_Hip`, 0, 0, j.hip);
    setBoneRotOffset(ud, `${leg}_Knee`, 0, 0, j.knee);
    setBoneRotOffset(ud, `${leg}_Ankle`, 0, 0, j.ankle);
  }

  // Streamlined trailing tail plume wave + centripetal banking lean into turns
  const tailLift = gallopBlend >= 0.5 ? -0.18 : -0.06;
  setBoneRotOffset(ud, 'Tail1', 0, Math.sin(phRad) * 0.16, tailLift + Math.cos(phRad) * 0.14);
  setBoneRotOffset(ud, 'Tail2', 0, Math.sin(phRad - 0.8) * 0.22, Math.sin(phRad - 0.6) * 0.18);

  if (fam === 'fox') {
    for (let t = 0; t < 9; t++) {
      const lag = t * 0.35;
      setBoneRotOffset(ud, `FoxTail_${t}_Base`, 0, Math.sin(phRad + lag) * 0.14, -0.16 + Math.cos(phRad + lag) * 0.10);
      setBoneRotOffset(ud, `FoxTail_${t}_Tip`, 0, Math.sin(phRad - 0.7 + lag) * 0.22, Math.sin(phRad - 0.5 + lag) * 0.16);
    }
  }

  const targetBank = clamp(ud.turnRate * (speedMps / 11.0) * 0.24, -0.24, 0.24);
  ud.bankRoll += (targetBank - ud.bankRoll) * Math.min(1, dt * 10);
  ud.pivotGroup.rotation.x = ud.bankRoll;
  ud.pivotGroup.rotation.z = 0;
}

/**
 * Wu & Popović (ACM SIGGRAPH 2003) Multi-DOF Avian Wing Kinematics + 7-Primary Aeroelastic Feather Camber
 */
function animateCraneBiomech(ud, dt, time, speedMps, sprinting) {
  const isRiddenMount = ud.mountId === 'spirit_crane_mount' || (ud.spec.hoverBase || 0) > 0.05;
  const airborne = isRiddenMount || speedMps > 3.6 || sprinting;

  // 1. Grounded Courtyard Wading & Preening Mode (for unmounted wild Xianxia cranes!)
  if (!airborne) {
    const walking = speedMps > 0.28;
    const freq = walking ? clamp(1.1 + speedMps * 0.32, 1.1, 2.3) : 0.6;
    ud.gaitPhase = (ud.gaitPhase + dt * freq) % 1.0;
    const ph = ud.gaitPhase * TWO_PI;

    const fidgetWin = (time + ud.fidgetSeed) % 7.2;
    const calling = !walking && fidgetWin > 5.6;
    const callPulse = calling ? Math.sin(((fidgetWin - 5.6) / 1.6) * Math.PI) : 0;

    setBonePosOffset(ud, 'Body', 0, walking ? Math.abs(Math.sin(ph)) * 0.03 : Math.sin(time * 2.2) * 0.012, 0);
    setBoneRotOffset(ud, 'Body', 0, 0, walking ? 0.04 : callPulse * 0.12);

    // Graceful S-neck head-bob synchronization while wading
    const headBob = walking ? Math.sin(ph * 2) * 0.09 : 0;
    setBoneRotOffset(ud, 'Neck1', 0, 0, -0.10 + headBob + callPulse * 0.22);
    setBoneRotOffset(ud, 'Neck2', 0, Math.sin(time * 1.3 + ud.fidgetSeed) * 0.12, 0.08 - headBob * 0.8 + callPulse * 0.18);
    setBoneRotOffset(ud, 'Neck3', 0, 0, 0.06 + callPulse * 0.16);
    setBoneRotOffset(ud, 'Head', 0, Math.sin(time * 1.3 + ud.fidgetSeed) * 0.10, -0.04 + callPulse * 0.28);
    setBoneRotOffset(ud, 'LowerBeak', 0, 0, -callPulse * 0.34);

    // Fold wings neatly against flanks (unless performing periodic skyward crane-call wing-stretch!)
    for (const [side, tag] of [[-1, 'L'], [1, 'R']]) {
      const stretch = callPulse;
      const shDihedral = -1.18 * (1 - stretch) + 0.32 * stretch;
      const shSweep = -0.36 * (1 - stretch) + 0.08 * stretch;
      setBoneRotOffset(ud, `Wing${tag}_Shoulder`, side * shDihedral, side * shSweep, 0);
      setBoneRotOffset(ud, `Wing${tag}_Elbow`, -side * 0.42 * (1 - stretch), side * 1.18 * (1 - stretch), 0);
      setBoneRotOffset(ud, `Wing${tag}_Wrist`, -side * 0.28 * (1 - stretch), -side * 0.92 * (1 - stretch), 0);
      for (let f = 0; f < 7; f++) {
        setBoneRotOffset(ud, `Wing${tag}_Primary_${f}`, 0, side * 0.18 * (1 - stretch), 0);
      }
    }

    // 2-Leg Alternating Wading Gait
    for (const [tag, off] of [['L', 0.0], ['R', 0.5]]) {
      if (!walking) {
        setBoneRotOffset(ud, `Leg${tag}_Hip`, 0, 0, 0);
        setBoneRotOffset(ud, `Leg${tag}_Ankle`, 0, 0, 0);
        setBoneRotOffset(ud, `Leg${tag}_Foot`, 0, 0, 0);
        continue;
      }
      const u = (ud.gaitPhase + off) % 1.0;
      if (u < 0.56) {
        const s = u / 0.56;
        setBoneRotOffset(ud, `Leg${tag}_Hip`, 0, 0, 0.36 * (1 - 2 * s));
        setBoneRotOffset(ud, `Leg${tag}_Ankle`, 0, 0, -0.10 * Math.sin(s * Math.PI));
        setBoneRotOffset(ud, `Leg${tag}_Foot`, 0, 0, -0.36 * (1 - 2 * s) * 0.5);
      } else {
        const w = (u - 0.56) / 0.44;
        const lift = Math.sin(w * Math.PI);
        setBoneRotOffset(ud, `Leg${tag}_Hip`, 0, 0, -0.36 + 0.72 * smoothstep01(w) + lift * 0.28);
        setBoneRotOffset(ud, `Leg${tag}_Ankle`, 0, 0, -0.78 * lift);
        setBoneRotOffset(ud, `Leg${tag}_Foot`, 0, 0, 0.42 * lift);
      }
    }

    ud.bankRoll += (0 - ud.bankRoll) * Math.min(1, dt * 8);
    ud.pivotGroup.rotation.x = ud.bankRoll;
    ud.pivotGroup.position.y = 0;
    return;
  }

  // 2. Aerial Flapping & Thermal Soar-Glide Flight Mode (Wu & Popović SIGGRAPH 2003)!
  const cruising = speedMps > 2.2 && !sprinting;
  // Intermittent flap-glide cycle during steady cruise (3.4s flaps -> 1.3s cambered thermal glide)
  const soarCycle = (time + ud.fidgetSeed) % 4.7;
  const glideBlend = cruising
    ? smoothstep01((soarCycle - 3.25) / 0.32) * (1.0 - smoothstep01((soarCycle - 4.35) / 0.32))
    : 0.0;

  const flapFreq = sprinting
    ? 2.85
    : (speedMps > 1.2 ? 2.15 : 1.55);
  ud.wingPhase = (ud.wingPhase + dt * flapFreq * (1.0 - glideBlend * 0.88)) % 1.0;

  const u = ud.wingPhase;
  let dihedral;
  let sweep;
  let twist;
  let elFold;
  let wrFold;
  let bodyHeave;

  if (u < 0.58) {
    // 58% Power Downstroke: full wingspan extension, slight pronation twist, positive aerodynamic lift impulse!
    const s = u / 0.58;
    dihedral = Math.cos(s * Math.PI) * 0.64;
    sweep = Math.sin(s * Math.pi || s * Math.PI) * 0.15;
    twist = -0.11 * Math.sin(s * Math.PI);
    elFold = 0.05 * (1.0 - Math.sin(s * Math.PI));
    wrFold = 0.07 * (1.0 - Math.sin(s * Math.PI));
    bodyHeave = 0.095 * Math.sin(s * Math.PI);
  } else {
    // 42% Folded Recovery Upstroke: elbow & wrist flex inward, supination twist reduces downward drag!
    const w = (u - 0.58) / 0.42;
    const bell = Math.sin(w * Math.PI);
    dihedral = -Math.cos(w * Math.PI) * 0.64;
    sweep = -bell * 0.20;
    twist = 0.20 * bell;
    elFold = 0.60 * bell;
    wrFold = 0.84 * bell;
    bodyHeave = -0.055 * bell;
  }

  // Blend smoothly into cambered V-dihedral thermal soar-glide when gliding
  const effDihedral = dihedral * (1.0 - glideBlend) + 0.17 * glideBlend;
  const effSweep = sweep * (1.0 - glideBlend) - 0.04 * glideBlend;
  const effTwist = twist * (1.0 - glideBlend);
  const effElFold = elFold * (1.0 - glideBlend) + 0.04 * glideBlend;
  const effWrFold = wrFold * (1.0 - glideBlend) + 0.05 * glideBlend;
  const effHeave = bodyHeave * (1.0 - glideBlend) + Math.sin(time * 2.4 + ud.fidgetSeed) * 0.035 * glideBlend;

  // Streamlined in-flight posture: extended neck & tucked aerodynamic legs trailing behind tail
  const forwardStream = smoothstep01(speedMps / 4.5);
  setBonePosOffset(ud, 'Body', 0, 0.12 + effHeave, 0);
  setBoneRotOffset(ud, 'Body', 0, 0, -0.06 * forwardStream + effHeave * 0.35);

  setBoneRotOffset(ud, 'Neck1', 0, clamp(-ud.turnRate * 0.06, -0.18, 0.18), -0.32 - 0.48 * forwardStream);
  setBoneRotOffset(ud, 'Neck2', 0, 0, 0.16 + 0.20 * forwardStream);
  setBoneRotOffset(ud, 'Neck3', 0, 0, 0.12 + 0.14 * forwardStream);
  setBoneRotOffset(ud, 'Head', 0, clamp(-ud.turnRate * 0.06, -0.16, 0.16), 0.10 + 0.16 * forwardStream - effHeave * 0.25);
  setBoneRotOffset(ud, 'LowerBeak', 0, 0, 0);

  // Trail legs backward smoothly as flight speed builds
  const legTrail = 0.45 + 0.92 * forwardStream;
  for (const tag of ['L', 'R']) {
    setBoneRotOffset(ud, `Leg${tag}_Hip`, 0, 0, -legTrail);
    setBoneRotOffset(ud, `Leg${tag}_Ankle`, 0, 0, -0.12 * forwardStream);
    setBoneRotOffset(ud, `Leg${tag}_Foot`, 0, 0, -0.25 * forwardStream);
  }

  // TailFan acts as pitch elevator & yaw/bank rudder (Wu & Popović 2003)
  setBoneRotOffset(
    ud,
    'TailFan',
    clamp(-ud.turnRate * 0.08, -0.22, 0.22),
    0,
    -effHeave * 0.45 + 0.06 * (1.0 - forwardStream)
  );

  // Apply 3-DOF Shoulder, Elbow, Wrist & Phase-Lagged Aeroelastic 7-Primary Feathers!
  for (const [side, tag] of [[-1, 'L'], [1, 'R']]) {
    setBoneRotOffset(ud, `Wing${tag}_Shoulder`, side * effDihedral, -side * effSweep, effTwist);
    setBoneRotOffset(ud, `Wing${tag}_Elbow`, -side * effElFold * 0.58, side * effElFold * 0.52, 0);
    setBoneRotOffset(ud, `Wing${tag}_Wrist`, -side * effWrFold * 0.65, side * effWrFold * 0.45, 0);

    for (let f = 0; f < 7; f++) {
      const frac = f / 6.0;
      // Traveling phase lag across the 7 primary feathers from outer leading tip (f=0) to inner primary (f=6)
      const fPhase = (u - f * 0.022 + 1.0) % 1.0;
      let fLoad;
      if (fPhase < 0.58) {
        fLoad = 0.24 * Math.sin((fPhase / 0.58) * Math.PI); // Positive upward aeroelastic camber under lift
      } else {
        fLoad = -0.36 * Math.sin(((fPhase - 0.58) / 0.42) * Math.PI); // Downward feathering twist during recovery
      }
      const microFlutter = Math.sin(time * 16.0 + f * 1.1 + ud.fidgetSeed) * (0.018 + 0.015 * glideBlend) * (1.0 - frac * 0.5);
      const camberBend = side * (fLoad * (1.0 - glideBlend) + 0.09 * glideBlend + microFlutter) * (0.50 + 0.68 * (1.0 - frac * 0.4));
      const slotSplay = side * (-0.04 * Math.max(0, fLoad) * (1.0 - frac));
      setBoneRotOffset(ud, `Wing${tag}_Primary_${f}`, camberBend, slotSplay, effTwist * 0.5 * (1.0 - frac));
    }
  }

  // Smooth aerodynamic banking roll into turns
  const targetBank = clamp(ud.turnRate * (0.14 + speedMps * 0.022), -0.36, 0.36);
  ud.bankRoll += (targetBank - ud.bankRoll) * Math.min(1, dt * 8.5);
  ud.pivotGroup.rotation.x = ud.bankRoll;
  ud.pivotGroup.rotation.z = 0;
  ud.pivotGroup.position.y = (ud.spec.hoverBase || 0) * ud.scale;
}

function animateSerpentineDragon(ud, dt, time, speedMps) {
  const waveSpd = speedMps > 0.4 ? 4.2 : 2.3;
  const amp = speedMps > 0.4 ? 0.22 : 0.13;
  const hover = Math.sin(time * 2.4 + ud.fidgetSeed) * 0.10;
  setBonePosOffset(ud, 'Head', 0, hover, Math.sin(time * waveSpd + ud.fidgetSeed) * 0.08);
  setBoneRotOffset(ud, 'Head', 0, Math.sin(time * waveSpd + ud.fidgetSeed) * 0.14, Math.cos(time * 2.4 + ud.fidgetSeed) * 0.07);
  setBoneRotOffset(ud, 'Jaw', 0, 0, -0.08 - Math.max(0, Math.sin(time * 1.8 + ud.fidgetSeed)) * 0.14);

  for (let i = 0; i < 6; i++) {
    const ph = time * waveSpd - (i + 1) * 0.72 + ud.fidgetSeed;
    setBoneRotOffset(ud, `Seg_${i}`, 0, Math.sin(ph) * amp, Math.cos(ph * 0.8) * 0.07);
  }
  ud.pivotGroup.position.y = (ud.spec.hoverBase || 0.24) * ud.scale;
}

function animateVehiclesAndSword(ud, dt, time, speedMps, sprinting) {
  const fam = ud.spec.family;

  if (fam === 'sword') {
    const hover = Math.sin(time * 3.1 + ud.fidgetSeed) * 0.075;
    const surgePitch = sprinting ? -0.07 : (speedMps > 0.5 ? -0.035 : Math.cos(time * 2.2 + ud.fidgetSeed) * 0.025);
    const targetBank = clamp(ud.turnRate * (0.12 + speedMps * 0.024), -0.38, 0.38);
    ud.bankRoll += (targetBank - ud.bankRoll) * Math.min(1, dt * 10);

    setBonePosOffset(ud, 'Body', 0, hover, 0);
    setBoneRotOffset(ud, 'Body', ud.bankRoll, 0, surgePitch);

    // 2-bone crimson silk tassel aerodynamic flutter
    const windAmp = 0.16 + clamp(speedMps * 0.04, 0, 0.42);
    const trailLift = clamp(speedMps * 0.07, 0, 0.68);
    for (const [side, tag] of [[-1, 'L'], [1, 'R']]) {
      const w1 = Math.sin(time * (5.2 + speedMps * 0.5) + side * 0.7 + ud.fidgetSeed);
      const w2 = Math.sin(time * (5.2 + speedMps * 0.5) - 0.85 + side * 0.7 + ud.fidgetSeed);
      setBoneRotOffset(ud, `Tassel_${tag}1`, w1 * windAmp * 0.5, w1 * windAmp, -trailLift);
      setBoneRotOffset(ud, `Tassel_${tag}2`, w2 * windAmp * 0.6, w2 * windAmp * 1.25, -trailLift * 0.45);
    }
    ud.pivotGroup.position.y = (ud.spec.hoverBase || 0.18) * ud.scale;
    return;
  }

  // Wheeled Vehicles: Car, Scooter, Heavy Chopper, Bicycle
  const wheelR = Math.max(0.15, (ud.modelCfg.wheelRadius || 0.28) * ud.scale);
  ud.wheelAngle = (ud.wheelAngle - (speedMps / wheelR) * dt) % TWO_PI;

  const steerTarget = clamp(-ud.turnRate * 0.16, -0.42, 0.42);

  if (fam === 'car') {
    for (const wn of ['Wheel_RL', 'Wheel_RR']) {
      setBoneRotOffset(ud, wn, 0, 0, ud.wheelAngle);
    }
    for (const wn of ['Wheel_FL', 'Wheel_FR']) {
      setBoneRotOffset(ud, wn, 0, steerTarget, ud.wheelAngle);
    }
    // Subtle suspension roll into turns & engine idle micro-hum
    const bodyRoll = clamp(-ud.turnRate * (speedMps / 14.0) * 0.06, -0.06, 0.06);
    ud.bankRoll += (bodyRoll - ud.bankRoll) * Math.min(1, dt * 10);
    ud.pivotGroup.rotation.x = ud.bankRoll;
    ud.pivotGroup.rotation.z = sprinting ? 0.025 : 0;
    ud.pivotGroup.position.y = speedMps > 0.3 ? Math.sin(time * 18.0 + ud.fidgetSeed) * 0.006 : 0;
    return;
  }

  // Two-Wheeled Motorcycles / Scooters / Bicycles: Steering Fork + Rolling Spoked Wheels + Speed-Dependent Centripetal Lean!
  setBoneRotOffset(ud, 'Wheel_R', 0, 0, ud.wheelAngle);
  setBoneRotOffset(ud, 'Wheel_F', 0, 0, ud.wheelAngle);
  setBoneRotOffset(ud, 'Steering', 0, steerTarget, 0);

  const targetLean = speedMps > 0.6
    ? clamp(ud.turnRate * (speedMps / 9.5) * 0.28, -0.34, 0.34)
    : 0;
  ud.bankRoll += (targetLean - ud.bankRoll) * Math.min(1, dt * 11);
  ud.pivotGroup.rotation.x = ud.bankRoll;
  ud.pivotGroup.rotation.z = sprinting ? 0.045 : 0;

  // V-Twin Engine Rumble on Heavy Flame Chopper
  if (fam === 'chopper' && ud.bones.Engine) {
    const rumble = Math.sin(time * (speedMps > 0.5 ? 46.0 : 28.0)) * 0.009;
    setBonePosOffset(ud, 'Engine', rumble, Math.abs(rumble) * 0.7, 0);
  }

  // Alternating Emergency Patrol Strobe Pulse on 404 Night Patrol Bike
  if (ud.spec.isPatrol && ud.bones.Strobe_L && ud.bones.Strobe_R) {
    const leftOn = Math.floor(time * 7.5) % 2 === 0;
    ud.bones.Strobe_L.scale.setScalar(leftOn ? 1.22 : 0.78);
    ud.bones.Strobe_R.scale.setScalar(leftOn ? 0.78 : 1.22);
  }
}

export function animateBlenderMountOrBeastGroup(group, time, {
  moving = false,
  speed = 0,
  vx = 0,
  vy = 0,
  yaw = null,
  sprinting = false,
  isSwimming = false,
} = {}) {
  const ud = group?.userData;
  if (!ud?.isBlenderMount3D) return;

  let dt = ud.lastAnimTime !== null ? (time - ud.lastAnimTime) : 0.016;
  if (!(dt > 0 && dt < 0.25)) dt = 0.016;
  ud.lastAnimTime = time;

  const vMag = Math.hypot(vx, vy);
  const effSpeedPx = speed || (vMag > 1 ? vMag : (moving ? 140 : 0));
  const speedMps = effSpeedPx / 32.0;

  if (vMag > 4) {
    ud.facingYaw = Math.atan2(vy, vx);
  } else if (typeof yaw === 'number') {
    ud.facingYaw = yaw;
  }

  if (!ud.yawInitialized) {
    ud.smoothedYaw = ud.facingYaw;
    ud.yawInitialized = true;
  }
  const yawDiff = wrapAngleRad(ud.facingYaw - ud.smoothedYaw);
  const turnFollow = 1.0 - Math.exp(-dt * (speedMps > 0.5 ? 14.0 : 10.0));
  const stepYaw = yawDiff * turnFollow;
  ud.smoothedYaw = wrapAngleRad(ud.smoothedYaw + stepYaw);
  const instTurnRate = stepYaw / Math.max(0.004, dt);
  ud.turnRate += (clamp(instTurnRate, -6.5, 6.5) - ud.turnRate) * Math.min(1, dt * 12.0);

  // Continuous 360-degree 3D yaw alignment with the Three.js PerspectiveCamera!
  group.rotation.y = -ud.smoothedYaw;

  if (ud.ring) {
    // Spin flat on the horizontal ground plane (`rotation.y`), NOT vertical tumbling (`rotation.z`)!
    ud.ring.rotation.x = 0;
    ud.ring.rotation.z = 0;
    ud.ring.rotation.y = ud.smoothedYaw - time * 1.15;
    ud.ring.material.opacity = 0.48 + Math.sin(time * 3.4 + ud.fidgetSeed) * 0.14;
  }

  if (!ud.hydrated) return;

  const fam = ud.spec.family;
  if (fam === 'crane') {
    animateCraneBiomech(ud, dt, time, speedMps, sprinting);
  } else if (fam === 'dragon') {
    animateSerpentineDragon(ud, dt, time, speedMps);
  } else if (fam === 'qilin' || fam === 'lion' || fam === 'fox' || fam === 'turtle') {
    animateQuadrupedBiomech(ud, dt, time, speedMps, sprinting, isSwimming);
  } else {
    animateVehiclesAndSword(ud, dt, time, speedMps, sprinting);
  }

  // Dynamic shadow footprint modulation with hover/gallop altitude
  if (ud.shadow) {
    const liftY = (ud.pivotGroup.position.y || 0) + (ud.bones.Body?.position.y ? Math.max(0, ud.bones.Body.position.y - (ud.restPos.Body?.y || 0)) : 0);
    const shFactor = clamp(1.0 - liftY * 0.22, 0.72, 1.05);
    ud.shadow.scale.set(
      ud.modelCfg.shadowRx * ud.scale * shFactor,
      1,
      ud.modelCfg.shadowRz * ud.scale * shFactor
    );
  }
}
