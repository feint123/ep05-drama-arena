/**
 * FinaleCinematicDirector — V32 电影级三维运镜演出导演（GTA5 卫星切场 + 关底 Boss 慢镜处决 + 主角阵亡 NG 航拍拉升）
 *
 * 三大高能 3D 实时运镜模块：
 * 1. GTA5 切换主角式卫星三级俯冲落位 (`gta_descent`)：
 *    承接开始界面 `LobbyStage3D` 的三级高空云层拉升，在目标 160m×112m 真 3D 大世界 `108m` 高空 `82°` 卫星俯视下
 *    横向掠过街区锁定主角坐标，随后伴随三声重低音快门轰鸣（108m -> 64m -> 38m -> 24.4m）穿云俯冲并平滑压回 45° 游戏镜头！
 * 2. 打败关底 Boss / 杀青绝杀三段式 3D 演出 (`boss_victory`)：
 *    - 第一拍（致命定格推镜）：0.04x 子弹时间 + 荷兰角倾斜（Dutch Roll -4.5°）低机位急推聚焦主角与濒死 Boss；
 *    - 第二拍（135° 环绕慢镜连环爆裂）：保留濒死 Boss 3D 实体硬直颤抖，镜头绕 Boss 旋转 135° 同时连续炸开 3D 像素火球与天雷，最终超新星碎裂；
 *    - 第三拍（金光聚光灯杀青定格）：镜头摇升回主角胜利姿态，金光洒下并弹出 2.35:1 银幕杀青印章！
 * 3. 主角阵亡 / 导演喊卡 NG 慢镜螺旋航拍 (`player_defeat`)：
 *    - 第一拍（致命重创定格）：0.05x 慢镜急推 + 猩红暗角震颤；
 *    - 第二拍（黑色电影式上帝视角螺旋拉升）：主角单膝/倒地，3D 摄像机缓慢盘旋上升至 54m 高空俯视（冷色追光打在孤身倒地的主角身上），场记板拍落【NG · 导演喊卡】！
 */

import { Easing } from '../../engine/index.12c00f05.js';
import { triggerPixelExplosion } from './ExplosionAndRangedSystem.3f7ba1cb.js';

export class FinaleCinematicDirector {
  constructor(engine) {
    this.engine = engine;
    this.mode = null; // null | 'gta_descent' | 'boss_victory' | 'player_defeat'
    this.elapsed = 0;
    this.duration = 0;
    this.onComplete = null;
    this.dyingBoss = null;
    this._firedBeats = new Set();

    this.cam = {
      x: 0,
      y: 0,
      zoom: 1.0,
      orbitYaw: 0,
      pitchBias: 0,
      roll: 0,
      camHeightOverride: null,
      camBackOverride: null,
      instantSnap: false,
    };
    this.uiState = null;
  }

  isActive() {
    return Boolean(this.mode);
  }

  isFinaleActive() {
    return this.mode === 'boss_victory' || this.mode === 'player_defeat';
  }

  getTimeScale() {
    if (this.mode === 'boss_victory') {
      if (this.elapsed < 0.58) return 0.045;
      if (this.elapsed < 1.95) return 0.18;
      return 0.42;
    }
    if (this.mode === 'player_defeat') {
      if (this.elapsed < 0.48) return 0.05;
      return 0.22;
    }
    if (this.mode === 'gta_descent') {
      return 0.35;
    }
    return 1.0;
  }

  getCameraOverride() {
    if (!this.mode) return null;
    return this.cam;
  }

  getSpotlight() {
    if (!this.mode) return null;
    const p = this.engine.player;
    if (this.mode === 'boss_victory') {
      const target = (this.elapsed < 1.75 && this.dyingBoss) ? this.dyingBoss : p;
      return {
        x: target.x,
        y: target.y,
        color: this.elapsed < 1.75 ? '#FB7185' : '#FACC15',
        intensity: 3.6,
        distance: 16.0,
      };
    }
    if (this.mode === 'player_defeat' && p) {
      return {
        x: p.x,
        y: p.y,
        color: '#38BDF8',
        intensity: 3.2,
        distance: 14.0,
      };
    }
    if (this.mode === 'gta_descent' && p) {
      return {
        x: p.x,
        y: p.y,
        color: this.engine.episode?.themeColor || '#22D3EE',
        intensity: 2.8,
        distance: 15.0,
      };
    }
    return null;
  }

  cancelImmediate() {
    this.mode = null;
    this.dyingBoss = null;
    this.onComplete = null;
    this._firedBeats.clear();
    if (this.uiState) {
      this.uiState = null;
      this.engine.callbacks?.onCinemaOverlay?.(null);
    }
  }

  skipIfAllowed() {
    if (!this.mode) return false;
    // Allow quick skip after initial 0.65s impact beat so impatient players stay in control
    if (this.elapsed < 0.65) return false;
    this._finish();
    return true;
  }

  _finish() {
    const prevMode = this.mode;
    const cb = this.onComplete;
    this.mode = null;
    this.dyingBoss = null;
    this.onComplete = null;
    this._firedBeats.clear();
    this.uiState = null;
    this.engine.callbacks?.onCinemaOverlay?.(null);
    if (prevMode === 'gta_descent' && this.engine.player) {
      const p = this.engine.player;
      p.rig?.triggerAction?.('sword_iaido_draw', 0.55);
      this.engine.effects?.push({
        kind: 'shockwave',
        x: p.x,
        y: p.y,
        zPx: p.elevationPx || 0,
        radius: 120,
        color: this.engine.episode?.themeColor || '#FACC15',
        life: 0.34,
        maxLife: 0.34,
      });
    }
    cb?.();
  }

  // ==================== 1. GTA V SATELLITE LATERAL PAN & 3-STEP PLUNGE ====================

  beginGtaDescent({ targetX, targetY, districtLabel = '', heroName = '主角', onComplete = null } = {}) {
    const eng = this.engine;
    this.mode = 'gta_descent';
    this.elapsed = 0;
    this.duration = 1.24;
    this.onComplete = onComplete;
    this.dyingBoss = null;
    this._firedBeats.clear();

    // Start offset laterally by ~1200px (37.5m) across the city/sect so satellite pans across the 3D map to lock onto hero!
    const worldW = eng.scene?.worldW || 5120;
    const worldH = eng.scene?.worldH || 3584;
    this._gtaStartX = targetX < worldW * 0.5 ? Math.min(worldW - 320, targetX + 1180) : Math.max(320, targetX - 1180);
    this._gtaStartY = targetY < worldH * 0.5 ? Math.min(worldH - 320, targetY + 680) : Math.max(320, targetY - 680);
    this._gtaTargetX = targetX;
    this._gtaTargetY = targetY;
    this._gtaDistrict = districtLabel;
    this._gtaHeroName = heroName;

    this.cam = {
      x: this._gtaStartX,
      y: this._gtaStartY,
      zoom: 1.0,
      orbitYaw: 0,
      pitchBias: 0,
      roll: 0,
      camHeightOverride: 106.0,
      camBackOverride: 12.0,
      instantSnap: true,
    };

    eng.audio?.playGtaSwitchStep?.(0, true, false);
    this._emitGtaUi(106, 'SAT-LOCK // 高空横移寻标', 0);
  }

  _emitGtaUi(altMeters, statusText, stepIdx) {
    const tx = Math.round((this._gtaTargetX || 0) / 32);
    const tz = Math.round((this._gtaTargetY || 0) / 32);
    this.uiState = {
      kind: 'gta_switch',
      phase: 'descent',
      stepIdx,
      altitudeM: Math.round(altMeters),
      coords: `X:${String(tx).padStart(3, '0')}m · Z:${String(tz).padStart(3, '0')}m`,
      statusText,
      district: this._gtaDistrict || '3D 实景片场',
      heroName: this._gtaHeroName || '主演就位',
      pulse: true,
    };
    this.engine.callbacks?.onCinemaOverlay?.(this.uiState);
  }

  // ==================== 2. BOSS KILL / EPISODE CLEAR 3-ACT EXECUTION CINEMA ====================

  beginBossVictoryFinale({ boss = null, ending = null, onComplete = null } = {}) {
    const eng = this.engine;
    const p = eng.player;
    this.mode = 'boss_victory';
    this.elapsed = 0;
    this.duration = boss ? 2.88 : 2.25;
    this.onComplete = onComplete;
    this._firedBeats.clear();

    // Snapshot dying boss so HD2DRenderer keeps rendering them in slow-mo stagger until supernova shatter!
    this.dyingBoss = boss
      ? {
          ...boss,
          hp: 0,
          shattered: false,
          hitFlash: 0.35,
        }
      : null;
    if (this.dyingBoss?.rig) {
      this.dyingBoss.rig.triggerAction?.('hurt', 1.6);
    }
    p.facing = this.dyingBoss ? (this.dyingBoss.x >= p.x ? 1 : -1) : p.facing;
    p.rig?.triggerAction?.('sword_iaido_draw', 0.85);

    const midX = this.dyingBoss ? (p.x * 0.45 + this.dyingBoss.x * 0.55) : p.x;
    const midY = this.dyingBoss ? (p.y * 0.45 + this.dyingBoss.y * 0.55) : p.y;

    this.cam = {
      x: midX,
      y: midY,
      zoom: 1.56,
      orbitYaw: -0.22,
      pitchBias: -0.34,
      roll: -0.075, // Dramatic -4.3° Dutch angle impact frame!
      camHeightOverride: null,
      camBackOverride: null,
      instantSnap: false,
    };

    eng.audio?.playBossKillCinemaBeat?.(0);
    eng.shake?.add(0.92);
    eng.screenFx?.trigger?.('crit');

    this.uiState = {
      kind: 'boss_victory',
      kicker: boss ? 'BOSS EXECUTED // 关底绝杀反杀' : 'SCENE CLEAR // 全场镇压杀青',
      title: boss ? `击溃【${boss.name}】` : (ending?.title || '高能反杀 · 完美杀青'),
      sub: ending?.title ? `达成结局：${ending.title}` : '全场鸦雀无声，导演起立鼓掌！',
      accent: eng.episode?.themeColor || '#FACC15',
      beat: 0,
    };
    eng.callbacks?.onCinemaOverlay?.(this.uiState);
  }

  // ==================== 3. PLAYER DEATH / NG CUT SPIRAL OVERHEAD CINEMA ====================

  beginPlayerDefeatFinale({ killerName = '', onComplete = null } = {}) {
    const eng = this.engine;
    const p = eng.player;
    this.mode = 'player_defeat';
    this.elapsed = 0;
    this.duration = 2.46;
    this.onComplete = onComplete;
    this.dyingBoss = null;
    this._firedBeats.clear();

    p.vx = 0;
    p.vy = 0;
    p.rig?.triggerAction?.('death', 2.4);

    this.cam = {
      x: p.x,
      y: p.y,
      zoom: 1.48,
      orbitYaw: 0.14,
      pitchBias: -0.18,
      roll: 0.085,
      camHeightOverride: null,
      camBackOverride: null,
      instantSnap: false,
    };

    eng.audio?.playPlayerDeathCinemaBeat?.(0);
    eng.shake?.add(0.85);
    eng.screenFx?.trigger?.('damage');

    this.uiState = {
      kind: 'player_defeat',
      kicker: 'NG CUT // 拍摄事故 · 导演喊卡',
      title: '惨遭反杀 · NG 重拍',
      sub: killerName ? `被【${killerName}】击倒 · 盯准红光 [!] 按闪避即可完美防反！` : '盯准敌人头顶红光 [!] 一键闪避触发十倍防反！',
      accent: '#F43F5E',
      beat: 0,
    };
    eng.callbacks?.onCinemaOverlay?.(this.uiState);
  }

  // ==================== FRAME UPDATE ====================

  update(rawDt) {
    if (!this.mode) return;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.elapsed += dt;
    const eng = this.engine;
    const p = eng.player;

    if (this.mode === 'gta_descent') {
      const t = this.elapsed;
      // Phase A (0.00..0.38s): High-altitude satellite lateral whip across the 3D map onto hero GPS coordinates!
      if (t < 0.38) {
        const u = Easing.outQuart(t / 0.38);
        this.cam.x = this._gtaStartX + (this._gtaTargetX - this._gtaStartX) * u;
        this.cam.y = this._gtaStartY + (this._gtaTargetY - this._gtaStartY) * u;
        this.cam.camHeightOverride = 106.0;
        this.cam.camBackOverride = 12.5;
        this.cam.instantSnap = true;
      } else if (t < 0.66) {
        // Step 1 Plunge: Snap from 106m -> 64m!
        if (!this._firedBeats.has('d1')) {
          this._firedBeats.add('d1');
          eng.audio?.playGtaSwitchStep?.(1, true, false);
          eng.shake?.add(0.24);
          this._emitGtaUi(64, 'ALT 64M // 锁定主演街区', 1);
        }
        this.cam.x = this._gtaTargetX;
        this.cam.y = this._gtaTargetY;
        this.cam.camHeightOverride = 64.0;
        this.cam.camBackOverride = 16.5;
        this.cam.instantSnap = true;
      } else if (t < 0.94) {
        // Step 2 Plunge: Snap from 64m -> 38m!
        if (!this._firedBeats.has('d2')) {
          this._firedBeats.add('d2');
          eng.audio?.playGtaSwitchStep?.(2, true, false);
          eng.shake?.add(0.30);
          this._emitGtaUi(38, 'ALT 38M // 穿云俯冲切入', 2);
        }
        this.cam.x = this._gtaTargetX;
        this.cam.y = this._gtaTargetY;
        this.cam.camHeightOverride = 38.0;
        this.cam.camBackOverride = 21.0;
        this.cam.instantSnap = true;
      } else {
        // Step 3 Final Touchdown (0.94..1.24s): Smooth high-speed pitch-in from 38m into exact 24.4m 45° HD-2D angle!
        if (!this._firedBeats.has('d3')) {
          this._firedBeats.add('d3');
          eng.audio?.playGtaSwitchStep?.(3, true, true);
          eng.shake?.add(0.42);
          this._emitGtaUi(24, 'ACTION // 实景机位就绪!', 3);
        }
        const u = Easing.outQuart(Math.min(1, (t - 0.94) / 0.30));
        this.cam.x = this._gtaTargetX;
        this.cam.y = this._gtaTargetY;
        this.cam.camHeightOverride = 38.0 + (24.4 - 38.0) * u;
        this.cam.camBackOverride = 21.0 + (24.2 - 21.0) * u;
        this.cam.instantSnap = true;
      }

      if (this.elapsed >= this.duration) {
        this._finish();
      }
      return;
    }

    if (this.mode === 'boss_victory') {
      const t = this.elapsed;
      const b = this.dyingBoss;

      if (b && !b.shattered) {
        b.hitFlash = (Math.floor(t * 18) % 2 === 0) ? 0.2 : 0;
        b.rig?.update?.(dt * 0.45, { vx: 0, vy: 0, facing: b.facing || -1, windX: 28, windY: 6, hurt: true });

        // Sequential slow-mo chain eruptions across the Boss before final shatter!
        for (const [key, mark, ox, oy, col] of [
          ['erupt1', 0.65, -24, -18, '#FACC15'],
          ['erupt2', 1.05, 26, -12, '#FB7185'],
          ['erupt3', 1.40, 0, -28, '#38BDF8'],
        ]) {
          if (t >= mark && !this._firedBeats.has(key)) {
            this._firedBeats.add(key);
            eng.effects?.push(
              { kind: 'hit_spark', x: b.x + ox, y: b.y + oy, zPx: b.elevationPx || 0, size: 58, color: col, life: 0.30, maxLife: 0.30 },
              { kind: 'shockwave', x: b.x + ox, y: b.y + oy, zPx: b.elevationPx || 0, radius: 110, color: col, life: 0.36, maxLife: 0.36 }
            );
            eng.shake?.add(0.32);
            eng.audio?.playWeaponHit?.(p?.activeWeaponId || 'dragon_blade', { isCrit: true, isFinisher: false, step: 2, combo: 16 });
          }
        }

        // Beat 2 Climax (1.72s): Massive Boss Supernova Shatter!
        if (t >= 1.72 && !this._firedBeats.has('supernova')) {
          this._firedBeats.add('supernova');
          b.shattered = true;
          eng.audio?.playBossKillCinemaBeat?.(1);
          triggerPixelExplosion(eng, {
            x: b.x,
            y: b.y,
            zPx: b.elevationPx || 0,
            radius: 195,
            damage: 0,
            fromPlayer: true,
            fromEnemy: false,
            coreColor: '#FFFBEB',
            fireColor: eng.episode?.themeColor || '#FACC15',
            smokeColor: '#1E1B4B',
            label: '绝杀破局!!',
          });
          eng.effects?.push({
            kind: 'lightning',
            x: b.x,
            y: b.y,
            zPx: b.elevationPx || 0,
            radius: 165,
            color: '#FACC15',
            life: 0.55,
            maxLife: 0.55,
          });
          if (this.uiState) {
            this.uiState = { ...this.uiState, beat: 1 };
            eng.callbacks?.onCinemaOverlay?.(this.uiState);
          }
        }
      }

      // Beat 3 (2.02s): Hero Victory Pose & Golden Spotlight Fanfare!
      if (t >= 2.02 && !this._firedBeats.has('victory_pose')) {
        this._firedBeats.add('victory_pose');
        p?.rig?.triggerAction?.('victory', 1.2);
        eng.audio?.playBossKillCinemaBeat?.(2);
        if (p) {
          eng.effects?.push({
            kind: 'sword_rune',
            x: p.x,
            y: p.y,
            zPx: p.elevationPx || 0,
            radius: 135,
            color: '#FACC15',
            life: 0.75,
            maxLife: 0.75,
          });
        }
      }

      // Smooth 3-Act 3D Camera Orbit & Crane Choreography
      if (t < 1.85 && b) {
        const u = Easing.inOutCubic(Math.min(1, t / 1.85));
        this.cam.x = (p.x * 0.35 + b.x * 0.65);
        this.cam.y = (p.y * 0.35 + b.y * 0.65);
        this.cam.zoom = 1.56 - u * 0.16;
        this.cam.orbitYaw = -0.26 + u * 0.82; // Sweeping 135-deg bullet-time orbit!
        this.cam.pitchBias = -0.34 + u * 0.22;
        this.cam.roll = -0.075 * (1 - u);
      } else if (p) {
        const u = Easing.outQuart(Math.min(1, Math.max(0, (t - 1.85) / Math.max(0.25, this.duration - 1.85))));
        this.cam.x += (p.x - this.cam.x) * Math.min(1, dt * 8.5);
        this.cam.y += (p.y - this.cam.y) * Math.min(1, dt * 8.5);
        this.cam.zoom = 1.38 + Math.sin(u * Math.PI) * 0.08;
        this.cam.orbitYaw += (0.08 - this.cam.orbitYaw) * Math.min(1, dt * 6.0);
        this.cam.pitchBias = -0.14 + u * 0.08;
        this.cam.roll *= Math.max(0, 1 - dt * 10);
      }

      p?.rig?.update?.(dt * 0.75, {
        vx: 0, vy: 0, facing: p.facing || 1, windX: 24, windY: 4, ult: true,
        mountedMode: p.activeMount?.poseMode || null,
      });

      if (this.elapsed >= this.duration) {
        this._finish();
      }
      return;
    }

    if (this.mode === 'player_defeat') {
      const t = this.elapsed;
      if (t >= 0.56 && !this._firedBeats.has('ng_clap')) {
        this._firedBeats.add('ng_clap');
        eng.audio?.playPlayerDeathCinemaBeat?.(1);
        if (this.uiState) {
          this.uiState = { ...this.uiState, beat: 1 };
          eng.callbacks?.onCinemaOverlay?.(this.uiState);
        }
      }

      if (p) {
        // Beat 1 (0..0.52s): Tight impact zoom + Dutch tilt -> Beat 2 (0.52..2.46s): Spiraling God's-eye overhead pull-out!
        if (t < 0.52) {
          const u = Easing.outQuart(t / 0.52);
          this.cam.x = p.x;
          this.cam.y = p.y;
          this.cam.zoom = 1.32 + u * 0.22;
          this.cam.orbitYaw = 0.14 + u * 0.06;
          this.cam.pitchBias = -0.18;
          this.cam.roll = 0.085;
        } else {
          const u = Easing.inOutCubic(Math.min(1, (t - 0.52) / (this.duration - 0.52)));
          this.cam.x = p.x;
          this.cam.y = p.y;
          this.cam.zoom = 1.54 - u * 0.62;
          this.cam.orbitYaw = 0.20 + u * 0.68; // Noir slow spiral overhead!
          this.cam.pitchBias = -0.18 + u * 1.15; // Cranes high up toward God's-eye top-down!
          this.cam.roll = 0.085 * (1 - u * 0.7);
        }
        p.rig?.update?.(dt * 0.5, { vx: 0, vy: 0, facing: p.facing || 1, windX: 10, windY: 2, hurt: t < 0.5 });
      }

      if (this.elapsed >= this.duration) {
        this._finish();
      }
    }
  }
}
