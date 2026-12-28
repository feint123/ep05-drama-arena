/**
 * BuildingRenderer25D — Eastward 风格 3/4 斜视 2.5D 像素建筑与 PBR 表面注册
 */

export function drawBuilding25D(ctx, b, materials) {
  const baseY = 188;
  const depthX = 14; // 3/4 oblique right side-wall return
  const roofDepth = 26; // visible top roof deck thickness
  const facadeH = b.h - roofDepth;
  const facadeTopY = baseY - facadeH;
  const roofTopY = facadeTopY - roofDepth;

  // 1. Diagonal 2.5D Ground Cast Shadow onto Tiled Sidewalk
  ctx.fillStyle = 'rgba(9, 13, 22, 0.34)';
  ctx.fillRect(b.x + 12, baseY, b.w + depthX + 4, 18);
  ctx.fillStyle = 'rgba(9, 13, 22, 0.2)';
  ctx.fillRect(b.x + 20, baseY + 18, b.w + depthX - 2, 10);

  // 2. Outer Crisp `#090D16` 3D Silhouette Outline (Roof + Front + Right Side Return)
  ctx.fillStyle = '#090D16';
  ctx.fillRect(b.x - 2, roofTopY - 2, b.w + depthX + 4, b.h + 4);

  // 3. 3D Right Side-Wall Depth Return (darkened oblique flank!)
  ctx.fillStyle = b.sideWall || '#64748B';
  ctx.fillRect(b.x + b.w, roofTopY + 8, depthX, b.h - 8);
  // Shaded side parapet cap & floor band shadows
  ctx.fillStyle = 'rgba(9, 13, 22, 0.28)';
  ctx.fillRect(b.x + b.w, roofTopY + 8, depthX, 6);
  ctx.fillRect(b.x + b.w, facadeTopY + 2, depthX, 4);
  ctx.fillRect(b.x + b.w, baseY - 38, depthX, 6);
  // Side wall vertical mortar/panel stripes
  ctx.fillStyle = 'rgba(9, 13, 22, 0.16)';
  ctx.fillRect(b.x + b.w + 4, facadeTopY + 10, 2, facadeH - 14);
  ctx.fillRect(b.x + b.w + 10, facadeTopY + 10, 2, facadeH - 14);

  // 4. Deep 3/4 Top Roof Deck Plane (receding roof surface with 3D parapet rim!)
  ctx.fillStyle = b.roof;
  ctx.fillRect(b.x, roofTopY, b.w + depthX, roofDepth);
  // Bright top parapet rim highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(b.x + 2, roofTopY + 2, b.w - 4, 4);
  // Recessed inner roof deck floor
  ctx.fillStyle = b.roofDeck || '#1E293B';
  ctx.fillRect(b.x + 6, roofTopY + 6, b.w - 12, roofDepth - 10);
  // Inner north parapet shadow on roof deck
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(b.x + 6, roofTopY + 6, b.w - 12, 4);

  if (b.pagoda) {
    // Sculpted upturned pagoda roof ridges & corner eaves
    ctx.fillStyle = b.roof;
    ctx.fillRect(b.x - 10, facadeTopY - 8, b.w + depthX + 18, 10);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(b.x - 10, facadeTopY - 10, 10, 4);
    ctx.fillRect(b.x + b.w + depthX, facadeTopY - 10, 10, 4);
    ctx.fillRect(b.x + Math.floor(b.w * 0.5) - 18, roofTopY + 2, 36, 4);
    // Roof tile ribs
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    for (let tx = b.x + 12; tx < b.x + b.w - 8; tx += 14) {
      ctx.fillRect(tx, roofTopY + 6, 2, roofDepth - 8);
    }
  } else {
    // Rooftop 3D AC Condenser Unit (with spinning fan grate + cast shadow)
    const acX = b.x + 16;
    const acY = roofTopY + 6;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.fillRect(acX + 4, acY + 12, 26, 4);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(acX - 2, acY - 2, 28, 16);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(acX, acY, 24, 12);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(acX, acY, 24, 4);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(acX + 4, acY + 4, 10, 6);
    ctx.fillStyle = '#475569';
    ctx.fillRect(acX + 6, acY + 6, 6, 2);

    // Rooftop Glass Skylight + Exhaust Pipe
    const skX = b.x + b.w - 58;
    ctx.fillStyle = '#090D16';
    ctx.fillRect(skX - 2, roofTopY + 6, 36, 14);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(skX, roofTopY + 8, 32, 10);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(skX + 2, roofTopY + 8, 10, 4);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(skX + 15, roofTopY + 8, 2, 10);
  }

  // 5. Front Facade Wall + 3D Protruding Cornice Ledge & Underside Shadow
  ctx.fillStyle = b.wall;
  ctx.fillRect(b.x, facadeTopY, b.w, facadeH);

  // Protruding roof cornice & cast shadow directly beneath it
  ctx.fillStyle = b.trim;
  ctx.fillRect(b.x - 2, facadeTopY, b.w + 4, 6);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(b.x, facadeTopY, b.w, 2);
  ctx.fillStyle = 'rgba(9, 13, 22, 0.28)';
  ctx.fillRect(b.x, facadeTopY + 6, b.w, 4);

  // Architectural corner stone pilasters & brick courses
  ctx.fillStyle = b.trim;
  ctx.fillRect(b.x, facadeTopY + 6, 8, facadeH - 6);
  ctx.fillRect(b.x + b.w - 8, facadeTopY + 6, 8, facadeH - 6);
  ctx.fillStyle = 'rgba(9, 13, 22, 0.08)';
  for (let y = facadeTopY + 14; y < baseY - 40; y += 8) {
    ctx.fillRect(b.x + 10, y, b.w - 20, 2);
  }

  // 6. Deeply Recessed 2.5D Window Alcoves (with protruding sills & glass sheen)
  const cols = Math.max(3, Math.floor((b.w - 32) / 36));
  const winW = 20;
  const winH = 22;
  const gapX = Math.floor((b.w - 28 - cols * winW) / Math.max(1, cols - 1));
  const rows = Math.min(2, b.floors - 1);
  for (let r = 0; r < rows; r++) {
    const wy = facadeTopY + 14 + r * 30;
    if (wy + winH > baseY - 44) continue;
    for (let c = 0; c < cols; c++) {
      const wx = b.x + 14 + c * (winW + gapX);
      const lit = (r + c) % 3 !== 0;
      // Outer recessed masonry alcove
      ctx.fillStyle = '#090D16';
      ctx.fillRect(wx - 2, wy - 2, winW + 4, winH + 4);
      // Glass interior
      ctx.fillStyle = lit ? '#FDE68A' : '#1E293B';
      ctx.fillRect(wx, wy, winW, winH);
      // Top alcove overhang shadow inside window
      ctx.fillStyle = 'rgba(9, 13, 22, 0.36)';
      ctx.fillRect(wx, wy, winW, 4);
      if (lit) {
        ctx.fillStyle = '#FEF9C3';
        ctx.fillRect(wx + 2, wy + 4, 6, 8);
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(wx, wy + winH - 6, winW, 6);
      } else {
        ctx.fillStyle = '#38BDF8';
        ctx.globalAlpha = 0.28;
        ctx.fillRect(wx + 2, wy + 4, 6, 8);
        ctx.globalAlpha = 1;
      }
      // Mullions
      ctx.fillStyle = '#090D16';
      ctx.fillRect(wx + Math.floor(winW / 2) - 1, wy, 2, winH);
      ctx.fillRect(wx, wy + Math.floor(winH / 2), winW, 2);
      // Protruding 3D bright stone windowsill + cast shadow
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(wx - 4, wy + winH + 2, winW + 8, 3);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.3)';
      ctx.fillRect(wx - 2, wy + winH + 5, winW + 4, 2);
    }
  }

  // 7. 3D Sloped Striped Awning (Urban/Horror) OR Carved Vermilion Palace Eaves (Xianxia Pagoda)
  const awnY = baseY - 38;
  if (b.pagoda) {
    // Authentic Xianxia palace lower upturned jade eave & vermilion lintel beam (NO modern shop awnings!)
    ctx.fillStyle = '#090D16';
    ctx.fillRect(b.x - 6, awnY - 2, b.w + 12, 16);
    ctx.fillStyle = b.roof || '#0F766E';
    ctx.fillRect(b.x - 4, awnY, b.w + 8, 8);
    ctx.fillStyle = '#5EEAD4';
    ctx.fillRect(b.x - 4, awnY, b.w + 8, 2);
    // Upturned golden corner brackets
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(b.x - 6, awnY - 2, 8, 4);
    ctx.fillRect(b.x + b.w - 2, awnY - 2, 8, 4);
    // Carved vermilion palace beam & gilded brackets
    ctx.fillStyle = '#991B1B';
    ctx.fillRect(b.x + 6, awnY + 8, b.w - 12, 6);
    ctx.fillStyle = '#FACC15';
    for (let dx = b.x + 14; dx < b.x + b.w - 14; dx += 20) {
      ctx.fillRect(dx, awnY + 10, 8, 2);
    }
    ctx.fillStyle = 'rgba(9, 13, 22, 0.36)';
    ctx.fillRect(b.x + 6, awnY + 14, b.w - 12, 5);
  } else {
    const stripeW = 12;
    ctx.fillStyle = '#090D16';
    ctx.fillRect(b.x + 4, awnY - 2, b.w - 8, 18);
    for (let x = b.x + 6; x < b.x + b.w - 6; x += stripeW) {
      const idx = Math.floor((x - b.x) / stripeW);
      const sw = Math.min(stripeW, b.x + b.w - 6 - x);
      // Top sloped awning plane (lighter)
      ctx.fillStyle = idx % 2 === 0 ? b.awning : '#F8FAFC';
      ctx.fillRect(x, awnY, sw, 10);
      // Front vertical valance lip (darker for 3D bend!)
      ctx.fillStyle = idx % 2 === 0 ? 'rgba(0,0,0,0.28)' : 'rgba(148,163,184,0.45)';
      ctx.fillRect(x, awnY + 10, sw, 4);
    }
    // Crisp shadow cast by awning onto shopfront glass
    ctx.fillStyle = 'rgba(9, 13, 22, 0.42)';
    ctx.fillRect(b.x + 6, awnY + 14, b.w - 12, 6);
  }

  // 8. Ground-Floor Recessed Shopfront Window with VISIBLE INTERIOR (Diners, Shoppers, Baristas & Warm Lighting!)
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(b.x + 10, baseY - 26, b.w - 20, 26);
  const warmShop = !b.pagoda && (b.shopType === 'convenience' || b.shopType === 'bbq' || b.shopType === 'milktea' || b.awning === '#0284C7' || b.awning === '#059669' || b.awning === '#EAB308');
  if (warmShop) {
    // Bright lit interior wall & counter visible through panoramic shopfront glass!
    ctx.fillStyle = b.shopType === 'convenience' ? '#E0F2FE' : '#FEF3C7';
    ctx.fillRect(b.x + 14, baseY - 24, b.w - 28, 22);
    // Interior shelves / counter / dining booths
    ctx.fillStyle = b.shopType === 'convenience' ? '#38BDF8' : '#B45309';
    ctx.fillRect(b.x + 16, baseY - 12, b.w - 32, 8);
    // Tiny pixel goods or dishes on counter
    const goods = ['#EF4444', '#FACC15', '#22C55E', '#38BDF8'];
    for (let gx = b.x + 20; gx < b.x + b.w - 24; gx += 12) {
      ctx.fillStyle = goods[Math.floor(gx / 12) % goods.length];
      ctx.fillRect(gx, baseY - 15, 6, 3);
    }
    // Tiny pixel patrons dining / shopping / clerk behind counter inside the shop!
    const patronXs = [b.x + 28, b.x + 62, b.x + b.w - 42];
    const patronCols = ['#F43F5E', '#38BDF8', '#10B981'];
    patronXs.forEach((px, pi) => {
      if (px > b.x + b.w - 24) return;
      // Head
      ctx.fillStyle = '#1C1917';
      ctx.fillRect(px, baseY - 22, 6, 4);
      ctx.fillStyle = '#FDE2C8';
      ctx.fillRect(px + 1, baseY - 19, 4, 3);
      // Torso
      ctx.fillStyle = patronCols[pi % patronCols.length];
      ctx.fillRect(px - 1, baseY - 16, 8, 6);
    });
    // Subtle glass reflection overlay
    ctx.fillStyle = 'rgba(224, 242, 254, 0.24)';
    ctx.fillRect(b.x + 14, baseY - 24, b.w - 28, 22);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.fillRect(b.x + 22, baseY - 22, 6, 16);
    ctx.fillRect(b.x + b.w - 34, baseY - 22, 6, 16);
  } else {
    ctx.fillStyle = b.pagoda ? '#FDE68A' : '#38BDF8';
    ctx.globalAlpha = b.pagoda ? 0.36 : 0.28;
    ctx.fillRect(b.x + 16, baseY - 20, b.w - 32, 16);
    ctx.globalAlpha = 1;
    // Diagonal shopfront glass specular streak
    ctx.fillStyle = 'rgba(224, 242, 254, 0.35)';
    ctx.fillRect(b.x + 22, baseY - 18, 6, 12);
    ctx.fillRect(b.x + b.w - 36, baseY - 18, 6, 12);
  }

  // Hanging red lanterns for Xianxia pavilions or BBQ stalls
  if (b.pagoda || b.shopType === 'bbq') {
    for (let lx = b.x + 20; lx < b.x + b.w - 16; lx += 38) {
      ctx.fillStyle = '#090D16';
      ctx.fillRect(lx - 1, awnY + 12, 8, 10);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(lx, awnY + 13, 6, 8);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(lx + 2, awnY + 15, 2, 4);
    }
  }

  const doorX = b.x + Math.floor(b.w / 2) - 18;
  ctx.fillStyle = '#090D16';
  ctx.fillRect(doorX - 2, baseY - 24, 40, 24);
  ctx.fillStyle = b.grandEntrance ? '#FACC15' : (warmShop ? '#BAE6FD' : '#64748B');
  ctx.fillRect(doorX, baseY - 22, 16, 22);
  ctx.fillRect(doorX + 20, baseY - 22, 16, 22);
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(doorX + 12, baseY - 12, 2, 4);
  ctx.fillRect(doorX + 22, baseY - 12, 2, 4);

  // Exterior metal drainpipe on left corner
  ctx.fillStyle = '#334155';
  ctx.fillRect(b.x + 2, facadeTopY + 8, 4, facadeH - 10);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(b.x + 2, facadeTopY + 8, 2, facadeH - 10);

  // 9. Horizontal Neon Signboard
  const signW = Math.min(b.w - 24, 134);
  const signX = b.x + Math.floor((b.w - signW) / 2);
  const signY = awnY - 22;
  ctx.fillStyle = '#090D16';
  ctx.fillRect(signX - 2, signY - 2, signW + 4, 20);
  ctx.fillStyle = b.signBg;
  ctx.fillRect(signX, signY, signW, 16);
  ctx.fillStyle = b.signFg;
  ctx.fillRect(signX + 2, signY + 2, signW - 4, 2);
  ctx.font = 'bold 11px "PingFang SC", "Microsoft YaHei", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.sign, signX + signW / 2, signY + 10);

  // 10. Eastward-Style Vertical Hanging Neon Blade Sign on Right Flank!
  if (b.blade) {
    const bx = b.x + b.w + 4;
    const by = facadeTopY + 16;
    // Iron wall brackets
    ctx.fillStyle = '#090D16';
    ctx.fillRect(b.x + b.w - 2, by + 6, 8, 4);
    ctx.fillRect(b.x + b.w - 2, by + 34, 8, 4);
    // Vertical neon box
    ctx.fillStyle = '#090D16';
    ctx.fillRect(bx - 2, by - 2, 22, 46);
    ctx.fillStyle = b.signBg;
    ctx.fillRect(bx, by, 18, 42);
    ctx.fillStyle = b.signFg;
    ctx.fillRect(bx, by, 18, 2);
    ctx.fillRect(bx, by + 40, 18, 2);
    ctx.font = 'bold 10px "PingFang SC", "Microsoft YaHei", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const chars = [...b.blade].slice(0, 3);
    for (let ci = 0; ci < chars.length; ci++) {
      ctx.fillText(chars[ci], bx + 9, by + 11 + ci * 12);
    }
    // Register vertical blade sign as real-time emissive neon in PixelMaterialSystem!
    materials?.addStaticSurface({
      x: bx,
      y: by,
      w: 18,
      h: 42,
      nx: 0.4,
      ny: 0.6,
      nz: 0.69,
      material: 'neon_emissive',
      emissiveColor: b.signFg,
      tint: b.signFg,
      emitRadius: 120,
      emitOffsetY: 36,
      emitIntensity: 0.45,
    });
  }

  // 11. Register Static PBR Architectural Material Surfaces for Real-Time Ray-Traced Lighting
  materials?.addStaticSurface({
    x: b.x,
    y: roofTopY,
    w: b.w,
    h: roofDepth,
    nx: 0,
    ny: -0.35,
    nz: 0.94,
    material: 'brick_stucco',
    tint: b.roof,
  });
  materials?.addStaticSurface({
    x: b.x + 14,
    y: baseY - 22,
    w: b.w - 28,
    h: 20,
    nx: 0,
    ny: 0.68,
    nz: 0.73,
    material: 'glass_pane',
    tint: '#BAE6FD',
    sheenAngle: 1,
  });
  materials?.addStaticSurface({
    x: signX,
    y: signY,
    w: signW,
    h: 16,
    nx: 0,
    ny: 0.72,
    nz: 0.69,
    material: 'neon_emissive',
    emissiveColor: b.signFg,
    tint: b.signFg,
    emitRadius: 138,
    emitOffsetY: 46,
    emitIntensity: 0.5,
  });
}

