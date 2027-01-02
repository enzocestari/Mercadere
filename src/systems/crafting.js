// ============================================================================
// Mercadere — Motor de Crafteo, Lingotes Nv.3 y Forja MU por Instancia (v4.0)
// ============================================================================
import {
  GameData,
  WEAPON_GEMS,
  state,
  hasMaterials,
  consumeMaterials,
  addItem,
  removeItem,
  addGearToBag,
  equipGridEntry,
  unequipSlotToGrid,
  syncGridState,
  getPlayerStats,
  getEquippedGearPlus,
  setEquippedGearPlus,
  getEquippedGearGem,
  setEquippedGearGem,
  getBagEntryRefinePlus,
  setBagEntryRefinePlus,
  setBagEntryGem,
  addXP,
  saveGame
} from '../core/state.js';
import {
  GEAR_SLOT_META,
  clampRefinePlus,
  ensureEquippedGearMeta,
  getEntrySize,
  getGridKeyForItem,
  getMaxStack,
  findFreeSlot,
  getUnlockedGridCells,
  getGearDef
} from './inventoryGrid.js';
import {
  evaluateBlacksmithUpgrade,
  evaluateGearRefine,
  isRefineableGearSlot,
  TOOL_BASE_NAMES
} from '../data/upgrades.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';

export const BLACKSMITH_INGOT_RECIPES = Object.freeze([
  {
    id: 'bs_ingot_bronce',
    name: 'Lingote de Bronce',
    outputId: 'lingote_bronce',
    outputQty: 1,
    inputs: [{ id: 'cobre_refinado', qty: 10 }, { id: 'carbon', qty: 2 }],
    goldCost: 25,
    xp: 32,
    desc: '10 Cobre Refinado + 2 Carbón → 1 Lingote de Bronce (Nv. 3).'
  },
  {
    id: 'bs_ingot_hierro',
    name: 'Lingote de Hierro',
    outputId: 'lingote_hierro',
    outputQty: 1,
    inputs: [{ id: 'hierro_refinado', qty: 10 }, { id: 'carbon', qty: 2 }],
    goldCost: 35,
    xp: 40,
    desc: '10 Hierro Refinado + 2 Carbón → 1 Lingote de Hierro (Nv. 3).'
  },
  {
    id: 'bs_ingot_plata',
    name: 'Lingote de Plata',
    outputId: 'lingote_plata',
    outputQty: 1,
    inputs: [{ id: 'plata_refinada', qty: 10 }, { id: 'carbon', qty: 2 }],
    goldCost: 50,
    xp: 48,
    desc: '10 Plata Refinada + 2 Carbón → 1 Lingote de Plata (Nv. 3).'
  },
  {
    id: 'bs_ingot_acero',
    name: 'Lingote de Acero',
    outputId: 'lingote_acero',
    outputQty: 1,
    inputs: [{ id: 'hierro_refinado', qty: 10 }, { id: 'carbon', qty: 5 }],
    goldCost: 65,
    xp: 56,
    desc: '10 Hierro Refinado + 5 Carbón → 1 Lingote de Acero (Nv. 3).'
  },
  {
    id: 'bs_ingot_oro',
    name: 'Lingote de Oro Real',
    outputId: 'lingote_oro',
    outputQty: 1,
    inputs: [{ id: 'oro_refinado', qty: 10 }, { id: 'carbon', qty: 2 }],
    goldCost: 90,
    xp: 66,
    desc: '10 Oro Refinado + 2 Carbón → 1 Lingote de Oro Real (Nv. 3).'
  },
  {
    id: 'bs_ingot_oricalco',
    name: 'Lingote de Mitril',
    outputId: 'lingote_oricalco',
    outputQty: 1,
    inputs: [{ id: 'oricalco_refinado', qty: 10 }, { id: 'lingote_oro', qty: 1 }],
    goldCost: 150,
    xp: 90,
    desc: '10 Mitril Refinado + 1 Lingote de Oro Real → 1 Lingote de Mitril (Nv. 3).'
  }
]);

const INGOT_RECIPE_MAP = Object.freeze(
  Object.fromEntries(BLACKSMITH_INGOT_RECIPES.map((r) => [r.id, r]))
);

const WOOD_IDS = Object.freeze(['roble', 'pino', 'caoba', 'ebano']);
const ALLOWED_ACTIVE_HANDS = Object.freeze(['weapon', 'axe', 'pickaxe', 'hoe', 'rod', 'hammer', 'none']);

/**
 * Calcula cuántas unidades de `outputId` caben en su grilla destino (`bagGrid`,
 * `materialsGrid` o `buildingsGrid`) tras descontar `inputs` consumidos.
 */
function getAvailableItemCapacity(outputId, inputs = []) {
  if (!GameData.itemMap?.[outputId]) return 0;
  const targetGridKey = getGridKeyForItem(GameData, outputId);
  const maxStack = getMaxStack(GameData, 'item', outputId);

  // Clonar superficialmente la grilla destino y simular el consumo de insumos en ella
  const simGrid = (state[targetGridKey] || []).map((e) => ({ ...e }));

  for (const inp of inputs) {
    if (!inp?.id || (inp.qty || 0) <= 0) continue;
    if (getGridKeyForItem(GameData, inp.id) !== targetGridKey) continue;
    let rem = inp.qty;
    const stacks = simGrid
      .filter((e) => e.kind === 'item' && e.id === inp.id && e.qty > 0)
      .sort((a, b) => a.qty - b.qty);
    for (const st of stacks) {
      if (rem <= 0) break;
      const take = Math.min(st.qty, rem);
      st.qty -= take;
      rem -= take;
    }
  }

  const alive = simGrid.filter((e) => !(e.kind === 'item' && e.qty <= 0));
  let capacity = 0;

  // 1. Espacio restante en pilas existentes del mismo ítem
  for (const e of alive) {
    if (e.kind === 'item' && e.id === outputId && e.qty < maxStack) {
      capacity += maxStack - e.qty;
    }
  }

  // 2. Celdas 1×1 libres disponibles en la grilla destino
  const unlockedCells = getUnlockedGridCells(state);
  const temp = alive.map((e) => ({ ...e }));
  while (true) {
    const spot = findFreeSlot(temp, 1, 1, null, unlockedCells);
    if (!spot) break;
    temp.push({ uid: '__sim', kind: 'item', id: outputId, x: spot.x, y: spot.y, w: 1, h: 1, qty: maxStack });
    capacity += maxStack;
  }

  return capacity;
}

/**
 * Resuelve la instancia exacta de equipo a refinar o engarzar:
 * - targetUid === 'equipped' -> la pieza equipada en esa ranura.
 * - targetUid === 'bg_...'   -> la entrada puntual en state.bagGrid.
 * - targetUid == null        -> prioriza equipada si coincide el id; si no, primera copia en bagGrid.
 */
function resolveGearInstance(slot, gearId, targetUid = null) {
  if (!isRefineableGearSlot(slot)) return null;
  const def = getGearDef(GameData, slot, gearId);
  if (!def || def.id === 'none') return null;

  if (targetUid === 'equipped_offhand') {
    if (state.equipment?.shield !== gearId) return null;
    const isOffWeapon = Boolean(GameData.weapons?.[gearId]);
    return {
      source: 'equipped',
      slot: 'shield',
      equipSlot: 'shield',
      id: gearId,
      uid: 'equipped_offhand',
      plus: getEquippedGearPlus('shield'),
      gemId: isOffWeapon ? getEquippedGearGem('shield') : null,
      def,
      entry: null
    };
  }

  const isEquippedMatch = state.equipment?.[slot] === gearId;
  const isSlotWeapon = slot === 'weapon' || (slot === 'shield' && Boolean(GameData.weapons?.[gearId]));

  if (targetUid === 'equipped') {
    if (!isEquippedMatch) return null;
    return {
      source: 'equipped',
      slot,
      equipSlot: slot,
      id: gearId,
      uid: 'equipped',
      plus: getEquippedGearPlus(slot),
      gemId: isSlotWeapon ? getEquippedGearGem(slot) : null,
      def,
      entry: null
    };
  }

  if (targetUid) {
    const entry = (state.bagGrid || []).find(
      (e) => e && e.uid === targetUid && e.kind === slot && e.id === gearId
    );
    if (!entry) return null;
    return {
      source: 'bag',
      slot,
      id: gearId,
      uid: entry.uid,
      plus: getBagEntryRefinePlus(entry.uid),
      gemId: slot === 'weapon' ? entry.gemId || null : null,
      def,
      entry
    };
  }

  if (isEquippedMatch) {
    return {
      source: 'equipped',
      slot,
      equipSlot: slot,
      id: gearId,
      uid: 'equipped',
      plus: getEquippedGearPlus(slot),
      gemId: isSlotWeapon ? getEquippedGearGem(slot) : null,
      def,
      entry: null
    };
  }

  const bagEntry = (state.bagGrid || []).find(
    (e) => e && e.kind === slot && e.id === gearId
  );
  if (!bagEntry) return null;
  return {
    source: 'bag',
    slot,
    id: gearId,
    uid: bagEntry.uid,
    plus: getBagEntryRefinePlus(bagEntry.uid),
    gemId: slot === 'weapon' ? bagEntry.gemId || null : null,
    def,
    entry: bagEntry
  };
}

export class CraftingSystem {
  /**
   * Indica si una receta corresponde a un desbloqueo único ya poseído
   * (herramientas del cinturón de nivel igual/superior o amuletos únicos).
   * Las 7 piezas de equipo permiten fabricar copias adicionales para refinar.
   */
  isRecipeOwnedGear(recipe) {
    if (!recipe?.output) return false;
    if (recipe.output.type === 'tool') {
      return (state.tools?.[recipe.output.id] || 0) >= (recipe.output.level || 1);
    }
    if (recipe.output.type === 'amulet') {
      return (state.unlockedAmulets || []).includes(recipe.output.id);
    }
    return false;
  }

  matchWorkbenchAll(slots) {
    const placed = {};
    for (const s of slots || []) {
      if (s && s.id && s.qty > 0) {
        placed[s.id] = (placed[s.id] || 0) + s.qty;
      }
    }
    const placedKeys = Object.keys(placed);
    if (placedKeys.length === 0) return [];

    const matches = [];
    for (const r of GameData.recipes) {
      if (r.inputs.length !== placedKeys.length) continue;
      const sameItems = r.inputs.every((inp) => placed[inp.id] !== undefined);
      if (!sameItems) continue;
      const enoughQty = r.inputs.every((inp) => placed[inp.id] >= inp.qty);
      matches.push({
        recipe: r,
        enoughQty,
        alreadyOwned: this.isRecipeOwnedGear(r)
      });
    }
    return matches;
  }

  matchWorkbenchSlots(slots) {
    const all = this.matchWorkbenchAll(slots);
    return all[0] || null;
  }

  getEffectiveWorkbenchLevel() {
    const { refugeBonuses } = getPlayerStats();
    return refugeBonuses?.workbenchLevel || 0;
  }

  getEffectiveGoldCost(recipe) {
    const base = recipe?.goldCost || 0;
    if (base <= 0) return 0;
    const rb = getPlayerStats().refugeBonuses;
    const baseDiscPct = rb?.craftGoldDiscountPct || 0;
    const alchDiscPct =
      recipe?.category === 'consumable' ? Math.round((rb?.alchemyExtraChance || 0) * 100) : 0;
    const totalDiscPct = Math.min(75, baseDiscPct + alchDiscPct);
    return Math.max(0, Math.round(base * (1 - totalDiscPct / 100)));
  }

  canCraft(recipeId) {
    const r = GameData.recipeMap[recipeId];
    if (!r) return { ok: false, reason: 'Receta inexistente' };
    if (this.isRecipeOwnedGear(r)) return { ok: false, reason: 'Ya posees este nivel' };
    if (r.reqWorkbench && this.getEffectiveWorkbenchLevel() < r.reqWorkbench) {
      return { ok: false, reason: `Requiere Mesa Nv.${r.reqWorkbench}` };
    }

    const goldCost = this.getEffectiveGoldCost(r);
    if (state.gold < goldCost) return { ok: false, reason: 'Oro insuficiente' };
    if (!hasMaterials(r.inputs)) return { ok: false, reason: 'Faltan materiales' };

    if (r.output.type === 'item') {
      const needQty = Math.max(1, r.output.qty || 1);
      const cap = getAvailableItemCapacity(r.output.id, r.inputs);
      if (cap < needQty) {
        const gKey = getGridKeyForItem(GameData, r.output.id);
        const gridLabel =
          gKey === 'materialsGrid' ? 'Materiales' : gKey === 'buildingsGrid' ? 'Edificios' : 'Inventario';
        return { ok: false, reason: `Sin espacio en ${gridLabel}` };
      }
    } else if (GEAR_SLOT_META[r.output.type]) {
      const slot = r.output.type;
      const curEq = state.equipment?.[slot];
      const slotOccupied = Boolean(curEq && curEq !== 'none');
      if (slotOccupied) {
        const [w, h] = getEntrySize(GameData, slot, r.output.id);
        if (!findFreeSlot(state.bagGrid || [], w, h, null, getUnlockedGridCells(state))) {
          return { ok: false, reason: 'Sin espacio en Inventario' };
        }
      }
    }

    return { ok: true };
  }

  getMaxCraftable(recipeId) {
    const r = GameData.recipeMap[recipeId];
    if (!r) return 0;
    if (this.isRecipeOwnedGear(r)) return 0;
    if (r.reqWorkbench && this.getEffectiveWorkbenchLevel() < r.reqWorkbench) return 0;
    if (r.output.type !== 'item') return this.canCraft(recipeId).ok ? 1 : 0;

    let maxByMats = 99;
    for (const inp of r.inputs) {
      const have = state.inventory[inp.id] || 0;
      maxByMats = Math.min(maxByMats, Math.floor(have / Math.max(1, inp.qty)));
    }
    const goldCost = this.getEffectiveGoldCost(r);
    if (goldCost > 0) {
      maxByMats = Math.min(maxByMats, Math.floor(state.gold / goldCost));
    }
    if (maxByMats <= 0) return 0;

    const perCraftQty = Math.max(1, r.output.qty || 1);
    const simulatedInputs = r.inputs.map((inp) => ({ id: inp.id, qty: inp.qty * maxByMats }));
    const cap = getAvailableItemCapacity(r.output.id, simulatedInputs);
    const maxBySpace = Math.floor(cap / perCraftQty);

    return Math.max(0, Math.min(maxByMats, maxBySpace));
  }

  craft(recipeId, options = {}) {
    const silent = Boolean(options.silent);
    const check = this.canCraft(recipeId);
    if (!check.ok) {
      if (!silent) audio.playError();
      return { ok: false, reason: check.reason };
    }

    const r = GameData.recipeMap[recipeId];
    const statsBefore = getPlayerStats();
    const goldCost = this.getEffectiveGoldCost(r);
    state.gold = Math.max(0, state.gold - goldCost);
    consumeMaterials(r.inputs);

    let message = '';
    let masterwork = false;
    let outputAdded = 0;

    if (r.output.type === 'item') {
      const added = addItem(r.output.id, 1);
      outputAdded = added;
      const item = GameData.itemMap[r.output.id];
      message =
        item?.category === 'building'
          ? `Creaste ${item.name} (guardado en Edificios)`
          : `Creaste ×1 ${item?.name || r.name}`;
    } else if (r.output.type === 'tool') {
      const toolKey = r.output.id;
      const targetLv = Math.max(1, r.output.level || 1);
      state.tools[toolKey] = Math.max(state.tools[toolKey] || 0, targetLv);
      syncGridState();
      const tDef = GameData.tools[toolKey];
      const tierObj = tDef?.tiers?.[state.tools[toolKey] - 1];
      outputAdded = 1;
      message = `¡Fabricaste ${tierObj?.title || r.name}!`;
    } else if (GEAR_SLOT_META[r.output.type]) {
      const slot = r.output.type;
      const pieceId = r.output.id;
      const piece = getGearDef(GameData, slot, pieceId);
      const curEq = state.equipment[slot];

      if (!curEq || curEq === 'none') {
        const eqMeta = ensureEquippedGearMeta(state);
        state.equipment[slot] = pieceId;
        eqMeta[slot] = { refinePlus: 0, gemId: null };
        if (slot === 'weapon') state.equipment.activeHand = 'weapon';
        syncGridState();
        const stats = getPlayerStats();
        state.hp = Math.min(stats.maxHp, state.hp + (piece?.bonusHp || 0));
        outputAdded = 1;
        message = `¡Forjaste y equipaste ${piece?.name || r.name}!`;
      } else {
        const placed = addGearToBag(slot, pieceId, null, { refinePlus: 0, gemId: null });
        if (placed) {
          outputAdded = 1;
          message = `¡Forjaste ${piece?.name || r.name}! Guardado en tu Inventario 12×5.`;
        } else {
          // Respaldo de seguridad (canCraft ya validó espacio)
          state.gold += goldCost;
          for (const inp of r.inputs) addItem(inp.id, inp.qty);
          if (!silent) audio.playError();
          return { ok: false, reason: 'Sin espacio en Inventario 12×5' };
        }
      }
    } else if (r.output.type === 'amulet') {
      if (!state.unlockedAmulets) state.unlockedAmulets = [];
      if (!state.unlockedAmulets.includes(r.output.id)) state.unlockedAmulets.push(r.output.id);
      state.equipment.amulet = r.output.id;
      const am = GameData.amulets[r.output.id];
      const stats = getPlayerStats();
      state.hp = Math.min(stats.maxHp, state.hp + (am?.bonusHp || 0));
      outputAdded = 1;
      message = `¡Forjaste y equipaste ${am?.name || r.name}!`;
    }

    let newlyDiscovered = false;
    if (!Array.isArray(state.discoveredRecipes)) state.discoveredRecipes = [];
    if (!Array.isArray(state.learnedRecipes)) state.learnedRecipes = [];
    if (!state.discoveredRecipes.includes(r.id)) {
      state.discoveredRecipes.push(r.id);
      newlyDiscovered = true;
    }
    if (!state.learnedRecipes.includes(r.id)) {
      state.learnedRecipes.push(r.id);
    }

    state.stats.itemsCrafted = (state.stats.itemsCrafted || 0) + 1;

    const alchXpBonusPct =
      r.category === 'consumable'
        ? Math.round((statsBefore.refugeBonuses?.alchemyExtraChance || 0) * 100)
        : 0;
    const xpGain = Math.round(
      (r.xp || 15) * (1 + ((statsBefore.craftBonusPct || 0) + alchXpBonusPct) / 100)
    );
    const leveled = addXP(xpGain);

    if (!silent) {
      audio.playCraft();
      saveGame();
      bus.emit('state_changed');
      if (leveled) bus.emit('level_up', { level: state.level });
    }

    return { ok: true, message, xpGain, recipe: r, masterwork, newlyDiscovered, leveled, outputAdded };
  }

  craftMany(recipeId, count = 1) {
    const qty = Math.min(Math.max(1, Math.floor(count)), this.getMaxCraftable(recipeId));
    if (qty <= 0) {
      const check = this.canCraft(recipeId);
      audio.playError();
      return { ok: false, reason: check.reason || 'No se puede forjar' };
    }

    let crafted = 0;
    let totalOutput = 0;
    let totalXp = 0;
    let anyLeveled = false;
    let lastMsg = '';

    for (let i = 0; i < qty; i++) {
      const res = this.craft(recipeId, { silent: true });
      if (!res.ok) break;
      crafted++;
      totalOutput += res.outputAdded || 1;
      totalXp += res.xpGain || 0;
      if (res.leveled) anyLeveled = true;
      lastMsg = res.message;
    }

    if (crafted > 0) {
      audio.playCraft();
      saveGame();
      bus.emit('state_changed');
      if (anyLeveled) bus.emit('level_up', { level: state.level });
    }

    const r = GameData.recipeMap[recipeId];
    const item = r?.output?.type === 'item' ? GameData.itemMap[r.output.id] : null;
    return {
      ok: crafted > 0,
      crafted,
      xpGain: totalXp,
      message: crafted > 1 && item ? `Forjaste ×${totalOutput} ${item.name}` : lastMsg
    };
  }

  // ---------------- FORJA DE LINGOTES NIVEL 3 ----------------
  canForgeBlacksmithIngot(ingotRecipeId) {
    const rec = INGOT_RECIPE_MAP[ingotRecipeId];
    if (!rec) return { ok: false, reason: 'Receta de lingote inválida', goldCost: 0 };
    const discPct = getPlayerStats().refugeBonuses?.craftGoldDiscountPct || 0;
    const goldCost = Math.max(0, Math.round((rec.goldCost || 0) * (1 - discPct / 100)));
    if (state.gold < goldCost) {
      return { ok: false, reason: `Falta oro (${goldCost})`, goldCost, recipe: rec };
    }
    if (!hasMaterials(rec.inputs)) {
      return { ok: false, reason: 'Faltan metales refinados o carbón', goldCost, recipe: rec };
    }
    const needQty = Math.max(1, rec.outputQty || 1);
    if (getAvailableItemCapacity(rec.outputId, rec.inputs) < needQty) {
      return { ok: false, reason: 'Sin espacio en Materiales', goldCost, recipe: rec };
    }
    return { ok: true, goldCost, recipe: rec };
  }

  forgeBlacksmithIngot(ingotRecipeId) {
    const check = this.canForgeBlacksmithIngot(ingotRecipeId);
    if (!check.ok || !check.recipe) {
      audio.playError();
      return { ok: false, reason: check.reason || 'No se puede forjar el lingote' };
    }

    const rec = check.recipe;
    const wantQty = Math.max(1, rec.outputQty || 1);

    // Consumir insumos primero para liberar posibles celdas en materialsGrid
    consumeMaterials(rec.inputs);
    const added = addItem(rec.outputId, wantQty);
    if (added <= 0) {
      // Rollback defensivo si falló la inserción
      for (const inp of rec.inputs) addItem(inp.id, inp.qty);
      audio.playError();
      return { ok: false, reason: 'Sin espacio en Materiales' };
    }

    state.gold = Math.max(0, state.gold - check.goldCost);
    state.stats.itemsCrafted = (state.stats.itemsCrafted || 0) + 1;
    const leveled = addXP(rec.xp || 24);
    audio.playCraft();
    saveGame();
    bus.emit('state_changed');
    if (leveled) bus.emit('level_up', { level: state.level });
    return {
      ok: true,
      outputId: rec.outputId,
      qty: added,
      message: `¡Forjaste ×${added} ${rec.name} (Nv.3)!`
    };
  }

  // ---------------- MEJORA DE BAÚL ----------------
  getWoodStock(preferredWoodId = null) {
    if (preferredWoodId && WOOD_IDS.includes(preferredWoodId)) {
      return state.inventory[preferredWoodId] || 0;
    }
    return WOOD_IDS.reduce((sum, id) => sum + (state.inventory[id] || 0), 0);
  }

  canUpgradeCarriedChest(preferredWoodId = null) {
    const chest = state.carriedChest;
    if (!chest) {
      return { ok: false, reason: 'Lleva un baúl en la mano', woodHave: 0, woodNeeded: 6 };
    }
    const curLevel = Math.max(1, Number(chest.level) || 1);
    const nextLevel = curLevel + 1;
    const curCapacity = 18 + (curLevel - 1) * 6;
    const nextCapacity = 18 + (nextLevel - 1) * 6;
    const woodNeeded = 4 + curLevel * 2;
    const woodHave = this.getWoodStock(preferredWoodId);
    if (woodHave < woodNeeded) {
      return {
        ok: false,
        reason: `Falta madera (${woodHave}/${woodNeeded})`,
        curLevel,
        nextLevel,
        curCapacity,
        nextCapacity,
        woodHave,
        woodNeeded
      };
    }
    return {
      ok: true,
      curLevel,
      nextLevel,
      curCapacity,
      nextCapacity,
      woodHave,
      woodNeeded
    };
  }

  upgradeCarriedChest(preferredWoodId = null) {
    const check = this.canUpgradeCarriedChest(preferredWoodId);
    if (!check.ok) {
      audio.playError();
      return { ok: false, reason: check.reason };
    }

    const ordered =
      preferredWoodId && WOOD_IDS.includes(preferredWoodId)
        ? [preferredWoodId, ...WOOD_IDS.filter((id) => id !== preferredWoodId)]
        : [...WOOD_IDS];

    let rem = check.woodNeeded;
    for (const wId of ordered) {
      if (rem <= 0) break;
      const have = state.inventory[wId] || 0;
      if (have <= 0) continue;
      const take = Math.min(rem, have);
      removeItem(wId, take);
      rem -= take;
    }

    const chest = state.carriedChest;
    chest.level = check.nextLevel;
    if (Array.isArray(chest.slots)) {
      while (chest.slots.length < check.nextCapacity) {
        chest.slots.push(null);
      }
    }

    const leveled = addXP(24 * check.nextLevel);
    audio.playUpgrade();
    saveGame();
    bus.emit('state_changed');
    if (leveled) bus.emit('level_up', { level: state.level });

    return {
      ok: true,
      oldLevel: check.curLevel,
      newLevel: check.nextLevel,
      oldCapacity: check.curCapacity,
      newCapacity: check.nextCapacity,
      chest,
      message: `Baúl Nv.${check.curLevel} → Baúl Nv.${check.nextLevel} (+6 ranuras)`
    };
  }

  // ---------------- FORJA: 7 PIEZAS POR INSTANCIA (+0->+9) Y HERRAMIENTAS (Nv.1->6) ----------------
  forgeBlacksmithUpgrade(targetKind, targetId, materialId = null, targetUid = null) {
    const discPct = getPlayerStats().refugeBonuses?.craftGoldDiscountPct || 0;

    // A) Las 7 piezas del Set (instancia equipada o copia exacta en bagGrid)
    if (isRefineableGearSlot(targetKind)) {
      const target = resolveGearInstance(targetKind, targetId, targetUid);
      if (!target) {
        audio.playError();
        return { ok: false, reason: 'No posees esta pieza de equipo' };
      }

      const curPlus = clampRefinePlus(target.plus);
      const curLv = curPlus + 1;
      const baseName = target.def?.name || targetId;

      const evalRes = evaluateGearRefine(
        targetKind,
        targetId,
        curLv,
        state.inventory,
        state.gold,
        { goldDiscountPct: discPct }
      );
      if (evalRes.status !== 'ready' || !evalRes.step) {
        audio.playError();
        return { ok: false, reason: evalRes.hint };
      }

      const step = evalRes.step;
      state.gold = Math.max(0, state.gold - evalRes.goldCost);
      consumeMaterials(step.inputs);

      const applyInstancePlus = (nextPlus) => {
        const clamped = clampRefinePlus(nextPlus);
        if (target.source === 'equipped') {
          setEquippedGearPlus(targetKind, clamped);
        } else {
          setBagEntryRefinePlus(target.uid, clamped);
        }
        return clamped;
      };

      const roll = Math.random() * 100;
      if (roll < step.successRate) {
        const newPlus = applyInstancePlus(step.plus);
        if (target.source === 'equipped' && ['armor', 'helmet', 'legs', 'boots'].includes(targetKind)) {
          const stats = getPlayerStats();
          state.hp = Math.min(stats.maxHp, state.hp + 12);
        }
        const leveled = addXP(40 * newPlus);
        audio.playUpgrade();
        saveGame();
        bus.emit('state_changed');
        if (leveled) bus.emit('level_up', { level: state.level });
        return {
          ok: true,
          source: target.source,
          uid: target.uid,
          newPlus,
          newLevel: newPlus + 1,
          tierName: `+${newPlus}`,
          message: `✨ ¡Refinado exitoso! ${baseName} subió a +${newPlus}`
        };
      }

      // Fallo estilo MU Online (solo afecta a esta instancia)
      audio.playError();
      let newPlus = curPlus;
      let broken = false;
      let failMsg = `✕ Falló el refinado de ${baseName} (+${curPlus}). Conservó su nivel.`;

      if (step.onFail === 'break' && Math.random() * 100 < step.breakChanceOnFail) {
        newPlus = 0;
        broken = true;
        failMsg = `💥 ¡SE ROMPIÓ! ${baseName} perdió su refinado y volvió a +0.`;
      } else if (step.onFail === 'downgrade' || step.onFail === 'break') {
        newPlus = Math.max(0, curPlus - 1);
        failMsg = `⚠ Falló el refinado: ${baseName} bajó a +${newPlus}.`;
      }

      applyInstancePlus(newPlus);
      if (target.source === 'equipped') {
        const stats = getPlayerStats();
        state.hp = Math.min(stats.maxHp, state.hp);
      }

      saveGame();
      bus.emit('state_changed');
      return {
        ok: false,
        failedRoll: true,
        broken,
        source: target.source,
        uid: target.uid,
        newPlus,
        newLevel: newPlus + 1,
        reason: failMsg
      };
    }

    // B) Herramientas del cinturón (Nv.1 -> Nv.6)
    if (targetKind === 'tool') {
      const curLv = state.tools?.[targetId] || 0;
      if (curLv <= 0) return { ok: false, reason: 'No posees esta herramienta' };
      const baseName = TOOL_BASE_NAMES[targetId] || targetId;
      const ownedMat = state.inventory[materialId] || 0;

      const evalRes = evaluateBlacksmithUpgrade(
        'tool',
        targetId,
        curLv,
        materialId,
        ownedMat,
        state.gold,
        { goldDiscountPct: discPct, inventory: state.inventory }
      );
      if (evalRes.status !== 'ready' || !evalRes.step) {
        audio.playError();
        return { ok: false, reason: evalRes.hint };
      }

      const step = evalRes.step;
      state.gold = Math.max(0, state.gold - evalRes.goldCost);
      removeItem(materialId, step.qty);
      if (step.extraMaterials?.length) {
        consumeMaterials(step.extraMaterials);
      }

      const roll = Math.random() * 100;
      if (roll < step.successRate) {
        state.tools[targetId] = step.toLevel;
        syncGridState();
        const leveled = addXP(45 * step.toLevel);
        audio.playUpgrade();
        saveGame();
        bus.emit('state_changed');
        if (leveled) bus.emit('level_up', { level: state.level });
        return {
          ok: true,
          newLevel: step.toLevel,
          tierName: step.tierName,
          message: `✨ ¡Forja exitosa! ${baseName} evolucionó a ${step.tierName} (Nv.${step.toLevel})`
        };
      }

      audio.playError();
      let newLv = curLv;
      let broken = false;
      let failMsg = `✕ Falló la mejora de ${baseName} (Nv.${curLv}). Perdiste los materiales.`;

      if (step.breakChanceOnFail > 0 && Math.random() * 100 < step.breakChanceOnFail) {
        newLv = 1;
        broken = true;
        state.tools[targetId] = 1;
        syncGridState();
        failMsg = `💥 ¡SE ROMPIÓ! ${baseName} se fracturó en la forja y volvió a Nv.1.`;
      }

      saveGame();
      bus.emit('state_changed');
      return {
        ok: false,
        failedRoll: true,
        broken,
        newLevel: newLv,
        reason: failMsg
      };
    }

    return { ok: false, reason: 'Objeto inválido' };
  }

  // ---------------- ENGARCE DE GEMAS POR INSTANCIA ----------------
  socketWeaponGem(weaponId, gemId, targetUid = null) {
    if (!gemId || !WEAPON_GEMS[gemId]) {
      audio.playError();
      return { ok: false, reason: 'Gema inválida' };
    }
    const target = resolveGearInstance('weapon', weaponId, targetUid);
    if (!target) {
      audio.playError();
      return { ok: false, reason: 'No posees esta arma' };
    }
    if ((state.inventory?.[gemId] || 0) <= 0) {
      audio.playError();
      return { ok: false, reason: 'No tienes esa gema en tu inventario' };
    }
    if (target.gemId === gemId) {
      audio.playError();
      return { ok: false, reason: 'Esa gema ya está engarzada en esta arma' };
    }

    const prevGem = target.gemId;
    if (!removeItem(gemId, 1)) {
      audio.playError();
      return { ok: false, reason: 'No se pudo consumir la gema' };
    }

    // Devolver la gema previa si existía
    if (prevGem) {
      addItem(prevGem, 1);
    }

    if (target.source === 'equipped') {
      setEquippedGearGem(target.equipSlot || 'weapon', gemId);
    } else {
      setBagEntryGem(target.uid, gemId);
    }

    audio.playUpgrade();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, source: target.source, uid: target.uid, gem: WEAPON_GEMS[gemId], previousGem: prevGem };
  }

  unsocketWeaponGem(weaponId, targetUid = null) {
    const target = resolveGearInstance('weapon', weaponId, targetUid);
    if (!target || !target.gemId) return false;
    const prevGem = target.gemId;
    if (getAvailableItemCapacity(prevGem) < 1) {
      audio.playError();
      return false;
    }

    if (target.source === 'equipped') {
      setEquippedGearGem(target.equipSlot || 'weapon', null);
    } else {
      setBagEntryGem(target.uid, null);
    }
    addItem(prevGem, 1);
    audio.playCraft();
    saveGame();
    bus.emit('state_changed');
    return true;
  }

  // ---------------- EQUIPAMIENTO Y MANO ACTIVA ----------------
  equipWeapon(weaponId) {
    if (weaponId === 'none') {
      const res = unequipSlotToGrid('weapon');
      if (!res.ok) {
        state.equipment.weapon = 'none';
        ensureEquippedGearMeta(state).weapon = { refinePlus: 0, gemId: null };
        if (state.equipment.activeHand === 'weapon') state.equipment.activeHand = 'none';
        syncGridState();
      }
      audio.playCraft();
      saveGame();
      bus.emit('state_changed');
      return true;
    }
    const bagEntry = (state.bagGrid || []).find((e) => e.kind === 'weapon' && e.id === weaponId);
    if (bagEntry) {
      const res = equipGridEntry(bagEntry.uid, 'weapon');
      if (!res.ok) {
        audio.playError();
        return false;
      }
    } else if (state.equipment.weapon === weaponId) {
      state.equipment.activeHand = 'weapon';
    } else {
      return false;
    }
    audio.playCraft();
    saveGame();
    bus.emit('state_changed');
    return true;
  }

  unequipWeapon() {
    return this.equipWeapon('none');
  }

  setActiveHand(handKey) {
    if (!ALLOWED_ACTIVE_HANDS.includes(handKey)) return false;
    if (handKey === 'weapon' && (!state.equipment.weapon || state.equipment.weapon === 'none')) return false;
    if (handKey !== 'weapon' && handKey !== 'none' && (state.tools?.[handKey] || 0) <= 0) return false;
    if (handKey === 'none' && state.equipment.weapon && state.equipment.weapon !== 'none') {
      handKey = 'weapon';
    }
    state.equipment.activeHand = handKey;
    audio.playCraft();
    saveGame();
    bus.emit('state_changed');
    return true;
  }

  equipArmor(armorId) {
    return this.equipSlot('armor', armorId);
  }

  equipAmulet(amuletId) {
    if (!(state.unlockedAmulets || []).includes(amuletId)) return false;
    state.equipment.amulet = amuletId;
    const stats = getPlayerStats();
    state.hp = Math.min(stats.maxHp, state.hp);
    audio.playCraft();
    saveGame();
    bus.emit('state_changed');
    return true;
  }

  equipSlot(slot, pieceId) {
    if (pieceId === 'none') {
      const res = unequipSlotToGrid(slot);
      if (!res.ok) {
        audio.playError();
        return false;
      }
    } else {
      const bagEntry = (state.bagGrid || []).find((e) => e.kind === slot && e.id === pieceId);
      if (!bagEntry) return false;
      const res = equipGridEntry(bagEntry.uid, slot);
      if (!res.ok) {
        audio.playError();
        return false;
      }
    }
    audio.playCraft();
    saveGame();
    bus.emit('state_changed');
    return true;
  }

  upgradeTool(toolKey) {
    const def = GameData.tools[toolKey];
    if (!def) return { ok: false, reason: 'Herramienta inválida' };
    const next = def.tiers[state.tools[toolKey]];
    if (!next) return { ok: false, reason: 'Nivel máximo' };

    const needMat = Boolean(next.reqItem && next.reqQty);
    const haveMat = needMat ? (state.inventory[next.reqItem] || 0) : 0;
    if (state.gold < next.cost || (needMat && haveMat < next.reqQty)) {
      audio.playError();
      return { ok: false, reason: 'Recursos insuficientes' };
    }

    state.gold -= next.cost;
    if (needMat) removeItem(next.reqItem, next.reqQty);
    state.tools[toolKey] = next.level;
    syncGridState();

    const leveled = addXP(24 * next.level);
    audio.playUpgrade();
    saveGame();
    bus.emit('state_changed');
    if (leveled) bus.emit('level_up', { level: state.level });
    return { ok: true, title: next.title };
  }

  upgradeShip(shipKey) {
    const tiers = GameData.shipUpgrades[shipKey];
    if (!tiers) return { ok: false, reason: 'Mejora inválida' };
    const next = tiers[state.ship[shipKey]];
    if (!next) return { ok: false, reason: 'Nivel máximo' };

    const needMat = Boolean(next.reqItem && next.reqQty);
    const haveMat = needMat ? (state.inventory[next.reqItem] || 0) : 0;
    if (state.gold < next.cost || (needMat && haveMat < next.reqQty)) {
      audio.playError();
      return { ok: false, reason: 'Recursos insuficientes' };
    }

    state.gold -= next.cost;
    if (needMat) removeItem(next.reqItem, next.reqQty);
    state.ship[shipKey] = next.level;

    const leveled = addXP(30 * next.level);
    audio.playUpgrade();
    saveGame();
    bus.emit('state_changed');
    if (leveled) bus.emit('level_up', { level: state.level });
    return { ok: true, name: next.name };
  }
}

export const crafting = new CraftingSystem();
