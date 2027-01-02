// ============================================================================
// Mercadere — Motor de Inventario Espacial 12×5 (v3.5 — Instancias +0..+9)
// ============================================================================
// - Matrices fijas de 12 columnas × 5 filas (60 celdas).
// - El oro NUNCA ocupa celdas.
// - Equipo equipado vive en state.equipment[slot] + state.equippedGearMeta[slot].
// - Cada pieza en bagGrid conserva su propio refinePlus (0..9) y gemId propio,
//   evitando que subir una pieza replique el nivel en duplicados del inventario.
// - Movimiento estricto SIN intercambio (no-swap).
// ============================================================================

export const GRID_COLS = 12;
export const GRID_BASE_ROWS = 5;
export const GRID_LOCKED_ROWS = 2;
export const GRID_ROWS = GRID_BASE_ROWS + GRID_LOCKED_ROWS;
export const GRID_BASE_CELLS = GRID_COLS * GRID_BASE_ROWS;
export const GRID_LOCKED_CELLS = GRID_COLS * GRID_LOCKED_ROWS;
export const GRID_MAX_CELLS = GRID_COLS * GRID_ROWS;

export function getUnlockedGridCells(targetState) {
  const gatherVal = Math.max(1, Math.floor(Number(targetState?.attributes?.gather) || 1));
  const extra = Math.min(GRID_LOCKED_CELLS, Math.max(0, gatherVal - 1));
  return GRID_BASE_CELLS + extra;
}

export function isCellUnlocked(x, y, unlockedCells = GRID_BASE_CELLS) {
  if (x < 0 || y < 0 || x >= GRID_COLS || y >= GRID_ROWS) return false;
  return y * GRID_COLS + x < unlockedCells;
}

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

export function clampRefinePlus(val) {
  return Math.max(0, Math.min(13, Math.floor(Number(val) || 0)));
}

export function ensureEquippedGearMeta(targetState) {
  if (!targetState.equippedGearMeta || typeof targetState.equippedGearMeta !== 'object') {
    targetState.equippedGearMeta = {};
  }
  for (const slot of Object.keys(GEAR_SLOT_META)) {
    const cur = targetState.equippedGearMeta[slot];
    if (!cur || typeof cur !== 'object') {
      const eqId = targetState.equipment?.[slot];
      const legacyLv = eqId && eqId !== 'none' ? Number(targetState.gearLevels?.[slot]?.[eqId]) || 1 : 1;
      const legacyGem = slot === 'weapon' && eqId && eqId !== 'none' ? targetState.weaponGems?.[eqId] || null : null;
      targetState.equippedGearMeta[slot] = {
        refinePlus: clampRefinePlus(legacyLv - 1),
        gemId: legacyGem
      };
    } else {
      cur.refinePlus = clampRefinePlus(cur.refinePlus);
      cur.gemId = cur.gemId || null;
    }
  }
  return targetState.equippedGearMeta;
}

function syncLegacyEquippedLevel(targetState, slot, pieceId, refinePlus, gemId) {
  if (!pieceId || pieceId === 'none') return;
  if (!targetState.gearLevels || typeof targetState.gearLevels !== 'object') {
    targetState.gearLevels = {};
  }
  if (!targetState.gearLevels[slot] || typeof targetState.gearLevels[slot] !== 'object') {
    targetState.gearLevels[slot] = {};
  }
  targetState.gearLevels[slot][pieceId] = clampRefinePlus(refinePlus) + 1;

  if (slot === 'weapon') {
    if (!targetState.weaponGems || typeof targetState.weaponGems !== 'object') {
      targetState.weaponGems = {};
    }
    if (gemId) targetState.weaponGems[pieceId] = gemId;
    else delete targetState.weaponGems[pieceId];
  }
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

export function getEquippedItemKind(GameData, slot, id) {
  if (!id || id === 'none') return slot;
  if (slot === 'shield') {
    if (GameData.shields?.[id]) return 'shield';
    if (GameData.weapons?.[id]) return 'weapon';
  }
  return slot;
}

export function canEquipKindInSlot(kind, targetSlot) {
  if (!kind || !targetSlot || !GEAR_SLOT_META[targetSlot]) return false;
  if (kind === 'weapon') return targetSlot === 'weapon' || targetSlot === 'shield';
  if (kind === 'shield') return targetSlot === 'shield';
  return kind === targetSlot;
}

export function getGearDef(GameData, slot, id) {
  const meta = GEAR_SLOT_META[slot];
  if (!meta) return null;
  const primary = GameData[meta.dictKey]?.[id] || null;
  if (primary) return primary;
  if (slot === 'shield' && id && id !== 'none') {
    return GameData.weapons?.[id] || null;
  }
  return null;
}

export function getEntrySize(GameData, kind, id) {
  if (kind === 'item') return [1, 1];
  if (kind === 'tool') return [1, 2];
  const meta = GEAR_SLOT_META[kind];
  if (!meta) return [1, 1];
  const def = getGearDef(GameData, kind, id);
  if (Array.isArray(def?.gridSize) && def.gridSize.length === 2) {
    return [def.gridSize[0], def.gridSize[1]];
  }
  return [...meta.defaultSize];
}

export function getMaxStack(GameData, kind, id) {
  if (kind !== 'item') return 1;
  const item = GameData.itemMap?.[id];
  if (!item) return 20;
  if (item.category === 'consumable') return 20;
  if (item.category === 'building') return 5;
  if (item.category === 'forge_part') return 20;
  return 50;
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
  const refinePlus = clampRefinePlus(entry.refinePlus);
  return {
    name: gDef.name,
    iconKey: gDef.iconKey,
    rarity: gDef.rarity || 'common',
    desc: gDef.desc || '',
    def: gDef,
    refinePlus,
    gemId: entry.gemId || null,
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

export function canPlaceAt(gridEntries, x, y, w, h, ignoreUid = null, unlockedCells = GRID_BASE_CELLS) {
  if (x < 0 || y < 0 || x + w > GRID_COLS || y + h > GRID_ROWS) {
    return { inBounds: false, locked: false, fits: false, overlappingUids: [] };
  }
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      if (!isCellUnlocked(x + dx, y + dy, unlockedCells)) {
        return { inBounds: true, locked: true, fits: false, overlappingUids: [] };
      }
    }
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
  return { inBounds: true, locked: false, fits: overlappingUids.length === 0, overlappingUids };
}

export function canMergeStackAt(
  gridEntries,
  GameData,
  movingEntry,
  targetX,
  targetY,
  unlockedCells = GRID_BASE_CELLS
) {
  if (!movingEntry || movingEntry.kind !== 'item') return false;
  const chk = canPlaceAt(
    gridEntries,
    targetX,
    targetY,
    movingEntry.w,
    movingEntry.h,
    movingEntry.uid,
    unlockedCells
  );
  if (!chk.inBounds || chk.locked || chk.fits || chk.overlappingUids.length !== 1) return false;
  const other = (gridEntries || []).find((e) => e.uid === chk.overlappingUids[0]);
  if (!other || other.kind !== 'item' || other.id !== movingEntry.id) return false;
  const maxStack = getMaxStack(GameData, 'item', movingEntry.id);
  return (other.qty || 1) < maxStack;
}

export function findFreeSlot(gridEntries, w, h, ignoreUid = null, unlockedCells = GRID_BASE_CELLS) {
  const matrix = buildOccupancyMatrix(gridEntries, ignoreUid);
  for (let y = 0; y <= GRID_ROWS - h; y++) {
    for (let x = 0; x <= GRID_COLS - w; x++) {
      let ok = true;
      for (let dy = 0; dy < h && ok; dy++) {
        for (let dx = 0; dx < w; dx++) {
          if (!isCellUnlocked(x + dx, y + dy, unlockedCells) || matrix[y + dy][x + dx]) {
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
  const unlockedCells = getUnlockedGridCells(targetState);

  targetState.bagGrid = bag.filter((e) => {
    if (e.kind !== 'tool') return true;
    return (tools[e.id] || 0) > 0 && Boolean(GameData.tools?.[e.id]);
  });

  for (const [toolKey, lv] of Object.entries(tools)) {
    if (!lv || lv <= 0 || !GameData.tools?.[toolKey]) continue;
    const existing = targetState.bagGrid.find((e) => e.kind === 'tool' && e.id === toolKey);
    if (existing) {
      existing.level = lv;
    } else {
      const [w, h] = getEntrySize(GameData, 'tool', toolKey);
      const spot = findFreeSlot(targetState.bagGrid, w, h, null, unlockedCells);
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
  ensureEquippedGearMeta(targetState);

  syncToolsInBagGrid(targetState, GameData);

  // 1. Rebuild state.inventory counts from ALL 3 grids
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
    if (meta.slot === 'weapon') {
      const offId = targetState.equipment?.shield;
      if (offId && offId !== 'none' && GameData.weapons?.[offId]) {
        set.add(offId);
      }
    }
    for (const e of targetState.bagGrid) {
      if (e.kind === meta.slot && e.id && e.id !== 'none' && GameData[meta.dictKey]?.[e.id]) {
        set.add(e.id);
      }
    }
    targetState[meta.unlockKey] = Array.from(set);
  }
}

function normalizeGridEntries(
  rawList,
  GameData,
  expectedGridKey,
  overflowByGrid,
  unlockedCells = GRID_BASE_CELLS
) {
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
    if (GEAR_SLOT_META[raw.kind]) {
      entry.refinePlus = clampRefinePlus(raw.refinePlus);
      entry.gemId = raw.gemId || null;
    }

    const check = canPlaceAt(tempGrid, entry.x, entry.y, w, h, null, unlockedCells);
    if (check.fits) {
      tempGrid.push(entry);
      validEntries.push(entry);
    } else {
      const spot = findFreeSlot(tempGrid, w, h, null, unlockedCells);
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
  ensureEquippedGearMeta(targetState);

  const unlockedCells = getUnlockedGridCells(targetState);
  const hadAnyGridEntry =
    targetState.bagGrid.length > 0 ||
    targetState.materialsGrid.length > 0 ||
    targetState.buildingsGrid.length > 0;

  const overflow = { bagGrid: [], materialsGrid: [], buildingsGrid: [] };

  const cleanBag = normalizeGridEntries(
    targetState.bagGrid,
    GameData,
    'bagGrid',
    overflow,
    unlockedCells
  );
  const cleanMats = normalizeGridEntries(
    targetState.materialsGrid,
    GameData,
    'materialsGrid',
    overflow,
    unlockedCells
  );
  const cleanBlds = normalizeGridEntries(
    targetState.buildingsGrid,
    GameData,
    'buildingsGrid',
    overflow,
    unlockedCells
  );

  targetState.bagGrid = cleanBag;
  targetState.materialsGrid = cleanMats;
  targetState.buildingsGrid = cleanBlds;

  for (const gridKey of ['bagGrid', 'materialsGrid', 'buildingsGrid']) {
    for (const raw of overflow[gridKey]) {
      if (raw.kind === 'item') {
        addItemToGrid(targetState, GameData, raw.id, raw.qty || 1);
      } else if (GEAR_SLOT_META[raw.kind]) {
        addGearToGrid(targetState, GameData, raw.kind, raw.id, null, {
          refinePlus: raw.refinePlus || 0,
          gemId: raw.gemId || null
        });
      }
    }
  }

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
  const unlockedCells = getUnlockedGridCells(targetState);

  const maxStack = getMaxStack(GameData, 'item', itemId);
  let remaining = qty | 0;
  let added = 0;

  for (const e of grid) {
    if (remaining <= 0) break;
    if (e.kind === 'item' && e.id === itemId && e.qty < maxStack) {
      const canAdd = Math.min(remaining, maxStack - e.qty);
      e.qty += canAdd;
      remaining -= canAdd;
      added += canAdd;
    }
  }

  while (remaining > 0) {
    const spot = findFreeSlot(grid, 1, 1, null, unlockedCells);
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

export function addGearToGrid(targetState, GameData, slot, gearId, preferredPos = null, opts = {}) {
  const meta = GEAR_SLOT_META[slot];
  if (!meta || !gearId || gearId === 'none') return null;
  if (!getGearDef(GameData, slot, gearId)) return null;
  const grid = ensureGridArray(targetState, 'bagGrid');
  const unlockedCells = getUnlockedGridCells(targetState);

  const [w, h] = getEntrySize(GameData, slot, gearId);
  let pos = null;
  if (preferredPos) {
    const chk = canPlaceAt(grid, preferredPos.x, preferredPos.y, w, h, null, unlockedCells);
    if (chk.fits) pos = preferredPos;
  }
  if (!pos) pos = findFreeSlot(grid, w, h, null, unlockedCells);
  if (!pos) return null;

  const entry = {
    uid: nextGridUid(),
    kind: slot,
    id: gearId,
    x: pos.x,
    y: pos.y,
    w,
    h,
    qty: 1,
    refinePlus: clampRefinePlus(opts?.refinePlus),
    gemId: opts?.gemId || null
  };
  grid.push(entry);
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

export function moveOrSwapInGrid(targetState, GameData, uid, targetX, targetY, gridKey = 'bagGrid') {
  const grid = ensureGridArray(targetState, gridKey);
  const entry = grid.find((e) => e.uid === uid);
  if (!entry) return { ok: false, reason: 'Ítem no encontrado' };

  const unlockedCells = getUnlockedGridCells(targetState);
  const check = canPlaceAt(grid, targetX, targetY, entry.w, entry.h, entry.uid, unlockedCells);
  if (!check.inBounds) return { ok: false, reason: 'Fuera de la cuadrícula' };
  if (check.locked) return { ok: false, reason: 'Celda bloqueada (subí Recolector)' };

  if (check.fits) {
    entry.x = targetX;
    entry.y = targetY;
    return { ok: true, action: 'move' };
  }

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
 * Equipa una pieza desde bagGrid preservando su refinePlus y gemId individuales
 * y devolviendo al bagGrid la pieza previa con SU propio refinePlus, gemId y kind real.
 * - Arma: se puede equipar en Mano Der. ('weapon') o Mano Izq. ('shield').
 * - Escudo: SOLO se puede equipar en Mano Izq. ('shield').
 */
export function equipFromGrid(targetState, GameData, uid, forcedSlot = null) {
  const bag = ensureGridArray(targetState, 'bagGrid');
  const eqMeta = ensureEquippedGearMeta(targetState);
  const unlockedCells = getUnlockedGridCells(targetState);
  const entry = bag.find((e) => e.uid === uid);
  if (!entry) return { ok: false, reason: 'Objeto no encontrado' };
  const itemKind = entry.kind;
  const itemMeta = GEAR_SLOT_META[itemKind];
  if (!itemMeta) return { ok: false, reason: 'No es una pieza equipable' };

  if (forcedSlot && !canEquipKindInSlot(itemKind, forcedSlot)) {
    if (itemKind === 'shield') {
      return { ok: false, reason: 'El escudo solo se equipa en la mano izquierda' };
    }
    return { ok: false, reason: `Solo va en ranura ${itemMeta.label}` };
  }

  let targetSlot = forcedSlot || itemKind;
  if (!forcedSlot && itemKind === 'weapon') {
    const mainEmpty = !targetState.equipment.weapon || targetState.equipment.weapon === 'none';
    const offEmpty = !targetState.equipment.shield || targetState.equipment.shield === 'none';
    if (mainEmpty) targetSlot = 'weapon';
    else if (offEmpty) targetSlot = 'shield';
    else targetSlot = 'weapon';
  }

  const prevId = targetState.equipment[targetSlot];
  const hasPrev = Boolean(prevId && prevId !== 'none');
  const prevKind = hasPrev ? getEquippedItemKind(GameData, targetSlot, prevId) : targetSlot;
  const prevMeta = eqMeta[targetSlot] || { refinePlus: 0, gemId: null };

  const oldPos = { x: entry.x, y: entry.y };
  const withoutNew = bag.filter((e) => e.uid !== uid);

  if (hasPrev) {
    const [pw, ph] = getEntrySize(GameData, prevKind, prevId);
    let dest;
    if (canPlaceAt(withoutNew, oldPos.x, oldPos.y, pw, ph, null, unlockedCells).fits) {
      dest = oldPos;
    } else {
      dest = findFreeSlot(withoutNew, pw, ph, null, unlockedCells);
    }
    if (!dest) {
      return { ok: false, reason: 'Sin espacio en el inventario' };
    }
    withoutNew.push({
      uid: nextGridUid(),
      kind: prevKind,
      id: prevId,
      x: dest.x,
      y: dest.y,
      w: pw,
      h: ph,
      qty: 1,
      refinePlus: clampRefinePlus(prevMeta.refinePlus),
      gemId: prevMeta.gemId || null
    });
  }

  const newPlus = clampRefinePlus(entry.refinePlus);
  const newGem = itemKind === 'weapon' ? entry.gemId || null : null;

  targetState.bagGrid = withoutNew;
  targetState.equipment[targetSlot] = entry.id;
  eqMeta[targetSlot] = { refinePlus: newPlus, gemId: newGem };
  syncLegacyEquippedLevel(targetState, itemKind, entry.id, newPlus, newGem);

  if (itemKind === 'weapon') {
    targetState.equipment.activeHand = 'weapon';
  }

  syncLegacyStateFromGrid(targetState, GameData);
  return { ok: true, slot: targetSlot, itemKind, equippedId: entry.id, swappedId: hasPrev ? prevId : null };
}

/**
 * Intercambia o mueve un arma equipada entre Mano Der. ('weapon') y Mano Izq. ('shield').
 * Bloquea mover un escudo a la mano derecha.
 */
export function swapEquippedHandSlots(targetState, GameData, fromSlot, toSlot) {
  if (fromSlot === toSlot) return { ok: false, reason: 'Misma ranura' };
  const isHandPair =
    (fromSlot === 'weapon' && toSlot === 'shield') ||
    (fromSlot === 'shield' && toSlot === 'weapon');
  if (!isHandPair) return { ok: false, reason: 'Ranura incompatible' };

  const eqMeta = ensureEquippedGearMeta(targetState);
  const fromId = targetState.equipment[fromSlot];
  if (!fromId || fromId === 'none') return { ok: false, reason: 'Ranura vacía' };
  const fromKind = getEquippedItemKind(GameData, fromSlot, fromId);
  if (!canEquipKindInSlot(fromKind, toSlot)) {
    return { ok: false, reason: 'El escudo solo se equipa en la mano izquierda' };
  }

  const toId = targetState.equipment[toSlot];
  const hasTo = Boolean(toId && toId !== 'none');
  const toKind = hasTo ? getEquippedItemKind(GameData, toSlot, toId) : null;
  if (hasTo && !canEquipKindInSlot(toKind, fromSlot)) {
    return { ok: false, reason: 'El escudo solo se equipa en la mano izquierda' };
  }

  const fromMeta = { ...(eqMeta[fromSlot] || { refinePlus: 0, gemId: null }) };
  const toMeta = hasTo
    ? { ...(eqMeta[toSlot] || { refinePlus: 0, gemId: null }) }
    : { refinePlus: 0, gemId: null };

  targetState.equipment[toSlot] = fromId;
  eqMeta[toSlot] = fromMeta;
  targetState.equipment[fromSlot] = hasTo ? toId : 'none';
  eqMeta[fromSlot] = toMeta;

  targetState.equipment.activeHand = 'weapon';
  syncLegacyStateFromGrid(targetState, GameData);
  return { ok: true, fromSlot, toSlot };
}

/**
 * Desequipa una pieza de las 7 ranuras del Paper-Doll preservando su refinePlus, gemId y kind real.
 */
export function unequipToGrid(targetState, GameData, slot, targetX = null, targetY = null) {
  const meta = GEAR_SLOT_META[slot];
  if (!meta) return { ok: false, reason: 'Ranura inválida' };
  const curId = targetState.equipment[slot];
  if (!curId || curId === 'none') return { ok: false, reason: 'Ranura vacía' };

  const actualKind = getEquippedItemKind(GameData, slot, curId);
  const bag = ensureGridArray(targetState, 'bagGrid');
  const eqMeta = ensureEquippedGearMeta(targetState);
  const curMeta = eqMeta[slot] || { refinePlus: 0, gemId: null };
  const unlockedCells = getUnlockedGridCells(targetState);

  const [w, h] = getEntrySize(GameData, actualKind, curId);
  let pos;

  if (targetX !== null && targetY !== null) {
    const chk = canPlaceAt(bag, targetX, targetY, w, h, null, unlockedCells);
    if (chk.locked) {
      return { ok: false, reason: 'Celda bloqueada (subí Recolector)' };
    }
    if (!chk.fits) {
      return { ok: false, reason: 'Espacio ocupado' };
    }
    pos = { x: targetX, y: targetY };
  } else {
    pos = findFreeSlot(bag, w, h, null, unlockedCells);
  }

  if (!pos) return { ok: false, reason: 'Inventario lleno' };

  bag.push({
    uid: nextGridUid(),
    kind: actualKind,
    id: curId,
    x: pos.x,
    y: pos.y,
    w,
    h,
    qty: 1,
    refinePlus: clampRefinePlus(curMeta.refinePlus),
    gemId: actualKind === 'weapon' ? curMeta.gemId || null : null
  });
  targetState.equipment[slot] = meta.fallback;
  eqMeta[slot] = { refinePlus: 0, gemId: null };

  const stillHasMain = Boolean(targetState.equipment.weapon && targetState.equipment.weapon !== 'none');
  const stillHasOffWeapon = Boolean(
    targetState.equipment.shield &&
      targetState.equipment.shield !== 'none' &&
      getEquippedItemKind(GameData, 'shield', targetState.equipment.shield) === 'weapon'
  );
  if (targetState.equipment.activeHand === 'weapon' && !stillHasMain && !stillHasOffWeapon) {
    targetState.equipment.activeHand = 'none';
  }
  syncLegacyStateFromGrid(targetState, GameData);
  return { ok: true, unequippedId: curId, actualKind };
}

/**
 * Auto-ordenar: fusiona pilas, ordena por tamaño/tipo/rareza/+nivel y empaqueta limpio
 * respetando las celdas desbloqueadas por Recolector.
 */
export function autoSortGrid(targetState, GameData, gridKey = 'bagGrid') {
  const grid = ensureGridArray(targetState, gridKey);
  const unlockedCells = getUnlockedGridCells(targetState);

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
    const plusDiff = clampRefinePlus(b.refinePlus) - clampRefinePlus(a.refinePlus);
    if (plusDiff !== 0) return plusDiff;
    return (ma?.name || a.id).localeCompare(mb?.name || b.id);
  });

  const packed = [];
  const leftovers = [];
  for (const item of toPlace) {
    const spot = findFreeSlot(packed, item.w, item.h, null, unlockedCells);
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
