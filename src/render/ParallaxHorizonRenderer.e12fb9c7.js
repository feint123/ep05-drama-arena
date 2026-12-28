/**
 * ParallaxHorizonRenderer — HD-2D 高视角多层视差远景渲染器
 *
 * 在画面顶部 22%~26% 渲染三层景深视差远景（含大气色彩透视、动态远景素材、体积光束与云海）：
 * - 都市外卖战神：黄昏晚霞 + 远景霓虹摩天高楼天际线 + 高架桥流动车流光轨 + 塔吊水塔
 * - 玄幻修仙世界：金色体积天光 + 多层悬浮仙山（飞檐仙宫 + 动态像素瀑布）+ 滚动云海 + 御剑修士流光 + 盘旋仙鹤
 * - 规则怪谈世界：血月雨夜 + 压迫感老旧筒子楼/动物园诡异摩天轮 + 扫射监控红光 + 窗内发光白眼黑影
 */

function snap2(v) {
  return Math.round(v / 2) * 2;
}

export function renderParallaxHorizon(ctx, w, h, camX, camY, sceneId, episodeId, elapsed) {
  const horizonH = Math.max(118, Math.min(182, Math.round(h * 0.24)));
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Clip strictly to top horizon band (plus subtle atmospheric blend seam)
  ctx.beginPath();
  ctx.rect(0, 0, w, horizonH + 14);
  ctx.clip();

  if (sceneId === 'ep02_cultivation_sys') {
    _renderXianxiaHorizon(ctx, w, horizonH, camX, elapsed);
  } else if (sceneId === 'ep03_rule_horror') {
    _renderHorrorHorizon(ctx, w, horizonH, camX, episodeId, elapsed);
  } else {
    _renderUrbanHorizon(ctx, w, horizonH, camX, elapsed);
  }

  // Subtle HD-2D atmospheric depth-haze transition into midground world
  const seam = ctx.createLinearGradient(0, horizonH - 18, 0, horizonH + 14);
  if (sceneId === 'ep02_cultivation_sys') {
    seam.addColorStop(0, 'rgba(224, 242, 254, 0)');
    seam.addColorStop(0.55, 'rgba(186, 230, 253, 0.34)');
    seam.addColorStop(1, 'rgba(15, 23, 42, 0)');
  } else if (sceneId === 'ep03_rule_horror') {
    seam.addColorStop(0, 'rgba(9, 13, 22, 0)');
    seam.addColorStop(0.6, 'rgba(9, 13, 22, 0.55)');
    seam.addColorStop(1, 'rgba(9, 13, 22, 0)');
  } else {
    seam.addColorStop(0, 'rgba(251, 146, 60, 0)');
    seam.addColorStop(0.55, 'rgba(30, 27, 75, 0.36)');
    seam.addColorStop(1, 'rgba(9, 13, 22, 0)');
  }
  ctx.fillStyle = seam;
  ctx.fillRect(0, horizonH - 18, w, 32);

  ctx.restore();
  return horizonH;
}

// ==================== 1. 都市外卖战神：黄昏霓虹摩天楼 + 高架车流光轨 ====================
function _renderUrbanHorizon(ctx, w, hh, camX, elapsed) {
  // Layer 0: Warm dusk sunset sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, hh);
  sky.addColorStop(0, '#1B1A3C');
  sky.addColorStop(0.36, '#4C2A62');
  sky.addColorStop(0.72, '#B44B4E');
  sky.addColorStop(1, '#F59E56');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, hh);

  // Pixel dusk clouds drifting slowly (0.04x parallax)
  const cloudScroll = camX * 0.04 + elapsed * 4;
  for (let i = 0; i < 8; i++) {
    const cx = snap2(((i * 230 - cloudScroll) % (w + 260) + (w + 260)) % (w + 260) - 130);
    const cy = 14 + (i % 3) * 18;
    const cw = 72 + (i % 3) * 28;
    ctx.fillStyle = 'rgba(253, 186, 116, 0.32)';
    ctx.fillRect(cx, cy + 6, cw, 10);
    ctx.fillStyle = 'rgba(254, 215, 170, 0.48)';
    ctx.fillRect(cx + 12, cy, cw - 24, 8);
  }

  // Layer 1: Far Distant Skyscraper Skyline (0.12x parallax)
  const farScroll = camX * 0.12;
  const farSpan = 1280;
  const farTowers = [
    { x: 20, w: 46, h: 98, col: '#2D2B55', lit: '#38BDF8', spire: true },
    { x: 74, w: 62, h: 124, col: '#252448', lit: '#FDE047', beacon: true },
    { x: 146, w: 40, h: 86, col: '#312E5E', lit: '#F472B6' },
    { x: 196, w: 72, h: 138, col: '#1F2042', lit: '#38BDF8', neonTop: '#22D3EE', beacon: true },
    { x: 280, w: 52, h: 102, col: '#2E2A54', lit: '#FDBA74' },
    { x: 344, w: 66, h: 118, col: '#242346', lit: '#38BDF8', spire: true },
    { x: 422, w: 48, h: 92, col: '#332C59', lit: '#FDE047' },
    { x: 484, w: 78, h: 132, col: '#202144', lit: '#FB7185', neonTop: '#FACC15', beacon: true },
    { x: 576, w: 44, h: 82, col: '#2F2C56', lit: '#FDBA74' },
    { x: 632, w: 64, h: 116, col: '#252448', lit: '#38BDF8', crane: true },
    { x: 710, w: 56, h: 96, col: '#322B56', lit: '#FDE047' },
    { x: 780, w: 74, h: 128, col: '#1E2040', lit: '#22D3EE', spire: true, beacon: true },
    { x: 868, w: 50, h: 90, col: '#2E2A54', lit: '#FDBA74' },
    { x: 932, w: 68, h: 122, col: '#242346', lit: '#F472B6', neonTop: '#38BDF8' },
    { x: 1014, w: 54, h: 98, col: '#312C58', lit: '#FDE047' },
    { x: 1082, w: 76, h: 134, col: '#1F2144', lit: '#38BDF8', beacon: true },
    { x: 1172, w: 58, h: 104, col: '#2C2952', lit: '#FDBA74', crane: true },
  ];

  const blinkOn = Math.floor(elapsed * 2.2) % 2 === 0;
  for (let rep = -1; rep <= Math.ceil(w / farSpan) + 1; rep++) {
    const baseOffset = rep * farSpan - (farScroll % farSpan);
    for (const t of farTowers) {
      const tx = snap2(baseOffset + t.x);
      if (tx + t.w < -40 || tx > w + 40) continue;
      const th = Math.min(hh - 14, Math.round(t.h * (hh / 168)));
      const ty = hh - th;

      // Tower silhouette + subtle right sunlit rim
      ctx.fillStyle = t.col;
      ctx.fillRect(tx, ty, t.w, th);
      ctx.fillStyle = 'rgba(251, 146, 60, 0.22)';
      ctx.fillRect(tx + t.w - 4, ty, 4, th);

      // Glass window pixel grid
      ctx.fillStyle = t.lit;
      for (let wy = ty + 8; wy < hh - 26; wy += 10) {
        for (let wx = tx + 6; wx < tx + t.w - 8; wx += 10) {
          if (((wx * 3 + wy * 7) % 5) !== 0) {
            ctx.globalAlpha = ((wx + wy) % 3 === 0) ? 0.65 : 0.34;
            ctx.fillRect(wx, wy, 4, 4);
          }
        }
      }
      ctx.globalAlpha = 1;

      if (t.neonTop) {
        ctx.fillStyle = t.neonTop;
        ctx.fillRect(tx + 4, ty + 2, t.w - 8, 4);
      }
      if (t.spire) {
        ctx.fillStyle = '#475569';
        ctx.fillRect(tx + Math.floor(t.w * 0.5) - 1, ty - 18, 2, 18);
      }
      if (t.beacon && blinkOn) {
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(tx + Math.floor(t.w * 0.5) - 2, ty - (t.spire ? 20 : 4), 4, 4);
      }
      if (t.crane) {
        ctx.fillStyle = '#7C2D12';
        ctx.fillRect(tx + 12, ty - 20, 4, 20);
        ctx.fillRect(tx - 6, ty - 20, 44, 4);
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(tx + 30, ty - 16, 2, 10);
      }
    }
  }

  // Layer 2: Elevated Urban Highway Viaduct with Animated Headlight/Taillight Traffic (0.28x parallax)
  const viaY = hh - 34;
  const viaScroll = camX * 0.28;
  // Concrete bridge piers
  ctx.fillStyle = '#2A2744';
  const pierSpacing = 144;
  const pierOff = -((viaScroll % pierSpacing + pierSpacing) % pierSpacing);
  for (let px = pierOff; px < w + pierSpacing; px += pierSpacing) {
    ctx.fillRect(snap2(px), viaY + 10, 14, 28);
    ctx.fillStyle = '#1E1B33';
    ctx.fillRect(snap2(px + 10), viaY + 10, 4, 28);
    ctx.fillStyle = '#2A2744';
  }
  // Viaduct deck & guardrail
  ctx.fillStyle = '#1F2238';
  ctx.fillRect(0, viaY, w, 12);
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, viaY - 2, w, 4);
  ctx.fillStyle = '#FDBA74';
  ctx.globalAlpha = 0.35;
  ctx.fillRect(0, viaY - 2, w, 2);
  ctx.globalAlpha = 1;

  // Flowing elevated highway cars (eastbound white/gold headlights + westbound crimson taillights!)
  for (let i = 0; i < 14; i++) {
    const east = i % 2 === 0;
    const spd = east ? 92 + (i % 3) * 26 : -(84 + (i % 4) * 22);
    const rawX = (i * 118 + elapsed * spd - viaScroll) % (w + 160);
    const cx = snap2((rawX + w + 160) % (w + 160) - 80);
    const cy = east ? viaY - 4 : viaY + 2;
    // Motion light trail
    ctx.fillStyle = east ? 'rgba(254, 240, 138, 0.45)' : 'rgba(244, 63, 94, 0.48)';
    ctx.fillRect(east ? cx - 18 : cx + 8, cy, 18, 2);
    // Tiny vehicle body + bright light pixel
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(cx, cy - 2, 10, 4);
    ctx.fillStyle = east ? '#FEF08A' : '#FB7185';
    ctx.fillRect(east ? cx + 8 : cx, cy - 2, 4, 4);
  }

  // Layer 3: Mid-near city rooftops & sagging pixel power lines (0.45x parallax)
  const wireScroll = camX * 0.45;
  const poleGap = 240;
  const poleOff = -((wireScroll % poleGap + poleGap) % poleGap);
  ctx.fillStyle = '#161729';
  for (let px = poleOff; px < w + poleGap; px += poleGap) {
    const x0 = snap2(px);
    ctx.fillRect(x0, hh - 48, 4, 48);
    ctx.fillRect(x0 - 8, hh - 44, 20, 2);
    // Stepped sagging pixel wire to next pole
    for (let s = 0; s < poleGap; s += 16) {
      const t = s / poleGap;
      const sag = Math.round(Math.sin(t * Math.PI) * 10);
      ctx.fillRect(x0 + s, hh - 42 + sag, 16, 1);
      ctx.fillRect(x0 + s, hh - 36 + sag, 16, 1);
    }
  }
}

// ==================== 2. 玄幻修仙世界：悬浮仙山 + 飞瀑 + 云海 + 御剑修士 + 仙鹤 ====================
function _renderXianxiaHorizon(ctx, w, hh, camX, elapsed) {
  // Layer 0: Celestial jade-gold dawn sky
  const sky = ctx.createLinearGradient(0, 0, 0, hh);
  sky.addColorStop(0, '#0F2A3D');
  sky.addColorStop(0.42, '#1E5B70');
  sky.addColorStop(0.78, '#6BB6B8');
  sky.addColorStop(1, '#E0F2FE');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, hh);

  // Diagonal volumetric golden God Rays sweeping softly from top-left
  ctx.save();
  for (let r = 0; r < 5; r++) {
    const rx = (r * 210 + Math.sin(elapsed * 0.4 + r) * 18) % (w + 180) - 60;
    const grad = ctx.createLinearGradient(rx, 0, rx + 90, hh);
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
    grad.addColorStop(0.65, 'rgba(254, 249, 195, 0.08)');
    grad.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx + 56, 0);
    ctx.lineTo(rx + 148, hh);
    ctx.lineTo(rx + 74, hh);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Layer 1: Far Misty Mountain Peaks Silhouette (0.08x parallax)
  const peakScroll = camX * 0.08;
  const peakSpan = 960;
  const peaks = [
    { x: 40, w: 120, h: 98 },
    { x: 210, w: 96, h: 124 },
    { x: 380, w: 140, h: 108 },
    { x: 590, w: 112, h: 132 },
    { x: 770, w: 130, h: 102 },
  ];
  for (let rep = -1; rep <= Math.ceil(w / peakSpan) + 1; rep++) {
    const off = rep * peakSpan - (peakScroll % peakSpan);
    for (const p of peaks) {
      const px = snap2(off + p.x);
      if (px + p.w < -40 || px > w + 40) continue;
      const ph = Math.round(p.h * (hh / 168));
      ctx.fillStyle = '#2B6170';
      // Stepped pixel mountain silhouette
      for (let step = 0; step < ph; step += 6) {
        const ratio = step / ph;
        const sw = snap2(p.w * ratio + 12);
        ctx.fillRect(px + Math.floor((p.w - sw) * 0.5), hh - ph + step, sw, 6);
      }
    }
  }

  // Layer 2: Dramatic Floating Immortal Mountains (悬浮仙山) with Jade Palaces & Pixel Waterfalls! (0.20x parallax)
  const islScroll = camX * 0.20;
  const islSpan = 1120;
  const islands = [
    { x: 90, y: 56, w: 132, h: 48, hasPalace: true, waterfall: 0.72, bobPhase: 0 },
    { x: 390, y: 42, w: 156, h: 54, hasPagoda: true, waterfall: 0.34, bobPhase: 1.8 },
    { x: 720, y: 62, w: 118, h: 44, hasPalace: true, waterfall: 0.58, bobPhase: 3.4 },
    { x: 940, y: 48, w: 138, h: 50, hasPagoda: true, waterfall: 0.26, bobPhase: 4.9 },
  ];
  for (let rep = -1; rep <= Math.ceil(w / islSpan) + 1; rep++) {
    const off = rep * islSpan - (islScroll % islSpan);
    for (const isl of islands) {
      const ix = snap2(off + isl.x);
      if (ix + isl.w < -60 || ix > w + 60) continue;
      const bob = snap2(Math.sin(elapsed * 1.1 + isl.bobPhase) * 4);
      const iy = snap2(isl.y * (hh / 168) + bob);

      // Inverted tapered floating rock body
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(ix - 2, iy - 2, isl.w + 4, 16);
      ctx.fillStyle = '#475569';
      ctx.fillRect(ix, iy, isl.w, 14);
      ctx.fillStyle = '#334155';
      ctx.fillRect(ix + 12, iy + 14, isl.w - 24, 14);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(ix + 28, iy + 28, isl.w - 56, 12);
      ctx.fillRect(ix + Math.floor(isl.w * 0.5) - 10, iy + 40, 20, 10);

      // Lush emerald grass & glowing spirit moss cap on top of floating island
      ctx.fillStyle = '#15803D';
      ctx.fillRect(ix - 2, iy - 4, isl.w + 4, 8);
      ctx.fillStyle = '#4ADE80';
      ctx.fillRect(ix + 4, iy - 4, isl.w - 8, 4);

      // Distant Jade Palace / Multi-Tier Pagoda on the floating peak!
      if (isl.hasPalace) {
        const px = ix + Math.floor(isl.w * 0.5) - 26;
        const py = iy - 28;
        ctx.fillStyle = '#F3EAD8';
        ctx.fillRect(px + 6, py + 12, 40, 14);
        ctx.fillStyle = '#991B1B';
        ctx.fillRect(px + 10, py + 14, 4, 12);
        ctx.fillRect(px + 38, py + 14, 4, 12);
        // Upturned teal glazed roof (2 tiers)
        ctx.fillStyle = '#0F766E';
        ctx.fillRect(px - 4, py + 8, 60, 6);
        ctx.fillRect(px + 4, py, 44, 8);
        ctx.fillStyle = '#5EEAD4';
        ctx.fillRect(px - 6, py + 6, 8, 2);
        ctx.fillRect(px + 50, py + 6, 8, 2);
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(px + 22, py - 4, 8, 4);
      } else if (isl.hasPagoda) {
        const px = ix + Math.floor(isl.w * 0.5) - 14;
        for (let tier = 0; tier < 3; tier++) {
          const tw = 34 - tier * 8;
          const tx = px + 14 - Math.floor(tw * 0.5);
          const ty = iy - 12 - tier * 10;
          ctx.fillStyle = '#E7DEC8';
          ctx.fillRect(tx + 4, ty, tw - 8, 8);
          ctx.fillStyle = '#0D9488';
          ctx.fillRect(tx - 2, ty - 4, tw + 4, 4);
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(tx - 4, ty - 4, 4, 2);
          ctx.fillRect(tx + tw, ty - 4, 4, 2);
        }
      }

      // Cascading Animated Pixel Waterfall pouring from the floating mountain into the sea of clouds!
      const wfX = snap2(ix + isl.w * isl.waterfall);
      const wfH = Math.max(24, hh - iy + 10);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.72)';
      ctx.fillRect(wfX, iy + 2, 10, wfH);
      ctx.fillStyle = '#E0F2FE';
      const flow = Math.floor(elapsed * 42) % 12;
      for (let fy = iy + flow; fy < hh + 8; fy += 12) {
        ctx.fillRect(wfX + 2, fy, 4, 6);
      }
      // Waterfall mist splash at cloud level
      ctx.fillStyle = 'rgba(240, 249, 255, 0.65)';
      ctx.fillRect(wfX - 6, hh - 16, 22, 8);
    }
  }

  // Layer 2.5: Sword-Flying Cultivators (御剑修士) streaking across the sky + Soaring Spirit Cranes!
  for (let i = 0; i < 4; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const spd = dir * (68 + i * 18);
    const sx = snap2((((i * 310 + elapsed * spd - camX * 0.25) % (w + 220)) + w + 220) % (w + 220) - 110);
    const sy = snap2(24 + i * 22 + Math.sin(elapsed * 2.5 + i) * 5);
    // Glowing cyan/gold sword-qi trail
    ctx.fillStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.5)' : 'rgba(250, 204, 21, 0.45)';
    ctx.fillRect(dir > 0 ? sx - 36 : sx + 12, sy + 4, 36, 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(dir > 0 ? sx - 16 : sx + 12, sy + 4, 16, 2);
    // Tiny flying sword + robed cultivator silhouette
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(sx - 2, sy + 4, 14, 2);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(sx + 2, sy - 4, 4, 8);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(sx + 2, sy - 6, 4, 2);
  }

  // Soaring Red-Crowned White Spirit Cranes (仙鹤)
  for (let c = 0; c < 3; c++) {
    const cx = snap2((((c * 420 - elapsed * (32 + c * 8) - camX * 0.3) % (w + 160)) + w + 160) % (w + 160) - 80);
    const cy = snap2(34 + c * 24 + Math.sin(elapsed * 3.6 + c * 2) * 6);
    const wingUp = Math.sin(elapsed * 7.5 + c * 1.7) > 0;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx, cy, 10, 4);
    ctx.fillRect(cx + 2, wingUp ? cy - 6 : cy + 4, 6, 4);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(cx + 8, cy + 2, 4, 2);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(cx - 2, cy, 2, 2); // red crown
  }

  // Layer 3: Rolling Animated Pixel Sea of Clouds (云海) along lower horizon edge (0.36x parallax)
  const seaScroll = camX * 0.36 + elapsed * 12;
  for (let i = 0; i < Math.ceil(w / 68) + 3; i++) {
    const bx = snap2(i * 68 - ((seaScroll % 68) + 68) % 68 - 34);
    const by = hh - 18 + Math.round(Math.sin(i * 1.3 + elapsed * 0.8) * 3);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.fillRect(bx, by, 76, 20);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fillRect(bx + 10, by - 4, 52, 8);
  }
}

// ==================== 3. 规则怪谈世界：血月雨夜 + 压迫筒子楼/动物园摩天轮 + 监控红光 ====================
function _renderHorrorHorizon(ctx, w, hh, camX, episodeId, elapsed) {
  // Layer 0: Pitch-black eerie storm sky
  const sky = ctx.createLinearGradient(0, 0, 0, hh);
  sky.addColorStop(0, '#04060C');
  sky.addColorStop(0.55, '#0F172A');
  sky.addColorStop(1, '#1E1B2E');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, hh);

  // Glowing Crimson Blood Moon (血月) high in the upper sky so apartment roofs never occlude it!
  const moonX = snap2(w * 0.32 - (camX * 0.02) % 80);
  const moonY = snap2(hh * 0.24);
  ctx.fillStyle = 'rgba(225, 29, 72, 0.22)';
  ctx.fillRect(moonX - 36, moonY - 36, 72, 72);
  ctx.fillStyle = 'rgba(244, 63, 94, 0.36)';
  ctx.fillRect(moonX - 24, moonY - 24, 48, 48);
  ctx.fillStyle = '#E11D48';
  ctx.fillRect(moonX - 14, moonY - 12, 28, 24);
  ctx.fillRect(moonX - 12, moonY - 14, 24, 28);
  ctx.fillStyle = '#FDA4AF';
  ctx.fillRect(moonX - 10, moonY - 10, 14, 10);
  ctx.fillStyle = '#881337';
  ctx.fillRect(moonX + 2, moonY + 2, 8, 6);

  // Layer 1: Haunted Ferris Wheel in Zoo (horror_ep02) OR Oppressive Old Chinese Apartment Blocks (筒子楼)
  const farScroll = camX * 0.14;
  if (episodeId === 'horror_ep02') {
    const fwX = snap2(w * 0.72 - (farScroll * 0.5) % 240);
    const fwY = hh - 54;
    const fwR = 46;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(fwX, fwY, fwR, 0, Math.PI * 2);
    ctx.stroke();
    // Slowly creaking Ferris wheel spokes & glowing red/cyan gondolas
    for (let k = 0; k < 8; k++) {
      const a = elapsed * 0.18 + (k / 8) * Math.PI * 2;
      const gx = snap2(fwX + Math.cos(a) * fwR);
      const gy = snap2(fwY + Math.sin(a) * fwR);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(gx - 4, gy, 8, 8);
      if (k === 2 || k === 6) {
        ctx.fillStyle = k === 2 ? '#F43F5E' : '#22D3EE';
        ctx.fillRect(gx - 2, gy + 2, 4, 4);
      }
    }
  }

  const blockSpan = 1020;
  const blocks = [
    { x: 10, w: 94, h: 124 },
    { x: 120, w: 118, h: 140 },
    { x: 262, w: 86, h: 104 },
    { x: 380, w: 126, h: 136 },
    { x: 534, w: 96, h: 116 },
    { x: 654, w: 114, h: 142 },
    { x: 794, w: 102, h: 120 },
    { x: 912, w: 90, h: 110 },
  ];
  const flickerTick = Math.floor(elapsed * 7);
  for (let rep = -1; rep <= Math.ceil(w / blockSpan) + 1; rep++) {
    const off = rep * blockSpan - (farScroll % blockSpan);
    for (let bi = 0; bi < blocks.length; bi++) {
      const b = blocks[bi];
      const bx = snap2(off + b.x);
      if (bx + b.w < -40 || bx > w + 40) continue;
      const bh = Math.min(hh - 48, Math.round(b.h * (hh / 220)));
      const by = hh - bh;

      ctx.fillStyle = '#111827';
      ctx.fillRect(bx, by, b.w, bh);
      ctx.fillStyle = '#1F2937';
      ctx.fillRect(bx, by, b.w, 6);
      // Old apartment window grid with security bars + eerie random red/yellow lit windows
      for (let wy = by + 12; wy < hh - 16; wy += 18) {
        for (let wx = bx + 10; wx < bx + b.w - 14; wx += 22) {
          const hash = (bi * 17 + wx * 3 + wy * 5) % 13;
          ctx.fillStyle = '#090D16';
          ctx.fillRect(wx, wy, 12, 12);
          if (hash === 1) {
            // Flickering creepy red apartment window!
            const on = (flickerTick + bi) % 5 !== 0;
            ctx.fillStyle = on ? '#BE123C' : '#3F0E1E';
            ctx.fillRect(wx + 2, wy + 2, 8, 8);
          } else if (hash === 4 || hash === 9) {
            ctx.fillStyle = '#78716C';
            ctx.fillRect(wx + 2, wy + 2, 8, 8);
            // Security cage bars
            ctx.fillStyle = '#090D16';
            ctx.fillRect(wx + 5, wy + 2, 2, 8);
          } else if (hash === 7 && Math.floor(elapsed * 1.2 + bi) % 4 !== 0) {
            // Pair of glowing white eyes peering from dark window!
            ctx.fillStyle = '#E2E8F0';
            ctx.fillRect(wx + 3, wy + 5, 2, 2);
            ctx.fillRect(wx + 7, wy + 5, 2, 2);
          }
        }
      }
    }
  }

  // Layer 2: Sweeping Red Surveillance Searchlight Beam + Wet Sagging Cables
  const sweepAngle = Math.sin(elapsed * 0.75) * 0.55;
  const srcX = w * 0.82;
  const srcY = hh - 18;
  ctx.save();
  ctx.fillStyle = 'rgba(244, 63, 94, 0.12)';
  ctx.beginPath();
  ctx.moveTo(srcX, srcY);
  ctx.lineTo(srcX + Math.sin(sweepAngle - 0.14) * 260, srcY - 180);
  ctx.lineTo(srcX + Math.sin(sweepAngle + 0.14) * 260, srcY - 180);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
