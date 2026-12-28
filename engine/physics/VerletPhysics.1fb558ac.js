/**
 * Lightweight 2D Verlet Soft-Body + Rigid-Shard + Hydraulic Press Physics Engine
 * Built for 60fps HTML5 Canvas & Bilibili Toy mobile WebViews (zero dependencies).
 */
export class VerletPhysics {
  constructor() {
    this.gravity = 980;
    this.airDrag = 0.996;
    this.substeps = 4;
    this.bounds = { x: 0, y: 0, w: 360, h: 460 };
    this.ceilingY = 0; // Movable by Hydraulic Press!

    this.softBodies = []; // Jelly cubes & slime blobs
    this.ceramics = [];   // Brittle shatterable blocks
    this.shards = [];     // Fractured ceramic pieces
    this.orbs = [];       // Heavy steel spheres & C4 charges

    this.onShatter = null;
    this.onSquish = null;
    this.onClink = null;
    this.onExplode = null;
  }

  setBounds(x, y, w, h) {
    this.bounds = { x, y, w, h };
    if (this.ceilingY < y) this.ceilingY = y;
  }

  clearAll() {
    this.softBodies.length = 0;
    this.ceramics.length = 0;
    this.shards.length = 0;
    this.orbs.length = 0;
  }

  /** Spawn a bouncy area-preserving soft-body jelly ring */
  spawnJelly(cx, cy, {
    radius = 36,
    points = 12,
    color = '#2563EB',
    highlight = '#93C5FD',
    stiffness = 0.42,
    pressure = 1.18,
    shape = 'blob', // 'blob' | 'cube'
    label = '',
  } = {}) {
    const nodes = [];
    const center = { x: cx, y: cy, ox: cx, oy: cy, invMass: 0.7 };

    for (let i = 0; i < points; i++) {
      const a = (i / points) * Math.PI * 2;
      let r = radius;
      if (shape === 'cube') {
        // Superellipse square-ish silhouette
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        r = radius / Math.pow(Math.pow(Math.abs(ca), 4) + Math.pow(Math.abs(sa), 4), 0.25);
      }
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      nodes.push({ x: px, y: py, ox: px, oy: py, invMass: 1.0 });
    }

    const links = [];
    for (let i = 0; i < points; i++) {
      const a = nodes[i];
      const b = nodes[(i + 1) % points];
      const c = nodes[(i + 2) % points];
      const opp = nodes[(i + Math.floor(points / 2)) % points];
      links.push({ a, b, rest: Math.hypot(b.x - a.x, b.y - a.y), k: stiffness });
      links.push({ a, b: c, rest: Math.hypot(c.x - a.x, c.y - a.y), k: stiffness * 0.55 });
      links.push({ a, b: center, rest: Math.hypot(center.x - a.x, center.y - a.y), k: stiffness * 0.65 });
      if (i < points / 2) {
        links.push({ a, b: opp, rest: Math.hypot(opp.x - a.x, opp.y - a.y), k: stiffness * 0.35 });
      }
    }

    const body = {
      id: Math.random().toString(36).slice(2, 8),
      type: 'jelly',
      nodes,
      center,
      links,
      radius,
      color,
      highlight,
      pressure,
      shape,
      label,
      squishCooldown: 0,
      blinkTimer: 2 + Math.random() * 3,
      winceTimer: 0,
    };
    this.softBodies.push(body);
    return body;
  }

  /** Spawn a brittle porcelain/glass block that shatters into real shards */
  spawnCeramic(cx, cy, {
    size = 54,
    color = '#F7F6F2',
    accent = '#F43F5E',
    hp = 100,
  } = {}) {
    const block = {
      id: Math.random().toString(36).slice(2, 8),
      type: 'ceramic',
      x: cx,
      y: cy,
      vx: (Math.random() - 0.5) * 80,
      vy: 0,
      rot: (Math.random() - 0.5) * 0.4,
      vrot: (Math.random() - 0.5) * 1.2,
      size,
      color,
      accent,
      hp,
      maxHp: hp,
      cracks: [],
      alive: true,
    };
    this.ceramics.push(block);
    return block;
  }

  /** Spawn a heavy steel orb or C4 micro-charge */
  spawnOrb(cx, cy, {
    radius = 22,
    kind = 'steel', // 'steel' | 'c4'
    color = '#334155',
    mass = 3.5,
  } = {}) {
    const orb = {
      id: Math.random().toString(36).slice(2, 8),
      type: 'orb',
      kind,
      x: cx,
      y: cy,
      vx: (Math.random() - 0.5) * 120,
      vy: 0,
      radius,
      mass,
      color,
      rot: 0,
      vrot: 0,
      armed: kind === 'c4',
      fuse: 0,
      alive: true,
    };
    this.orbs.push(orb);
    return orb;
  }

  /** Shatter a ceramic block into 7–10 real colliding polygon shards */
  shatterCeramic(block, impactVx = 0, impactVy = 0) {
    if (!block.alive) return;
    block.alive = false;
    const count = 8;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const dist = block.size * (0.18 + Math.random() * 0.25);
      const spd = 140 + Math.random() * 260;
      const r = block.size * (0.18 + Math.random() * 0.14);
      // Irregular sharp triangle/quad vertices
      const verts = [];
      const sides = Math.random() < 0.5 ? 3 : 4;
      for (let s = 0; s < sides; s++) {
        const va = (s / sides) * Math.PI * 2 + Math.random() * 0.5;
        const vr = r * (0.65 + Math.random() * 0.55);
        verts.push({ x: Math.cos(va) * vr, y: Math.sin(va) * vr });
      }
      this.shards.push({
        x: block.x + Math.cos(a) * dist,
        y: block.y + Math.sin(a) * dist,
        vx: impactVx * 0.35 + Math.cos(a) * spd,
        vy: impactVy * 0.35 + Math.sin(a) * spd - 90,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 16,
        radius: r,
        verts,
        color: i % 3 === 0 ? block.accent : block.color,
        life: 0,
        maxLife: 18,
      });
    }
    if (this.shards.length > 75) {
      this.shards.splice(0, this.shards.length - 75);
    }
    this.onShatter?.(block);
  }

  /** Radial physical explosion / shockwave impulse */
  applyBlast(bx, by, { radius = 210, strength = 950, shatterForce = 120 } = {}) {
    const r2 = radius * radius;

    for (const j of this.softBodies) {
      let hit = false;
      for (const n of [...j.nodes, j.center]) {
        const dx = n.x - bx;
        const dy = n.y - by;
        const d2 = dx * dx + dy * dy;
        if (d2 < r2 && d2 > 1) {
          const d = Math.sqrt(d2);
          const f = (1 - d / radius) * strength * 0.016;
          n.ox -= (dx / d) * f;
          n.oy -= (dy / d) * f;
          hit = true;
        }
      }
      if (hit) j.winceTimer = 0.65;
    }

    for (const c of this.ceramics) {
      if (!c.alive) continue;
      const dx = c.x - bx;
      const dy = c.y - by;
      const d = Math.hypot(dx, dy);
      if (d < radius) {
        const ratio = 1 - d / radius;
        c.vx += (dx / Math.max(1, d)) * strength * ratio;
        c.vy += (dy / Math.max(1, d)) * strength * ratio;
        c.hp -= shatterForce * ratio;
        if (c.hp <= 0) this.shatterCeramic(c, c.vx, c.vy);
      }
    }

    for (const o of this.orbs) {
      if (!o.alive) continue;
      const dx = o.x - bx;
      const dy = o.y - by;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 1) {
        const ratio = 1 - d / radius;
        o.vx += (dx / d) * strength * ratio * 0.85;
        o.vy += (dy / d) * strength * ratio * 0.85;
        if (o.kind === 'c4' && ratio > 0.35 && o.fuse <= 0) {
          o.fuse = 0.14; // Chain detonation!
        }
      }
    }

    for (const s of this.shards) {
      const dx = s.x - bx;
      const dy = s.y - by;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 1) {
        const ratio = 1 - d / radius;
        s.vx += (dx / d) * strength * ratio * 1.1;
        s.vy += (dy / d) * strength * ratio * 1.1;
      }
    }
  }

  /** Swirl everything toward a vortex center */
  applyVortex(vx, vy, dt, { radius = 260, pull = 1200, swirl = 680 } = {}) {
    const applyToVel = (obj, mult = 1) => {
      const dx = vx - obj.x;
      const dy = vy - obj.y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 6) {
        const k = (1 - d / radius) * dt * mult;
        const nx = dx / d;
        const ny = dy / d;
        obj.vx += (nx * pull - ny * swirl) * k;
        obj.vy += (ny * pull + nx * swirl) * k;
      }
    };

    for (const j of this.softBodies) {
      for (const n of [...j.nodes, j.center]) {
        const dx = vx - n.x;
        const dy = vy - n.y;
        const d = Math.hypot(dx, dy);
        if (d < radius && d > 6) {
          const k = (1 - d / radius) * dt * 0.015;
          const nx = dx / d;
          const ny = dy / d;
          n.ox -= (nx * pull - ny * swirl) * k;
          n.oy -= (ny * pull + nx * swirl) * k;
        }
      }
    }
    for (const c of this.ceramics) if (c.alive) applyToVel(c, 1.0);
    for (const o of this.orbs) if (o.alive) applyToVel(o, 0.85);
    for (const s of this.shards) applyToVel(s, 1.25);
  }

  /** Pick nearest grabbable object under pointer */
  pickAt(px, py) {
    // Check orbs first (including C4)
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      if (o.alive && Math.hypot(o.x - px, o.y - py) <= o.radius + 14) {
        return { kind: 'orb', target: o };
      }
    }
    // Check ceramics
    for (let i = this.ceramics.length - 1; i >= 0; i--) {
      const c = this.ceramics[i];
      if (c.alive && Math.hypot(c.x - px, c.y - py) <= c.size * 0.65) {
        return { kind: 'ceramic', target: c };
      }
    }
    // Check soft-body jellies
    for (let i = this.softBodies.length - 1; i >= 0; i--) {
      const j = this.softBodies[i];
      if (Math.hypot(j.center.x - px, j.center.y - py) <= j.radius * 1.25) {
        return { kind: 'jelly', target: j };
      }
    }
    return null;
  }

  pullGrab(grab, tx, ty, dt) {
    if (!grab) return;
    if (grab.kind === 'jelly') {
      const j = grab.target;
      j.winceTimer = 0.25;
      // Pull center + nearest 3 perimeter nodes for true elastic taffy stretch!
      const dx = tx - j.center.x;
      const dy = ty - j.center.y;
      j.center.x += dx * 0.42;
      j.center.y += dy * 0.42;
      for (const n of j.nodes) {
        const nd = Math.hypot(n.x - tx, n.y - ty);
        if (nd < j.radius * 1.25) {
          n.x += (tx - n.x) * 0.22;
          n.y += (ty - n.y) * 0.22;
        }
      }
    } else if (grab.kind === 'ceramic' || grab.kind === 'orb') {
      const t = grab.target;
      if (!t.alive) return;
      t.vx = (tx - t.x) * Math.min(22, 1 / Math.max(0.016, dt)) * 0.45;
      t.vy = (ty - t.y) * Math.min(22, 1 / Math.max(0.016, dt)) * 0.45;
    }
  }

  update(dt, { magnetic = false, pressForce = 0 } = {}) {
    const stepDt = Math.min(dt, 0.033) / this.substeps;
    const { x: minX, w, h } = this.bounds;
    const maxX = minX + w;
    const maxY = this.bounds.y + h;
    const minY = this.ceilingY;

    for (let s = 0; s < this.substeps; s++) {
      // 1. Soft-body Verlet integration + link constraints
      for (const j of this.softBodies) {
        if (j.squishCooldown > 0) j.squishCooldown -= stepDt;
        if (j.winceTimer > 0) j.winceTimer -= stepDt;

        const all = [...j.nodes, j.center];
        for (const n of all) {
          const vx = (n.x - n.ox) * this.airDrag;
          const vy = (n.y - n.oy) * this.airDrag;
          n.ox = n.x;
          n.oy = n.y;
          n.x += vx;
          n.y += vy + this.gravity * stepDt * stepDt;
        }

        // Solve spring links (3 iterations for firm juicy elasticity)
        for (let iter = 0; iter < 3; iter++) {
          for (const l of j.links) {
            const dx = l.b.x - l.a.x;
            const dy = l.b.y - l.a.y;
            const dist = Math.hypot(dx, dy) || 0.0001;
            const diff = ((dist - l.rest) / dist) * l.k;
            const wSum = l.a.invMass + l.b.invMass;
            const ra = l.a.invMass / wSum;
            const rb = l.b.invMass / wSum;
            l.a.x += dx * diff * ra;
            l.a.y += dy * diff * ra;
            l.b.x -= dx * diff * rb;
            l.b.y -= dy * diff * rb;
          }
        }

        // Wall collisions + ceiling press squish
        for (const n of all) {
          if (n.x < minX + 6) { n.x = minX + 6; }
          if (n.x > maxX - 6) { n.x = maxX - 6; }
          if (n.y < minY + 6) {
            n.y = minY + 6;
            if (pressForce > 0) j.winceTimer = 0.25;
          }
          if (n.y > maxY - 6) {
            const impact = n.y - n.oy;
            n.y = maxY - 6;
            if (impact > 4.5 && j.squishCooldown <= 0) {
              j.squishCooldown = 0.25;
              j.winceTimer = 0.35;
              this.onSquish?.(j, impact);
            }
          }
        }
      }

      // 2. Ceramics (rigid brittle blocks)
      for (const c of this.ceramics) {
        if (!c.alive) continue;
        c.vy += this.gravity * stepDt;
        c.vx *= 0.995;
        c.vy *= 0.995;
        c.x += c.vx * stepDt;
        c.y += c.vy * stepDt;
        c.rot += c.vrot * stepDt;
        c.vrot *= 0.985;

        const half = c.size * 0.5;
        let hitSpeed = 0;
        if (c.x - half < minX) { c.x = minX + half; hitSpeed = Math.max(hitSpeed, Math.abs(c.vx)); c.vx = Math.abs(c.vx) * 0.45; }
        if (c.x + half > maxX) { c.x = maxX - half; hitSpeed = Math.max(hitSpeed, Math.abs(c.vx)); c.vx = -Math.abs(c.vx) * 0.45; }
        if (c.y - half < minY) {
          c.y = minY + half;
          c.vy = Math.abs(c.vy) * 0.3;
          // Hydraulic press crush check!
          if (pressForce > 0 && c.y + half >= maxY - 6) {
            c.hp -= pressForce * stepDt * 3.8;
            if (Math.random() < 0.25) c.cracks.push((Math.random() - 0.5) * 1.4);
          }
        }
        if (c.y + half > maxY) {
          c.y = maxY - half;
          hitSpeed = Math.max(hitSpeed, Math.abs(c.vy));
          c.vy = -Math.abs(c.vy) * 0.35;
          c.vx *= 0.86;
        }

        if (hitSpeed > 340) {
          c.hp -= (hitSpeed - 280) * 0.38;
          c.cracks.push((Math.random() - 0.5) * 1.5);
          this.onClink?.(c, hitSpeed);
        }
        if (c.hp <= 0) {
          this.shatterCeramic(c, c.vx, c.vy);
        }
      }

      // 3. Orbs (Steel & C4)
      for (const o of this.orbs) {
        if (!o.alive) continue;
        if (o.fuse > 0) {
          o.fuse -= stepDt;
          if (o.fuse <= 0) {
            o.alive = false;
            this.applyBlast(o.x, o.y, { radius: 220, strength: 1150, shatterForce: 160 });
            this.onExplode?.(o);
            continue;
          }
        }
        o.vy += this.gravity * stepDt;
        o.vx *= 0.996;
        o.vy *= 0.996;
        o.x += o.vx * stepDt;
        o.y += o.vy * stepDt;

        if (o.x - o.radius < minX) { o.x = minX + o.radius; o.vx = Math.abs(o.vx) * 0.72; }
        if (o.x + o.radius > maxX) { o.x = maxX - o.radius; o.vx = -Math.abs(o.vx) * 0.72; }
        if (o.y - o.radius < minY) {
          o.y = minY + o.radius;
          o.vy = Math.abs(o.vy) * 0.6;
          if (o.kind === 'c4' && pressForce > 0 && o.y + o.radius >= maxY - 8) {
            o.fuse = 0.05;
          }
        }
        if (o.y + o.radius > maxY) {
          const spd = Math.abs(o.vy);
          o.y = maxY - o.radius;
          o.vy = -spd * 0.62;
          o.vx *= 0.94;
          if (spd > 240) this.onClink?.(o, spd);
        }
      }

      // 4. Collisions: Orbs <-> Ceramics & Orbs <-> SoftBodies & Orbs <-> Orbs
      for (let i = 0; i < this.orbs.length; i++) {
        const a = this.orbs[i];
        if (!a.alive) continue;

        // Orb vs Orb (+ optional magnetism!)
        for (let j = i + 1; j < this.orbs.length; j++) {
          const b = this.orbs[j];
          if (!b.alive) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const minDist = a.radius + b.radius;
          if (magnetic && d < 180 && d > minDist) {
            const pull = (1 - d / 180) * 520 * stepDt;
            a.vx += (dx / d) * pull;
            a.vy += (dy / d) * pull;
            b.vx -= (dx / d) * pull;
            b.vy -= (dy / d) * pull;
          }
          if (d < minDist) {
            const overlap = (minDist - d) * 0.5;
            const nx = dx / d;
            const ny = dy / d;
            a.x -= nx * overlap; a.y -= ny * overlap;
            b.x += nx * overlap; b.y += ny * overlap;
            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const imp = -vn * 0.85;
              a.vx -= nx * imp; a.vy -= ny * imp;
              b.vx += nx * imp; b.vy += ny * imp;
            }
          }
        }

        // Orb vs Ceramic (heavy smash!)
        for (const c of this.ceramics) {
          if (!c.alive) continue;
          const dx = c.x - a.x;
          const dy = c.y - a.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const minDist = a.radius + c.size * 0.52;
          if (d < minDist) {
            const nx = dx / d;
            const ny = dy / d;
            const relSpd = Math.hypot(a.vx - c.vx, a.vy - c.vy);
            if (relSpd > 190) {
              c.hp -= relSpd * 0.45;
              c.cracks.push((Math.random() - 0.5) * 1.4);
              this.onClink?.(c, relSpd);
              if (c.hp <= 0) {
                this.shatterCeramic(c, a.vx, a.vy);
                continue;
              }
            }
            const push = (minDist - d) * 0.5;
            a.x -= nx * push; a.y -= ny * push;
            c.x += nx * push; c.y += ny * push;
            c.vx += nx * relSpd * 0.4;
            c.vy += ny * relSpd * 0.4;
          }
        }

        // Orb vs SoftBody (squishes jelly!)
        for (const jb of this.softBodies) {
          for (const n of jb.nodes) {
            const dx = n.x - a.x;
            const dy = n.y - a.y;
            const d = Math.hypot(dx, dy) || 0.001;
            const minD = a.radius + 5;
            if (d < minD) {
              const nx = dx / d;
              const ny = dy / d;
              n.x += nx * (minD - d) * 0.85;
              n.y += ny * (minD - d) * 0.85;
              a.vx -= nx * 18;
              a.vy -= ny * 18;
              jb.winceTimer = 0.25;
            }
          }
        }
      }

      // 5. Shards (real tumbling fractured ceramic pieces)
      for (let i = this.shards.length - 1; i >= 0; i--) {
        const sh = this.shards[i];
        sh.life += stepDt;
        if (sh.life >= sh.maxLife) {
          this.shards.splice(i, 1);
          continue;
        }
        sh.vy += this.gravity * stepDt;
        sh.x += sh.vx * stepDt;
        sh.y += sh.vy * stepDt;
        sh.rot += sh.vrot * stepDt;
        if (sh.x < minX + sh.radius) { sh.x = minX + sh.radius; sh.vx = Math.abs(sh.vx) * 0.5; }
        if (sh.x > maxX - sh.radius) { sh.x = maxX - sh.radius; sh.vx = -Math.abs(sh.vx) * 0.5; }
        if (sh.y < minY + sh.radius) { sh.y = minY + sh.radius; sh.vy = Math.abs(sh.vy) * 0.4; }
        if (sh.y > maxY - sh.radius) {
          sh.y = maxY - sh.radius;
          sh.vy = -Math.abs(sh.vy) * 0.35;
          sh.vx *= 0.82;
          sh.vrot *= 0.82;
        }
      }
    }

    // Prune dead objects
    this.ceramics = this.ceramics.filter((c) => c.alive);
    this.orbs = this.orbs.filter((o) => o.alive);
  }
}
