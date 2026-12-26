import { GameData, getPlayerStats } from '../core/state.js';

const OUTLINE = '#17120d';

// Fast directional sunlight shadow (no save/restore overhead)
export function drawGroundShadow(ctx, x, y, rx, ry, alpha = 0.34) {
  ctx.fillStyle = `rgba(14, 18, 22, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x + rx * 0.22, y + 4, rx, ry, 0.14, 0, Math.PI * 2);
  ctx.fill();
}

// ============================================================
// HEROE HOPLITA 2.5D ARTICULADO (Frente / Espalda / Estocada)
// ============================================================
export function drawPlayerSprite(ctx, p, timeSec) {
  const stats = getPlayerStats();
  const armor = stats.armor || {};
  const weapon = stats.weapon || {};

  // Detección automática de orientación Norte (espalda) vs Sur/Lateral sin tocar world.js
  if (p._prevX !== undefined) {
    const dx = p.x - p._prevX;
    const dy = p.y - p._prevY;
    const moved = Math.hypot(dx, dy);
    if (moved > 0.25) {
      if (dy < -moved * 0.42) p._backView = true;
      else if (dy > moved * 0.22) p._backView = false;
    }
  }
  p._prevX = p.x;
  p._prevY = p.y;
  const backView = Boolean(p._backView) && p.swingTimer <= 0;

  const dir = p.facing || 1;
  const moveBob = p.moving ? Math.abs(Math.sin(p.walkCycle * 11)) * 3.4 : Math.sin(timeSec * 2.6) * 0.9;
  const stride = p.moving ? Math.sin(p.walkCycle * 11) : 0;
  const hurt = p.hitFlash > 0;

  // Estocada hacia adelante durante ataque
  let swingProg = 0;
  let lungeX = 0;
  let torsoLean = 0;
  if (p.swingTimer > 0) {
    swingProg = Math.max(0, Math.min(1, 1 - p.swingTimer / 0.24));
    const thrust = Math.sin(swingProg * Math.PI);
    lungeX = p.swingType === 'whirlwind' ? 0 : dir * thrust * 5.5;
    torsoLean = p.swingType === 'whirlwind' ? 0 : dir * thrust * 0.14;
  }

  // 1. Sombra en tierra (doble suavizado para contacto 2.5D)
  drawGroundShadow(ctx, p.x + lungeX * 0.4, p.y + 2, 17, 8.5, 0.36);
  ctx.fillStyle = 'rgba(10, 12, 14, 0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + lungeX * 0.3, p.y + 3, 11, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(p.x + lungeX, p.y);
  if (hurt) ctx.scale(1.08, 0.93);

  const cloakColor = hurt ? '#fca5a5' : (armor.cloakColor || '#9e2a2b');
  const tunicColor = hurt ? '#ffffff' : (armor.tunicColor || '#2c5d78');
  const armorTier = armor.tier || 1;
  const metalBase = armorTier >= 4 ? '#38bdf8' : armorTier >= 3 ? '#e5be75' : armorTier >= 2 ? '#c79245' : '#a8773b';
  const metalLight = armorTier >= 4 ? '#bae6fd' : '#fce3a4';
  const metalDark = armorTier >= 4 ? '#0369a1' : '#6e491c';
  const capeSway = Math.sin(timeSec * 5.2 + p.walkCycle * 8) * (p.moving ? 5.2 : 1.8);

  // 2. Capa trasera (si mira de frente, va detrás del cuerpo)
  if (!backView) {
    drawHeroCloak(ctx, dir, moveBob, capeSway, cloakColor, false);
  }

  // 3. Piernas articuladas, sandalias y grebas de bronce
  drawHeroLeg(ctx, -4.8, stride * 5.2, Math.max(0, stride) * 2.2, metalBase, metalDark);
  drawHeroLeg(ctx, 4.8, -stride * 5.2, Math.max(0, -stride) * 2.2, metalBase, metalDark);

  // 4. Torso con inclinación de combate
  ctx.save();
  ctx.rotate(torsoLean);

  // Falda de tiras de cuero (Pteruges)
  ctx.fillStyle = '#5c391e';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-9.5, -13 - moveBob, 19, 7, 3);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#9c6e35';
  ctx.lineWidth = 1;
  for (let px = -6; px <= 6; px += 4) {
    ctx.beginPath();
    ctx.moveTo(px, -12 - moveBob);
    ctx.lineTo(px, -6.5 - moveBob);
    ctx.stroke();
  }

  // Coraza / Túnica
  ctx.fillStyle = tunicColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-10, -29 - moveBob, 20, 18.5, 5);
  ctx.fill();
  ctx.stroke();

  if (!backView) {
    // Peto metálico esculpido (pectorales + brillo cenital)
    ctx.fillStyle = hurt ? '#ffffff' : metalBase;
    ctx.beginPath();
    ctx.roundRect(-8.2, -27.5 - moveBob, 16.4, 13.5, 4);
    ctx.fill();
    ctx.fillStyle = metalLight;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(-6.5, -26.2 - moveBob, 5.5, 5.2);
    ctx.fillRect(1, -26.2 - moveBob, 5, 4.5);
    ctx.globalAlpha = 1;
    // Cinturón de bronce con hebilla
    ctx.fillStyle = metalDark;
    ctx.fillRect(-9.5, -14.5 - moveBob, 19, 3.6);
    ctx.fillStyle = '#f5c85b';
    ctx.fillRect(-2.5, -14.5 - moveBob, 5, 3.6);
  }

  // Hombreras (Pauldrons) con volumen y borde
  for (const side of [-1, 1]) {
    ctx.fillStyle = metalBase;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(side * 10, -25.5 - moveBob, 5, 4.2, side * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = metalLight;
    ctx.beginPath();
    ctx.ellipse(side * 10 - 1, -26.8 - moveBob, 2.2, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Escudo redondo Hoplita (Aspis)
  const shieldBrace = p.swingTimer > 0 ? -dir * 2.5 : 0;
  const shieldX = -dir * 11.5 + shieldBrace;
  const shieldY = -19 - moveBob;
  ctx.save();
  ctx.translate(shieldX, shieldY);
  ctx.fillStyle = metalDark;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 6.8, 10.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cara exterior dorada y borde brillante
  ctx.fillStyle = armorTier >= 4 ? '#0ea5e9' : '#9c6b2c';
  ctx.beginPath();
  ctx.ellipse(dir * -0.6, 0, 5.2, 8.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f5d282';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Emblema central (umbo)
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(dir * -0.8, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 6. Capa sobre la espalda si camina hacia el Norte
  if (backView) {
    drawHeroCloak(ctx, dir, moveBob, capeSway, cloakColor, true);
  }

  // 7. Cabeza y Casco Corintio esculpido
  const headY = -36 - moveBob;
  ctx.fillStyle = '#f2c69b';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, headY, 7.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Domo del casco
  ctx.fillStyle = hurt ? '#ffffff' : metalBase;
  ctx.beginPath();
  if (backView) {
    ctx.arc(0, headY - 1, 8.4, 0, Math.PI * 2);
  } else {
    ctx.arc(0, headY - 1.5, 8.4, Math.PI * 0.92, Math.PI * 2.08);
    ctx.lineTo(8, headY + 4);
    ctx.lineTo(3.2, headY + 3.5);
    ctx.lineTo(1.2, headY - 1);
    ctx.lineTo(0, headY + 2.5); // nasal guard
    ctx.lineTo(-1.2, headY - 1);
    ctx.lineTo(-3.2, headY + 3.5);
    ctx.lineTo(-8, headY + 4);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ojos firmes bajo la visera (solo de frente)
  if (!backView && !hurt) {
    ctx.fillStyle = '#1e1610';
    ctx.fillRect(dir * 1.2 - 3.6, headY - 0.8, 2.1, 1.7);
    ctx.fillRect(dir * 1.2 + 1.5, headY - 0.8, 2.1, 1.7);
  }

  // Brillo especular en casco
  ctx.fillStyle = 'rgba(255, 250, 228, 0.62)';
  ctx.beginPath();
  ctx.ellipse(-2.5, headY - 5.4, 3.2, 1.6, -0.28, 0, Math.PI * 2);
  ctx.fill();

  // Penacho de crin rojo/dorado con movimiento fluido
  const plumeColor = armorTier >= 4 ? '#facc15' : '#cc2929';
  const plumeHi = armorTier >= 4 ? '#fef08a' : '#ef4444';
  ctx.fillStyle = plumeColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  if (backView) {
    ctx.moveTo(-2.5, headY - 9.5);
    ctx.quadraticCurveTo(capeSway * 0.25, headY - 15, 2.5, headY - 9.5);
    ctx.lineTo(3.5 + capeSway * 0.2, headY + 3);
    ctx.lineTo(-3.5 + capeSway * 0.2, headY + 3);
  } else {
    ctx.moveTo(dir * 3.5, headY - 9.2);
    ctx.quadraticCurveTo(-dir * 4.5, headY - 18.5, -dir * 13 + capeSway * 0.35, headY - 5.5);
    ctx.quadraticCurveTo(-dir * 5, headY - 10, dir * 3.2, headY - 7.2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brillo de cresta
  ctx.strokeStyle = plumeHi;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (backView) {
    ctx.moveTo(0, headY - 10);
    ctx.lineTo(capeSway * 0.2, headY + 1);
  } else {
    ctx.moveTo(dir * 1, headY - 10.5);
    ctx.quadraticCurveTo(-dir * 4.5, headY - 15, -dir * 10 + capeSway * 0.3, headY - 7);
  }
  ctx.stroke();

  // 8. Brazo armado y arma / herramienta
  ctx.save();
  ctx.translate(dir * 10.5, -20 - moveBob);
  if (p.swingTimer > 0) {
    if (p.swingType === 'whirlwind') {
      ctx.rotate(timeSec * 30);
    } else {
      ctx.rotate(dir * (-1.35 + swingProg * 2.95));
    }
  } else {
    ctx.rotate(dir * (0.28 + Math.sin(timeSec * 3) * 0.04));
  }

  // Mano / brazalete
  ctx.fillStyle = metalBase;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 1, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (p.swingTimer > 0 && (p.swingType === 'axe' || p.swingType === 'pick')) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, -19);
    ctx.stroke();
    ctx.strokeStyle = '#7c4c22';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    if (p.swingType === 'axe') {
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.lineTo(dir * 11, -21);
      ctx.lineTo(dir * 9.5, -10);
      ctx.lineTo(0, -12.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, -12, 9.5, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.8;
      ctx.stroke();
    }
  } else {
    // Espada griega (Xiphos) o Lanza
    const isSpear = weapon.id === 'lanza_hierro';
    const bladeLen = isSpear ? 30 : 23;
    ctx.fillStyle = '#5c3616';
    ctx.fillRect(-1.6, 2, 3.2, 7.5);
    ctx.fillStyle = '#f0cc7f';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.1;
    ctx.fillRect(-5.4, -0.5, 10.8, 3.2);
    ctx.strokeRect(-5.4, -0.5, 10.8, 3.2);

    ctx.fillStyle = weapon.bladeColor || '#d49a4a';
    ctx.beginPath();
    if (isSpear) {
      ctx.moveTo(-1.3, 0);
      ctx.lineTo(-1.3, -18);
      ctx.lineTo(-3.4, -19);
      ctx.lineTo(0, -bladeLen);
      ctx.lineTo(3.4, -19);
      ctx.lineTo(1.3, -18);
      ctx.lineTo(1.3, 0);
    } else {
      ctx.moveTo(-2.6, 0);
      ctx.lineTo(-3.2, -13);
      ctx.lineTo(0, -bladeLen);
      ctx.lineTo(3.2, -13);
      ctx.lineTo(2.6, 0);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Filo luminoso central
    ctx.strokeStyle = weapon.tier >= 4 ? '#67e8f9' : 'rgba(255, 252, 235, 0.72)';
    ctx.lineWidth = weapon.tier >= 4 ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, -bladeLen + 3);
    ctx.stroke();
  }

  ctx.restore(); // fin arma
  ctx.restore(); // fin torso
  ctx.restore(); // fin player
}

function drawHeroLeg(ctx, ox, swingY, lift, greaveColor, greaveDark) {
  const footY = -1 + swingY * 0.48 - lift;
  // Muslo / pierna
  ctx.fillStyle = '#d9a87e';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(ox - 2.6, -11 + swingY * 0.15, 5.2, 8, 2);
  ctx.fill();
  ctx.stroke();
  // Greba de bronce + sandalia
  ctx.fillStyle = greaveColor;
  ctx.beginPath();
  ctx.roundRect(ox - 2.8, footY - 5.5, 5.6, 5.8, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = greaveDark;
  ctx.fillRect(ox - 3, footY - 0.8, 6, 2.2);
}

function drawHeroCloak(ctx, dir, bob, sway, color, isBack) {
  ctx.fillStyle = color;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (isBack) {
    ctx.moveTo(-10, -26 - bob);
    ctx.lineTo(10, -26 - bob);
    ctx.quadraticCurveTo(13 + sway * 0.45, -13 - bob, 11 + sway * 0.7, -3);
    ctx.quadraticCurveTo(sway * 0.4, -1, -11 + sway * 0.7, -3);
    ctx.quadraticCurveTo(-13 + sway * 0.45, -13 - bob, -10, -26 - bob);
  } else {
    ctx.moveTo(-dir * 4, -27 - bob);
    ctx.quadraticCurveTo(-dir * 17 + sway * 0.45, -15 - bob, -dir * 15 + sway, -2);
    ctx.lineTo(dir * 5, -5 - bob * 0.5);
    ctx.lineTo(dir * 6, -25 - bob);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dobladillo dorado griego
  ctx.strokeStyle = 'rgba(240, 204, 127, 0.78)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (isBack) {
    ctx.moveTo(-10 + sway * 0.65, -4.5);
    ctx.quadraticCurveTo(sway * 0.4, -2.5, 10 + sway * 0.65, -4.5);
  } else {
    ctx.moveTo(-dir * 14.5 + sway, -3);
    ctx.lineTo(dir * 4.5, -5.8 - bob * 0.5);
  }
  ctx.stroke();
}

// ============================================================
// ENEMIGOS 2.5D ARTICULADOS CON FEEDBACK DE DAÑO Y VOLUMEN
// ============================================================
export function drawEnemySprite(ctx, en, timeSec) {
  const def = GameData.enemies[en.type];
  if (!def) return;

  // Detectar movimiento real (evita marchar en el lugar cuando está quieto)
  let moved = 0;
  if (en._prevX !== undefined) {
    moved = Math.hypot(en.x - en._prevX, en.y - en._prevY);
  }
  en._prevX = en.x;
  en._prevY = en.y;
  en._moveBlend = (en._moveBlend || 0) * 0.8 + (moved > 0.12 ? 1 : 0) * 0.2;

  // Detectar golpe recibido incluso si hitFlash es corto -> squash & recoil
  if (en._prevHp !== undefined && en.hp < en._prevHp) {
    en._recoil = 1.0;
  }
  en._prevHp = en.hp;
  if (en._recoil > 0) {
    en._recoil = Math.max(0, en._recoil - 0.14);
  }

  const flash = en.hitFlash > 0;
  const recoil = en._recoil || 0;
  const dir = en.facing || 1;
  const walkAmp = en._moveBlend;
  const stride = Math.sin(en.walkCycle * 9.5) * walkAmp;
  const bob = Math.abs(stride) * 3.2 + Math.sin(timeSec * 3.1 + en.x * 0.1) * (1 - walkAmp) * 1.1;

  // Sombra doble de contacto
  drawGroundShadow(ctx, en.x, en.y + 3, en.radius + 5, en.radius * 0.5, 0.36);

  ctx.save();
  // Retroceso leve al recibir golpe + squash & stretch
  const knockX = recoil > 0 ? -dir * recoil * 4.5 : 0;
  ctx.translate(en.x + knockX, en.y);
  if (recoil > 0.05) {
    ctx.scale(1 + recoil * 0.14, 1 - recoil * 0.11);
  }

  if (en.type === 'wild_boar') {
    drawWildBoar(ctx, def, dir, bob, stride, flash, timeSec);
  } else if (en.type === 'satyr_raider') {
    drawSatyrRaider(ctx, def, dir, bob, stride, flash, timeSec);
  } else if (en.type === 'skeleton_hoplite') {
    drawSkeletonHoplite(ctx, def, dir, bob, stride, flash, timeSec);
  } else if (en.type === 'obsidian_golem') {
    drawObsidianGolem(ctx, def, dir, bob, stride, flash, timeSec, en.x);
  }

  // Barra de vida mejorada (si está dañado o es élite)
  if (en.hp < en.maxHp || def.isElite) {
    const isBoss = Boolean(def.isElite);
    const bw = isBoss ? 58 : 40;
    const bh = isBoss ? 6 : 5;
    const by = isBoss ? -72 : -55;
    const ratio = Math.max(0, Math.min(1, en.hp / en.maxHp));

    if (isBoss) {
      ctx.font = '700 9.5px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(12, 10, 8, 0.78)';
      ctx.beginPath();
      ctx.roundRect(-48, by - 15, 96, 13, 4);
      ctx.fill();
      ctx.fillStyle = '#fdba74';
      ctx.fillText(def.name, 0, by - 5.5);
    }

    ctx.fillStyle = 'rgba(12, 10, 8, 0.88)';
    ctx.fillRect(-bw / 2 - 1.5, by - 1.5, bw + 3, bh + 3);
    ctx.fillStyle = isBoss ? '#ea580c' : '#dc2626';
    ctx.fillRect(-bw / 2, by, bw * ratio, bh);
    // Brillo superior de la barra
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(-bw / 2, by, bw * ratio, 1.8);
    ctx.strokeStyle = isBoss ? '#f5c85b' : 'rgba(229, 190, 117, 0.55)';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-bw / 2 - 1.5, by - 1.5, bw + 3, bh + 3);
  }

  ctx.restore();
}

function drawWildBoar(ctx, def, dir, bob, stride, flash, t) {
  const c = def.colors;
  const b = bob * 0.65;
  ctx.save();
  ctx.scale(dir, 1);

  // Patas traseras (fondo)
  ctx.fillStyle = '#24160e';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.3;
  ctx.fillRect(-12 + stride * 3.5, -5, 4.2, 8);
  ctx.fillRect(6 - stride * 3.5, -5, 4.2, 8);

  // Cola enrulada
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-16, -13 - b);
  ctx.quadraticCurveTo(-21, -16 - b + Math.sin(t * 10) * 1.5, -19, -11 - b);
  ctx.stroke();

  // Cuerpo musculoso
  ctx.fillStyle = flash ? '#ffffff' : c.body;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, -12 - b, 17.5, 11.5, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sombra ventral + luz dorsal en el lomo
  if (!flash) {
    ctx.fillStyle = c.bodyDark || '#3f271a';
    ctx.beginPath();
    ctx.ellipse(0, -7 - b, 14, 5, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = c.bodyLight || '#875c42';
    ctx.beginPath();
    ctx.ellipse(3, -17 - b, 10, 4.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cresta erizada de cerdas oscuras
  ctx.fillStyle = flash ? '#fde68a' : c.mane;
  ctx.beginPath();
  ctx.moveTo(-12, -19 - b);
  ctx.lineTo(-7, -25 - b);
  ctx.lineTo(-2, -21 - b);
  ctx.lineTo(3, -26 - b);
  ctx.lineTo(9, -20 - b);
  ctx.closePath();
  ctx.fill();

  // Patas delanteras (frente)
  ctx.fillStyle = '#3b2417';
  ctx.beginPath();
  ctx.roundRect(-9 - stride * 4, -6, 4.6, 8.5, 1.5);
  ctx.roundRect(8 + stride * 4, -6, 4.6, 8.5, 1.5);
  ctx.fill();
  ctx.stroke();

  // Oreja puntiaguda
  ctx.fillStyle = flash ? '#fff' : c.bodyDark || '#3f271a';
  ctx.beginPath();
  ctx.moveTo(8, -19 - b);
  ctx.lineTo(5, -26 - b);
  ctx.lineTo(12, -21 - b);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cabeza y hocico chato
  ctx.fillStyle = flash ? '#ffffff' : '#785038';
  ctx.beginPath();
  ctx.ellipse(15.5, -10.5 - b, 6.5, 5.4, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fosas nasales
  ctx.fillStyle = '#24160e';
  ctx.fillRect(19, -11.5 - b, 1.6, 2.2);

  // Colmillos de marfil curvos
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(15.5, -7 - b);
  ctx.quadraticCurveTo(23.5, -9 - b, 21.5, -16.5 - b);
  ctx.stroke();
  ctx.strokeStyle = c.tusk;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Ojo feroz con ceja fruncida
  ctx.fillStyle = c.eye || '#ef4444';
  ctx.beginPath();
  ctx.arc(11.5, -14.5 - b, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(8.5, -17.2 - b);
  ctx.lineTo(14, -15.5 - b);
  ctx.stroke();

  ctx.restore();
}

function drawSatyrRaider(ctx, def, dir, bob, stride, flash, t) {
  const c = def.colors;
  const spearSway = Math.sin(t * 4.5) * 0.06;

  // Piernas caprinas peludas + pezuñas
  for (const [ox, s] of [[-4.8, stride], [4.8, -stride]]) {
    ctx.fillStyle = c.fur;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(ox - 3, -12 + s * 3.5, 6, 8, 2.5);
    ctx.fill();
    ctx.stroke();
    // Pezuña negra
    ctx.fillStyle = '#1b1614';
    ctx.fillRect(ox - 2.5, -4 + s * 4.2, 5, 4.5);
  }

  // Torso musculoso con faja de piel
  ctx.fillStyle = flash ? '#ffffff' : c.body;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-9.5, -28 - bob, 19, 18, 5);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = c.bodyLight || '#ad6d4e';
    ctx.fillRect(-6, -26 - bob, 5.5, 7);
  }

  // Bandolera diagonal de cuero + hombrera de bronce
  ctx.strokeStyle = '#3d2415';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-8, -26 - bob);
  ctx.lineTo(8, -13 - bob);
  ctx.stroke();

  ctx.fillStyle = c.armor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(-dir * 9.5, -24.5 - bob, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Escudo pequeño de madera/bronce en mano libre
  ctx.fillStyle = '#5c3419';
  ctx.beginPath();
  ctx.ellipse(-dir * 11, -17.5 - bob, 4.8, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = c.armor;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Cabeza, barba y cuernos curvos de carnero
  const hy = -34.5 - bob;
  ctx.fillStyle = flash ? '#ffffff' : c.body;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, hy, 7.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Barba oscura
  ctx.fillStyle = c.fur;
  ctx.beginPath();
  ctx.moveTo(-4, hy + 4.5);
  ctx.lineTo(0, hy + 10.5);
  ctx.lineTo(4, hy + 4.5);
  ctx.closePath();
  ctx.fill();

  // Cuernos de carnero con contorno
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.arc(side * 6.5, hy - 5.5, 5.4, side < 0 ? Math.PI * 0.75 : Math.PI * 0.9, side < 0 ? Math.PI * 2.15 : Math.PI * 2.3);
    ctx.stroke();
    ctx.strokeStyle = c.horn || '#dfd2ba';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  // Ojos amarillos feroces
  ctx.fillStyle = c.eye || '#fbbf24';
  ctx.fillRect(dir * 1.5 - 3.6, hy - 1.5, 2.5, 2);
  ctx.fillRect(dir * 1.5 + 1.2, hy - 1.5, 2.5, 2);

  // Lanza dentada en diagonal (postura de combate)
  ctx.save();
  ctx.translate(dir * 10, -18 - bob);
  ctx.rotate(dir * (0.22 + spearSway));
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(0, 15);
  ctx.lineTo(0, -24);
  ctx.stroke();
  ctx.strokeStyle = '#6b3e1e';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Punta dentada
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(4.2, -23);
  ctx.lineTo(0, -25);
  ctx.lineTo(-4.2, -23);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSkeletonHoplite(ctx, def, dir, bob, stride, flash, t) {
  const c = def.colors;
  const soulPulse = 0.65 + Math.sin(t * 6) * 0.35;

  // Piernas óseas con grebas oxidadas
  for (const [ox, s] of [[-4.2, stride], [4.2, -stride]]) {
    ctx.fillStyle = c.bone;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.fillRect(ox - 1.8, -11 + s * 3.5, 3.6, 6);
    ctx.strokeRect(ox - 1.8, -11 + s * 3.5, 3.6, 6);
    // Greba antigua
    ctx.fillStyle = '#7a592b';
    ctx.fillRect(ox - 2.3, -5 + s * 4.2, 4.6, 5.2);
    ctx.strokeRect(ox - 2.3, -5 + s * 4.2, 4.6, 5.2);
  }

  // Taparrabos carmesí rasgado
  ctx.fillStyle = '#611b19';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-7, -12 - bob);
  ctx.lineTo(7, -12 - bob);
  ctx.lineTo(5, -4 - bob * 0.5);
  ctx.lineTo(0, -6.5 - bob * 0.5);
  ctx.lineTo(-5, -4 - bob * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Caja torácica + núcleo espectral interior
  ctx.fillStyle = flash ? '#ffffff' : '#26201c';
  ctx.beginPath();
  ctx.roundRect(-8.5, -27 - bob, 17, 16, 4);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = `rgba(56, 189, 248, ${(0.35 * soulPulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, -20 - bob, 5.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Costillas y esternón
  ctx.strokeStyle = flash ? '#ffffff' : c.bone;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -26 - bob);
  ctx.lineTo(0, -14 - bob);
  for (let r = -24; r <= -16; r += 3.8) {
    ctx.moveTo(-6, r - bob);
    ctx.lineTo(6, r - bob);
  }
  ctx.stroke();

  // Hombreras oxidadas
  ctx.fillStyle = c.shield;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(-8.5, -25 - bob, 3.8, 0, Math.PI * 2);
  ctx.arc(8.5, -25 - bob, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Escudo Aspis mellado con lambda griega
  const sx = -dir * 10.5;
  const sy = -18.5 - bob;
  ctx.fillStyle = c.shield;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(sx, sy, 6.8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = c.shieldRim || '#e8c47a';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(sx, sy, 5.2, 8.2, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Lambda (Λ) grabada
  ctx.strokeStyle = '#5c3c14';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sx - 2.6, sy + 3.5);
  ctx.lineTo(sx, sy - 3.5);
  ctx.lineTo(sx + 2.6, sy + 3.5);
  ctx.stroke();

  // Cráneo con mandíbula + ojos de alma cian
  const hy = -34 - bob;
  ctx.fillStyle = flash ? '#ffffff' : c.bone;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, hy, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Mandíbula
  ctx.fillRect(-4, hy + 4, 8, 3.5);
  ctx.strokeRect(-4, hy + 4, 8, 3.5);

  // Cuencas y brillo espectral
  ctx.fillStyle = '#14100d';
  ctx.fillRect(-3.8, hy - 1.2, 2.8, 2.8);
  ctx.fillRect(1.1, hy - 1.2, 2.8, 2.8);
  ctx.fillStyle = c.soul || '#38bdf8';
  ctx.fillRect(-3, hy - 0.5, 1.5, 1.5);
  ctx.fillRect(1.8, hy - 0.5, 1.5, 1.5);

  // Casco de bronce antiguo y penacho rasgado
  ctx.fillStyle = '#9c7133';
  ctx.beginPath();
  ctx.arc(0, hy - 2, 7.8, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = c.crest;
  ctx.beginPath();
  ctx.moveTo(dir * 2, hy - 9.8);
  ctx.quadraticCurveTo(-dir * 4, hy - 15.5, -dir * 9.5, hy - 7);
  ctx.lineTo(-dir * 4, hy - 8.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lanza hoplita (Dory)
  ctx.save();
  ctx.translate(dir * 10, -18 - bob);
  ctx.rotate(dir * (0.16 + Math.sin(t * 4) * 0.04));
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 17);
  ctx.lineTo(0, -26);
  ctx.stroke();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(0, -35);
  ctx.lineTo(3.4, -24);
  ctx.lineTo(-3.4, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawObsidianGolem(ctx, def, dir, bob, stride, flash, t, seedX) {
  const c = def.colors;
  const pulse = 0.65 + Math.sin(t * 5.2 + seedX * 0.1) * 0.35;
  const heavyBob = bob * 0.85;

  // 1. Piernas monolíticas con pisada alterna
  for (const [ox, s] of [[-11, stride], [11, -stride]]) {
    const lift = Math.max(0, s) * 3.5;
    ctx.fillStyle = flash ? '#ffffff' : c.rockDark || '#141118';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(ox - 5.5, -14 - lift, 11, 16, 3);
    ctx.fill();
    ctx.stroke();
    // Veta de lava en la rodilla
    if (!flash) {
      ctx.fillStyle = `rgba(249, 115, 22, ${(pulse * 0.85).toFixed(2)})`;
      ctx.fillRect(ox - 3, -9 - lift, 6, 2.2);
    }
  }

  // 2. Brazo trasero (profundidad)
  drawGolemArm(ctx, -dir * 23, -34 - heavyBob, -stride * 0.38, -dir, c, flash, pulse);

  // 3. Torso masivo facetado de obsidiana
  ctx.fillStyle = flash ? '#ffffff' : c.rock;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-21, -16 - heavyBob);
  ctx.lineTo(-23, -41 - heavyBob);
  ctx.lineTo(-9, -51 - heavyBob);
  ctx.lineTo(9, -51 - heavyBob);
  ctx.lineTo(23, -41 - heavyBob);
  ctx.lineTo(21, -16 - heavyBob);
  ctx.lineTo(11, -9 - heavyBob);
  ctx.lineTo(-11, -9 - heavyBob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Faceta iluminada superior izquierda
    ctx.fillStyle = c.highlight;
    ctx.beginPath();
    ctx.moveTo(-20, -39 - heavyBob);
    ctx.lineTo(-8, -49 - heavyBob);
    ctx.lineTo(5, -49 - heavyBob);
    ctx.lineTo(2, -26 - heavyBob);
    ctx.lineTo(-16, -24 - heavyBob);
    ctx.closePath();
    ctx.fill();

    // Borde mineral superior
    ctx.strokeStyle = c.edge || '#786d8a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-20, -39 - heavyBob);
    ctx.lineTo(-8, -49 - heavyBob);
    ctx.lineTo(8, -49 - heavyBob);
    ctx.stroke();

    // Grietas volcánicas y núcleo de magma pulsante
    ctx.strokeStyle = `rgba(249, 115, 22, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-14, -37 - heavyBob);
    ctx.lineTo(0, -28 - heavyBob);
    ctx.lineTo(14, -37 - heavyBob);
    ctx.moveTo(0, -28 - heavyBob);
    ctx.lineTo(-5, -14 - heavyBob);
    ctx.moveTo(0, -28 - heavyBob);
    ctx.lineTo(6, -15 - heavyBob);
    ctx.stroke();

    // Núcleo incandescente
    ctx.fillStyle = `rgba(249, 115, 22, ${(0.55 * pulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, -29 - heavyBob, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.core || '#fde047';
    ctx.beginPath();
    ctx.arc(0, -29 - heavyBob, 4.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Cabeza de basalto con cuernos + visor ardiente
  const hy = -51 - heavyBob;
  ctx.fillStyle = flash ? '#ffffff' : c.rockDark || '#141118';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-10, hy + 4);
  ctx.lineTo(-13, hy - 9);
  ctx.lineTo(-5, hy - 6);
  ctx.lineTo(0, hy - 12);
  ctx.lineTo(5, hy - 6);
  ctx.lineTo(13, hy - 9);
  ctx.lineTo(10, hy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(dir * 1.5 - 6.5, hy - 2.5, 4.5, 2.6);
    ctx.fillRect(dir * 1.5 + 2, hy - 2.5, 4.5, 2.6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(dir * 1.5 - 5.2, hy - 2, 2, 1.4);
    ctx.fillRect(dir * 1.5 + 3.2, hy - 2, 2, 1.4);
  }

  // 5. Brazo delantero articulado con puño de lava
  drawGolemArm(ctx, dir * 23, -34 - heavyBob, stride * 0.42, dir, c, flash, pulse);
}

function drawGolemArm(ctx, x, y, swingAngle, side, c, flash, pulse) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(swingAngle);

  // Hombrera flotante de obsidiana
  ctx.fillStyle = flash ? '#ffffff' : c.highlight;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-7, -8);
  ctx.lineTo(5 * side, -11);
  ctx.lineTo(8 * side, 2);
  ctx.lineTo(-5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Antebrazo y puño enorme con nudillos de lava
  ctx.fillStyle = flash ? '#ffffff' : c.rock;
  ctx.beginPath();
  ctx.roundRect(-6.5, 5, 13, 18, 4);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = `rgba(251, 146, 60, ${pulse.toFixed(2)})`;
    ctx.fillRect(-4.5, 17, 9, 3.5);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-2.5, 18, 5, 1.6);
  }
  ctx.restore();
}

// ============================================================
// NPCs, RUINAS Y NODOS DE RECURSOS (Optimizados)
// ============================================================
export function drawNpcSprite(ctx, npc, timeSec) {
  const sway = Math.sin(timeSec * 2 + npc.x) * 1.2;
  drawGroundShadow(ctx, npc.x, npc.y + 2, 13, 6.5, 0.34);

  ctx.save();
  ctx.translate(npc.x, npc.y);

  // Túnica clásica griega
  ctx.fillStyle = '#ebe3d3';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-7.5, -24 + sway * 0.3, 15, 22, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = npc.cloak || '#b86c28';
  ctx.beginPath();
  ctx.moveTo(-8, -23 + sway * 0.3);
  ctx.lineTo(8, -19 + sway * 0.3);
  ctx.lineTo(7, -6);
  ctx.lineTo(-8, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cabeza y cabello
  ctx.fillStyle = '#f0c59b';
  ctx.beginPath();
  ctx.arc(0, -30 + sway * 0.3, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4a3525';
  ctx.beginPath();
  ctx.arc(0, -32 + sway * 0.3, 6.8, Math.PI, Math.PI * 2);
  ctx.fill();

  // Etiqueta de nombre
  ctx.font = '600 10px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(15, 12, 9, 0.74)';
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
    drawGroundShadow(ctx, 10, 4, 54, 18, 0.32);
    ctx.fillStyle = '#aba08c';
    ctx.beginPath();
    ctx.roundRect(-48, -6, 96, 18, 3);
    ctx.fill();
    for (const cx of [-34, 0, 34]) {
      const h = cx === 34 ? 32 : 52;
      drawMarbleColumn(ctx, cx, 0, h);
    }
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
    ctx.fillStyle = '#d4cbb8';
    ctx.beginPath();
    ctx.roundRect(-8, -44, 16, 28, 5);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -51, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b6833c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(9, -16);
    ctx.lineTo(11, -64);
    ctx.stroke();
  } else {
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
  ctx.strokeStyle = 'rgba(120, 108, 90, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 2.5, baseY - height + 2);
  ctx.lineTo(x - 2.5, baseY - 5);
  ctx.moveTo(x + 2.5, baseY - height + 2);
  ctx.lineTo(x + 2.5, baseY - 5);
  ctx.stroke();
  ctx.fillStyle = '#cfc5b0';
  ctx.fillRect(x - 9.5, baseY - height - 4, 19, 5);
}

export function drawResourceNode(ctx, n, timeSec) {
  const shakeX = n.hitFlash > 0 ? Math.sin(timeSec * 65) * 4 : 0;
  const x = n.x + shakeX;
  const y = n.y;

  if (n.depleted) {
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
    return;
  }

  drawGroundShadow(ctx, x, y + 4, n.kind === 'tree' ? 30 : 28, n.kind === 'tree' ? 14 : 13, 0.36);

  if (n.kind === 'tree') {
    drawSculptedTree(ctx, x, y, n, timeSec);
  } else if (n.kind === 'rock') {
    drawSculptedMineralVein(ctx, x, y, n, timeSec);
  }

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

  const deepPuffs = [[-14, -33, 14], [14, -32, 13], [0, -27, 15], [-8, -42, 14], [10, -41, 13]];
  ctx.fillStyle = pal.deep;
  for (const [ox, oy, r] of deepPuffs) {
    ctx.beginPath();
    ctx.arc(x + ox + sway, y + oy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const midPuffs = [[-12, -39, 12], [11, -38, 11.5], [0, -35, 13], [-4, -47, 12], [7, -46, 10.5]];
  ctx.fillStyle = pal.mid;
  for (const [ox, oy, r] of midPuffs) {
    ctx.beginPath();
    ctx.arc(x + ox + sway, y + oy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const hiPuffs = [[-9, -44, 8.5], [3, -49, 9], [-2, -41, 7.5], [9, -43, 6.5]];
  ctx.fillStyle = pal.hi;
  for (const [ox, oy, r] of hiPuffs) {
    ctx.beginPath();
    ctx.arc(x + ox + sway, y + oy, r, 0, Math.PI * 2);
    ctx.fill();
  }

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

  ctx.fillStyle = rockPal.hi;
  ctx.beginPath();
  ctx.moveTo(-22, -13);
  ctx.lineTo(-10, -28);
  ctx.lineTo(5, -31);
  ctx.lineTo(3, -10);
  ctx.lineTo(-14, -4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = rockPal.mid;
  ctx.beginPath();
  ctx.moveTo(-14, -4);
  ctx.lineTo(3, -10);
  ctx.lineTo(14, 5);
  ctx.lineTo(-13, 8);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = rockPal.edge;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-21, -13);
  ctx.lineTo(-10, -27.5);
  ctx.lineTo(5, -30.5);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(12, 10, 8, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, -27);
  ctx.lineTo(-3, -12);
  ctx.lineTo(12, -18);
  ctx.moveTo(-3, -12);
  ctx.lineTo(-7, 6);
  ctx.stroke();

  if (n.item === 'oro_mineral') {
    // Veta dorada optimizada (sin createLinearGradient por frame)
    ctx.strokeStyle = '#f5c84c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-16, -10);
    ctx.lineTo(-6, -18);
    ctx.lineTo(4, -12);
    ctx.lineTo(15, -19);
    ctx.stroke();

    const nuggets = [
      [[-13, -15], [-7, -23], [-1, -18], [-5, -11]],
      [[3, -24], [12, -26], [15, -18], [7, -15]],
      [[-4, -7], [5, -9], [8, -1], [-1, 1]],
      [[-17, -4], [-11, -8], [-9, -1], [-15, 2]]
    ];
    for (const poly of nuggets) {
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      poly.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5c3808';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#fffce0';
      ctx.beginPath();
      ctx.arc(poly[1][0] - 1, poly[1][1] + 2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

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
    const chunks = [[-12, -16, 7, 5], [7, -19, 8, 5.5], [1, -6, 7, 4.5]];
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
