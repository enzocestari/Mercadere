// ============================================================================
// Mercadere — Sistema de Botín Físico en el Suelo ("Loot Fountain" TQ1)
// ============================================================================
// - Ningún oro ni ítem de combate entra directo al inventario/oro al morir un
//   enemigo: todo sale disparado en arco parabólico, rebota una vez con sonido
//   diferenciado (moneda, metal, vidrio) y queda con etiqueta legible sin solape.
// - Oro y pociones se recogen automáticamente al caminar muy cerca (o al tocar).
// - Equipo y piezas especiales se recogen al tocar su etiqueta u objeto en piso.
// ============================================================================

import {
  GameData,
  state,
  addItem,
  addGearToBag,
  recordGathered,
  saveGame
} from '../core/state.js';
import { getGearDef, getRarityInfo } from './inventoryGrid.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { clampPointToIsland } from '../render/textures.js';

let lootSeq = 1;
const GRAVITY = 560;
const AUTO_PICKUP_RADIUS = 62;
const MAGNET_RADIUS = 108;
const CLICK_PICKUP_RADIUS = 68;

export class WorldLootSystem {
  constructor() {
    this.items = [];
    this.fullBagToastCd = 0;
  }

  clear() {
    this.items.length = 0;
  }

  spawnGold(x, y, amount, island = null, spreadBoost = 1.0) {
    const qty = Math.max(1, Math.round(amount));
    const scaleTier = qty >= 60 ? 3 : qty >= 25 ? 2 : 1;
    return this.spawnEntity({
      kind: 'gold',
      gearSlot: null,
      id: 'gold',
      name: `${qty} Oro`,
      qty,
      rarity: 'gold',
      soundKind: 'coin',
      scaleTier,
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
    const isPotion = def.category === 'consumable';
    const isMetal = def.category === 'forge_part' || def.category === 'ore' || def.category === 'refined';
    return this.spawnEntity({
      kind: 'item',
      gearSlot: null,
      id: itemId,
      name: qty > 1 ? `${def.name} ×${qty}` : def.name,
      qty,
      rarity: def.rarity || 'common',
      soundKind: isPotion ? 'glass' : isMetal ? 'metal' : 'coin',
      scaleTier: def.category === 'forge_part' ? 2 : 1,
      autoPickup: isPotion,
      x,
      y,
      island,
      spreadBoost
    });
  }

  spawnGear(x, y, slot, gearId, island = null, spreadBoost = 1.0) {
    const def = getGearDef(GameData, slot, gearId);
    if (!def) return null;
    return this.spawnEntity({
      kind: 'gear',
      gearSlot: slot,
      id: gearId,
      name: def.name,
      qty: 1,
      rarity: def.rarity || 'common',
      soundKind: 'metal',
      scaleTier: 2,
      autoPickup: false,
      x,
      y,
      island,
      spreadBoost
    });
  }

  spawnEntity({ kind, gearSlot, id, name, qty, rarity, soundKind, scaleTier, autoPickup, x, y, island, spreadBoost = 1 }) {
    const angle = Math.random() * Math.PI * 2;
    const horizSpeed = (52 + Math.random() * 82) * spreadBoost;
    const vz = (165 + Math.random() * 85) * Math.min(1.3, spreadBoost);

    const ent = {
      uid: `loot_${Date.now().toString(36)}_${lootSeq++}`,
      kind,
      gearSlot,
      id,
      name,
      qty,
      rarity,
      rarityInfo: getRarityInfo(rarity),
      soundKind,
      scaleTier,
      autoPickup,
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
   * Lanza toda la fuente de botín de un enemigo derrotado (oro + piezas de forja + materiales + equipo).
   * Respeta el 0% de drop de las 4 armas superiores Tiers 3–5.
   */
  spawnEnemyLootFountain(en, def, world) {
    const island = world.island;
    const isBig = Boolean(en.isHeroElite || def.isElite || def.isBoss);
    const spread = isBig ? 1.28 : 1.0;

    // 1. Oro físico en 1–3 pilas según jerarquía
    const baseGold = def.goldMin + Math.floor(Math.random() * (def.goldMax - def.goldMin + 1));
    const totalGold = isBig ? Math.round(baseGold * (def.isBoss ? 1.65 : 1.95)) : baseGold;
    const piles = isBig ? (def.isBoss ? 3 : 2) : 1;
    let remGold = totalGold;
    for (let p = 0; p < piles; p++) {
      const share = p === piles - 1 ? remGold : Math.max(8, Math.round(remGold * (0.4 + Math.random() * 0.25)));
      remGold -= share;
      if (share > 0) this.spawnGold(en.x, en.y, share, island, spread);
    }

    // 2. Ítems y piezas especiales de forja
    for (const d of def.drops || []) {
      const chance = isBig ? Math.min(0.98, d.chance * 1.45) : d.chance;
      if (Math.random() <= chance) {
        this.spawnItem(en.x, en.y, d.id, 1, island, spread);
      }
    }

    // Héroes/Élites garantizan al menos 1 poción o pieza especial extra
    if (en.isHeroElite) {
      const bonusPart = def.tier >= 3 ? 'pieza_empunadura_espartana' : 'pieza_asta_hierro';
      this.spawnItem(en.x, en.y, bonusPart, 1, island, spread);
    }

    // 3. Drops de equipo permitidos (NUNCA armas bloqueadas de Tiers 3–5)
    for (const gd of def.gearDrops || []) {
      const chance = isBig ? Math.min(0.75, gd.chance * 2.1) : gd.chance;
      if (Math.random() <= chance) {
        // Verificación estricta: 0% drop en armas Tiers 3-5
        if (gd.slot === 'weapon') {
          const wDef = GameData.weapons?.[gd.id];
          if (!wDef || (wDef.tier || 1) >= 3) continue;
        }
        this.spawnGear(en.x, en.y, gd.slot, gd.id, island, spread);
      }
    }

    // Maza del Set 1 (Guardia de la Llanura) — única arma de Set con drop activo (Tier 1)
    const maceChance = en.isHeroElite ? 0.55 : def.isBoss ? 0.45 : def.tier >= 2 ? 0.14 : 0.08;
    if (!(state.unlockedWeapons || []).includes('gl_mace') && Math.random() <= maceChance) {
      this.spawnGear(en.x, en.y, 'weapon', 'gl_mace', island, spread);
    }
  }

  playLandingSound(soundKind) {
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

        // Mantener dentro de la isla
        if (world.island) {
          const safe = clampPointToIsland(it.x, it.y, world.island, 165);
          it.x = safe.x;
          it.y = safe.y;
        }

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

      // Auto-recolección de oro y pociones al caminar muy cerca (con atracción magnética sutil)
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
          world.addFloatingText(world.player.x, world.player.y - 46, '¡Inventario 12×5 lleno!', '#ff7b72');
          bus.emit('toast', 'Sin espacio en tu cuadrícula 12×5. El botín permanece en el suelo.');
        }
        return false;
      }
      recordGathered(ent.id, added);
      const def = GameData.itemMap?.[ent.id];
      if (ent.soundKind === 'glass') audio.playPotion();
      else audio.playCoin();
      world.addFloatingText(ent.x, ent.y - 28, `+${added} ${def?.name || ent.name}`, ent.rarityInfo?.color || '#59d46a');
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
      const placed = addGearToBag(ent.gearSlot, ent.id);
      if (!placed) {
        audio.playError();
        world.addFloatingText(world.player.x, world.player.y - 46, '¡Sin espacio en cuadrícula 12×5!', '#ff7b72');
        bus.emit('toast', `No cabe ${ent.name} en la cuadrícula 12×5. Queda en el suelo.`);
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
