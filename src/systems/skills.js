// src/systems/skills.js
// Motor independiente de habilidades activas, enfriamientos, buffs temporales, FX 3D y barra HUD

import { state, getPlayerStats, getSkillRank } from '../core/state.js';
import { getSkillById } from '../data/masteries.js';
import { combat } from './combat.js';
import { audio } from '../core/audio.js';

const WORLD_UNITS_PER_METER = 55;

const cooldowns = Object.create(null);
const activeBuffs = Object.create(null);

function getPos(entity) {
  if (!entity) return { x: 0, y: 0 };
  return {
    x: typeof entity.x === 'number' ? entity.x : 0,
    y: typeof entity.y === 'number' ? entity.y : (typeof entity.z === 'number' ? entity.z : 0)
  };
}

function getDist(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function getAliveEnemies(world) {
  const list =
    (Array.isArray(combat?.enemies) && combat.enemies.length > 0 && combat.enemies) ||
    (Array.isArray(world?.enemies) && world.enemies) ||
    [];
  return list.filter((e) => e && !e.dead && (typeof e.hp !== 'number' || e.hp > 0));
}

function getActiveResources(world) {
  const list =
    (Array.isArray(world?.nodes) && world.nodes) ||
    (Array.isArray(world?.resources) && world.resources) ||
    (Array.isArray(world?.resourceNodes) && world.resourceNodes) ||
    [];
  return list.filter(
    (r) =>
      r &&
      !r.depleted &&
      (typeof r.charges !== 'number' || r.charges > 0) &&
      (typeof r.hp !== 'number' || r.hp > 0)
  );
}

function faceTarget(world, targetPos) {
  const p = world?.player;
  if (!p || !targetPos) return;
  const dx = targetPos.x - p.x;
  const dy = targetPos.y - p.y;
  if (Math.hypot(dx, dy) > 1) {
    p.angle = Math.atan2(dy, dx);
  }
}

function triggerSkillAnimation(world, animName, durationSec = 0.75) {
  const p = world?.player;
  if (!p) return;
  p.skillAnimName = animName;
  p.skillAnimTimer = Math.max(durationSec, 0.35);
  p.skillAnimSeq = (p.skillAnimSeq || 0) + 1;
}

function spawnSlash3D(world, { kind = 'shockwave', x, y, radius = 95, angle = 0, color = '#f5c85b', life = 0.48 }) {
  if (!world || !Array.isArray(world.slashEffects)) return;
  world.slashEffects.push({ kind, x, y, radius, angle, color, life });
}

function playSkillSfx(kind) {
  if (!audio) return;
  try {
    if (kind === 'error') {
      audio.playError?.();
    } else if (kind === 'buff') {
      (audio.playUpgrade || audio.levelUp)?.call(audio);
    } else if (kind === 'gather') {
      (audio.playMine || audio.mine || audio.playHit || audio.playUpgrade)?.call(audio);
    } else if (kind === 'shield') {
      (audio.playHit || audio.hit || audio.playUpgrade)?.call(audio);
    } else if (kind === 'gold') {
      (audio.playCoin || audio.coin)?.call(audio);
    } else if (kind === 'whirlwind') {
      (audio.playWhirlwind || audio.playSlash || audio.playUpgrade)?.call(audio);
    } else {
      (audio.playSlash || audio.playSwing || audio.swing || audio.attack || audio.playUpgrade)?.call(audio);
    }
  } catch {
    // Ignorar si el contexto de audio aún no fue activado
  }
}

function showToast(ui, msg, type = 'info') {
  if (!ui || !msg) return;
  if (typeof ui.toast === 'function') ui.toast(msg, type);
  else if (typeof ui.showToast === 'function') ui.showToast(msg, type);
  else if (typeof ui.notify === 'function') ui.notify(msg, type);
}

function spawnFloat(world, x, y, text, color = '#f5c85b') {
  if (!world || !text) return;
  if (typeof world.spawnFloatingText === 'function') {
    world.spawnFloatingText(x, y, text, color);
  } else if (typeof world.addFloatingText === 'function') {
    world.addFloatingText(x, y, text, color);
  } else if (Array.isArray(world.floatingTexts)) {
    world.floatingTexts.push({
      x,
      y: y - 24,
      text,
      color,
      life: 1.0,
      maxLife: 1.0,
      vy: -32
    });
  }
}

function spawnBurst(world, x, y, color = '#f5c85b', count = 12) {
  if (!world) return;
  if (typeof world.spawnParticles === 'function') {
    world.spawnParticles(x, y, color, count);
  } else if (typeof world.addParticles === 'function') {
    world.addParticles(x, y, color, count);
  } else if (Array.isArray(world.particles)) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.35;
      const spd = 45 + Math.random() * 85;
      world.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        size: 3 + Math.random() * 3,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7
      });
    }
  }
}

function applyDamageToEnemy(enemy, rawDamage, world, ui, { isCrit = false, labelPrefix = '' } = {}) {
  if (!enemy || enemy.dead) return 0;

  const now = Date.now();
  const vulnPct = enemy.markedUntil && enemy.markedUntil > now ? (enemy.vulnPct || 0) : 0;
  const enemyDef = Math.max(0, Number(enemy.def) || 0);
  // Misma fórmula ARPG que combat.js (escalable con DEF x5 en enemigos y x10 en jefes)
  const armorMitigation = 100 / (100 + enemyDef);
  const dmgAfterDef = Math.max(2, Math.round(rawDamage * armorMitigation * (1 + vulnPct / 100)));

  const ePos = getPos(enemy);

  if (combat && typeof combat.damageEnemy === 'function') {
    combat.damageEnemy(enemy, dmgAfterDef, world, ui, { isCrit, fromSkill: true });
  } else if (combat && typeof combat.hitEnemy === 'function') {
    combat.hitEnemy(enemy, dmgAfterDef, world, ui, { isCrit, fromSkill: true });
  } else {
    enemy.hp = Math.max(0, (enemy.hp || 0) - dmgAfterDef);
    enemy.hitFlash = 0.22;
    enemy.aggro = true;
    enemy.lastHitAt = now;
    if (enemy.hp <= 0) {
      enemy.dead = true;
      combat?.onEnemyDefeated?.(enemy, world);
    }
  }

  const dmgText = `${labelPrefix}${isCrit ? '¡' : ''}-${dmgAfterDef}${isCrit ? '!' : ''}`;
  const textYOffset = enemy.isBoss ? 56 : 16;
  spawnFloat(world, ePos.x, ePos.y - textYOffset, dmgText, isCrit ? '#ffe169' : '#ff8c69');
  spawnBurst(world, ePos.x, ePos.y, isCrit ? '#ffe169' : '#e05a47', isCrit ? 12 : 8);
  return dmgAfterDef;
}

function hitResourceNode(node, gatherMult, bonusDropPct, world, _ui) {
  if (!node || node.depleted) return false;
  const nPos = getPos(node);
  const strikes = Math.max(1, Math.round(gatherMult));

  if (world && typeof world.hitResource === 'function') {
    for (let i = 0; i < strikes; i++) {
      if (node.depleted) break;
      world.hitResource(node, { powerMult: gatherMult, bonusDropPct, fromSkill: true });
    }
  } else if (world && typeof world.gatherResource === 'function') {
    world.gatherResource(node, { powerMult: gatherMult, bonusDropPct, fromSkill: true });
  } else {
    if (typeof node.charges === 'number') {
      node.charges = Math.max(0, node.charges - strikes);
      if (node.charges <= 0) node.depleted = true;
    }
    node.hitFlash = 0.25;
  }

  spawnBurst(world, nPos.x, nPos.y, '#f5c85b', 10);
  spawnFloat(world, nPos.x, nPos.y - 16, `⚒ x${gatherMult.toFixed(1)}`, '#fcd36a');
  return true;
}

function scaleSkillDamage(baseDmgMult, rank, stats) {
  const mult = 1 + (baseDmgMult - 1) * rank;
  const isCrit = Math.random() < (stats.critChance || 0.08);
  const critBonus = 1.65 + ((stats.masteryBonuses?.critDmgPct || 0) / 100);
  const raw = Math.round((stats.atk || 8) * mult * (isCrit ? critBonus : 1));
  return { raw, isCrit, mult };
}

// ============================================================================
// API PÚBLICA: ENFRIAMIENTOS Y BUFFS TEMPORALES
// ============================================================================

export function getSkillCooldownRemaining(skillId) {
  const endAt = cooldowns[skillId] || 0;
  if (!endAt) return 0;
  const remainingMs = endAt - Date.now();
  if (remainingMs <= 0) {
    delete cooldowns[skillId];
    return 0;
  }
  return remainingMs / 1000;
}

export function getActiveSkillBuffs() {
  const now = Date.now();
  let dmgReducePct = 0;
  let moveSpeedPct = 0;
  let enemyVulnPct = 0;
  let bonusGoldPct = 0;
  const snapshot = {};

  for (const [id, buff] of Object.entries(activeBuffs)) {
    if (!buff || now >= buff.expiresAt) {
      delete activeBuffs[id];
      continue;
    }
    const remainingSec = (buff.expiresAt - now) / 1000;
    snapshot[id] = { ...buff, remainingSec };
    if (buff.dmgReducePct) dmgReducePct += buff.dmgReducePct;
    if (buff.moveSpeedPct) moveSpeedPct += buff.moveSpeedPct;
    if (buff.enemyVulnPct) enemyVulnPct += buff.enemyVulnPct;
    if (buff.bonusGoldPct) bonusGoldPct += buff.bonusGoldPct;
  }

  return {
    dmgReducePct: Math.min(80, dmgReducePct),
    moveSpeedPct,
    enemyVulnPct,
    bonusGoldPct,
    buffs: snapshot
  };
}

// ============================================================================
// EJECUCIÓN DE LAS 8 HABILIDADES ACTIVAS + ANIMACIONES 3D
// ============================================================================

function executeActiveSkillEffect(skill, rank, stats, world, ui) {
  const pPos = getPos(world?.player);
  const fx = skill.effects || {};
  const enemies = getAliveEnemies(world);
  const resources = getActiveResources(world);
  const now = Date.now();

  switch (skill.id) {
    case 'estocada_falange': {
      const rangeUnits = (2.4 + (fx.rangeBonus || 0.5) * rank) * WORLD_UNITS_PER_METER;
      const inRange = enemies
        .map((e) => ({ enemy: e, dist: getDist(pPos, getPos(e)) }))
        .filter((item) => item.dist <= rangeUnits)
        .sort((a, b) => a.dist - b.dist);

      if (inRange.length > 0) faceTarget(world, getPos(inRange[0].enemy));
      triggerSkillAnimation(world, rank >= 3 ? 'attack3' : 'attack1', 0.65);

      playSkillSfx('attack');
      spawnSlash3D(world, {
        kind: 'arc',
        x: pPos.x,
        y: pPos.y,
        radius: 68,
        angle: world?.player?.angle || 0,
        color: '#f97316',
        life: 0.4
      });
      spawnBurst(world, pPos.x, pPos.y, '#e86a4a', 10);

      if (inRange.length === 0) {
        spawnFloat(world, pPos.x, pPos.y - 22, 'Estocada 🗡️', '#f5c85b');
        return { hits: 0 };
      }

      const target = inRange[0].enemy;
      const { raw, isCrit } = scaleSkillDamage(fx.dmgMult || 1.45, rank, stats);
      const dealt = applyDamageToEnemy(target, raw, world, ui, { isCrit, labelPrefix: '🗡️ ' });
      world?.renderer?.triggerShake?.(isCrit ? 6 : 4.2);
      return { hits: 1, dealt };
    }

    case 'torbellino_bronce': {
      const radiusUnits = ((fx.radius || 3.2) + (rank - 1) * 0.5) * WORLD_UNITS_PER_METER;
      triggerSkillAnimation(world, 'cast', 1.15);

      playSkillSfx('whirlwind');
      world?.renderer?.triggerShake?.(6.5);
      spawnSlash3D(world, {
        kind: 'shockwave',
        x: pPos.x,
        y: pPos.y,
        radius: Math.min(185, radiusUnits * 0.8),
        color: '#f59e0b',
        life: 0.65
      });
      spawnBurst(world, pPos.x, pPos.y, '#f59e0b', 24);
      spawnFloat(world, pPos.x, pPos.y - 26, '🌪️ Torbellino', '#fcd36a');

      let hits = 0;
      let totalDealt = 0;
      for (const enemy of enemies) {
        if (getDist(pPos, getPos(enemy)) <= radiusUnits) {
          const { raw, isCrit } = scaleSkillDamage(fx.dmgMult || 1.75, rank, stats);
          totalDealt += applyDamageToEnemy(enemy, raw, world, ui, { isCrit });
          hits++;
        }
      }
      return { hits, totalDealt };
    }

    case 'golpe_escudo': {
      const rangeUnits = 2.6 * WORLD_UNITS_PER_METER;
      const stunSec = (fx.stunSec || 1.2) + (rank - 1) * 0.4;
      const inRange = enemies
        .map((e) => ({ enemy: e, dist: getDist(pPos, getPos(e)) }))
        .filter((item) => item.dist <= rangeUnits)
        .sort((a, b) => a.dist - b.dist);

      if (inRange.length > 0) faceTarget(world, getPos(inRange[0].enemy));
      triggerSkillAnimation(world, 'attackShield', 0.72);

      playSkillSfx('shield');
      spawnSlash3D(world, {
        kind: 'arc',
        x: pPos.x,
        y: pPos.y,
        radius: 62,
        angle: world?.player?.angle || 0,
        color: '#60a5fa',
        life: 0.4
      });
      spawnBurst(world, pPos.x, pPos.y, '#5ba4d6', 12);

      if (inRange.length === 0) {
        spawnFloat(world, pPos.x, pPos.y - 22, '🛡️ Golpe de Escudo', '#9dd4f7');
        return { hits: 0 };
      }

      const target = inRange[0].enemy;
      const { raw, isCrit } = scaleSkillDamage(fx.dmgMult || 1.15, rank, stats);
      const dealt = applyDamageToEnemy(target, raw, world, ui, { isCrit, labelPrefix: '🛡️ ' });
      target.stunTimer = Math.max(target.stunTimer || 0, stunSec);
      target.stunnedUntil = now + stunSec * 1000;
      world?.renderer?.triggerShake?.(5.2);

      const tPos = getPos(target);
      spawnFloat(world, tPos.x, tPos.y - (target.isBoss ? 72 : 34), `Aturdido ${stunSec.toFixed(1)}s`, '#9dd4f7');
      return { hits: 1, dealt, stunSec };
    }

    case 'muro_hoplita': {
      const dmgReducePct = Math.min(75, (fx.dmgReducePct || 22) * rank);
      const durationSec = (fx.durationSec || 5) + (rank - 1) * 1;
      activeBuffs[skill.id] = {
        skillId: skill.id,
        name: skill.name,
        icon: skill.icon,
        rank,
        dmgReducePct,
        startedAt: now,
        expiresAt: now + durationSec * 1000
      };

      triggerSkillAnimation(world, 'block', 0.85);
      playSkillSfx('buff');
      spawnSlash3D(world, {
        kind: 'shockwave',
        x: pPos.x,
        y: pPos.y,
        radius: 82,
        color: '#60a5fa',
        life: 0.55
      });
      spawnBurst(world, pPos.x, pPos.y, '#60a5fa', 18);
      spawnFloat(world, pPos.x, pPos.y - 26, `🏛️ -${dmgReducePct}% Daño (${durationSec}s)`, '#9dd4f7');
      showToast(ui, `Muro Hoplita activo: -${dmgReducePct}% daño por ${durationSec}s`, 'success');
      return { dmgReducePct, durationSec };
    }

    case 'golpe_veta': {
      const gatherMult = 1 + ((fx.gatherDmgMult || 1.6) - 1) * rank;
      const bonusDropPct = (fx.bonusDropPct || 15) * rank;
      const rangeUnits = 3.0 * WORLD_UNITS_PER_METER;
      const nearNodes = resources
        .map((r) => ({ node: r, dist: getDist(pPos, getPos(r)) }))
        .filter((item) => item.dist <= rangeUnits)
        .sort((a, b) => a.dist - b.dist);

      const targetNode = nearNodes[0]?.node || null;
      if (targetNode) faceTarget(world, getPos(targetNode));
      triggerSkillAnimation(world, targetNode?.kind === 'tree' ? 'chop' : 'mine', 0.78);

      playSkillSfx('gather');
      if (!targetNode) {
        spawnBurst(world, pPos.x, pPos.y, '#d98a2b', 8);
        spawnFloat(world, pPos.x, pPos.y - 22, 'Sin vetas cerca', '#d7a85c');
        return { nodesHit: 0 };
      }

      hitResourceNode(targetNode, gatherMult, bonusDropPct, world, ui);
      return { nodesHit: 1, gatherMult, bonusDropPct };
    }

    case 'pulso_fragua': {
      const gatherMult = 1 + ((fx.gatherDmgMult || 2.0) - 1) * rank;
      const radiusUnits = ((fx.radius || 4.0) + (rank - 1) * 0.5) * WORLD_UNITS_PER_METER;
      triggerSkillAnimation(world, 'aura', 1.15);

      playSkillSfx('gather');
      world?.renderer?.triggerShake?.(5.8);
      spawnSlash3D(world, {
        kind: 'shockwave',
        x: pPos.x,
        y: pPos.y,
        radius: Math.min(200, radiusUnits * 0.78),
        color: '#f59e0b',
        life: 0.65
      });
      spawnBurst(world, pPos.x, pPos.y, '#f59e0b', 24);
      spawnFloat(world, pPos.x, pPos.y - 26, '⚒️ Pulso de Fragua', '#fcd36a');

      let nodesHit = 0;
      for (const node of resources) {
        if (getDist(pPos, getPos(node)) <= radiusUnits) {
          if (hitResourceNode(node, gatherMult, 20 * rank, world, ui)) {
            nodesHit++;
          }
        }
      }
      if (nodesHit === 0) {
        showToast(ui, 'Pulso de Fragua: no había recursos en el área.', 'info');
      }
      return { nodesHit, gatherMult };
    }

    case 'paso_hermes': {
      const moveSpeedPct = (fx.moveSpeedPct || 18) * rank;
      const durationSec = (fx.durationSec || 4) + (rank - 1) * 1;
      activeBuffs[skill.id] = {
        skillId: skill.id,
        name: skill.name,
        icon: skill.icon,
        rank,
        moveSpeedPct,
        startedAt: now,
        expiresAt: now + durationSec * 1000
      };

      triggerSkillAnimation(world, 'aura', 1.15);
      playSkillSfx('buff');
      spawnSlash3D(world, {
        kind: 'shockwave',
        x: pPos.x,
        y: pPos.y,
        radius: 85,
        color: '#34d399',
        life: 0.55
      });
      spawnBurst(world, pPos.x, pPos.y, '#34d399', 18);
      spawnFloat(world, pPos.x, pPos.y - 26, `🪽 +${moveSpeedPct}% Vel. (${durationSec}s)`, '#8bf0bf');
      showToast(ui, `Paso de Hermes: +${moveSpeedPct}% velocidad por ${durationSec}s`, 'success');
      return { moveSpeedPct, durationSec };
    }

    case 'marca_botin': {
      const enemyVulnPct = (fx.enemyVulnPct || 15) * rank;
      const bonusGoldPct = (fx.bonusGoldPct || 25) * rank;
      const durationSec = (fx.durationSec || 8) + (rank - 1) * 1;
      const expiresAt = now + durationSec * 1000;
      const radiusUnits = 5.0 * WORLD_UNITS_PER_METER;

      activeBuffs[skill.id] = {
        skillId: skill.id,
        name: skill.name,
        icon: skill.icon,
        rank,
        enemyVulnPct,
        bonusGoldPct,
        startedAt: now,
        expiresAt
      };

      triggerSkillAnimation(world, 'cast', 1.05);
      spawnSlash3D(world, {
        kind: 'shockwave',
        x: pPos.x,
        y: pPos.y,
        radius: 145,
        color: '#facc15',
        life: 0.6
      });

      let marked = 0;
      for (const enemy of enemies) {
        if (getDist(pPos, getPos(enemy)) <= radiusUnits) {
          enemy.markedUntil = expiresAt;
          enemy.vulnPct = enemyVulnPct;
          enemy.bonusGoldPct = bonusGoldPct;
          const ePos = getPos(enemy);
          spawnFloat(world, ePos.x, ePos.y - (enemy.isBoss ? 68 : 26), `⚖️ +${bonusGoldPct}% Oro`, '#facc15');
          spawnBurst(world, ePos.x, ePos.y, '#facc15', 8);
          marked++;
        }
      }

      playSkillSfx('gold');
      spawnBurst(world, pPos.x, pPos.y, '#facc15', 14);
      spawnFloat(world, pPos.x, pPos.y - 26, '⚖️ Marca de Botín', '#facc15');
      showToast(
        ui,
        marked > 0
          ? `Marca de Botín sobre ${marked} enemigo(s): +${enemyVulnPct}% daño y +${bonusGoldPct}% oro.`
          : `Marca de Botín activa por ${durationSec}s (+${bonusGoldPct}% oro).`,
        'success'
      );
      return { marked, enemyVulnPct, bonusGoldPct, durationSec };
    }

    default:
      triggerSkillAnimation(world, 'cast', 0.9);
      playSkillSfx('attack');
      spawnFloat(world, pPos.x, pPos.y - 22, `${skill.icon} ${skill.name}`, '#f5c85b');
      return { ok: true };
  }
}

// ============================================================================
// LANZAMIENTO DESDE RANURA DEL HUD (0..3)
// ============================================================================

export function castSkillSlot(slotIndex, world, ui) {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex > 3) {
    return { ok: false, reason: 'invalid_slot' };
  }

  const skillId = Array.isArray(state.equippedSkills) ? state.equippedSkills[slotIndex] : null;
  if (!skillId) {
    return { ok: false, reason: 'empty_slot' };
  }

  const skill = getSkillById(skillId);
  if (!skill || skill.type !== 'active') {
    return { ok: false, reason: 'invalid_skill' };
  }

  const rank = getSkillRank(skillId);
  if (rank < 1) {
    return { ok: false, reason: 'not_learned' };
  }

  const cdRem = getSkillCooldownRemaining(skillId);
  if (cdRem > 0) {
    playSkillSfx('error');
    showToast(ui, `${skill.name} en enfriamiento (${Math.ceil(cdRem)}s)`, 'info');
    return { ok: false, reason: 'cooldown', remainingSec: cdRem };
  }

  const cost = Math.max(0, Number(skill.energyCost) || 0);
  if ((state.energy || 0) < cost) {
    playSkillSfx('error');
    showToast(ui, `Energía insuficiente (${cost} requerida)`, 'warning');
    return { ok: false, reason: 'no_energy' };
  }

  state.energy = Math.max(0, (state.energy || 0) - cost);
  const cdSec = Math.max(0, Number(skill.cooldownSec) || 0);
  if (cdSec > 0) {
    cooldowns[skillId] = Date.now() + cdSec * 1000;
  }

  const stats = getPlayerStats();
  const result = executeActiveSkillEffect(skill, rank, stats, world, ui);

  renderHudSkillsBar();
  if (ui) {
    if (typeof ui.refreshHUD === 'function') ui.refreshHUD();
    else if (typeof ui.updateHUD === 'function') ui.updateHUD();
    else if (typeof ui.renderHUD === 'function') ui.renderHUD();
  }

  return { ok: true, skill, rank, result };
}

// ============================================================================
// RENDERIZADO DE LA BARRA DE HABILIDADES EN EL HUD (#btn-skill-0..3)
// ============================================================================

export function renderHudSkillsBar() {
  const slots = Array.isArray(state.equippedSkills) ? state.equippedSkills : [null, null, null, null];
  const currentEnergy = Number(state.energy) || 0;

  for (let i = 0; i < 4; i++) {
    const btn = document.getElementById(`btn-skill-${i}`);
    if (!btn) continue;

    const skillId = slots[i];
    const skill = skillId ? getSkillById(skillId) : null;
    const rank = skill ? getSkillRank(skill.id) : 0;

    if (!skill || skill.type !== 'active' || rank < 1) {
      btn.classList.add('hidden');
      btn.classList.remove('on-cooldown', 'no-energy');
      btn.removeAttribute('data-skill-id');
      continue;
    }

    btn.classList.remove('hidden');
    btn.setAttribute('data-skill-id', skill.id);
    btn.setAttribute('title', `${skill.name} (Nv.${rank}) · ${skill.energyCost} EN`);
    btn.setAttribute('aria-label', skill.name);

    const icoEl = btn.querySelector('.hud-skill-ico');
    const costEl = btn.querySelector('.hud-skill-cost');
    const maskEl = btn.querySelector('.hud-skill-cd-mask');
    const cdTextEl = btn.querySelector('.hud-skill-cd-text');

    if (icoEl && icoEl.textContent !== skill.icon) {
      icoEl.textContent = skill.icon;
    }

    const costText = skill.energyCost > 0 ? String(skill.energyCost) : '';
    if (costEl && costEl.textContent !== costText) {
      costEl.textContent = costText;
    }

    const cdRem = getSkillCooldownRemaining(skill.id);
    const onCooldown = cdRem > 0;
    const noEnergy = !onCooldown && currentEnergy < (skill.energyCost || 0);

    btn.classList.toggle('on-cooldown', onCooldown);
    btn.classList.toggle('no-energy', noEnergy);

    if (onCooldown) {
      const totalCd = Math.max(0.1, Number(skill.cooldownSec) || 1);
      const pct = Math.min(100, Math.max(0, (cdRem / totalCd) * 100));
      if (maskEl) maskEl.style.setProperty('--cd-pct', `${pct.toFixed(1)}%`);
      if (cdTextEl) {
        cdTextEl.textContent = cdRem >= 1 ? String(Math.ceil(cdRem)) : cdRem.toFixed(1);
      }
    } else {
      if (maskEl) maskEl.style.setProperty('--cd-pct', '0%');
      if (cdTextEl && cdTextEl.textContent !== '') cdTextEl.textContent = '';
    }
  }
}
