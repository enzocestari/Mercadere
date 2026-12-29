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
   * Lanza la fuente de botín de un enemigo común, Élite o Monstruo Final:
   * - Oro en 1–4 pilas físicas.
   * - Materiales y piezas de forja respetando minQty/maxQty.
   * - Pergaminos de recetas (exclusivos de Monstruos Finales, priorizando recetas aún no aprendidas).
   * - Equipo 3D (.glb) estrictamente validado.
   */
  spawnEnemyLootFountain(en, def, world) {
    if (!en || !def || !world) return;

    const island = world.island;
    const isBoss = Boolean(en.isBoss || def.isBoss);
    const isElite = Boolean(en.isHeroElite || def.isElite);
    const spread = isBoss ? 1.42 : isElite ? 1.24 : 1.0;
    const chanceBoost = Number(en.dropChanceBoost) || 0;

    // 1. Oro físico (usa rangos ya escalados de la instancia en combat.js)
    const goldMin = en.goldMin ?? def.goldMin ?? 6;
    const goldMax = en.goldMax ?? def.goldMax ?? goldMin;
    const totalGold = rollInt(goldMin, goldMax);
    const piles = isBoss ? 4 : isElite ? 2 : 1;

    let remGold = totalGold;
    for (let p = 0; p < piles; p++) {
      const share =
        p === piles - 1
          ? remGold
          : Math.max(8, Math.round((remGold / (piles - p)) * (0.8 + Math.random() * 0.4)));
      const clampedShare = Math.min(remGold, share);
      remGold -= clampedShare;
      if (clampedShare > 0) {
        this.spawnGold(en.x, en.y, clampedShare, island, spread);
      }
    }

    // 2. Materiales, consumibles y pergaminos de recetas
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

    for (const { drop } of regularDrops) {
      const chance = Math.min(0.98, (drop.chance || 0) + chanceBoost);
      if (Math.random() <= chance) {
        const qty = rollInt(drop.minQty || 1, drop.maxQty || drop.minQty || 1);
        this.spawnItem(en.x, en.y, drop.id, qty, island, spread);
      }
    }

    // 3. Pergaminos de recetas (Élites y Monstruos Finales — enseñan fórmula limpia sin bloquear crafteo manual)
    if (isBoss && scrollDrops.length > 0) {
      const unlearnedPool = scrollDrops.filter(({ itemDef }) => {
        const alreadyLearned = itemDef.teachesRecipeId && hasLearnedRecipe(itemDef.teachesRecipeId);
        const alreadyInBag = (state.inventory?.[itemDef.id] || 0) > 0;
        return !alreadyLearned && !alreadyInBag;
      });

      const droppedScrollIds = new Set();

      // Tirada normal priorizando los no conocidos aún
      for (const { drop, itemDef } of scrollDrops) {
        const isUnlearned = unlearnedPool.some((u) => u.itemDef.id === itemDef.id);
        const effectiveChance = isUnlearned
          ? Math.min(0.95, (drop.chance || 0.45) + 0.12)
          : Math.max(0.12, (drop.chance || 0.4) * 0.35);

        if (Math.random() <= effectiveChance && !droppedScrollIds.has(itemDef.id)) {
          this.spawnItem(en.x, en.y, itemDef.id, 1, island, spread * 1.05);
          droppedScrollIds.add(itemDef.id);
          if (droppedScrollIds.size >= 2) break;
        }
      }

      // Garantía: si el jefe aún tiene recetas sin conocer y ninguna salió, asegurar 1 pergamino nuevo
      if (droppedScrollIds.size === 0 && unlearnedPool.length > 0) {
        const guaranteed = unlearnedPool[Math.floor(Math.random() * unlearnedPool.length)];
        this.spawnItem(en.x, en.y, guaranteed.itemDef.id, 1, island, spread * 1.08);
        droppedScrollIds.add(guaranteed.itemDef.id);
      }

      if (droppedScrollIds.size > 0) {
        world.addFloatingText(en.x, en.y - 72, '¡Pergamino de Receta!', '#fde047');
      }
    } else if (isElite && !isBoss) {
      // Élites también pueden soltar pergaminos de recetas acordes a su tier (priorizando no conocidos)
      const eliteScrollPool = (GameData.items || []).filter(
        (it) =>
          isRecipeScroll(it) &&
          (it.tier || 1) <= Math.max(2, (def.tier || 1) + 1)
      );
      if (eliteScrollPool.length > 0 && Math.random() < 0.34) {
        const unlearned = eliteScrollPool.filter(
          (it) =>
            !(it.teachesRecipeId && hasLearnedRecipe(it.teachesRecipeId)) &&
            (state.inventory?.[it.id] || 0) <= 0
        );
        const pickFrom = unlearned.length > 0 ? unlearned : eliteScrollPool;
        const picked = pickFrom[Math.floor(Math.random() * pickFrom.length)];
        if (picked) {
          this.spawnItem(en.x, en.y, picked.id, 1, island, spread * 1.02);
          world.addFloatingText(en.x, en.y - 70, '¡Pergamino de Receta!', '#fde047');
        }
      }
    }

    // 4. Pieza de forja garantizada en Élites (no jefes)
    if (isElite && !isBoss) {
      const bonusPart = def.tier >= 3 ? 'pieza_empunadura_espartana' : 'pieza_asta_hierro';
      this.spawnItem(en.x, en.y, bonusPart, 1, island, spread);
    }

    // 5. Equipo 3D (.glb) estrictamente validado
    let gearDroppedCount = 0;
    const maxGearDrops = isBoss ? 2 : 1;
    for (const gd of def.gearDrops || []) {
      if (gearDroppedCount >= maxGearDrops) break;
      if (!isValidGlbGearId(gd.id) || gd.id === 'none') continue;

      const chance = Math.min(0.85, (gd.chance || 0) + chanceBoost);
      if (Math.random() <= chance) {
        if (this.spawnGear(en.x, en.y, gd.slot, gd.id, island, spread)) {
          gearDroppedCount++;
        }
      }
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
