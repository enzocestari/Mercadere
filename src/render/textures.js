// Procedural offscreen terrain baker for rich Mediterranean / Titan Quest ground textures

function createRng(seedStr) {
  let seed = seedStr.split('').reduce((a, c) => a + c.charCodeAt(0) * 31, 1337);
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function coastRadiusScaleAt(angle, hash) {
  const harmonic =
    Math.sin(angle * 3 + hash * 0.4) * 0.04 +
    Math.cos(angle * 5 - hash * 0.7) * 0.024 +
    Math.sin(angle * 8 + hash) * 0.012;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const sq = Math.pow(Math.abs(cosA), 3.0) + Math.pow(Math.abs(sinA), 3.0);
  const sqFactor = 1 / Math.pow(sq, 1 / 3.0);
  return (0.95 + harmonic) * (0.62 + 0.38 * sqFactor);
}

export function isPointInsideIsland(x, y, island, pad = 166) {
  const { w, h } = island.size;
  const cx = w / 2;
  const cy = h / 2;
  const rx = w / 2 - pad;
  const ry = h / 2 - pad;
  if (rx <= 0 || ry <= 0) return false;
  const dx = x - cx;
  const dy = y - cy;
  const angle = Math.atan2(dy, dx);
  const hash = island.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const rScale = coastRadiusScaleAt(angle, hash);
  const nx = dx / (rx * rScale);
  const ny = dy / (ry * rScale);
  return nx * nx + ny * ny <= 1.0;
}

export function clampPointToIsland(x, y, island, pad = 185) {
  if (isPointInsideIsland(x, y, island, pad)) return { x, y };
  const cx = island.size.w / 2;
  const cy = island.size.h / 2;
  const angle = Math.atan2(y - cy, x - cx);
  const hash = island.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const rScale = coastRadiusScaleAt(angle, hash) * 0.94;
  const rx = (island.size.w / 2 - pad) * rScale;
  const ry = (island.size.h / 2 - pad) * rScale;
  return {
    x: cx + Math.cos(angle) * rx,
    y: cy + Math.sin(angle) * ry
  };
}

export function buildCoastPolygon(w, h, pad, seedStr, shrink = 0) {
  const cx = w / 2;
  const cy = h / 2;
  const rx = w / 2 - pad - shrink;
  const ry = h / 2 - pad - shrink;
  const hash = seedStr.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const pts = [];
  const steps = 72;

  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rScale = coastRadiusScaleAt(a, hash);
    pts.push({
      x: cx + Math.cos(a) * rx * rScale,
      y: cy + Math.sin(a) * ry * rScale
    });
  }
  return pts;
}

function tracePoly(ctx, pts, offsetY = 0) {
  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y + offsetY);
    else ctx.lineTo(p.x, p.y + offsetY);
  });
  ctx.closePath();
}

export function bakeIslandTerrain(island) {
  const { w, h } = island.size;
  const pal = island.palette;
  const rng = createRng(island.id);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // 1. Shallow turquoise water halo & surf ring
  const shallowPoly = buildCoastPolygon(w, h, 78, island.id, -24);
  ctx.save();
  tracePoly(ctx, shallowPoly);
  ctx.fillStyle = pal.waterShallow;
  ctx.globalAlpha = 0.56;
  ctx.fill();
  ctx.restore();

  const foamPoly = buildCoastPolygon(w, h, 108, island.id, 0);
  ctx.save();
  tracePoly(ctx, foamPoly);
  ctx.strokeStyle = 'rgba(235, 252, 255, 0.34)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();

  // 2. Wet sand rim + cliff drop shadow
  const beachPoly = buildCoastPolygon(w, h, 114, island.id, 0);
  tracePoly(ctx, beachPoly, 15);
  ctx.fillStyle = 'rgba(6, 20, 32, 0.42)';
  ctx.fill();

  tracePoly(ctx, beachPoly, 0);
  ctx.fillStyle = pal.sandWet;
  ctx.fill();

  const drySandPoly = buildCoastPolygon(w, h, 123, island.id, 0);
  tracePoly(ctx, drySandPoly, 0);
  ctx.fillStyle = pal.sand;
  ctx.fill();

  ctx.save();
  tracePoly(ctx, drySandPoly);
  ctx.clip();
  for (let i = 0; i < 480; i++) {
    const px = 95 + rng() * (w - 190);
    const py = 95 + rng() * (h - 190);
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,248,225,0.22)' : 'rgba(110,85,55,0.18)';
    ctx.fillRect(px, py, 2 + rng() * 3, 2);
  }
  ctx.restore();

  // 3. Elevated 2.5D rocky limestone/basalt cliff edge + lush plateau
  const plateauPoly = buildCoastPolygon(w, h, 148, island.id, 0);

  tracePoly(ctx, plateauPoly, 16);
  ctx.fillStyle = pal.cliff;
  ctx.fill();

  ctx.save();
  tracePoly(ctx, plateauPoly, 16);
  ctx.clip();
  ctx.strokeStyle = 'rgba(18, 14, 10, 0.32)';
  ctx.lineWidth = 2;
  for (let i = 0; i < plateauPoly.length; i += 2) {
    const pt = plateauPoly[i];
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + (rng() - 0.5) * 6, pt.y + 19);
    ctx.stroke();
  }
  ctx.restore();

  // Main plateau sunlit meadow gradient
  const meadowGrad = ctx.createLinearGradient(0, 0, w, h);
  meadowGrad.addColorStop(0, pal.grassLight);
  meadowGrad.addColorStop(0.55, pal.grass);
  meadowGrad.addColorStop(1, pal.grassDark);
  tracePoly(ctx, plateauPoly, 0);
  ctx.fillStyle = meadowGrad;
  ctx.fill();

  // Painterly organic ground mottling clipped inside plateau
  ctx.save();
  tracePoly(ctx, plateauPoly, 0);
  ctx.clip();

  // Subtle elongated brush-stroke ground texture (eliminates circular blotches)
  for (let i = 0; i < 340; i++) {
    const gx = 120 + rng() * (w - 240);
    const gy = 120 + rng() * (h - 240);
    const rx = 24 + rng() * 56;
    const ry = 10 + rng() * 26;
    ctx.fillStyle = rng() > 0.52 ? pal.grassLight : (rng() > 0.35 ? pal.grassDark : pal.dirt);
    ctx.globalAlpha = 0.08 + rng() * 0.08;
    ctx.beginPath();
    ctx.ellipse(gx, gy, rx, ry, (rng() - 0.5) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sun-baked ochre dirt pockets around outskirts & footpaths
  for (let i = 0; i < 24; i++) {
    const dx = 220 + rng() * (w - 440);
    const dy = 220 + rng() * (h - 440);
    const rx = 32 + rng() * 48;
    const ry = 18 + rng() * 28;
    ctx.fillStyle = pal.dirt;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.ellipse(dx, dy, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 4. Classical Flagstone Roads & Central Agora Mosaic Plaza (omitir en Isla Refugio virgen)
  const tc = island.townCenter || { x: w / 2, y: 520 };
  if (island.isRefuge) {
    // Sendero rústico corto desde el muelle sur hasta la pradera libre
    ctx.save();
    ctx.fillStyle = pal.dirt;
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.roundRect(tc.x - 28, 790, 56, 175, 22);
    ctx.fill();
    ctx.restore();
  } else {
    drawFlagstoneRoad(ctx, tc.x, tc.y, tc.x, 965, 76, pal, rng);
    drawFlagstoneRoad(ctx, 515, 505, 1080, 505, 68, pal, rng);
    drawAgoraPlaza(ctx, tc.x, tc.y, 142, pal, rng);
  }

  // Plateau rim ambient occlusion shadow
  tracePoly(ctx, plateauPoly, 0);
  ctx.strokeStyle = 'rgba(26, 20, 12, 0.24)';
  ctx.lineWidth = 8;
  ctx.stroke();

  // Crisp grass blades, dry Mediterranean herbs & wildflowers
  for (let i = 0; i < 780; i++) {
    const fx = 140 + rng() * (w - 280);
    const fy = 140 + rng() * (h - 280);
    if (!island.isRefuge) {
      if (Math.hypot(fx - tc.x, fy - tc.y) < 168) continue;
      if (Math.abs(fx - tc.x) < 48 && fy > tc.y) continue;
      if (Math.abs(fy - 505) < 42 && fx > 505 && fx < 1090) continue;
    }

    ctx.strokeStyle = rng() > 0.5 ? pal.grassDark : pal.grassLight;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx - 2.2, fy - 4.5 - rng() * 3.5);
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + 2.4, fy - 4 - rng() * 3);
    ctx.stroke();

    if (rng() < 0.14 && island.biome !== 'volcanic') {
      ctx.fillStyle = rng() > 0.5 ? '#f5d26b' : (rng() > 0.5 ? '#f5efe6' : '#d96b43');
      ctx.beginPath();
      ctx.arc(fx, fy - 5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 5. Coastal Boulders along the sandy shore
  for (let i = 0; i < 24; i++) {
    const p = beachPoly[Math.floor(rng() * beachPoly.length)];
    if (Math.abs(p.x - tc.x) < 115 && p.y > h * 0.7) continue;
    const rx = 8 + rng() * 14;
    const ry = rx * 0.65;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 4, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.cliff;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,245,225,0.2)';
    ctx.beginPath();
    ctx.ellipse(p.x - rx * 0.25, p.y - ry * 0.25, rx * 0.55, ry * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Timber Pier & Moored Aegean Merchant Ship
  const dock = island.buildings.find((b) => b.type === 'dock');
  if (dock) {
    drawDockPier(ctx, dock);
    drawMooredTrireme(ctx, dock.x + dock.w + 38, dock.y + 125);
  }

  return canvas;
}

function drawFlagstoneRoad(ctx, x1, y1, x2, y2, width, pal, rng) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(angle);

  ctx.fillStyle = pal.dirt;
  ctx.globalAlpha = 0.58;
  ctx.beginPath();
  ctx.roundRect(-10, -width / 2 - 7, len + 20, width + 14, 18);
  ctx.fill();

  ctx.globalAlpha = 0.94;
  ctx.fillStyle = pal.cobbleDark;
  ctx.beginPath();
  ctx.roundRect(0, -width / 2, len, width, 12);
  ctx.fill();

  // Curbstone trim along road edges
  ctx.strokeStyle = 'rgba(72, 60, 44, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const tileW = 20;
  const tileH = 14;
  for (let x = 6; x < len - 12; x += tileW) {
    for (let y = -width / 2 + 5; y < width / 2 - 8; y += tileH) {
      const jitterX = (rng() - 0.5) * 2.5;
      ctx.fillStyle = rng() > 0.45 ? pal.cobble : pal.cobbleDark;
      ctx.globalAlpha = 0.76 + rng() * 0.2;
      ctx.beginPath();
      ctx.roundRect(x + jitterX, y, tileW - 3, tileH - 3, 2.5);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawAgoraPlaza(ctx, cx, cy, radius, pal, rng) {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 16, 10, 0.26)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 6, radius + 6, radius * 0.76 + 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.cobbleDark;
  ctx.beginPath();
  ctx.ellipse(cx, cy, radius, radius * 0.76, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.cobble;
  ctx.beginPath();
  ctx.ellipse(cx, cy, radius - 10, (radius - 10) * 0.76, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(85, 72, 54, 0.36)';
  ctx.lineWidth = 1.5;
  for (const frac of [0.82, 0.55, 0.28]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius * frac, radius * 0.76 * frac, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * radius * 0.28, cy + Math.sin(a) * radius * 0.76 * 0.28);
    ctx.lineTo(cx + Math.cos(a) * (radius - 10), cy + Math.sin(a) * (radius - 10) * 0.76);
    ctx.stroke();
  }

  // Antique Bronze Sun Compass Medallion
  ctx.fillStyle = 'rgba(182, 131, 60, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, radius * 0.24, radius * 0.76 * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(229, 190, 117, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, radius * 0.2, radius * 0.76 * 0.2, 0, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 65; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * (radius - 14);
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(60,50,35,0.12)';
    ctx.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.76, 4, 3);
  }
  ctx.restore();
}

function drawDockPier(ctx, dock) {
  const px = dock.x + 22;
  const py = dock.y + 36;
  const pw = dock.w - 44;
  const ph = 140;

  ctx.fillStyle = 'rgba(4, 18, 28, 0.48)';
  ctx.fillRect(px + 8, py + 10, pw, ph);

  ctx.fillStyle = '#472510';
  ctx.fillRect(px, py, pw, ph);

  for (let y = py + 3; y < py + ph - 5; y += 11) {
    ctx.fillStyle = Math.floor(y / 11) % 2 === 0 ? '#8f582a' : '#7b4a22';
    ctx.fillRect(px + 3, y, pw - 6, 8);
    ctx.fillStyle = 'rgba(255,225,175,0.14)';
    ctx.fillRect(px + 4, y, pw - 8, 2);
  }

  for (const bx of [px + 7, px + pw - 7]) {
    for (const by of [py + 18, py + 72, py + ph - 14]) {
      ctx.fillStyle = '#3b1e0c';
      ctx.beginPath();
      ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c49048';
      ctx.beginPath();
      ctx.arc(bx - 1, by - 1, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMooredTrireme(ctx, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.18);

  // Water reflection & hull shadow
  ctx.fillStyle = 'rgba(4, 18, 28, 0.45)';
  ctx.beginPath();
  ctx.ellipse(6, 10, 56, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wooden hull
  ctx.fillStyle = '#6e3f1d';
  ctx.beginPath();
  ctx.moveTo(-54, 0);
  ctx.quadraticCurveTo(-24, -20, 48, -14);
  ctx.lineTo(62, 0);
  ctx.lineTo(48, 14);
  ctx.quadraticCurveTo(-24, 20, -54, 0);
  ctx.closePath();
  ctx.fill();

  // Inner plank deck
  ctx.fillStyle = '#a16b3b';
  ctx.beginPath();
  ctx.ellipse(0, 0, 42, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Oars along sides
  ctx.strokeStyle = '#d4aa72';
  ctx.lineWidth = 2;
  for (let ox = -26; ox <= 26; ox += 13) {
    ctx.beginPath();
    ctx.moveTo(ox, -12);
    ctx.lineTo(ox - 5, -26);
    ctx.moveTo(ox, 12);
    ctx.lineTo(ox - 5, 26);
    ctx.stroke();
  }

  // Mast & billowed cream/terracotta Greek sail
  ctx.fillStyle = '#472510';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5ead6';
  ctx.beginPath();
  ctx.moveTo(-4, -26);
  ctx.quadraticCurveTo(14, 0, -4, 26);
  ctx.lineTo(-10, 22);
  ctx.quadraticCurveTo(4, 0, -10, -22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#b84b2c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-5, -16);
  ctx.lineTo(-5, 16);
  ctx.stroke();

  ctx.restore();
}
