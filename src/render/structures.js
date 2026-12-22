import { GameData } from '../core/state.js';
import { CONFIG } from '../config/constants.js';

// Renders both classical island buildings AND all player-built structures + live build blueprint ghost

export function drawTownBuilding(ctx, b, timeSec) {
  const { x, y, w, h, type, roofColor, label, icon } = b;

  // 1. Directional cast shadow
  ctx.fillStyle = 'rgba(12, 16, 20, 0.34)';
  ctx.beginPath();
  ctx.roundRect(x + 14, y + 18, w, h, 8);
  ctx.fill();

  // 2. Limestone Plinth Base & Front Steps
  ctx.fillStyle = '#9c8f7a';
  ctx.beginPath();
  ctx.roundRect(x - 5, y + h - 10, w + 10, 17, 4);
  ctx.fill();
  ctx.fillStyle = '#c9bea8';
  ctx.fillRect(x + w / 2 - 20, y + h + 2, 40, 7);

  // 3. Sun-warmed Stucco / Marble Walls
  const wallGrad = ctx.createLinearGradient(x, y + 16, x + w, y + h);
  wallGrad.addColorStop(0, '#eee4d2');
  wallGrad.addColorStop(0.75, '#ddd0b9');
  wallGrad.addColorStop(1, '#c7b89f');
  ctx.fillStyle = wallGrad;
  ctx.beginPath();
  ctx.roundRect(x, y + 16, w, h - 14, 5);
  ctx.fill();

  // Overhanging roof shadow cast onto upper wall
  ctx.fillStyle = 'rgba(24, 18, 12, 0.26)';
  ctx.fillRect(x, y + 26, w, 10);

  // Decorative classical bronze frieze line
  ctx.fillStyle = 'rgba(182, 131, 60, 0.45)';
  ctx.fillRect(x + 2, y + 34, w - 4, 2.5);

  // Classical corner pilasters
  ctx.fillStyle = '#f5ede0';
  for (const cx of [x + 8, x + w - 16]) {
    ctx.fillRect(cx, y + 22, 8, h - 22);
    ctx.fillStyle = 'rgba(120, 104, 84, 0.25)';
    ctx.fillRect(cx + 6, y + 22, 2, h - 22);
    ctx.fillStyle = '#f5ede0';
  }

  // Warm glowing shuttered windows flanking the entrance
  for (const wx of [x + 24, x + w - 40]) {
    ctx.fillStyle = '#4e2e16';
    ctx.fillRect(wx - 2, y + 46, 18, 18);
    ctx.fillStyle = '#e5a84b';
    ctx.fillRect(wx + 1, y + 49, 12, 12);
    ctx.fillStyle = 'rgba(255, 245, 200, 0.45)';
    ctx.fillRect(wx + 1, y + 49, 6, 5);
  }

  // Arched dark timber doorway
  ctx.fillStyle = '#3b2010';
  ctx.beginPath();
  ctx.roundRect(x + w / 2 - 14, y + h - 30, 28, 32, [14, 14, 2, 2]);
  ctx.fill();
  ctx.strokeStyle = '#9e8e74';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 4. Terracotta / Classical Gabled Roof
  drawTerracottaRoof(ctx, x - 8, y - 18, w + 16, 48, roofColor || '#b84b2c');

  // Building-specific architectural details
  if (type === 'market') {
    // Striped linen market awning
    for (let sx = x + 4; sx < x + w - 10; sx += 18) {
      ctx.fillStyle = ((sx - x) / 18) % 2 === 0 ? '#f5ead6' : '#b84b2c';
      ctx.fillRect(sx, y + 24, 10, 14);
    }
    // Amphorae crates by entrance
    ctx.fillStyle = '#b86c36';
    ctx.beginPath();
    ctx.arc(x + 26, y + h - 6, 6, 0, Math.PI * 2);
    ctx.arc(x + w - 26, y + h - 6, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'craft') {
    // Glowing Forge Chimney & Firelight Hearth
    ctx.fillStyle = '#4a433d';
    ctx.fillRect(x + w - 28, y - 34, 18, 28);
    const flicker = 0.75 + Math.sin(timeSec * 11) * 0.25;
    ctx.fillStyle = `rgba(249, 115, 22, ${flicker})`;
    ctx.beginPath();
    ctx.arc(x + 26, y + h - 14, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(x + 26, y + h - 14, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'guild') {
    // Classical triangular marble pediment with golden medallion
    ctx.fillStyle = '#e8dfd0';
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 18);
    ctx.lineTo(x + w / 2, y - 18);
    ctx.lineTo(x + w + 6, y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b6833c';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f5c85b';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + 4, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'dock') {
    // Timber harbor gantry & mooring rope coil
    ctx.fillStyle = '#5c3416';
    ctx.fillRect(x + 12, y + h - 8, 12, 6);
    ctx.strokeStyle = '#d4b37f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + w - 18, y + h - 4, 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 5. Crisp Classical Name Plaque
  drawBuildingLabel(ctx, x + w / 2, y - 30 + Math.sin(timeSec * 2 + x) * 1.8, label);
}

export function drawPlayerConstruction(ctx, c, timeSec) {
  const def = GameData.buildingMap[c.type];
  if (!def) return;
  const x = c.x;
  const y = c.y;
  const w = def.w;
  const h = def.h;
  const lv = c.level || 1;

  if (def.isFarmPlot) {
    // Farm terrace is rendered under ground layer; skip vertical building draw
    return;
  }

  // Cast shadow
  ctx.fillStyle = 'rgba(12, 16, 20, 0.34)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2 + 10, y - h / 2 + 14, w, h, 8);
  ctx.fill();

  if (c.type === 'bronze_brazier') {
    // Ornate Olympic Bronze Brazier with flickering flame
    ctx.fillStyle = '#7d7365';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 15, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9c6e35';
    ctx.fillRect(x - 6, y - 16, 12, 20);
    ctx.fillStyle = '#c49048';
    ctx.beginPath();
    ctx.ellipse(x, y - 18, 13, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    drawFlame(ctx, x, y - 22, 11, timeSec);
    return;
  }

  if (c.type === 'watchtower') {
    // Tall Stone & Bronze Guard Tower with battlements
    const tw = 52;
    ctx.fillStyle = '#b5ab98';
    ctx.fillRect(x - tw / 2, y - 56, tw, 68);
    ctx.fillStyle = '#918775';
    ctx.fillRect(x + tw / 2 - 12, y - 56, 12, 68);
    // Stone masonry lines
    ctx.strokeStyle = 'rgba(40, 32, 24, 0.25)';
    ctx.lineWidth = 1;
    for (let row = y - 44; row < y + 8; row += 12) {
      ctx.beginPath();
      ctx.moveTo(x - tw / 2, row);
      ctx.lineTo(x + tw / 2, row);
      ctx.stroke();
    }
    // Upper crenellated bronze deck
    ctx.fillStyle = '#c9bfab';
    ctx.fillRect(x - tw / 2 - 5, y - 68, tw + 10, 14);
    for (let bx = x - tw / 2 - 4; bx <= x + tw / 2 - 4; bx += 14) {
      ctx.fillStyle = '#e0d6c3';
      ctx.fillRect(bx, y - 75, 9, 8);
    }
    // Beacon flame on top
    drawFlame(ctx, x, y - 76, 9 + lv * 1.5, timeSec);
    drawBuildingLabel(ctx, x, y - 92, `${def.name} ${'★'.repeat(lv)}`, '#f5c85b');
    return;
  }

  if (c.type === 'healing_shrine') {
    // Pulsing Golden Healing Aura Ring on ground
    const pulse = 0.25 + Math.sin(timeSec * 3) * 0.1;
    ctx.strokeStyle = `rgba(86, 194, 134, ${pulse + 0.22})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 6, CONFIG.PLAYER.SHRINE_HEAL_RADIUS * 0.58, CONFIG.PLAYER.SHRINE_HEAL_RADIUS * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Marble Temple Sanctuary of Asclepius
    ctx.fillStyle = '#d9d0be';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2 + 22, w, h - 18, 4);
    ctx.fill();
    // 4 fluted marble columns
    for (const cx of [-32, -11, 11, 32]) {
      ctx.fillStyle = '#f2eadc';
      ctx.fillRect(x + cx - 4, y - 24, 8, 36);
    }
    // Turquoise & Gold Greek Pediment Roof
    drawTerracottaRoof(ctx, x - w / 2 - 6, y - 48, w + 12, 28, def.roofColor);
    ctx.fillStyle = '#f5c85b';
    ctx.beginPath();
    ctx.arc(x, y - 34, 6.5, 0, Math.PI * 2);
    ctx.fill();
    drawBuildingLabel(ctx, x, y - 62, `${def.name} ${'★'.repeat(lv)}`, '#7ee2aa');
    return;
  }

  // Standard 2.5D Player Buildings (Market Stall, Artisan Forge, Stone Warehouse, Lumber Camp)
  const bx = x - w / 2;
  const by = y - h / 2;

  ctx.fillStyle = '#dfd6c5';
  ctx.beginPath();
  ctx.roundRect(bx, by + 12, w, h - 8, 5);
  ctx.fill();
  ctx.fillStyle = '#c4b8a1';
  ctx.fillRect(bx + w - 12, by + 12, 12, h - 8);

  // Door
  ctx.fillStyle = '#472510';
  ctx.beginPath();
  ctx.roundRect(x - 10, by + h - 22, 20, 24, [10, 10, 2, 2]);
  ctx.fill();

  drawTerracottaRoof(ctx, bx - 6, by - 14, w + 12, 34, def.roofColor);

  if (c.type === 'market_stall') {
    for (let sx = bx + 4; sx < bx + w - 8; sx += 16) {
      ctx.fillStyle = ((sx - bx) / 16) % 2 === 0 ? '#faf0d7' : '#b84c2b';
      ctx.fillRect(sx, by + 16, 9, 12);
    }
  } else if (c.type === 'artisan_forge') {
    drawFlame(ctx, bx + 18, by + h - 10, 8, timeSec);
  } else if (c.type === 'lumber_camp') {
    const storedQty = Object.values(c.storedLoot || {}).reduce((s, v) => s + v, 0);
    if (storedQty > 0) {
      const bob = Math.sin(timeSec * 5) * 3;
      ctx.fillStyle = '#f5c85b';
      ctx.beginPath();
      ctx.arc(x + w / 2 - 6, by - 16 + bob, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1c140a';
      ctx.font = 'bold 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(storedQty), x + w / 2 - 6, by - 12 + bob);
    }
  }

  drawBuildingLabel(ctx, x, by - 26, `${def.name} ${'★'.repeat(lv)}`, '#f5ecdc');
}

export function drawBuildGhost(ctx, buildingSys, timeSec) {
  if (!buildingSys.isBuildMode()) return;
  const def = GameData.buildingMap[buildingSys.activeType];
  if (!def) return;
  const { x, y, valid, reason } = buildingSys.ghost;

  const pulse = 0.55 + Math.sin(timeSec * 6) * 0.15;
  const stroke = valid ? `rgba(86, 194, 134, ${pulse + 0.35})` : `rgba(239, 83, 71, ${pulse + 0.35})`;
  const fill = valid ? 'rgba(56, 161, 105, 0.28)' : 'rgba(212, 56, 44, 0.28)';

  ctx.save();

  // Range preview circle for Watchtower or Healing Shrine
  if (def.id === 'watchtower' || def.id === 'healing_shrine') {
    const r = def.id === 'watchtower' ? CONFIG.COMBAT.TOWER_RANGE : CONFIG.PLAYER.SHRINE_HEAL_RADIUS;
    ctx.strokeStyle = valid ? 'rgba(245, 200, 91, 0.45)' : 'rgba(239, 83, 71, 0.35)';
    ctx.setLineDash([7, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Footprint box + architectural crosshairs
  const bx = x - def.w / 2;
  const by = y - def.h / 2;
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(bx, by, def.w, def.h, 8);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = valid ? 'rgba(126, 226, 170, 0.35)' : 'rgba(255, 154, 145, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bx + 8, by + 8);
  ctx.lineTo(bx + def.w - 8, by + def.h - 8);
  ctx.moveTo(bx + def.w - 8, by + 8);
  ctx.lineTo(bx + 8, by + def.h - 8);
  ctx.stroke();

  // Corner architectural stakes
  ctx.fillStyle = valid ? '#7ee2aa' : '#ff9a91';
  for (const [cx, cy] of [[bx, by], [bx + def.w, by], [bx, by + def.h], [bx + def.w, by + def.h]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBuildingLabel(
    ctx,
    x,
    by - 18,
    valid ? `✓ ${def.name}` : `✕ ${reason}`,
    valid ? '#7ee2aa' : '#ff9a91'
  );

  ctx.restore();
}

function drawTerracottaRoof(ctx, x, y, w, h, baseColor) {
  // Roof drop ledge shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.roundRect(x, y + 6, w, h, 6);
  ctx.fill();

  // Main sloped tiled roof
  ctx.fillStyle = baseColor;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();

  // Sunlit upper slope highlight
  ctx.fillStyle = 'rgba(255, 224, 178, 0.18)';
  ctx.fillRect(x + 3, y + 3, w - 6, h * 0.44);

  // Mediterranean barrel-tile ridges
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.lineWidth = 1.4;
  for (let tx = x + 10; tx < x + w - 6; tx += 10) {
    ctx.beginPath();
    ctx.moveTo(tx, y + 2);
    ctx.lineTo(tx, y + h - 2);
    ctx.stroke();
  }

  // Central golden-terracotta roof ridge beam
  ctx.fillStyle = 'rgba(245, 212, 152, 0.55)';
  ctx.fillRect(x + 2, y + h * 0.45, w - 4, 3);
}

function drawFlame(ctx, x, y, size, t) {
  const f = Math.sin(t * 14 + x) * 1.8;
  ctx.fillStyle = 'rgba(249, 115, 22, 0.88)';
  ctx.beginPath();
  ctx.moveTo(x - size * 0.55, y + 2);
  ctx.quadraticCurveTo(x - size * 0.4, y - size, x + f * 0.5, y - size * 1.45);
  ctx.quadraticCurveTo(x + size * 0.45, y - size, x + size * 0.55, y + 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(x + f * 0.2, y - size * 0.4, size * 0.34, 0, Math.PI * 2);
  ctx.fill();
}

function drawBuildingLabel(ctx, cx, y, text, color = '#f5ecdc') {
  ctx.save();
  ctx.font = '700 11px Inter, sans-serif';
  ctx.textAlign = 'center';
  const tw = ctx.measureText(text).width + 16;
  ctx.fillStyle = 'rgba(18, 14, 10, 0.84)';
  ctx.strokeStyle = 'rgba(205, 158, 86, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(cx - tw / 2, y - 13, tw, 20, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillText(text, cx, y + 1);
  ctx.restore();
}
