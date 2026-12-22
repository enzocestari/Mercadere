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

  drawGroundShadow(ctx, x, y + 3, n.kind === 'tree' ? 28 : 24, n.kind === 'tree' ? 13 : 11, 0.34);

  if (n.kind === 'tree') {
    const sway = Math.sin(timeSec * 1.9 + n.x * 0.05) * 2.4;

    if (n.item === 'pino') {
      // Iconic Mediterranean Cypress spire!
      ctx.fillStyle = '#5c381c';
      ctx.fillRect(x - 4, y - 22, 8, 25);
      const layers = [
        { oy: -24, rx: 14, ry: 18, c: '#234a2e' },
        { oy: -40, rx: 12, ry: 18, c: '#2d5e39' },
        { oy: -55, rx: 8.5, ry: 14, c: '#3d7849' },
        { oy: -66, rx: 4.5, ry: 8, c: '#54945e' }
      ];
      for (const l of layers) {
        ctx.fillStyle = l.c;
        ctx.beginPath();
        ctx.ellipse(x + sway * (Math.abs(l.oy) / 55), y + l.oy, l.rx, l.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Volumetric Olive / Cedar / Mythic Ebony Tree
      ctx.fillStyle = n.item === 'ebano' ? '#2c2229' : '#6b4322';
      ctx.beginPath();
      ctx.moveTo(x - 7, y + 3);
      ctx.quadraticCurveTo(x - 5, y - 16, x - 3, y - 30);
      ctx.lineTo(x + 4, y - 30);
      ctx.quadraticCurveTo(x + 6, y - 14, x + 8, y + 3);
      ctx.closePath();
      ctx.fill();

      const palettes = {
        roble: ['#3f5e2c', '#5b7d3b', '#83a355'],   // Mediterranean Olive
        caoba: ['#1f5c35', '#2e7d47', '#54a862'],   // Aegean Cedar
        ebano: ['#2e1e3b', '#49305e', '#75508f']    // Mythic Ebony
      }[n.item] || ['#3f5e2c', '#5b7d3b', '#83a355'];

      // Deep lower foliage cluster
      ctx.fillStyle = palettes[0];
      ctx.beginPath();
      ctx.arc(x - 10 + sway, y - 34, 17, 0, Math.PI * 2);
      ctx.arc(x + 11 + sway, y - 33, 16, 0, Math.PI * 2);
      ctx.arc(x + sway, y - 28, 17, 0, Math.PI * 2);
      ctx.fill();

      // Mid sunlit foliage
      ctx.fillStyle = palettes[1];
      ctx.beginPath();
      ctx.arc(x - 7 + sway, y - 41, 15, 0, Math.PI * 2);
      ctx.arc(x + 8 + sway, y - 40, 14, 0, Math.PI * 2);
      ctx.fill();

      // Upper warm sun highlight cluster
      ctx.fillStyle = palettes[2];
      ctx.beginPath();
      ctx.arc(x - 3 + sway, y - 47, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (n.kind === 'rock') {
    // Faceted 2.5D mineral outcrop
    ctx.fillStyle = '#47433e';
    ctx.beginPath();
    ctx.moveTo(x - 24, y + 4);
    ctx.lineTo(x - 19, y - 18);
    ctx.lineTo(x - 2, y - 28);
    ctx.lineTo(x + 18, y - 19);
    ctx.lineTo(x + 23, y + 4);
    ctx.closePath();
    ctx.fill();

    // Sunlit top-left stone face
    ctx.fillStyle = '#736c62';
    ctx.beginPath();
    ctx.moveTo(x - 19, y - 18);
    ctx.lineTo(x - 2, y - 28);
    ctx.lineTo(x + 8, y - 10);
    ctx.lineTo(x - 12, y - 4);
    ctx.closePath();
    ctx.fill();

    // Mid side face
    ctx.fillStyle = '#5c554c';
    ctx.beginPath();
    ctx.moveTo(x - 2, y - 28);
    ctx.lineTo(x + 18, y - 19);
    ctx.lineTo(x + 14, y + 2);
    ctx.lineTo(x + 8, y - 10);
    ctx.closePath();
    ctx.fill();

    const veinColor = {
      piedra: '#d6cfc2',
      cobre: '#e07a32',
      hierro: '#94a3b8',
      oro_mineral: '#f5c85b',
      mitril: '#38bdf8'
    }[n.item] || '#e2e8f0';

    ctx.fillStyle = veinColor;
    ctx.beginPath();
    ctx.moveTo(x - 11, y - 17);
    ctx.lineTo(x - 4, y - 22);
    ctx.lineTo(x - 1, y - 14);
    ctx.lineTo(x - 8, y - 11);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x + 4, y - 13);
    ctx.lineTo(x + 13, y - 15);
    ctx.lineTo(x + 12, y - 7);
    ctx.lineTo(x + 5, y - 7);
    ctx.closePath();
    ctx.fill();

    // Metallic glint on rare ores
    if (n.item === 'oro_mineral' || n.item === 'mitril') {
      const sparkle = Math.abs(Math.sin(timeSec * 3.5 + n.x));
      if (sparkle > 0.72) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x - 5, y - 17, 2.5 * sparkle, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Node HP bar while harvesting
  if (n.hp < n.maxHp) {
    ctx.fillStyle = 'rgba(12, 10, 8, 0.78)';
    ctx.fillRect(x - 19, y - 62, 38, 6);
    ctx.fillStyle = '#f5c85b';
    ctx.fillRect(x - 18, y - 61, 36 * Math.max(0, n.hp / n.maxHp), 4);
  }
}
