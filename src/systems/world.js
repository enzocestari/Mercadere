import { CONFIG } from '../config/constants.js';
import {
  GameData,
  state,
  getPlayerStats,
  getIslandConstructions,
  addItem,
  removeItem,
  recordGathered,
  addXP,
  saveGame
} from '../core/state.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { combat } from './combat.js';
import { building } from './building.js';
import { refuge } from './refuge.js';
import { worldLoot } from './loot.js';
import { isPointInsideIsland } from '../render/textures.js';

const MAX_PARTICLES = 150;

export class WorldSystem {
  constructor(renderer) {
    this.renderer = renderer;
    this.island = null;
    this.nodes = [];
    this.particles = [];
    this.ambientMotes = [];
    this.floatingTexts = [];
    this.slashEffects = [];
    this.nearestTarget = null;
    this.moveTarget = null;
    this.hitStopTimer = 0;
    this.pendingGather = null;

    this.player = {
      x: 800,
      y: 635,
      vx: 0,
      vy: 0,
      moveVx: 0,
      moveVy: 0,
      currentSpeed: 0,
      moveMagnitude: 0,
      locoMode: 'idle',
      angle: Math.PI / 2,
      facing: 1,
      moving: false,
      walkCycle: 0,
      swingTimer: 0,
      swingDuration: CONFIG.PLAYER.MELEE_SWING_DURATION,
      swingSeq: 0,
      swingType: 'sword',
      swingIcon: '⚔️',
      hitFlash: 0,
      invulnTimer: 0
    };
  }

  triggerHitStop(seconds = 0.025) {
    this.hitStopTimer = Math.max(this.hitStopTimer, seconds);
  }

  loadIsland(islandId) {
    const isl = GameData.islandMap[islandId] || GameData.islands[0];
    this.island = isl;
    state.currentIslandId = isl.id;
    if (!state.visitedIslands.includes(isl.id)) {
      state.visitedIslands.push(isl.id);
    }

    this.player.x = isl.spawn.x;
    this.player.y = isl.spawn.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.moveVx = 0;
    this.player.moveVy = 0;
    this.player.currentSpeed = 0;
    this.player.moveMagnitude = 0;
    this.player.locoMode = 'idle';
    this.player.moving = false;
    this.player.swingTimer = 0;
    this.player.invulnTimer = 0;
    this.pendingGather = null;
    this.clearMoveTarget();
    this.particles.length = 0;
    this.floatingTexts.length = 0;
    this.slashEffects.length = 0;
    worldLoot.clear();
    this.generateNodes(isl);
    this.generateAmbientMotes(isl);
    combat.spawnIslandEnemies(isl);
    this.renderer.prepareIsland(isl);
    this.renderer.snapCameraTo(this.player.x, this.player.y);
    saveGame();
    bus.emit('state_changed');
  }

  generateAmbientMotes(isl) {
    this.ambientMotes = [];
    for (let i = 0; i < 36; i++) {
      this.ambientMotes.push({
        x: 180 + Math.random() * (isl.size.w - 360),
        y: 180 + Math.random() * (isl.size.h - 360),
        phase: Math.random() * Math.PI * 2,
        speed: 8 + Math.random() * 14,
        size: 1.5 + Math.random() * 2.2
      });
    }
  }

  generateNodes(isl) {
    this.nodes = [];
    let seed = isl.id.split('').reduce((a, c) => a + c.charCodeAt(0) * 13, 17);
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const placeNode = (kind, itemId) => {
      const item = GameData.itemMap[itemId];
      for (let tries = 0; tries < 55; tries++) {
        const x = 195 + rand() * (isl.size.w - 390);
        const y = 195 + rand() * (isl.size.h - 390);
        if (this.isBlockedForSpawn(x, y, isl)) continue;
        const nodeTier = item ? item.tier : 1;
        const maxHp = nodeTier <= 1 ? 100 : 100 + (nodeTier - 1) * 50;
        this.nodes.push({
          kind,
          item: itemId,
          tier: nodeTier,
          x,
          y,
          radius: kind === 'tree' ? 18 : 20,
          variant: Math.floor(rand() * 3),
          hp: maxHp,
          maxHp,
          hitFlash: 0,
          depleted: false,
          respawnTimer: 0
        });
        return;
      }
    };

    for (const t of isl.resources.trees) {
      for (let i = 0; i < t.count; i++) placeNode('tree', t.item);
    }
    for (const r of isl.resources.rocks) {
      for (let i = 0; i < r.count; i++) placeNode('rock', r.item);
    }
  }

  isBlockedForSpawn(x, y, isl) {
    if (!isPointInsideIsland(x, y, isl, 178)) return true;
    const tc = isl.townCenter || { x: 800, y: 520 };
    if (Math.hypot(x - tc.x, y - tc.y) < 300) return true;
    if (x > 690 && x < 910 && y > 540) return true;
    for (const fp of isl.farmPlots) {
      if (Math.hypot(x - fp.x, y - fp.y) < 75) return true;
    }
    for (const r of isl.ruins || []) {
      if (Math.hypot(x - r.x, y - r.y) < 95) return true;
    }
    for (const c of getIslandConstructions(isl.id)) {
      if (Math.hypot(x - c.x, y - c.y) < 88) return true;
    }
    for (const n of this.nodes) {
      if (Math.hypot(n.x - x, n.y - y) < 72) return true;
    }
    return false;
  }

  setLootTarget(lootEnt) {
    if (!lootEnt) return;
    const dist = Math.hypot(lootEnt.x - this.player.x, lootEnt.y - this.player.y);
    if (dist <= 68) {
      worldLoot.pickupByUid(lootEnt.uid, this);
      this.clearMoveTarget();
      return;
    }
    this.moveTarget = {
      x: lootEnt.x,
      y: lootEnt.y,
      ripple: 0.85,
      enemyRef: null,
      npcRef: null,
      constructionRef: null,
      lootRef: lootEnt
    };
  }

  setMoveTarget(worldX, worldY) {
    if (!this.island) return;

    // Prioridad 1: Tocar un botín en el piso
    const tappedLoot = worldLoot.findNearestLoot(worldX, worldY, 64);
    if (tappedLoot) {
      this.setLootTarget(tappedLoot);
      return;
    }

    const tappedEnemy = combat.findNearestEnemy(worldX, worldY, 44);
    if (tappedEnemy) {
      combat.setActiveTarget(tappedEnemy);
      const dist = Math.hypot(tappedEnemy.x - this.player.x, tappedEnemy.y - this.player.y);
      if (dist <= CONFIG.PLAYER.MELEE_RANGE + tappedEnemy.radius) {
        combat.performMeleeAttack(this, tappedEnemy);
        this.clearMoveTarget();
        return;
      }
      this.moveTarget = { x: tappedEnemy.x, y: tappedEnemy.y, ripple: 1.0, enemyRef: tappedEnemy };
      return;
    }

    // Toque directo sobre un NPC para caminar hacia él e interactuar automáticamente
    for (const npc of this.island.npcs || []) {
      if (Math.hypot(worldX - npc.x, worldY - npc.y) <= 44) {
        if (Math.hypot(npc.x - this.player.x, npc.y - this.player.y) <= 84) {
          this.interactWithNpc(npc);
          this.clearMoveTarget();
          return;
        }
        this.moveTarget = { x: npc.x, y: npc.y, ripple: 1.0, enemyRef: null, npcRef: npc };
        return;
      }
    }

    // Toque directo sobre un baúl, mesa de crafteo u otra estación física del mapa
    for (const c of getIslandConstructions(this.island.id)) {
      const def = GameData.buildingMap[c.type];
      if (!def || def.isFarmPlot) continue;
      const hitR = Math.max(36, Math.max(def.w, def.h) * 0.55);
      if (Math.hypot(worldX - c.x, worldY - c.y) <= hitR) {
        const interactR = Math.max(82, Math.max(def.w, def.h) * 0.65 + 48);
        if (Math.hypot(c.x - this.player.x, c.y - this.player.y) <= interactR) {
          this.interactWithConstruction(c);
          this.clearMoveTarget();
          return;
        }
        this.moveTarget = { x: c.x, y: c.y, ripple: 1.0, enemyRef: null, npcRef: null, constructionRef: c };
        return;
      }
    }

    this.moveTarget = {
      x: Math.max(150, Math.min(this.island.size.w - 150, worldX)),
      y: Math.max(150, Math.min(this.island.size.h - 140, worldY)),
      ripple: 1.0,
      enemyRef: null,
      npcRef: null,
      constructionRef: null,
      lootRef: null
    };
  }

  clearMoveTarget() {
    this.moveTarget = null;
  }

  interactWithConstruction(c) {
    if (!c || !this.island) return;
    const def = GameData.buildingMap[c.type];
    if (!def) return;
    audio.playPlant();
    if (c.type === 'furnace') {
      bus.emit('open_modal', { type: 'furnace', uid: c.uid, islandId: this.island.id });
    } else if (c.type === 'storage_chest') {
      bus.emit('open_modal', { type: 'chest', uid: c.uid, islandId: this.island.id });
    } else if (c.type === 'workbench') {
      bus.emit('open_modal', { type: 'craft', uid: c.uid, islandId: this.island.id });
    } else if (c.type === 'build_table') {
      bus.emit('open_modal', { type: 'build', uid: c.uid, islandId: this.island.id });
    } else if (def.dailyYield) {
      building.collectProduction(this, c);
    } else {
      bus.emit('open_modal', { type: 'station', uid: c.uid, islandId: this.island.id });
    }
  }

  interactWithNpc(npc) {
    if (!npc) return;
    audio.playPlant();
    if (npc.role === 'refuge') {
      bus.emit('travel_instant', 'isla_refugio');
    } else if (npc.role === 'safety') {
      bus.emit('travel_instant', 'isla_verde');
    } else if (npc.role === 'alchemy') {
      bus.emit('open_modal', 'alchemy');
    } else if (npc.role === 'map') {
      bus.emit('open_modal', 'map');
    } else if (npc.role === 'quests') {
      bus.emit('open_modal', 'quests');
    } else if (npc.role === 'craft') {
      bus.emit('open_modal', 'blacksmith');
    } else {
      bus.emit('open_modal', 'market');
    }
  }

  update(dt, input, paused = false) {
    // Micro-pausa de impacto (Hit-stop) para peso ARPG en golpes fuertes
    if (!paused && this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    const p = this.player;
    const stats = getPlayerStats();

    if (p.swingTimer > 0) p.swingTimer = Math.max(0, p.swingTimer - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);

    if (!paused && this.pendingGather) {
      this.pendingGather.timer -= dt;
      if (this.pendingGather.timer <= 0) {
        const g = this.pendingGather;
        this.pendingGather = null;
        this.resolvePendingGather(g);
      }
    }

    if (!paused && this.island) {
      // Empuje físico del héroe al recibir golpes o dar un paso de golpe
      if (Math.abs(p.vx) > 4 || Math.abs(p.vy) > 4) {
        const kx = p.x + p.vx * dt;
        const ky = p.y + p.vy * dt;
        if (!this.collidesPoint(kx, p.y)) p.x = kx;
        if (!this.collidesPoint(p.x, ky)) p.y = ky;
        const fric = Math.exp(-12 * dt);
        p.vx *= fric;
        p.vy *= fric;
      } else {
        p.vx = 0;
        p.vy = 0;
      }

      let dirX = 0;
      let dirY = 0;
      let desiredMag = 0;

      if (input.manual) {
        this.clearMoveTarget();
        const rawMag = input.magnitude !== undefined ? input.magnitude : Math.min(1, Math.hypot(input.x, input.y));
        if (rawMag >= 0.08) {
          const len = Math.hypot(input.x, input.y) || 1;
          dirX = input.x / len;
          dirY = input.y / len;
          desiredMag = Math.min(1, rawMag);
        }
      } else if (this.moveTarget) {
        if (this.moveTarget.enemyRef) {
          if (this.moveTarget.enemyRef.dead) {
            this.clearMoveTarget();
          } else {
            this.moveTarget.x = this.moveTarget.enemyRef.x;
            this.moveTarget.y = this.moveTarget.enemyRef.y;
          }
        } else if (this.moveTarget.lootRef) {
          const liveLoot = worldLoot.items.find((l) => l.uid === this.moveTarget.lootRef.uid);
          if (!liveLoot) {
            this.clearMoveTarget();
          } else {
            this.moveTarget.x = liveLoot.x;
            this.moveTarget.y = liveLoot.y;
          }
        }
        if (this.moveTarget) {
          const dx = this.moveTarget.x - p.x;
          const dy = this.moveTarget.y - p.y;
          const dist = Math.hypot(dx, dy);
          let stopDist = 12;
          if (this.moveTarget.enemyRef) {
            stopDist = CONFIG.PLAYER.MELEE_RANGE - 10;
          } else if (this.moveTarget.lootRef) {
            stopDist = 64;
          } else if (this.moveTarget.npcRef) {
            stopDist = 68;
          } else if (this.moveTarget.constructionRef) {
            const cDef = GameData.buildingMap[this.moveTarget.constructionRef.type];
            stopDist = Math.max(66, (cDef ? Math.max(cDef.w, cDef.h) * 0.55 + 32 : 70));
          }

          if (dist <= stopDist) {
            if (this.moveTarget.enemyRef) {
              combat.performMeleeAttack(this, this.moveTarget.enemyRef);
            } else if (this.moveTarget.lootRef) {
              worldLoot.pickupByUid(this.moveTarget.lootRef.uid, this);
            } else if (this.moveTarget.npcRef) {
              this.interactWithNpc(this.moveTarget.npcRef);
            } else if (this.moveTarget.constructionRef) {
              this.interactWithConstruction(this.moveTarget.constructionRef);
            }
            this.clearMoveTarget();
          } else {
            dirX = dx / dist;
            dirY = dy / dist;
            // Desaceleración progresiva al acercarse al destino para llegada natural sin frenazo brusco
            const rem = dist - stopDist;
            desiredMag = rem < 70 ? 0.25 + (rem / 70) * 0.75 : 1.0;
          }
        }
      }

      if (this.moveTarget && this.moveTarget.ripple > 0) {
        this.moveTarget.ripple = Math.max(0, this.moveTarget.ripple - dt * 1.4);
      }

      // Curva analógica de velocidad: 0.08..0.60 caminata progresiva, >0.60..1.0 carrera suave
      const walkMax = stats.walkSpeed || CONFIG.PLAYER.WALK_SPEED;
      const runMax = stats.speed || CONFIG.PLAYER.BASE_SPEED;
      const minWalkSpeed = 14;
      let targetSpeed = 0;
      if (desiredMag >= 0.08) {
        if (desiredMag <= 0.60) {
          const t = (desiredMag - 0.08) / (0.60 - 0.08);
          targetSpeed = minWalkSpeed + t * (walkMax - minWalkSpeed);
        } else {
          const t = (desiredMag - 0.60) / (1.0 - 0.60);
          targetSpeed = walkMax + t * (runMax - walkMax);
        }
      }

      // Peso físico durante un golpe: reduce deslizamiento lateral mientras ejecuta el tajo
      if (p.swingTimer > 0 && p.swingType !== 'whirlwind') {
        targetSpeed *= 0.35;
      }

      const targetVx = dirX * targetSpeed;
      const targetVy = dirY * targetSpeed;
      const smoothingRate = targetSpeed > 1 ? 8.5 : 11.5;
      const blend = 1 - Math.exp(-smoothingRate * dt);
      p.moveVx += (targetVx - p.moveVx) * blend;
      p.moveVy += (targetVy - p.moveVy) * blend;

      if (targetSpeed === 0 && Math.hypot(p.moveVx, p.moveVy) < 2.2) {
        p.moveVx = 0;
        p.moveVy = 0;
      }

      const prevX = p.x;
      const prevY = p.y;
      const curVelMag = Math.hypot(p.moveVx, p.moveVy);

      if (curVelMag > 0.5) {
        const nextX = p.x + p.moveVx * dt;
        const nextY = p.y + p.moveVy * dt;

        if (!this.collidesPoint(nextX, p.y)) p.x = nextX;
        else p.moveVx *= 0.25;
        if (!this.collidesPoint(p.x, nextY)) p.y = nextY;
        else p.moveVy *= 0.25;

        if (desiredMag >= 0.08 && p.swingTimer <= 0) {
          p.angle = Math.atan2(dirY, dirX);
          if (Math.abs(dirX) > 0.1) p.facing = dirX > 0 ? 1 : -1;
        }
      }

      const actualSpeed = dt > 0.0001 ? Math.hypot(p.x - prevX, p.y - prevY) / dt : 0;
      p.currentSpeed = actualSpeed;

      // Mapear velocidad real desplazada -> magnitud normalizada 0..1 para sincronizar pies con el suelo
      let effectiveMag = 0;
      if (actualSpeed >= 4) {
        if (actualSpeed <= walkMax) {
          const t = Math.max(0, Math.min(1, (actualSpeed - minWalkSpeed) / Math.max(1, walkMax - minWalkSpeed)));
          effectiveMag = 0.08 + t * (0.60 - 0.08);
        } else {
          const t = Math.max(0, Math.min(1, (actualSpeed - walkMax) / Math.max(1, runMax - walkMax)));
          effectiveMag = 0.60 + t * (1.0 - 0.60);
        }
      }
      const magBlend = 1 - Math.exp(-12 * dt);
      p.moveMagnitude += (effectiveMag - p.moveMagnitude) * magBlend;
      if (effectiveMag === 0 && p.moveMagnitude < 0.03) p.moveMagnitude = 0;

      p.moving = p.moveMagnitude >= 0.08;
      if (p.moving) {
        p.walkCycle += dt * (actualSpeed / Math.max(1, walkMax));
        // Polvo sutil en los pies solo al trotar/correr
        if (actualSpeed > walkMax * 0.72 && Math.random() < dt * 4.5 && this.particles.length < MAX_PARTICLES) {
          const ndx = (p.x - prevX) / Math.max(0.001, Math.hypot(p.x - prevX, p.y - prevY));
          this.particles.push({
            x: p.x + (Math.random() - 0.5) * 10,
            y: p.y + 4,
            vx: -ndx * 14 + (Math.random() - 0.5) * 12,
            vy: -8 - Math.random() * 12,
            size: 2.2 + Math.random() * 1.8,
            color: 'rgba(215, 195, 155, 0.65)',
            shape: 'circle',
            life: 0.42,
            gravity: 25
          });
        }
      }

      if (building.isBuildMode() && input.manual) {
        building.updateGhost(
          this,
          p.x + Math.cos(p.angle) * 92,
          p.y + Math.sin(p.angle) * 92
        );
      }

      this.updatePassiveHealing(dt, stats);

      state.timeOfDay += dt * CONFIG.WORLD.DAY_CYCLE_SPEED;
      if (state.timeOfDay >= 1) {
        state.timeOfDay = 0.22;
        bus.emit('day_rollover');
      }
    } else {
      p.moveVx = 0;
      p.moveVy = 0;
      p.currentSpeed = 0;
      p.moveMagnitude = 0;
      p.moving = false;
    }

    combat.update(dt, this, paused);
    worldLoot.update(dt, this, paused);
    refuge.updateFurnaces(dt);

    // Actualizar nodos
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.hitFlash > 0) n.hitFlash = Math.max(0, n.hitFlash - dt);
      if (n.depleted) {
        n.respawnTimer -= dt;
        if (n.respawnTimer <= 0) {
          n.depleted = false;
          n.hp = n.maxHp;
        }
      }
    }

    // Motas atmosféricas
    for (let i = 0; i < this.ambientMotes.length; i++) {
      const m = this.ambientMotes[i];
      m.phase += dt * 1.4;
      m.x += Math.cos(m.phase * 0.7) * m.speed * dt;
      m.y += Math.sin(m.phase) * m.speed * 0.55 * dt;
    }

    // Partículas (O(1) swap-and-pop + rebote en monedas)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += (pt.gravity ?? 210) * dt;
      if (pt.floorY !== undefined && pt.y > pt.floorY && pt.vy > 0) {
        pt.y = pt.floorY;
        pt.vy *= -0.45;
        pt.vx *= 0.65;
      }
      pt.life -= dt * (pt.decay ?? 1.75);
      if (pt.life <= 0) {
        this.particles[i] = this.particles[this.particles.length - 1];
        this.particles.pop();
      }
    }

    // Textos flotantes
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 34 * dt;
      ft.life -= dt * 0.85;
      if (ft.life <= 0) {
        this.floatingTexts[i] = this.floatingTexts[this.floatingTexts.length - 1];
        this.floatingTexts.pop();
      }
    }

    // Efectos de tajo / ondas expansivas
    for (let i = this.slashEffects.length - 1; i >= 0; i--) {
      const fx = this.slashEffects[i];
      const rate = fx.kind === 'whirlwind' ? 2.6 : fx.kind === 'shockwave' ? 2.8 : 4.6;
      fx.life -= dt * rate;
      if (fx.life <= 0) {
        this.slashEffects[i] = this.slashEffects[this.slashEffects.length - 1];
        this.slashEffects.pop();
      }
    }

    this.findNearestTarget();
  }

  updatePassiveHealing(dt, stats) {
    const p = this.player;
    const tc = this.island.townCenter || { x: 800, y: 520 };
    let hpRate = 0;
    let enRate = 0;

    if (this.island.isSafeZone) {
      hpRate += 6.0;
      enRate += 4.0;
    } else if (Math.hypot(p.x - tc.x, p.y - tc.y) < CONFIG.WORLD.TOWN_SAFE_RADIUS) {
      hpRate += 2.5;
      enRate += 1.4;
    }

    if (this.island.isRefuge && stats.refugeBonuses?.asclepiusLevel > 0) {
      hpRate += 5 * stats.refugeBonuses.asclepiusLevel;
      enRate += 3 * stats.refugeBonuses.asclepiusLevel;
    }

    for (const c of getIslandConstructions(this.island.id)) {
      if (c.type !== 'healing_shrine') continue;
      if (Math.hypot(p.x - c.x, p.y - c.y) < CONFIG.PLAYER.SHRINE_HEAL_RADIUS) {
        const def = GameData.buildingMap.healing_shrine;
        hpRate += (def.healRate || 9) * (c.level || 1);
        enRate += 5 * (c.level || 1);
        if (Math.random() < dt * 6 && this.particles.length < MAX_PARTICLES && (state.hp < stats.maxHp || state.energy < stats.maxEnergy)) {
          this.particles.push({
            x: p.x + (Math.random() - 0.5) * 24,
            y: p.y,
            vx: 0,
            vy: -42,
            size: 3,
            color: '#56c286',
            shape: 'circle',
            life: 0.7,
            gravity: -15
          });
        }
      }
    }

    if (hpRate > 0 && state.hp < stats.maxHp) {
      state.hp = Math.min(stats.maxHp, state.hp + hpRate * dt);
    }
    if (enRate > 0 && state.energy < stats.maxEnergy) {
      state.energy = Math.min(stats.maxEnergy, state.energy + enRate * dt);
    }
  }

  collidesPoint(x, y, isEnemy = false) {
    const isl = this.island;
    if (!isl) return true;

    const dock = isl.buildings.find((b) => b.type === 'dock');
    const onPier = !isEnemy && dock && x > dock.x + 22 && x < dock.x + dock.w - 22 && y >= dock.y && y <= dock.y + 130;
    if (onPier) return false;

    if (!isPointInsideIsland(x, y, isl, isEnemy ? 168 : 154)) return true;

    for (const b of isl.buildings) {
      if (b.type === 'dock') continue;
      if (x > b.x - 10 && x < b.x + b.w + 10 && y > b.y + 12 && y < b.y + b.h + 10) return true;
    }

    for (const c of getIslandConstructions(isl.id)) {
      const def = GameData.buildingMap[c.type];
      if (!def || def.isFarmPlot) continue;
      const hw = def.w / 2;
      const hh = def.h / 2;
      const topPad = c.type === 'storage_chest' || c.type === 'workbench' ? -4 : 8;
      if (x > c.x - hw - 6 && x < c.x + hw + 6 && y > c.y - hh + topPad && y < c.y + hh + 6) return true;
    }

    for (const n of this.nodes) {
      if (n.depleted) continue;
      if (Math.hypot(x - n.x, y - n.y) < n.radius + 7) return true;
    }

    return false;
  }

  getAllFarmPlots() {
    const plots = [];
    if (!this.island) return plots;
    this.island.farmPlots.forEach((fp, idx) => {
      plots.push({ key: String(idx), x: fp.x, y: fp.y, isCustom: false });
    });
    for (const c of getIslandConstructions(this.island.id)) {
      if (c.type === 'farm_terrace') {
        plots.push({ key: `c_${c.uid}`, x: c.x, y: c.y, isCustom: true });
      }
    }
    return plots;
  }

  findNearestTarget() {
    if (!this.island) {
      this.nearestTarget = null;
      return;
    }

    const p = this.player;
    const candidates = [];

    const nearEnemy = combat.findNearestEnemy(p.x, p.y, CONFIG.PLAYER.MELEE_RANGE + 32);
    if (nearEnemy) {
      candidates.push({
        priority: 1,
        d: Math.hypot(nearEnemy.x - p.x, nearEnemy.y - p.y),
        kind: 'enemy',
        ref: nearEnemy,
        x: nearEnemy.x,
        y: nearEnemy.y,
        iconKey: 'espada_bronce',
        label: 'Atacar'
      });
    }

    const nearLoot = worldLoot.findNearestLoot(p.x, p.y, 64);
    if (nearLoot && nearLoot.settled) {
      candidates.push({
        priority: 1.25,
        d: Math.hypot(nearLoot.x - p.x, nearLoot.y - p.y),
        kind: 'loot',
        ref: nearLoot,
        x: nearLoot.x,
        y: nearLoot.y,
        iconKey: nearLoot.kind === 'gold' ? 'gold_coin' : 'bag_cargo',
        label: `Recoger`
      });
    }

    // NPCs interactivos (Safety 6 NPCs + Barquero del Refugio)
    const npcIconMap = {
      market: 'market_scales',
      craft: 'craft_anvil',
      alchemy: 'pocion_ambrosia',
      quests: 'quest_scroll',
      refuge: 'refuge_house',
      safety: 'sail_ship',
      map: 'sail_ship'
    };
    const npcLabelMap = {
      market: 'Mercado',
      craft: 'Herrero',
      alchemy: 'Alquimia',
      quests: 'Gremio',
      refuge: 'Refugio',
      safety: 'Safety',
      map: 'Mapa'
    };
    for (const npc of this.island.npcs || []) {
      const d = Math.hypot(npc.x - p.x, npc.y - p.y);
      if (d < 84) {
        candidates.push({
          priority: 1.5,
          d,
          kind: 'npc',
          ref: npc,
          x: npc.x,
          y: npc.y,
          iconKey: npcIconMap[npc.role] || 'hero_shield',
          label: npcLabelMap[npc.role] || npc.name
        });
      }
    }

    const bIconMap = { market: 'market_scales', craft: 'craft_anvil', alchemy: 'pocion_ambrosia', guild: 'quest_scroll', dock: 'sail_ship' };
    for (const b of this.island.buildings) {
      const cx = b.x + b.w / 2;
      const cy = b.type === 'dock' ? b.y + 52 : b.y + b.h;
      const d = Math.hypot(cx - p.x, cy - p.y);
      if (d < CONFIG.PLAYER.INTERACT_BUILDING_RANGE) {
        const shortLabel = b.action === 'safety'
          ? 'Safety'
          : b.type === 'dock'
            ? 'Zarpar'
            : b.type === 'market'
              ? 'Mercado'
              : b.type === 'craft'
                ? 'Forja'
                : b.type === 'alchemy'
                  ? 'Alquimia'
                  : 'Gremio';
        candidates.push({ priority: 2, d, kind: 'building', ref: b, x: cx, y: cy, iconKey: bIconMap[b.type] || 'build_temple', label: shortLabel });
      }
    }

    const stationShortLabels = {
      stone_cottage: 'Casa',
      refuge_house: 'Refugio',
      healing_shrine: 'Templo',
      alchemy_tower: 'Torre',
      private_shipyard: 'Muelle',
      treasure_vault: 'Bóveda',
      hephaestus_anvil: 'Yunque',
      bronze_brazier: 'Brasero',
      market_stall: 'Puesto',
      stone_warehouse: 'Almacén',
      artisan_forge: 'Forja',
      watchtower: 'Torre'
    };

    for (const c of getIslandConstructions(this.island.id)) {
      const def = GameData.buildingMap[c.type];
      if (!def || def.isFarmPlot) continue;
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      const interactR = Math.max(82, Math.max(def.w, def.h) * 0.65 + 48);
      if (d < interactR) {
        const storedQty = Object.values(c.storedLoot || {}).reduce((s, v) => s + v, 0);
        if (c.type === 'furnace') {
          candidates.push({
            priority: 2,
            d,
            kind: 'construction_open',
            ref: c,
            action: { type: 'furnace', uid: c.uid, islandId: this.island.id },
            x: c.x,
            y: c.y,
            iconKey: 'furnace',
            label: 'Horno'
          });
        } else if (c.type === 'storage_chest') {
          candidates.push({
            priority: 2,
            d,
            kind: 'construction_open',
            ref: c,
            action: { type: 'chest', uid: c.uid, islandId: this.island.id },
            x: c.x,
            y: c.y,
            iconKey: 'storage_chest',
            label: 'Baúl'
          });
        } else if (c.type === 'workbench') {
          candidates.push({
            priority: 2,
            d,
            kind: 'construction_open',
            ref: c,
            action: { type: 'craft', uid: c.uid, islandId: this.island.id },
            x: c.x,
            y: c.y,
            iconKey: 'workbench',
            label: 'Crafteo'
          });
        } else if (c.type === 'build_table') {
          candidates.push({
            priority: 2,
            d,
            kind: 'construction_open',
            ref: c,
            action: { type: 'build', uid: c.uid, islandId: this.island.id },
            x: c.x,
            y: c.y,
            iconKey: 'build_temple',
            label: 'Obra'
          });
        } else if (def.dailyYield) {
          candidates.push({
            priority: 2,
            d,
            kind: 'construction_collect',
            ref: c,
            x: c.x,
            y: c.y,
            iconKey: storedQty > 0 ? 'bag_cargo' : def.iconKey,
            label: storedQty > 0 ? 'Recoger' : 'Taller'
          });
        } else {
          candidates.push({
            priority: 2,
            d,
            kind: 'construction_open',
            ref: c,
            action: { type: 'station', uid: c.uid, islandId: this.island.id },
            x: c.x,
            y: c.y,
            iconKey: def.iconKey,
            label: stationShortLabels[c.type] || 'Usar'
          });
        }
      }
    }

    const farmState = state.farms[this.island.id] || {};
    for (const plot of this.getAllFarmPlots()) {
      const d = Math.hypot(plot.x - p.x, plot.y - p.y);
      if (d < CONFIG.PLAYER.INTERACT_FARM_RANGE) {
        const crop = farmState[plot.key];
        let label = 'Plantar';
        let iconKey = 'semilla_trigo';
        if (crop) {
          const ready = (Date.now() - crop.plantedAt) / 1000 >= crop.growSeconds;
          label = ready ? 'Cosechar' : 'Cultivo';
          iconKey = ready ? 'trigo' : 'farm_terrace';
        }
        candidates.push({ priority: 2, d, kind: 'farm', plotKey: plot.key, x: plot.x, y: plot.y, iconKey, label });
      }
    }

    for (const spot of this.island.resources.fish) {
      const d = Math.hypot(spot.x - p.x, spot.y - p.y);
      if (d < CONFIG.PLAYER.INTERACT_FISH_RANGE) {
        candidates.push({ priority: 2, d, kind: 'fish', ref: spot, x: spot.x, y: spot.y, iconKey: 'tool_rod', label: 'Pescar' });
      }
    }

    for (const n of this.nodes) {
      if (n.depleted) continue;
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d < CONFIG.PLAYER.INTERACT_NODE_RANGE) {
        candidates.push({
          priority: 2,
          d,
          kind: n.kind,
          ref: n,
          x: n.x,
          y: n.y,
          iconKey: n.kind === 'tree' ? 'tool_axe' : 'tool_pickaxe',
          label: n.kind === 'tree' ? 'Talar' : 'Picar'
        });
      }
    }

    candidates.sort((a, b) => (a.priority - b.priority) || (a.d - b.d));
    this.nearestTarget = candidates[0] || null;
  }

  performAction() {
    if (building.isBuildMode()) {
      building.confirmPlacement(this);
      return;
    }

    const t = this.nearestTarget;
    if (!t) {
      if (!this.island?.isSafeZone) {
        combat.performMeleeAttack(this, null);
      }
      return;
    }

    if (t.kind === 'enemy') {
      combat.performMeleeAttack(this, t.ref);
      return;
    }

    if (t.kind === 'loot') {
      worldLoot.pickupByUid(t.ref.uid, this);
      return;
    }

    if (t.kind === 'npc') {
      this.interactWithNpc(t.ref);
      return;
    }

    if (t.kind === 'building') {
      if (t.ref.action === 'safety') {
        bus.emit('travel_instant', 'isla_verde');
        return;
      }
      if (t.ref.type === 'alchemy') {
        bus.emit('open_modal', 'alchemy');
        return;
      }
      const map = { market: 'market', craft: 'blacksmith', guild: 'quests', dock: 'map' };
      bus.emit('open_modal', map[t.ref.type] || 'market');
      return;
    }

    if (t.kind === 'construction_open') {
      bus.emit('open_modal', t.action);
      return;
    }

    if (t.kind === 'construction_collect') {
      building.collectProduction(this, t.ref);
      return;
    }

    if (t.kind === 'fish') {
      if ((state.tools.rod || 0) <= 0) {
        audio.playError();
        this.addFloatingText(this.player.x, this.player.y - 44, 'Fabrica una Caña en tu Mesa de Crafteo', '#f5c85b');
        return;
      }
      if (state.energy < CONFIG.PLAYER.FISH_ENERGY) return this.noEnergy();
      audio.playSplash();
      bus.emit('start_fishing', t.ref);
      return;
    }

    if (t.kind === 'farm') {
      this.handleFarm(t.plotKey, t.x, t.y);
      return;
    }

    if (t.kind === 'tree' || t.kind === 'rock') {
      this.handleGather(t.ref);
    }
  }

  handleGather(node) {
    if (this.player.swingTimer > 0) return;

    const activeHand = state.equipment?.activeHand || 'none';
    const hasSwordInHand =
      activeHand === 'weapon' && state.equipment?.weapon && state.equipment.weapon !== 'none';
    if (hasSwordInHand) {
      audio.playError();
      this.addFloatingText(node.x, node.y - 38, 'La espada solo sirve contra enemigos', '#ff7b72');
      return;
    }

    if (state.energy < CONFIG.PLAYER.GATHER_ENERGY) return this.noEnergy();

    const isTree = node.kind === 'tree';
    const matchingToolKey = isTree ? 'axe' : 'pickaxe';
    const ownedMatchLevel = state.tools[matchingToolKey] || 0;

    // Daño por golpe según herramienta equipada:
    // Mano vacía o herramienta incorrecta: 5 | Nv.1: 10 | Nv.2 Hierro: 18 | Nv.3 Bronce: 28 | Nv.4 Plata: 40 | Nv.5 Acero: 55 | Nv.6 Mitril: 75
    const TOOL_DAMAGE_TABLE = [5, 10, 18, 28, 40, 55, 75];
    let effectiveLevel = 0;
    if (activeHand === matchingToolKey) {
      effectiveLevel = ownedMatchLevel;
    } else if (activeHand === 'none' && ownedMatchLevel > 0) {
      // Si tiene la herramienta pero eligió mano vacía, pega a mano (5 daño)
      effectiveLevel = 0;
    } else if (!activeHand) {
      effectiveLevel = ownedMatchLevel;
    }

    // Nodos Tier 2+ siguen requiriendo la herramienta correspondiente de ese nivel
    if (node.tier > 1 && ownedMatchLevel < node.tier) {
      audio.playError();
      this.addFloatingText(node.x, node.y - 38, `Requiere ${isTree ? 'Hacha' : 'Pico'} Nv.${node.tier}`, '#ff7b72');
      return;
    }

    this.player.angle = Math.atan2(node.y - this.player.y, node.x - this.player.x);
    this.player.facing = node.x >= this.player.x ? 1 : -1;
    // Cadencia realista sincronizada con el tajo: impacto exacto a mitad de la animación
    const swingDur = effectiveLevel > 0 ? CONFIG.PLAYER.GATHER_SWING_TOOL : CONFIG.PLAYER.GATHER_SWING_HAND;
    this.player.swingDuration = swingDur;
    this.player.swingTimer = swingDur;
    this.player.swingSeq = (this.player.swingSeq || 0) + 1;
    this.player.swingType = isTree ? 'axe' : 'pick';
    state.energy = Math.max(0, state.energy - CONFIG.PLAYER.GATHER_ENERGY);

    const hitPower = TOOL_DAMAGE_TABLE[Math.max(0, Math.min(TOOL_DAMAGE_TABLE.length - 1, effectiveLevel))] || 5;
    this.pendingGather = {
      timer: swingDur * 0.45,
      node,
      isTree,
      effectiveLevel,
      hitPower
    };
    bus.emit('state_changed');
  }

  resolvePendingGather(g) {
    const { node, isTree, effectiveLevel, hitPower } = g;
    if (!node || node.depleted) return;

    node.hp = Math.max(0, node.hp - hitPower);
    node.hitFlash = 0.22;

    if (isTree) audio.playChop();
    else audio.playMine();

    this.renderer.triggerShake(3.8);
    const sparkColor = node.item === 'oro_mineral' ? '#f5c84c' : node.item === 'mitril' ? '#38bdf8' : isTree ? '#c4863b' : '#cbd5e1';
    this.spawnParticles(node.x, node.y - 16, sparkColor, 9, 'shard');
    this.addFloatingText(
      node.x + (Math.random() - 0.5) * 12,
      node.y - (isTree ? 44 : 28),
      `-${hitPower}`,
      hitPower >= 10 ? '#f8d275' : '#e2e8f0'
    );

    if (node.hp <= 0) {
      node.depleted = true;
      node.respawnTimer = 25;
      const qty = 1 + (effectiveLevel >= 3 ? 1 : 0);
      const added = addItem(node.item, qty);
      const itemObj = GameData.itemMap[node.item];
      if (added > 0) {
        recordGathered(node.item, added);
        this.addFloatingText(node.x, node.y - 42, `+${added} ${itemObj.name}`, '#56c286');
        if (isTree && Math.random() < 0.26 && addItem('resina_ambar', 1) > 0) {
          this.addFloatingText(node.x, node.y - 60, '+1 Ámbar del Olivo', '#f5c85b');
        } else if (!isTree && node.tier >= 2 && Math.random() < 0.24) {
          const gem = node.tier >= 3 ? 'rubi' : 'plata';
          if (addItem(gem, 1) > 0) {
            this.addFloatingText(node.x, node.y - 60, `+1 ${GameData.itemMap[gem].name}`, '#fda4af');
          }
        }
        if (addXP(12 * node.tier)) bus.emit('level_up', { level: state.level });
      } else {
        this.addFloatingText(node.x, node.y - 42, '¡Bodega llena!', '#f5c85b');
      }
      saveGame();
    }
    bus.emit('state_changed');
  }

  handleFarm(plotKey, x, y) {
    if (!state.farms[this.island.id]) state.farms[this.island.id] = {};
    const farmMap = state.farms[this.island.id];
    const existing = farmMap[plotKey];

    if (existing) {
      const ready = (Date.now() - existing.plantedAt) / 1000 >= existing.growSeconds;
      if (!ready) {
        const rem = Math.ceil(existing.growSeconds - (Date.now() - existing.plantedAt) / 1000);
        this.addFloatingText(x, y - 24, `Faltan ${rem}s`, '#67bfe0');
        return;
      }
      const bonus = state.tools.hoe >= 3 ? 1 : 0;
      const added = addItem(existing.growsInto, existing.yield + bonus);
      if (added <= 0) {
        this.addFloatingText(x, y - 24, '¡Bodega llena!', '#f5c85b');
        return;
      }
      delete farmMap[plotKey];
      recordGathered(existing.growsInto, added);
      audio.playPlant();
      this.spawnParticles(x, y - 8, '#f5c85b', 10, 'circle');
      const out = GameData.itemMap[existing.growsInto];
      this.addFloatingText(x, y - 30, `+${added} ${out.name}`, '#fae096');
      if (Math.random() < 0.35 && addItem('hierba_olimpo', 1) > 0) {
        this.addFloatingText(x, y - 48, '+1 Hierba de Asclepio', '#7ee2aa');
      }
      if (addXP(18)) bus.emit('level_up', { level: state.level });
      saveGame();
      bus.emit('state_changed');
      return;
    }

    const ownedSeeds = GameData.items.filter((i) => i.category === 'seed' && (state.inventory[i.id] || 0) > 0);
    if (ownedSeeds.length === 0) {
      audio.playError();
      this.addFloatingText(x, y - 26, 'Compra semillas en Mercado', '#f5c85b');
      return;
    }

    const seed = ownedSeeds.find((s) => s.id === state.activeSeedId) || ownedSeeds[0];
    state.activeSeedId = seed.id;

    if (state.energy < CONFIG.PLAYER.FARM_ENERGY) return this.noEnergy();
    removeItem(seed.id, 1);
    state.energy = Math.max(0, state.energy - CONFIG.PLAYER.FARM_ENERGY);
    const speedFactor = 1 - (state.tools.hoe - 1) * 0.14;
    farmMap[plotKey] = {
      seedId: seed.id,
      growsInto: seed.growsInto,
      yield: seed.yield,
      plantedAt: Date.now(),
      growSeconds: Math.max(8, Math.round(seed.growSeconds * speedFactor))
    };
    audio.playPlant();
    this.spawnParticles(x, y, '#84cc16', 8, 'circle');
    this.addFloatingText(x, y - 26, `Plantado: ${seed.name}`, '#a3e635');
    saveGame();
    bus.emit('state_changed');
  }

  noEnergy() {
    audio.playError();
    this.addFloatingText(this.player.x, this.player.y - 48, 'Sin energía · Come Pan o descansa', '#ff7b72');
  }

  addSlashEffect(x, y, angle, radius, color, kind = 'arc') {
    this.slashEffects.push({ x, y, angle, radius, color, kind, life: 1.0 });
  }

  spawnDeathBurst(en) {
    if (en.type === 'obsidian_golem') {
      this.addSlashEffect(en.x, en.y, 0, 62, '#f97316', 'shockwave');
      this.spawnParticles(en.x, en.y - 22, '#242029', 14, 'shard', en.y + 4);
      this.spawnParticles(en.x, en.y - 22, '#f97316', 12, 'circle');
    } else if (en.type && en.type.startsWith('skeleton')) {
      this.spawnParticles(en.x, en.y - 18, '#eae2ce', 12, 'shard', en.y + 4);
      this.spawnParticles(en.x, en.y - 22, '#38bdf8', 9, 'circle');
    } else {
      this.spawnParticles(en.x, en.y - 14, '#d6c3a5', 10, 'circle');
      this.spawnParticles(en.x, en.y - 16, '#9e2a2b', 6, 'shard', en.y + 4);
    }
  }

  spawnParticles(x, y, color, count, shape = 'circle', floorY = undefined) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) break;
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 175,
        vy: -55 - Math.random() * 120,
        size: 3 + Math.random() * 3.8,
        color,
        shape,
        floorY,
        life: 1,
        decay: shape === 'shard' ? 1.45 : 1.75,
        gravity: shape === 'shard' ? 290 : 215
      });
    }
  }

  addFloatingText(x, y, text, color = '#fff') {
    if (this.floatingTexts.length > 28) {
      this.floatingTexts.shift();
    }
    this.floatingTexts.push({ x, y, text, color, life: 1.25 });
  }
}
