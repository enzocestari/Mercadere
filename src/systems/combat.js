import { CONFIG } from '../config/constants.js';
import {
  GameData,
  state,
  getPlayerStats,
  getIslandConstructions,
  addXP,
  saveGame
} from '../core/state.js';
import { worldLoot } from './loot.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { clampPointToIsland } from '../render/textures.js';

function rollLoadout(def, isHeroElite = false) {
  if (!def?.humanoid || !def.loadoutPool) return null;
  const pick = (arr) => (arr && arr.length > 0 ? arr[Math.floor(Math.random() * arr.length)] : null);
  const weapon = pick(def.loadoutPool.weapons);
  const shield = def.loadoutPool.shields?.length > 0
    ? (isHeroElite || Math.random() < 0.72 ? pick(def.loadoutPool.shields) : null)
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

export class CombatSystem {
  constructor() {
    this.enemies = [];
    this.projectiles = [];
    this.meleeCd = 0;
    this.whirlwindCd = 0;
    this.pendingAttack = null;
    this.activeTarget = null;
    this.targetTimeout = 0;
  }

  setActiveTarget(en) {
    if (!en) return;
    this.activeTarget = en;
    this.targetTimeout = 5.5;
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

    const spawns = island.enemySpawns || [];
    spawns.forEach((sp, i) => {
      const def = GameData.enemies[sp.type];
      if (!def) return;
      const safe = clampPointToIsland(sp.x, sp.y, island, 195);
      const isHeroElite = Boolean(sp.isHeroElite);
      const isBoss = Boolean(def.isBoss || def.isElite);
      const loadout = rollLoadout(def, isHeroElite);

      const maxHp = Math.round(def.maxHp * (isHeroElite ? 1.85 : 1.0));
      const atk = Math.round((def.atk + (loadout?.atkBonus || 0)) * (isHeroElite ? 1.24 : 1.0));
      const armorDef = Math.round(def.def + (loadout?.defBonus || 0) + (isHeroElite ? 3 : 0));

      this.enemies.push({
        uid: `en_${island.id}_${i}`,
        type: sp.type,
        name: isHeroElite && sp.eliteName ? sp.eliteName : def.name,
        category: def.category || 'Bestia',
        level: (def.level || 1) + (isHeroElite ? 1 : 0),
        role: def.role || 'melee',
        isHeroElite,
        isBoss,
        scale: isHeroElite ? 1.24 : 1.0,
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
        radius: Math.round(def.radius * (isHeroElite ? 1.18 : 1.0)),
        attackRange: def.attackRange,
        preferredDist: def.preferredDist || def.attackRange,
        attackCooldown: def.attackCooldown,
        attackTimer: 0.4 + Math.random() * 0.4,
        healTimer: 1.5 + Math.random() * 1.5,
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
        deathMaxAnim: 0.95,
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
    const tc = world.island.townCenter || { x: 800, y: 520 };
    const playerInTown = Math.hypot(p.x - tc.x, p.y - tc.y) < CONFIG.WORLD.TOWN_SAFE_RADIUS;
    const kbFriction = Math.exp(-11 * dt);

    // 1. Actualizar enemigos (con física de impulso letal y roles tácticos)
    for (let i = 0; i < this.enemies.length; i++) {
      const en = this.enemies[i];
      if (en.hitFlash > 0) en.hitFlash = Math.max(0, en.hitFlash - dt);
      if (en.attackTimer > 0) en.attackTimer = Math.max(0, en.attackTimer - dt);
      if (en.healTimer > 0) en.healTimer = Math.max(0, en.healTimer - dt);
      if (en.attackAnimTimer > 0) en.attackAnimTimer = Math.max(0, en.attackAnimTimer - dt);

      if (en.dead) {
        if (en.deathAnim > 0) {
          en.deathAnim = Math.max(0, en.deathAnim - dt);
          // Física de lanzamiento al morir estilo Titan Quest (vuela hacia atrás y cae con gravedad)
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
          en.deathPitch = Math.min(Math.PI * 0.48, en.deathPitch + dt * (en.deathWasCrit ? 6.2 : 4.4));
        }

        en.respawnTimer -= dt;
        if (en.respawnTimer <= 0) {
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
          en.windupTimer = 0;
          en.attackAnimTimer = 0;
          en.attackTimer = 0.5;
        }
        continue;
      }

      // Knockback en combate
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

      // Fase de carga del ataque (Telegraph activo)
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
      const aggroR = en.role === 'ranged' || en.role === 'support'
        ? CONFIG.COMBAT.AGGRO_RANGE + 55
        : CONFIG.COMBAT.AGGRO_RANGE;
      const shouldAggro = !playerInTown && distToPlayer < aggroR && distFromHome < CONFIG.COMBAT.LEASH_RANGE;

      if (shouldAggro) {
        en.angle = Math.atan2(p.y - en.y, p.x - en.x);
        if (Math.cos(en.angle) !== 0) en.facing = Math.cos(en.angle) >= 0 ? 1 : -1;

        // ROL SOPORTE / CHAMÁN: cura aliados heridos antes de atacar
        if (en.role === 'support' && en.healTimer <= 0) {
          const def = GameData.enemies[en.type];
          const injuredAlly = this.findWoundedAlly(en, def?.healRange || 195);
          if (injuredAlly) {
            this.castSupportHeal(en, injuredAlly, def, world);
            continue;
          }
        }

        // ROL RANGO / SOPORTE: mantiene distancia táctica y dispara proyectiles físicos
        if (en.role === 'ranged' || en.role === 'support') {
          if (distToPlayer < en.preferredDist * 0.56) {
            // Retroceder levemente si el héroe está encima
            const awayAng = en.angle + Math.PI;
            const nx = en.x + Math.cos(awayAng) * en.speed * 0.85 * dt;
            const ny = en.y + Math.sin(awayAng) * en.speed * 0.85 * dt;
            const nextInTown = Math.hypot(nx - tc.x, ny - tc.y) < CONFIG.WORLD.TOWN_SAFE_RADIUS - 20;
            if (!nextInTown && !world.collidesPoint(nx, ny, true)) {
              en.x = nx;
              en.y = ny;
              en.walkCycle += dt * 1.2;
            }
            if (en.attackTimer <= 0) {
              this.startEnemyWindup(en, p);
            }
          } else if (distToPlayer > en.attackRange) {
            this.moveEnemyToward(en, i, en.angle, dt, tc, world);
          } else if (en.attackTimer <= 0) {
            this.startEnemyWindup(en, p);
          }
          continue;
        }

        // ROL MELEE / TANQUE / JEFE
        if (distToPlayer > en.attackRange) {
          this.moveEnemyToward(en, i, en.angle, dt, tc, world);
        } else if (en.attackTimer <= 0) {
          this.startEnemyWindup(en, p);
        }
      } else {
        // Volver a casa o patrullar suavemente
        if (distFromHome > 55) {
          const backAng = Math.atan2(en.homeY - en.y, en.homeX - en.x);
          en.angle = backAng;
          en.facing = Math.cos(backAng) >= 0 ? 1 : -1;
          en.x += Math.cos(backAng) * en.speed * 0.65 * dt;
          en.y += Math.sin(backAng) * en.speed * 0.65 * dt;
          en.walkCycle += dt;
          en.hp = Math.min(en.maxHp, en.hp + dt * 6);
        } else {
          en.patrolTimer -= dt;
          if (en.patrolTimer <= 0) {
            en.patrolTimer = 1.8 + Math.random() * 2.4;
            en.patrolAngle = Math.random() * Math.PI * 2;
          }
          const px = en.x + Math.cos(en.patrolAngle) * en.speed * 0.25 * dt;
          const py = en.y + Math.sin(en.patrolAngle) * en.speed * 0.25 * dt;
          if (Math.hypot(px - en.homeX, py - en.homeY) < 52 && !world.collidesPoint(px, py, true)) {
            en.x = px;
            en.y = py;
            en.facing = Math.cos(en.patrolAngle) >= 0 ? 1 : -1;
            en.walkCycle += dt * 0.6;
          }
        }
      }
    }

    // 2. Atalayas defensivas disparan flechas automáticamente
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

    // 3. Actualizar proyectiles físicos (Jugador/Torres y Enemigos Rango/Chamán)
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

  moveEnemyToward(en, selfIdx, angle, dt, tc, world) {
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
    const nextInTown = Math.hypot(nx - tc.x, ny - tc.y) < CONFIG.WORLD.TOWN_SAFE_RADIUS - 20;
    if (!nextInTown && !world.collidesPoint(nx, ny, true)) {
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
    const healAmt = def?.healAmount || 24;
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

    if (en.type === 'obsidian_golem') {
      en.telegraphKind = 'slam';
      en.windupDuration = 0.72;
      en.telegraphX = player.x;
      en.telegraphY = player.y;
      en.telegraphRadius = 64;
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
    en.attackAnimTimer = 0.24;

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
      world.addSlashEffect(en.telegraphX, en.telegraphY, 0, en.telegraphRadius, '#f97316', 'shockwave');
      world.spawnParticles(en.telegraphX, en.telegraphY - 4, '#f97316', 12, 'circle');
      world.spawnParticles(en.telegraphX, en.telegraphY - 4, '#3f3848', 10, 'shard');
      world.renderer.triggerShake(7);

      const dist = Math.hypot(p.x - en.telegraphX, p.y - en.telegraphY);
      if (dist <= en.telegraphRadius + 10) {
        this.damagePlayer(en, world, 1.12, 230, 'fire');
      } else {
        world.addFloatingText(p.x, p.y - 46, '¡Esquivado!', '#67e8f9');
      }
      return;
    }

    if (en.telegraphKind === 'charge') {
      en.vx = Math.cos(en.angle) * 250;
      en.vy = Math.sin(en.angle) * 250;
      world.spawnParticles(en.x, en.y, '#c7b290', 7, 'circle');

      const distZone = Math.hypot(p.x - en.telegraphX, p.y - en.telegraphY);
      const distBody = Math.hypot(p.x - en.x, p.y - en.y);
      if (distZone <= en.telegraphRadius + 10 || distBody <= en.radius + 20) {
        this.damagePlayer(en, world, 1.0, 175, 'pierce');
      } else {
        world.addFloatingText(p.x, p.y - 46, '¡Esquivado!', '#67e8f9');
      }
      return;
    }

    world.addSlashEffect(en.x, en.y - 16, en.angle, en.attackRange, '#ef5347', 'enemy_arc');
    const distZone = Math.hypot(p.x - en.telegraphX, p.y - en.telegraphY);
    const distEnemy = Math.hypot(p.x - en.x, p.y - en.y);
    if (distZone <= en.telegraphRadius + 12 || distEnemy <= en.attackRange + 6) {
      this.damagePlayer(en, world, 1.0, 130, 'pierce');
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
    const target = forcedEnemy || this.findNearestEnemy(p.x, p.y, CONFIG.PLAYER.MELEE_RANGE + 14);
    if (target) this.setActiveTarget(target);

    const angle = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.angle;
    p.angle = angle;
    if (Math.cos(angle) !== 0) p.facing = Math.cos(angle) >= 0 ? 1 : -1;

    const stats = getPlayerStats();
    const speedMult = Math.max(0.75, Math.min(1.4, (stats.attackSpeed || 1.25) / 1.25));
    const swingDur = CONFIG.PLAYER.MELEE_SWING_DURATION / speedMult;
    p.swingDuration = swingDur;
    p.swingTimer = swingDur;
    p.swingType = 'sword';
    p.swingSeq = (p.swingSeq || 0) + 1;
    this.meleeCd = CONFIG.PLAYER.MELEE_COOLDOWN / speedMult;

    p.vx += Math.cos(angle) * 32;
    p.vy += Math.sin(angle) * 32;

    const isBareHand = !stats.hasWeaponEquipped;
    if (!isBareHand) audio.playSlash();
    else audio.playChop();

    this.pendingAttack = {
      timer: CONFIG.PLAYER.MELEE_HIT_DELAY / speedMult,
      angle,
      isBareHand,
      bladeColor: stats.weapon?.bladeColor || '#f5c85b'
    };
    return true;
  }

  resolvePendingMeleeAttack(world, atk) {
    const p = world.player;
    const stats = getPlayerStats();
    const angle = atk.angle;
    const isBareHand = atk.isBareHand || !stats.hasWeaponEquipped;

    if (!isBareHand) {
      world.addSlashEffect(p.x, p.y - 14, angle, CONFIG.PLAYER.MELEE_RANGE - 6, atk.bladeColor, 'arc');
    }

    let hitAny = false;
    let landedCrit = false;
    for (const en of this.enemies) {
      if (en.dead) continue;
      const d = Math.hypot(en.x - p.x, en.y - p.y);
      if (d <= CONFIG.PLAYER.MELEE_RANGE + en.radius + 6) {
        const angToEn = Math.atan2(en.y - p.y, en.x - p.x);
        let diff = Math.abs(angToEn - angle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff <= 1.32 || d < 40) {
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
            const isCrit = Math.random() < stats.critChance;
            const raw = stats.atk * (0.9 + Math.random() * 0.22) * (isCrit ? 1.65 : 1);
            this.damageEnemy(en, raw, isCrit, angToEn, world, true, false);
            hitAny = true;
            if (isCrit) landedCrit = true;
          }
        }
      }
    }

    if (hitAny) {
      world.renderer.triggerShake(landedCrit ? 6 : isBareHand ? 2.4 : 4.2);
      world.triggerHitStop(landedCrit ? 0.04 : 0.02);
    }
  }

  performWhirlwind(world) {
    const stats = getPlayerStats();
    if (!stats.hasWeaponEquipped) {
      audio.playError();
      world.addFloatingText(world.player.x, world.player.y - 48, 'Equipa un arma primero', '#ff7b72');
      return false;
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
    p.swingTimer = 0.36;
    p.swingType = 'whirlwind';

    world.addSlashEffect(p.x, p.y - 12, 0, CONFIG.PLAYER.WHIRLWIND_RANGE, '#f5c85b', 'whirlwind');
    world.spawnParticles(p.x, p.y - 10, '#f5c85b', 16, 'circle');
    world.renderer.triggerShake(6.5);
    audio.playWhirlwind();

    let hitAny = false;
    for (const en of this.enemies) {
      if (en.dead) continue;
      const d = Math.hypot(en.x - p.x, en.y - p.y);
      if (d <= CONFIG.PLAYER.WHIRLWIND_RANGE + en.radius) {
        const ang = Math.atan2(en.y - p.y, en.x - p.x);
        const isCrit = Math.random() < stats.critChance + 0.1;
        const dmg = stats.atk * 1.65 * (isCrit ? 1.5 : 1);
        this.damageEnemy(en, dmg, isCrit, ang, world, true, false);
        hitAny = true;
      }
    }
    if (hitAny) world.triggerHitStop(0.035);

    bus.emit('state_changed');
    return true;
  }

  damageEnemy(en, rawDamage, isCrit, knockAngle, world, canStagger = true, exactDamage = false) {
    const def = GameData.enemies[en.type];
    const finalDmg = exactDamage ? Math.max(1, Math.round(rawDamage)) : Math.max(2, Math.round(rawDamage - en.def * 0.55));
    en.hp = Math.max(0, en.hp - finalDmg);
    en.hitFlash = 0.16;
    this.setActiveTarget(en);

    const kbMult = en.isBoss ? 0.42 : en.isHeroElite ? 0.65 : 1.0;
    const kbPower = (isCrit ? 245 : 160) * kbMult;
    en.vx = Math.cos(knockAngle) * kbPower;
    en.vy = Math.sin(knockAngle) * kbPower;

    if (canStagger && isCrit && en.windupTimer > 0 && !en.isBoss) {
      en.windupTimer = Math.min(en.windupDuration, en.windupTimer + 0.14);
    }

    audio.playHit(isCrit);
    const hitColor = en.type === 'obsidian_golem' ? '#fb923c' : isCrit ? '#f5c85b' : '#ef5347';
    world.spawnParticles(en.x, en.y - 16, hitColor, isCrit ? 11 : 6, isCrit ? 'shard' : 'circle');
    world.addFloatingText(
      en.x + (Math.random() - 0.5) * 14,
      en.y - 38,
      isCrit ? `CRIT ${finalDmg}!` : `-${finalDmg}`,
      isCrit ? '#f5c85b' : '#fff5e0'
    );

    if (en.hp <= 0) {
      en.dead = true;
      en.deathMaxAnim = 0.95;
      en.deathAnim = en.deathMaxAnim;
      en.deathWasCrit = Boolean(isCrit);
      en.deathZ = 4;
      en.deathBounced = false;
      en.deathPitch = 0;

      // Impulso físico letal estilo Titan Quest (más lejos si fue golpe crítico)
      const launchSpeed = (isCrit ? 340 : 210) * (en.isBoss ? 0.48 : en.isHeroElite ? 0.72 : 1.0);
      en.deathVx = Math.cos(knockAngle) * launchSpeed;
      en.deathVy = Math.sin(knockAngle) * launchSpeed;
      en.deathVz = (isCrit ? 225 : 135) * (en.isBoss ? 0.55 : 1.0);

      en.windupTimer = 0;
      en.attackAnimTimer = 0;
      en.respawnTimer = CONFIG.COMBAT.ENEMY_RESPAWN_SEC;
      this.onEnemyDefeated(en, world);
    }
  }

  onEnemyDefeated(en, world) {
    const def = GameData.enemies[en.type];
    state.stats.kills = (state.stats.kills || 0) + 1;

    // PROHIBIDO sumar oro directo ni meter ítems directo al inventario:
    // Todo sale disparado en fuente parabólica física (`worldLoot`).
    world.spawnDeathBurst(en);
    worldLoot.spawnEnemyLootFountain(en, def, world);
    world.renderer.triggerShake(en.isBoss || en.isHeroElite ? 8 : 4.5);

    const xpGain = Math.round((def.xpReward || 25) * (en.isHeroElite ? 1.85 : 1.0));
    world.addFloatingText(en.x, en.y - 54, `+${xpGain} XP`, '#e7c278');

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
      world.addFloatingText(p.x, p.y - 48, 'Bloqueado', '#93c5fd');
      p.invulnTimer = 0.28;
      return;
    }

    // Cálculo de defensa localizada por zona (40% torso, 20% cabeza, 20% brazos, 20% piernas)
    const roll = Math.random();
    let hitZone = 'torso';
    if (roll < 0.40) hitZone = 'torso';
    else if (roll < 0.60) hitZone = 'head';
    else if (roll < 0.80) hitZone = 'arms';
    else hitZone = 'legs';

    const zoneArmor = stats.armorZones?.[hitZone] || 0;
    const effectiveArmor = (stats.baseDef || 0) * 0.55 + zoneArmor * 1.15;

    const resistPct = (stats.resistances?.[damageType] || 0) + (stats.resistances?.wear || 0) * 0.5;
    const resistMult = Math.max(0.25, 1 - resistPct / 100);

    const incomingAtk = overrideRawAtk !== null ? overrideRawAtk : (en.atk || 8);
    const dmg = Math.max(
      1,
      Math.round((incomingAtk * mult * (0.88 + Math.random() * 0.24) - effectiveArmor * 0.72) * resistMult)
    );
    state.hp = Math.max(0, state.hp - dmg);
    p.hitFlash = 0.22;
    p.invulnTimer = 0.24;

    const kbAng = Math.atan2(p.y - (en.y || p.y), p.x - (en.x || p.x));
    p.vx = Math.cos(kbAng) * knockForce;
    p.vy = Math.sin(kbAng) * knockForce;

    world.renderer.triggerShake(5.5);
    audio.playHurt();
    world.spawnParticles(p.x, p.y - 18, '#d4382c', 8, 'circle');
    world.addFloatingText(p.x, p.y - 46, `-${dmg}`, '#ff7b72');

    if (state.hp <= 0) {
      // Al morir NO se descuenta oro directo: pérdida parcial de XP del nivel actual (nunca baja de nivel)
      const levelXpCap = state.level * 120;
      const xpPenalty = Math.min(state.xp, Math.round(levelXpCap * 0.15));
      state.xp = Math.max(0, state.xp - xpPenalty);
      state.hp = Math.round(stats.maxHp * 0.8);
      state.energy = stats.maxEnergy;
      p.x = world.island.spawn.x;
      p.y = world.island.spawn.y;
      p.vx = 0;
      p.vy = 0;
      world.clearMoveTarget();
      bus.emit(
        'toast',
        `Renaciste en el santuario${xpPenalty > 0 ? ` (-${xpPenalty} XP)` : ''} · Tu oro permanece intacto.`
      );
    }

    saveGame();
    bus.emit('state_changed');
  }
}

export const combat = new CombatSystem();
