import {
  GameData,
  state,
  getAllConstructions,
  getRefugeBonuses,
  addItem,
  removeItem,
  addXP,
  saveGame
} from '../core/state.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';

export const SMELT_RECIPES = [
  {
    id: 'smelt_bronce',
    name: 'Lingote de Bronce',
    oreId: 'cobre',
    oreQty: 2,
    outputId: 'lingote_bronce',
    outputQty: 1,
    seconds: 10,
    minLevel: 1,
    xp: 16
  },
  {
    id: 'smelt_hierro',
    name: 'Lingote de Hierro',
    oreId: 'hierro',
    oreQty: 2,
    outputId: 'lingote_hierro',
    outputQty: 1,
    seconds: 12,
    minLevel: 1,
    xp: 20
  },
  {
    id: 'smelt_acero',
    name: 'Lingote de Acero',
    oreId: 'hierro',
    oreQty: 2,
    outputId: 'lingote_acero',
    outputQty: 1,
    seconds: 16,
    minLevel: 2,
    xp: 28
  },
  {
    id: 'smelt_oro',
    name: 'Lingote de Oro Real',
    oreId: 'oro_mineral',
    oreQty: 2,
    outputId: 'lingote_oro',
    outputQty: 1,
    seconds: 18,
    minLevel: 1,
    xp: 34
  },
  {
    id: 'smelt_oricalco',
    name: 'Lingote de Oricalco',
    oreId: 'mitril',
    oreQty: 2,
    outputId: 'lingote_oricalco',
    outputQty: 1,
    seconds: 22,
    minLevel: 2,
    xp: 52
  }
];

export const FURNACE_FUELS = [
  { id: 'roble', label: 'Madera de Olivo', charges: 2 },
  { id: 'pino', label: 'Ciprés del Egeo', charges: 3 },
  { id: 'carbon', label: 'Carbón de Fragua', charges: 5 }
];

class RefugeSystem {
  // ---------------- HORNOS DE FUNDICIÓN ----------------
  getFurnaceState(uid) {
    if (!state.furnaces) state.furnaces = {};
    if (!state.furnaces[uid]) {
      state.furnaces[uid] = {
        recipeId: 'smelt_bronce',
        oreCount: 0,
        fuelCharges: 0,
        progress: 0,
        outputs: {}
      };
    }
    return state.furnaces[uid];
  }

  getSmeltRecipe(recipeId) {
    return SMELT_RECIPES.find((r) => r.id === recipeId) || SMELT_RECIPES[0];
  }

  selectFurnaceRecipe(uid, recipeId, furnaceLevel = 1) {
    const f = this.getFurnaceState(uid);
    const rec = this.getSmeltRecipe(recipeId);
    if (furnaceLevel < rec.minLevel) {
      audio.playError();
      return { ok: false, reason: `Requiere Alto Horno Nv.${rec.minLevel}` };
    }
    // Si hay mineral de otro tipo cargado, devolverlo a la bodega
    if (f.recipeId !== rec.id && f.oreCount > 0) {
      const prevRec = this.getSmeltRecipe(f.recipeId);
      const returned = addItem(prevRec.oreId, f.oreCount);
      if (returned < f.oreCount) {
        audio.playError();
        return { ok: false, reason: 'Vacía espacio en tu bodega para cambiar mineral' };
      }
      f.oreCount = 0;
      f.progress = 0;
    }
    f.recipeId = rec.id;
    saveGame();
    return { ok: true };
  }

  loadOre(uid, qty = 2, furnaceLevel = 1) {
    const f = this.getFurnaceState(uid);
    const rec = this.getSmeltRecipe(f.recipeId);
    if (furnaceLevel < rec.minLevel) {
      audio.playError();
      return { ok: false, reason: `Requiere Alto Horno Nv.${rec.minLevel}` };
    }
    const have = state.inventory[rec.oreId] || 0;
    const toLoad = Math.min(qty, have);
    if (toLoad <= 0) {
      audio.playError();
      return { ok: false, reason: 'Sin mineral disponible' };
    }
    removeItem(rec.oreId, toLoad);
    f.oreCount += toLoad;
    audio.playPlant();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, loaded: toLoad };
  }

  loadFuel(uid, fuelId, qty = 1) {
    const fuel = FURNACE_FUELS.find((x) => x.id === fuelId);
    if (!fuel) return { ok: false, reason: 'Combustible inválido' };
    const have = state.inventory[fuelId] || 0;
    const toLoad = Math.min(qty, have);
    if (toLoad <= 0) {
      audio.playError();
      return { ok: false, reason: 'Sin combustible disponible' };
    }
    removeItem(fuelId, toLoad);
    const f = this.getFurnaceState(uid);
    f.fuelCharges += toLoad * fuel.charges;
    audio.playPlant();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, chargesAdded: toLoad * fuel.charges };
  }

  isFurnaceLit(uid) {
    const f = state.furnaces?.[uid];
    if (!f) return false;
    const rec = this.getSmeltRecipe(f.recipeId);
    return f.oreCount >= rec.oreQty && f.fuelCharges > 0;
  }

  getFurnaceOutputTotal(uid) {
    const f = state.furnaces?.[uid];
    if (!f || !f.outputs) return 0;
    return Object.values(f.outputs).reduce((s, v) => s + (v > 0 ? v : 0), 0);
  }

  updateFurnaces(dt) {
    if (!state.furnaces) return;
    const all = getAllConstructions();
    let changed = false;

    for (const c of all) {
      if (c.type !== 'furnace') continue;
      const f = state.furnaces[c.uid];
      if (!f) continue;
      const rec = this.getSmeltRecipe(f.recipeId);
      if (f.oreCount < rec.oreQty || f.fuelCharges <= 0) continue;

      const speedMult = (c.level || 1) >= 2 ? 1.45 : 1.0;
      f.progress += dt * speedMult;

      while (f.progress >= rec.seconds && f.oreCount >= rec.oreQty && f.fuelCharges > 0) {
        f.progress -= rec.seconds;
        f.oreCount -= rec.oreQty;
        f.fuelCharges -= 1;
        f.outputs[rec.outputId] = (f.outputs[rec.outputId] || 0) + rec.outputQty;
        changed = true;
      }
      if (f.oreCount < rec.oreQty || f.fuelCharges <= 0) {
        f.progress = 0;
      }
    }

    if (changed) {
      saveGame();
      bus.emit('state_changed');
    }
  }

  advanceFurnacesOnDay() {
    if (!state.furnaces) return 0;
    let totalSmelted = 0;
    for (const c of getAllConstructions()) {
      if (c.type !== 'furnace') continue;
      const f = state.furnaces[c.uid];
      if (!f) continue;
      const rec = this.getSmeltRecipe(f.recipeId);
      const maxBatch = (c.level || 1) >= 2 ? 5 : 3;
      let done = 0;
      while (done < maxBatch && f.oreCount >= rec.oreQty && f.fuelCharges > 0) {
        f.oreCount -= rec.oreQty;
        f.fuelCharges -= 1;
        f.outputs[rec.outputId] = (f.outputs[rec.outputId] || 0) + rec.outputQty;
        done++;
        totalSmelted += rec.outputQty;
      }
      f.progress = 0;
    }
    return totalSmelted;
  }

  collectFurnaceOutputs(uid) {
    const f = this.getFurnaceState(uid);
    let collected = 0;
    let totalXp = 0;
    for (const [itemId, qty] of Object.entries(f.outputs || {})) {
      if (qty <= 0) continue;
      const added = addItem(itemId, qty);
      if (added > 0) {
        f.outputs[itemId] -= added;
        if (f.outputs[itemId] <= 0) delete f.outputs[itemId];
        collected += added;
        totalXp += added * 14;
      }
    }
    if (collected > 0) {
      audio.playCoin();
      if (addXP(totalXp)) bus.emit('level_up', { level: state.level });
      saveGame();
      bus.emit('state_changed');
    } else {
      audio.playError();
    }
    return collected;
  }

  // ---------------- BAÚLES DE ALMACENAMIENTO ----------------
  getGearSlotMeta(kind) {
    return {
      weapon: { unlock: 'unlockedWeapons', dict: GameData.weapons, fallback: 'none', short: 'ARM' },
      armor: { unlock: 'unlockedArmors', dict: GameData.armors, fallback: 'tunica_viajero', short: 'COR' },
      helmet: { unlock: 'unlockedHelmets', dict: GameData.helmets, fallback: 'none', short: 'CAS' },
      gauntlets: { unlock: 'unlockedGauntlets', dict: GameData.gauntlets, fallback: 'none', short: 'MAN' },
      legs: { unlock: 'unlockedLegs', dict: GameData.legs, fallback: 'none', short: 'PIE' },
      boots: { unlock: 'unlockedBoots', dict: GameData.boots, fallback: 'none', short: 'BOT' },
      shield: { unlock: 'unlockedShields', dict: GameData.shields, fallback: 'none', short: 'ESC' }
    }[kind] || null;
  }

  getGearObject(kind, id) {
    const meta = this.getGearSlotMeta(kind);
    return meta ? (meta.dict?.[id] || null) : null;
  }

  getChestCapacity(construction) {
    const lv = construction?.level || 1;
    const base = lv >= 2 ? 30 : 18;
    const bonus = getRefugeBonuses().chestSlotBonus || 0;
    return base + bonus;
  }

  getChestItems(uid) {
    if (!state.chests) state.chests = {};
    if (!state.chests[uid]) state.chests[uid] = {};
    return state.chests[uid];
  }

  getChestGear(uid) {
    if (!state.chestGear) state.chestGear = {};
    if (!Array.isArray(state.chestGear[uid])) state.chestGear[uid] = [];
    return state.chestGear[uid];
  }

  getChestUsedSlots(uid) {
    const items = this.getChestItems(uid);
    const gear = this.getChestGear(uid);
    return Object.values(items).filter((q) => q > 0).length + gear.length;
  }

  isChestEmpty(uid) {
    return this.getChestUsedSlots(uid) === 0;
  }

  depositGearToChest(uid, construction, kind, id) {
    if (!id || id === 'none' || id === 'tunica_viajero') {
      return { ok: false, reason: 'Esta prenda base no se puede guardar' };
    }
    const meta = this.getGearSlotMeta(kind);
    const obj = meta?.dict?.[id];
    if (!meta || !obj) return { ok: false, reason: 'Pieza inválida' };

    const cap = this.getChestCapacity(construction);
    if (this.getChestUsedSlots(uid) >= cap) {
      audio.playError();
      return { ok: false, reason: `Baúl lleno (${cap}/${cap} casillas)` };
    }

    if (state.equipment[kind] === id) {
      state.equipment[kind] = meta.fallback;
      if (kind === 'weapon' && state.equipment.activeHand === 'weapon') {
        state.equipment.activeHand = 'none';
      }
    }
    if (Array.isArray(state[meta.unlock])) {
      state[meta.unlock] = state[meta.unlock].filter((x) => x !== id);
    }

    const gearList = this.getChestGear(uid);
    if (!gearList.some((g) => g.kind === kind && g.id === id)) {
      gearList.push({ kind, id });
    }

    audio.playPlant();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, item: obj };
  }

  withdrawGearFromChest(uid, kind, id) {
    const meta = this.getGearSlotMeta(kind);
    const obj = meta?.dict?.[id];
    if (!meta || !obj) return { ok: false, reason: 'Pieza inválida' };

    const gearList = this.getChestGear(uid);
    const idx = gearList.findIndex((g) => g.kind === kind && g.id === id);
    if (idx === -1) return { ok: false, reason: 'No está en el baúl' };
    gearList.splice(idx, 1);

    if (!Array.isArray(state[meta.unlock])) state[meta.unlock] = [];
    if (!state[meta.unlock].includes(id)) state[meta.unlock].push(id);
    if (kind === 'weapon' && !state.gearLevels.weapon[id]) state.gearLevels.weapon[id] = 1;
    if (kind === 'armor' && !state.gearLevels.armor[id]) state.gearLevels.armor[id] = 1;

    audio.playCoin();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, item: obj };
  }

  depositToChest(uid, construction, itemId, qty = 1) {
    const have = state.inventory[itemId] || 0;
    const toMove = Math.min(qty, have);
    if (toMove <= 0) return { ok: false, reason: 'Sin ítems' };

    const chest = this.getChestItems(uid);
    const cap = this.getChestCapacity(construction);
    const alreadyInChest = (chest[itemId] || 0) > 0;
    if (!alreadyInChest && this.getChestUsedSlots(uid) >= cap) {
      audio.playError();
      return { ok: false, reason: `Baúl lleno (${cap}/${cap} casillas)` };
    }

    removeItem(itemId, toMove);
    chest[itemId] = (chest[itemId] || 0) + toMove;
    audio.playPlant();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, moved: toMove };
  }

  withdrawFromChest(uid, itemId, qty = 1) {
    const chest = this.getChestItems(uid);
    const have = chest[itemId] || 0;
    const toMove = Math.min(qty, have);
    if (toMove <= 0) return { ok: false, reason: 'Sin ítems en baúl' };

    const added = addItem(itemId, toMove);
    if (added <= 0) {
      audio.playError();
      return { ok: false, reason: 'Tu bodega de viaje está llena' };
    }

    chest[itemId] -= added;
    if (chest[itemId] <= 0) delete chest[itemId];
    audio.playCoin();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, moved: added };
  }

  cleanupStationData(uid) {
    if (state.chests && state.chests[uid]) delete state.chests[uid];
    if (state.chestGear && state.chestGear[uid]) delete state.chestGear[uid];
    if (state.furnaces && state.furnaces[uid]) delete state.furnaces[uid];
  }
}

export const refuge = new RefugeSystem();
