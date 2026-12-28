/**
 * VehicleRenderer25D — 3/4 斜视 2.5D 像素豪车、外卖电驴与 16-bit 轮毂渲染器
 */

/** Draws a crisp integer-snapped 16-bit pixel wheel with rubber tread, alloy rim, spokes & brake caliper. */
export function drawPixelWheel(ctx, cx, cy, r = 10, rimCol = '#CBD5E1', caliperCol = '#EF4444') {
  const x = Math.round(cx / 2) * 2;
  const y = Math.round(cy / 2) * 2;
  const r2 = Math.round(r / 2) * 2;
  const rm = Math.max(4, r2 - 2);
  const rt = Math.max(2, r2 - 4);

  // Outer rubber tire (3-tier rounded pixel circle)
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - r2, y - rt, r2 * 2, rt * 2);
  ctx.fillRect(x - rm, y - rm, rm * 2, rm * 2);
  ctx.fillRect(x - rt, y - r2, rt * 2, r2 * 2);

  // Tire sidewall bevel
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(x - rm, y - rt, rm * 2, rt * 2);
  ctx.fillRect(x - rt, y - rm, rt * 2, rm * 2);

  // Metallic alloy rim
  const rimR = Math.max(4, r2 - 4);
  ctx.fillStyle = rimCol;
  ctx.fillRect(x - rimR, y - rimR + 2, rimR * 2, (rimR - 2) * 2);
  ctx.fillRect(x - rimR + 2, y - rimR, (rimR - 2) * 2, rimR * 2);

  // Spokes & dark lug recess
  ctx.fillStyle = '#334155';
  ctx.fillRect(x - 2, y - rimR + 2, 2, (rimR - 2) * 2);
  ctx.fillRect(x - rimR + 2, y - 2, (rimR - 2) * 2, 2);

  // Red brake caliper hint & bright top specular pixel
  ctx.fillStyle = caliperCol;
  ctx.fillRect(x + 2, y - 2, 2, 4);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x - rimR + 2, y - rimR + 2, 4, 2);
}

/**
 * Sculpted 3/4 Oblique 2.5D Pixel Car (146x70, River City Girls / Eastward inspired):
 * - Visible receding 2.5D roof top plane + sloped A/B/C pillars & wrap-around glass
 * - Curved semicircular wheel arches + round 16-bit multi-spoke alloy wheels
 * - 3 distinct silhouettes: luxury_sedan, sports_coupe (rear spoiler + vents), executive_limo (roof beacon)
 */
export function drawCar25D(ctx, x, y, p, damaged, timeSec) {
  const s = p.style || { archetype: 'sports_coupe', body: '#DC2626', bodyDark: '#991B1B', roof: '#EF4444', accent: '#FACC15' };
  const isCoupe = s.archetype === 'sports_coupe';
  const isLimo = s.archetype === 'executive_limo';
  const left = x - 72;
  const top = y - 62;

  // 1. Perspectively shifted 2.5D grounded underbody shadow
  ctx.fillStyle = 'rgba(9, 13, 22, 0.44)';
  ctx.fillRect(left + 4, y - 6, 140, 14);
  ctx.fillRect(left + 12, y - 10, 128, 22);

  // 2. Sculpted Lower Chassis & Sloped Nose (stepped aerodynamic silhouette, NOT a box!)
  ctx.fillStyle = '#090D16';
  // Rear trunk & lower body
  ctx.fillRect(left, top + 24, 132, 30);
  // Tapered front fender & nose cone
  ctx.fillRect(left + 104, top + 26, 38, 26);
  ctx.fillRect(left + 132, top + 30, 12, 20);
  // Sloped hood top contour
  ctx.fillRect(left + 98, top + 22, 34, 6);

  // Main painted lower body
  ctx.fillStyle = s.body;
  ctx.fillRect(left + 2, top + 26, 136, 24);
  ctx.fillRect(left + 132, top + 32, 10, 16);

  // 2.5D Top Hood & Trunk Deck Plane (lighter top-facing surface for 3/4 oblique depth!)
  ctx.fillStyle = s.roof;
  ctx.fillRect(left + 4, top + 24, 24, 6);       // rear trunk top deck
  ctx.fillRect(left + 100, top + 24, 32, 6);     // sloped front hood plane
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(left + 104, top + 24, 24, 2);     // hood crease highlight

  // Sculpted lower side shadow & rocker skirt (gives 3D curved door volume)
  ctx.fillStyle = s.bodyDark || '#1E293B';
  ctx.fillRect(left + 2, top + 40, 138, 8);
  // Side beltline crease & racing/luxury accent trim
  ctx.fillStyle = s.accent;
  ctx.fillRect(left + 6, top + 34, 128, 2);

  // Front & Rear 3/4 Chrome Bumpers + Radiator Grille + License Plate
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(left - 2, top + 44, 16, 8);
  ctx.fillRect(left + 128, top + 44, 18, 8);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(left, top + 46, 14, 2);
  ctx.fillRect(left + 130, top + 46, 14, 2);
  // Front 3/4 radiator grille slats
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left + 136, top + 34, 8, 10);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(left + 138, top + 36, 4, 2);
  ctx.fillRect(left + 138, top + 40, 4, 2);

  // Door seam lines & chrome handles
  ctx.fillStyle = 'rgba(9, 13, 22, 0.45)';
  ctx.fillRect(left + 58, top + 26, 2, 20);
  ctx.fillRect(left + 92, top + 26, 2, 20);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(left + 44, top + 30, 6, 2);
  ctx.fillRect(left + 74, top + 30, 6, 2);

  // Sports coupe side air intake & rear GT wing spoiler!
  if (isCoupe) {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(left + 2, top + 16, 16, 4);
    ctx.fillRect(left + 6, top + 20, 4, 6);
    ctx.fillStyle = s.roof;
    ctx.fillRect(left + 4, top + 16, 12, 2);
    // Hood vent
    ctx.fillStyle = '#090D16';
    ctx.fillRect(left + 110, top + 26, 10, 2);
  }

  // 3. Tapered 3/4 Greenhouse Cabin & Receding Roof Top Plane
  const cabX = left + (isCoupe ? 26 : 20);
  const cabW = isCoupe ? 78 : isLimo ? 88 : 82;
  const roofY = top + (isCoupe ? 4 : 2);
  // Outer stepped cabin silhouette (tapered A & C pillars!)
  ctx.fillStyle = '#090D16';
  ctx.fillRect(cabX + 8, roofY - 2, cabW - 18, 6);
  ctx.fillRect(cabX + 4, roofY + 2, cabW - 10, 8);
  ctx.fillRect(cabX, roofY + 8, cabW, 18);

  // 2.5D Receding Roof Top Plane (brighter top surface!)
  ctx.fillStyle = s.roof;
  ctx.fillRect(cabX + 8, roofY, cabW - 18, 8);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.fillRect(cabX + 12, roofY + 2, cabW - 26, 4);
  // Sunroof glass panel on roof top
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(cabX + Math.floor(cabW * 0.36), roofY + 2, 20, 4);

  // Taxi / Executive Roof Beacon on Limo/Taxi archetype
  if (isLimo) {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(cabX + Math.floor(cabW * 0.42) - 2, roofY - 6, 18, 8);
    ctx.fillStyle = s.accent;
    ctx.fillRect(cabX + Math.floor(cabW * 0.42), roofY - 4, 14, 4);
  }

  // Sloped Side Windows + Wrap-Around Front Windshield
  const glassBase = damaged ? '#475569' : '#0284C7';
  const glassMid = damaged ? '#64748B' : '#38BDF8';
  const glassHi = damaged ? '#94A3B8' : '#E0F2FE';
  // Rear quarter + side cabin windows
  ctx.fillStyle = glassBase;
  ctx.fillRect(cabX + 6, roofY + 8, 22, 14);
  ctx.fillRect(cabX + 32, roofY + 8, 26, 14);
  // Sloped wrap-around front windshield (wider at bottom for 3/4 perspective!)
  ctx.fillRect(cabX + 62, roofY + 6, 12, 16);
  ctx.fillRect(cabX + 66, roofY + 10, 14, 12);

  // Mid-tone sky reflection + crisp diagonal 16-bit glass highlight streaks
  ctx.fillStyle = glassMid;
  ctx.fillRect(cabX + 8, roofY + 8, 16, 10);
  ctx.fillRect(cabX + 34, roofY + 8, 20, 10);
  ctx.fillRect(cabX + 64, roofY + 8, 12, 10);
  ctx.fillStyle = glassHi;
  ctx.fillRect(cabX + 10, roofY + 10, 6, 4);
  ctx.fillRect(cabX + 8, roofY + 14, 4, 4);
  ctx.fillRect(cabX + 36, roofY + 10, 8, 4);
  ctx.fillRect(cabX + 34, roofY + 14, 6, 4);
  ctx.fillRect(cabX + 66, roofY + 10, 6, 4);
  ctx.fillRect(cabX + 68, roofY + 14, 6, 4);

  // Side Mirror on Stalk
  ctx.fillStyle = '#090D16';
  ctx.fillRect(cabX + 60, top + 20, 10, 6);
  ctx.fillStyle = s.roof;
  ctx.fillRect(cabX + 62, top + 22, 6, 2);

  // 4. Curved Semicircular Wheel-Arch Cutouts + Round 16-bit Multi-Spoke Wheels!
  const wheelL = left + 28;
  const wheelR = left + 114;
  const wheelY = y - 10;
  // Deep recessed fender wells
  ctx.fillStyle = '#090D16';
  ctx.fillRect(wheelL - 12, wheelY - 12, 24, 14);
  ctx.fillRect(wheelR - 12, wheelY - 12, 24, 14);
  // Fender arch rim highlight
  ctx.fillStyle = s.roof;
  ctx.fillRect(wheelL - 10, wheelY - 14, 20, 2);
  ctx.fillRect(wheelR - 10, wheelY - 14, 20, 2);
  drawPixelWheel(ctx, wheelL, wheelY, 10, '#CBD5E1', isCoupe ? '#EF4444' : '#FACC15');
  drawPixelWheel(ctx, wheelR, wheelY, 10, '#CBD5E1', isCoupe ? '#EF4444' : '#FACC15');

  // 5. Wrap-Around LED Headlights & Taillights
  const blink = Math.floor(timeSec * 6) % 2 === 0;
  ctx.fillStyle = damaged && blink ? '#FB923C' : '#FEF08A';
  ctx.fillRect(left + 132, top + 28, 10, 8);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(left + 136, top + 30, 4, 4);

  ctx.fillStyle = '#EF4444';
  ctx.fillRect(left, top + 28, 8, 10);
  ctx.fillStyle = '#FCA5A5';
  ctx.fillRect(left, top + 30, 4, 4);

  // 6. Battle-Damaged State: dented hood, cracked spiderweb glass, rising pixel smoke
  if (damaged) {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(left + 106, top + 26, 18, 6);
    ctx.fillRect(cabX + 42, roofY + 10, 8, 2);
    ctx.fillRect(cabX + 46, roofY + 12, 4, 6);
    const sy = Math.floor((timeSec * 28) % 22);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.fillRect(left + 114, top + 6 - sy, 10, 10);
    ctx.fillStyle = 'rgba(71, 85, 105, 0.68)';
    ctx.fillRect(left + 120, top - 6 - sy, 8, 8);
  }
}

/**
 * Sculpted 16-bit 3/4 Oblique Motorcycle / Delivery E-Bike (68x44):
 * - Chunky round spoked front & rear tires with hubs
 * - Angled telescopic front fork, mudguard, aerodynamic fairing & windscreen
 * - Exposed engine block + angled metallic chrome exhaust pipe
 * - Stepped leather seat + angled 3/4 delivery thermal box (or sport tail cowl)
 */
export function drawScooter25D(ctx, x, y, p, damaged, timeSec) {
  const col = p.color || '#FACC15';
  const darkCol = col === '#38BDF8' ? '#0284C7' : '#CA8A04';
  const hiCol = col === '#38BDF8' ? '#BAE6FD' : '#FEF08A';
  const left = x - 32;
  const top = y - 38;

  // 1. Grounded 2.5D shadow
  ctx.fillStyle = 'rgba(9, 13, 22, 0.42)';
  ctx.fillRect(left + 4, y - 4, 60, 10);

  // 2. Chunky Round Front & Rear Spoked Motorcycle Tires
  drawPixelWheel(ctx, left + 12, y - 8, 8, '#94A3B8', col);
  drawPixelWheel(ctx, left + 54, y - 8, 8, '#94A3B8', col);

  // 3. Exposed Engine Block & Angled Chrome Exhaust Pipe
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left + 20, top + 20, 22, 14);
  ctx.fillStyle = '#334155';
  ctx.fillRect(left + 22, top + 22, 18, 10);
  ctx.fillStyle = '#64748B';
  ctx.fillRect(left + 24, top + 24, 6, 4);
  ctx.fillRect(left + 32, top + 24, 6, 4);
  // Chrome muffler / exhaust pipe angling back
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left + 6, top + 24, 20, 6);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(left + 8, top + 26, 16, 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(left + 10, top + 26, 8, 2);

  // 4. Angled Telescopic Front Fork & Fender
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left + 44, top + 6, 6, 10);
  ctx.fillRect(left + 48, top + 14, 6, 12);
  ctx.fillRect(left + 50, top + 22, 6, 8);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(left + 46, top + 8, 2, 8);
  ctx.fillRect(left + 50, top + 16, 2, 10);
  // Front curved fender over front tire
  ctx.fillStyle = col;
  ctx.fillRect(left + 48, top + 20, 12, 4);

  // 5. Sculpted Aerodynamic Fairing, Fuel Tank & Stepped Saddle
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left + 18, top + 10, 34, 14);
  ctx.fillRect(left + 38, top + 4, 18, 16);
  // Fairing body
  ctx.fillStyle = col;
  ctx.fillRect(left + 24, top + 12, 26, 10);
  ctx.fillRect(left + 40, top + 6, 14, 12);
  // Metallic lower fairing shading & top highlight
  ctx.fillStyle = darkCol;
  ctx.fillRect(left + 26, top + 18, 22, 4);
  ctx.fillStyle = hiCol;
  ctx.fillRect(left + 30, top + 12, 16, 2);
  ctx.fillRect(left + 42, top + 6, 8, 2);

  // Stepped dark leather rider saddle
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left + 16, top + 10, 18, 6);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(left + 18, top + 12, 14, 4);

  // Angled translucent windscreen + handlebars + glowing headlight
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(left + 44, top, 8, 6);
  ctx.fillStyle = '#E0F2FE';
  ctx.fillRect(left + 46, top, 4, 2);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(left + 40, top + 4, 6, 2);
  // Headlight
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(left + 54, top + 10, 4, 6);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(left + 56, top + 12, 2, 2);

  // 6. Rear Tail Cowl OR 3/4 Perspective Delivery Thermal Cargo Box!
  if (p.deliveryBox) {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(left + 2, top - 2, 22, 20);
    // Top lid 3/4 bevel
    ctx.fillStyle = hiCol;
    ctx.fillRect(left + 4, top, 18, 6);
    // Front/side box face
    ctx.fillStyle = col;
    ctx.fillRect(left + 4, top + 6, 18, 10);
    ctx.fillStyle = darkCol;
    ctx.fillRect(left + 4, top + 12, 18, 4);
    // Logo stripe on cargo box
    ctx.fillStyle = '#090D16';
    ctx.fillRect(left + 8, top + 8, 10, 4);
  } else {
    // Sleek upturned sport tail + red taillight
    ctx.fillStyle = '#090D16';
    ctx.fillRect(left + 8, top + 8, 12, 8);
    ctx.fillStyle = col;
    ctx.fillRect(left + 10, top + 10, 10, 4);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(left + 8, top + 10, 4, 4);
  }

  if (damaged && Math.floor(timeSec * 10) % 2 === 0) {
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(left + 32, top + 14, 4, 4);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(left + 36, top + 10, 2, 2);
  }
}
