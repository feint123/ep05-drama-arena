/**
 * WeatherAtmosphereRenderer — 屏幕空间天气粒子、HD-2D 暗角/光池与地面持久贴花
 */

export function createWeatherDrops(worldW, worldH, count = 84) {
  const drops = [];
  for (let i = 0; i < count; i++) {
    drops.push({
      x: Math.random() * worldW,
      y: Math.random() * worldH,
      sp: 90 + Math.random() * 140,
      sz: 2 + (i % 3),
      ph: Math.random() * 6.28,
    });
  }
  return drops;
}

export function renderHd2dLightPools(ctx, lights, timeSec) {
  ctx.save();
  for (const l of lights || []) {
    const flick = 0.08 + Math.sin(timeSec * 3.4 + l.x * 0.02) * 0.02;
    ctx.fillStyle = l.color || '#FEF08A';
    ctx.globalAlpha = flick;
    const rw = Math.round(l.r * 0.72);
    const rh = Math.round(l.r * 0.36);
    ctx.fillRect(Math.round(l.x - rw * 0.5), Math.round(l.y - rh * 0.5), rw, rh);
  }
  ctx.restore();
}

export function renderScreenWeather(ctx, w, h, fx, elapsed, dt = 0.016, weatherDrops = []) {
  if (!fx || fx === 'none') return;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (const d of weatherDrops) {
    if (fx === 'rain' || fx === 'thunder_rain') {
      d.x -= 95 * dt;
      d.y += d.sp * 3.2 * dt;
      if (d.y > h) { d.y = -12; d.x = Math.random() * (w + 180); }
      if (d.x < -20) d.x = w + 40;
      ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.fillRect(Math.round(d.x), Math.round(d.y), 2, 10);
    } else if (fx === 'petals' || fx === 'leaves') {
      d.x += (34 + Math.sin(elapsed * 2 + d.ph) * 26) * dt;
      d.y += d.sp * 0.55 * dt;
      if (d.y > h) { d.y = -8; d.x = Math.random() * w; }
      if (d.x > w + 12) d.x = -8;
      ctx.fillStyle = fx === 'petals' ? '#FDA4AF' : '#86EFAC';
      ctx.fillRect(Math.round(d.x), Math.round(d.y), 4, 4);
    } else if (fx === 'blizzard') {
      d.x -= 130 * dt;
      d.y += d.sp * 1.4 * dt;
      if (d.y > h) { d.y = -8; d.x = Math.random() * (w + 160); }
      if (d.x < -12) d.x = w + 12;
      ctx.fillStyle = 'rgba(241, 245, 249, 0.8)';
      ctx.fillRect(Math.round(d.x), Math.round(d.y), d.sz, d.sz);
    } else if (fx === 'blood_mist') {
      d.x += Math.sin(elapsed + d.ph) * 18 * dt;
      d.y -= 20 * dt;
      if (d.y < -12) { d.y = h + 8; d.x = Math.random() * w; }
      ctx.fillStyle = 'rgba(244, 63, 94, 0.42)';
      ctx.fillRect(Math.round(d.x), Math.round(d.y), 4, 4);
    }
  }
  ctx.restore();
}

export function renderHd2dAtmosphere(ctx, w, h, sceneId) {
  ctx.save();
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.36, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, sceneId === 'ep03_rule_horror' ? 'rgba(9, 6, 20, 0.36)' : 'rgba(15, 23, 42, 0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function stampFloorDecal(decalCtx, kind, x, y, color = '#0F172A') {
  const c = decalCtx;
  const rx = Math.round(x);
  const ry = Math.round(y);
  c.save();
  c.imageSmoothingEnabled = false;
  if (kind === 'crater' || kind === 'scorch') {
    c.fillStyle = 'rgba(15, 23, 42, 0.42)';
    c.fillRect(rx - 14, ry - 6, 28, 12);
    c.fillStyle = 'rgba(15, 23, 42, 0.62)';
    c.fillRect(rx - 8, ry - 4, 16, 8);
  } else if (kind === 'wine' || kind === 'blood_ink') {
    c.fillStyle = kind === 'blood_ink' ? 'rgba(244, 63, 94, 0.48)' : 'rgba(185, 28, 28, 0.42)';
    c.fillRect(rx - 14, ry - 6, 28, 10);
    c.fillRect(rx - 8, ry + 4, 18, 4);
  } else if (kind === 'paper') {
    c.fillStyle = '#F8FAFC';
    c.fillRect(rx - 5, ry - 3, 10, 6);
    c.fillStyle = '#E11D48';
    c.fillRect(rx - 3, ry - 1, 6, 2);
  } else {
    c.fillStyle = color;
    c.fillRect(rx - 4, ry - 2, 8, 4);
  }
  c.restore();
}
