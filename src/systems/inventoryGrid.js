// ============================================================================
// Mercadere — Motor de Inventario Espacial 12×5 (Inventario, Materiales, Edificios)
// ============================================================================
// - Matrices fijas de 12 columnas × 5 filas (60 celdas).
// - El oro NUNCA ocupa celdas.
// - Equipo equipado vive en state.equipment[slot].
// - Equipo sin equipar, herramientas, consumibles y semillas viven en state.bagGrid.
// - Materiales, minerales, maderas, lingotes y recursos viven en state.materialsGrid.
// - Edificios ya fabricados viven en state.buildingsGrid.
// - Movimiento estricto SIN intercambio (no-swap): solo permite soltar en celdas
//   completamente vacías o apilar el mismo ítem apilable si tiene espacio.
// - Sincroniza automáticamente state.inventory y state.unlocked* para mantener
//   100% compatibilidad con crafteo, hornos, herrero, baúles, granjas y misiones.
// ============================================================================

export const GRID_COLS = 12;
export const GRID_ROWS = 5;

const MATERIAL_CATEGORIES = new Set([
  'wood',
  'ore',
  'fish',
  'crop',
  'monster',
  'refined',
  'forge_part',
  'luxury'
]);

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

export function isMaterialItem(GameData, itemId) {
  const it = GameData.itemMap?.[itemId];
  return Boolean(it && MATERIAL_CATEGORIES.has(it.category));
}

export function isBuildingItem(GameData, itemId) {
  const it = GameData.itemMap?.[itemId];
  return Boolean(it && it.category === 'building');
}

export function getGridKeyForItem(GameData, itemId) {
  if (isBuildingItem(GameData, itemId)) return 'buildingsGrid';
  if (isMaterialItem(GameData, itemId)) return 'materialsGrid';
  return 'bagGrid';
}

function ensureGridArray(targetState, gridKey) {
  if (!Array.isArray(targetState[gridKey])) {
    targetState[gridKey] = [];
  }
  return targetState[gridKey];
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
  if (entry.kind === 'carried_chest') {
    const lv = Math.max(1, Number(entry.level) || 1);
    const slotsArr = Array.isArray(entry.carriedChest?.slots) ? entry.carriedChest.slots : [];
    const storedCount = slotsArr.filter(Boolean).length;
    const cap = 18 + (lv - 1) * 6;
    return {
      name: `Baúl Nv.${lv}`,
      iconKey: 'storage_chest',
      rarity: lv >= 4 ? 'epic' : lv >= 3 ? 'rare' : lv >= 2 ? 'uncommon' : 'common',
      desc: storedCount > 0
        ? `Baúl Nv.${lv} con ${storedCount}/${cap} ranuras ocupadas (contenido preservado).`
        : `Baúl Nv.${lv} listo para colocar (${cap} ranuras).`,
      def: { category: 'building', buildingId: 'storage_chest' },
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

export function buildOccupancyMatrix(gridEntries, ignoreUid = null) {
  const matrix = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(null));
  for (const entry of gridEntries || []) {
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

export function canPlaceAt(gridEntries, x, y, w, h, ignoreUid = null) {
  if (x < 0 || y < 0 || x + w > GRID_COLS || y + h > GRID_ROWS) {
    return { inBounds: false, fits: false, overlappingUids: [] };
  }
  const matrix = buildOccupancyMatrix(gridEntries, ignoreUid);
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

export function canMergeStackAt(gridEntries, GameData, movingEntry, targetX, targetY) {
  if (!movingEntry || movingEntry.kind !== 'item') return false;
  const chk = canPlaceAt(gridEntries, targetX, targetY, movingEntry.w, movingEntry.h, movingEntry.uid);
  if (!chk.inBounds || chk.fits || chk.overlappingUids.length !== 1) return false;
  const other = (gridEntries || []).find((e) => e.uid === chk.overlappingUids[0]);
  if (!other || other.kind !== 'item' || other.id !== movingEntry.id) return false;
  const maxStack = getMaxStack(GameData, 'item', movingEntry.id);
  return (other.qty || 1) < maxStack;
}

export function findFreeSlot(gridEntries, w, h, ignoreUid = null) {
  const matrix = buildOccupancyMatrix(gridEntries, ignoreUid);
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

export function getGridCellsUsed(gridEntries) {
  let used = 0;
  for (const e of gridEntries || []) {
    used += (e.w || 1) * (e.h || 1);
  }
  return used;
}

function syncToolsInBagGrid(targetState, GameData) {
  const bag = ensureGridArray(targetState, 'bagGrid');
  const tools = targetState.tools || {};

  // Remove tool entries whose level dropped to 0 or invalid
  targetState.bagGrid = bag.filter((e) => {
    if (e.kind !== 'tool') return true;
    return (tools[e.id] || 0) > 0 && Boolean(GameData.tools?.[e.id]);
  });

  // Update existing tool levels or add missing owned tools
  for (const [toolKey, lv] of Object.entries(tools)) {
    if (!lv || lv <= 0 || !GameData.tools?.[toolKey]) continue;
    const existing = targetState.bagGrid.find((e) => e.kind === 'tool' && e.id === toolKey);
    if (existing) {
      existing.level = lv;
    } else {
      const [w, h] = getEntrySize(GameData, 'tool', toolKey);
      const spot = findFreeSlot(targetState.bagGrid, w, h);
      if (spot) {
        targetState.bagGrid.push({
          uid: nextGridUid(),
          kind: 'tool',
          id: toolKey,
          level: lv,
          x: spot.x,
          y: spot.y,
          w,
          h,
          qty: 1
        });
      }
    }
  }
}

export function syncLegacyStateFromGrid(targetState, GameData) {
  ensureGridArray(targetState, 'bagGrid');
  ensureGridArray(targetState, 'materialsGrid');
  ensureGridArray(targetState, 'buildingsGrid');

  syncToolsInBagGrid(targetState, GameData);

  // 1. Rebuild state.inventory counts from ALL 3 grids so craft/furnace/blacksmith/building never break
  const inv = {};
  for (const gridKey of ['bagGrid', 'materialsGrid', 'buildingsGrid']) {
    for (const e of targetState[gridKey]) {
      if (e.kind === 'item' && e.qty > 0 && GameData.itemMap?.[e.id]) {
        inv[e.id] = (inv[e.id] || 0) + e.qty;
      }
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

function normalizeGridEntries(rawList, GameData, expectedGridKey, overflowByGrid) {
  const validEntries = [];
  const tempGrid = [];

  for (const raw of rawList || []) {
    if (!raw || !raw.kind || !raw.id) continue;
    if (raw.kind === 'item') {
      if (!GameData.itemMap?.[raw.id] || (raw.qty || 0) <= 0) continue;
      const targetKey = getGridKeyForItem(GameData, raw.id);
      if (targetKey !== expectedGridKey) {
        overflowByGrid[targetKey].push({ ...raw });
        continue;
      }
    } else if (raw.kind === 'tool') {
      if (!GameData.tools?.[raw.id]) continue;
      if (expectedGridKey !== 'bagGrid') {
        overflowByGrid.bagGrid.push({ ...raw });
        continue;
      }
    } else if (GEAR_SLOT_META[raw.kind]) {
      if (!getGearDef(GameData, raw.kind, raw.id)) continue;
      if (expectedGridKey !== 'bagGrid') {
        overflowByGrid.bagGrid.push({ ...raw });
        continue;
      }
    } else {
      continue;
    }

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
    if (raw.kind === 'tool') entry.level = raw.level || 1;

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

  return validEntries;
}

export function hydrateGridFromLegacy(targetState, GameData) {
  ensureGridArray(targetState, 'bagGrid');
  ensureGridArray(targetState, 'materialsGrid');
  ensureGridArray(targetState, 'buildingsGrid');

  const hadAnyGridEntry =
    targetState.bagGrid.length > 0 ||
    targetState.materialsGrid.length > 0 ||
    targetState.buildingsGrid.length > 0;

  const overflow = { bagGrid: [], materialsGrid: [], buildingsGrid: [] };

  const cleanBag = normalizeGridEntries(targetState.bagGrid, GameData, 'bagGrid', overflow);
  const cleanMats = normalizeGridEntries(targetState.materialsGrid, GameData, 'materialsGrid', overflow);
  const cleanBlds = normalizeGridEntries(targetState.buildingsGrid, GameData, 'buildingsGrid', overflow);

  targetState.bagGrid = cleanBag;
  targetState.materialsGrid = cleanMats;
  targetState.buildingsGrid = cleanBlds;

  // Place any migrated entries into their proper grid
  for (const gridKey of ['bagGrid', 'materialsGrid', 'buildingsGrid']) {
    for (const raw of overflow[gridKey]) {
      if (raw.kind === 'item') {
        addItemToGrid(targetState, GameData, raw.id, raw.qty || 1);
      } else if (GEAR_SLOT_META[raw.kind]) {
        addGearToGrid(targetState, GameData, raw.kind, raw.id);
      }
    }
  }

  // If migrating an old save with completely empty grids, populate from legacy inventory & unequipped gear
  if (!hadAnyGridEntry) {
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
  const gridKey = getGridKeyForItem(GameData, itemId);
  const grid = ensureGridArray(targetState, gridKey);

  const maxStack = getMaxStack(GameData, 'item', itemId);
  let remaining = qty | 0;
  let added = 0;

  // 1. Fill existing stacks first
  for (const e of grid) {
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
    const spot = findFreeSlot(grid, 1, 1);
    if (!spot) break;
    const chunk = Math.min(remaining, maxStack);
    grid.push({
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
  const gridKey = getGridKeyForItem(GameData, itemId);
  const grid = ensureGridArray(targetState, gridKey);

  const totalHave = grid
    .filter((e) => e.kind === 'item' && e.id === itemId)
    .reduce((s, e) => s + e.qty, 0);
  if (totalHave < qty) return false;

  let remaining = qty;
  const stacks = grid
    .filter((e) => e.kind === 'item' && e.id === itemId)
    .sort((a, b) => a.qty - b.qty);

  for (const st of stacks) {
    if (remaining <= 0) break;
    const take = Math.min(st.qty, remaining);
    st.qty -= take;
    remaining -= take;
  }

  targetState[gridKey] = grid.filter((e) => !(e.kind === 'item' && e.qty <= 0));
  syncLegacyStateFromGrid(targetState, GameData);
  return true;
}

export function addGearToGrid(targetState, GameData, slot, gearId, preferredPos = null) {
  const meta = GEAR_SLOT_META[slot];
  if (!meta || !gearId || gearId === 'none') return null;
  if (!getGearDef(GameData, slot, gearId)) return null;
  const grid = ensureGridArray(targetState, 'bagGrid');

  const [w, h] = getEntrySize(GameData, slot, gearId);
  let pos = null;
  if (preferredPos) {
    const chk = canPlaceAt(grid, preferredPos.x, preferredPos.y, w, h);
    if (chk.fits) pos = preferredPos;
  }
  if (!pos) pos = findFreeSlot(grid, w, h);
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
  grid.push(entry);
  if (slot === 'weapon' && !targetState.gearLevels.weapon[gearId]) targetState.gearLevels.weapon[gearId] = 1;
  if (slot === 'armor' && !targetState.gearLevels.armor[gearId]) targetState.gearLevels.armor[gearId] = 1;
  syncLegacyStateFromGrid(targetState, GameData);
  return entry;
}

export function removeGridEntryByUid(targetState, GameData, uid) {
  for (const gridKey of ['bagGrid', 'materialsGrid', 'buildingsGrid']) {
    const grid = ensureGridArray(targetState, gridKey);
    const idx = grid.findIndex((e) => e.uid === uid);
    if (idx !== -1) {
      if (grid[idx].kind === 'tool') return null;
      const [removed] = grid.splice(idx, 1);
      syncLegacyStateFromGrid(targetState, GameData);
      return removed;
    }
  }
  return null;
}

/**
 * Move an entry inside a 12×5 grid (STRICT NO-SWAP).
 * - If destination is completely empty: places directly.
 * - If destination has 1 overlapping identical stackable item with room: merges stack.
 * - Otherwise (any cell occupied by another item): BLOCKS movement and leaves item intact.
 */
export function moveOrSwapInGrid(targetState, GameData, uid, targetX, targetY, gridKey = 'bagGrid') {
  const grid = ensureGridArray(targetState, gridKey);
  const entry = grid.find((e) => e.uid === uid);
  if (!entry) return { ok: false, reason: 'Ítem no encontrado' };

  const check = canPlaceAt(grid, targetX, targetY, entry.w, entry.h, entry.uid);
  if (!check.inBounds) return { ok: false, reason: 'Fuera de la cuadrícula' };

  if (check.fits) {
    entry.x = targetX;
    entry.y = targetY;
    return { ok: true, action: 'move' };
  }

  // Only allow merging identical stackable items; NEVER swap with another item
  if (check.overlappingUids.length === 1) {
    const other = grid.find((e) => e.uid === check.overlappingUids[0]);
    if (other && entry.kind === 'item' && other.kind === 'item' && entry.id === other.id) {
      const maxStack = getMaxStack(GameData, 'item', entry.id);
      const space = maxStack - other.qty;
      if (space > 0) {
        const moveQty = Math.min(space, entry.qty);
        other.qty += moveQty;
        entry.qty -= moveQty;
        if (entry.qty <= 0) {
          targetState[gridKey] = grid.filter((e) => e.uid !== entry.uid);
        }
        syncLegacyStateFromGrid(targetState, GameData);
        return { ok: true, action: 'merge' };
      }
    }
  }

  return { ok: false, reason: 'Espacio ocupado' };
}

/**
 * Equip a gear entry from bagGrid into its paper-doll slot.
 */
export function equipFromGrid(targetState, GameData, uid, forcedSlot = null) {
  const bag = ensureGridArray(targetState, 'bagGrid');
  const entry = bag.find((e) => e.uid === uid);
  if (!entry) return { ok: false, reason: 'Objeto no encontrado' };
  const slot = entry.kind;
  const meta = GEAR_SLOT_META[slot];
  if (!meta) return { ok: false, reason: 'No es una pieza equipable' };
  if (forcedSlot && forcedSlot !== slot) {
    return { ok: false, reason: `Solo va en ranura ${meta.label}` };
  }

  const prevId = targetState.equipment[slot];
  const hasPrev = Boolean(prevId && prevId !== 'none');

  const oldPos = { x: entry.x, y: entry.y };
  const withoutNew = bag.filter((e) => e.uid !== uid);

  if (hasPrev) {
    const [pw, ph] = getEntrySize(GameData, slot, prevId);
    let dest = null;
    if (canPlaceAt(withoutNew, oldPos.x, oldPos.y, pw, ph).fits) {
      dest = oldPos;
    } else {
      dest = findFreeSlot(withoutNew, pw, ph);
    }
    if (!dest) {
      return { ok: false, reason: 'Sin espacio en el inventario' };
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
 * Unequip an item from one of the 7 paper-doll slots into bagGrid (NO-SWAP when dropped on occupied cells).
 */
export function unequipToGrid(targetState, GameData, slot, targetX = null, targetY = null) {
  const meta = GEAR_SLOT_META[slot];
  if (!meta) return { ok: false, reason: 'Ranura inválida' };
  const curId = targetState.equipment[slot];
  if (!curId || curId === 'none') return { ok: false, reason: 'Ranura vacía' };

  const bag = ensureGridArray(targetState, 'bagGrid');
  const [w, h] = getEntrySize(GameData, slot, curId);
  let pos = null;

  // If dropped directly onto a specific cell in the grid, strictly require empty cells (no swap)
  if (targetX !== null && targetY !== null) {
    const chk = canPlaceAt(bag, targetX, targetY, w, h);
    if (!chk.fits) {
      return { ok: false, reason: 'Espacio ocupado' };
    }
    pos = { x: targetX, y: targetY };
  } else {
    pos = findFreeSlot(bag, w, h);
  }

  if (!pos) return { ok: false, reason: 'Inventario lleno' };

  bag.push({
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
 * Auto-sort a 12×5 grid: merges stacks, sorts largest-first & by category/rarity, packs cleanly.
 */
export function autoSortGrid(targetState, GameData, gridKey = 'bagGrid') {
  const grid = ensureGridArray(targetState, gridKey);

  const itemTotals = new Map();
  const nonItems = [];
  for (const e of grid) {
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

  if (leftovers.length === 0) {
    targetState[gridKey] = packed;
    syncLegacyStateFromGrid(targetState, GameData);
    return true;
  }
  return false;
}
