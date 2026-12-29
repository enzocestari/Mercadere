import {
  GameData,
  state,
  hasMaterials,
  consumeMaterials,
  addItem,
  removeItem,
  addGearToBag,
  equipGridEntry,
  unequipSlotToGrid,
  syncGridState,
  getCargoUsed,
  getMaxCargo,
  getPlayerStats,
  getGearUpgradeLevel,
  addXP,
  saveGame
} from '../core/state.js';
import { evaluateBlacksmithUpgrade, TOOL_BASE_NAMES } from '../data/upgrades.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';

export const BLACKSMITH_INGOT_RECIPES = Object.freeze([
  {
    id: 'bs_ingot_bronce',
    name: 'Lingote de Bronce',
    outputId: 'lingote_bronce',
    outputQty: 1,
    inputs: [{ id: 'cobre_refinado', qty: 2 }, { id: 'carbon', qty: 1 }],
    goldCost: 12,
    xp: 22,
    desc: 'Lingote Nivel 3 forjado con Cobre Refinado del Horno.'
  },
  {
    id: 'bs_ingot_hierro',
    name: 'Lingote de Hierro',
    outputId: 'lingote_hierro',
    outputQty: 1,
    inputs: [{ id: 'hierro_refinado', qty: 2 }, { id: 'carbon', qty: 1 }],
    goldCost: 18,
    xp: 26,
    desc: 'Lingote Nivel 3 forjado con Hierro Refinado del Horno.'
  },
  {
    id: 'bs_ingot_plata',
    name: 'Lingote de Plata',
    outputId: 'lingote_plata',
    outputQty: 1,
    inputs: [{ id: 'plata_refinada', qty: 2 }, { id: 'carbon', qty: 1 }],
    goldCost: 26,
    xp: 34,
    desc: 'Lingote Nivel 3 de plata rúnica para herramientas Nv.4 y reliquias.'
  },
  {
    id: 'bs_ingot_acero',
    name: 'Lingote de Acero',
    outputId: 'lingote_acero',
    outputQty: 1,
    inputs: [{ id: 'hierro_refinado', qty: 2 }, { id: 'carbon', qty: 2 }],
    goldCost: 34,
    xp: 38,
    desc: 'Acero templado Nivel 3 para herramientas Nv.5 y forja imperial.'
  },
  {
    id: 'bs_ingot_oro',
    name: 'Lingote de Oro Real',
    outputId: 'lingote_oro',
    outputQty: 1,
    inputs: [{ id: 'oro_refinado', qty: 2 }, { id: 'carbon', qty: 1 }],
    goldCost: 48,
    xp: 46,
    desc: 'Lingote Nivel 3 de oro puro para joyas, reliquias y herramientas Nv.5.'
  },
  {
    id: 'bs_ingot_oricalco',
    name: 'Lingote de Oricalco',
    outputId: 'lingote_oricalco',
    outputQty: 1,
    inputs: [{ id: 'oricalco_refinado', qty: 2 }, { id: 'lingote_oro', qty: 1 }],
    goldCost: 85,
    xp: 65,
    desc: 'Lingote Nivel 3 mítico para herramientas Nv.6 y Talismán del Olimpo.'
  }
]);

export class CraftingSystem {
  isRecipeOwnedGear(recipe) {
    if (!recipe?.output) return false;
    if (recipe.output.type === 'weapon') {
      return (state.unlockedWeapons || []).includes(recipe.output.id);
    }
    if (recipe.output.type === 'armor') {
      return (state.unlockedArmors || []).includes(recipe.output.id);
    }
    if (recipe.output.type === 'amulet') {
      return (state.unlockedAmulets || []).includes(recipe.output.id);
    }
    const extraUnlockKey = {
      helmet: 'unlockedHelmets',
      gauntlets: 'unlockedGauntlets',
      legs: 'unlockedLegs',
      boots: 'unlockedBoots',
      shield: 'unlockedShields'
    }[recipe.output.type];
    if (extraUnlockKey) {
      return (state[extraUnlockKey] || []).includes(recipe.output.id);
    }
    if (recipe.output.type === 'tool') {
      return (state.tools?.[recipe.output.id] || 0) >= (recipe.output.level || 1);
    }
    return false;
  }

  // Evalúa las ranuras colocadas y devuelve TODAS las recetas válidas (sin bloqueos por pergamino)
  matchWorkbenchAll(slots) {
    const placed = {};
    for (const s of slots) {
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

  // Compatibilidad con llamadas antiguas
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
    const discPct = getPlayerStats().refugeBonuses?.craftGoldDiscountPct || 0;
    return Math.max(0, Math.round(base * (1 - discPct / 100)));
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
      const consumedQty = r.inputs.reduce((s, i) => s + i.qty, 0);
      const projectedUsed = getCargoUsed() - consumedQty + (r.output.qty || 1);
      if (projectedUsed > getMaxCargo()) {
        return { ok: false, reason: 'Bodega llena' };
      }
    }
    return { ok: true };
  }

  getMaxCraftable(recipeId) {
    const r = GameData.recipeMap[recipeId];
    if (!r) return 0;
    if (r.reqWorkbench && this.getEffectiveWorkbenchLevel() < r.reqWorkbench) return 0;
    if (r.output.type !== 'item') return this.canCraft(recipeId).ok ? 1 : 0;

    let maxByMats = 99;
    for (const inp of r.inputs) {
      const have = state.inventory[inp.id] || 0;
      maxByMats = Math.min(maxByMats, Math.floor(have / inp.qty));
    }
    const goldCost = this.getEffectiveGoldCost(r);
    if (goldCost > 0) {
      maxByMats = Math.min(maxByMats, Math.floor(state.gold / goldCost));
    }

    const netDelta = (r.output.qty || 1) - r.inputs.reduce((s, i) => s + i.qty, 0);
    if (netDelta > 0) {
      const freeSpace = Math.max(0, getMaxCargo() - getCargoUsed());
      maxByMats = Math.min(maxByMats, Math.floor(freeSpace / netDelta));
    }
    return Math.max(0, maxByMats);
  }

  craft(recipeId) {
    const check = this.canCraft(recipeId);
    if (!check.ok) {
      audio.playError();
      return { ok: false, reason: check.reason };
    }

    const r = GameData.recipeMap[recipeId];
    const statsBefore = getPlayerStats();
    const goldCost = this.getEffectiveGoldCost(r);
    state.gold -= goldCost;
    consumeMaterials(r.inputs);

    let message = '';
    let masterwork = false;

    if (r.output.type === 'item') {
      const baseQty = r.output.qty || 1;
      let extra = 0;
      if (r.category === 'consumable') {
        const alchChance = statsBefore.refugeBonuses?.alchemyExtraChance || 0;
        if (alchChance > 0 && Math.random() < alchChance) extra += 1;
      } else if (r.category !== 'building') {
        const bonusChance = Math.min(0.45, (statsBefore.craftBonusPct || 0) / 180);
        if (bonusChance > 0 && Math.random() < bonusChance) extra += 1;
      }
      const added = addItem(r.output.id, baseQty + extra);
      masterwork = added > baseQty;
      const item = GameData.itemMap[r.output.id];
      message = masterwork
        ? (r.category === 'consumable'
          ? `⚗️ ¡Torre Alquímica! Obtuviste ×${added} ${item.name} (+1 gratis)`
          : `✨ ¡Obra Maestra! Creaste ×${added} ${item.name}`)
        : item?.category === 'building'
          ? `Creaste ${item.name} (guardado en Edificios)`
          : `Creaste ×${added} ${item.name}`;
    } else if (r.output.type === 'tool') {
      const toolKey = r.output.id;
      const targetLv = r.output.level || 1;
      state.tools[toolKey] = Math.max(state.tools[toolKey] || 0, targetLv);
      syncGridState();
      const tDef = GameData.tools[toolKey];
      const tierObj = tDef?.tiers?.[state.tools[toolKey] - 1];
      message = `¡Fabricaste ${tierObj?.title || r.name}!`;
    } else if (['weapon', 'armor', 'helmet', 'gauntlets', 'legs', 'boots', 'shield'].includes(r.output.type)) {
      const slot = r.output.type;
      const pieceId = r.output.id;
      const dict = {
        weapon: GameData.weapons,
        armor: GameData.armors,
        helmet: GameData.helmets,
        gauntlets: GameData.gauntlets,
        legs: GameData.legs,
        boots: GameData.boots,
        shield: GameData.shields
      }[slot];
      const piece = dict?.[pieceId];
      if (slot === 'weapon' && !state.gearLevels.weapon[pieceId]) state.gearLevels.weapon[pieceId] = 1;
      if (slot === 'armor' && !state.gearLevels.armor[pieceId]) state.gearLevels.armor[pieceId] = 1;

      const curEq = state.equipment[slot];
      if (!curEq || curEq === 'none') {
        state.equipment[slot] = pieceId;
        if (slot === 'weapon') state.equipment.activeHand = 'weapon';
        syncGridState();
        const stats = getPlayerStats();
        state.hp = Math.min(stats.maxHp, state.hp + (piece?.bonusHp || 0));
        message = `¡Forjaste y equipaste ${piece?.name || r.name}!`;
      } else {
        const added = addGearToBag(slot, pieceId);
        if (added) {
          message = `¡Forjaste ${piece?.name || r.name}! Guardado en tu cuadrícula 12×5.`;
        } else {
          state.equipment[slot] = pieceId;
          if (slot === 'weapon') state.equipment.activeHand = 'weapon';
          syncGridState();
          message = `¡Forjaste y equipaste ${piece?.name || r.name}!`;
        }
      }
    } else if (r.output.type === 'amulet') {
      if (!state.unlockedAmulets) state.unlockedAmulets = [];
      if (!state.unlockedAmulets.includes(r.output.id)) state.unlockedAmulets.push(r.output.id);
      state.equipment.amulet = r.output.id;
      const am = GameData.amulets[r.output.id];
      const stats = getPlayerStats();
      state.hp = Math.min(stats.maxHp, state.hp + (am.bonusHp || 0));
      message = `¡Forjaste y equipaste ${am.name}!`;
    }

    // Punto 3: Registrar automáticamente la receta descubierta en el Libro de Recetas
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

    const xpGain = Math.round((r.xp || 15) * (1 + (statsBefore.craftBonusPct || 0) / 100));
    const leveled = addXP(xpGain);

    audio.playCraft();
    saveGame();
    bus.emit('state_changed');
    if (leveled) bus.emit('level_up', { level: state.level });

    return { ok: true, message, xpGain, recipe: r, masterwork, newlyDiscovered };
  }

  // ---------------- FORJA DE LINGOTES NIVEL 3 EN EL HERRERO (PUNTO 2) ----------------
  canForgeBlacksmithIngot(ingotRecipeId) {
    const rec = BLACKSMITH_INGOT_RECIPES.find((r) => r.id === ingotRecipeId);
    if (!rec) return { ok: false, reason: 'Receta de lingote inválida', goldCost: 0 };
    const discPct = getPlayerStats().refugeBonuses?.craftGoldDiscountPct || 0;
    const goldCost = Math.max(0, Math.round((rec.goldCost || 0) * (1 - discPct / 100)));
    if (state.gold < goldCost) {
      return { ok: false, reason: `Falta oro (${goldCost})`, goldCost, recipe: rec };
    }
    if (!hasMaterials(rec.inputs)) {
      return { ok: false, reason: 'Faltan metales refinados o carbón', goldCost, recipe: rec };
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
    const added = addItem(rec.outputId, rec.outputQty || 1);
    if (added <= 0) {
      audio.playError();
      return { ok: false, reason: 'Sin espacio en Materiales' };
    }
    state.gold = Math.max(0, state.gold - check.goldCost);
    consumeMaterials(rec.inputs);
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

  // ---------------- MEJORA DE BAÚL EN MESA DE TRABAJO (BAÚL EN MANO + 4 MADERA) ----------------
  getWoodStock(preferredWoodId = null) {
    const woodIds = ['roble', 'pino', 'caoba', 'ebano'];
    if (preferredWoodId && woodIds.includes(preferredWoodId)) {
      return state.inventory[preferredWoodId] || 0;
    }
    return woodIds.reduce((sum, id) => sum + (state.inventory[id] || 0), 0);
  }

  canUpgradeCarriedChest(preferredWoodId = null) {
    const chest = state.carriedChest;
    if (!chest) {
      return { ok: false, reason: 'Lleva un baúl en la mano', woodHave: 0, woodNeeded: 4 };
    }
    const curLevel = Math.max(1, Number(chest.level) || 1);
    const nextLevel = curLevel + 1;
    const curCapacity = 18 + (curLevel - 1) * 6;
    const nextCapacity = 18 + (nextLevel - 1) * 6;
    const woodNeeded = 4;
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

    const woodOrder = ['roble', 'pino', 'caoba', 'ebano'];
    const ordered =
      preferredWoodId && woodOrder.includes(preferredWoodId)
        ? [preferredWoodId, ...woodOrder.filter((id) => id !== preferredWoodId)]
        : woodOrder;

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

  // Herrero del Safety: mejora progresiva por aleaciones (Ranura Objeto + Ranura Aleación)
  forgeBlacksmithUpgrade(targetKind, targetId, materialId) {
    let curLv = 1;
    let baseName = targetId;
    if (targetKind === 'tool') {
      curLv = state.tools?.[targetId] || 0;
      if (curLv <= 0) return { ok: false, reason: 'No posees esta herramienta' };
      baseName = TOOL_BASE_NAMES[targetId] || targetId;
    } else if (targetKind === 'weapon') {
      if (!(state.unlockedWeapons || []).includes(targetId)) return { ok: false, reason: 'No posees esta arma' };
      curLv = getGearUpgradeLevel('weapon', targetId);
      baseName = GameData.weapons[targetId]?.name || targetId;
    } else if (targetKind === 'armor') {
      if (!(state.unlockedArmors || []).includes(targetId)) return { ok: false, reason: 'No posees esta armadura' };
      curLv = getGearUpgradeLevel('armor', targetId);
      baseName = GameData.armors[targetId]?.name || targetId;
    } else {
      return { ok: false, reason: 'Objeto inválido' };
    }

    const ownedMat = state.inventory[materialId] || 0;
    const evalRes = evaluateBlacksmithUpgrade(targetKind, targetId, curLv, materialId, ownedMat);
    if (evalRes.status !== 'ready') {
      audio.playError();
      return { ok: false, reason: evalRes.hint };
    }

    const step = evalRes.step;
    const discPct = getPlayerStats().refugeBonuses?.craftGoldDiscountPct || 0;
    const fee = Math.max(0, Math.round(step.goldFee * (1 - discPct / 100)));
    if (state.gold < fee) {
      audio.playError();
      return { ok: false, reason: `Falta oro para la mano de obra del Herrero (${fee} oro)` };
    }

    state.gold -= fee;
    removeItem(materialId, step.qty);

    if (targetKind === 'tool') {
      state.tools[targetId] = step.toLevel;
    } else {
      if (!state.gearLevels[targetKind]) state.gearLevels[targetKind] = {};
      state.gearLevels[targetKind][targetId] = step.toLevel;
      if (targetKind === 'armor') {
        const stats = getPlayerStats();
        state.hp = Math.min(stats.maxHp, state.hp + 18);
      }
    }

    const leveled = addXP(35 * step.toLevel);
    audio.playUpgrade();
    saveGame();
    bus.emit('state_changed');
    if (leveled) bus.emit('level_up', { level: state.level });

    return {
      ok: true,
      newLevel: step.toLevel,
      tierName: step.tierName,
      message: `¡Forja exitosa! ${baseName} evolucionó a ${step.tierName} (Nv.${step.toLevel})`
    };
  }

  craftMany(recipeId, count = 1) {
    const qty = Math.min(count, this.getMaxCraftable(recipeId));
    if (qty <= 0) {
      const check = this.canCraft(recipeId);
      audio.playError();
      return { ok: false, reason: check.reason || 'No se puede forjar' };
    }
    let crafted = 0;
    let totalXp = 0;
    let lastMsg = '';
    for (let i = 0; i < qty; i++) {
      const res = this.craft(recipeId);
      if (!res.ok) break;
      crafted++;
      totalXp += res.xpGain || 0;
      lastMsg = res.message;
    }
    const r = GameData.recipeMap[recipeId];
    const item = r?.output?.type === 'item' ? GameData.itemMap[r.output.id] : null;
    return {
      ok: crafted > 0,
      crafted,
      xpGain: totalXp,
      message: crafted > 1 && item ? `Forjaste ×${crafted * (r.output.qty || 1)} ${item.name}` : lastMsg
    };
  }

  equipWeapon(weaponId) {
    if (weaponId === 'none') {
      const res = unequipSlotToGrid('weapon');
      if (!res.ok) {
        state.equipment.weapon = 'none';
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
    const allowed = ['weapon', 'axe', 'pickaxe', 'hoe', 'hammer', 'none'];
    if (!allowed.includes(handKey)) return false;
    if (handKey === 'weapon' && (!state.equipment.weapon || state.equipment.weapon === 'none')) return false;
    if (handKey !== 'weapon' && handKey !== 'none' && (state.tools[handKey] || 0) <= 0) return false;
    if (handKey === 'none' && state.equipment.weapon && state.equipment.weapon !== 'none') {
      handKey = 'weapon';
    }
    state.equipment.activeHand = handKey;
    audio.playCraft();
    saveGame();
    bus.emit('state_changed');
    return true;
  }

  socketWeaponGem(weaponId, gemId) {
    if (!(state.unlockedWeapons || []).includes(weaponId)) return { ok: false, reason: 'Arma no desbloqueada' };
    if ((state.inventory[gemId] || 0) <= 0) {
      audio.playError();
      return { ok: false, reason: 'No tienes esa gema en tu mochila' };
    }
    if (!state.weaponGems) state.weaponGems = {};
    const prev = state.weaponGems[weaponId];
    if (prev === gemId) return { ok: false, reason: 'Esa gema ya está engarzada' };
    if (prev) addItem(prev, 1);
    removeItem(gemId, 1);
    state.weaponGems[weaponId] = gemId;
    audio.playUpgrade();
    saveGame();
    bus.emit('state_changed');
    return { ok: true };
  }

  unsocketWeaponGem(weaponId) {
    if (!state.weaponGems || !state.weaponGems[weaponId]) return false;
    const prev = state.weaponGems[weaponId];
    delete state.weaponGems[weaponId];
    addItem(prev, 1);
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
