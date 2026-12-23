import { GameData, getPlayerStats } from '../core/state.js';

// Skewed directional sunlight shadow helper (warm afternoon sun from upper-left)
export function drawGroundShadow(ctx, x, y, rx, ry, alpha = 0.34) {
  ctx.save();
  ctx.fillStyle = `rgba(14, 18, 22, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x + rx * 0.25, y + 4, rx, ry, 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPlayerSprite(ctx, p, timeSec) {
  const stats = getPlayerStats();
  const armor = stats.armor;
  const weapon = stats.weapon;

  const bob = p.moving ? Math.abs(Math.sin(p.walkCycle * 11)) * 3.5 : Math.sin(timeSec * 2.4) * 0.8;
  const stride = p.moving ? Math.sin(p.walkCycle * 11) * 5.5 : 0;
  const dir = p.facing || 1;

  // 1. Directional drop shadow
  drawGroundShadow(ctx, p.x, p.y + 2, 16, 8, 0.4);

  ctx.save();
  ctx.translate(p.x, p.y);

  // Hit flash tint
  const hurt = p.hitFlash > 0;

  // 2. Flowing Hoplite Cloak (trails behind hero)
  const capeSway = Math.sin(timeSec * 5 + p.walkCycle * 8) * (p.moving ? 4.5 : 1.8);
  ctx.fillStyle = hurt ? '#fca5a5' : (armor.cloakColor || '#9e2a2b');
  ctx.beginPath();
  ctx.moveTo(-dir * 4, -27 - bob);
  ctx.quadraticCurveTo(-dir * 16 + capeSway * 0.4, -15 - bob, -dir * 14 + capeSway, -2);
  ctx.lineTo(dir * 5, -5 - bob * 0.5);
  ctx.lineTo(dir * 6, -25 - bob);
  ctx.closePath();
  ctx.fill();

  // Cloak gold hem
  ctx.strokeStyle = 'rgba(229, 190, 117, 0.65)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-dir * 14 + capeSway, -2);
  ctx.lineTo(dir * 5, -5 - bob * 0.5);
  ctx.stroke();

  // 3. Legs & Bronze Greaves
  ctx.fillStyle = '#3b2b1e';
  ctx.fillRect(-6, -10 + stride * 0.45, 4.5, 11);
  ctx.fillRect(1.5, -10 - stride * 0.45, 4.5, 11);
  ctx.fillStyle = '#c49048';
  ctx.fillRect(-6, -4 + stride * 0.45, 4.5, 4.5);
  ctx.fillRect(1.5, -4 - stride * 0.45, 4.5, 4.5);

  // 4. Armored Torso & Leather Skirt (Pteruges)
  ctx.fillStyle = hurt ? '#ffffff' : (armor.tunicColor || '#2c5d78');
  ctx.beginPath();
  ctx.roundRect(-9.5, -28 - bob, 19, 20, 5);
  ctx.fill();

  // Metallic cuirass chest highlight & bronze belt
  ctx.fillStyle = 'rgba(255, 236, 195, 0.24)';
  ctx.fillRect(-6, -26 - bob, 7, 11);
  ctx.fillStyle = '#b6833c';
  ctx.fillRect(-9.5, -13 - bob, 19, 3.5);
  // Pauldrons (shoulder guards)
  ctx.fillStyle = armor.tier >= 3 ? '#e5be75' : '#9c6e35';
  ctx.beginPath();
  ctx.arc(-9.5, -24 - bob, 4.5, 0, Math.PI * 2);
  ctx.arc(9.5, -24 - bob, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // 5. Off-hand Round Bronze Shield
  const shieldX = -dir * 10;
  ctx.fillStyle = '#8c5e25';
  ctx.beginPath();
  ctx.ellipse(shieldX, -18 - bob, 6, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f0cc7f';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#f5c85b';
  ctx.beginPath();
  ctx.arc(shieldX, -18 - bob, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // 6. Head & Corinthian Hoplite Helmet
  ctx.fillStyle = '#f2c89d';
  ctx.beginPath();
  ctx.arc(0, -34 - bob, 7.5, 0, Math.PI * 2);
  ctx.fill();

  // Bronze helmet dome
  ctx.fillStyle = armor.tier >= 4 ? '#38bdf8' : '#c99342';
  ctx.beginPath();
  ctx.arc(0, -36 - bob, 8.2, Math.PI, Math.PI * 2);
  ctx.lineTo(8.2, -33 - bob);
  ctx.lineTo(3, -33 - bob);
  ctx.lineTo(0, -35 - bob);
  ctx.lineTo(-3, -33 - bob);
  ctx.lineTo(-8.2, -33 - bob);
  ctx.closePath();
  ctx.fill();

  // Helmet specular highlight
  ctx.fillStyle = 'rgba(255, 248, 220, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-2.5, -39.5 - bob, 3, 1.5, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Iconic Titan Quest Crimson Plume Crest!
  ctx.fillStyle = armor.tier >= 4 ? '#f5c85b' : '#c92a2a';
  ctx.beginPath();
  ctx.moveTo(dir * 3, -44 - bob);
  ctx.quadraticCurveTo(-dir * 4, -52 - bob, -dir * 12 + capeSway * 0.3, -40 - bob);
  ctx.quadraticCurveTo(-dir * 4, -44 - bob, dir * 3, -42 - bob);
  ctx.closePath();
  ctx.fill();

  // 7. Held Weapon / Tool (animated during attacks & gathering)
  ctx.save();
  ctx.translate(dir * 10, -19 - bob);
  if (p.swingTimer > 0) {
    if (p.swingType === 'whirlwind') {
      ctx.rotate(timeSec * 28);
    } else {
      const progress = 1 - p.swingTimer / 0.24;
      ctx.rotate(dir * (-1.2 + progress * 2.7));
    }
  } else {
    ctx.rotate(dir * 0.28);
  }

  if (p.swingTimer > 0 && (p.swingType === 'axe' || p.swingType === 'pick')) {
    // Timber handle
    ctx.strokeStyle = '#6e421e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, -18);
    ctx.stroke();
    // Tool head
    ctx.fillStyle = '#cbd5e1';
    if (p.swingType === 'axe') {
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(dir * 10, -20);
      ctx.lineTo(dir * 9, -10);
      ctx.lineTo(0, -12);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, -12, 9, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else {
    // Sword / Spear blade
    ctx.fillStyle = '#6b421c';
    ctx.fillRect(-1.5, 2, 3, 7);
    ctx.fillStyle = '#e5be75';
    ctx.fillRect(-5, 0, 10, 2.8);
    ctx.fillStyle = weapon.bladeColor || '#d49a4a';
    const bladeLen = weapon.id === 'lanza_hierro' ? 28 : 22;
    ctx.beginPath();
    ctx.moveTo(-2.4, 0);
    ctx.lineTo(0, -bladeLen);
    ctx.lineTo(2.4, 0);
    ctx.closePath();
    ctx.fill();
    // Glowing edge on Orichalcum sword
    if (weapon.tier >= 4) {
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.restore();

  ctx.restore();
}

export function drawEnemySprite(ctx, en, timeSec) {
  const def = GameData.enemies[en.type];
  if (!def) return;
  const flash = en.hitFlash > 0;
  const bob = Math.abs(Math.sin(en.walkCycle * 9)) * 3;
  const dir = en.facing || 1;

  drawGroundShadow(ctx, en.x, en.y + 3, en.radius + 4, en.radius * 0.5, 0.38);

  ctx.save();
  ctx.translate(en.x, en.y);

  if (en.type === 'wild_boar') {
    // Stocky Erymanthian Boar
    ctx.fillStyle = flash ? '#fff' : def.colors.body;
    ctx.beginPath();
    ctx.ellipse(0, -11 - bob * 0.6, 17, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Dorsal dark bristles
    ctx.fillStyle = flash ? '#fde68a' : def.colors.mane;
    ctx.beginPath();
    ctx.ellipse(-dir * 2, -19 - bob * 0.6, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs
    ctx.fillStyle = '#2b1b11';
    ctx.fillRect(-10, -4, 4, 7);
    ctx.fillRect(6, -4, 4, 7);
    // Snout & curved ivory tusks
    ctx.fillStyle = '#75503a';
    ctx.beginPath();
    ctx.ellipse(dir * 14, -9 - bob * 0.6, 6, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = def.colors.tusk;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(dir * 16, -7 - bob * 0.6);
    ctx.quadraticCurveTo(dir * 22, -10 - bob * 0.6, dir * 19, -15 - bob * 0.6);
    ctx.stroke();
    // Fierce glowing eye
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(dir * 10, -13 - bob * 0.6, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (en.type === 'satyr_raider') {
    // Horned woodland Satyr Raider
    ctx.fillStyle = def.colors.fur;
    ctx.fillRect(-6, -10, 4.5, 11);
    ctx.fillRect(2, -10, 4.5, 11);
    ctx.fillStyle = flash ? '#fff' : def.colors.body;
    ctx.beginPath();
    ctx.roundRect(-9, -27 - bob, 18, 18, 5);
    ctx.fill();
    // Bronze strap & pauldron
    ctx.fillStyle = def.colors.armor;
    ctx.beginPath();
    ctx.arc(-dir * 8, -23 - bob, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Head & curved ram horns
    ctx.fillStyle = flash ? '#fff' : def.colors.body;
    ctx.beginPath();
    ctx.arc(0, -33 - bob, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d9cbb3';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-6, -38 - bob, 5, Math.PI * 0.8, Math.PI * 2.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(6, -38 - bob, 5, Math.PI * 0.9, Math.PI * 2.2);
    ctx.stroke();
    // Eyes
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(dir * 2 - 2, -34 - bob, 2, 2);
    ctx.fillRect(dir * 2 + 2, -34 - bob, 2, 2);
    // Jagged spear
    ctx.strokeStyle = '#5c3419';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(dir * 10, -4 - bob);
    ctx.lineTo(dir * 15, -36 - bob);
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(dir * 12, -36 - bob);
    ctx.lineTo(dir * 16.5, -45 - bob);
    ctx.lineTo(dir * 18, -35 - bob);
    ctx.closePath();
    ctx.fill();
  } else if (en.type === 'skeleton_hoplite') {
    // Undead Greek Hoplite
    ctx.fillStyle = '#d6ceba';
    ctx.fillRect(-5, -10, 3.5, 11);
    ctx.fillRect(2, -10, 3.5, 11);
    // Ribcage & bronze harness
    ctx.fillStyle = flash ? '#fff' : '#3a3228';
    ctx.beginPath();
    ctx.roundRect(-8, -26 - bob, 16, 17, 4);
    ctx.fill();
    ctx.strokeStyle = def.colors.bone;
    ctx.lineWidth = 1.8;
    for (let r = -23; r <= -15; r += 4) {
      ctx.beginPath();
      ctx.moveTo(-5, r - bob);
      ctx.lineTo(5, r - bob);
      ctx.stroke();
    }
    // Tarnished round shield
    ctx.fillStyle = def.colors.shield;
    ctx.beginPath();
    ctx.ellipse(-dir * 10, -18 - bob, 6.5, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6e4c1d';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Skull + tattered bronze helm
    ctx.fillStyle = flash ? '#fff' : def.colors.bone;
    ctx.beginPath();
    ctx.arc(0, -33 - bob, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1410';
    ctx.fillRect(-3.5, -34 - bob, 2.5, 2.5);
    ctx.fillRect(1.2, -34 - bob, 2.5, 2.5);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-2.8, -33.5 - bob, 1.3, 1.3);
    ctx.fillRect(1.8, -33.5 - bob, 1.3, 1.3);
    // Helm & crimson crest
    ctx.fillStyle = '#9c7133';
    ctx.beginPath();
    ctx.arc(0, -35.5 - bob, 7.6, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.colors.crest;
    ctx.fillRect(-2, -45 - bob, 4, 5);
    // Iron spear
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(dir * 10, -2 - bob);
    ctx.lineTo(dir * 14, -40 - bob);
    ctx.stroke();
  } else if (en.type === 'obsidian_golem') {
    // Towering Magma-Fissured Obsidian Colossus
    const pulse = 0.65 + Math.sin(timeSec * 5 + en.x) * 0.35;
    // Heavy legs
    ctx.fillStyle = '#201d24';
    ctx.fillRect(-13, -12, 9, 14);
    ctx.fillRect(4, -12, 9, 14);
    // Faceted volcanic torso
    ctx.fillStyle = flash ? '#fff' : def.colors.rock;
    ctx.beginPath();
    ctx.moveTo(-22, -16 - bob);
    ctx.lineTo(-17, -42 - bob);
    ctx.lineTo(0, -49 - bob);
    ctx.lineTo(17, -42 - bob);
    ctx.lineTo(22, -16 - bob);
    ctx.lineTo(12, -8 - bob);
    ctx.lineTo(-12, -8 - bob);
    ctx.closePath();
    ctx.fill();
    // Highlighted rock facets
    ctx.fillStyle = def.colors.highlight;
    ctx.beginPath();
    ctx.moveTo(-16, -40 - bob);
    ctx.lineTo(0, -47 - bob);
    ctx.lineTo(4, -26 - bob);
    ctx.lineTo(-12, -24 - bob);
    ctx.closePath();
    ctx.fill();
    // Pulsing molten magma fissures & core
    ctx.strokeStyle = `rgba(249, 115, 22, ${pulse})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, -34 - bob);
    ctx.lineTo(0, -26 - bob);
    ctx.lineTo(10, -34 - bob);
    ctx.moveTo(0, -26 - bob);
    ctx.lineTo(0, -14 - bob);
    ctx.stroke();
    ctx.fillStyle = `rgba(253, 186, 116, ${pulse})`;
    ctx.beginPath();
    ctx.arc(0, -27 - bob, 5, 0, Math.PI * 2);
    ctx.fill();
    // Glowing eyes
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(-6, -41 - bob, 4, 2.5);
    ctx.fillRect(2, -41 - bob, 4, 2.5);
  }

  // Name & HP bar (always visible when damaged or elite)
  if (en.hp < en.maxHp || en.type === 'obsidian_golem') {
    const bw = en.type === 'obsidian_golem' ? 52 : 38;
    const by = en.type === 'obsidian_golem' ? -60 : -52;
    ctx.fillStyle = 'rgba(12, 10, 8, 0.8)';
    ctx.fillRect(-bw / 2 - 1, by - 1, bw + 2, 7);
    ctx.fillStyle = '#d4382c';
    ctx.fillRect(-bw / 2, by, bw * Math.max(0, en.hp / en.maxHp), 5);
    ctx.strokeStyle = 'rgba(229, 190, 117, 0.5)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-bw / 2 - 1, by - 1, bw + 2, 7);
  }

  ctx.restore();
}

export function drawNpcSprite(ctx, npc, timeSec) {
  const sway = Math.sin(timeSec * 2 + npc.x) * 1.2;
  drawGroundShadow(ctx, npc.x, npc.y + 2, 13, 6.5, 0.34);

  ctx.save();
  ctx.translate(npc.x, npc.y);

  // Classical Greek tunic & draped himation cloak
  ctx.fillStyle = '#ebe3d3';
  ctx.beginPath();
  ctx.roundRect(-7.5, -24 + sway * 0.3, 15, 22, 4);
  ctx.fill();

  ctx.fillStyle = npc.cloak || '#b86c28';
  ctx.beginPath();
  ctx.moveTo(-8, -23 + sway * 0.3);
  ctx.lineTo(8, -19 + sway * 0.3);
  ctx.lineTo(7, -6);
  ctx.lineTo(-8, -11);
  ctx.closePath();
  ctx.fill();

  // Head & laurel/hair
  ctx.fillStyle = '#f0c59b';
  ctx.beginPath();
  ctx.arc(0, -30 + sway * 0.3, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3525';
  ctx.beginPath();
  ctx.arc(0, -32 + sway * 0.3, 6.8, Math.PI, Math.PI * 2);
  ctx.fill();

  // Subtle name label
  ctx.font = '600 10px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(15, 12, 9, 0.72)';
  const tw = ctx.measureText(npc.name).width + 10;
  ctx.beginPath();
  ctx.roundRect(-tw / 2, -49, tw, 15, 4);
  ctx.fill();
  ctx.fillStyle = '#f5ecdc';
  ctx.fillText(npc.name, 0, -38.5);

  ctx.restore();
}

export function drawRuinProp(ctx, ruin) {
  const { x, y, kind } = ruin;
  ctx.save();
  ctx.translate(x, y);

  if (kind === 'colonnade') {
    // 3 classical fluted marble columns + cracked entablature
    drawGroundShadow(ctx, 10, 4, 54, 18, 0.32);
    ctx.fillStyle = '#aba08c';
    ctx.beginPath();
    ctx.roundRect(-48, -6, 96, 18, 3);
    ctx.fill();
    for (const cx of [-34, 0, 34]) {
      const h = cx === 34 ? 32 : 52;
      drawMarbleColumn(ctx, cx, 0, h);
    }
    // Architrave beam spanning first two columns
    ctx.fillStyle = '#dfd6c3';
    ctx.fillRect(-44, -58, 56, 10);
    ctx.fillStyle = '#bdb29c';
    ctx.fillRect(-44, -50, 56, 3);
  } else if (kind === 'arch') {
    drawGroundShadow(ctx, 8, 4, 42, 16, 0.32);
    drawMarbleColumn(ctx, -24, 0, 48);
    drawMarbleColumn(ctx, 24, 0, 48);
    ctx.strokeStyle = '#dfd6c3';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, -44, 24, Math.PI, 0);
    ctx.stroke();
    ctx.strokeStyle = '#b6a992';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (kind === 'statue') {
    drawGroundShadow(ctx, 6, 4, 24, 11, 0.34);
    ctx.fillStyle = '#bfb49f';
    ctx.fillRect(-16, -12, 32, 18);
    ctx.fillStyle = '#dfd6c5';
    ctx.fillRect(-12, -16, 24, 6);
    // Weathered Hellenic figure on pedestal
    ctx.fillStyle = '#d4cbb8';
    ctx.beginPath();
    ctx.roundRect(-8, -44, 16, 28, 5);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -51, 7, 0, Math.PI * 2);
    ctx.fill();
    // Bronze spear held aloft
    ctx.strokeStyle = '#b6833c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(9, -16);
    ctx.lineTo(11, -64);
    ctx.stroke();
  } else {
    // Fallen broken marble pillar
    drawGroundShadow(ctx, 6, 4, 34, 12, 0.3);
    drawMarbleColumn(ctx, -18, 0, 26);
    ctx.fillStyle = '#dad1be';
    ctx.beginPath();
    ctx.roundRect(-2, -6, 32, 12, 5);
    ctx.fill();
    ctx.fillStyle = '#b8ad96';
    ctx.beginPath();
    ctx.ellipse(30, 0, 4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawMarbleColumn(ctx, x, baseY, height) {
  ctx.fillStyle = '#b8ad97';
  ctx.fillRect(x - 9, baseY - 5, 18, 7);
  ctx.fillStyle = '#e5dccb';
  ctx.fillRect(x - 6.5, baseY - height, 13, height - 4);
  // Fluting shadow lines
  ctx.strokeStyle = 'rgba(120, 108, 90, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 2.5, baseY - height + 2);
  ctx.lineTo(x - 2.5, baseY - 5);
  ctx.moveTo(x + 2.5, baseY - height + 2);
  ctx.lineTo(x + 2.5, baseY - 5);
  ctx.stroke();
  // Doric capital
  ctx.fillStyle = '#cfc5b0';
  ctx.fillRect(x - 9.5, baseY - height - 4, 19, 5);
}

export function drawResourceNode(ctx, n, timeSec) {
  const shakeX = n.hitFlash > 0 ? Math.sin(timeSec * 65) * 4 : 0;
  const x = n.x + shakeX;
  const y = n.y;

  // Depleted state: leave realistic cut stump or crumbled stone rubble while regrowing
  if (n.depleted) {
    ctx.save();
    if (n.kind === 'tree') {
      drawGroundShadow(ctx, x, y + 2, 13, 6, 0.25);
      ctx.fillStyle = '#5c381c';
      ctx.beginPath();
      ctx.moveTo(x - 10, y + 3);
      ctx.lineTo(x - 7, y - 8);
      ctx.lineTo(x + 7, y - 8);
      ctx.lineTo(x + 10, y + 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d9b584';
      ctx.beginPath();
      ctx.ellipse(x, y - 8, 7.2, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7a4d24';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x, y - 8, 3.8, 1.8, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#5c554c';
      ctx.beginPath();
      ctx.ellipse(x - 7, y, 7, 4, 0.2, 0, Math.PI * 2);
      ctx.ellipse(x + 6, y + 2, 8, 4.5, -0.2, 0, Math.PI * 2);
      ctx.ellipse(x, y - 3, 6, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7c7468';
      ctx.beginPath();
      ctx.ellipse(x - 6, y - 1, 4, 2, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 5, y + 1, 4.5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  drawGroundShadow(ctx, x, y + 4, n.kind === 'tree' ? 30 : 28, n.kind === 'tree' ? 14 : 13, 0.36);

  if (n.kind === 'tree') {
    drawSculptedTree(ctx, x, y, n, timeSec);
  } else if (n.kind === 'rock') {
    drawSculptedMineralVein(ctx, x, y, n, timeSec);
  }

  // Node HP bar while harvesting
  if (n.hp < n.maxHp) {
    ctx.fillStyle = 'rgba(12, 10, 8, 0.84)';
    ctx.fillRect(x - 20, y - 66, 40, 6);
    ctx.fillStyle = '#f5c85b';
    ctx.fillRect(x - 19, y - 65, 38 * Math.max(0, n.hp / n.maxHp), 4);
  }
}

function drawSculptedTree(ctx, x, y, n, t) {
  const sway = Math.sin(t * 1.9 + n.x * 0.05) * 2.5;
  const isEbony = n.item === 'ebano';

  if (n.item === 'pino') {
    // Tall Classical Mediterranean Cypress with flared roots & textured tiers
    ctx.fillStyle = '#523017';
    ctx.beginPath();
    ctx.moveTo(x - 7, y + 4);
    ctx.quadraticCurveTo(x - 4, y - 6, x - 3.5, y - 24);
    ctx.lineTo(x + 3.5, y - 24);
    ctx.quadraticCurveTo(x + 4, y - 6, x + 7, y + 4);
    ctx.closePath();
    ctx.fill();

    const tiers = [
      { oy: -22, rx: 15, ry: 17, dark: '#1c3d25', mid: '#275232', hi: '#3c7548' },
      { oy: -38, rx: 13, ry: 18, dark: '#1f4529', mid: '#2d613a', hi: '#468754' },
      { oy: -53, rx: 9.5, ry: 15, dark: '#234d2e', mid: '#357043', hi: '#549c62' },
      { oy: -66, rx: 5.5, ry: 10, dark: '#2a5c36', mid: '#428551', hi: '#6bb376' }
    ];
    for (const tr of tiers) {
      const sx = sway * (Math.abs(tr.oy) / 56);
      ctx.fillStyle = tr.dark;
      ctx.beginPath();
      ctx.ellipse(x + 2 + sx, y + tr.oy + 2, tr.rx, tr.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tr.mid;
      ctx.beginPath();
      ctx.ellipse(x + sx, y + tr.oy, tr.rx * 0.9, tr.ry * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tr.hi;
      ctx.beginPath();
      ctx.ellipse(x - tr.rx * 0.28 + sx, y + tr.oy - tr.ry * 0.22, tr.rx * 0.5, tr.ry * 0.55, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // Rooted Gnarled Trunk (Olive / Cedar / Mythic Ebony)
  const barkDark = isEbony ? '#1d1524' : '#4a2b13';
  const barkMid = isEbony ? '#31233d' : '#6e421e';
  const barkLight = isEbony ? '#4d395e' : '#965f30';

  ctx.fillStyle = barkMid;
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 4);
  ctx.quadraticCurveTo(x - 7, y - 3, x - 5.5, y - 28);
  ctx.lineTo(x + 5.5, y - 28);
  ctx.quadraticCurveTo(x + 7, y - 3, x + 13, y + 4);
  ctx.closePath();
  ctx.fill();

  // Sunlit left bark edge & shaded right trunk
  ctx.fillStyle = barkLight;
  ctx.beginPath();
  ctx.moveTo(x - 10, y + 3);
  ctx.quadraticCurveTo(x - 5, y - 6, x - 4, y - 27);
  ctx.lineTo(x - 1, y - 27);
  ctx.quadraticCurveTo(x - 2, y - 5, x - 5, y + 3);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = barkDark;
  ctx.beginPath();
  ctx.moveTo(x + 2, y - 27);
  ctx.lineTo(x + 5.5, y - 27);
  ctx.quadraticCurveTo(x + 7, y - 3, x + 12, y + 4);
  ctx.lineTo(x + 5, y + 3);
  ctx.closePath();
  ctx.fill();

  // Visible upper branch fork
  ctx.strokeStyle = barkMid;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 1, y - 22);
  ctx.lineTo(x - 11, y - 33);
  ctx.moveTo(x + 1, y - 23);
  ctx.lineTo(x + 10, y - 34);
  ctx.stroke();

  const pal = {
    roble: { deep: '#314c22', mid: '#4e7033', hi: '#789c4d', rim: '#a8c26d' },
    caoba: { deep: '#1b4d2c', mid: '#2b7040', hi: '#4ba15b', rim: '#7ec97b' },
    ebano: { deep: '#241633', mid: '#3e2554', hi: '#613c80', rim: '#9267b5' }
  }[n.item] || { deep: '#314c22', mid: '#4e7033', hi: '#789c4d', rim: '#a8c26d' };

  // Multi-clustered volumetric botanical canopy
  const deepPuffs = [
    [-14, -33, 14], [14, -32, 13], [0, -27, 15], [-8, -42, 14], [10, -41, 13]
  ];
  ctx.fillStyle = pal.deep;
  for (const [ox, oy, r] of deepPuffs) {
    ctx.beginPath();
    ctx.arc(x + ox + sway, y + oy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const midPuffs = [
    [-12, -39, 12], [11, -38, 11.5], [0, -35, 13], [-4, -47, 12], [7, -46, 10.5]
  ];
  ctx.fillStyle = pal.mid;
  for (const [ox, oy, r] of midPuffs) {
    ctx.beginPath();
    ctx.arc(x + ox + sway, y + oy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const hiPuffs = [
    [-9, -44, 8.5], [3, -49, 9], [-2, -41, 7.5], [9, -43, 6.5]
  ];
  ctx.fillStyle = pal.hi;
  for (const [ox, oy, r] of hiPuffs) {
    ctx.beginPath();
    ctx.arc(x + ox + sway, y + oy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sunlit crown leaf highlights
  ctx.fillStyle = pal.rim;
  ctx.beginPath();
  ctx.arc(x - 6 + sway, y - 50, 5, 0, Math.PI * 2);
  ctx.arc(x + 2 + sway, y - 53, 4.2, 0, Math.PI * 2);
  ctx.arc(x - 12 + sway, y - 44, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawSculptedMineralVein(ctx, x, y, n, t) {
  ctx.save();
  ctx.translate(x, y);

  // Subtle base mossy pebbles grounding the boulder naturally in soil
  ctx.fillStyle = '#47433c';
  ctx.beginPath();
  ctx.ellipse(-18, 4, 9, 5, 0.2, 0, Math.PI * 2);
  ctx.ellipse(19, 3, 8, 4.5, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b655c';
  ctx.beginPath();
  ctx.ellipse(-19, 2.5, 5, 2.5, 0.2, 0, Math.PI * 2);
  ctx.ellipse(18, 1.5, 4.5, 2.2, -0.25, 0, Math.PI * 2);
  ctx.fill();

  const rockPal = {
    piedra: { dark: '#6b6459', mid: '#948b7c', hi: '#c9bfb0', edge: '#e6ded0' },
    carbon: { dark: '#1e1d21', mid: '#323138', hi: '#4d4c54', edge: '#686773' },
    cobre: { dark: '#3e3832', mid: '#595149', hi: '#786e63', edge: '#968b7d' },
    hierro: { dark: '#2d323b', mid: '#484f5c', hi: '#6a7382', edge: '#8c96a6' },
    plata: { dark: '#353a42', mid: '#545b66', hi: '#7b8494', edge: '#a7b0bf' },
    oro_mineral: { dark: '#2e2b27', mid: '#4a453e', hi: '#696257', edge: '#877f71' },
    rubi: { dark: '#262126', mid: '#3e363e', hi: '#594e59', edge: '#756875' },
    mitril: { dark: '#1b2633', mid: '#2f3f52', hi: '#495d75', edge: '#69809c' }
  }[n.item] || { dark: '#47433e', mid: '#635d55', hi: '#827b70', edge: '#a39b8e' };

  // Main craggy multi-faceted rock body
  ctx.fillStyle = rockPal.dark;
  ctx.beginPath();
  ctx.moveTo(-25, 5);
  ctx.lineTo(-22, -13);
  ctx.lineTo(-10, -28);
  ctx.lineTo(5, -31);
  ctx.lineTo(20, -19);
  ctx.lineTo(25, 4);
  ctx.lineTo(10, 9);
  ctx.lineTo(-13, 8);
  ctx.closePath();
  ctx.fill();

  // Left sunlit facet plane
  ctx.fillStyle = rockPal.hi;
  ctx.beginPath();
  ctx.moveTo(-22, -13);
  ctx.lineTo(-10, -28);
  ctx.lineTo(5, -31);
  ctx.lineTo(3, -10);
  ctx.lineTo(-14, -4);
  ctx.closePath();
  ctx.fill();

  // Front-lower mid facet
  ctx.fillStyle = rockPal.mid;
  ctx.beginPath();
  ctx.moveTo(-14, -4);
  ctx.lineTo(3, -10);
  ctx.lineTo(14, 5);
  ctx.lineTo(-13, 8);
  ctx.closePath();
  ctx.fill();

  // Upper crest specular edge
  ctx.strokeStyle = rockPal.edge;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-21, -13);
  ctx.lineTo(-10, -27.5);
  ctx.lineTo(5, -30.5);
  ctx.stroke();

  // Rock fracture lines
  ctx.strokeStyle = 'rgba(12, 10, 8, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, -27);
  ctx.lineTo(-3, -12);
  ctx.lineTo(12, -18);
  ctx.moveTo(-3, -12);
  ctx.lineTo(-7, 6);
  ctx.stroke();

  // ---- BESPOKE MINERAL VEINS & CRYSTALS ----
  if (n.item === 'oro_mineral') {
    // Rich golden seams running through dark granite + protruding 3D gold nuggets!
    const goldGrad = ctx.createLinearGradient(-16, -24, 16, 4);
    goldGrad.addColorStop(0, '#fff7c2');
    goldGrad.addColorStop(0.45, '#f5c84c');
    goldGrad.addColorStop(1, '#a66d14');

    // Molten gold fissure vein
    ctx.strokeStyle = '#f5c84c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-16, -10);
    ctx.lineTo(-6, -18);
    ctx.lineTo(4, -12);
    ctx.lineTo(15, -19);
    ctx.stroke();

    // 4 Sculpted protruding faceted gold nuggets
    const nuggets = [
      [[-13, -15], [-7, -23], [-1, -18], [-5, -11]],
      [[3, -24], [12, -26], [15, -18], [7, -15]],
      [[-4, -7], [5, -9], [8, -1], [-1, 1]],
      [[-17, -4], [-11, -8], [-9, -1], [-15, 2]]
    ];
    for (const poly of nuggets) {
      ctx.fillStyle = goldGrad;
      ctx.beginPath();
      poly.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5c3808';
      ctx.lineWidth = 1;
      ctx.stroke();
      // White-gold specular corner glint
      ctx.fillStyle = '#fffce0';
      ctx.beginPath();
      ctx.arc(poly[1][0] - 1, poly[1][1] + 2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Animated 4-point star sparkles!
    drawGlintStar(ctx, -7, -21, 5.5, t * 3.2 + n.x, '#fff8c9');
    drawGlintStar(ctx, 11, -22, 4.5, t * 2.7 + n.y + 1.5, '#fde047');
  } else if (n.item === 'mitril' || n.item === 'rubi') {
    const isRuby = n.item === 'rubi';
    const cLight = isRuby ? '#fda4af' : '#e0faff';
    const cMid = isRuby ? '#e11d48' : '#38bdf8';
    const cDark = isRuby ? '#881337' : '#0369a1';
    const spires = [
      { ox: -11, oy: -10, w: 6, h: 20, tilt: -0.28 },
      { ox: 1, oy: -14, w: 7.5, h: 27, tilt: 0.06 },
      { ox: 11, oy: -8, w: 5.5, h: 18, tilt: 0.34 }
    ];
    for (const sp of spires) {
      ctx.save();
      ctx.translate(sp.ox, sp.oy);
      ctx.rotate(sp.tilt);
      ctx.fillStyle = cDark;
      ctx.beginPath();
      ctx.moveTo(0, -sp.h);
      ctx.lineTo(sp.w, -sp.h * 0.35);
      ctx.lineTo(sp.w * 0.75, 4);
      ctx.lineTo(-sp.w * 0.75, 4);
      ctx.lineTo(-sp.w, -sp.h * 0.35);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = cMid;
      ctx.beginPath();
      ctx.moveTo(0, -sp.h);
      ctx.lineTo(0, 4);
      ctx.lineTo(-sp.w * 0.75, 4);
      ctx.lineTo(-sp.w, -sp.h * 0.35);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = cLight;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-sp.w * 0.5, -sp.h * 0.35);
      ctx.lineTo(0, -sp.h + 1);
      ctx.stroke();
      ctx.restore();
    }
    drawGlintStar(ctx, 2, -37, 6, t * 3.5 + n.x, cLight);
  } else if (n.item === 'cobre') {
    // Rich metallic copper chunks + authentic turquoise verdigris patina
    const chunks = [
      [-12, -16, 7, 5], [7, -19, 8, 5.5], [1, -6, 7, 4.5]
    ];
    for (const [cx, cy, rw, rh] of chunks) {
      ctx.fillStyle = '#d96b27';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rw, rh, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffbe8a';
      ctx.beginPath();
      ctx.ellipse(cx - 2, cy - 1.5, rw * 0.45, rh * 0.42, -0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(45, 212, 191, 0.5)';
    ctx.beginPath();
    ctx.arc(-6, -12, 3, 0, Math.PI * 2);
    ctx.arc(11, -14, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (n.item === 'hierro' || n.item === 'plata') {
    const bright = n.item === 'plata' ? '#ffffff' : '#cbd5e1';
    const mid = n.item === 'plata' ? '#cbd5e1' : '#7c8796';
    const chunks = [[-11, -17, 7, 5], [7, -18, 8, 5], [-1, -6, 6.5, 4.5]];
    for (const [cx, cy, rw, rh] of chunks) {
      ctx.fillStyle = mid;
      ctx.beginPath();
      ctx.moveTo(cx - rw, cy + 1);
      ctx.lineTo(cx - 1, cy - rh);
      ctx.lineTo(cx + rw, cy - 1);
      ctx.lineTo(cx + 2, cy + rh);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = bright;
      ctx.beginPath();
      ctx.moveTo(cx - rw * 0.7, cy);
      ctx.lineTo(cx - 1, cy - rh * 0.8);
      ctx.lineTo(cx + 2, cy - 1);
      ctx.closePath();
      ctx.fill();
    }
    if (n.item === 'plata') drawGlintStar(ctx, 6, -19, 4.5, t * 2.8 + n.x, '#ffffff');
  } else if (n.item === 'carbon') {
    // Glossy anthracite black coal seams
    ctx.fillStyle = '#0f1014';
    ctx.beginPath();
    ctx.moveTo(-14, -15);
    ctx.lineTo(-5, -23);
    ctx.lineTo(4, -14);
    ctx.lineTo(-6, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#18181f';
    ctx.beginPath();
    ctx.moveTo(4, -18);
    ctx.lineTo(14, -14);
    ctx.lineTo(11, -5);
    ctx.lineTo(2, -9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(180, 195, 220, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-10, -16);
    ctx.lineTo(-5, -21);
    ctx.moveTo(6, -16);
    ctx.lineTo(12, -13);
    ctx.stroke();
  } else {
    // Limestone strata + creeping olive moss
    ctx.fillStyle = 'rgba(85, 118, 52, 0.65)';
    ctx.beginPath();
    ctx.ellipse(-12, 3, 7, 3.5, 0.2, 0, Math.PI * 2);
    ctx.ellipse(9, -20, 6, 3, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawGlintStar(ctx, x, y, maxR, phase, color) {
  const pulse = Math.pow(Math.max(0, Math.sin(phase)), 3);
  if (pulse < 0.15) return;
  const r = maxR * pulse;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.85 * pulse;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.28, -r * 0.28);
  ctx.lineTo(r, 0);
  ctx.lineTo(r * 0.28, r * 0.28);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.28, r * 0.28);
  ctx.lineTo(-r, 0);
  ctx.lineTo(-r * 0.28, -r * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
