import { CONFIG } from '../config/constants.js';
import {
  GameData,
  state,
  getPlayerStats,
  getIslandConstructions,
  addItem,
  recordGathered,
  addXP,
  saveGame
} from '../core/state.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { clampPointToIsland } from '../render/textures.js';

export class CombatSystem {
  constructor() {
    this.enemies = [];
    this.projectiles = [];
    this.meleeCd = 0;
    this.whirlwindCd = 0;
  }

  spawnIslandEnemies(island) {
    this.enemies = [];
    this.projectiles = [];
    const spawns = island.enemySpawns || [];
    spawns.forEach((sp, i) => {
      const def = GameData.enemies[sp.type];
      if (!def) return;
      const safe = clampPointToIsland(sp.x, sp.y, island, 195);
      this.enemies.push({
        uid: `en_${island.id}_${i}`,
        type: sp.type,
        name: def.name,
        homeX: safe.x,
        homeY: safe.y,
        x: safe.x,
        y: safe.y,
        vx: 0,
        vy: 0,
        facing: 1,
        angle: 0,
        hp: def.maxHp,
        maxHp: def.maxHp,
        atk: def.atk,
        def: def.def,
        speed: def.speed,
        radius: def.radius,
        attackRange: def.attackRange,
        attackCooldown: def.attackCooldown,
        attackTimer: 0.4,
        hitFlash: 0,
        walkCycle: Math.random() * 6,
        patrolAngle: Math.random() * Math.PI * 2,
        patrolTimer: 1.5 + Math.random() * 2,
        dead: false,
        respawnTimer: 0
      });
    });
  }

  update(dt, world, paused) {
    if (this.meleeCd > 0) this.meleeCd = Math.max(0, this.meleeCd - dt);
    if (this.whirlwindCd > 0) this.whirlwindCd = Math.max(0, this.whirlwindCd - dt);

    if (paused || !world.island) return;

    const p = world.player;
    const tc = world.island.townCenter || { x: 800, y: 520 };
    const playerInTown = Math.hypot(p.x - tc.x, p.y - tc.y) < CONFIG.WORLD.TOWN_SAFE_RADIUS;

    // Actualizar enemigos
    for (const en of this.enemies) {
      if (en.hitFlash > 0) en.hitFlash = Math.max(0, en.hitFlash - dt);
      if (en.attackTimer > 0) en.attackTimer = Math.max(0, en.attackTimer - dt);

      if (en.dead) {
        en.respawnTimer -= dt;
        if (en.respawnTimer <= 0) {
          en.dead = false;
          en.hp = en.maxHp;
          en.x = en.homeX;
          en.y = en.homeY;
          en.vx = 0;
          en.vy = 0;
        }
        continue;
      }

      // Knockback decay
      if (Math.hypot(en.vx, en.vy) > 5) {
        const kx = en.x + en.vx * dt;
        const ky = en.y + en.vy * dt;
        if (!world.collidesPoint(kx, ky, true)) {
          en.x = kx;
          en.y = ky;
        }
        en.vx *= 0.84;
        en.vy *= 0.84;
      }

      const distToPlayer = Math.hypot(p.x - en.x, p.y - en.y);
      const distFromHome = Math.hypot(en.x - en.homeX, en.y - en.homeY);

      const shouldAggro = !playerInTown && distToPlayer < CONFIG.COMBAT.AGGRO_RANGE && distFromHome < CONFIG.COMBAT.LEASH_RANGE;

      if (shouldAggro) {
        en.angle = Math.atan2(p.y - en.y, p.x - en.x);
        if (Math.cos(en.angle) !== 0) en.facing = Math.cos(en.angle) >= 0 ? 1 : -1;

        if (distToPlayer > en.attackRange) {
          const nx = en.x + Math.cos(en.angle) * en.speed * dt;
          const ny = en.y + Math.sin(en.angle) * en.speed * dt;
          const nextInTown = Math.hypot(nx - tc.x, ny - tc.y) < CONFIG.WORLD.TOWN_SAFE_RADIUS - 20;
          if (!nextInTown && !world.collidesPoint(nx, ny, true)) {
            en.x = nx;
            en.y = ny;
            en.walkCycle += dt * 1.4;
          }
        } else if (en.attackTimer <= 0) {
          en.attackTimer = en.attackCooldown;
          this.damagePlayer(en, world);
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

    // Atalayas defensivas disparan flechas automáticamente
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

    // Actualizar proyectiles de atalayas
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      let hit = false;
      for (const en of this.enemies) {
        if (en.dead) continue;
        if (Math.hypot(en.x - pr.x, en.y - 12 - pr.y) < en.radius + 10) {
          this.damageEnemy(en, pr.damage, false, pr.angle, world);
          hit = true;
          break;
        }
      }
      if (hit || pr.life <= 0) {
        this.projectiles.splice(i, 1);
      }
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
    const angle = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.angle;
    p.angle = angle;
    if (Math.cos(angle) !== 0) p.facing = Math.cos(angle) >= 0 ? 1 : -1;
    p.swingTimer = 0.24;
    p.swingType = 'sword';
    this.meleeCd = CONFIG.PLAYER.MELEE_COOLDOWN;

    const stats = getPlayerStats();
    world.addSlashEffect(p.x, p.y - 14, angle, CONFIG.PLAYER.MELEE_RANGE - 8, stats.weapon.bladeColor || '#f5c85b', 'arc');
    audio.playSlash();

    let hitAny = false;
    for (const en of this.enemies) {
      if (en.dead) continue;
      const d = Math.hypot(en.x - p.x, en.y - p.y);
      if (d <= CONFIG.PLAYER.MELEE_RANGE + en.radius) {
        const angToEn = Math.atan2(en.y - p.y, en.x - p.x);
        let diff = Math.abs(angToEn - angle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff <= 1.25 || d < 36) {
          const isCrit = Math.random() < stats.critChance;
          const raw = stats.atk * (0.9 + Math.random() * 0.22) * (isCrit ? 1.65 : 1);
          this.damageEnemy(en, raw, isCrit, angToEn, world);
          hitAny = true;
        }
      }
    }

    if (hitAny) world.renderer.triggerShake(4.5);
    return true;
  }

  performWhirlwind(world) {
    if (this.whirlwindCd > 0) return false;
    if (state.energy < CONFIG.PLAYER.WHIRLWIND_ENERGY) {
      audio.playError();
      world.addFloatingText(world.player.x, world.player.y - 48, 'Energía insuficiente', '#f5c85b');
      return false;
    }

    const p = world.player;
    const stats = getPlayerStats();
    state.energy = Math.max(0, state.energy - CONFIG.PLAYER.WHIRLWIND_ENERGY);
    this.whirlwindCd = CONFIG.PLAYER.WHIRLWIND_COOLDOWN;
    p.swingTimer = 0.36;
    p.swingType = 'whirlwind';

    world.addSlashEffect(p.x, p.y - 12, 0, CONFIG.PLAYER.WHIRLWIND_RANGE, '#f5c85b', 'whirlwind');
    world.spawnParticles(p.x, p.y - 10, '#f5c85b', 18);
    world.renderer.triggerShake(6.5);
    audio.playWhirlwind();

    for (const en of this.enemies) {
      if (en.dead) continue;
      const d = Math.hypot(en.x - p.x, en.y - p.y);
      if (d <= CONFIG.PLAYER.WHIRLWIND_RANGE + en.radius) {
        const ang = Math.atan2(en.y - p.y, en.x - p.x);
        const isCrit = Math.random() < stats.critChance + 0.1;
        const dmg = stats.atk * 1.65 * (isCrit ? 1.5 : 1);
        this.damageEnemy(en, dmg, isCrit, ang, world);
      }
    }

    bus.emit('state_changed');
    return true;
  }

  damageEnemy(en, rawDamage, isCrit, knockAngle, world) {
    const finalDmg = Math.max(2, Math.round(rawDamage - en.def * 0.55));
    en.hp -= finalDmg;
    en.hitFlash = 0.16;
    en.vx = Math.cos(knockAngle) * (isCrit ? 240 : 155);
    en.vy = Math.sin(knockAngle) * (isCrit ? 240 : 155);

    audio.playHit(isCrit);
    world.spawnParticles(en.x, en.y - 16, isCrit ? '#f5c85b' : '#ef5347', isCrit ? 12 : 7);
    world.addFloatingText(
      en.x + (Math.random() - 0.5) * 14,
      en.y - 38,
      isCrit ? `💥 ${finalDmg}!` : `-${finalDmg}`,
      isCrit ? '#f5c85b' : '#fff5e0'
    );

    if (en.hp <= 0) {
      en.dead = true;
      en.respawnTimer = CONFIG.COMBAT.ENEMY_RESPAWN_SEC;
      this.onEnemyDefeated(en, world);
    }
  }

  onEnemyDefeated(en, world) {
    const def = GameData.enemies[en.type];
    state.stats.kills = (state.stats.kills || 0) + 1;

    const goldDrop = def.goldMin + Math.floor(Math.random() * (def.goldMax - def.goldMin + 1));
    state.gold += goldDrop;
    world.spawnParticles(en.x, en.y - 10, '#f5c85b', 16);
    world.addFloatingText(en.x, en.y - 52, `+${goldDrop} 🪙  +${def.xpReward} XP`, '#f5c85b');

    let dropOffset = 0;
    for (const d of def.drops || []) {
      if (Math.random() <= d.chance) {
        const added = addItem(d.id, 1);
        if (added > 0) {
          recordGathered(d.id, added);
          const item = GameData.itemMap[d.id];
          dropOffset += 16;
          world.addFloatingText(en.x, en.y - 52 - dropOffset, `+1 ${item.icon} ${item.name}`, '#56c286');
        }
      }
    }

    const leveled = addXP(def.xpReward);
    saveGame();
    bus.emit('state_changed');
    if (leveled) bus.emit('level_up', { level: state.level });
  }

  damagePlayer(en, world) {
    const stats = getPlayerStats();
    const dmg = Math.max(1, Math.round(en.atk * (0.88 + Math.random() * 0.24) - stats.def * 0.7));
    state.hp = Math.max(0, state.hp - dmg);
    world.player.hitFlash = 0.22;
    world.renderer.triggerShake(5);
    audio.playHurt();
    world.spawnParticles(world.player.x, world.player.y - 18, '#d4382c', 8);
    world.addFloatingText(world.player.x, world.player.y - 46, `-${dmg} HP`, '#ff7b72');

    if (state.hp <= 0) {
      const fee = Math.min(30, Math.floor(state.gold * 0.1));
      state.gold = Math.max(0, state.gold - fee);
      state.hp = Math.round(stats.maxHp * 0.75);
      state.energy = stats.maxEnergy;
      world.player.x = world.island.spawn.x;
      world.player.y = world.island.spawn.y;
      world.clearMoveTarget();
      bus.emit('toast', `🛡️ Rescatado en el Ágora (${fee > 0 ? `-${fee} oro por curación` : 'sin costo'}).`);
    }

    saveGame();
    bus.emit('state_changed');
  }
}

export const combat = new CombatSystem();
