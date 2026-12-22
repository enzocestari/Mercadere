import { GameData, state, addItem, removeItem, recordGathered, addXP, saveGame } from '../engine/state.js';
import { audio } from '../engine/audio.js';

export class WorldSystem {
  constructor(renderer, onUIEvent) {
    this.renderer = renderer;
    this.onUIEvent = onUIEvent;
    this.island = null;
    this.nodes = [];
    this.particles = [];
    this.floatingTexts = [];
    this.nearestTarget = null;

    this.player = {
      x: 620,
      y: 540,
      speed: 200,
      facing: 1,
      moving: false,
      walkCycle: 0,
      swingTimer: 0,
      swingIcon: '🪓'
    };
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
    this.particles = [];
    this.floatingTexts = [];
    this.generateNodes(isl);
    saveGame();
  }

  generateNodes(isl) {
    this.nodes = [];
    let seed = isl.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const placeNode = (kind, itemId) => {
      const item = GameData.itemMap[itemId];
      for (let tries = 0; tries < 40; tries++) {
        const x = 195 + rand() * (isl.size.w - 390);
        const y = 185 + rand() * (isl.size.h - 370);
        if (this.isBlockedForSpawn(x, y)) continue;
        this.nodes.push({
          kind,
          item: itemId,
          tier: item ? item.tier : 1,
          x,
          y,
          hp: 2 + (item ? item.tier : 1),
          maxHp: 2 + (item ? item.tier : 1),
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

  isBlockedForSpawn(x, y) {
    if (x > 310 && x < 920 && y > 260 && y < 650) return true;
    if (x > 530 && x < 720 && y > 620) return true;
    for (const n of this.nodes) {
      if (Math.hypot(n.x - x, n.y - y) < 62) return true;
    }
    return false;
  }

  update(dt, inputVec, paused = false) {
    const p = this.player;
    if (!paused) {
      const mag = Math.hypot(inputVec.x, inputVec.y);
      if (mag > 0.08) {
        const nx = inputVec.x / Math.max(1, mag);
        const ny = inputVec.y / Math.max(1, mag);
        const nextX = p.x + nx * p.speed * dt;
        const nextY = p.y + ny * p.speed * dt;

        if (!this.collides(nextX, p.y)) p.x = nextX;
        if (!this.collides(p.x, nextY)) p.y = nextY;

        if (Math.abs(nx) > 0.1) p.facing = nx > 0 ? 1 : -1;
        p.moving = true;
        p.walkCycle += dt;
      } else {
        p.moving = false;
      }

      state.timeOfDay += dt * 0.0045;
      if (state.timeOfDay >= 1) {
        state.timeOfDay = 0.2;
        this.onUIEvent('day_rollover');
      }
    } else {
      p.moving = false;
    }

    if (p.swingTimer > 0) p.swingTimer = Math.max(0, p.swingTimer - dt);

    for (const n of this.nodes) {
      if (n.hitFlash > 0) n.hitFlash -= dt;
      if (n.depleted) {
        n.respawnTimer -= dt;
        if (n.respawnTimer <= 0) {
          n.depleted = false;
          n.hp = n.maxHp;
        }
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 240 * dt;
      pt.life -= dt * 1.8;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 34 * dt;
      ft.life -= dt * 0.9;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    this.findNearestTarget();
  }

  collides(x, y) {
    const isl = this.island;
    const dock = isl.buildings.find((b) => b.type === 'dock');
    const onPier = dock && x > dock.x + 25 && x < dock.x + dock.w - 25 && y >= dock.y && y <= dock.y + 110;
    if (onPier) return false;

    if (x < 145 || x > isl.size.w - 145 || y < 145 || y > isl.size.h - 140) return true;
    for (const b of isl.buildings) {
      if (b.type === 'dock') continue;
      if (x > b.x - 10 && x < b.x + b.w + 10 && y > b.y + 10 && y < b.y + b.h + 12) return true;
    }
    return false;
  }

  findNearestTarget() {
    const p = this.player;
    const candidates = [];

    for (const b of this.island.buildings) {
      const cx = b.x + b.w / 2;
      const cy = b.type === 'dock' ? b.y + 55 : b.y + b.h;
      const d = Math.hypot(cx - p.x, cy - p.y);
      if (d < 92) {
        candidates.push({ d, kind: 'building', ref: b, x: cx, y: cy, icon: b.icon, label: b.label });
      }
    }

    const farmState = state.farms[this.island.id] || {};
    this.island.farmPlots.forEach((plot, idx) => {
      const d = Math.hypot(plot.x - p.x, plot.y - p.y);
      if (d < 56) {
        const crop = farmState[idx];
        let label = 'Plantar';
        let icon = '🌱';
        if (crop) {
          const ready = (Date.now() - crop.plantedAt) / 1000 >= crop.growSeconds;
          label = ready ? 'Cosechar' : 'Creciendo';
          icon = ready ? '🌾' : '⏳';
        }
        candidates.push({ d, kind: 'farm', index: idx, x: plot.x, y: plot.y, icon, label });
      }
    });

    for (const spot of this.island.resources.fish) {
      const d = Math.hypot(spot.x - p.x, spot.y - p.y);
      if (d < 94) {
        candidates.push({ d, kind: 'fish', ref: spot, x: spot.x, y: spot.y, icon: '🎣', label: 'Pescar' });
      }
    }

    for (const n of this.nodes) {
      if (n.depleted) continue;
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d < 68) {
        candidates.push({
          d,
          kind: n.kind,
          ref: n,
          x: n.x,
          y: n.y,
          icon: n.kind === 'tree' ? '🪓' : '⛏️',
          label: n.kind === 'tree' ? 'Talar' : 'Picar'
        });
      }
    }

    candidates.sort((a, b) => a.d - b.d);
    this.nearestTarget = candidates[0] || null;
  }

  performAction() {
    const t = this.nearestTarget;
    if (!t) return;

    if (t.kind === 'building') {
      const map = { market: 'market', forge: 'forge', guild: 'quests', dock: 'map' };
      this.onUIEvent('open_modal', map[t.ref.type] || 'market');
      return;
    }

    if (t.kind === 'fish') {
      if (state.energy < 6) return this.noEnergy();
      audio.playSplash();
      this.onUIEvent('start_fishing', t.ref);
      return;
    }

    if (t.kind === 'farm') {
      this.handleFarm(t.index, t.x, t.y);
      return;
    }

    if (t.kind === 'tree' || t.kind === 'rock') {
      this.handleGather(t.ref);
    }
  }

  handleGather(node) {
    if (state.energy < 4) return this.noEnergy();

    const isTree = node.kind === 'tree';
    const toolLevel = isTree ? state.tools.axe : state.tools.pickaxe;
    if (toolLevel < node.tier) {
      audio.playError();
      this.addFloatingText(node.x, node.y - 36, `Requiere ${isTree ? 'Hacha' : 'Pico'} Nv.${node.tier}`, '#f87171');
      return;
    }

    this.player.swingTimer = 0.22;
    this.player.swingIcon = isTree ? '🪓' : '⛏️';
    state.energy = Math.max(0, state.energy - 4);
    node.hp -= toolLevel;
    node.hitFlash = 0.16;

    if (isTree) audio.playChop();
    else audio.playMine();

    this.renderer.triggerShake(4);
    this.spawnParticles(node.x, node.y - 16, isTree ? '#d97706' : '#cbd5e1', 8);

    if (node.hp <= 0) {
      node.depleted = true;
      node.respawnTimer = 26;
      const qty = 1 + (toolLevel >= 3 ? 1 : 0);
      const added = addItem(node.item, qty);
      const itemObj = GameData.itemMap[node.item];
      if (added > 0) {
        recordGathered(node.item, added);
        this.addFloatingText(node.x, node.y - 40, `+${added} ${itemObj.icon} ${itemObj.name}`, '#4ade80');
        if (addXP(12 * node.tier)) this.onUIEvent('level_up');
      } else {
        this.addFloatingText(node.x, node.y - 40, '¡Carga llena!', '#fbbf24');
      }
      saveGame();
    }
    this.onUIEvent('hud_refresh');
  }

  handleFarm(plotIndex, x, y) {
    if (!state.farms[this.island.id]) state.farms[this.island.id] = {};
    const farmMap = state.farms[this.island.id];
    const existing = farmMap[plotIndex];

    if (existing) {
      const ready = (Date.now() - existing.plantedAt) / 1000 >= existing.growSeconds;
      if (!ready) {
        const rem = Math.ceil(existing.growSeconds - (Date.now() - existing.plantedAt) / 1000);
        this.addFloatingText(x, y - 24, `Faltan ${rem}s`, '#38bdf8');
        return;
      }
      const bonus = state.tools.hoe >= 3 ? 1 : 0;
      const added = addItem(existing.growsInto, existing.yield + bonus);
      if (added <= 0) {
        this.addFloatingText(x, y - 24, '¡Carga llena!', '#fbbf24');
        return;
      }
      delete farmMap[plotIndex];
      recordGathered(existing.growsInto, added);
      audio.playPlant();
      this.spawnParticles(x, y - 8, '#facc15', 10);
      const out = GameData.itemMap[existing.growsInto];
      this.addFloatingText(x, y - 30, `+${added} ${out.icon} ${out.name}`, '#fde047');
      if (addXP(18)) this.onUIEvent('level_up');
      saveGame();
      this.onUIEvent('hud_refresh');
      return;
    }

    const ownedSeeds = GameData.items.filter((i) => i.category === 'seed' && (state.inventory[i.id] || 0) > 0);
    if (ownedSeeds.length === 0) {
      audio.playError();
      this.addFloatingText(x, y - 26, 'Compra semillas en Mercado', '#fbbf24');
      return;
    }

    const seed = ownedSeeds.find((s) => s.id === state.activeSeedId) || ownedSeeds[0];
    state.activeSeedId = seed.id;

    if (state.energy < 5) return this.noEnergy();
    removeItem(seed.id, 1);
    state.energy = Math.max(0, state.energy - 5);
    const speedFactor = 1 - (state.tools.hoe - 1) * 0.14;
    farmMap[plotIndex] = {
      seedId: seed.id,
      growsInto: seed.growsInto,
      yield: seed.yield,
      plantedAt: Date.now(),
      growSeconds: Math.max(8, Math.round(seed.growSeconds * speedFactor))
    };
    audio.playPlant();
    this.spawnParticles(x, y, '#84cc16', 7);
    this.addFloatingText(x, y - 26, `🌱 ${seed.name}`, '#a3e635');
    saveGame();
    this.onUIEvent('hud_refresh');
  }

  noEnergy() {
    audio.playError();
    this.addFloatingText(this.player.x, this.player.y - 45, 'Sin energía · Toca 🌙 Día+', '#f87171');
  }

  spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 140,
        vy: -60 - Math.random() * 110,
        size: 3 + Math.random() * 4,
        color,
        life: 1
      });
    }
  }

  addFloatingText(x, y, text, color = '#fff') {
    this.floatingTexts.push({ x, y, text, color, life: 1.25 });
  }
}
