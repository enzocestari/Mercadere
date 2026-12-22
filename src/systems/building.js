import { CONFIG } from '../config/constants.js';
import {
  GameData,
  state,
  hasMaterials,
  consumeMaterials,
  getIslandConstructions,
  addItem,
  addXP,
  saveGame
} from '../core/state.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { isPointInsideIsland } from '../render/textures.js';

export class BuildingSystem {
  constructor() {
    this.activeType = null;
    this.ghost = { x: 0, y: 0, valid: false, reason: '' };
  }

  isBuildMode() {
    return Boolean(this.activeType);
  }

  canAfford(buildingId) {
    const def = GameData.buildingMap[buildingId];
    if (!def) return false;
    return state.gold >= def.goldCost && hasMaterials(def.materials);
  }

  startBuildMode(buildingId, world) {
    const def = GameData.buildingMap[buildingId];
    if (!def) return false;
    if (!this.canAfford(buildingId)) {
      audio.playError();
      bus.emit('toast', `Necesitas más oro o materiales para construir ${def.name}.`);
      return false;
    }
    this.activeType = buildingId;
    const startX = world.player.x + Math.cos(world.player.angle) * 86;
    const startY = world.player.y + Math.sin(world.player.angle) * 86;
    this.updateGhost(world, startX, startY);
    bus.emit('build_mode_changed', { active: true, def });
    return true;
  }

  cancelBuildMode() {
    if (!this.activeType) return;
    this.activeType = null;
    bus.emit('build_mode_changed', { active: false, def: null });
  }

  updateGhost(world, rawX, rawY) {
    if (!this.activeType || !world.island) return;
    const def = GameData.buildingMap[this.activeType];
    const grid = CONFIG.WORLD.BUILD_GRID;
    const x = Math.round(rawX / grid) * grid;
    const y = Math.round(rawY / grid) * grid;
    const check = this.validatePlacement(world, def, x, y);
    this.ghost = { x, y, valid: check.valid, reason: check.reason };
  }

  validatePlacement(world, def, cx, cy) {
    const isl = world.island;
    const hw = def.w / 2;
    const hh = def.h / 2;

    const corners = [
      [cx - hw, cy - hh],
      [cx + hw, cy - hh],
      [cx - hw, cy + hh],
      [cx + hw, cy + hh]
    ];
    for (const [px, py] of corners) {
      if (!isPointInsideIsland(px, py, isl, 168)) {
        return { valid: false, reason: 'Demasiado cerca de la costa' };
      }
    }

    const overlapsRect = (rx, ry, rw, rh, margin = 10) => (
      cx + hw + margin > rx &&
      cx - hw - margin < rx + rw &&
      cy + hh + margin > ry &&
      cy - hh - margin < ry + rh
    );

    // Edificios base de la isla
    for (const b of isl.buildings) {
      if (overlapsRect(b.x, b.y, b.w, b.h, 16)) {
        return { valid: false, reason: 'Espacio ocupado por edificio' };
      }
    }

    // Ruinas decorativas
    for (const r of isl.ruins || []) {
      if (Math.hypot(cx - r.x, cy - r.y) < Math.max(hw, hh) + 52) {
        return { valid: false, reason: 'Sobre ruinas antiguas' };
      }
    }

    // Parcelas base
    for (const plot of isl.farmPlots) {
      if (Math.hypot(cx - plot.x, cy - plot.y) < Math.max(hw, hh) + 28) {
        return { valid: false, reason: 'Sobre parcelas agrícolas' };
      }
    }

    // Otras construcciones del jugador
    const placed = getIslandConstructions(isl.id);
    for (const c of placed) {
      const cDef = GameData.buildingMap[c.type];
      if (!cDef) continue;
      if (overlapsRect(c.x - cDef.w / 2, c.y - cDef.h / 2, cDef.w, cDef.h, 10)) {
        return { valid: false, reason: 'Choca con otra construcción' };
      }
    }

    // Nodos de recursos activos
    for (const n of world.nodes) {
      if (n.depleted) continue;
      if (Math.hypot(cx - n.x, cy - n.y) < Math.max(hw, hh) + 24) {
        return { valid: false, reason: 'Hay un árbol o roca en medio' };
      }
    }

    // Jugador (evitar encerrarse en edificios sólidos)
    if (!def.isFarmPlot && Math.hypot(cx - world.player.x, cy - world.player.y) < Math.max(hw, hh) + 12) {
      return { valid: false, reason: 'Aléjate un paso para construir' };
    }

    return { valid: true, reason: 'Terreno despejado' };
  }

  confirmPlacement(world) {
    if (!this.activeType) return false;
    const def = GameData.buildingMap[this.activeType];
    if (!def || !this.canAfford(def.id)) {
      audio.playError();
      bus.emit('toast', 'No tienes recursos suficientes.');
      this.cancelBuildMode();
      return false;
    }

    const check = this.validatePlacement(world, def, this.ghost.x, this.ghost.y);
    if (!check.valid) {
      audio.playError();
      world.addFloatingText(this.ghost.x, this.ghost.y - 30, check.reason, '#ef5347');
      return false;
    }

    state.gold -= def.goldCost;
    consumeMaterials(def.materials);

    const list = getIslandConstructions(world.island.id);
    const uid = `b_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`;
    const entry = {
      uid,
      type: def.id,
      x: this.ghost.x,
      y: this.ghost.y,
      level: 1,
      storedLoot: {},
      attackTimer: 0
    };
    list.push(entry);

    state.stats.buildingsBuilt = (state.stats.buildingsBuilt || 0) + 1;
    const leveled = addXP(38);

    audio.playBuild();
    world.renderer.triggerShake(7);
    world.spawnParticles(entry.x, entry.y, '#e5be75', 22);
    world.spawnParticles(entry.x, entry.y - 12, '#d9cbb3', 14);
    world.addFloatingText(entry.x, entry.y - 46, `🏛️ ¡Obra lista: ${def.name}!`, '#f5c85b');

    this.cancelBuildMode();
    saveGame();
    bus.emit('state_changed');
    if (leveled) bus.emit('level_up', { level: state.level });
    return true;
  }

  getUpgradeCost(construction) {
    const def = GameData.buildingMap[construction.type];
    const nextLv = (construction.level || 1) + 1;
    return {
      gold: Math.round(def.goldCost * nextLv * 0.9),
      materials: def.materials.map((m) => ({ id: m.id, qty: Math.ceil(m.qty * nextLv * 0.75) }))
    };
  }

  upgradeConstruction(islandId, uid) {
    const list = getIslandConstructions(islandId);
    const c = list.find((x) => x.uid === uid);
    if (!c) return { ok: false, reason: 'No encontrado' };
    const def = GameData.buildingMap[c.type];
    if (!def || (c.level || 1) >= (def.maxLevel || 1)) {
      return { ok: false, reason: 'Nivel máximo alcanzado' };
    }
    const cost = this.getUpgradeCost(c);
    if (state.gold < cost.gold || !hasMaterials(cost.materials)) {
      audio.playError();
      return { ok: false, reason: 'Recursos insuficientes' };
    }
    state.gold -= cost.gold;
    consumeMaterials(cost.materials);
    c.level = (c.level || 1) + 1;
    audio.playUpgrade();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, name: def.name, level: c.level };
  }

  demolishConstruction(islandId, uid) {
    const list = getIslandConstructions(islandId);
    const idx = list.findIndex((x) => x.uid === uid);
    if (idx === -1) return false;
    const [removed] = list.splice(idx, 1);
    const def = GameData.buildingMap[removed.type];
    if (def) {
      state.gold += Math.round(def.goldCost * 0.5);
      for (const m of def.materials) {
        addItem(m.id, Math.max(1, Math.floor(m.qty * 0.5)));
      }
    }
    if (state.farms[islandId]?.[`c_${uid}`]) {
      delete state.farms[islandId][`c_${uid}`];
    }
    audio.playChop();
    saveGame();
    bus.emit('state_changed');
    return true;
  }

  collectProduction(world, construction) {
    if (!construction.storedLoot) return 0;
    let totalAdded = 0;
    for (const [itemId, qty] of Object.entries(construction.storedLoot)) {
      if (qty <= 0) continue;
      const added = addItem(itemId, qty);
      if (added > 0) {
        construction.storedLoot[itemId] -= added;
        if (construction.storedLoot[itemId] <= 0) delete construction.storedLoot[itemId];
        const item = GameData.itemMap[itemId];
        world.addFloatingText(construction.x, construction.y - 42 - totalAdded * 14, `+${added} ${item.icon} ${item.name}`, '#56c286');
        totalAdded += added;
      }
    }
    if (totalAdded > 0) {
      audio.playCoin();
      saveGame();
      bus.emit('state_changed');
    } else {
      world.addFloatingText(construction.x, construction.y - 36, 'Sin producción aún (avanza día)', '#cbd5e1');
    }
    return totalAdded;
  }
}

export const building = new BuildingSystem();
