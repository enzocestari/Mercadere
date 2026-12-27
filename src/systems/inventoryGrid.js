// ============================================================================
// Mercadere — Motor de Inventario Espacial 12×5 estilo Titan Quest 1 (Tetris)
// ============================================================================
// - Matriz fija de 12 columnas × 5 filas (60 celdas).
// - El oro NUNCA ocupa celdas.
// - Equipo equipado vive en state.equipment[slot]; equipo sin equipar,
//   consumibles, semillas, materiales y piezas de forja viven en state.bagGrid.
// - Sincroniza automáticamente state.inventory y state.unlocked* para mantener
//   100% compatibilidad con crafteo, hornos, baúles, granjas y misiones.
// ============================================================================

export const GRID_COLS = 12;
export const GRID_ROWS = 5;

export const TQ_RARITY = {
  broken: { id: 'broken', label: 'Roto', color: '#8d8d8d', border: '#5c5c5c', bg: 'rgba(62, 62, 62, 0.22)' },
  common: { id: 'common', label: 'Común', color: '#ede8dd', border: '#7a7265', bg: 'rgba(92, 84, 72, 0.22)' },
  uncommon: { id: 'uncommon', label: 'Mágico', color: '#f2d65b', border: '#b39532', bg: 'rgba(130, 108, 32, 0.26)' },
  magic: { id: 'magic', label: 'Mágico', color: '#f2d65b', border: '#b39532', bg: 'rgba(130, 108, 32, 0.26)' },
  rare: { id: 'rare', label: 'Raro', color: '#59d46a', border: '#2e8c40', bg: 'rgba(32, 104, 48, 0.28)' },
  epic: { id: 'epic', label: 'Épico', color: '#52a8ff', border: '#2b6cb0', bg: 'rgba(30, 74, 126, 0.30)' },
  mythic: { id: 'mythic', label: 'Legendario', color: '#c06cff', border: '#7b3fa8', bg: 'rgba(94, 42, 134, 0.32)' },
  legendary: { id: 'legendary', label: 'Legendario', color: '#c06cff', border: '#7b3fa8', bg: 'rgba(94, 42, 134, 0.32)' },
  gold: { id: 'gold', label: 'Oro', color: '#f5c85b', border: '#b88628', bg: 'rgba(128, 92, 24, 0.28)' }
};

export const GEAR_SLOT_META = {
  helmet: { slot: 'helmet', label: 'Casco', unlockKey: 'unlockedHelmets', dictKey: 'helmets', fallback: 'none', defaultSize: [2, 2], zone: 'Cabeza' },
  armor: { slot: 'armor', label: 'Pechera', unlockKey: 'unlockedArmors', dictKey: 'armors', fallback: 'none', defaultSize: [2, 3], zone: 'Torso' },
  gauntlets: { slot: 'gauntlets', label: 'Guantes', unlockKey: 'unlockedGauntlets', dictKey: 'gauntlets', fallback: 'none', defaultSize: [2, 2], zone: 'Brazos' },
  legs: { slot: 'legs', label: 'Pantalones', unlockKey: 'unlockedLegs', dictKey: 'legs', fallback: 'none', defaultSize: [2, 2], zone: 'Piernas' },
  boots: { slot: 'boots', label: 'Botas', unlockKey: 'unlockedBoots', dictKey: 'boots', fallback: 'none', defaultSize: [2, 2], zone: 'Piernas' },
  weapon: { slot: 'weapon', label: 'Arma', unlockKey: 'unlockedWeapons', dictKey: 'weapons', fallback: 'none', defaultSize: [1, 3], zone: 'Mano Der.' },
  shield: { slot: 'shield', label: 'Escudo', unlockKey: 'unlockedShields', dictKey: 'shields', fallback: 'none', defaultSize: [2, 3], zone: 'Mano Izq.' }
};

let uidCounter = 1;
export function nextGridUid() {
  uidCounter += 1;
  return `bg_${Date.now().toString(36)}_${uidCounter}`;
}

export function getRarityInfo(rarity) {
  return TQ_RARITY[rarity] || TQ_RARITY.common;
}

export function getGearDef(GameData, slot, id) {
  const meta = GEAR_SLOT_META[slot];
  if (!meta) return null;
  return GameData[meta.dictKey]?.[id] || null;
}

export function getEntrySize(GameData, kind, id) {
  if (kind === 'item') return [1, 1];
  if (kind === 'tool') return [1, 2];
  const meta = GEAR_SLOT_META[kind];
  if (!meta) return [1, 1];
  const def = GameData[meta.dictKey]?.[id];
  if (Array.isArray(def?.gridSize) && def.gridSize.length === 2) {
    return [def.gridSize[0], def.gridSize[1]];
  }
  return [...meta.defaultSize];
}

export function getMaxStack(GameData, kind, id) {
  if (kind !== 'item') return 1;
  const item = GameData.itemMap?.[id];
  if (!item) return 20;
  if (item.category === 'consumable') return 10;
  if (item.category === 'building') return 5;
  if (item.category === 'forge_part') return 10;
  return 30;
}

export function getEntryMeta(GameData, entry) {
  if (!entry) return null;
  if (entry.kind === 'item') {
    const it = GameData.itemMap?.[entry.id];
    if (!it) return null;
    return {
      name: it.name,
      iconKey: it.iconKey,
      rarity: it.rarity || 'common',
      desc: it.desc || '',
      def: it,
      sellPrice: Math.max(1, Math.round((it.basePrice || 10) * 0.65))
    };
  }
  if (entry.kind === 'tool') {
    const tDef = GameData.tools?.[entry.id];
    const lv = entry.level || 1;
    const tierObj = tDef?.tiers?.[lv - 1];
    return {
      name: tierObj?.title || tDef?.name || entry.id,
      iconKey: tDef?.iconKey || 'tool_pickaxe',
      rarity: lv >= 5 ? 'epic' : lv >= 3 ? 'rare' : lv >= 2 ? 'uncommon' : 'common',
      desc: `Herramienta de recolección (Nv.${lv}).`,
      def: tDef,
      sellPrice: 0
    };
  }
  const gDef = getGearDef(GameData, entry.kind, entry.id);
  if (!gDef) return null;
  return {
    name: gDef.name,
    iconKey: gDef.iconKey,
    rarity: gDef.rarity || 'common',
    desc: gDef.desc || '',
    def: gDef,
    sellPrice: gDef.sellPrice || Math.max(10, Math.round((gDef.priceGold || 50) * 0.45))
  };
}

export function buildOccupancyMatrix(bagGrid, ignoreUid = null) {
  const matrix = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(null));
  for (const entry of bagGrid || []) {
    if (!entry || entry.uid === ignoreUid) continue;
    for (let dy = 0; dy < entry.h; dy++) {
      for (let dx = 0; dx < entry.w; dx++) {
        const gx = entry.x + dx;
        const gy = entry.y + dy;
        if (gx >= 0 && gx < GRID_COLS && gy >= 0 && gy < GRID_ROWS) {
          matrix[gy][gx] = entry.uid;
        }
      }
    }
  }
  return matrix;
}

export function canPlaceAt(bagGrid, x, y, w, h, ignoreUid = null) {
  if (x < 0 || y < 0 || x + w > GRID_COLS || y + h > GRID_ROWS) {
    return { inBounds: false, fits: false, overlappingUids: [] };
  }
  const matrix = buildOccupancyMatrix(bagGrid, ignoreUid);
  const overlaps = new Set();
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const occ = matrix[y + dy][x + dx];
      if (occ) overlaps.add(occ);
    }
  }
  const overlappingUids = Array.from(overlaps);
  return { inBounds: true, fits: overlappingUids.length === 0, overlappingUids };
}

export function findFreeSlot(bagGrid, w, h, ignoreUid = null) {
  const matrix = buildOccupancyMatrix(bagGrid, ignoreUid);
  // Column-first packing (Titan Quest style: fills left-to-right columns cleanly)
  for (let x = 0; x <= GRID_COLS - w; x++) {
    for (let y = 0; y <= GRID_ROWS - h; y++) {
      let ok = true;
      for (let dy = 0; dy < h && ok; dy++) {
        for (let dx = 0; dx < w; dx++) {
          if (matrix[y + dy][x + dx]) {
            ok = false;
            break;
          }
        }
      }
      if (ok) return { x, y };
    }
  }
  return null;
}

export function getGridCellsUsed(bagGrid) {
  let used = 0;
  for (const e of bagGrid || []) {
    used += (e.w || 1) * (e.h || 1);
  }
  return used;
}

export function syncLegacyStateFromGrid(targetState, GameData) {
  if (!Array.isArray(targetState.bagGrid)) targetState.bagGrid = [];

  // 1. Rebuild state.inventory counts from grid item stacks
  const inv = {};
  for (const e of targetState.bagGrid) {
    if (e.kind === 'item' && e.qty > 0 && GameData.itemMap?.[e.id]) {
      inv[e.id] = (inv[e.id] || 0) + e.qty;
    }
  }
  targetState.inventory = inv;

  // 2. Keep state.unlocked* synced as union of (equipped + in bagGrid)
  for (const meta of Object.values(GEAR_SLOT_META)) {
    const set = new Set();
    const eqId = targetState.equipment?.[meta.slot];
    if (eqId && eqId !== 'none' && GameData[meta.dictKey]?.[eqId]) {
      set.add(eqId);
    }
    for (const e of targetState.bagGrid) {
      if (e.kind === meta.slot && e.id && e.id !== 'none' && GameData[meta.dictKey]?.[e.id]) {
        set.add(e.id);
      }
    }
    targetState[meta.unlockKey] = Array.from(set);
  }
}

export function hydrateGridFromLegacy(targetState, GameData) {
  if (!Array.isArray(targetState.bagGrid)) {
    targetState.bagGrid = [];
  }

  // Clean out invalid entries & ensure valid coords
  const validEntries = [];
  const tempGrid = [];
  for (const raw of targetState.bagGrid) {
    if (!raw || !raw.kind || !raw.id) continue;
    if (raw.kind === 'item' && (!GameData.itemMap?.[raw.id] || (raw.qty || 0) <= 0)) continue;
    if (GEAR_SLOT_META[raw.kind] && !getGearDef(GameData, raw.kind, raw.id)) continue;
    const [w, h] = getEntrySize(GameData, raw.kind, raw.id);
    const entry = {
      uid: raw.uid || nextGridUid(),
      kind: raw.kind,
      id: raw.id,
      x: raw.x ?? 0,
      y: raw.y ?? 0,
      w,
      h,
      qty: raw.kind === 'item' ? Math.max(1, raw.qty | 0) : 1
    };
    const check = canPlaceAt(tempGrid, entry.x, entry.y, w, h);
    if (check.fits) {
      tempGrid.push(entry);
      validEntries.push(entry);
    } else {
      const spot = findFreeSlot(tempGrid, w, h);
      if (spot) {
        entry.x = spot.x;
        entry.y = spot.y;
        tempGrid.push(entry);
        validEntries.push(entry);
      }
    }
  }
  targetState.bagGrid = validEntries;

  // If migrating an old save with empty bagGrid, populate from legacy inventory & unequipped unlocked gear
  if (targetState.bagGrid.length === 0) {
    for (const [itemId, qty] of Object.entries(targetState.inventory || {})) {
      if (!GameData.itemMap?.[itemId] || qty <= 0) continue;
      addItemToGrid(targetState, GameData, itemId, qty);
    }
    for (const meta of Object.values(GEAR_SLOT_META)) {
      const unlocked = targetState[meta.unlockKey] || [];
      for (const id of unlocked) {
        if (!id || id === 'none' || targetState.equipment?.[meta.slot] === id) continue;
        addGearToGrid(targetState, GameData, meta.slot, id);
      }
    }
  }

  syncLegacyStateFromGrid(targetState, GameData);
}

export function addItemToGrid(targetState, GameData, itemId, qty = 1) {
  if (!GameData.itemMap?.[itemId] || qty <= 0) return 0;
  if (!Array.isArray(targetState.bagGrid)) targetState.bagGrid = [];

  const maxStack = getMaxStack(GameData, 'item', itemId);
  let remaining = qty | 0;
  let added = 0;

  // 1. Fill existing stacks first
  for (const e of targetState.bagGrid) {
    if (remaining <= 0) break;
    if (e.kind === 'item' && e.id === itemId && e.qty < maxStack) {
      const canAdd = Math.min(remaining, maxStack - e.qty);
      e.qty += canAdd;
      remaining -= canAdd;
      added += canAdd;
    }
  }

  // 2. Place new 1×1 stacks into free slots
  while (remaining > 0) {
    const spot = findFreeSlot(targetState.bagGrid, 1, 1);
    if (!spot) break;
    const chunk = Math.min(remaining, maxStack);
    targetState.bagGrid.push({
      uid: nextGridUid(),
      kind: 'item',
      id: itemId,
      x: spot.x,
      y: spot.y,
      w: 1,
      h: 1,
      qty: chunk
    });
    remaining -= chunk;
    added += chunk;
  }

  if (added > 0) syncLegacyStateFromGrid(targetState, GameData);
  return added;
}

export function removeItemFromGrid(targetState, GameData, itemId, qty = 1) {
  if (qty <= 0) return true;
  if (!Array.isArray(targetState.bagGrid)) return false;

  const totalHave = targetState.bagGrid
    .filter((e) => e.kind === 'item' && e.id === itemId)
    .reduce((s, e) => s + e.qty, 0);
  if (totalHave < qty) return false;

  let remaining = qty;
  // Remove from smallest/rightmost stacks first
  const stacks = targetState.bagGrid
    .filter((e) => e.kind === 'item' && e.id === itemId)
    .sort((a, b) => a.qty - b.qty);

  for (const st of stacks) {
    if (remaining <= 0) break;
    const take = Math.min(st.qty, remaining);
    st.qty -= take;
    remaining -= take;
  }

  targetState.bagGrid = targetState.bagGrid.filter((e) => !(e.kind === 'item' && e.qty <= 0));
  syncLegacyStateFromGrid(targetState, GameData);
  return true;
}

export function addGearToGrid(targetState, GameData, slot, gearId, preferredPos = null) {
  const meta = GEAR_SLOT_META[slot];
  if (!meta || !gearId || gearId === 'none') return null;
  if (!getGearDef(GameData, slot, gearId)) return null;
  if (!Array.isArray(targetState.bagGrid)) targetState.bagGrid = [];

  const [w, h] = getEntrySize(GameData, slot, gearId);
  let pos = null;
  if (preferredPos) {
    const chk = canPlaceAt(targetState.bagGrid, preferredPos.x, preferredPos.y, w, h);
    if (chk.fits) pos = preferredPos;
  }
  if (!pos) pos = findFreeSlot(targetState.bagGrid, w, h);
  if (!pos) return null;

  const entry = {
    uid: nextGridUid(),
    kind: slot,
    id: gearId,
    x: pos.x,
    y: pos.y,
    w,
    h,
    qty: 1
  };
  targetState.bagGrid.push(entry);
  if (slot === 'weapon' && !targetState.gearLevels.weapon[gearId]) targetState.gearLevels.weapon[gearId] = 1;
  if (slot === 'armor' && !targetState.gearLevels.armor[gearId]) targetState.gearLevels.armor[gearId] = 1;
  syncLegacyStateFromGrid(targetState, GameData);
  return entry;
}

export function removeGridEntryByUid(targetState, GameData, uid) {
  if (!Array.isArray(targetState.bagGrid)) return null;
  const idx = targetState.bagGrid.findIndex((e) => e.uid === uid);
  if (idx === -1) return null;
  const [removed] = targetState.bagGrid.splice(idx, 1);
  syncLegacyStateFromGrid(targetState, GameData);
  return removed;
}

/**
 * Move an entry inside the 12x5 grid.
 * - If destination is empty: places directly.
 * - If destination has 1 overlapping item:
 *   * If same stackable item with room: merges stack.
 *   * Otherwise: automatic Titan Quest swap!
 */
export function moveOrSwapInGrid(targetState, GameData, uid, targetX, targetY) {
  const entry = targetState.bagGrid.find((e) => e.uid === uid);
  if (!entry) return { ok: false, reason: 'Ítem no encontrado' };

  const check = canPlaceAt(targetState.bagGrid, targetX, targetY, entry.w, entry.h, entry.uid);
  if (!check.inBounds) return { ok: false, reason: 'Fuera de la cuadrícula' };

  if (check.fits) {
    entry.x = targetX;
    entry.y = targetY;
    return { ok: true, action: 'move' };
  }

  if (check.overlappingUids.length === 1) {
    const otherUid = check.overlappingUids[0];
    const other = targetState.bagGrid.find((e) => e.uid === otherUid);
    if (!other) return { ok: false, reason: 'Espacio ocupado' };

    // Merge identical stackable items
    if (entry.kind === 'item' && other.kind === 'item' && entry.id === other.id) {
      const maxStack = getMaxStack(GameData, 'item', entry.id);
      const space = maxStack - other.qty;
      if (space > 0) {
        const moveQty = Math.min(space, entry.qty);
        other.qty += moveQty;
        entry.qty -= moveQty;
        if (entry.qty <= 0) {
          targetState.bagGrid = targetState.bagGrid.filter((e) => e.uid !== entry.uid);
        }
        syncLegacyStateFromGrid(targetState, GameData);
        return { ok: true, action: 'merge' };
      }
    }

    // Automatic single-item swap: try placing `other` at `entry`'s old position, else any free cell
    const oldX = entry.x;
    const oldY = entry.y;
    const tempWithoutBoth = targetState.bagGrid.filter((e) => e.uid !== entry.uid && e.uid !== other.uid);
    const placedEntry = { ...entry, x: targetX, y: targetY };
    const withEntry = [...tempWithoutBoth, placedEntry];

    const oldSpotCheck = canPlaceAt(withEntry, oldX, oldY, other.w, other.h);
    if (oldSpotCheck.fits) {
      entry.x = targetX;
      entry.y = targetY;
      other.x = oldX;
      other.y = oldY;
      return { ok: true, action: 'swap', swappedUid: other.uid };
    }

    const fallbackSpot = findFreeSlot(withEntry, other.w, other.h);
    if (fallbackSpot) {
      entry.x = targetX;
      entry.y = targetY;
      other.x = fallbackSpot.x;
      other.y = fallbackSpot.y;
      return { ok: true, action: 'swap', swappedUid: other.uid };
    }
  }

  return { ok: false, reason: 'Sin espacio suficiente en esa zona' };
}

/**
 * Equip a gear entry from the 12x5 grid into its paper-doll slot (or swap with currently equipped piece).
 */
export function equipFromGrid(targetState, GameData, uid, forcedSlot = null) {
  const entry = targetState.bagGrid.find((e) => e.uid === uid);
  if (!entry) return { ok: false, reason: 'Objeto no encontrado' };
  const slot = entry.kind;
  const meta = GEAR_SLOT_META[slot];
  if (!meta) return { ok: false, reason: 'No es una pieza equipable' };
  if (forcedSlot && forcedSlot !== slot) {
    return { ok: false, reason: `Solo va en ranura ${meta.label}` };
  }

  const prevId = targetState.equipment[slot];
  const hasPrev = Boolean(prevId && prevId !== 'none');

  // Remove new piece from grid temporarily
  const oldPos = { x: entry.x, y: entry.y };
  const withoutNew = targetState.bagGrid.filter((e) => e.uid !== uid);

  if (hasPrev) {
    const [pw, ph] = getEntrySize(GameData, slot, prevId);
    let dest = null;
    if (canPlaceAt(withoutNew, oldPos.x, oldPos.y, pw, ph).fits) {
      dest = oldPos;
    } else {
      dest = findFreeSlot(withoutNew, pw, ph);
    }
    if (!dest) {
      return { ok: false, reason: 'Sin espacio en la grilla 12×5 para intercambiar' };
    }
    withoutNew.push({
      uid: nextGridUid(),
      kind: slot,
      id: prevId,
      x: dest.x,
      y: dest.y,
      w: pw,
      h: ph,
      qty: 1
    });
  }

  targetState.bagGrid = withoutNew;
  targetState.equipment[slot] = entry.id;
  if (slot === 'weapon') {
    targetState.equipment.activeHand = 'weapon';
    if (!targetState.gearLevels.weapon[entry.id]) targetState.gearLevels.weapon[entry.id] = 1;
  }
  if (slot === 'armor' && !targetState.gearLevels.armor[entry.id]) {
    targetState.gearLevels.armor[entry.id] = 1;
  }

  syncLegacyStateFromGrid(targetState, GameData);
  return { ok: true, slot, equippedId: entry.id, swappedId: hasPrev ? prevId : null };
}

/**
 * Unequip an item from one of the 7 paper-doll slots into the 12x5 grid.
 */
export function unequipToGrid(targetState, GameData, slot, targetX = null, targetY = null) {
  const meta = GEAR_SLOT_META[slot];
  if (!meta) return { ok: false, reason: 'Ranura inválida' };
  const curId = targetState.equipment[slot];
  if (!curId || curId === 'none') return { ok: false, reason: 'Ranura vacía' };

  const [w, h] = getEntrySize(GameData, slot, curId);
  let pos = null;

  // If dropped directly onto a specific cell in the grid:
  if (targetX !== null && targetY !== null) {
    const chk = canPlaceAt(targetState.bagGrid, targetX, targetY, w, h);
    if (chk.fits) {
      pos = { x: targetX, y: targetY };
    } else if (chk.overlappingUids.length === 1) {
      // If dropped onto a matching gear piece in the grid, swap directly!
      const under = targetState.bagGrid.find((e) => e.uid === chk.overlappingUids[0]);
      if (under && under.kind === slot) {
        return equipFromGrid(targetState, GameData, under.uid, slot);
      }
    }
  }

  if (!pos) pos = findFreeSlot(targetState.bagGrid, w, h);
  if (!pos) return { ok: false, reason: 'Inventario 12×5 lleno' };

  targetState.bagGrid.push({
    uid: nextGridUid(),
    kind: slot,
    id: curId,
    x: pos.x,
    y: pos.y,
    w,
    h,
    qty: 1
  });
  targetState.equipment[slot] = meta.fallback;
  if (slot === 'weapon' && targetState.equipment.activeHand === 'weapon') {
    targetState.equipment.activeHand = 'none';
  }
  syncLegacyStateFromGrid(targetState, GameData);
  return { ok: true, unequippedId: curId };
}

/**
 * Auto-sort the 12×5 grid: merges stacks, sorts largest-first & by category/rarity, packs cleanly.
 */
export function autoSortGrid(targetState, GameData) {
  if (!Array.isArray(targetState.bagGrid)) return false;

  // 1. Consolidate stacks for items
  const itemTotals = new Map();
  const nonItems = [];
  for (const e of targetState.bagGrid) {
    if (e.kind === 'item') {
      itemTotals.set(e.id, (itemTotals.get(e.id) || 0) + (e.qty || 1));
    } else {
      nonItems.push({ ...e });
    }
  }

  const toPlace = [...nonItems];
  for (const [id, total] of itemTotals.entries()) {
    const maxS = getMaxStack(GameData, 'item', id);
    let rem = total;
    while (rem > 0) {
      const chunk = Math.min(rem, maxS);
      toPlace.push({ uid: nextGridUid(), kind: 'item', id, w: 1, h: 1, qty: chunk });
      rem -= chunk;
    }
  }

  const rarityRank = { mythic: 6, legendary: 6, epic: 5, rare: 4, uncommon: 3, magic: 3, common: 2, broken: 1 };
  const kindOrder = { weapon: 0, shield: 1, armor: 2, helmet: 3, gauntlets: 4, legs: 5, boots: 6, tool: 7, item: 8 };

  toPlace.sort((a, b) => {
    const areaDiff = b.w * b.h - a.w * a.h;
    if (areaDiff !== 0) return areaDiff;
    if (b.h !== a.h) return b.h - a.h;
    const koDiff = (kindOrder[a.kind] ?? 9) - (kindOrder[b.kind] ?? 9);
    if (koDiff !== 0) return koDiff;
    const ma = getEntryMeta(GameData, a);
    const mb = getEntryMeta(GameData, b);
    const rDiff = (rarityRank[mb?.rarity] || 2) - (rarityRank[ma?.rarity] || 2);
    if (rDiff !== 0) return rDiff;
    return (ma?.name || a.id).localeCompare(mb?.name || b.id);
  });

  const packed = [];
  const leftovers = [];
  for (const item of toPlace) {
    const spot = findFreeSlot(packed, item.w, item.h);
    if (spot) {
      packed.push({ ...item, x: spot.x, y: spot.y });
    } else {
      leftovers.push(item);
    }
  }

  // Only replace if everything fit (safety guarantee)
  if (leftovers.length === 0) {
    targetState.bagGrid = packed;
    syncLegacyStateFromGrid(targetState, GameData);
    return true;
  }
  return false;
}
