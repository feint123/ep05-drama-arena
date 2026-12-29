import { SquashStretch } from '../../engine/index.bac09bba.js';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function renderSandboxFrame(ctx, state, shake, { worldW, worldH, rawDt }) {
  const w = state.viewW;
  const h = state.viewH;
  const p = state.player;
  const z = state.zoom;
  const shk = shake.update(rawDt, state.elapsed);

  const viewWorldW = w / z;
  const viewWorldH = h / z;
  const rawCamX = p.x - viewWorldW * 0.44;
  const rawCamY = p.y - viewWorldH * 0.5;
  const maxCamX = Math.max(0, worldW - viewWorldW);
  const maxCamY = Math.max(0, worldH - viewWorldH);
  const camX = (viewWorldW >= worldW ? (worldW - viewWorldW) * 0.5 : clamp(rawCamX, 0, maxCamX)) + shk.x;
  const camY = (viewWorldH >= worldH ? (worldH - viewWorldH) * 0.5 : clamp(rawCamY, 0, maxCamY)) + shk.y;
  state.mouseWorldX = camX + state.mouseX / z;
  state.mouseWorldY = camY + state.mouseY / z;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#070B14';
  ctx.fillRect(0, 0, w, h);

  ctx.scale(z, z);
  ctx.translate(-Math.round(camX), -Math.round(camY));

  // Arena Floor Grid (Clean 16-bit Training Dojo Tiles)
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(40, 80, worldW - 80, worldH - 120);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1;
  for (let gx = 40; gx <= worldW - 40; gx += 48) {
    ctx.beginPath(); ctx.moveTo(gx, 80); ctx.lineTo(gx, worldH - 40); ctx.stroke();
  }
  for (let gy = 80; gy <= worldH - 40; gy += 48) {
    ctx.beginPath(); ctx.moveTo(40, gy); ctx.lineTo(worldW - 40, gy); ctx.stroke();
  }
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(40, 80, worldW - 80, worldH - 120);

  // Wind indicator lines on floor
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) {
    const wx = ((worldW - (state.elapsed * (state.windSpeed * 2.4) + i * 173)) % (worldW - 120) + (worldW - 120)) % (worldW - 120) + 60;
    const wy = 130 + (i * 57) % (worldH - 220);
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx - 16 - state.windSpeed * 0.25, wy); ctx.stroke();
  }

  // Dash Afterimages
  for (const ai of state.afterimages) {
    ctx.save();
    ctx.globalAlpha = (ai.life / ai.maxLife) * 0.32;
    p.rig?.render(ctx, ai.x, ai.y, { facing: ai.facing, hitFlash: true });
    ctx.restore();
  }

  // Y-Sorted Entities
  const actors = [
    ...state.dummies.map((d) => ({ kind: 'dummy', y: d.y, ref: d })),
    { kind: 'player', y: p.y, ref: p },
  ].sort((a, b) => a.y - b.y);

  for (const act of actors) {
    if (act.kind === 'player') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
      p.rig?.render(ctx, p.x, p.y, { facing: p.facing, hitFlash: p.hitFlash > 0, isFever: state.combo >= 10 });
    } else {
      const d = act.ref;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(d.x, d.y + 2, d.radius + 6, 7, 0, 0, Math.PI * 2); ctx.fill();
      const sq = SquashStretch.computeHitScale(d.hitFlash, 1.0);
      d.rig.render(ctx, d.x, d.y, { facing: d.facing, hitFlash: d.hitFlash > 0, scaleMult: (sq.sx + sq.sy) * 0.5 });

      const topY = d.y - (d.isBoss ? 116 : 84);
      if (d.windup > 0) {
        ctx.fillStyle = '#F43F5E';
        ctx.fillRect(Math.round(d.x - 10), Math.round(topY - 26), 20, 20);
        ctx.fillStyle = '#FEF08A';
        ctx.font = '900 15px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('!', Math.round(d.x), Math.round(topY - 11));
      }
      const bw = d.isBoss ? 64 : 44;
      ctx.fillStyle = '#090D16';
      ctx.fillRect(Math.round(d.x - bw * 0.5 - 1), Math.round(topY - 5), bw + 2, 6);
      ctx.fillStyle = d.isBoss ? '#A855F7' : d.isElite ? '#FACC15' : '#F43F5E';
      ctx.fillRect(Math.round(d.x - bw * 0.5), Math.round(topY - 4), Math.round(bw * (d.hp / d.maxHp)), 4);
      ctx.font = '700 10px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(d.label, Math.round(d.x), Math.round(topY - 9));
    }
  }

  // Projectiles
  for (const pr of state.projectiles) {
    ctx.save();
    ctx.translate(Math.round(pr.x), Math.round(pr.y));
    ctx.rotate(pr.angle);
    if (pr.kind === 'arrow' || pr.kind === 'power_arrow') {
      const len = pr.kind === 'power_arrow' ? 28 : 20;
      ctx.fillStyle = pr.color;
      ctx.fillRect(-len * 0.5, -2, len, 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-len * 0.2, -1, len * 0.7, 2);
    } else if (pr.kind === 'bullet' || pr.kind === 'snipe_bolt' || pr.kind === 'pellet') {
      const len = pr.kind === 'snipe_bolt' ? 34 : pr.kind === 'pellet' ? 10 : 18;
      ctx.fillStyle = pr.color;
      ctx.fillRect(-len * 0.5, -1.5, len, 3);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, -1, len * 0.5, 2);
    } else if (pr.kind === 'cannon_orb') {
      ctx.fillStyle = '#F97316';
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = pr.color;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(-6, 0, 20, -0.9, 0.9); ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-4, 0, 18, -0.7, 0.7); ctx.stroke();
    }
    ctx.restore();
  }

  // Effects
  for (const fx of state.effects) {
    const t = Math.max(0, fx.life / fx.maxLife);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (fx.kind === 'ring') {
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 5 * t;
      ctx.globalAlpha = t;
      ctx.beginPath(); ctx.arc(fx.x, fx.y, fx.r * (1.15 - t * 0.75), 0, Math.PI * 2); ctx.stroke();
    } else if (fx.kind === 'slash') {
      ctx.translate(fx.x, fx.y);
      ctx.rotate(fx.angle);
      if (fx.flip) ctx.scale(1, -1);
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 14 * t;
      ctx.globalAlpha = t;
      ctx.beginPath(); ctx.arc(0, 0, fx.r * 0.75, -1.1, 1.1); ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4 * t;
      ctx.beginPath(); ctx.arc(0, 0, fx.r * 0.78, -0.9, 0.9); ctx.stroke();
    }
    ctx.restore();
  }

  // Particles & Floating Numbers
  for (const pt of state.particles) {
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  for (const ft of state.floatTexts) {
    ctx.save();
    ctx.globalAlpha = clamp((ft.life / ft.maxLife) * 1.4, 0, 1);
    ctx.font = `900 ${Math.round(14 * ft.scale)}px "PingFang SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#090D16';
    ctx.lineWidth = 3;
    ctx.strokeText(ft.text, Math.round(ft.x), Math.round(ft.y));
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    ctx.restore();
  }

  ctx.restore();

  // Telemetry update
  document.getElementById('statClip').textContent = `${p.rig?.action || 'idle'} (${p.rig?.curPose || ''})`;
  document.getElementById('statCombo').textContent = `${state.combo} HIT · ${p.rig?.viewDir || 'down_side'}`;
  const windName = state.windSpeed >= 100 ? '狂风' : state.windSpeed >= 50 ? '强风' : '微风';
  document.getElementById('statEnv').textContent = `${state.zoom.toFixed(1)}x · ${windName}`;
}
