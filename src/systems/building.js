import { CONFIG } from '../config/constants.js';
import {
  GameData,
  state,
  hasMaterials,
  consumeMaterials,
  getAllConstructions,
  getIslandConstructions,
  addItem,
  removeItem,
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
    this.activeKitItemId = null;
    this.activeCarriedChest = null;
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
    if (islandId !== 'isla_refugio') {
      return { ok: false, reason: 'Solo puedes colocar edificios en tu Isla Privada' };
    }
    if (def.unique && this.hasUniqueBuilt(buildingId)) {
      return { ok: false, reason: 'Edificio único ya construido (máx. 1)' };
    }
    return { ok: true };
  }

  canAfford(buildingId) {
    const def = GameData.buildingMap[buildingId];
    if (!def) return false;
    return state.gold >= (def.goldCost || 0) && hasMaterials(def.materials);
  }

  // Fabrica el kit de edificio y lo guarda en Inventario > Edificios
  craftBuildingKit(buildingId) {
    const def = GameData.buildingMap[buildingId];
    if (!def) return { ok: false, reason: 'Plano inválido' };
    if (def.unique && this.hasUniqueBuilt(buildingId)) {
      audio.playError();
      return { ok: false, reason: 'Edificio único ya construido' };
    }
    if (!this.canAfford(buildingId)) {
      audio.playError();
      return { ok: false, reason: 'Falta oro o materiales' };
    }
    const kitItem = GameData.items.find((i) => i.category === 'building' && i.buildingId === buildingId);
    if (!kitItem) return { ok: false, reason: 'Este plano se coloca directo' };

    state.gold -= def.goldCost || 0;
    consumeMaterials(def.materials);
    const added = addItem(kitItem.id, 1);
    if (added <= 0) {
      // Devolver recursos si la bodega estaba llena
      state.gold += def.goldCost || 0;
      for (const m of def.materials || []) addItem(m.id, m.qty);
      audio.playError();
      return { ok: false, reason: 'Bodega llena' };
    }

    audio.playCraft();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, kitItem };
  }

  // Coloca un edificio desde Inventario > Edificios (sin volver a cobrar materiales)
  startPlacementFromInventory(kitItemId, world) {
    const kit = GameData.itemMap[kitItemId];
    if (!kit || kit.category !== 'building' || !kit.buildingId) return false;
    if ((state.inventory[kitItemId] || 0) <= 0) {
      audio.playError();
      bus.emit('toast', 'No tienes este edificio en tu inventario.');
      return false;
    }
    const def = GameData.buildingMap[kit.buildingId];
    if (!def) return false;
    const rule = this.canBuildHere(def.id, world.island?.id);
    if (!rule.ok) {
      audio.playError();
      bus.emit('toast', rule.reason);
      return false;
    }

    this.activeType = def.id;
    this.activeKitItemId = kitItemId;
    const startX = world.player.x + Math.cos(world.player.angle) * 86;
    const startY = world.player.y + Math.sin(world.player.angle) * 86;
    this.updateGhost(world, startX, startY);
    bus.emit('build_mode_changed', { active: true, def });
    return true;
  }

  // Coloca un baúl llevado en la mano (con su nivel y contenido intactos)
  startPlacementFromCarriedChest(world) {
    if (!state.carriedChest) {
      audio.playError();
      bus.emit('toast', 'No llevas ningún baúl en la mano.');
      return false;
    }
    const def = GameData.buildingMap.storage_chest;
    if (!def) return false;
    const rule = this.canBuildHere(def.id, world.island?.id);
    if (!rule.ok) {
      audio.playError();
      bus.emit('toast', rule.reason);
      return false;
    }

    this.activeType = def.id;
    this.activeKitItemId = null;
    this.activeCarriedChest = state.carriedChest;
    const startX = world.player.x + Math.cos(world.player.angle) * 86;
    const startY = world.player.y + Math.sin(world.player.angle) * 86;
    this.updateGhost(world, startX, startY);
    bus.emit('build_mode_changed', {
      active: true,
      def: { ...def, name: `Baúl Nv.${state.carriedChest.level || 1}` }
    });
    return true;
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
    this.activeKitItemId = null;
    this.activeCarriedChest = null;
    const startX = world.player.x + Math.cos(world.player.angle) * 86;
    const startY = world.player.y + Math.sin(world.player.angle) * 86;
    this.updateGhost(world, startX, startY);
    bus.emit('build_mode_changed', { active: true, def });
    return true;
  }

  cancelBuildMode() {
    if (!this.activeType) return;
    this.activeType = null;
    this.activeKitItemId = null;
    this.activeCarriedChest = null;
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

    if (!def.isFarmPlot && isl.spawn && Math.hypot(cx - isl.spawn.x, cy - isl.spawn.y) < radius + 54) {
      return { valid: false, reason: 'Zona de paso del muelle' };
    }

    for (const b of isl.buildings) {
      if (overlapsRect(b.x, b.y, b.w, b.h, 16)) {
        return { valid: false, reason: 'Espacio ocupado por edificio' };
      }
    }

    for (const npc of isl.npcs || []) {
      if (Math.hypot(cx - npc.x, cy - npc.y) < radius + 34) {
        return { valid: false, reason: `Muy cerca de ${npc.name}` };
      }
    }

    for (const r of isl.ruins || []) {
      if (Math.hypot(cx - r.x, cy - r.y) < radius + 52) {
        return { valid: false, reason: 'Sobre ruinas antiguas' };
      }
    }

    for (const plot of isl.farmPlots) {
      if (Math.hypot(cx - plot.x, cy - plot.y) < radius + 28) {
        return { valid: false, reason: 'Sobre parcelas agrícolas' };
      }
    }

    for (const spot of isl.resources?.fish || []) {
      if (Math.hypot(cx - spot.x, cy - spot.y) < radius + 42) {
        return { valid: false, reason: 'Sobre zona de pesca' };
      }
    }

    const placed = getIslandConstructions(isl.id);
    for (const c of placed) {
      const cDef = GameData.buildingMap[c.type];
      if (!cDef) continue;
      if (overlapsRect(c.x - cDef.w / 2, c.y - cDef.h / 2, cDef.w, cDef.h, 10)) {
        return { valid: false, reason: 'Choca con otra construcción' };
      }
    }

    for (const n of world.nodes) {
      if (n.depleted) continue;
      if (Math.hypot(cx - n.x, cy - n.y) < radius + 24) {
        return { valid: false, reason: 'Hay un árbol o roca en medio' };
      }
    }

    if (!def.isFarmPlot && Math.hypot(cx - world.player.x, cy - world.player.y) < radius + 12) {
      return { valid: false, reason: 'Aléjate un paso para construir' };
    }

    return { valid: true, reason: 'Terreno despejado' };
  }

  confirmPlacement(world) {
    if (!this.activeType) return false;
    const def = GameData.buildingMap[this.activeType];
    if (!def) {
      this.cancelBuildMode();
      return false;
    }

    const rule = this.canBuildHere(def.id, world.island?.id || state.currentIslandId);
    if (!rule.ok) {
      audio.playError();
      bus.emit('toast', rule.reason);
      this.cancelBuildMode();
      return false;
    }

    const usingCarried = Boolean(this.activeCarriedChest && state.carriedChest);
    const usingKit = !usingCarried && Boolean(this.activeKitItemId);

    if (usingCarried) {
      // Valid: placing chest carried in hand
    } else if (usingKit) {
      if ((state.inventory[this.activeKitItemId] || 0) <= 0) {
        audio.playError();
        bus.emit('toast', 'Ya no tienes este edificio en tu inventario.');
        this.cancelBuildMode();
        return false;
      }
    } else if (!this.canAfford(def.id)) {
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

    let uid = `b_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`;
    let level = 1;

    if (usingCarried) {
      const carried = state.carriedChest;
      uid = carried.uid || uid;
      level = Math.max(1, Number(carried.level) || 1);
      refuge.restoreChestSnapshot(carried);
      state.carriedChest = null;
    } else if (usingKit) {
      removeItem(this.activeKitItemId, 1);
    } else {
      state.gold -= def.goldCost || 0;
      consumeMaterials(def.materials);
    }

    const list = getIslandConstructions(world.island.id);
    const entry = {
      uid,
      type: def.id,
      x: this.ghost.x,
      y: this.ghost.y,
      level,
      storedLoot: {},
      upgradeProgress: { gold: 0, mats: {} },
      attackTimer: 0
    };
    list.push(entry);

    let leveled = false;
    if (!usingCarried) {
      state.stats.buildingsBuilt = (state.stats.buildingsBuilt || 0) + 1;
      leveled = addXP(38);
    }

    audio.playBuild();
    world.renderer?.triggerShake?.(7);
    world.spawnParticles?.(entry.x, entry.y, '#e5be75', 20, 'shard');
    world.spawnParticles?.(entry.x, entry.y - 12, '#d9cbb3', 12, 'circle');
    world.addFloatingText?.(
      entry.x,
      entry.y - 46,
      usingCarried ? `Baúl Nv.${level} colocado` : `¡Obra lista: ${def.name}!`,
      '#f5c85b'
    );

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
      gold: Math.round((def.goldCost || 25) * nextLv * 0.9),
      materials: (def.materials || []).map((m) => ({ id: m.id, qty: Math.ceil(m.qty * nextLv * 0.75) }))
    };
  }

  getUpgradeProgress(construction) {
    if (!construction.upgradeProgress) {
      construction.upgradeProgress = { gold: 0, mats: {} };
    }
    if (!construction.upgradeProgress.mats) {
      construction.upgradeProgress.mats = {};
    }
    return construction.upgradeProgress;
  }

  depositUpgradeMaterial(islandId, uid, itemId, qty = 1) {
    const c = getIslandConstructions(islandId).find((x) => x.uid === uid);
    if (!c) return { ok: false, reason: 'No encontrado' };
    const cost = this.getUpgradeCost(c);
    const req = cost.materials.find((m) => m.id === itemId);
    if (!req) return { ok: false, reason: 'Material no requerido' };
    const prog = this.getUpgradeProgress(c);
    const deposited = prog.mats[itemId] || 0;
    const needed = Math.max(0, req.qty - deposited);
    const have = state.inventory[itemId] || 0;
    const toDeposit = Math.min(qty, needed, have);
    if (toDeposit <= 0) {
      audio.playError();
      return { ok: false, reason: needed <= 0 ? 'Ya completo' : 'Sin material en mochila' };
    }
    removeItem(itemId, toDeposit);
    prog.mats[itemId] = deposited + toDeposit;
    audio.playPlant();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, deposited: toDeposit };
  }

  depositUpgradeGold(islandId, uid) {
    const c = getIslandConstructions(islandId).find((x) => x.uid === uid);
    if (!c) return { ok: false, reason: 'No encontrado' };
    const cost = this.getUpgradeCost(c);
    const prog = this.getUpgradeProgress(c);
    const needed = Math.max(0, cost.gold - (prog.gold || 0));
    const toDeposit = Math.min(needed, state.gold);
    if (toDeposit <= 0) {
      audio.playError();
      return { ok: false, reason: needed <= 0 ? 'Oro ya completo' : 'Sin oro suficiente' };
    }
    state.gold -= toDeposit;
    prog.gold = (prog.gold || 0) + toDeposit;
    audio.playCoin();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, deposited: toDeposit };
  }

  isUpgradeReady(construction) {
    const def = GameData.buildingMap[construction.type];
    if (!def || (construction.level || 1) >= (def.maxLevel || 1)) return false;
    const cost = this.getUpgradeCost(construction);
    const prog = this.getUpgradeProgress(construction);
    if ((prog.gold || 0) < cost.gold) return false;
    return cost.materials.every((m) => (prog.mats[m.id] || 0) >= m.qty);
  }

  completeDepositedUpgrade(islandId, uid) {
    const c = getIslandConstructions(islandId).find((x) => x.uid === uid);
    if (!c) return { ok: false, reason: 'No encontrado' };
    const def = GameData.buildingMap[c.type];
    if (!def || (c.level || 1) >= (def.maxLevel || 1)) {
      return { ok: false, reason: 'Nivel máximo alcanzado' };
    }
    if (!this.isUpgradeReady(c)) {
      audio.playError();
      return { ok: false, reason: 'Deposita todos los materiales y oro primero' };
    }
    c.level = (c.level || 1) + 1;
    c.upgradeProgress = { gold: 0, mats: {} };

    const leveled = addXP(35 * c.level);
    audio.playUpgrade();
    saveGame();
    bus.emit('state_changed');
    if (leveled) bus.emit('level_up', { level: state.level });
    return { ok: true, name: def.levelNames?.[c.level - 1] || def.name, level: c.level };
  }

  upgradeConstruction(islandId, uid) {
    return this.completeDepositedUpgrade(islandId, uid);
  }

  /**
   * Recoge un baúl físico del mapa para llevarlo en la mano, conservando intactos
   * su nivel actual y todos los ítems/equipo guardados adentro.
   */
  pickupChestToHand(islandId, uid) {
    if (state.carriedChest) {
      audio.playError();
      return { ok: false, reason: 'Ya llevas un baúl en la mano.' };
    }
    const list = getIslandConstructions(islandId);
    const idx = list.findIndex((x) => x.uid === uid && x.type === 'storage_chest');
    if (idx === -1) return { ok: false, reason: 'Baúl no encontrado' };

    const target = list[idx];
    const snapshot = refuge.snapshotChest(target.uid, target.level || 1);
    list.splice(idx, 1);
    state.carriedChest = snapshot;

    audio.playCraft();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, chest: snapshot };
  }

  /**
   * Recoge un baúl vacío o estación portátil del mundo y devuelve su kit 100%
   * intacto al Inventario de Herramientas / Edificios (sin pérdida de materiales).
   */
  pickupStationToInventory(islandId, uid) {
    const list = getIslandConstructions(islandId);
    const idx = list.findIndex((x) => x.uid === uid);
    if (idx === -1) return { ok: false, reason: 'Estructura no encontrada' };

    const target = list[idx];
    if (target.type === 'storage_chest' && !refuge.isChestEmpty(uid)) {
      audio.playError();
      return { ok: false, reason: 'Vacía el baúl antes de recogerlo.' };
    }

    const kitItem = GameData.items.find((i) => i.category === 'building' && i.buildingId === target.type);
    if (!kitItem) {
      return this.demolishConstruction(islandId, uid);
    }

    const added = addItem(kitItem.id, 1);
    if (added <= 0) {
      audio.playError();
      return { ok: false, reason: 'Tu inventario está lleno. Libera 1 celda para recogerlo.' };
    }

    list.splice(idx, 1);
    refuge.cleanupStationData(uid);
    if (state.farms[islandId]?.[`c_${uid}`]) {
      delete state.farms[islandId][`c_${uid}`];
    }

    audio.playCraft();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, kitItem };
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
