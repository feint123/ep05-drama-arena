/**
 * CinematicChoiceDirector — V31 电影级子弹时间 3D 运镜抉择导演系统
 *
 * 彻底告别传统“游戏死板暂停 + 居中弹窗选按钮”的割裂体验：
 * 1. 0.065x 子弹时间实景慢动作（Bullet-Time Live 3D World）：
 *    触发【剧情分支二选一】或【系统外挂金手指三选一】时，3D 世界绝不冻结模糊，雨雪花瓣、体积雾、像素光追水波、
 *    高空飞剑、灵兽骨骼与主角衣摆发丝以 0.065 倍速超慢动作呼吸流淌；
 * 2. 电影级非对称 3D 推镜与环绕运镜（Dynamic 3D Dolly & Orbit）：
 *    镜头平滑推近并微倾环绕主角，将 3D 主角置于黄金构图焦点，脚下展开实时旋转的 16px/m 像素星盘气场；
 * 3. 悬停实时 3D 预演联动（Interactive Hover Camera, Lighting & Skeletal Pose Preview）：
 *    鼠标悬停或键盘切换不同选项碑牌时，3D 摄像机产生细腻视差横摇，3D 动态聚光灯与脚下星盘实时切换为该流派主题色，
 *    且 3D 主角同步摆出对应拔剑/龙王掌/狂傲反杀骨骼姿态；
 * 4. 破空急推爆发转场（Whip-Zoom Impact Transition）：
 *    拍板抉择瞬间触发重低音破空音效、3D 像素雷柱与八角像素气浪炸裂，镜头蓄力急推后无缝弹回 1.0x 满速爽快战斗！
 */

export class CinematicChoiceDirector {
  constructor(engine) {
    this.engine = engine;
    this.mode = null; // null | 'branch' | 'goldfinger'
    this.phase = 'idle'; // 'idle' | 'choosing' | 'confirm_zoom'
    this.elapsed = 0;
    this.confirmTimer = 0;
    this.confirmDuration = 0.34;
    this.onFinishConfirm = null;

    this.auraColor = '#FACC15';
    this.hoverIndex = 0;
    this.optionCount = 2;

    this.currentCam = { x: 0, y: 0, zoom: 1.0, orbitYaw: 0, pitchBias: 0 };
    this.targetCam = { x: 0, y: 0, zoom: 1.42, orbitYaw: -0.12, pitchBias: -0.07 };
  }

  isActive() {
    return this.phase !== 'idle';
  }

  getTimeScale() {
    if (this.phase === 'choosing') return 0.065;
    if (this.phase === 'confirm_zoom') return 0.22;
    return 1.0;
  }

  getAuraLight() {
    if (!this.isActive()) return null;
    const pulse = this.phase === 'confirm_zoom'
      ? 3.8
      : 2.35 + Math.sin(this.elapsed * 5.2) * 0.35;
    return {
      color: this.auraColor,
      intensity: pulse,
    };
  }

  getCameraOverride() {
    if (!this.isActive()) return null;
    return this.currentCam;
  }

  /**
   * Enters live 3D Bullet-Time Cinematic Choice staging
   */
  beginChoice({ mode = 'branch', count = 2, defaultColor = '#FACC15' } = {}) {
    const eng = this.engine;
    const p = eng.player;
    this.mode = mode;
    this.optionCount = Math.max(1, count);
    this.hoverIndex = 0;
    this.phase = 'choosing';
    this.elapsed = 0;
    this.confirmTimer = 0;
    this.onFinishConfirm = null;
    this.auraColor = defaultColor || eng.episode?.themeColor || '#FACC15';

    // Ensure iris scene transition finishes immediately so live Bullet-Time 3D world is 100% clear!
    if (eng.sceneTransition) {
      eng.sceneTransition._active = null;
    }

    // Initialize current camera from current hero framing so dolly-in is buttery smooth
    this.currentCam = {
      x: p.x,
      y: p.y,
      zoom: 1.05,
      orbitYaw: 0,
      pitchBias: 0,
    };
    this._recomputeTargetCam(0);

    p.vx = 0;
    p.vy = 0;
    p.rig?.triggerAction?.(mode === 'goldfinger' ? 'victory' : 'sword_iaido_draw', 0.85);
    eng.audio?.playBulletTimeEnter?.();

    eng.effects?.push({
      kind: 'shockwave',
      x: p.x,
      y: p.y,
      zPx: p.elevationPx || 0,
      radius: 96,
      color: this.auraColor,
      life: 0.45,
      maxLife: 0.45,
    });
  }

  _recomputeTargetCam(idx = 0) {
    const p = this.engine.player;
    const norm = this.optionCount <= 1 ? 0 : (idx / (this.optionCount - 1)) * 2 - 1; // -1 .. +1
    // Frame hero slightly upper-left/center while panning subtly across options
    this.targetCam = {
      x: p.x + 48 + norm * 28,
      y: p.y + 18,
      zoom: this.mode === 'goldfinger' ? 1.46 : 1.40,
      orbitYaw: -0.06 + norm * 0.14,
      pitchBias: -0.08,
    };
  }

  /**
   * Called on option card pointerenter / keyboard focus to shift 3D camera, stage light & hero pose live!
   */
  previewOption(index, { color = null, pose = null } = {}) {
    if (this.phase !== 'choosing') return;
    this.hoverIndex = index;
    if (color) this.auraColor = color;
    this._recomputeTargetCam(index);

    const eng = this.engine;
    const p = eng.player;
    eng.audio?.playUiHover?.();

    const poses = ['sword_iaido_draw', 'palm_forehand', 'victory'];
    const chosenPose = pose || poses[index % poses.length];
    p.facing = index % 2 === 0 ? 1 : p.facing;
    p.rig?.triggerAction?.(chosenPose, 0.65);

    eng.effects?.push({
      kind: 'hit_spark',
      x: p.x + (index - 1) * 14,
      y: p.y - 26,
      zPx: p.elevationPx || 0,
      size: 32,
      color: this.auraColor,
      life: 0.22,
      maxLife: 0.22,
    });
  }

  /**
   * Triggers dramatic 0.34s whip-zoom & 3D pixel burst before releasing back to 1.0x gameplay!
   */
  confirmChoice({ color = null, onComplete = null } = {}) {
    if (this.phase === 'confirm_zoom') return;
    const eng = this.engine;
    const p = eng.player;
    if (color) this.auraColor = color;

    this.phase = 'confirm_zoom';
    this.confirmTimer = this.confirmDuration;
    this.onFinishConfirm = onComplete;

    // Dramatic whip-zoom punch onto hero
    this.targetCam = {
      x: p.x + 12,
      y: p.y - 6,
      zoom: 1.58,
      orbitYaw: 0.0,
      pitchBias: -0.10,
    };

    p.rig?.triggerAction?.('sword_iaido_draw', 0.62);
    eng.audio?.playBulletTimeConfirm?.();
    eng.shake?.add(0.56);
    eng.screenFx?.trigger?.('fever');

    eng.effects?.push(
      {
        kind: 'gold_boom',
        x: p.x,
        y: p.y,
        zPx: p.elevationPx || 0,
        radius: 155,
        color: this.auraColor,
        life: 0.42,
        maxLife: 0.42,
      },
      {
        kind: 'lightning',
        x: p.x,
        y: p.y,
        zPx: p.elevationPx || 0,
        radius: 110,
        color: this.auraColor,
        life: 0.38,
        maxLife: 0.38,
      }
    );
  }

  cancelImmediate() {
    this.phase = 'idle';
    this.mode = null;
    this.onFinishConfirm = null;
  }

  update(rawDt) {
    if (this.phase === 'idle') return;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.elapsed += dt;

    if (this.phase === 'choosing') {
      // Gentle cinematic breathing orbit while in bullet-time
      const breathYaw = Math.sin(this.elapsed * 1.35) * 0.035;
      const k = 1 - Math.exp(-dt * 6.8);
      this.currentCam.x += (this.targetCam.x - this.currentCam.x) * k;
      this.currentCam.y += (this.targetCam.y - this.currentCam.y) * k;
      this.currentCam.zoom += (this.targetCam.zoom - this.currentCam.zoom) * k;
      this.currentCam.orbitYaw += ((this.targetCam.orbitYaw + breathYaw) - this.currentCam.orbitYaw) * k;
      this.currentCam.pitchBias += (this.targetCam.pitchBias - this.currentCam.pitchBias) * k;
    } else if (this.phase === 'confirm_zoom') {
      this.confirmTimer -= dt;
      const u = 1 - Math.max(0, this.confirmTimer / this.confirmDuration);
      // Punch in first 55%, release out last 45%
      const zoomCurve = u < 0.55
        ? 1.42 + (u / 0.55) * 0.20
        : 1.62 - ((u - 0.55) / 0.45) * 0.54;
      const k = 1 - Math.exp(-dt * 14.0);
      this.currentCam.x += (this.targetCam.x - this.currentCam.x) * k;
      this.currentCam.y += (this.targetCam.y - this.currentCam.y) * k;
      this.currentCam.zoom = zoomCurve;
      this.currentCam.orbitYaw *= (1 - k);
      this.currentCam.pitchBias += (this.targetCam.pitchBias - this.currentCam.pitchBias) * k;

      if (this.confirmTimer <= 0) {
        const cb = this.onFinishConfirm;
        this.phase = 'idle';
        this.mode = null;
        this.onFinishConfirm = null;
        cb?.();
      }
    }

    // Keep hero cloth/hair flowing smoothly at real-time cadence during bullet-time!
    this.engine.player?.rig?.update?.(dt * 0.65, {
      vx: 0,
      vy: 0,
      facing: this.engine.player.facing || 1,
      windX: 22,
      windY: 4,
      ult: true,
      mountedMode: this.engine.player?.activeMount?.poseMode || null,
    });
  }
}
