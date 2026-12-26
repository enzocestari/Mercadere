import {
  GameData,
  state,
  hasMaterials,
  consumeMaterials,
  addItem,
  removeItem,
  getCargoUsed,
  getMaxCargo,
  getPlayerStats,
  addXP,
  saveGame
} from '../core/state.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';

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
    return false;
  }

  // Matches player-placed items in the interactive Workbench slots (order-independent)
  matchWorkbenchSlots(slots) {
    const placed = {};
    for (const s of slots) {
      if (s && s.id && s.qty > 0) {
        placed[s.id] = (placed[s.id] || 0) + s.qty;
      }
    }
    const placedKeys = Object.keys(placed);
    if (placedKeys.length === 0) return null;

    for (const r of GameData.recipes) {
      if (r.inputs.length !== placedKeys.length) continue;
      const sameItems = r.inputs.every((inp) => placed[inp.id] !== undefined);
      if (!sameItems) continue;
      const enoughQty = r.inputs.every((inp) => placed[inp.id] >= inp.qty);
      return {
        recipe: r,
        enoughQty,
        alreadyOwned: this.isRecipeOwnedGear(r)
      };
    }
    return null;
  }

  canCraft(recipeId) {
    const r = GameData.recipeMap[recipeId];
    if (!r) return { ok: false, reason: 'Receta inexistente' };
    if (this.isRecipeOwnedGear(r)) return { ok: false, reason: 'Ya forjado' };
    if (state.gold < (r.goldCost || 0)) return { ok: false, reason: 'Oro insuficiente' };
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
    if (r.output.type !== 'item') return this.canCraft(recipeId).ok ? 1 : 0;

    let maxByMats = 99;
    for (const inp of r.inputs) {
      const have = state.inventory[inp.id] || 0;
      maxByMats = Math.min(maxByMats, Math.floor(have / inp.qty));
    }
    if (r.goldCost > 0) {
      maxByMats = Math.min(maxByMats, Math.floor(state.gold / r.goldCost));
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
    state.gold -= r.goldCost || 0;
    consumeMaterials(r.inputs);

    let message = '';
    let masterwork = false;

    if (r.output.type === 'item') {
      const baseQty = r.output.qty || 1;
      const bonusChance = Math.min(0.35, (statsBefore.craftBonusPct || 0) / 200);
      const extra = (bonusChance > 0 && Math.random() < bonusChance) ? 1 : 0;
      const added = addItem(r.output.id, baseQty + extra);
      masterwork = added > baseQty;
      const item = GameData.itemMap[r.output.id];
      message = masterwork
        ? `✨ ¡Obra Maestra! Forjaste ×${added} ${item.name}`
        : `Forjaste ×${added} ${item.name}`;
    } else if (r.output.type === 'weapon') {
      if (!state.unlockedWeapons) state.unlockedWeapons = [];
      if (!state.unlockedWeapons.includes(r.output.id)) state.unlockedWeapons.push(r.output.id);
      state.equipment.weapon = r.output.id;
      const w = GameData.weapons[r.output.id];
      message = `¡Forjaste y equipaste ${w.name}!`;
    } else if (r.output.type === 'armor') {
      if (!state.unlockedArmors) state.unlockedArmors = [];
      if (!state.unlockedArmors.includes(r.output.id)) state.unlockedArmors.push(r.output.id);
      state.equipment.armor = r.output.id;
      const a = GameData.armors[r.output.id];
      const stats = getPlayerStats();
      state.hp = Math.min(stats.maxHp, state.hp + (a.bonusHp || 0));
      message = `¡Forjaste y equipaste ${a.name}!`;
    } else if (r.output.type === 'amulet') {
      if (!state.unlockedAmulets) state.unlockedAmulets = [];
      if (!state.unlockedAmulets.includes(r.output.id)) state.unlockedAmulets.push(r.output.id);
      state.equipment.amulet = r.output.id;
      const am = GameData.amulets[r.output.id];
      const stats = getPlayerStats();
      state.hp = Math.min(stats.maxHp, state.hp + (am.bonusHp || 0));
      message = `¡Forjaste y equipaste ${am.name}!`;
    }

    state.stats.itemsCrafted = (state.stats.itemsCrafted || 0) + 1;

    const xpGain = Math.round((r.xp || 15) * (1 + (statsBefore.craftBonusPct || 0) / 100));
    const leveled = addXP(xpGain);

    audio.playCraft();
    saveGame();
    bus.emit('state_changed');
    if (leveled) bus.emit('level_up', { level: state.level });

    return { ok: true, message, xpGain, recipe: r, masterwork };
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
    if (!(state.unlockedWeapons || []).includes(weaponId)) return false;
    state.equipment.weapon = weaponId;
    audio.playCraft();
    saveGame();
    bus.emit('state_changed');
    return true;
  }

  equipArmor(armorId) {
    if (!(state.unlockedArmors || []).includes(armorId)) return false;
    state.equipment.armor = armorId;
    const stats = getPlayerStats();
    state.hp = Math.min(stats.maxHp, state.hp);
    audio.playCraft();
    saveGame();
    bus.emit('state_changed');
    return true;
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
