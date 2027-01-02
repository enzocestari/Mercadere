import {
  GameData,
  state,
  getAllConstructions,
  getRefugeBonuses,
  addItem,
  removeItem,
  syncGridState,
  addXP,
  saveGame
} from '../core/state.js';
import {
  GEAR_SLOT_META,
  getGridKeyForItem,
  getEntrySize,
  getMaxStack,
  canPlaceAt,
  findFreeSlot,
  getUnlockedGridCells,
  nextGridUid
} from './inventoryGrid.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';

export const SMELT_RECIPES = [
  {
    id: 'smelt_cobre',
    name: 'Cobre Refinado',
    oreId: 'cobre',
    oreQty: 10,
    outputId: 'cobre_refinado',
    outputQty: 1,
    seconds: 10,
    minLevel: 1,
    xp: 22
  },
  {
    id: 'smelt_hierro',
    name: 'Hierro Refinado',
    oreId: 'hierro',
    oreQty: 10,
    outputId: 'hierro_refinado',
    outputQty: 1,
    seconds: 12,
    minLevel: 1,
    xp: 28
  },
  {
    id: 'smelt_plata',
    name: 'Plata Refinada',
    oreId: 'plata',
    oreQty: 10,
    outputId: 'plata_refinada',
    outputQty: 1,
    seconds: 14,
    minLevel: 1,
    xp: 34
  },
  {
    id: 'smelt_oro',
    name: 'Oro Refinado',
    oreId: 'oro_mineral',
    oreQty: 10,
    outputId: 'oro_refinado',
    outputQty: 1,
    seconds: 16,
    minLevel: 2,
    xp: 44
  },
  {
    id: 'smelt_oricalco',
    name: 'Mitril Refinado',
    oreId: 'mitril',
    oreQty: 10,
    outputId: 'oricalco_refinado',
    outputQty: 1,
    seconds: 20,
    minLevel: 2,
    xp: 60
  }
];

// Combustible obligatorio del Horno: Madera (Punto 2)
export const FURNACE_FUELS = [
  { id: 'roble', label: 'Madera de Olivo', charges: 2 },
  { id: 'pino', label: 'Ciprés del Egeo', charges: 3 },
  { id: 'caoba', label: 'Cedro Dorado', charges: 4 },
  { id: 'ebano', label: 'Ébano Mítico', charges: 6 }
];

const LEGACY_SMELT_RECIPE_MAP = {
  smelt_bronce: 'smelt_cobre',
  smelt_acero: 'smelt_hierro'
};

class RefugeSystem {
  // ---------------- HORNOS DE FUNDICIÓN (NIVEL 2: METAL REFINADO) ----------------
  getSmeltSuccessInfo() {
    const playerLevel = Math.max(1, Math.floor(Number(state.level) || 1));
    const basePct = 50;
    const levelBonusPct = Math.max(0, playerLevel - 1);
    const successPct = Math.min(95, basePct + levelBonusPct);
    const lossPct = Math.max(5, 100 - successPct);
    return {
      playerLevel,
      basePct,
      levelBonusPct,
      successPct,
      lossPct
    };
  }

  getFurnaceState(uid) {
    if (!state.furnaces) state.furnaces = {};
    if (!state.furnaces[uid]) {
      state.furnaces[uid] = {
        recipeId: 'smelt_cobre',
        oreCount: 0,
        fuelCharges: 0,
        progress: 0,
        outputs: {},
        stats: { success: 0, failed: 0 },
        lastResult: null
      };
    }
    const f = state.furnaces[uid];
    // Compatibilidad retroactiva con partidas guardadas de recetas viejas
    if (LEGACY_SMELT_RECIPE_MAP[f.recipeId]) {
      f.recipeId = LEGACY_SMELT_RECIPE_MAP[f.recipeId];
    }
    if (!f.stats) f.stats = { success: 0, failed: 0 };
    if (f.lastResult === undefined) f.lastResult = null;
    return f;
  }

  getSmeltRecipe(recipeId) {
    const normalized = LEGACY_SMELT_RECIPE_MAP[recipeId] || recipeId;
    return SMELT_RECIPES.find((r) => r.id === normalized) || SMELT_RECIPES[0];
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

  loadOre(uid, qty = null, furnaceLevel = 1) {
    const f = this.getFurnaceState(uid);
    const rec = this.getSmeltRecipe(f.recipeId);
    if (furnaceLevel < rec.minLevel) {
      audio.playError();
      return { ok: false, reason: `Requiere Alto Horno Nv.${rec.minLevel}` };
    }
    const want = qty === null || qty === undefined ? (rec.oreQty || 10) : qty;
    const have = state.inventory[rec.oreId] || 0;
    const toLoad = Math.min(want, have);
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
    if (!fuel) return { ok: false, reason: 'El horno solo acepta Madera como combustible' };
    const have = state.inventory[fuelId] || 0;
    const toLoad = Math.min(qty, have);
    if (toLoad <= 0) {
      audio.playError();
      return { ok: false, reason: 'Sin madera disponible' };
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

  resolveSingleSmeltCycle(f, rec) {
    const { successPct } = this.getSmeltSuccessInfo();
    f.oreCount -= rec.oreQty;
    f.fuelCharges -= 1;
    if (!f.stats) f.stats = { success: 0, failed: 0 };

    const succeeded = Math.random() * 100 < successPct;
    if (succeeded) {
      f.outputs[rec.outputId] = (f.outputs[rec.outputId] || 0) + 1;
      f.stats.success = (f.stats.success || 0) + 1;
      f.lastResult = {
        ok: true,
        outputId: rec.outputId,
        qty: 1,
        chancePct: successPct,
        successPct,
        ts: Date.now()
      };
      return { ok: true, qty: 1 };
    }

    f.stats.failed = (f.stats.failed || 0) + 1;
    f.lastResult = {
      ok: false,
      oreId: rec.oreId,
      qty: rec.oreQty,
      chancePct: successPct,
      successPct,
      ts: Date.now()
    };
    return { ok: false, qty: 0 };
  }

  updateFurnaces(dt) {
    if (!state.furnaces) return;
    const all = getAllConstructions();
    let changed = false;

    for (const c of all) {
      if (c.type !== 'furnace') continue;
      const f = this.getFurnaceState(c.uid);
      if (!f) continue;
      const rec = this.getSmeltRecipe(f.recipeId);
      if (f.oreCount < rec.oreQty || f.fuelCharges <= 0) continue;

      const speedMult = (c.level || 1) >= 2 ? 1.45 : 1.0;
      f.progress += dt * speedMult;

      while (f.progress >= rec.seconds && f.oreCount >= rec.oreQty && f.fuelCharges > 0) {
        f.progress -= rec.seconds;
        const outcome = this.resolveSingleSmeltCycle(f, rec);
        bus.emit('furnace_cycle_done', { uid: c.uid, recipe: rec, ...outcome });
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
      const f = this.getFurnaceState(c.uid);
      if (!f) continue;
      const rec = this.getSmeltRecipe(f.recipeId);
      const maxBatch = (c.level || 1) >= 2 ? 5 : 3;
      let done = 0;
      while (done < maxBatch && f.oreCount >= rec.oreQty && f.fuelCharges > 0) {
        const outcome = this.resolveSingleSmeltCycle(f, rec);
        done++;
        if (outcome.ok) totalSmelted += outcome.qty;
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
      armor: { unlock: 'unlockedArmors', dict: GameData.armors, fallback: 'none', short: 'COR' },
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

  getChestCapacityForLevel(level = 1) {
    const lv = Math.max(1, Number(level) || 1);
    const base = 18 + (lv - 1) * 6;
    const bonus = getRefugeBonuses().chestSlotBonus || 0;
    return base + bonus;
  }

  getChestCapacity(construction) {
    return this.getChestCapacityForLevel(construction?.level || 1);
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

  getChestSlots(uid, construction = null) {
    if (!state.chestSlots) state.chestSlots = {};
    const cap = this.getChestCapacity(construction);
    let slots = state.chestSlots[uid];

    if (!Array.isArray(slots)) {
      slots = Array(cap).fill(null);
      let cursor = 0;
      const gearList = this.getChestGear(uid);
      for (const g of gearList) {
        if (!g || !g.kind || !g.id || !this.getGearObject(g.kind, g.id)) continue;
        if (cursor >= slots.length) slots.push(null);
        slots[cursor++] = { kind: g.kind, id: g.id, qty: 1 };
      }
      const items = this.getChestItems(uid);
      for (const [itemId, qty] of Object.entries(items)) {
        if (!GameData.itemMap[itemId] || qty <= 0) continue;
        const maxStack = getMaxStack(GameData, 'item', itemId);
        let rem = qty | 0;
        while (rem > 0) {
          const chunk = Math.min(rem, maxStack);
          if (cursor >= slots.length) slots.push(null);
          slots[cursor++] = { kind: 'item', id: itemId, qty: chunk };
          rem -= chunk;
        }
      }
      state.chestSlots[uid] = slots;
    }

    // Expandir si el baúl subió de nivel (nunca recortar ranuras con ítems)
    while (slots.length < cap) {
      slots.push(null);
    }
    return slots;
  }

  syncChestLegacyFromSlots(uid) {
    const slots = state.chestSlots?.[uid];
    if (!Array.isArray(slots)) return;
    const items = {};
    const gear = [];
    for (const s of slots) {
      if (!s) continue;
      if (s.kind === 'item' && s.qty > 0 && GameData.itemMap[s.id]) {
        items[s.id] = (items[s.id] || 0) + s.qty;
      } else if (GEAR_SLOT_META[s.kind] && this.getGearObject(s.kind, s.id)) {
        gear.push({ kind: s.kind, id: s.id });
      }
    }
    if (!state.chests) state.chests = {};
    if (!state.chestGear) state.chestGear = {};
    state.chests[uid] = items;
    state.chestGear[uid] = gear;
  }

  getChestUsedSlots(uid, construction = null) {
    const slots = this.getChestSlots(uid, construction);
    return slots.filter(Boolean).length;
  }

  isChestEmpty(uid) {
    const slots = state.chestSlots?.[uid];
    if (Array.isArray(slots)) {
      return !slots.some(Boolean);
    }
    const items = this.getChestItems(uid);
    const gear = this.getChestGear(uid);
    return Object.values(items).filter((q) => q > 0).length + gear.length === 0;
  }

  // Movimiento interno en el Baúl (ESTRICTO SIN SWAP: solo vacía o apilar mismo ítem)
  moveChestSlot(uid, construction, fromIdx, toIdx) {
    const slots = this.getChestSlots(uid, construction);
    if (fromIdx === toIdx) return { ok: true };
    if (fromIdx < 0 || fromIdx >= slots.length || toIdx < 0 || toIdx >= slots.length) {
      return { ok: false, reason: 'Ranura inválida' };
    }
    const src = slots[fromIdx];
    if (!src) return { ok: false, reason: 'Ranura vacía' };
    const dst = slots[toIdx];

    if (!dst) {
      slots[toIdx] = src;
      slots[fromIdx] = null;
      this.syncChestLegacyFromSlots(uid);
      audio.playPlant();
      saveGame();
      return { ok: true, action: 'move' };
    }

    // Permitir apilar mismo ítem apilable si hay espacio; NUNCA swap
    if (src.kind === 'item' && dst.kind === 'item' && src.id === dst.id) {
      const maxStack = getMaxStack(GameData, 'item', src.id);
      const space = maxStack - (dst.qty || 1);
      if (space > 0) {
        const moveQty = Math.min(space, src.qty || 1);
        dst.qty = (dst.qty || 1) + moveQty;
        src.qty = (src.qty || 1) - moveQty;
        if (src.qty <= 0) slots[fromIdx] = null;
        this.syncChestLegacyFromSlots(uid);
        audio.playPlant();
        saveGame();
        return { ok: true, action: 'merge' };
      }
    }

    audio.playError();
    return { ok: false, reason: 'Casilla ocupada' };
  }

  // Mover desde Inventario/Materiales (grid 12×5) hacia el Baúl (estricto sin swap)
  depositGridEntryToChestSlot(uid, construction, gridKey, entryUid, targetSlotIdx = null) {
    const grid = state[gridKey];
    if (!Array.isArray(grid)) return { ok: false, reason: 'Inventario inválido' };
    const idx = grid.findIndex((e) => e.uid === entryUid);
    if (idx === -1) return { ok: false, reason: 'Objeto no encontrado' };

    const entry = grid[idx];
    const slots = this.getChestSlots(uid, construction);
    const cap = this.getChestCapacity(construction);

    const buildChestSlotFromEntry = (srcEntry, qtyOverride = null) => {
      if (srcEntry.kind === 'item') {
        return { kind: 'item', id: srcEntry.id, qty: qtyOverride ?? (srcEntry.qty || 1) };
      }
      if (srcEntry.kind === 'tool') {
        return {
          kind: 'tool',
          id: srcEntry.id,
          level: Math.max(1, Number(srcEntry.level || state.tools?.[srcEntry.id]) || 1),
          qty: 1
        };
      }
      return { kind: srcEntry.kind, id: srcEntry.id, qty: 1 };
    };

    let depositedToolId = null;

    if (targetSlotIdx !== null && targetSlotIdx !== undefined) {
      if (targetSlotIdx < 0 || targetSlotIdx >= cap) {
        audio.playError();
        return { ok: false, reason: 'Ranura inválida' };
      }
      const dst = slots[targetSlotIdx];
      if (!dst) {
        slots[targetSlotIdx] = buildChestSlotFromEntry(entry);
        if (entry.kind === 'tool') depositedToolId = entry.id;
        grid.splice(idx, 1);
      } else if (entry.kind === 'item' && dst.kind === 'item' && dst.id === entry.id) {
        const maxStack = getMaxStack(GameData, 'item', entry.id);
        const space = maxStack - (dst.qty || 1);
        if (space <= 0) {
          audio.playError();
          return { ok: false, reason: 'Casilla ocupada' };
        }
        const moveQty = Math.min(space, entry.qty || 1);
        dst.qty = (dst.qty || 1) + moveQty;
        entry.qty = (entry.qty || 1) - moveQty;
        if (entry.qty <= 0) grid.splice(idx, 1);
      } else {
        audio.playError();
        return { ok: false, reason: 'Casilla ocupada' };
      }
    } else {
      // Toque rápido: primero apilar si es ítem, luego primera ranura libre
      if (entry.kind === 'item') {
        const maxStack = getMaxStack(GameData, 'item', entry.id);
        let rem = entry.qty || 1;
        for (let i = 0; i < cap && rem > 0; i++) {
          const s = slots[i];
          if (s && s.kind === 'item' && s.id === entry.id && (s.qty || 1) < maxStack) {
            const add = Math.min(rem, maxStack - (s.qty || 1));
            s.qty = (s.qty || 1) + add;
            rem -= add;
          }
        }
        if (rem > 0) {
          const freeIdx = slots.findIndex((s, i) => i < cap && !s);
          if (freeIdx !== -1) {
            slots[freeIdx] = { kind: 'item', id: entry.id, qty: rem };
            rem = 0;
          }
        }
        if (rem === (entry.qty || 1)) {
          audio.playError();
          return { ok: false, reason: `Baúl lleno (${cap}/${cap})` };
        }
        if (rem <= 0) {
          grid.splice(idx, 1);
        } else {
          entry.qty = rem;
        }
      } else {
        const freeIdx = slots.findIndex((s, i) => i < cap && !s);
        if (freeIdx === -1) {
          audio.playError();
          return { ok: false, reason: `Baúl lleno (${cap}/${cap})` };
        }
        slots[freeIdx] = buildChestSlotFromEntry(entry);
        if (entry.kind === 'tool') depositedToolId = entry.id;
        grid.splice(idx, 1);
      }
    }

    if (depositedToolId) {
      if (state.tools) state.tools[depositedToolId] = 0;
      if (state.equipment?.activeHand === depositedToolId) {
        const hasWeapon = Boolean(state.equipment.weapon && state.equipment.weapon !== 'none');
        state.equipment.activeHand = hasWeapon ? 'weapon' : 'none';
      }
    }

    syncGridState();
    this.syncChestLegacyFromSlots(uid);
    audio.playPlant();
    saveGame();
    bus.emit('state_changed');
    return { ok: true };
  }

  // Mover desde una ranura del Baúl hacia Inventario o Materiales (estricto sin swap)
  withdrawChestSlotToGrid(uid, construction, slotIdx, targetGridKey = null, targetX = null, targetY = null) {
    const slots = this.getChestSlots(uid, construction);
    if (slotIdx < 0 || slotIdx >= slots.length || !slots[slotIdx]) {
      return { ok: false, reason: 'Ranura vacía' };
    }
    const src = slots[slotIdx];
    const properGridKey = src.kind === 'item' ? getGridKeyForItem(GameData, src.id) : 'bagGrid';

    // Si se arrastró a una grilla específica, verificar que corresponda a la categoría
    if (targetGridKey && targetGridKey !== properGridKey) {
      audio.playError();
      return { ok: false, reason: properGridKey === 'materialsGrid' ? 'Va en Materiales' : 'Va en Inventario' };
    }

    const grid = state[properGridKey];
    if (!Array.isArray(grid)) return { ok: false, reason: 'Inventario inválido' };
    const [w, h] = getEntrySize(GameData, src.kind, src.id);
    const toolLevel = src.kind === 'tool' ? Math.max(1, Number(src.level) || 1) : 0;
    const unlockedCells = getUnlockedGridCells(state);

    if (targetX !== null && targetY !== null) {
      const chk = canPlaceAt(grid, targetX, targetY, w, h, null, unlockedCells);
      if (chk.locked) {
        audio.playError();
        return { ok: false, reason: 'Celda bloqueada (subí Recolector)' };
      }
      if (chk.fits) {
        const nextEntry = {
          uid: nextGridUid(),
          kind: src.kind,
          id: src.id,
          x: targetX,
          y: targetY,
          w,
          h,
          qty: src.kind === 'item' ? (src.qty || 1) : 1
        };
        if (src.kind === 'tool') nextEntry.level = toolLevel;
        grid.push(nextEntry);
        if (src.kind === 'tool') {
          if (!state.tools) state.tools = {};
          state.tools[src.id] = Math.max(state.tools[src.id] || 0, toolLevel);
        }
        slots[slotIdx] = null;
      } else if (src.kind === 'item' && chk.inBounds && chk.overlappingUids.length === 1) {
        const other = grid.find((e) => e.uid === chk.overlappingUids[0]);
        const maxStack = getMaxStack(GameData, 'item', src.id);
        if (other && other.kind === 'item' && other.id === src.id && (other.qty || 1) < maxStack) {
          const moveQty = Math.min(maxStack - (other.qty || 1), src.qty || 1);
          other.qty = (other.qty || 1) + moveQty;
          src.qty = (src.qty || 1) - moveQty;
          if (src.qty <= 0) slots[slotIdx] = null;
        } else {
          audio.playError();
          return { ok: false, reason: 'Casilla ocupada' };
        }
      } else {
        audio.playError();
        return { ok: false, reason: 'Casilla ocupada' };
      }
    } else {
      // Toque rápido: apilar o buscar primera celda libre
      if (src.kind === 'item') {
        const added = addItem(src.id, src.qty || 1);
        if (added <= 0) {
          audio.playError();
          return { ok: false, reason: 'Sin espacio en el inventario' };
        }
        src.qty = (src.qty || 1) - added;
        if (src.qty <= 0) slots[slotIdx] = null;
      } else {
        const spot = findFreeSlot(grid, w, h, null, unlockedCells);
        if (!spot) {
          audio.playError();
          return { ok: false, reason: 'Sin espacio en el inventario' };
        }
        const nextEntry = {
          uid: nextGridUid(),
          kind: src.kind,
          id: src.id,
          x: spot.x,
          y: spot.y,
          w,
          h,
          qty: 1
        };
        if (src.kind === 'tool') nextEntry.level = toolLevel;
        grid.push(nextEntry);
        if (src.kind === 'tool') {
          if (!state.tools) state.tools = {};
          state.tools[src.id] = Math.max(state.tools[src.id] || 0, toolLevel);
        }
        slots[slotIdx] = null;
      }
    }

    syncGridState();
    this.syncChestLegacyFromSlots(uid);
    audio.playCoin();
    saveGame();
    bus.emit('state_changed');
    return { ok: true };
  }

  snapshotChest(uid, level = 1) {
    const lv = Math.max(1, Number(level) || 1);
    const slots = this.getChestSlots(uid, { level: lv }).map((s) => (s ? { ...s } : null));
    this.syncChestLegacyFromSlots(uid);
    return {
      uid,
      level: lv,
      slots,
      items: { ...(state.chests?.[uid] || {}) },
      gear: (state.chestGear?.[uid] || []).map((g) => ({ ...g }))
    };
  }

  restoreChestSnapshot(snapshot) {
    if (!snapshot || !snapshot.uid) return;
    const uid = snapshot.uid;
    const cap = this.getChestCapacityForLevel(snapshot.level || 1);
    if (!state.chestSlots) state.chestSlots = {};
    if (Array.isArray(snapshot.slots)) {
      const nextSlots = snapshot.slots.map((s) => (s ? { ...s } : null));
      while (nextSlots.length < cap) nextSlots.push(null);
      state.chestSlots[uid] = nextSlots;
      this.syncChestLegacyFromSlots(uid);
    } else {
      if (!state.chests) state.chests = {};
      if (!state.chestGear) state.chestGear = {};
      state.chests[uid] = { ...(snapshot.items || {}) };
      state.chestGear[uid] = Array.isArray(snapshot.gear) ? snapshot.gear.map((g) => ({ ...g })) : [];
      delete state.chestSlots[uid];
      this.getChestSlots(uid, { level: snapshot.level || 1 });
    }
  }

  depositGearToChest(uid, construction, kind, id, entryUid = null) {
    if (!id || id === 'none') {
      return { ok: false, reason: 'Esta prenda base no se puede guardar' };
    }
    const meta = this.getGearSlotMeta(kind);
    const obj = meta?.dict?.[id];
    if (!meta || !obj) return { ok: false, reason: 'Pieza inválida' };

    const bagEntry = entryUid
      ? (state.bagGrid || []).find((e) => e.uid === entryUid)
      : (state.bagGrid || []).find((e) => e.kind === kind && e.id === id);
    if (!bagEntry) {
      audio.playError();
      return { ok: false, reason: 'Primero desequipalo en tu personaje para guardarlo en el baúl.' };
    }

    const res = this.depositGridEntryToChestSlot(uid, construction, 'bagGrid', bagEntry.uid, null);
    if (!res.ok) return res;
    return { ok: true, item: obj };
  }

  withdrawGearFromChest(uid, kind, id) {
    const meta = this.getGearSlotMeta(kind);
    const obj = meta?.dict?.[id];
    if (!meta || !obj) return { ok: false, reason: 'Pieza inválida' };

    const slots = this.getChestSlots(uid);
    const slotIdx = slots.findIndex((s) => s && s.kind === kind && s.id === id);
    if (slotIdx === -1) return { ok: false, reason: 'No está en el baúl' };

    const res = this.withdrawChestSlotToGrid(uid, null, slotIdx);
    if (!res.ok) return res;
    return { ok: true, item: obj };
  }

  depositToChest(uid, construction, itemId, qty = 1) {
    const have = state.inventory[itemId] || 0;
    const toMove = Math.min(qty, have);
    if (toMove <= 0) return { ok: false, reason: 'Sin ítems' };

    const slots = this.getChestSlots(uid, construction);
    const cap = this.getChestCapacity(construction);
    const maxStack = getMaxStack(GameData, 'item', itemId);

    // Calcular cuánto cabe en ranuras existentes + vacías
    let capacityLeft = 0;
    for (let i = 0; i < cap; i++) {
      const s = slots[i];
      if (!s) capacityLeft += maxStack;
      else if (s.kind === 'item' && s.id === itemId) capacityLeft += Math.max(0, maxStack - (s.qty || 1));
    }
    if (capacityLeft <= 0) {
      audio.playError();
      return { ok: false, reason: `Baúl lleno (${cap}/${cap} casillas)` };
    }

    const actualMove = Math.min(toMove, capacityLeft);
    removeItem(itemId, actualMove);
    let rem = actualMove;
    for (let i = 0; i < cap && rem > 0; i++) {
      const s = slots[i];
      if (s && s.kind === 'item' && s.id === itemId && (s.qty || 1) < maxStack) {
        const add = Math.min(rem, maxStack - (s.qty || 1));
        s.qty = (s.qty || 1) + add;
        rem -= add;
      }
    }
    for (let i = 0; i < cap && rem > 0; i++) {
      if (!slots[i]) {
        const chunk = Math.min(rem, maxStack);
        slots[i] = { kind: 'item', id: itemId, qty: chunk };
        rem -= chunk;
      }
    }

    this.syncChestLegacyFromSlots(uid);
    audio.playPlant();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, moved: actualMove };
  }

  withdrawFromChest(uid, itemId, qty = 1) {
    const slots = this.getChestSlots(uid);
    let have = 0;
    for (const s of slots) {
      if (s && s.kind === 'item' && s.id === itemId) have += s.qty || 1;
    }
    const toMove = Math.min(qty, have);
    if (toMove <= 0) return { ok: false, reason: 'Sin ítems en baúl' };

    const added = addItem(itemId, toMove);
    if (added <= 0) {
      audio.playError();
      return { ok: false, reason: 'Tu bodega de viaje está llena' };
    }

    let rem = added;
    for (let i = slots.length - 1; i >= 0 && rem > 0; i--) {
      const s = slots[i];
      if (s && s.kind === 'item' && s.id === itemId) {
        const take = Math.min(rem, s.qty || 1);
        s.qty = (s.qty || 1) - take;
        if (s.qty <= 0) slots[i] = null;
        rem -= take;
      }
    }

    this.syncChestLegacyFromSlots(uid);
    audio.playCoin();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, moved: added };
  }

  cleanupStationData(uid) {
    if (state.chests && state.chests[uid]) delete state.chests[uid];
    if (state.chestGear && state.chestGear[uid]) delete state.chestGear[uid];
    if (state.chestSlots && state.chestSlots[uid]) delete state.chestSlots[uid];
    if (state.furnaces && state.furnaces[uid]) delete state.furnaces[uid];
  }
}

export const refuge = new RefugeSystem();
