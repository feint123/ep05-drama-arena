/**
 * SkeletalBeastAnimator — 全骨骼多关节 3D 神兽层次骨骼动画驱动器
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';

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
