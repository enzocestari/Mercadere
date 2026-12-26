import { CONFIG } from '../config/constants.js';
import {
  GameData,
  state,
  hasMaterials,
  consumeMaterials,
  getAllConstructions,
  getIslandConstructions,
  addItem,
  recordGathered,
  addXP,
  saveGame
} from '../core/state.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { isPointInsideIsland } from '../render/textures.js';
import { refuge } from './refuge.js';

export class BuildingSystem {
  constructor() {
    this.activeType = null;
    this.ghost = { x: 0, y: 0, valid: false, reason: '' };
  }

  isBuildMode() {
    return Boolean(this.activeType);
  }

  hasUniqueBuilt(buildingId) {
    const def = GameData.buildingMap[buildingId];
    if (!def || !def.unique) return false;
    return getAllConstructions().some((c) => c.type === buildingId);
  }

  canBuildHere(buildingId, islandId = state.currentIslandId) {
    const def = GameData.buildingMap[buildingId];
    if (!def) return { ok: false, reason: 'Plano inválido' };
    if (def.unique && this.hasUniqueBuilt(buildingId)) {
      return { ok: false, reason: 'Edificio único ya construido (máx. 1)' };
    }
    if (def.refugeOnly && islandId !== 'isla_refugio') {
      return { ok: false, reason: 'Solo construible en tu Isla Refugio' };
    }
    return { ok: true };
  }

  canAfford(buildingId) {
    const def = GameData.buildingMap[buildingId];
    if (!def) return false;
    return state.gold >= def.goldCost && hasMaterials(def.materials);
  }

  startBuildMode(buildingId, world) {
    const def = GameData.buildingMap[buildingId];
    if (!def) return false;
    const rule = this.canBuildHere(buildingId, world.island?.id);
    if (!rule.ok) {
      audio.playError();
      bus.emit('toast', rule.reason);
      return false;
    }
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
    const radius = Math.max(hw, hh);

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

    // Proteger punto de aparición / rescate del Ágora
    if (!def.isFarmPlot && isl.spawn && Math.hypot(cx - isl.spawn.x, cy - isl.spawn.y) < radius + 54) {
      return { valid: false, reason: 'Zona de paso del Ágora' };
    }

    // Edificios base de la isla
    for (const b of isl.buildings) {
      if (overlapsRect(b.x, b.y, b.w, b.h, 16)) {
        return { valid: false, reason: 'Espacio ocupado por edificio' };
      }
    }

    // NPCs de la isla
    for (const npc of isl.npcs || []) {
      if (Math.hypot(cx - npc.x, cy - npc.y) < radius + 34) {
        return { valid: false, reason: `Muy cerca de ${npc.name}` };
      }
    }

    // Ruinas decorativas
    for (const r of isl.ruins || []) {
      if (Math.hypot(cx - r.x, cy - r.y) < radius + 52) {
        return { valid: false, reason: 'Sobre ruinas antiguas' };
      }
    }

    // Parcelas base
    for (const plot of isl.farmPlots) {
      if (Math.hypot(cx - plot.x, cy - plot.y) < radius + 28) {
        return { valid: false, reason: 'Sobre parcelas agrícolas' };
      }
    }

    // Zonas de pesca
    for (const spot of isl.resources?.fish || []) {
      if (Math.hypot(cx - spot.x, cy - spot.y) < radius + 42) {
        return { valid: false, reason: 'Sobre zona de pesca' };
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
      if (Math.hypot(cx - n.x, cy - n.y) < radius + 24) {
        return { valid: false, reason: 'Hay un árbol o roca en medio' };
      }
    }

    // Jugador (evitar encerrarse en edificios sólidos)
    if (!def.isFarmPlot && Math.hypot(cx - world.player.x, cy - world.player.y) < radius + 12) {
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
    world.spawnParticles(entry.x, entry.y, '#e5be75', 20, 'shard');
    world.spawnParticles(entry.x, entry.y - 12, '#d9cbb3', 12, 'circle');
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
      materials: (def.materials || []).map((m) => ({ id: m.id, qty: Math.ceil(m.qty * nextLv * 0.75) }))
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

    const leveled = addXP(30 * c.level);
    audio.playUpgrade();
    saveGame();
    bus.emit('state_changed');
    if (leveled) bus.emit('level_up', { level: state.level });
    return { ok: true, name: def.name, level: c.level };
  }

  demolishConstruction(islandId, uid) {
    const list = getIslandConstructions(islandId);
    const idx = list.findIndex((x) => x.uid === uid);
    if (idx === -1) return { ok: false, reason: 'Estructura no encontrada' };

    const target = list[idx];
    if (target.type === 'storage_chest' && !refuge.isChestEmpty(uid)) {
      audio.playError();
      bus.emit('toast', 'Vacía el baúl antes de recogerlo o demolerlo.');
      return { ok: false, reason: 'El baúl contiene ítems' };
    }

    const [removed] = list.splice(idx, 1);
    const def = GameData.buildingMap[removed.type];
    refuge.cleanupStationData(uid);

    let refundGold = 0;
    let liquidatedGold = 0;

    if (def) {
      refundGold = Math.round(def.goldCost * 0.5);
      state.gold += refundGold;
      for (const m of def.materials || []) {
        const refundQty = Math.max(1, Math.floor(m.qty * 0.5));
        const added = addItem(m.id, refundQty);
        const overflow = refundQty - added;
        if (overflow > 0) {
          const item = GameData.itemMap[m.id];
          liquidatedGold += Math.round((item?.basePrice || 4) * 0.5 * overflow);
        }
      }
      if (liquidatedGold > 0) {
        state.gold += liquidatedGold;
      }
    }

    if (state.farms[islandId]?.[`c_${uid}`]) {
      delete state.farms[islandId][`c_${uid}`];
    }

    audio.playChop();
    saveGame();
    bus.emit('state_changed');

    if (liquidatedGold > 0) {
      bus.emit('toast', `Demolido: +${refundGold + liquidatedGold} oro (materiales sobrantes liquidados).`);
    }
    return { ok: true };
  }

  collectProduction(world, construction) {
    const lootEntries = Object.entries(construction.storedLoot || {}).filter(([, qty]) => qty > 0);
    if (lootEntries.length === 0) {
      world.addFloatingText(construction.x, construction.y - 36, 'Sin producción aún (avanza día)', '#cbd5e1');
      return 0;
    }

    let totalAdded = 0;
    let lineIndex = 0;
    let hadOverflow = false;

    for (const [itemId, qty] of lootEntries) {
      const added = addItem(itemId, qty);
      if (added > 0) {
        construction.storedLoot[itemId] -= added;
        if (construction.storedLoot[itemId] <= 0) delete construction.storedLoot[itemId];
        recordGathered(itemId, added);
        const item = GameData.itemMap[itemId];
        world.addFloatingText(
          construction.x,
          construction.y - 44 - lineIndex * 18,
          `+${added} ${item ? item.name : itemId}`,
          '#56c286'
        );
        lineIndex++;
        totalAdded += added;
      }
      if (added < qty) hadOverflow = true;
    }

    if (totalAdded > 0) {
      audio.playCoin();
      world.spawnParticles(construction.x, construction.y - 16, '#56c286', 8, 'circle');
      const leveled = addXP(totalAdded * 2);
      if (hadOverflow) {
        world.addFloatingText(construction.x, construction.y - 44 - lineIndex * 18, '¡Bodega llena! Queda resto', '#f5c85b');
      }
      saveGame();
      bus.emit('state_changed');
      if (leveled) bus.emit('level_up', { level: state.level });
    } else {
      audio.playError();
      world.addFloatingText(construction.x, construction.y - 38, '¡Bodega llena!', '#ff7b72');
    }

    return totalAdded;
  }
}

export const building = new BuildingSystem();
