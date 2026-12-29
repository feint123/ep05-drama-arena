/**
 * ImmersiveDirector — V30 沉浸式 3D 实景片场剧情演出导演系统
 *
 * 彻底告别传统模糊背景 2D 立绘弹窗：
 * 1. 零背景模糊 (Zero Blur)：全程在高清 16px/m 3D 像素实景片场中实时上演剧情（婚宴镜面池、天台直升机前、山头洞府剑冢、404末班列车旁）；
 * 2. 实时 3D 对手戏演员走位与骨骼表演 (cutsceneActor)：
 *    - 根据当前台词角色（反派少爷、退婚长老、无面宿管、傲慢保安等）在主角正前方真实站位，实时触发拔剑、狂笑、瞄准、受惊后退等骨骼动作；
 * 3. 电影级 3D 动态运镜调度 (getCameraOverride)：
 *    - 全景建立镜头 (Establishing Crane) -> 反派特写推镜 (Villain Dolly Close-Up) -> 主角眼神反杀推镜 (Hero Counter Close-Up) -> 双人对峙张力镜头 (Two-Shot Clash)；
 * 4. 实景舞台灯光与片场特效联动：重要台词自动触发 3D 天雷、聚光灯、地面冲击波与电影上下黑边 (2.35:1 Cinema Letterbox) 打字机字幕！
 */

import {
  PixelModularPoseRig,
  buildModularEnemyWardrobe,
} from '../../engine/index.bac09bba.js';
import { getElevationPxAt } from '../render3d/MountainPeaks3D.5eb08efc.js';

function mapPortraitToWardrobeType(portrait = '', sceneId = 'ep01_dragon_king') {
  const p = String(portrait || '');
  if (p.includes('sect') || p.includes('elder')) return { type: 'boss_sect_master', isBoss: true };
  if (p.includes('warden') || p.includes('ghost')) return { type: 'boss_warden', isBoss: true };
  if (p.includes('young_master') || p.includes('rich') || p.includes('boss')) return { type: 'boss_young_master', isBoss: true };
  if (p.includes('bride') || p.includes('snob')) return { type: 'snob_relative', isBoss: false };
  if (sceneId === 'ep02_cultivation_sys') return { type: 'sword_elder', isBoss: false };
  if (sceneId === 'ep03_rule_horror') return { type: 'red_shadow', isBoss: false };
  return { type: 'boss_young_master', isBoss: true };
}

export class ImmersiveDirector {
  constructor(engine) {
    this.engine = engine;
    this.active = false;
    this.lines = [];
    this.lineIdx = 0;
    this.header = '';
    this.charReveal = 0;
    this.lineTime = 0;
    this.totalTime = 0;
    this.onComplete = null;
    this.cutsceneActor = null;
    this.cameraTarget = { x: 0, y: 0, zoom: 1.0, orbitYaw: 0, pitchBias: 0 };
    this.currentCam = { x: 0, y: 0, zoom: 1.0, orbitYaw: 0, pitchBias: 0 };
  }

  isActive() {
    return this.active;
  }

  /**
   * Starts a live 3D in-world dramatic scene right inside the active 3D venue!
   */
  playScene({ lines = [], header = '片场实景演出', onComplete = null } = {}) {
    if (!lines || !lines.length) {
      onComplete?.();
      return;
    }
    const eng = this.engine;
    const p = eng.player;
    const sceneId = eng.scene?.sceneId || 'ep01_dragon_king';

    this.active = true;
    this.lines = lines;
    this.lineIdx = 0;
    this.header = header;
    this.charReveal = 0;
    this.lineTime = 0;
    this.totalTime = 0;
    this.onComplete = onComplete;

    // Position Hero & Spawn Live 3D Opposite Scene Partner in the actual 3D venue!
    p.vx = 0;
    p.vy = 0;
    p.facing = 1;

    // Check if Boss is already alive on stage; if not, spawn a dedicated 3D cutscene actor 136px to the right!
    const liveBoss = (eng.enemies || []).find((e) => e.isBoss && e.hp > 0);
    const villainLine = lines.find((l) => l.side !== 'left') || lines[0];
    const mapped = mapPortraitToWardrobeType(villainLine?.portrait, sceneId);

    if (liveBoss) {
      this.cutsceneActor = null;
      this.partnerRef = liveBoss;
      liveBoss.facing = -1;
    } else {
      const built = buildModularEnemyWardrobe(mapped.type, { isBoss: mapped.isBoss, isElite: true });
      const ax = Math.min((eng.scene?.worldW || 5120) - 120, p.x + 138);
      const ay = p.y - 4;
      const elevPx = getElevationPxAt(eng.scene?.activeBlueprint, ax, ay);
      const rig = new PixelModularPoseRig({
        wardrobe: built.wardrobe,
        ribbons: built.ribbons,
        pixelScale: 2,
        scaleMult: mapped.isBoss ? 0.74 : 0.64,
      });
      this.cutsceneActor = {
        id: 'cutscene_partner_3d',
        name: villainLine?.speaker || '反派主角',
        x: ax,
        y: ay,
        elevationPx: elevPx,
        facing: -1,
        isBoss: mapped.isBoss,
        rig: rig,
        bubble: '',
      };
      this.partnerRef = this.cutsceneActor;
    }

    const midX = (p.x + (this.partnerRef?.x ?? p.x + 120)) * 0.5;
    const midY = (p.y + (this.partnerRef?.y ?? p.y)) * 0.5;
    this.currentCam = { x: midX, y: midY, zoom: 1.06, orbitYaw: 0, pitchBias: 0 };
    this._stageCurrentLine();
    eng.onCutsceneStateChange?.(this.getUiSnapshot());
  }

  _stageCurrentLine() {
    const line = this.lines[this.lineIdx];
    if (!line) return;
    const eng = this.engine;
    const p = eng.player;
    const partner = this.partnerRef;
    this.charReveal = 0;
    this.lineTime = 0;

    const isHero = line.side === 'left';
    const midX = partner ? (p.x + partner.x) * 0.5 : p.x + 50;
    const midY = partner ? (p.y + partner.y) * 0.5 : p.y;
    const isLastLine = this.lineIdx === this.lines.length - 1;

    // 1. Dynamic 3D Cinema Camera Blocking
    if (this.lineIdx === 0 && this.lines.length >= 3) {
      // Shot 1: Wide Establishing Two-Shot biased toward speaker so the player sees the rich 3D venue!
      this.cameraTarget = {
        x: isHero ? p.x * 0.62 + midX * 0.38 : (partner ? partner.x * 0.58 + midX * 0.42 : midX),
        y: midY - 10,
        zoom: 1.22,
        orbitYaw: isHero ? -0.08 : 0.08,
        pitchBias: -0.03,
      };
    } else if (isLastLine) {
      // Climax Clash Two-Shot before ACTION!
      this.cameraTarget = {
        x: midX,
        y: midY - 8,
        zoom: 1.28,
        orbitYaw: 0.0,
        pitchBias: -0.04,
      };
    } else if (isHero) {
      // Hero Counter-Shot Close-Up
      this.cameraTarget = {
        x: p.x + 28,
        y: p.y - 12,
        zoom: 1.38,
        orbitYaw: -0.11,
        pitchBias: -0.05,
      };
    } else {
      // Villain Intimidation Dolly Close-Up
      this.cameraTarget = {
        x: (partner ? partner.x : midX) - 24,
        y: (partner ? partner.y : midY) - 12,
        zoom: 1.36,
        orbitYaw: 0.11,
        pitchBias: -0.05,
      };
    }

    // 2. Live 3D Character Skeletal Choreography & On-Set Stage FX!
    if (isHero) {
      p.facing = 1;
      const heroAct = isLastLine ? 'sword_iaido_draw' : (this.lineIdx % 2 === 0 ? 'victory' : 'palm_forehand');
      p.rig?.triggerAction?.(heroAct, 0.72);
      if (partner?.rig && isLastLine) {
        partner.rig.triggerAction('hurt', 0.45);
      }
      eng.effects?.push({
        kind: 'shockwave',
        x: p.x,
        y: p.y - 8,
        zPx: p.elevationPx || 0,
        radius: isLastLine ? 88 : 54,
        color: eng.episode?.themeColor || '#FACC15',
        life: 0.32,
        maxLife: 0.32,
      });
      if (isLastLine) {
        eng.shake?.add(0.24);
        eng.audio?.playPerfectParry?.();
      } else {
        eng.audio?.playChoiceConfirm?.();
      }
    } else {
      if (partner?.rig) {
        const vilAct = this.lineIdx === 0 ? 'victory' : 'crowbar_overhead_smash';
        partner.rig.triggerAction(vilAct, 0.78);
      }
      if (partner) {
        eng.effects?.push({
          kind: 'shockwave',
          x: partner.x,
          y: partner.y - 8,
          zPx: partner.elevationPx || 0,
          radius: 62,
          color: '#F43F5E',
          life: 0.3,
          maxLife: 0.3,
        });
      }
      eng.shake?.add(0.14);
      eng.audio?.playSlap?.(0);
    }
  }

  goToLine(idx) {
    if (!this.active) return;
    if (idx < 0 || idx >= this.lines.length) {
      this.skip();
      return;
    }
    this.lineIdx = idx;
    this._stageCurrentLine();
    this.engine.onCutsceneStateChange?.(this.getUiSnapshot());
  }

  advanceLine() {
    if (!this.active) return;
    const cur = this.lines[this.lineIdx];
    const fullLen = (cur?.text || '').length;

    // First tap finishes typewriter reveal instantly; second tap advances to next shot!
    if (this.charReveal < fullLen) {
      this.charReveal = fullLen;
      this.engine.onCutsceneStateChange?.(this.getUiSnapshot());
      return;
    }

    this.lineIdx++;
    if (this.lineIdx >= this.lines.length) {
      this.skip();
      return;
    }
    this._stageCurrentLine();
    this.engine.onCutsceneStateChange?.(this.getUiSnapshot());
  }

  skip() {
    if (!this.active) return;
    this.active = false;
    this.cutsceneActor = null;
    this.partnerRef = null;
    const cb = this.onComplete;
    this.onComplete = null;
    this.engine.onCutsceneStateChange?.(null);
    cb?.();
  }

  update(dt) {
    if (!this.active) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this.totalTime += safeDt;
    this.lineTime += safeDt;

    const cur = this.lines[this.lineIdx];
    const fullLen = (cur?.text || '').length;
    const prevChars = Math.floor(this.charReveal);
    this.charReveal = Math.min(fullLen, this.charReveal + safeDt * 34);
    if (Math.floor(this.charReveal) !== prevChars) {
      this.engine.onCutsceneStateChange?.(this.getUiSnapshot());
    }

    // Smooth 3D cinema dolly interpolation
    const k = Math.min(1, safeDt * 5.2);
    this.currentCam.x += (this.cameraTarget.x - this.currentCam.x) * k;
    this.currentCam.y += (this.cameraTarget.y - this.currentCam.y) * k;
    this.currentCam.zoom += (this.cameraTarget.zoom - this.currentCam.zoom) * k;
    this.currentCam.orbitYaw += (this.cameraTarget.orbitYaw - this.currentCam.orbitYaw) * k;
    this.currentCam.pitchBias += (this.cameraTarget.pitchBias - this.currentCam.pitchBias) * k;

    // Keep both Hero and 3D Cutscene Actor breathing & cloth/hair flowing in real time!
    this.engine.player?.rig?.update?.(safeDt, {
      vx: 0,
      vy: 0,
      facing: 1,
      windX: 16,
      windY: 2,
      mountedMode: this.engine.player?.activeMount?.poseMode || null,
    });
    if (this.cutsceneActor?.rig) {
      this.cutsceneActor.rig.update(safeDt, {
        vx: 0,
        vy: 0,
        facing: -1,
        windX: -16,
        windY: 2,
      });
    }
  }

  getCameraOverride() {
    if (!this.active) return null;
    return this.currentCam;
  }

  getUiSnapshot() {
    if (!this.active) return null;
    const cur = this.lines[this.lineIdx] || {};
    const shownText = (cur.text || '').slice(0, Math.floor(this.charReveal));
    return {
      active: true,
      header: this.header,
      speaker: cur.speaker || '片场角色',
      tag: cur.tag || (cur.side === 'left' ? '主角反击' : '反派挑衅'),
      side: cur.side || 'right',
      text: shownText,
      isCompleteLine: Math.floor(this.charReveal) >= (cur.text || '').length,
      stepIndex: this.lineIdx + 1,
      totalSteps: this.lines.length,
    };
  }
}
