/**
 * DramaWorldRenderer — 3D HD-2D 世界与透明 2D HUD 叠加渲染管线（零 Emoji，全像素矢量徽章绘制）
 */

import { SquashStretch } from '../../engine/index.bac09bba.js';
import {
  renderPixelVfxItem,
  drawPixelSwordCrescent,
  drawPixelProjectile,
  drawPixelBossHazard,
  drawPixelRing,
} from '../render/PixelVfxRenderer.39e2a1b7.js';
import { clamp, ARENA_W, ARENA_H } from './PhysicsCollision.15d82c79.js';
import {
  renderCutsceneLetterbox,
  renderZoneWayfinder,
  renderMinimap,
} from './ArenaHudRenderer.d4b146aa.js';
import {
  drawCanvasPixelDiamond,
  drawCanvasBreakBadge,
  drawCanvasMountBadge,
  drawCanvasGoldBarIcon,
} from '../ui/SvgIcons.023c6175.js';

export function renderDramaFrame(engine, rawDt = 0.016) {
  const ctx = engine.ctx;
  const w = engine.viewW;
  const h = engine.viewH;
  if (!w || !h) return;

  // ==================== TRUE 3D HD-2D OBLIQUE PERSPECTIVE MODE ====================
  if (engine.hd2d?.isReady?.()) {
    const shk = engine.shake.update(rawDt, engine.elapsed);
    engine.hd2d.render(engine, rawDt, shk);

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    const inDirectorCutscene = Boolean(engine.director?.isActive?.());
    const inChoiceCamera = Boolean(engine.choiceDirector?.isActive?.());
    const inFinaleCinema = Boolean(engine.finaleDirector?.isActive?.());

    const bldgMgr = engine.hd2d?.builder?.buildingManager;

    // 0a. Behind-Building Player Position Pin when hero enters rear alley / behind roof
    if (!inDirectorCutscene && !inChoiceCamera && !inFinaleCinema && engine.player && bldgMgr?.isPointOccludedByBuilding?.(engine.player.x, engine.player.y)) {
      const hpPt = engine.hd2d.projectToScreen(engine.player.x, engine.player.y, (engine.player.elevationPx || 0) + 66);
      if (hpPt.visible) {
        const hx = Math.round(hpPt.x);
        const hy = Math.round(hpPt.y);
        drawCanvasPixelDiamond(ctx, hx, hy - 14, 5, '#38BDF8');
        ctx.font = '900 11px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#090D16';
        ctx.lineWidth = 3;
        ctx.strokeText('主角(屋后)', hx, hy - 23);
        ctx.fillStyle = '#38BDF8';
        ctx.fillText('主角(屋后)', hx, hy - 23);
      }
    }

    // 0. Projected 3D Weapon Loot Tags & Nearby 3D Mount Prompts (hidden during cinema shots / choice dolly)
    if (!inDirectorCutscene && !inChoiceCamera && !inFinaleCinema) {
      for (const wd of (engine.weaponDrops || [])) {
        const pt = engine.hd2d.projectToScreen(wd.x, wd.y, (wd.floorZ || 0) + 52);
        if (!pt.visible) continue;
        const sx = Math.round(pt.x);
        const sy = Math.round(pt.y);
        const near = Math.hypot(engine.player.x - wd.x, engine.player.y - wd.y) < 110;
        const behindHouse = Boolean(bldgMgr?.isPointOccludedByBuilding?.(wd.x, wd.y));
        const col = wd.spec?.color || '#FACC15';
        ctx.font = near ? '900 12px "PingFang SC", sans-serif' : '800 11px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        const baseName = wd.spec?.shortName || '神兵';
        const label = near ? `[E] 拾取【${wd.spec?.name || '神兵'}】` : (behindHouse ? `屋后·${baseName}` : baseName);
        const tw = ctx.measureText(label).width;
        if (!near) {
          drawCanvasPixelDiamond(ctx, sx - tw * 0.5 - 9, sy - 4, 4.5, col);
        }
        ctx.strokeStyle = '#090D16';
        ctx.lineWidth = 3;
        ctx.strokeText(label, sx, sy);
        ctx.fillStyle = col;
        ctx.fillText(label, sx, sy);
      }

      // Series-Specific Story Gameplay Tactical Prompts (Flash-Delivery, Spirit Herbs/Pagoda, 404 Elevator/Seals!)
      for (const mk of (engine.seriesGameplay?.getScreenMarkers?.() || [])) {
        const pt = engine.hd2d.projectToScreen(mk.x, mk.y, mk.zPx || 52);
        if (!pt.visible) continue;
        const sx = Math.round(pt.x);
        const sy = Math.round(pt.y);
        const col = mk.color || '#FACC15';
        ctx.font = '900 12px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        const tw = Math.min(270, ctx.measureText(mk.label).width + 18);
        ctx.fillStyle = 'rgba(9, 13, 24, 0.84)';
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.fillRect(sx - tw * 0.5, sy - 16, tw, 21);
        ctx.strokeRect(sx - tw * 0.5, sy - 16, tw, 21);
        ctx.fillStyle = col;
        ctx.fillText(mk.label, sx, sy - 1, tw - 8);
      }

      if (!engine.player?.activeMount) {
        for (const wm of (engine.worldMounts || [])) {
          const d = Math.hypot(engine.player.x - wm.x, engine.player.y - wm.y);
          if (d > 260) continue;
          const pt = engine.hd2d.projectToScreen(wm.x, wm.y, (wm.z || 0) + 42);
          if (!pt.visible) continue;
          const sx = Math.round(pt.x);
          const sy = Math.round(pt.y);
          const col = wm.spec?.color || '#38BDF8';
          const label = d <= 115 ? `[F] 翻身骑乘【${wm.spec?.name}】` : wm.spec?.name;
          ctx.font = '900 11px "PingFang SC", sans-serif';
          ctx.textAlign = 'center';
          const tw = ctx.measureText(label).width;
          if (d > 115) {
            drawCanvasMountBadge(ctx, sx - tw * 0.5 - 11, sy - 4, col);
          }
          ctx.strokeStyle = '#090D16';
          ctx.lineWidth = 3;
          ctx.strokeText(label, sx, sy);
          ctx.fillStyle = col;
          ctx.fillText(label, sx, sy);
        }
      }

      // 0c. Projected Destructible Building Hardness Tier (`T1..T6`), Structural HP Bar & Jenga Floor/Vault Pips!
      for (const bo of (engine.buildingDestruction?.getVisibleBuildingOverlays?.(5) || [])) {
        const pt = engine.hd2d.projectToScreen(bo.x, bo.y, bo.zPx || 110);
        if (!pt.visible) continue;
        const sx = Math.round(pt.x);
        const sy = Math.round(pt.y);
        const barW = bo.kind === 'mega_landmark' ? 96 : 68;
        const pct = Math.max(0, Math.min(1, bo.hp / Math.max(1, bo.maxHp)));

        // Tier tag + building title
        const tagTxt = `${bo.tierTag} ${bo.title}`;
        ctx.font = '900 10.5px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        const tw = ctx.measureText(tagTxt).width;
        drawCanvasGoldBarIcon(ctx, sx - tw * 0.5 - 10, sy - 16, 0.85);
        ctx.strokeStyle = '#090D16';
        ctx.lineWidth = 3;
        ctx.strokeText(tagTxt, sx + 3, sy - 12);
        ctx.fillStyle = bo.canCrush ? '#FEF08A' : '#FCA5A5';
        ctx.fillText(tagTxt, sx + 3, sy - 12);

        // Structural HP bar
        ctx.fillStyle = '#090D16';
        ctx.fillRect(sx - barW * 0.5 - 1, sy - 8, barW + 2, 7);
        ctx.fillStyle = bo.canCrush ? bo.tierColor : '#64748B';
        ctx.fillRect(sx - barW * 0.5, sy - 7, Math.round(barW * pct), 5);

        // Jenga Slice Pips for Procedural Mega-Landmarks (GoldVault in bright gold, ShieldCore in neon cyan!)
        if (bo.slicePips?.length) {
          const n = bo.slicePips.length;
          const pipW = Math.max(6, Math.floor((barW - (n - 1) * 2) / n));
          const totalPipW = n * pipW + (n - 1) * 2;
          let px0 = Math.round(sx - totalPipW * 0.5);
          for (let k = 0; k < n; k++) {
            const sp = bo.slicePips[k];
            ctx.fillStyle = sp.intact && sp.isShield ? '#083344' : '#090D16';
            ctx.fillRect(px0 - 1, sy + 1, pipW + 2, 5);
            ctx.fillStyle = !sp.intact
              ? '#1E293B'
              : (sp.isVault ? '#FACC15' : sp.isShield ? '#22D3EE' : '#38BDF8');
            ctx.fillRect(px0, sy + 2, pipW, 3);
            px0 += pipW + 2;
          }
        }
      }
    }

    // 1. Projected Enemy Telegraph (!), Elite Labels, Boss BREAK Tag & HP Bars
    if (!inChoiceCamera && !inFinaleCinema) {
      for (const e of engine.enemies) {
        if (e.hp <= 0) continue;
        const headH = (e.elevationPx || 0) + (e.isBoss ? 92 : e.isElite ? 76 : 64);
        const pt = engine.hd2d.projectToScreen(e.x, e.y, headH);
        if (!pt.visible) continue;
        const sx = Math.round(pt.x);
        const sy = Math.round(pt.y);
        if (e.isBoss && (e.staggerTimer || 0) > 0) {
          const breakTxt = 'BREAK 破防硬直 (1.65x)!';
          ctx.font = '900 13px "PingFang SC", sans-serif';
          ctx.textAlign = 'center';
          const tw = ctx.measureText(breakTxt).width;
          drawCanvasBreakBadge(ctx, sx - tw * 0.5 - 12, sy - 22, '#F43F5E');
          ctx.strokeStyle = '#090D16';
          ctx.lineWidth = 3;
          ctx.strokeText(breakTxt, sx + 4, sy - 18);
          ctx.fillStyle = '#FACC15';
          ctx.fillText(breakTxt, sx + 4, sy - 18);
        } else if (e.windup > 0) {
          ctx.fillStyle = '#090D16';
          ctx.fillRect(sx - 13, sy - 34, 26, 26);
          ctx.fillStyle = '#F43F5E';
          ctx.fillRect(sx - 11, sy - 32, 22, 22);
          ctx.fillStyle = '#FEF08A';
          ctx.font = '900 16px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('!', sx, sy - 15);
        }
        if (e.isElite && e.eliteName) {
          const themeCol = engine.episode?.themeColor || '#FACC15';
          ctx.font = '900 11px "PingFang SC", sans-serif';
          ctx.textAlign = 'center';
          const tw = ctx.measureText(e.eliteName).width;
          drawCanvasPixelDiamond(ctx, sx - tw * 0.5 - 9, sy - 18, 4, themeCol);
          ctx.strokeStyle = '#090D16';
          ctx.lineWidth = 3;
          ctx.strokeText(e.eliteName, sx + 3, sy - 14);
          ctx.fillStyle = themeCol;
          ctx.fillText(e.eliteName, sx + 3, sy - 14);
        }
        if (!e.isBoss && (e.hp < e.maxHp || e.isElite)) {
          const bw = e.isElite ? 48 : 34;
          ctx.fillStyle = '#090D16';
          ctx.fillRect(sx - bw * 0.5 - 1, sy - 7, bw + 2, 6);
          ctx.fillStyle = e.isElite ? '#FACC15' : '#F43F5E';
          ctx.fillRect(sx - bw * 0.5, sy - 6, Math.round(bw * (e.hp / e.maxHp)), 4);
        }
      }
    }

    // 2. Projected Floating Combat Damage Numbers & World Discovery Prompts
    for (const ft of engine.floatTexts) {
      const pt = engine.hd2d.projectToScreen(ft.x, ft.y, (engine.player?.elevationPx || 0) + 48);
      if (!pt.visible) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.45);
      ctx.font = `900 ${Math.round(16 * ft.scale)}px "PingFang SC", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#090D16';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, Math.round(pt.x), Math.round(pt.y));
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(pt.x), Math.round(pt.y));
      ctx.restore();
    }

    // 3. Projected Dialogue / Indoor NPC / Beast Lore Speech Bubbles
    for (const b of engine.bubbles) {
      if (!b.target) continue;
      const lift = b.target.isBoss ? 104 : b.target.isElite ? 84 : 74;
      const pt = engine.hd2d.projectToScreen(b.target.x, b.target.y, lift);
      if (!pt.visible) continue;
      const bx = Math.round(pt.x);
      const by = Math.round(pt.y);
      ctx.save();
      ctx.font = 'bold 13px "PingFang SC", system-ui, sans-serif';
      const tw = Math.min(310, ctx.measureText(b.text).width + 22);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#090D16';
      ctx.lineWidth = 3;
      ctx.fillRect(bx - tw * 0.5, by - 22, tw, 28);
      ctx.strokeRect(bx - tw * 0.5, by - 22, tw, 28);
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'center';
      ctx.fillText(b.text, bx, by - 4, tw - 12);
      ctx.restore();
    }

    // 4. Screen-space Dynamic Weather + 3D Offscreen Wayfinder + Letterbox + Big-World Minimap + Drag Joystick + Iris Transition
    engine.scene.renderScreenWeather(ctx, w, h, engine.currentWeather?.fx, engine.elapsed, rawDt);
    if (!inDirectorCutscene && !inChoiceCamera && !inFinaleCinema) {
      renderZoneWayfinder(ctx, w, h, 0, 0, engine);
      renderCutsceneLetterbox(ctx, w, h, engine.cutscene);
      renderMinimap(ctx, w, h, engine);
    }
    engine.dragCtrl.renderPixelJoystick(ctx, { accent: engine.episode?.themeColor || '#FACC15' });
    engine.sceneTransition.render(ctx, w, h);
    ctx.restore();
    return;
  }

  // ==================== FALLBACK 2D RENDERER ====================
  const focusX = engine.cutscene ? engine.cutscene.focusX : engine.player.x;
  const focusY = engine.cutscene ? engine.cutscene.focusY : engine.player.y;
  const targetZoom = engine.cutscene ? engine.cutscene.zoom : 0.88;
  const smooth = 1 - Math.exp(-rawDt * (engine.cutscene ? 6.5 : 9));
  engine.camZoom += (targetZoom - engine.camZoom) * smooth;

  const horizonH = Math.max(118, Math.min(182, Math.round(h * 0.24)));
  const visW = w / engine.camZoom;
  const visH = (h - horizonH) / engine.camZoom;
  const ww = engine.scene?.worldW || ARENA_W;
  const wh = engine.scene?.worldH || ARENA_H;
  const targetCamX = ww > visW ? clamp(focusX - visW * 0.5, 0, ww - visW) : (ww - visW) * 0.5;
  const targetCamY = wh > visH ? clamp(focusY - visH * 0.86, 0, wh - visH) : (wh - visH) * 0.5;
  engine.camX += (targetCamX - engine.camX) * smooth;
  engine.camY += (targetCamY - engine.camY) * smooth;

  const shk = engine.shake.update(rawDt, engine.elapsed);
  const camX = Math.round(engine.camX + shk.x);
  const camY = Math.round(engine.camY + shk.y);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#070B14';
  ctx.fillRect(0, 0, w, h);
  engine.scene.renderParallaxHorizon(ctx, w, h, camX, camY, engine.elapsed);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizonH - 4, w, h - horizonH + 4);
  ctx.clip();
  ctx.translate(0, horizonH - 4);
  if (Math.abs(engine.camZoom - 1.0) > 0.002) ctx.scale(engine.camZoom, engine.camZoom);
  ctx.translate(-camX, -camY);

  const sceneEp = engine._sceneEpisodeProxy();
  engine.scene.renderFloor(ctx, sceneEp, engine.actIndex, engine.elapsed);
  for (const hz of engine.bossHazards) drawPixelBossHazard(ctx, hz);

  const renderables = [];
  for (const pr of engine.props) {
    if (pr.alive) renderables.push({ kind: 'prop', y: pr.y + 6, ref: pr });
  }
  for (const e of engine.enemies) {
    if (e.hp > 0) renderables.push({ kind: 'enemy', y: e.y + 8, ref: e });
  }
  renderables.push({ kind: 'player', y: engine.player.y + 8, ref: engine.player });
  renderables.sort((a, b) => a.y - b.y);

  // 2D Fallback High-Speed Pixel Afterimage Ghosts
  for (const gh of (engine.afterimages || [])) {
    const a = Math.max(0.18, Math.min(0.62, (gh.life || 0.1) / Math.max(0.05, gh.maxLife || 0.22)));
    ctx.save();
    ctx.globalAlpha = a;
    engine.player.rig?.render(ctx, gh.x, gh.y, { facing: gh.facing ?? engine.player.facing, hitFlash: true, isFever: false });
    ctx.restore();
  }

  for (const item of renderables) {
    if (item.kind === 'prop') {
      engine.scene.renderProp(ctx, item.ref, engine.elapsed);
    } else if (item.kind === 'player') {
      const p = engine.player;
      p.rig?.render(ctx, p.x, p.y, { facing: p.facing, hitFlash: p.hitFlash > 0, isFever: p.rage >= 100 });
    } else {
      const e = item.ref;
      const sq = SquashStretch.computeHitScale(e.hitFlash, 1.0);
      if (e.isElite || (e.isBoss && e.bossPhase >= 3)) {
        drawPixelRing(ctx, e.x, e.y + 6, e.radius + 10, '#F43F5E', 2, 2, 0.7);
      }
      e.rig?.render(ctx, e.x, e.y, { facing: e.facing, hitFlash: e.hitFlash > 0, scaleMult: (sq.sx + sq.sy) * 0.5 });
    }
  }

  for (const pr of engine.projectiles) {
    if (pr.kind === 'sword_crescent') drawPixelSwordCrescent(ctx, { ...pr, maxLife: 0.85 });
  }
  for (const b of engine.enemyProjectiles) drawPixelProjectile(ctx, b);
  for (const fx of engine.effects) renderPixelVfxItem(ctx, fx);
  ctx.restore();
  ctx.restore();

  engine.scene.renderScreenWeather(ctx, w, h, engine.currentWeather?.fx, engine.elapsed, rawDt);
  renderZoneWayfinder(ctx, w, h, camX, camY, engine);
  renderCutsceneLetterbox(ctx, w, h, engine.cutscene);
  renderMinimap(ctx, w, h, engine);
  engine.dragCtrl.renderPixelJoystick(ctx, { accent: engine.episode?.themeColor || '#FACC15' });
  engine.sceneTransition.render(ctx, w, h);
}
