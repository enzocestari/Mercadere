import { CONFIG } from '../config/constants.js';
import {
  GameData,
  state,
  getPlayerStats,
  getIslandConstructions,
  addXP,
  saveGame
} from '../core/state.js';
import { createScaledEnemyStats } from '../data/enemies.js';
import { worldLoot } from './loot.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { clampPointToIsland } from '../render/textures.js';
import { getActiveSkillBuffs } from './skills.js';

// Multiplicadores globales de balance de combate
const ENEMY_HP_MULT = 10;
const ENEMY_DEF_MULT = 5;
const BOSS_HP_MULT = 30;
const BOSS_DEF_MULT = 10;

function rollLoadout(def, isHeroElite = false) {
  if (!def?.humanoid || !def.loadoutPool) return null;
  const pick = (arr) =>
    arr && arr.length > 0 ? arr[Math.floor(Math.random() * arr.length)] : null;
  const weapon = pick(def.loadoutPool.weapons);
  const shield =
    def.loadoutPool.shields?.length > 0
      ? isHeroElite || Math.random() < 0.72
        ? pick(def.loadoutPool.shields)
        : null
      : null;
  const armor = pick(def.loadoutPool.armors);
  return {
    weapon,
    shield,
    armor,
    atkBonus: (weapon?.atkBonus || 0) + (isHeroElite ? 3 : 0),
    defBonus: (shield?.defBonus || 0) + (armor?.defBonus || 0) + (isHeroElite ? 3 : 0)
  };
}

function clampSpawnPosition(x, y, island) {
  if (island?.isCave) {
    const padX = 148;
    const padY = 148;
    return {
      x: Math.max(padX, Math.min(island.size.w - padX, x)),
      y: Math.max(padY, Math.min(island.size.h - 190, y))
    };
  }
  return clampPointToIsland(x, y, island, 195);
}

function getSafeZoneInfo(island) {
  if (!island) return { x: 0, y: 0, radius: 0 };
  if (island.isSafeZone) {
    const tc = island.townCenter || island.spawn || { x: 800, y: 520 };
    return { x: tc.x, y: tc.y, radius: CONFIG.WORLD.TOWN_SAFE_RADIUS };
  }
  if (island.isCave) {
    const ex = island.exit || island.spawn || { x: 800, y: 960 };
    return { x: ex.x, y: ex.y, radius: 150 };
  }
  const shore = island.spawn || { x: island.size.w / 2, y: island.size.h - 320 };
  return { x: shore.x, y: shore.y, radius: 225 };
}

export class CombatSystem {
  constructor() {
    this.enemies = [];
    this.projectiles = [];
    this.meleeCd = 0;
    this.whirlwindCd = 0;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.pendingAttack = null;
    this.activeTarget = null;
    this.targetTimeout = 0;
  }

  setActiveTarget(en) {
    if (!en) return;
    this.activeTarget = en;
    this.targetTimeout = en.isBoss ? 8.0 : 5.5;
  }

  getActiveTarget() {
    if (!this.activeTarget) return null;
    if (this.activeTarget.dead && this.activeTarget.deathAnim <= 0) return null;
    if (this.targetTimeout <= 0) return null;
    return this.activeTarget;
  }

  spawnIslandEnemies(island) {
    this.enemies = [];
    this.projectiles = [];
    this.pendingAttack = null;
    this.activeTarget = null;
    this.targetTimeout = 0;
    this.comboStep = 0;
    this.comboResetTimer = 0;

    if (!island || island.isSafeZone) return;

    const spawns = island.enemySpawns || [];
    spawns.forEach((sp, i) => {
      const scaled = createScaledEnemyStats(sp.type, {
        promoteToElite: Boolean(sp.isHeroElite)
      });
      if (!scaled || !scaled.def) return;

      const { def } = scaled;
      const safe = clampSpawnPosition(sp.x, sp.y, island);
      const isHeroElite = Boolean(scaled.isHeroElite);
      const isBoss = Boolean(scaled.isBoss);
      const loadout = rollLoadout(def, isHeroElite);

      const hpMult = isBoss ? BOSS_HP_MULT : ENEMY_HP_MULT;
      const defMult = isBoss ? BOSS_DEF_MULT : ENEMY_DEF_MULT;

      const maxHp = Math.round(scaled.maxHp * hpMult);
      const atk = Math.round(scaled.atk + (loadout?.atkBonus || 0));
      const armorDef = Math.round((scaled.defStat + (loadout?.defBonus || 0)) * defMult);
      const scale = scaled.scale;

      this.enemies.push({
        uid: `en_${island.id}_${i}`,
        type: sp.type,
        modelKey: def.modelKey || null,
        fallbackRigType: def.fallbackRigType || sp.type,
        name: sp.eliteName ? sp.eliteName : def.name,
        title: def.title || (isBoss ? 'Monstruo Final' : isHeroElite ? 'Élite' : ''),
        category: def.category || 'Bestia',
        level: (def.level || 1) + (sp.isHeroElite && !isBoss ? 1 : 0),
        role: def.role || 'melee',
        tier: def.tier || 1,
        isHeroElite,
        isBoss,
        scale,
        dropChanceBoost: scaled.dropChanceBoost || 0,
        xpReward: scaled.xpReward,
        goldMin: scaled.goldMin,
        goldMax: scaled.goldMax,
        respawnSeconds: def.respawnSeconds || CONFIG.COMBAT.ENEMY_RESPAWN_SEC,
        loadout,
        homeX: safe.x,
        homeY: safe.y,
        x: safe.x,
        y: safe.y,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        facing: 1,
        angle: 0,
        hp: maxHp,
        maxHp,
        atk,
        def: armorDef,
        speed: def.speed,
        radius: Math.round(def.radius * (sp.isHeroElite && !isBoss ? 1.16 : 1.0)),
        attackRange: def.attackRange,
        preferredDist: def.preferredDist || def.attackRange,
        attackCooldown: def.attackCooldown,
        attackTimer: 0.4 + Math.random() * 0.45,
        attackCounter: 0,
        healTimer: 1.5 + Math.random() * 1.5,
        stunTimer: 0,
        windupTimer: 0,
        windupDuration: 0,
        attackAnimTimer: 0,
        telegraphX: safe.x,
        telegraphY: safe.y,
        telegraphRadius: 32,
        telegraphKind: 'melee',
        hitFlash: 0,
        walkCycle: Math.random() * 6,
        patrolAngle: Math.random() * Math.PI * 2,
        patrolTimer: 1.5 + Math.random() * 2,
        dead: false,
        deathAnim: 0,
        deathMaxAnim: isBoss ? 1.15 : 0.95,
        deathVx: 0,
        deathVy: 0,
        deathVz: 0,
        deathZ: 0,
        deathBounced: false,
        deathPitch: 0,
        deathWasCrit: false,
        respawnTimer: 0
      });
    });
  }

  update(dt, world, paused) {
    if (this.meleeCd > 0) this.meleeCd = Math.max(0, this.meleeCd - dt);
    if (this.whirlwindCd > 0) this.whirlwindCd = Math.max(0, this.whirlwindCd - dt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
      if (this.comboResetTimer <= 0) {
        this.comboStep = 0;
      }
    }
    if (this.targetTimeout > 0) {
      this.targetTimeout = Math.max(0, this.targetTimeout - dt);
      if (this.targetTimeout <= 0) this.activeTarget = null;
    }

    if (paused || !world.island) return;

    if (this.pendingAttack) {
      this.pendingAttack.timer -= dt;
      if (this.pendingAttack.timer <= 0) {
        const atk = this.pendingAttack;
        this.pendingAttack = null;
        this.resolvePendingMeleeAttack(world, atk);
      }
    }

    const p = world.player;
    const safeZone = getSafeZoneInfo(world.island);
    const playerInSafeZone =
      safeZone.radius > 0 && Math.hypot(p.x - safeZone.x, p.y - safeZone.y) < safeZone.radius;
    const kbFriction = Math.exp(-11 * dt);

    for (let i = 0; i < this.enemies.length; i++) {
      const en = this.enemies[i];
      if (en.hitFlash > 0) en.hitFlash = Math.max(0, en.hitFlash - dt);
      if (en.attackTimer > 0) en.attackTimer = Math.max(0, en.attackTimer - dt);
      if (en.healTimer > 0) en.healTimer = Math.max(0, en.healTimer - dt);
      if (en.attackAnimTimer > 0) en.attackAnimTimer = Math.max(0, en.attackAnimTimer - dt);

      if (en.dead) {
        if (en.deathAnim > 0) {
          en.deathAnim = Math.max(0, en.deathAnim - dt);
          const nx = en.x + en.deathVx * dt;
          const ny = en.y + en.deathVy * dt;
          if (!world.collidesPoint(nx, ny, true)) {
            en.x = nx;
            en.y = ny;
          } else {
            en.deathVx *= -0.35;
            en.deathVy *= -0.35;
          }
          en.deathVz -= 620 * dt;
          en.deathZ += en.deathVz * dt;
          if (en.deathZ <= 0) {
            en.deathZ = 0;
            if (!en.deathBounced && Math.abs(en.deathVz) > 65) {
              en.deathBounced = true;
              en.deathVz = Math.abs(en.deathVz) * 0.28;
              en.deathVx *= 0.45;
              en.deathVy *= 0.45;
            } else {
              en.deathVz = 0;
              en.deathVx *= Math.exp(-9 * dt);
              en.deathVy *= Math.exp(-9 * dt);
            }
          }
          en.deathPitch = Math.min(
            Math.PI * 0.48,
            en.deathPitch + dt * (en.deathWasCrit ? 6.2 : 4.4)
          );
        }

        en.respawnTimer -= dt;
        if (en.respawnTimer <= 0) {
          if (en.isAmbush) {
            this.enemies.splice(i, 1);
            i--;
            continue;
          }
          en.dead = false;
          en.deathAnim = 0;
          en.deathZ = 0;
          en.deathPitch = 0;
          en.deathBounced = false;
          en.hp = en.maxHp;
          en.x = en.homeX;
          en.y = en.homeY;
          en.vx = 0;
          en.vy = 0;
          en.stunTimer = 0;
          en.windupTimer = 0;
          en.attackAnimTimer = 0;
          en.attackCounter = 0;
          en.attackTimer = 0.6;
        }
        continue;
      }

      if (Math.abs(en.vx) > 4 || Math.abs(en.vy) > 4) {
        const kx = en.x + en.vx * dt;
        const ky = en.y + en.vy * dt;
        if (!world.collidesPoint(kx, ky, true)) {
          en.x = kx;
          en.y = ky;
        }
        en.vx *= kbFriction;
        en.vy *= kbFriction;
      } else {
        en.vx = 0;
        en.vy = 0;
      }

      if (en.stunTimer > 0) {
        en.stunTimer = Math.max(0, en.stunTimer - dt);
        en.windupTimer = 0;
        continue;
      }

      if (en.windupTimer > 0) {
        en.windupTimer -= dt;
        if (en.windupTimer <= 0) {
          en.windupTimer = 0;
          this.resolveEnemyAttack(en, world);
        }
        continue;
      }

      const distToPlayer = Math.hypot(p.x - en.x, p.y - en.y);
      const distFromHome = Math.hypot(en.x - en.homeX, en.y - en.homeY);

      const baseAggro = CONFIG.COMBAT.AGGRO_RANGE;
      const noiseMult = world.isAutoGathering?.() ? 1.55 : 1.0;
      const aggroR =
        (en.isBoss
          ? baseAggro + 75
          : en.role === 'ranged' || en.role === 'support'
            ? baseAggro + 55
            : baseAggro) * noiseMult;
      const leashR =
        (en.isBoss ? CONFIG.COMBAT.LEASH_RANGE * 1.18 : CONFIG.COMBAT.LEASH_RANGE) *
        (en.isAmbush ? 1.5 : 1.0);
      const shouldAggro =
        !playerInSafeZone && (en.isAmbush || (distToPlayer < aggroR && distFromHome < leashR));

      if (shouldAggro) {
        en.angle = Math.atan2(p.y - en.y, p.x - en.x);
        if (Math.cos(en.angle) !== 0) en.facing = Math.cos(en.angle) >= 0 ? 1 : -1;

        if (en.role === 'support' && en.healTimer <= 0) {
          const def = GameData.enemies[en.type];
          const injuredAlly = this.findWoundedAlly(en, def?.healRange || 195);
          if (injuredAlly) {
            this.castSupportHeal(en, injuredAlly, def, world);
            continue;
          }
        }

        if (en.role === 'ranged' || en.role === 'support') {
          if (distToPlayer < en.preferredDist * 0.56) {
            const awayAng = en.angle + Math.PI;
            const nx = en.x + Math.cos(awayAng) * en.speed * 0.85 * dt;
            const ny = en.y + Math.sin(awayAng) * en.speed * 0.85 * dt;
            const nextInSafe =
              safeZone.radius > 0 &&
              Math.hypot(nx - safeZone.x, ny - safeZone.y) < Math.max(0, safeZone.radius - 20);
            if (!nextInSafe && !world.collidesPoint(nx, ny, true)) {
              en.x = nx;
              en.y = ny;
              en.walkCycle += dt * 1.2;
            }
            if (en.attackTimer <= 0) {
              this.startEnemyWindup(en, p);
            }
          } else if (distToPlayer > en.attackRange) {
            this.moveEnemyToward(en, i, en.angle, dt, safeZone, world);
          } else if (en.attackTimer <= 0) {
            this.startEnemyWindup(en, p);
          }
          continue;
        }

        if (distToPlayer > en.attackRange) {
          this.moveEnemyToward(en, i, en.angle, dt, safeZone, world);
        } else if (en.attackTimer <= 0) {
          this.startEnemyWindup(en, p);
        }
      } else {
        // Regresar a su zona y regenerar proporcionalmente al HP máximo
        if (distFromHome > 55) {
          const backAng = Math.atan2(en.homeY - en.y, en.homeX - en.x);
          en.angle = backAng;
          en.facing = Math.cos(backAng) >= 0 ? 1 : -1;
          en.x += Math.cos(backAng) * en.speed * 0.65 * dt;
          en.y += Math.sin(backAng) * en.speed * 0.65 * dt;
          en.walkCycle += dt;
          const regenRate = Math.max(en.isBoss ? 35 : 14, en.maxHp * 0.035);
          en.hp = Math.min(en.maxHp, en.hp + dt * regenRate);
        } else {
          en.patrolTimer -= dt;
          if (en.patrolTimer <= 0) {
            en.patrolTimer = 1.8 + Math.random() * 2.4;
            en.patrolAngle = Math.random() * Math.PI * 2;
          }
          const px = en.x + Math.cos(en.patrolAngle) * en.speed * 0.25 * dt;
          const py = en.y + Math.sin(en.patrolAngle) * en.speed * 0.25 * dt;
          const patrolR = en.isBoss ? 68 : 52;
          if (Math.hypot(px - en.homeX, py - en.homeY) < patrolR && !world.collidesPoint(px, py, true)) {
            en.x = px;
            en.y = py;
            en.facing = Math.cos(en.patrolAngle) >= 0 ? 1 : -1;
            en.walkCycle += dt * 0.6;
          }
        }
      }
    }

    if (!world.island.isCave) {
      const constructions = getIslandConstructions(world.island.id);
      for (const c of constructions) {
        if (c.type !== 'watchtower') continue;
        c.attackTimer = Math.max(0, (c.attackTimer || 0) - dt);
        if (c.attackTimer > 0) continue;

        const target = this.findNearestEnemy(c.x, c.y, CONFIG.COMBAT.TOWER_RANGE);
        if (target) {
          const def = GameData.buildingMap.watchtower;
          c.attackTimer = Math.max(0.6, CONFIG.COMBAT.TOWER_COOLDOWN - (c.level - 1) * 0.18);
          const ang = Math.atan2(target.y - (c.y - 36), target.x - c.x);
          this.projectiles.push({
            owner: 'player',
            kind: 'arrow',
            color: '#fef08a',
            x: c.x,
            y: c.y - 36,
            vx: Math.cos(ang) * 430,
            vy: Math.sin(ang) * 430,
            angle: ang,
            damage: (def.towerDamage || 16) * (c.level || 1),
            life: 1.1
          });
          audio.playArrow();
        }
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      let hit = false;
      if (pr.owner === 'enemy') {
        if (Math.hypot(p.x - pr.x, p.y - pr.y) < 22) {
          this.damagePlayer(
            pr.sourceEnemy || { x: pr.x, y: pr.y, atk: pr.damage },
            world,
            1.0,
            90,
            pr.damageType || 'pierce',
            pr.damage
          );
          hit = true;
        }
      } else {
        for (const en of this.enemies) {
          if (en.dead) continue;
          if (Math.hypot(en.x - pr.x, en.y - 12 - pr.y) < en.radius + 10) {
            this.damageEnemy(en, pr.damage, false, pr.angle, world, false);
            hit = true;
            break;
          }
        }
      }
      if (hit || pr.life <= 0) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  moveEnemyToward(en, selfIdx, angle, dt, safeZone, world) {
    let mx = Math.cos(angle);
    let my = Math.sin(angle);
    for (let j = 0; j < this.enemies.length; j++) {
      if (selfIdx === j) continue;
      const other = this.enemies[j];
      if (other.dead) continue;
      const dx = en.x - other.x;
      const dy = en.y - other.y;
      const minDist = en.radius + other.radius + 8;
      const d = Math.hypot(dx, dy);
      if (d > 0.1 && d < minDist) {
        const push = ((minDist - d) / minDist) * 1.15;
        mx += (dx / d) * push;
        my += (dy / d) * push;
      }
    }
    const mag = Math.hypot(mx, my) || 1;
    const nx = en.x + (mx / mag) * en.speed * dt;
    const ny = en.y + (my / mag) * en.speed * dt;
    const nextInSafe =
      safeZone.radius > 0 &&
      Math.hypot(nx - safeZone.x, ny - safeZone.y) < Math.max(0, safeZone.radius - 20);
    if (!nextInSafe && !world.collidesPoint(nx, ny, true)) {
      en.x = nx;
      en.y = ny;
      en.walkCycle += dt * 1.4;
    }
  }

  findWoundedAlly(caster, maxDist) {
    let best = null;
    let lowestRatio = 0.84;
    for (const ally of this.enemies) {
      if (ally.dead) continue;
      const d = Math.hypot(ally.x - caster.x, ally.y - caster.y);
      if (d > maxDist) continue;
      const ratio = ally.hp / Math.max(1, ally.maxHp);
      if (ratio < lowestRatio) {
        lowestRatio = ratio;
        best = ally;
      }
    }
    return best;
  }

  castSupportHeal(caster, ally, def, world) {
    const baseHeal = def?.healAmount || 24;
    const healAmt = Math.max(baseHeal, Math.round(ally.maxHp * 0.12));
    caster.healTimer = def?.healCooldown || 4.5;
    caster.attackAnimTimer = 0.3;
    const actual = Math.min(ally.maxHp - ally.hp, healAmt);
    ally.hp += actual;
    audio.playHealWave();
    world.addSlashEffect(ally.x, ally.y, 0, 34, '#4ade80', 'shockwave');
    world.spawnParticles(ally.x, ally.y - 16, '#4ade80', 10, 'circle');
    world.addFloatingText(ally.x, ally.y - 44, `+${Math.round(actual)} HP`, '#59d46a');
  }

  startEnemyWindup(en, player) {
    en.angle = Math.atan2(player.y - en.y, player.x - en.x);
    if (Math.cos(en.angle) !== 0) en.facing = Math.cos(en.angle) >= 0 ? 1 : -1;
    en.attackCounter = (en.attackCounter || 0) + 1;

    if (en.type === 'boss_obsidian_titan' || en.type === 'boss_cyclops' || en.type === 'obsidian_golem') {
      en.telegraphKind = 'slam';
      en.windupDuration = en.type === 'boss_obsidian_titan' ? 0.82 : 0.72;
      en.telegraphX = player.x;
      en.telegraphY = player.y;
      en.telegraphRadius = en.type === 'boss_obsidian_titan' ? 84 : en.type === 'boss_cyclops' ? 76 : 64;
    } else if (en.type === 'boss_minotaur') {
      const doCharge = en.attackCounter % 2 === 0;
      en.telegraphKind = doCharge ? 'boss_charge' : 'melee';
      en.windupDuration = doCharge ? 0.62 : 0.48;
      en.telegraphX = en.x + Math.cos(en.angle) * (doCharge ? 54 : 34);
      en.telegraphY = en.y + Math.sin(en.angle) * (doCharge ? 54 : 34);
      en.telegraphRadius = doCharge ? 54 : 42;
    } else if (en.role === 'ranged' || en.role === 'support') {
      en.telegraphKind = en.role === 'support' ? 'bolt' : 'ranged';
      en.windupDuration = 0.42;
      en.telegraphX = en.x + Math.cos(en.angle) * 28;
      en.telegraphY = en.y + Math.sin(en.angle) * 28;
      en.telegraphRadius = 20;
    } else if (en.type === 'wild_boar') {
      en.telegraphKind = 'charge';
      en.windupDuration = 0.42;
      en.telegraphX = en.x + Math.cos(en.angle) * 34;
      en.telegraphY = en.y + Math.sin(en.angle) * 34;
      en.telegraphRadius = 32;
    } else {
      en.telegraphKind = 'melee';
      en.windupDuration = 0.44;
      en.telegraphX = en.x + Math.cos(en.angle) * 26;
      en.telegraphY = en.y + Math.sin(en.angle) * 26;
      en.telegraphRadius = 32;
    }
    en.windupTimer = en.windupDuration;
  }

  resolveEnemyAttack(en, world) {
    const p = world.player;
    const def = GameData.enemies[en.type];
    en.attackTimer = en.attackCooldown;
    en.attackAnimTimer = en.isBoss ? 0.3 : 0.24;

    if (en.telegraphKind === 'ranged' || en.telegraphKind === 'bolt') {
      const ang = Math.atan2(p.y - en.y, p.x - en.x);
      const speed = def?.projectileSpeed || 300;
      const isBolt = en.telegraphKind === 'bolt';
      const dmgType = isBolt ? (en.type === 'skeleton_necromancer' ? 'cold' : 'fire') : 'pierce';
      this.projectiles.push({
        owner: 'enemy',
        kind: isBolt ? 'bolt' : 'arrow',
        color: def?.projectileColor || '#f5c85b',
        damageType: dmgType,
        sourceEnemy: en,
        x: en.x + Math.cos(ang) * 18,
        y: en.y + Math.sin(ang) * 18,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        angle: ang,
        damage: en.atk,
        life: 1.35
      });
      audio.playArrow();
      return;
    }

    if (en.telegraphKind === 'slam') {
      const fxColor = en.type === 'boss_cyclops' ? '#facc15' : '#f97316';
      world.addSlashEffect(en.telegraphX, en.telegraphY, 0, en.telegraphRadius, fxColor, 'shockwave');
      world.spawnParticles(en.telegraphX, en.telegraphY - 4, fxColor, en.isBoss ? 16 : 12, 'circle');
      world.spawnParticles(en.telegraphX, en.telegraphY - 4, '#3f3848', 10, 'shard');
      world.renderer.triggerShake(en.isBoss ? 9 : 7);

      const dist = Math.hypot(p.x - en.telegraphX, p.y - en.telegraphY);
      if (dist <= en.telegraphRadius + 10) {
        this.damagePlayer(en, world, en.isBoss ? 1.2 : 1.12, 240, 'fire');
      } else {
        world.addFloatingText(p.x, p.y - 46, '¡Esquivado!', '#67e8f9');
      }
      return;
    }

    if (en.telegraphKind === 'boss_charge' || en.telegraphKind === 'charge') {
      const isBossCharge = en.telegraphKind === 'boss_charge';
      en.vx = Math.cos(en.angle) * (isBossCharge ? 320 : 250);
      en.vy = Math.sin(en.angle) * (isBossCharge ? 320 : 250);
      world.spawnParticles(en.x, en.y, isBossCharge ? '#f5c85b' : '#c7b290', isBossCharge ? 12 : 7, 'circle');
      if (isBossCharge) {
        world.addSlashEffect(en.telegraphX, en.telegraphY, 0, en.telegraphRadius, '#f59e0b', 'shockwave');
        world.renderer.triggerShake(7.5);
      }

      const distZone = Math.hypot(p.x - en.telegraphX, p.y - en.telegraphY);
      const distBody = Math.hypot(p.x - en.x, p.y - en.y);
      if (distZone <= en.telegraphRadius + 10 || distBody <= en.radius + 22) {
        this.damagePlayer(en, world, isBossCharge ? 1.22 : 1.0, isBossCharge ? 235 : 175, 'pierce');
      } else {
        world.addFloatingText(p.x, p.y - 46, '¡Esquivado!', '#67e8f9');
      }
      return;
    }

    world.addSlashEffect(en.x, en.y - 16, en.angle, en.attackRange, '#ef5347', 'enemy_arc');
    const distZone = Math.hypot(p.x - en.telegraphX, p.y - en.telegraphY);
    const distEnemy = Math.hypot(p.x - en.x, p.y - en.y);
    if (distZone <= en.telegraphRadius + 12 || distEnemy <= en.attackRange + 8) {
      this.damagePlayer(en, world, 1.0, en.isBoss ? 175 : 130, 'pierce');
    } else {
      world.addFloatingText(p.x, p.y - 46, '¡Esquivado!', '#67e8f9');
    }
  }

  findNearestEnemy(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const en of this.enemies) {
      if (en.dead) continue;
      const d = Math.hypot(en.x - x, en.y - y);
      if (d < bestD) {
        bestD = d;
        best = en;
      }
    }
    return best;
  }

  performMeleeAttack(world, forcedEnemy = null) {
    if (this.meleeCd > 0) return false;
    const p = world.player;
    const target = forcedEnemy || this.findNearestEnemy(p.x, p.y, CONFIG.PLAYER.MELEE_RANGE + 18);
    if (target) this.setActiveTarget(target);

    if (state.equipment.weapon && state.equipment.weapon !== 'none' && state.equipment.activeHand !== 'weapon') {
      state.equipment.activeHand = 'weapon';
      bus.emit('state_changed');
    }

    const angle = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.angle;
    p.angle = angle;
    if (Math.cos(angle) !== 0) p.facing = Math.cos(angle) >= 0 ? 1 : -1;

    // Combo de 3 golpes encadenados (1 -> 2 -> 3) con ventana de 1.35s
    if (this.comboResetTimer > 0) {
      this.comboStep = (this.comboStep + 1) % 3;
    } else {
      this.comboStep = 0;
    }
    this.comboResetTimer = 1.35;

    const stats = getPlayerStats();
    const speedMult = Math.max(0.75, Math.min(1.4, (stats.attackSpeed || 1.25) / 1.25));
    const isFinisher = this.comboStep === 2;
    const swingDur = (CONFIG.PLAYER.MELEE_SWING_DURATION * (isFinisher ? 1.18 : 1.0)) / speedMult;

    const mainW = stats.weapon && stats.weapon.id !== 'none' ? stats.weapon : null;
    const offW = stats.offHandWeapon && stats.offHandWeapon.id !== 'none' ? stats.offHandWeapon : null;
    const activeW = this.comboStep === 1 && offW ? offW : mainW || offW;

    p.swingDuration = swingDur;
    p.swingTimer = swingDur;
    p.swingType = activeW?.weaponShape || 'mace';
    p.swingKind = 'combat';
    p.comboStep = this.comboStep;
    p.swingAnim = isFinisher ? 'attack3' : this.comboStep === 1 ? 'attack2' : 'attack1';
    p.swingSeq = (p.swingSeq || 0) + 1;
    this.meleeCd = CONFIG.PLAYER.MELEE_COOLDOWN / speedMult;

    // Paso hacia adelante limpio solo en el remate (sin efecto resorte en golpes 1 y 2)
    if (isFinisher) {
      p.vx += Math.cos(angle) * 28;
      p.vy += Math.sin(angle) * 28;
    }

    const isBareHand = !stats.hasWeaponInSlot;
    if (!isBareHand) audio.playSlash();
    else audio.playChop();

    this.pendingAttack = {
      timer: CONFIG.PLAYER.MELEE_HIT_DELAY / speedMult,
      angle,
      isBareHand,
      comboStep: this.comboStep,
      bladeColor: isFinisher ? '#facc15' : activeW?.bladeColor || '#f5c85b'
    };
    return true;
  }

  resolvePendingMeleeAttack(world, atk) {
    const p = world.player;
    const stats = getPlayerStats();
    const angle = atk.angle;
    const isBareHand = atk.isBareHand || !stats.hasWeaponInSlot;
    const isFinisher = atk.comboStep === 2;

    if (!isBareHand) {
      const arcRadius = CONFIG.PLAYER.MELEE_RANGE + (isFinisher ? 8 : -4);
      world.addSlashEffect(p.x, p.y - 14, angle, arcRadius, atk.bladeColor, 'arc');
      if (isFinisher) {
        world.addSlashEffect(p.x, p.y, 0, arcRadius * 0.85, '#facc15', 'shockwave');
      }
    }

    let hitAny = false;
    let landedCrit = false;
    const comboMult = isFinisher ? 1.24 : atk.comboStep === 1 ? 1.08 : 1.0;

    for (const en of this.enemies) {
      if (en.dead) continue;
      const d = Math.hypot(en.x - p.x, en.y - p.y);
      if (d <= CONFIG.PLAYER.MELEE_RANGE + en.radius + (isFinisher ? 14 : 8)) {
        const angToEn = Math.atan2(en.y - p.y, en.x - p.x);
        let diff = Math.abs(angToEn - angle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff <= (isFinisher ? 1.55 : 1.35) || d < 42) {
          const def = GameData.enemies[en.type];
          const enemyTier = def?.tier || 1;
          if (isBareHand) {
            if (enemyTier > 1) {
              audio.playError();
              world.addFloatingText(en.x, en.y - 42, 'Requiere arma', '#ff7b72');
            } else {
              this.damageEnemy(en, 1, false, angToEn, world, false, true);
              hitAny = true;
            }
          } else {
            const isCrit = Math.random() < (stats.critChance + (isFinisher ? 0.08 : 0));
            const critMult = 1.65 + ((stats.masteryBonuses?.critDmgPct || 0) / 100);
            const raw = stats.atk * comboMult * (0.9 + Math.random() * 0.22) * (isCrit ? critMult : 1);
            this.damageEnemy(en, raw, isCrit, angToEn, world, true, false);
            hitAny = true;
            if (isCrit) landedCrit = true;
          }
        }
      }
    }

    if (hitAny) {
      world.renderer.triggerShake(landedCrit ? 6.5 : isFinisher ? 5.2 : isBareHand ? 2.4 : 4.2);
      world.triggerHitStop(landedCrit ? 0.04 : isFinisher ? 0.03 : 0.02);
    }
  }

  performWhirlwind(world) {
    const stats = getPlayerStats();
    if (!stats.hasWeaponInSlot) {
      audio.playError();
      world.addFloatingText(world.player.x, world.player.y - 48, 'Equipa un arma primero', '#ff7b72');
      return false;
    }
    if (state.equipment.activeHand !== 'weapon') {
      state.equipment.activeHand = 'weapon';
    }
    if (this.whirlwindCd > 0) return false;
    if (state.energy < CONFIG.PLAYER.WHIRLWIND_ENERGY) {
      audio.playError();
      world.addFloatingText(world.player.x, world.player.y - 48, 'Energía insuficiente', '#f5c85b');
      return false;
    }

    const p = world.player;
    state.energy = Math.max(0, state.energy - CONFIG.PLAYER.WHIRLWIND_ENERGY);
    this.whirlwindCd = CONFIG.PLAYER.WHIRLWIND_COOLDOWN;
    p.skillAnimName = 'cast';
    p.skillAnimTimer = 1.15;
    p.skillAnimSeq = (p.skillAnimSeq || 0) + 1;

    world.addSlashEffect(p.x, p.y - 12, 0, CONFIG.PLAYER.WHIRLWIND_RANGE, '#f5c85b', 'shockwave');
    world.spawnParticles(p.x, p.y - 10, '#f5c85b', 16, 'circle');
    world.renderer.triggerShake(6.5);
    audio.playWhirlwind();

    let hitAny = false;
    const critMult = 1.5 + ((stats.masteryBonuses?.critDmgPct || 0) / 100);
    for (const en of this.enemies) {
      if (en.dead) continue;
      const d = Math.hypot(en.x - p.x, en.y - p.y);
      if (d <= CONFIG.PLAYER.WHIRLWIND_RANGE + en.radius) {
        const ang = Math.atan2(en.y - p.y, en.x - p.x);
        const isCrit = Math.random() < stats.critChance + 0.1;
        const dmg = stats.atk * 1.65 * (isCrit ? critMult : 1);
        this.damageEnemy(en, dmg, isCrit, ang, world, true, false);
        hitAny = true;
      }
    }
    if (hitAny) world.triggerHitStop(0.035);

    bus.emit('state_changed');
    return true;
  }

  /**
   * Fórmula ARPG de mitigación por armadura: 100 / (100 + def).
   * Compatible con llamadas directas de combate y con skills.js.
   */
  damageEnemy(en, rawDamage, isCritOrWorld, knockAngleOrUi, worldOrOpts, canStagger = true, exactDamage = false) {
    let isCrit = Boolean(isCritOrWorld);
    let knockAngle = knockAngleOrUi;
    let world = worldOrOpts;
    let fromSkill = false;

    if (isCritOrWorld && typeof isCritOrWorld === 'object' && isCritOrWorld.player) {
      world = isCritOrWorld;
      const opts = worldOrOpts && typeof worldOrOpts === 'object' ? worldOrOpts : {};
      isCrit = Boolean(opts.isCrit);
      fromSkill = Boolean(opts.fromSkill);
      exactDamage = true;
      knockAngle = Math.atan2(en.y - world.player.y, en.x - world.player.x);
    }

    const now = Date.now();
    const vulnMult =
      !exactDamage && en.markedUntil && en.markedUntil > now && en.vulnPct > 0
        ? 1 + en.vulnPct / 100
        : 1;
    const defVal = Math.max(0, Number(en.def) || 0);
    const armorMitigation = 100 / (100 + defVal);

    const finalDmg = exactDamage
      ? Math.max(1, Math.round(rawDamage))
      : Math.max(2, Math.round(rawDamage * vulnMult * armorMitigation));
    en.hp = Math.max(0, en.hp - finalDmg);
    en.hitFlash = 0.16;
    this.setActiveTarget(en);

    const safeAngle = Number.isFinite(knockAngle) ? knockAngle : 0;
    const kbMult = en.isBoss ? 0.36 : en.isHeroElite ? 0.65 : 1.0;
    const kbPower = (isCrit ? 245 : 160) * kbMult;
    en.vx = Math.cos(safeAngle) * kbPower;
    en.vy = Math.sin(safeAngle) * kbPower;

    if (canStagger && isCrit && en.windupTimer > 0 && !en.isBoss) {
      en.windupTimer = Math.min(en.windupDuration, en.windupTimer + 0.14);
    }

    audio.playHit(isCrit);
    if (!fromSkill && world) {
      const hitColor =
        en.isBoss || en.type === 'obsidian_golem'
          ? '#fb923c'
          : isCrit
            ? '#f5c85b'
            : '#ef5347';
      const textOffsetY = en.isBoss ? 60 : 38;
      world.spawnParticles(en.x, en.y - 16, hitColor, isCrit ? 11 : 6, isCrit ? 'shard' : 'circle');
      world.addFloatingText(
        en.x + (Math.random() - 0.5) * 14,
        en.y - textOffsetY,
        isCrit ? `CRIT ${finalDmg}!` : `-${finalDmg}`,
        isCrit ? '#f5c85b' : '#fff5e0'
      );
    }

    if (en.hp <= 0) {
      en.dead = true;
      en.deathMaxAnim = en.isBoss ? 1.15 : 0.95;
      en.deathAnim = en.deathMaxAnim;
      en.deathWasCrit = Boolean(isCrit);
      en.deathZ = 4;
      en.deathBounced = false;
      en.deathPitch = 0;

      const launchSpeed = (isCrit ? 340 : 210) * (en.isBoss ? 0.42 : en.isHeroElite ? 0.72 : 1.0);
      en.deathVx = Math.cos(safeAngle) * launchSpeed;
      en.deathVy = Math.sin(safeAngle) * launchSpeed;
      en.deathVz = (isCrit ? 225 : 135) * (en.isBoss ? 0.5 : 1.0);

      en.windupTimer = 0;
      en.attackAnimTimer = 0;
      en.stunTimer = 0;
      en.respawnTimer = en.respawnSeconds || CONFIG.COMBAT.ENEMY_RESPAWN_SEC;
      this.onEnemyDefeated(en, world);
    }
  }

  onEnemyDefeated(en, world) {
    const def = GameData.enemies[en.type];
    state.stats.kills = (state.stats.kills || 0) + 1;
    if (en.isBoss) {
      state.stats.bossKills = (state.stats.bossKills || 0) + 1;
      bus.emit('toast', `¡${en.name} derrotado!`);
    }

    if (en.markedUntil && en.markedUntil > Date.now() && en.bonusGoldPct > 0) {
      const baseGold = Math.round(((en.goldMin || 6) + (en.goldMax || 14)) * 0.5);
      const extraGold = Math.max(2, Math.round(baseGold * (en.bonusGoldPct / 100)));
      state.gold = (state.gold || 0) + extraGold;
      world?.addFloatingText?.(en.x, en.y - 68, `+${extraGold} oro ⚖️`, '#facc15');
    }

    world?.spawnDeathBurst?.(en);
    worldLoot.spawnEnemyLootFountain(en, def, world);
    world?.renderer?.triggerShake?.(en.isBoss ? 10 : en.isHeroElite ? 7.5 : 4.5);

    const xpGain = Math.round(en.xpReward || def?.xpReward || 25);
    world?.addFloatingText?.(en.x, en.y - 54, `+${xpGain} XP`, '#e7c278');

    const leveled = addXP(xpGain);
    saveGame();
    bus.emit('state_changed');
    if (leveled) bus.emit('level_up', { level: state.level });
  }

  damagePlayer(en, world, mult = 1, knockForce = 135, damageType = 'pierce', overrideRawAtk = null) {
    const p = world.player;
    if (p.invulnTimer > 0) return;

    if (en && en.uid) this.setActiveTarget(en);

    const stats = getPlayerStats();
    if (stats.blockPct > 0 && Math.random() * 100 < stats.blockPct) {
      audio.playCraft();
      p.blockAnimTimer = 0.55;
      p.blockAnimSeq = (p.blockAnimSeq || 0) + 1;
      world.spawnParticles(p.x, p.y - 20, '#60a5fa', 10, 'circle');
      world.addFloatingText(p.x, p.y - 48, '🛡️ ¡Bloqueado!', '#93c5fd');
      p.invulnTimer = 0.28;
      return;
    }

    const roll = Math.random();
    let hitZone;
    if (roll < 0.4) hitZone = 'torso';
    else if (roll < 0.6) hitZone = 'head';
    else if (roll < 0.8) hitZone = 'arms';
    else hitZone = 'legs';

    const zoneArmor = stats.armorZones?.[hitZone] || 0;
    const effectiveArmor = (stats.baseDef || 0) * 0.55 + zoneArmor * 1.15;

    const resistPct =
      (stats.resistances?.[damageType] || 0) + (stats.resistances?.wear || 0) * 0.5;
    const resistMult = Math.max(0.25, 1 - resistPct / 100);

    const skillBuffs = getActiveSkillBuffs();
    const skillReduceMult = Math.max(0.2, 1 - (skillBuffs.dmgReducePct || 0) / 100);

    const incomingAtk = overrideRawAtk !== null ? overrideRawAtk : en.atk || 8;
    const dmg = Math.max(
      1,
      Math.round(
        (incomingAtk * mult * (0.88 + Math.random() * 0.24) - effectiveArmor * 0.72) *
          resistMult *
          skillReduceMult
      )
    );
    state.hp = Math.max(0, state.hp - dmg);
    p.hitFlash = 0.22;
    p.invulnTimer = 0.24;

    if (p.swingTimer <= 0 && !world.gatherSession?.active) {
      p.blockAnimTimer = 0.42;
      p.blockAnimSeq = (p.blockAnimSeq || 0) + 1;
    }

    if (world.gatherSession?.active) {
      p.vx = 0;
      p.vy = 0;
    } else {
      const kbAng = Math.atan2(p.y - (en.y || p.y), p.x - (en.x || p.x));
      p.vx = Math.cos(kbAng) * knockForce;
      p.vy = Math.sin(kbAng) * knockForce;
    }

    world.renderer.triggerShake(5.5);
    audio.playHurt();
    world.spawnParticles(p.x, p.y - 18, '#d4382c', 8, 'circle');
    world.addFloatingText(p.x, p.y - 46, `-${dmg}`, '#ff7b72');
    world.notifyPlayerDamaged?.(en, dmg);
    bus.emit('player_damaged', { enemy: en, dmg });

    if (state.hp <= 0) {
      const levelXpCap = state.level * 120;
      const xpPenalty = Math.min(state.xp, Math.round(levelXpCap * 0.15));
      state.xp = Math.max(0, state.xp - xpPenalty);
      state.hp = Math.round(stats.maxHp * 0.8);
      state.energy = stats.maxEnergy;
      p.x = world.island.spawn.x;
      p.y = world.island.spawn.y;
      p.vx = 0;
      p.vy = 0;
      world.cancelGather?.('death');
      world.clearMoveTarget();
      bus.emit('player_died', { xpPenalty });
      bus.emit(
        'toast',
        `Renaciste en la entrada${xpPenalty > 0 ? ` (-${xpPenalty} XP)` : ''} · Tu oro permanece intacto.`
      );
    }

    saveGame();
    bus.emit('state_changed');
  }

  // Emboscada controlada al auto-minar/auto-talar vetas grandes fuera de zona segura
  spawnMiningAmbush(world, node) {
    const isl = world?.island;
    if (!isl || isl.isSafeZone) return false;
    const liveAmbush = this.enemies.filter((e) => !e.dead && e.isAmbush).length;
    if (liveAmbush >= 2) return false;

    const tier = Math.max(1, Number(isl.tier) || 1);
    const pools = {
      1: ['wild_boar', 'satyr_raider'],
      2: ['satyr_raider', 'skeleton_hoplite', 'wild_boar'],
      3: ['skeleton_hoplite', 'skeleton_archer', 'satyr_shaman'],
      4: ['obsidian_golem', 'skeleton_hoplite', 'skeleton_archer']
    };
    const pool = (pools[Math.min(4, tier)] || pools[1]).filter((t) => Boolean(GameData.enemies[t]));
    if (pool.length === 0) return false;

    const enemyType = pool[Math.floor(Math.random() * pool.length)];
    const scaled = createScaledEnemyStats(enemyType, { promoteToElite: false });
    if (!scaled || !scaled.def) return false;

    const { def } = scaled;
    const p = world.player;
    let spawnPos = null;
    for (let tries = 0; tries < 12; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 205 + Math.random() * 45;
      const cand = clampSpawnPosition(p.x + Math.cos(ang) * dist, p.y + Math.sin(ang) * dist, isl);
      if (Math.hypot(cand.x - p.x, cand.y - p.y) >= 135 && !world.collidesPoint(cand.x, cand.y, true)) {
        spawnPos = cand;
        break;
      }
    }
    if (!spawnPos) {
      spawnPos = clampSpawnPosition(p.x + 185, p.y + 85, isl);
    }

    const loadout = rollLoadout(def, false);
    const maxHp = Math.round(scaled.maxHp * ENEMY_HP_MULT);
    const atk = Math.round(scaled.atk + (loadout?.atkBonus || 0));
    const armorDef = Math.round((scaled.defStat + (loadout?.defBonus || 0)) * ENEMY_DEF_MULT);

    const ambushEnemy = {
      uid: `amb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      type: enemyType,
      modelKey: def.modelKey || null,
      fallbackRigType: def.fallbackRigType || enemyType,
      name: `${def.name} (Emboscada)`,
      title: 'Emboscada',
      category: def.category || 'Bestia',
      level: def.level || tier,
      role: def.role || 'melee',
      tier: def.tier || tier,
      isHeroElite: false,
      isBoss: false,
      isAmbush: true,
      scale: scaled.scale,
      dropChanceBoost: scaled.dropChanceBoost || 0,
      xpReward: scaled.xpReward,
      goldMin: scaled.goldMin,
      goldMax: scaled.goldMax,
      respawnSeconds: 6,
      loadout,
      homeX: node?.x ?? p.x,
      homeY: node?.y ?? p.y,
      x: spawnPos.x,
      y: spawnPos.y,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: p.x >= spawnPos.x ? 1 : -1,
      angle: Math.atan2(p.y - spawnPos.y, p.x - spawnPos.x),
      hp: maxHp,
      maxHp,
      atk,
      def: armorDef,
      speed: def.speed,
      radius: def.radius,
      attackRange: def.attackRange,
      preferredDist: def.preferredDist || def.attackRange,
      attackCooldown: def.attackCooldown,
      attackTimer: 0.9,
      attackCounter: 0,
      healTimer: 2.0,
      stunTimer: 0,
      windupTimer: 0,
      windupDuration: 0,
      attackAnimTimer: 0,
      telegraphX: spawnPos.x,
      telegraphY: spawnPos.y,
      telegraphRadius: 32,
      telegraphKind: 'melee',
      hitFlash: 0,
      walkCycle: 0,
      patrolAngle: 0,
      patrolTimer: 2,
      dead: false,
      deathAnim: 0,
      deathMaxAnim: 0.95,
      deathVx: 0,
      deathVy: 0,
      deathVz: 0,
      deathZ: 0,
      deathBounced: false,
      deathPitch: 0,
      deathWasCrit: false,
      respawnTimer: 0
    };

    this.enemies.push(ambushEnemy);
    this.setActiveTarget(ambushEnemy);
    audio.playDangerAlert();
    world.addFloatingText(spawnPos.x, spawnPos.y - 44, '⚠ ¡Emboscada!', '#ff7b72');
    bus.emit('toast', `⚠ ¡El ruido atrajo a un ${def.name}!`);
    return true;
  }
}

export const combat = new CombatSystem();
