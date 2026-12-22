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
    if (recipe.output.type === 'weapon') {
      return state.unlockedWeapons.includes(recipe.output.id);
    }
    if (recipe.output.type === 'armor') {
      return state.unlockedArmors.includes(recipe.output.id);
    }
    return false;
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

  craft(recipeId) {
    const check = this.canCraft(recipeId);
    if (!check.ok) {
      audio.playError();
      return { ok: false, reason: check.reason };
    }

    const r = GameData.recipeMap[recipeId];
    state.gold -= r.goldCost || 0;
    consumeMaterials(r.inputs);

    let message = '';
    if (r.output.type === 'item') {
      addItem(r.output.id, r.output.qty || 1);
      const item = GameData.itemMap[r.output.id];
      message = `⚒️ Crafteaste ×${r.output.qty || 1} ${item.icon} ${item.name}`;
    } else if (r.output.type === 'weapon') {
      if (!state.unlockedWeapons.includes(r.output.id)) {
        state.unlockedWeapons.push(r.output.id);
      }
      state.equipment.weapon = r.output.id;
      const w = GameData.weapons[r.output.id];
      message = `⚔️ ¡Forjaste y equipaste ${w.name}!`;
    } else if (r.output.type === 'armor') {
      if (!state.unlockedArmors.includes(r.output.id)) {
        state.unlockedArmors.push(r.output.id);
      }
      state.equipment.armor = r.output.id;
      const a = GameData.armors[r.output.id];
      const stats = getPlayerStats();
      state.hp = Math.min(stats.maxHp, state.hp + (a.bonusHp || 0));
      message = `🛡️ ¡Forjaste y equipaste ${a.name}!`;
    }

    state.stats.itemsCrafted = (state.stats.itemsCrafted || 0) + 1;

    const { craftBonusPct } = getPlayerStats();
    const xpGain = Math.round((r.xp || 15) * (1 + craftBonusPct / 100));
    const leveled = addXP(xpGain);

    audio.playCraft();
    saveGame();
    bus.emit('state_changed');
    if (leveled) bus.emit('level_up', { level: state.level });

    return { ok: true, message, xpGain };
  }

  equipWeapon(weaponId) {
    if (!state.unlockedWeapons.includes(weaponId)) return false;
    state.equipment.weapon = weaponId;
    audio.playCraft();
    saveGame();
    bus.emit('state_changed');
    return true;
  }

  equipArmor(armorId) {
    if (!state.unlockedArmors.includes(armorId)) return false;
    state.equipment.armor = armorId;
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
    const haveMat = state.inventory[next.reqItem] || 0;
    if (state.gold < next.cost || haveMat < next.reqQty) {
      audio.playError();
      return { ok: false, reason: 'Recursos insuficientes' };
    }
    state.gold -= next.cost;
    removeItem(next.reqItem, next.reqQty);
    state.tools[toolKey] = next.level;
    audio.playUpgrade();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, title: next.title };
  }

  upgradeShip(shipKey) {
    const tiers = GameData.shipUpgrades[shipKey];
    if (!tiers) return { ok: false, reason: 'Mejora inválida' };
    const next = tiers[state.ship[shipKey]];
    if (!next) return { ok: false, reason: 'Nivel máximo' };
    const haveMat = state.inventory[next.reqItem] || 0;
    if (state.gold < next.cost || haveMat < next.reqQty) {
      audio.playError();
      return { ok: false, reason: 'Recursos insuficientes' };
    }
    state.gold -= next.cost;
    removeItem(next.reqItem, next.reqQty);
    state.ship[shipKey] = next.level;
    audio.playUpgrade();
    saveGame();
    bus.emit('state_changed');
    return { ok: true, name: next.name };
  }
}

export const crafting = new CraftingSystem();
