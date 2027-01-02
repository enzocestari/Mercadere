// ============================================================================
// Mercadere — Sistema de Botín Físico en el Suelo (Fuente Parabólica)
// ============================================================================
// - Todo botín de combate (oro, materiales, equipo .glb y pergaminos de recetas)
//   sale disparado con física parabólica, rebote y sonido diferenciado.
// - Monstruos Finales priorizan y garantizan pergaminos de recetas aún no
//   aprendidos para asegurar progresión clara.
// - Respeta límites físicos tanto en superficie (islas 5×) como en Cuevas.
// ============================================================================

import {
  GameData,
  state,
  getPlayerStats,
  addItem,
  addGearToBag,
  recordGathered,
  saveGame,
  hasLearnedRecipe
} from '../core/state.js';
import { isRecipeScroll } from '../data/items.js';
import { isValidGlbGearId } from '../data/armorSets.js';
import { getGearDef, getRarityInfo } from './inventoryGrid.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { clampPointToIsland } from '../render/textures.js';

let lootSeq = 1;

const GRAVITY = 560;
const AUTO_PICKUP_RADIUS = 64;
const MAGNET_RADIUS = 112;
const CLICK_PICKUP_RADIUS = 70;
const MAX_WORLD_LOOT = 84;

function clampLootPosition(x, y, island) {
  if (!island) return { x, y };
  if (island.isCave) {
    const padX = 122;
    const padY = 122;
    return {
      x: Math.max(padX, Math.min(island.size.w - padX, x)),
      y: Math.max(padY, Math.min(island.size.h - 150, y))
    };
  }
  return clampPointToIsland(x, y, island, 165);
}

function rollInt(minVal, maxVal) {
  const lo = Math.max(1, Math.round(Number(minVal) || 1));
  const hi = Math.max(lo, Math.round(Number(maxVal) || lo));
  return lo + Math.floor(Math.random() * (hi - lo + 1));
}

function getSoundKindForItem(def) {
  if (!def) return 'coin';
  if (def.category === 'recipe_scroll') return 'scroll';
  if (def.category === 'consumable') return 'glass';
  if (def.category === 'forge_part' || def.category === 'ore' || def.category === 'refined') {
    return 'metal';
  }
  return 'coin';
}

export class WorldLootSystem {
  constructor() {
    this.items = [];
    this.fullBagToastCd = 0;
  }

  clear() {
    this.items.length = 0;
  }

  enforceLootCap() {
    if (this.items.length < MAX_WORLD_LOOT) return;
    // Evitar borrar pergaminos de recetas o equipo 3D: eliminar primero lo más antiguo y común
    const idx = this.items.findIndex(
      (it) => it.settled && !it.isRecipeScroll && it.kind !== 'gear'
    );
    if (idx !== -1) {
      this.items.splice(idx, 1);
    } else if (this.items.length >= MAX_WORLD_LOOT + 12) {
      this.items.shift();
    }
  }

  spawnGold(x, y, amount, island = null, spreadBoost = 1.0) {
    const qty = Math.max(1, Math.round(amount));
    const scaleTier = qty >= 70 ? 3 : qty >= 28 ? 2 : 1;
    return this.spawnEntity({
      kind: 'gold',
      gearSlot: null,
      id: 'gold',
      name: `${qty} Oro`,
      qty,
      rarity: 'gold',
      soundKind: 'coin',
      scaleTier,
      isRecipeScroll: false,
      autoPickup: true,
      x,
      y,
      island,
      spreadBoost
    });
  }

  spawnItem(x, y, itemId, qty = 1, island = null, spreadBoost = 1.0) {
    const def = GameData.itemMap?.[itemId];
    if (!def) return null;

    const cleanQty = Math.max(1, Math.round(qty));
    const isScroll = isRecipeScroll(def);
    const isPotion = def.category === 'consumable';
    const soundKind = getSoundKindForItem(def);
    const scaleTier = isScroll ? 3 : def.category === 'forge_part' ? 2 : 1;

    return this.spawnEntity({
      kind: 'item',
      gearSlot: null,
      id: itemId,
      name: cleanQty > 1 ? `${def.name} ×${cleanQty}` : def.name,
      qty: cleanQty,
      rarity: def.rarity || 'common',
      soundKind,
      scaleTier,
      isRecipeScroll: isScroll,
      autoPickup: isPotion,
      x,
      y,
      island,
      spreadBoost: isScroll ? Math.max(1.18, spreadBoost) : spreadBoost
    });
  }

  spawnGear(x, y, slot, gearId, island = null, spreadBoost = 1.0) {
    if (!isValidGlbGearId(gearId) || gearId === 'none') return null;
    const def = getGearDef(GameData, slot, gearId);
    if (!def) return null;

    return this.spawnEntity({
      kind: 'gear',
      gearSlot: slot,
      id: gearId,
      name: def.name,
      qty: 1,
      rarity: def.rarity || 'uncommon',
      soundKind: 'metal',
      scaleTier: 2,
      isRecipeScroll: false,
      autoPickup: false,
      x,
      y,
      island,
      spreadBoost
    });
  }

  spawnEntity({
    kind,
    gearSlot,
    id,
    name,
    qty,
    rarity,
    soundKind,
    scaleTier,
    isRecipeScroll: isScroll = false,
    autoPickup,
    x,
    y,
    island,
    spreadBoost = 1
  }) {
    this.enforceLootCap();

    const angle = Math.random() * Math.PI * 2;
    const horizSpeed = (52 + Math.random() * 82) * spreadBoost;
    const vz = (isScroll ? 215 : 165 + Math.random() * 85) * Math.min(1.32, spreadBoost);
    const baseRarityInfo = getRarityInfo(rarity);

    const ent = {
      uid: `loot_${Date.now().toString(36)}_${lootSeq++}`,
      kind,
      gearSlot,
      id,
      name,
      qty,
      rarity,
      rarityInfo: isScroll
        ? { ...baseRarityInfo, color: '#fde047', glow: '#f59e0b' }
        : baseRarityInfo,
      soundKind,
      scaleTier,
      isRecipeScroll: Boolean(isScroll),
      autoPickup: Boolean(autoPickup),
      x,
      y,
      z: 18,
      vx: Math.cos(angle) * horizSpeed,
      vy: Math.sin(angle) * horizSpeed,
      vz,
      rotY: Math.random() * Math.PI * 2,
      spinRate: (Math.random() - 0.5) * 9,
      bounced: false,
      settled: false,
      age: 0,
      island
    };

    this.items.push(ent);
    return ent;
  }

  /**
   * Lanza el botín de un enemigo común, Élite o Monstruo Final:
   * - 1 pila física de oro (con bonificación de maestría Bolsa de Dracmas).
   * - Estrictamente 1 único drop por enemigo (cantidad = 1): equipo 3D, pergamino o material.
   */
  spawnEnemyLootFountain(en, def, world) {
    if (!en || !def || !world) return;

    const island = world.island;
    const isBoss = Boolean(en.isBoss || def.isBoss);
    const isElite = Boolean(en.isHeroElite || def.isElite);
    const spread = isBoss ? 1.32 : isElite ? 1.18 : 1.0;
    const chanceBoost = Number(en.dropChanceBoost) || 0;

    // 1. Oro físico (1 sola pila + bono de maestría Bolsa de Dracmas)
    const goldMin = en.goldMin ?? def.goldMin ?? 6;
    const goldMax = en.goldMax ?? def.goldMax ?? goldMin;
    const goldPct = getPlayerStats()?.masteryBonuses?.goldPct || 0;
    const totalGold = Math.max(1, Math.round(rollInt(goldMin, goldMax) * (1 + goldPct / 100)));
    this.spawnGold(en.x, en.y, totalGold, island, spread);

    // 2. Separar tabla de drops válidos (máximo 1 drop total por enemigo, siempre qty = 1)
    const regularDrops = [];
    const scrollDrops = [];
    for (const d of def.drops || []) {
      const itemDef = GameData.itemMap?.[d.id];
      if (!itemDef) continue;
      if (d.isRecipeScroll || isRecipeScroll(itemDef)) {
        scrollDrops.push({ drop: d, itemDef });
      } else {
        regularDrops.push({ drop: d, itemDef });
      }
    }

    // Prioridad A: Equipo 3D (.glb) raro (si sale, consume el único drop del enemigo)
    const validGearDrops = (def.gearDrops || []).filter(
      (gd) => gd && isValidGlbGearId(gd.id) && gd.id !== 'none'
    );
    if (validGearDrops.length > 0) {
      const pickedGear = validGearDrops[Math.floor(Math.random() * validGearDrops.length)];
      const gearChance = Math.min(0.45, ((pickedGear.chance || 0) + chanceBoost) * 0.72);
      if (Math.random() <= gearChance) {
        if (this.spawnGear(en.x, en.y, pickedGear.slot, pickedGear.id, island, spread)) {
          return;
        }
      }
    }

    // Prioridad B: Pergamino de receta en Jefes y Élites (máximo 1, consume el único drop)
    if (isBoss && scrollDrops.length > 0) {
      const unlearnedPool = scrollDrops.filter(({ itemDef }) => {
        const alreadyLearned = itemDef.teachesRecipeId && hasLearnedRecipe(itemDef.teachesRecipeId);
        const alreadyInBag = (state.inventory?.[itemDef.id] || 0) > 0;
        return !alreadyLearned && !alreadyInBag;
      });
      const pool = unlearnedPool.length > 0 ? unlearnedPool : scrollDrops;
      const scrollChance = unlearnedPool.length > 0 ? 0.55 : 0.20;
      if (Math.random() <= scrollChance) {
        const picked = pool[Math.floor(Math.random() * pool.length)];
        if (picked && this.spawnItem(en.x, en.y, picked.itemDef.id, 1, island, spread * 1.05)) {
          world.addFloatingText(en.x, en.y - 72, '¡Pergamino de Receta!', '#fde047');
          return;
        }
      }
    } else if (isElite && !isBoss) {
      const eliteScrollPool = (GameData.items || []).filter(
        (it) =>
          isRecipeScroll(it) &&
          (it.tier || 1) <= Math.max(2, (def.tier || 1) + 1)
      );
      if (eliteScrollPool.length > 0 && Math.random() < 0.22) {
        const unlearned = eliteScrollPool.filter(
          (it) =>
            !(it.teachesRecipeId && hasLearnedRecipe(it.teachesRecipeId)) &&
            (state.inventory?.[it.id] || 0) <= 0
        );
        const pickFrom = unlearned.length > 0 ? unlearned : eliteScrollPool;
        const picked = pickFrom[Math.floor(Math.random() * pickFrom.length)];
        if (picked && this.spawnItem(en.x, en.y, picked.id, 1, island, spread * 1.02)) {
          world.addFloatingText(en.x, en.y - 70, '¡Pergamino de Receta!', '#fde047');
          return;
        }
      }
    }

    // Prioridad C: 1 único material o consumible (qty = 1 siempre) por selección ponderada
    if (regularDrops.length === 0) return;

    // Enemigos comunes tienen ~68% de soltar su 1 drop (más exigente farmear); Élites y Jefes 100%
    const overallDropChance = isBoss || isElite ? 1.0 : Math.min(0.85, 0.68 + chanceBoost);
    if (Math.random() > overallDropChance) return;

    let totalWeight = 0;
    for (let i = 0; i < regularDrops.length; i++) {
      totalWeight += Math.max(0.05, Number(regularDrops[i].drop.chance) || 0.1);
    }

    let roll = Math.random() * totalWeight;
    let chosen = regularDrops[regularDrops.length - 1];
    for (let i = 0; i < regularDrops.length; i++) {
      roll -= Math.max(0.05, Number(regularDrops[i].drop.chance) || 0.1);
      if (roll <= 0) {
        chosen = regularDrops[i];
        break;
      }
    }

    if (chosen) {
      this.spawnItem(en.x, en.y, chosen.drop.id, 1, island, spread);
    }
  }

  playLandingSound(soundKind) {
    if (soundKind === 'scroll') {
      if (typeof audio.playCraft === 'function') audio.playCraft();
      else audio.playDropCoin();
      return;
    }
    if (soundKind === 'coin') audio.playDropCoin();
    else if (soundKind === 'glass') audio.playDropGlass();
    else audio.playDropMetal();
  }

  update(dt, world, paused = false) {
    if (this.fullBagToastCd > 0) this.fullBagToastCd = Math.max(0, this.fullBagToastCd - dt);
    if (paused || !world.island) return;

    const p = world.player;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.age += dt;

      if (!it.settled) {
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.vz -= GRAVITY * dt;
        it.z += it.vz * dt;
        it.rotY += it.spinRate * dt;

        const safe = clampLootPosition(it.x, it.y, world.island);
        it.x = safe.x;
        it.y = safe.y;

        if (it.z <= 0) {
          it.z = 0;
          if (!it.bounced) {
            it.bounced = true;
            it.vz = Math.abs(it.vz) * 0.36;
            it.vx *= 0.48;
            it.vy *= 0.48;
            it.spinRate *= 0.5;
            this.playLandingSound(it.soundKind);
          } else {
            it.vz = 0;
            it.vx = 0;
            it.vy = 0;
            it.spinRate = 0;
            it.settled = true;
          }
        }
      }

      // Auto-recolección magnética para oro y pociones
      if (it.autoPickup && (it.settled || it.age > 0.35)) {
        const dx = p.x - it.x;
        const dy = p.y - it.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= AUTO_PICKUP_RADIUS) {
          const picked = this.tryPickup(it, world, true);
          if (picked) {
            this.items.splice(i, 1);
          }
        } else if (dist <= MAGNET_RADIUS && dist > 1) {
          const pull = Math.min(dist, 240 * dt);
          it.x += (dx / dist) * pull;
          it.y += (dy / dist) * pull;
        }
      }
    }
  }

  tryPickup(ent, world, isAuto = false) {
    if (!ent) return false;

    if (ent.kind === 'gold') {
      state.gold += ent.qty;
      state.stats.earnedGold = (state.stats.earnedGold || 0) + ent.qty;
      audio.playCoin();
      world.addFloatingText(ent.x, ent.y - 26, `+${ent.qty} Oro`, '#f5c85b');
      saveGame();
      bus.emit('state_changed');
      return true;
    }

    if (ent.kind === 'item') {
      const added = addItem(ent.id, ent.qty);
      if (added <= 0) {
        if (!isAuto || this.fullBagToastCd <= 0) {
          this.fullBagToastCd = 1.8;
          audio.playError();
          world.addFloatingText(world.player.x, world.player.y - 46, '¡Inventario lleno!', '#ff7b72');
          bus.emit('toast', 'Sin espacio en el inventario. El botín permanece en el suelo.');
        }
        return false;
      }

      recordGathered(ent.id, added);
      const def = GameData.itemMap?.[ent.id];

      if (ent.isRecipeScroll) {
        if (typeof audio.playCraft === 'function') audio.playCraft();
        else audio.playCoin();
        world.addFloatingText(ent.x, ent.y - 32, `+ ${def?.name || ent.name}`, '#fde047');
        bus.emit('toast', `Recogiste ${def?.name || ent.name}. Úsalo en tu inventario para aprenderlo.`);
      } else {
        if (ent.soundKind === 'glass') audio.playPotion();
        else audio.playCoin();
        world.addFloatingText(
          ent.x,
          ent.y - 28,
          `+${added} ${def?.name || ent.name}`,
          ent.rarityInfo?.color || '#59d46a'
        );
      }

      if (added < ent.qty) {
        ent.qty -= added;
        ent.name = ent.qty > 1 ? `${def?.name || ent.id} ×${ent.qty}` : (def?.name || ent.id);
        saveGame();
        bus.emit('state_changed');
        return false;
      }

      saveGame();
      bus.emit('state_changed');
      return true;
    }

    if (ent.kind === 'gear') {
      const res = addGearToBag(ent.gearSlot, ent.id);
      const placed = Boolean(res && res.ok !== false);
      if (!placed) {
        audio.playError();
        world.addFloatingText(world.player.x, world.player.y - 46, '¡Inventario lleno!', '#ff7b72');
        bus.emit('toast', `No cabe ${ent.name} en el inventario. Queda en el suelo.`);
        return false;
      }
      audio.playDropMetal();
      world.addFloatingText(ent.x, ent.y - 30, `+ ${ent.name}`, ent.rarityInfo?.color || '#f2d65b');
      saveGame();
      bus.emit('state_changed');
      return true;
    }

    return false;
  }

  pickupByUid(uid, world) {
    const idx = this.items.findIndex((x) => x.uid === uid);
    if (idx === -1) return false;
    const ok = this.tryPickup(this.items[idx], world, false);
    if (ok) {
      this.items.splice(idx, 1);
    }
    return ok;
  }

  findNearestLoot(x, y, maxDist = CLICK_PICKUP_RADIUS) {
    let best = null;
    let bestD = maxDist;
    for (const it of this.items) {
      const d = Math.hypot(it.x - x, it.y - y);
      if (d < bestD) {
        bestD = d;
        best = it;
      }
    }
    return best;
  }
}

export const worldLoot = new WorldLootSystem();
