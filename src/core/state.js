// ============================================================================
// Mercadere — Estado Global, Instancias de Equipo (+0..+9) y Baúl Admin (v4.0)
// ============================================================================
import { CONFIG } from '../config/constants.js';
import { ITEMS_DATA, BELT_TOOL_KEYS, isRecipeScroll } from '../data/items.js';
import {
  ARMOR_SETS_CATALOG,
  EXTRA_GEAR_SLOTS,
  isValidGlbGearId,
  evaluateArmorSetBonuses
} from '../data/armorSets.js';
import {
  RECIPES_DATA,
  getRecipeById,
  getRecipeByScrollId,
  isRecipeKnown
} from '../data/recipes.js';
import {
  getToolUpgradePlan,
  evaluateBlacksmithUpgrade,
  UPGRADE_STATUS
} from '../data/upgrades.js';
import { BUILDINGS_DATA } from '../data/buildings.js';
import { ENEMIES_DATA } from '../data/enemies.js';
import { ISLANDS_DATA, getIslandCaveDef } from '../data/islands.js';
import { QUESTS_DATA } from '../data/quests.js';
import { MASTERIES_DATA, getSkillById } from '../data/masteries.js';
import {
  GRID_COLS,
  GRID_ROWS,
  GRID_BASE_CELLS,
  GRID_LOCKED_CELLS,
  GRID_MAX_CELLS,
  getUnlockedGridCells,
  GEAR_SLOT_META,
  clampRefinePlus,
  getEquippedItemKind,
  ensureEquippedGearMeta,
  nextGridUid,
  hydrateGridFromLegacy,
  syncLegacyStateFromGrid,
  addItemToGrid,
  removeItemFromGrid,
  addGearToGrid,
  removeGridEntryByUid,
  moveOrSwapInGrid,
  equipFromGrid,
  swapEquippedHandSlots,
  unequipToGrid,
  autoSortGrid,
  getGridCellsUsed
} from '../systems/inventoryGrid.js';

/**
 * Iluminación diurna fija (sin ciclo día/noche ni cambios automáticos de día).
 */
export const FIXED_DAYLIGHT_TIME = 0.35;

/**
 * Capacidad fija del Baúl Admin (4 filas × 6 columnas = 24 casilleros).
 */
export const ADMIN_CHEST_SLOTS = 24;
export const DEFAULT_ACCOUNT_ID = 'acc_main';

const GEAR_SLOT_KINDS = new Set([
  'weapon',
  'armor',
  'helmet',
  'gauntlets',
  'legs',
  'boots',
  'shield'
]);

const FUTURE_COSMETIC_KINDS = new Set(['wings', 'pet']);

export const GameData = {
  items: ITEMS_DATA.items,
  itemMap: Object.fromEntries(ITEMS_DATA.items.map((i) => [i.id, i])),
  weapons: ITEMS_DATA.weapons,
  armors: ITEMS_DATA.armors,
  helmets: EXTRA_GEAR_SLOTS.helmets,
  gauntlets: EXTRA_GEAR_SLOTS.gauntlets,
  legs: EXTRA_GEAR_SLOTS.legs,
  boots: EXTRA_GEAR_SLOTS.boots,
  shields: EXTRA_GEAR_SLOTS.shields,
  armorSets: ARMOR_SETS_CATALOG,
  amulets: ITEMS_DATA.amulets,
  tools: ITEMS_DATA.tools,
  beltToolKeys: BELT_TOOL_KEYS,
  shipUpgrades: ITEMS_DATA.shipUpgrades,
  recipes: RECIPES_DATA,
  recipeMap: Object.fromEntries(RECIPES_DATA.map((r) => [r.id, r])),
  buildings: BUILDINGS_DATA,
  buildingMap: Object.fromEntries(BUILDINGS_DATA.map((b) => [b.id, b])),
  enemies: ENEMIES_DATA,
  islands: ISLANDS_DATA,
  islandMap: Object.fromEntries(ISLANDS_DATA.map((i) => [i.id, i])),
  quests: QUESTS_DATA,
  masteries: MASTERIES_DATA
};

export const WEAPON_GEMS = {
  resina_ambar: { id: 'resina_ambar', name: 'Ámbar Solar', color: '#f59e0b', hex: 0xf59e0b, atk: 4, crit: 0.04, bonusLabel: '+4 ATK · +4% Crít' },
  plata: { id: 'plata', name: 'Gema de Plata', color: '#e2e8f0', hex: 0xe2e8f0, atk: 6, hp: 18, bonusLabel: '+6 ATK · +18 HP' },
  oro_mineral: { id: 'oro_mineral', name: 'Gema de Oro', color: '#facc15', hex: 0xfacc15, atk: 5, tradePct: 10, bonusLabel: '+5 ATK · +10% Comercio' },
  rubi: { id: 'rubi', name: 'Rubí Carmesí', color: '#f43f5e', hex: 0xf43f5e, atk: 10, crit: 0.08, bonusLabel: '+10 ATK · +8% Crít' },
  mitril: { id: 'mitril', name: 'Cristal de Mitril', color: '#38bdf8', hex: 0x38bdf8, atk: 14, def: 5, crit: 0.1, bonusLabel: '+14 ATK · +5 DEF · +10% Crít' }
};

function safeNonNegInt(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : fallback;
}

function getGearSlotDict(slot) {
  const meta = GEAR_SLOT_META[slot];
  return meta ? GameData[meta.dictKey] || null : null;
}

function createEmptyGearLevels() {
  return {
    weapon: {},
    shield: {},
    helmet: {},
    armor: {},
    gauntlets: {},
    legs: {},
    boots: {}
  };
}

function createEmptyEquippedGearMeta() {
  return {
    weapon: { refinePlus: 0, gemId: null },
    shield: { refinePlus: 0, gemId: null },
    helmet: { refinePlus: 0, gemId: null },
    armor: { refinePlus: 0, gemId: null },
    gauntlets: { refinePlus: 0, gemId: null },
    legs: { refinePlus: 0, gemId: null },
    boots: { refinePlus: 0, gemId: null }
  };
}

function createEmptyAdminSlots() {
  return Array.from({ length: ADMIN_CHEST_SLOTS }, () => null);
}

function sanitizeGearLevels(raw) {
  const clean = createEmptyGearLevels();
  if (!raw || typeof raw !== 'object') return clean;
  for (const slot of GEAR_SLOT_KINDS) {
    const src = raw[slot];
    if (!src || typeof src !== 'object') continue;
    for (const [id, lv] of Object.entries(src)) {
      const n = Math.max(1, Math.min(14, Math.floor(Number(lv) || 1)));
      if (n > 1) clean[slot][id] = n;
    }
  }
  return clean;
}

function sanitizeEquippedGearMeta(rawMeta, equipment, legacyGearLevels, legacyWeaponGems) {
  const clean = createEmptyEquippedGearMeta();
  for (const slot of GEAR_SLOT_KINDS) {
    const eqId = equipment?.[slot];
    if (!eqId || eqId === 'none') continue;
    const actualKind = getEquippedItemKind(GameData, slot, eqId);
    const isWeaponSlot = actualKind === 'weapon';
    const src = rawMeta?.[slot];
    if (src && typeof src === 'object') {
      const gemId = isWeaponSlot && src.gemId && WEAPON_GEMS[src.gemId] ? src.gemId : null;
      clean[slot] = {
        refinePlus: clampRefinePlus(src.refinePlus),
        gemId
      };
    } else {
      const legacyLv = Number(legacyGearLevels?.[actualKind]?.[eqId]) || 1;
      const legacyGem =
        isWeaponSlot && legacyWeaponGems?.[eqId] && WEAPON_GEMS[legacyWeaponGems[eqId]]
          ? legacyWeaponGems[eqId]
          : null;
      clean[slot] = {
        refinePlus: clampRefinePlus(legacyLv - 1),
        gemId: legacyGem
      };
    }
  }
  return clean;
}

function isEntryValidGearOrItem(entry) {
  if (!entry || typeof entry !== 'object') return false;
  if (GEAR_SLOT_KINDS.has(entry.kind)) {
    return isValidGlbGearId(entry.id) && entry.id !== 'none';
  }
  return true;
}

function sanitizeGearList(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((g) => g && GEAR_SLOT_KINDS.has(g.kind) && isValidGlbGearId(g.id) && g.id !== 'none')
    .map((g) => ({
      ...g,
      refinePlus: clampRefinePlus(g.refinePlus),
      gemId: g.kind === 'weapon' && g.gemId && WEAPON_GEMS[g.gemId] ? g.gemId : null
    }));
}

function sanitizeChestSlotArray(slots) {
  if (!Array.isArray(slots)) return null;
  return slots.map((slot) => {
    if (!slot || typeof slot !== 'object') return null;
    if (GEAR_SLOT_KINDS.has(slot.kind)) {
      if (!isValidGlbGearId(slot.id) || slot.id === 'none') return null;
      return {
        ...slot,
        refinePlus: clampRefinePlus(slot.refinePlus),
        gemId: slot.kind === 'weapon' && slot.gemId && WEAPON_GEMS[slot.gemId] ? slot.gemId : null
      };
    }
    return { ...slot };
  });
}

function sanitizeAdminChestEntry(raw) {
  if (!raw || typeof raw !== 'object' || !raw.kind || !raw.id) return null;

  if (GEAR_SLOT_KINDS.has(raw.kind)) {
    const dict = getGearSlotDict(raw.kind);
    if (!dict?.[raw.id] || !isValidGlbGearId(raw.id) || raw.id === 'none') return null;
    return {
      uid: raw.uid || nextGridUid(),
      kind: raw.kind,
      id: raw.id,
      qty: 1,
      refinePlus: clampRefinePlus(raw.refinePlus),
      gemId: raw.kind === 'weapon' && raw.gemId && WEAPON_GEMS[raw.gemId] ? raw.gemId : null,
      sentAt: safeNonNegInt(raw.sentAt, Date.now()),
      note: typeof raw.note === 'string' ? raw.note.slice(0, 80) : ''
    };
  }

  if (raw.kind === 'item') {
    if (!GameData.itemMap?.[raw.id]) return null;
    const qty = Math.max(1, safeNonNegInt(raw.qty, 1));
    return {
      uid: raw.uid || nextGridUid(),
      kind: 'item',
      id: raw.id,
      qty,
      sentAt: safeNonNegInt(raw.sentAt, Date.now()),
      note: typeof raw.note === 'string' ? raw.note.slice(0, 80) : ''
    };
  }

  if (raw.kind === 'tool') {
    if (!GameData.tools?.[raw.id]) return null;
    return {
      uid: raw.uid || nextGridUid(),
      kind: 'tool',
      id: raw.id,
      level: Math.max(1, Math.min(6, safeNonNegInt(raw.level, 1))),
      qty: 1,
      sentAt: safeNonNegInt(raw.sentAt, Date.now()),
      note: typeof raw.note === 'string' ? raw.note.slice(0, 80) : ''
    };
  }

  if (FUTURE_COSMETIC_KINDS.has(raw.kind)) {
    return {
      uid: raw.uid || nextGridUid(),
      kind: raw.kind,
      id: String(raw.id),
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : String(raw.id),
      iconKey: typeof raw.iconKey === 'string' ? raw.iconKey : 'gold_coin',
      rarity: typeof raw.rarity === 'string' ? raw.rarity : 'epic',
      refinePlus: clampRefinePlus(raw.refinePlus),
      qty: 1,
      sentAt: safeNonNegInt(raw.sentAt, Date.now()),
      note: typeof raw.note === 'string' ? raw.note.slice(0, 80) : ''
    };
  }

  return null;
}

function sanitizeAdminMailboxSlots(rawSlots) {
  const clean = createEmptyAdminSlots();
  if (!Array.isArray(rawSlots)) return clean;
  for (let i = 0; i < ADMIN_CHEST_SLOTS; i++) {
    clean[i] = sanitizeAdminChestEntry(rawSlots[i]);
  }
  return clean;
}

function sanitizeKnownAccounts(rawAccounts, activeAccount) {
  const byId = new Map();
  const mainAcc = {
    id: activeAccount?.id || DEFAULT_ACCOUNT_ID,
    name: activeAccount?.name || 'Mi Cuenta (Local)',
    tag: activeAccount?.tag || 'PROPIETARIO'
  };
  byId.set(mainAcc.id, mainAcc);

  if (Array.isArray(rawAccounts)) {
    for (const acc of rawAccounts) {
      if (!acc || typeof acc !== 'object') continue;
      const id = String(acc.id || '').trim();
      const name = String(acc.name || '').trim();
      if (!id || !name) continue;
      byId.set(id, {
        id,
        name: name.slice(0, 36),
        tag: typeof acc.tag === 'string' ? acc.tag.slice(0, 16) : 'JUGADOR'
      });
    }
  }
  return Array.from(byId.values());
}

function ensureBaseContainers(targetState) {
  if (!targetState.constructions || typeof targetState.constructions !== 'object') {
    targetState.constructions = {};
  }
  if (!Array.isArray(targetState.constructions.isla_refugio)) {
    targetState.constructions.isla_refugio = [];
  }
  if (!Array.isArray(targetState.constructions.isla_verde)) {
    targetState.constructions.isla_verde = [];
  }
  if (!targetState.chestGear || typeof targetState.chestGear !== 'object') {
    targetState.chestGear = {};
  }
  if (!targetState.chestSlots || typeof targetState.chestSlots !== 'object') {
    targetState.chestSlots = {};
  }
  if (!targetState.gearLevels || typeof targetState.gearLevels !== 'object') {
    targetState.gearLevels = createEmptyGearLevels();
  }
  if (!targetState.account || typeof targetState.account !== 'object') {
    targetState.account = { id: DEFAULT_ACCOUNT_ID, name: 'Mi Cuenta (Local)', tag: 'PROPIETARIO' };
  }
  if (!Array.isArray(targetState.knownAccounts) || targetState.knownAccounts.length === 0) {
    targetState.knownAccounts = [{ ...targetState.account }];
  }
  if (!targetState.adminMailboxes || typeof targetState.adminMailboxes !== 'object') {
    targetState.adminMailboxes = {};
  }
  if (!Array.isArray(targetState.adminMailboxes[targetState.account.id])) {
    targetState.adminMailboxes[targetState.account.id] = createEmptyAdminSlots();
  }
  if (!targetState.ownedCosmetics || typeof targetState.ownedCosmetics !== 'object') {
    targetState.ownedCosmetics = { wings: [], pet: [] };
  }
  if (!Array.isArray(targetState.ownedCosmetics.wings)) targetState.ownedCosmetics.wings = [];
  if (!Array.isArray(targetState.ownedCosmetics.pet)) targetState.ownedCosmetics.pet = [];
  ensureEquippedGearMeta(targetState);
}

export function createInitialState() {
  const defaultAccount = {
    id: DEFAULT_ACCOUNT_ID,
    name: 'Mi Cuenta (Local)',
    tag: 'PROPIETARIO'
  };

  const initial = {
    account: { ...defaultAccount },
    knownAccounts: [{ ...defaultAccount }],
    adminMailboxes: {
      [DEFAULT_ACCOUNT_ID]: createEmptyAdminSlots()
    },
    ownedCosmetics: {
      wings: [],
      pet: []
    },
    gold: 0,
    day: 1,
    timeOfDay: FIXED_DAYLIGHT_TIME,
    hp: CONFIG.PLAYER.BASE_HP,
    energy: CONFIG.PLAYER.BASE_ENERGY,
    xp: 0,
    level: 1,
    attrPoints: 0,
    chosenMastery: null,
    skillPoints: 1,
    skills: {},
    equippedSkills: [null, null, null, null],
    attributes: {
      str: 1,
      vit: 1,
      trade: 1,
      gather: 1
    },
    equipment: {
      weapon: 'none',
      armor: 'none',
      helmet: 'none',
      gauntlets: 'none',
      legs: 'none',
      boots: 'none',
      shield: 'none',
      amulet: 'none',
      activeHand: 'none'
    },
    equippedGearMeta: createEmptyEquippedGearMeta(),
    weaponGems: {},
    unlockedWeapons: [],
    unlockedArmors: [],
    unlockedHelmets: [],
    unlockedGauntlets: [],
    unlockedLegs: [],
    unlockedBoots: [],
    unlockedShields: [],
    unlockedAmulets: ['none'],
    currentIslandId: 'isla_refugio',
    visitedIslands: ['isla_refugio'],
    inCave: false,
    caveIslandId: null,
    caveReturnPos: null,
    activeSeedId: 'semilla_trigo',
    inventory: {},
    bagGrid: [],
    materialsGrid: [],
    buildingsGrid: [],
    buyback: [],
    tools: {
      axe: 0,
      pickaxe: 0,
      rod: 0,
      hoe: 0,
      hammer: 0
    },
    gearLevels: createEmptyGearLevels(),
    discoveredRecipes: [],
    learnedRecipes: [],
    ship: {
      hull: 1,
      sails: 1
    },
    farms: {},
    constructions: {
      isla_refugio: [],
      isla_verde: []
    },
    chests: {},
    chestGear: {},
    chestSlots: {},
    carriedChest: null,
    starterStationsSeeded: true,
    starterArmorSeeded: true,
    furnaces: {},
    questsClaimed: [],
    stats: {
      earnedGold: 0,
      gatheredByCat: { wood: 0, ore: 0, fish: 0, crop: 0, monster: 0 },
      gatheredByItem: {},
      kills: 0,
      bossKills: 0,
      itemsCrafted: 0,
      buildingsBuilt: 0,
      trips: 0
    },
    economy: null,
    soundEnabled: true
  };
  ensureBaseContainers(initial);
  hydrateGridFromLegacy(initial, GameData);
  return initial;
}

export let state = createInitialState();

function hydrateState(parsed) {
  const base = createInitialState();
  const safeParsed = parsed && typeof parsed === 'object' ? parsed : {};
  const parsedTools = safeParsed.tools || {};

  const parsedChestGear = {};
  if (safeParsed.chestGear && typeof safeParsed.chestGear === 'object') {
    for (const [uid, arr] of Object.entries(safeParsed.chestGear)) {
      if (Array.isArray(arr)) parsedChestGear[uid] = sanitizeGearList(arr);
    }
  }

  const parsedChestSlots = {};
  if (safeParsed.chestSlots && typeof safeParsed.chestSlots === 'object') {
    for (const [uid, arr] of Object.entries(safeParsed.chestSlots)) {
      if (Array.isArray(arr)) {
        parsedChestSlots[uid] = sanitizeChestSlotArray(arr);
      }
    }
  }

  const parsedCarried =
    safeParsed.carriedChest && typeof safeParsed.carriedChest === 'object'
      ? {
          uid: safeParsed.carriedChest.uid || `chest_${Date.now().toString(36)}`,
          level: Math.max(1, Number(safeParsed.carriedChest.level) || 1),
          items: { ...(safeParsed.carriedChest.items || {}) },
          gear: sanitizeGearList(safeParsed.carriedChest.gear),
          slots: sanitizeChestSlotArray(safeParsed.carriedChest.slots)
        }
      : null;

  const parsedSkills = {};
  if (safeParsed.skills && typeof safeParsed.skills === 'object') {
    for (const [skillId, rawRank] of Object.entries(safeParsed.skills)) {
      const skillDef = getSkillById(skillId);
      const rank = Math.floor(Number(rawRank) || 0);
      if (skillDef && rank > 0) {
        parsedSkills[skillId] = Math.min(skillDef.maxRank || 3, rank);
      }
    }
  }

  let parsedChosenMastery = safeParsed.chosenMastery || null;
  if (parsedChosenMastery && !MASTERIES_DATA.some((m) => m.id === parsedChosenMastery)) {
    parsedChosenMastery = null;
  }
  if (!parsedChosenMastery) {
    for (const [skillId, rank] of Object.entries(parsedSkills)) {
      if (rank > 0) {
        const skillDef = getSkillById(skillId);
        if (skillDef?.masteryId) {
          parsedChosenMastery = skillDef.masteryId;
          break;
        }
      }
    }
  }

  const parsedEquippedSkills = [null, null, null, null];
  if (Array.isArray(safeParsed.equippedSkills)) {
    const seenEquipped = new Set();
    for (let i = 0; i < 4; i++) {
      const skillId = safeParsed.equippedSkills[i];
      const skillDef = skillId ? getSkillById(skillId) : null;
      if (
        skillDef &&
        skillDef.type === 'active' &&
        (parsedSkills[skillId] || 0) > 0 &&
        !seenEquipped.has(skillId)
      ) {
        parsedEquippedSkills[i] = skillId;
        seenEquipped.add(skillId);
      }
    }
  }

  const parsedLevel = Math.max(1, safeNonNegInt(safeParsed.level, 1));
  const parsedSkillPoints =
    typeof safeParsed.skillPoints === 'number' && Number.isFinite(safeParsed.skillPoints)
      ? Math.max(0, Math.floor(safeParsed.skillPoints))
      : Math.max(1, parsedLevel);

  const sanitizeUnlocked = (arr) =>
    Array.isArray(arr) ? arr.filter((id) => isValidGlbGearId(id) && id !== 'none') : [];

  const activeAccount = {
    id:
      typeof safeParsed.account?.id === 'string' && safeParsed.account.id.trim()
        ? safeParsed.account.id.trim()
        : DEFAULT_ACCOUNT_ID,
    name:
      typeof safeParsed.account?.name === 'string' && safeParsed.account.name.trim()
        ? safeParsed.account.name.trim().slice(0, 36)
        : 'Mi Cuenta (Local)',
    tag:
      typeof safeParsed.account?.tag === 'string' && safeParsed.account.tag.trim()
        ? safeParsed.account.tag.trim().slice(0, 16)
        : 'PROPIETARIO'
  };
  const knownAccounts = sanitizeKnownAccounts(safeParsed.knownAccounts, activeAccount);

  const parsedMailboxes = {};
  if (safeParsed.adminMailboxes && typeof safeParsed.adminMailboxes === 'object') {
    for (const [accId, rawSlots] of Object.entries(safeParsed.adminMailboxes)) {
      if (!accId) continue;
      parsedMailboxes[accId] = sanitizeAdminMailboxSlots(rawSlots);
    }
  }
  if (!parsedMailboxes[activeAccount.id]) {
    parsedMailboxes[activeAccount.id] = createEmptyAdminSlots();
  }

  const parsedEquipment = { ...base.equipment, ...(safeParsed.equipment || {}) };
  const parsedGearLevels = sanitizeGearLevels(safeParsed.gearLevels);
  const parsedWeaponGems = { ...(safeParsed.weaponGems || {}) };

  const slotDictChecks = [
    ['weapon', GameData.weapons],
    ['armor', GameData.armors],
    ['helmet', GameData.helmets],
    ['gauntlets', GameData.gauntlets],
    ['legs', GameData.legs],
    ['boots', GameData.boots],
    ['shield', GameData.shields]
  ];
  for (const [slotKey, dict] of slotDictChecks) {
    const eqId = parsedEquipment[slotKey];
    const validInPrimary = Boolean(dict?.[eqId]);
    const validOffHandWeapon = slotKey === 'shield' && Boolean(GameData.weapons?.[eqId]);
    if ((!validInPrimary && !validOffHandWeapon) || !isValidGlbGearId(eqId)) {
      parsedEquipment[slotKey] = 'none';
    }
  }
  if (!GameData.amulets[parsedEquipment.amulet]) {
    parsedEquipment.amulet = 'none';
  }

  const parsedEquippedGearMeta = sanitizeEquippedGearMeta(
    safeParsed.equippedGearMeta,
    parsedEquipment,
    parsedGearLevels,
    parsedWeaponGems
  );

  const merged = {
    ...base,
    ...safeParsed,
    account: activeAccount,
    knownAccounts,
    adminMailboxes: parsedMailboxes,
    ownedCosmetics: {
      wings: Array.isArray(safeParsed.ownedCosmetics?.wings) ? [...safeParsed.ownedCosmetics.wings] : [],
      pet: Array.isArray(safeParsed.ownedCosmetics?.pet) ? [...safeParsed.ownedCosmetics.pet] : []
    },
    gold: safeNonNegInt(safeParsed.gold, 0),
    xp: safeNonNegInt(safeParsed.xp, 0),
    level: parsedLevel,
    attrPoints: safeNonNegInt(safeParsed.attrPoints, 0),
    day: 1,
    timeOfDay: FIXED_DAYLIGHT_TIME,
    chosenMastery: parsedChosenMastery,
    skillPoints: parsedSkillPoints,
    skills: parsedSkills,
    equippedSkills: parsedEquippedSkills,
    attributes: {
      str: Math.max(1, safeNonNegInt(safeParsed.attributes?.str, 1)),
      vit: Math.max(1, safeNonNegInt(safeParsed.attributes?.vit, 1)),
      trade: Math.max(1, safeNonNegInt(safeParsed.attributes?.trade, 1)),
      gather: Math.max(1, safeNonNegInt(safeParsed.attributes?.gather, 1))
    },
    equipment: parsedEquipment,
    equippedGearMeta: parsedEquippedGearMeta,
    weaponGems: parsedWeaponGems,
    unlockedWeapons: sanitizeUnlocked(safeParsed.unlockedWeapons),
    unlockedArmors: sanitizeUnlocked(safeParsed.unlockedArmors),
    unlockedHelmets: sanitizeUnlocked(safeParsed.unlockedHelmets),
    unlockedGauntlets: sanitizeUnlocked(safeParsed.unlockedGauntlets),
    unlockedLegs: sanitizeUnlocked(safeParsed.unlockedLegs),
    unlockedBoots: sanitizeUnlocked(safeParsed.unlockedBoots),
    unlockedShields: sanitizeUnlocked(safeParsed.unlockedShields),
    unlockedAmulets:
      Array.isArray(safeParsed.unlockedAmulets) && safeParsed.unlockedAmulets.length > 0
        ? safeParsed.unlockedAmulets.filter((id) => Boolean(GameData.amulets[id]))
        : base.unlockedAmulets,
    tools: {
      axe: Math.max(0, Math.min(6, safeNonNegInt(parsedTools.axe, 0))),
      pickaxe: Math.max(0, Math.min(6, safeNonNegInt(parsedTools.pickaxe, 0))),
      rod: Math.max(0, Math.min(6, safeNonNegInt(parsedTools.rod, 0))),
      hoe: Math.max(0, Math.min(6, safeNonNegInt(parsedTools.hoe, 0))),
      hammer: Math.max(0, Math.min(6, safeNonNegInt(parsedTools.hammer, 0)))
    },
    gearLevels: parsedGearLevels,
    discoveredRecipes: Array.isArray(safeParsed.discoveredRecipes)
      ? [...new Set(safeParsed.discoveredRecipes)]
      : [],
    learnedRecipes: Array.isArray(safeParsed.learnedRecipes)
      ? [...new Set(safeParsed.learnedRecipes.filter((id) => Boolean(GameData.recipeMap[id])))]
      : [],
    ship: {
      hull: Math.max(1, safeNonNegInt(safeParsed.ship?.hull, 1)),
      sails: Math.max(1, safeNonNegInt(safeParsed.ship?.sails, 1))
    },
    inventory: { ...(safeParsed.inventory || base.inventory) },
    bagGrid: Array.isArray(safeParsed.bagGrid)
      ? safeParsed.bagGrid.filter(isEntryValidGearOrItem).map((e) => ({ ...e }))
      : [],
    materialsGrid: Array.isArray(safeParsed.materialsGrid)
      ? safeParsed.materialsGrid.map((e) => ({ ...e }))
      : [],
    buildingsGrid: Array.isArray(safeParsed.buildingsGrid)
      ? safeParsed.buildingsGrid.map((e) => ({ ...e }))
      : [],
    buyback: Array.isArray(safeParsed.buyback)
      ? safeParsed.buyback.filter(isEntryValidGearOrItem).slice(0, 12).map((b) => ({ ...b }))
      : [],
    farms: { ...(safeParsed.farms || {}) },
    constructions: { ...(safeParsed.constructions || {}) },
    chests: { ...(safeParsed.chests || {}) },
    chestGear: parsedChestGear,
    chestSlots: parsedChestSlots,
    carriedChest: parsedCarried,
    starterStationsSeeded: Boolean(safeParsed.starterStationsSeeded),
    starterArmorSeeded: Boolean(safeParsed.starterArmorSeeded),
    furnaces: { ...(safeParsed.furnaces || {}) },
    questsClaimed: Array.isArray(safeParsed.questsClaimed) ? safeParsed.questsClaimed : [],
    visitedIslands: Array.isArray(safeParsed.visitedIslands)
      ? safeParsed.visitedIslands
      : base.visitedIslands,
    inCave: Boolean(safeParsed.inCave),
    caveIslandId: safeParsed.caveIslandId || null,
    caveReturnPos:
      safeParsed.caveReturnPos &&
      typeof safeParsed.caveReturnPos.x === 'number' &&
      typeof safeParsed.caveReturnPos.y === 'number'
        ? { x: safeParsed.caveReturnPos.x, y: safeParsed.caveReturnPos.y }
        : null,
    stats: {
      ...base.stats,
      ...(safeParsed.stats || {}),
      gatheredByCat: { ...base.stats.gatheredByCat, ...(safeParsed.stats?.gatheredByCat || {}) },
      gatheredByItem: { ...(safeParsed.stats?.gatheredByItem || {}) }
    }
  };

  delete merged.armoryVault;
  delete merged.armoryVaultSeededIds;
  ensureBaseContainers(merged);

  for (const list of Object.values(merged.constructions)) {
    if (!Array.isArray(list)) continue;
    for (const c of list) {
      if (!c.upgradeProgress) c.upgradeProgress = { gold: 0, mats: {} };
    }
  }

  const hasOffHandWeapon =
    merged.equipment.shield &&
    merged.equipment.shield !== 'none' &&
    Boolean(GameData.weapons?.[merged.equipment.shield]);
  const hasAnyWeapon = merged.equipment.weapon !== 'none' || hasOffHandWeapon;

  if (!hasAnyWeapon && merged.equipment.activeHand === 'weapon') {
    merged.equipment.activeHand = 'none';
  }
  const activeHand = merged.equipment.activeHand || 'none';
  const hasActiveTool =
    activeHand !== 'none' && activeHand !== 'weapon' && (merged.tools?.[activeHand] || 0) > 0;
  if (hasAnyWeapon && !hasActiveTool) {
    merged.equipment.activeHand = 'weapon';
  }

  if (!GameData.islandMap[merged.currentIslandId]) {
    merged.currentIslandId = 'isla_refugio';
  }
  if (merged.inCave && !getIslandCaveDef(merged.currentIslandId)) {
    merged.inCave = false;
    merged.caveIslandId = null;
    merged.caveReturnPos = null;
  }

  hydrateGridFromLegacy(merged, GameData);
  return merged;
}

// ============================================================================
// REFINADO Y GEMAS POR INSTANCIA ÚNICA (SIN REPLICACIÓN ENTRE COPIAS)
// ============================================================================

export function getEquippedGearPlus(slot) {
  if (!GEAR_SLOT_KINDS.has(slot)) return 0;
  const eqId = state.equipment?.[slot];
  if (!eqId || eqId === 'none') return 0;
  const meta = ensureEquippedGearMeta(state);
  return clampRefinePlus(meta[slot]?.refinePlus);
}

export function setEquippedGearPlus(slot, plus) {
  if (!GEAR_SLOT_KINDS.has(slot)) return false;
  const eqId = state.equipment?.[slot];
  if (!eqId || eqId === 'none') return false;
  const p = clampRefinePlus(plus);
  const meta = ensureEquippedGearMeta(state);
  meta[slot].refinePlus = p;
  const actualKind = getEquippedItemKind(GameData, slot, eqId);
  if (!state.gearLevels) state.gearLevels = createEmptyGearLevels();
  if (!state.gearLevels[actualKind]) state.gearLevels[actualKind] = {};
  state.gearLevels[actualKind][eqId] = p + 1;
  return true;
}

export function getEquippedGearGem(slot = 'weapon') {
  if (slot !== 'weapon' && slot !== 'shield') return null;
  const eqId = state.equipment?.[slot];
  if (!eqId || eqId === 'none') return null;
  if (slot === 'shield' && getEquippedItemKind(GameData, 'shield', eqId) !== 'weapon') {
    return null;
  }
  const meta = ensureEquippedGearMeta(state);
  const gemId = meta[slot]?.gemId || null;
  return gemId && WEAPON_GEMS[gemId] ? gemId : null;
}

export function setEquippedGearGem(slot, gemId) {
  if (slot !== 'weapon' && slot !== 'shield') return false;
  const eqId = state.equipment?.[slot];
  if (!eqId || eqId === 'none') return false;
  if (slot === 'shield' && getEquippedItemKind(GameData, 'shield', eqId) !== 'weapon') {
    return false;
  }
  const validGem = gemId && WEAPON_GEMS[gemId] ? gemId : null;
  const meta = ensureEquippedGearMeta(state);
  meta[slot].gemId = validGem;
  if (!state.weaponGems) state.weaponGems = {};
  if (validGem) state.weaponGems[eqId] = validGem;
  else delete state.weaponGems[eqId];
  return true;
}

export function getBagEntryRefinePlus(uid) {
  const entry = (state.bagGrid || []).find((e) => e.uid === uid);
  return entry && GEAR_SLOT_KINDS.has(entry.kind) ? clampRefinePlus(entry.refinePlus) : 0;
}

export function setBagEntryRefinePlus(uid, plus) {
  const entry = (state.bagGrid || []).find((e) => e.uid === uid);
  if (!entry || !GEAR_SLOT_KINDS.has(entry.kind)) return false;
  entry.refinePlus = clampRefinePlus(plus);
  return true;
}

export function setBagEntryGem(uid, gemId) {
  const entry = (state.bagGrid || []).find((e) => e.uid === uid);
  if (!entry || entry.kind !== 'weapon') return false;
  entry.gemId = gemId && WEAPON_GEMS[gemId] ? gemId : null;
  return true;
}

/**
 * Compatibilidad con sistemas existentes (devuelve nivel interno 1..10):
 * Si la pieza coincide con la equipada en esa ranura, lee su instancia equipada.
 */
export function getGearUpgradeLevel(kind, id) {
  if (!kind || !id || id === 'none' || !GEAR_SLOT_KINDS.has(kind)) return 1;
  if (state.equipment?.[kind] === id) {
    return getEquippedGearPlus(kind) + 1;
  }
  const bagHit = (state.bagGrid || []).find((e) => e.kind === kind && e.id === id);
  if (bagHit) return clampRefinePlus(bagHit.refinePlus) + 1;
  return Math.max(1, Math.min(14, Number(state.gearLevels?.[kind]?.[id]) || 1));
}

// ============================================================================
// SISTEMA DE CUENTAS Y BAÚL ADMIN (ENTREGA DIRECTA A ISLA PRIVADA)
// ============================================================================

export function getCurrentAccount() {
  ensureBaseContainers(state);
  return state.account;
}

export function getKnownAccounts() {
  ensureBaseContainers(state);
  return state.knownAccounts;
}

export function registerAccount(accountId, accountName, tag = 'JUGADOR') {
  ensureBaseContainers(state);
  const cleanId = String(accountId || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');
  const cleanName = String(accountName || '').trim().slice(0, 36);
  if (!cleanId || !cleanName) {
    return { ok: false, reason: 'ID o nombre de cuenta inválido' };
  }
  const existing = state.knownAccounts.find((a) => a.id === cleanId);
  if (existing) {
    existing.name = cleanName;
  } else {
    state.knownAccounts.push({ id: cleanId, name: cleanName, tag });
  }
  if (!Array.isArray(state.adminMailboxes[cleanId])) {
    state.adminMailboxes[cleanId] = createEmptyAdminSlots();
  }
  saveGame();
  return { ok: true, account: state.knownAccounts.find((a) => a.id === cleanId) };
}

export function setCurrentAccount(accountId) {
  ensureBaseContainers(state);
  const found = state.knownAccounts.find((a) => a.id === accountId);
  if (!found) return false;
  state.account = { ...found };
  if (!Array.isArray(state.adminMailboxes[found.id])) {
    state.adminMailboxes[found.id] = createEmptyAdminSlots();
  }
  saveGame();
  return true;
}

export function getAdminChestSlots(accountId = null) {
  ensureBaseContainers(state);
  const accId = accountId || state.account.id || DEFAULT_ACCOUNT_ID;
  if (!Array.isArray(state.adminMailboxes[accId])) {
    state.adminMailboxes[accId] = createEmptyAdminSlots();
  } else if (state.adminMailboxes[accId].length < ADMIN_CHEST_SLOTS) {
    while (state.adminMailboxes[accId].length < ADMIN_CHEST_SLOTS) {
      state.adminMailboxes[accId].push(null);
    }
  }
  return state.adminMailboxes[accId];
}

export function getAdminChestCount(accountId = null) {
  const slots = getAdminChestSlots(accountId);
  let count = 0;
  for (let i = 0; i < slots.length; i++) {
    if (slots[i]) count++;
  }
  return count;
}

/**
 * Envía una pieza de equipo (+0..+9 y gema), ítem, herramienta o futuro cosmético
 * al Baúl Admin de la cuenta destino.
 */
export function sendToAdminChest(accountId, payload, preferredSlotIndex = null) {
  const accId = accountId || state.account?.id || DEFAULT_ACCOUNT_ID;
  const slots = getAdminChestSlots(accId);
  const entry = sanitizeAdminChestEntry({
    ...payload,
    uid: nextGridUid(),
    sentAt: Date.now()
  });
  if (!entry) {
    return { ok: false, reason: 'Objeto inválido para el Baúl Admin' };
  }

  // Si es ítem apilable y no se pidió un casillero exacto, intentar apilar
  if (entry.kind === 'item' && preferredSlotIndex === null) {
    const sameIdx = slots.findIndex((s) => s && s.kind === 'item' && s.id === entry.id);
    if (sameIdx !== -1) {
      slots[sameIdx].qty = (slots[sameIdx].qty || 1) + entry.qty;
      slots[sameIdx].sentAt = entry.sentAt;
      saveGame();
      return { ok: true, slotIndex: sameIdx, entry: slots[sameIdx], stacked: true };
    }
  }

  let targetIdx;
  if (
    typeof preferredSlotIndex === 'number' &&
    preferredSlotIndex >= 0 &&
    preferredSlotIndex < ADMIN_CHEST_SLOTS &&
    !slots[preferredSlotIndex]
  ) {
    targetIdx = preferredSlotIndex;
  } else {
    targetIdx = slots.findIndex((s) => !s);
  }

  if (targetIdx === -1) {
    return { ok: false, reason: `El Baúl Admin está lleno (${ADMIN_CHEST_SLOTS}/${ADMIN_CHEST_SLOTS})` };
  }

  slots[targetIdx] = entry;
  saveGame();
  return { ok: true, slotIndex: targetIdx, entry, stacked: false };
}

/**
 * Permite al Admin mover o intercambiar casilleros dentro del Baúl Admin para acomodarlo.
 */
export function moveAdminChestSlot(accountId, fromIndex, toIndex) {
  const slots = getAdminChestSlots(accountId);
  if (
    fromIndex < 0 ||
    fromIndex >= ADMIN_CHEST_SLOTS ||
    toIndex < 0 ||
    toIndex >= ADMIN_CHEST_SLOTS ||
    fromIndex === toIndex
  ) {
    return { ok: false, reason: 'Posición inválida' };
  }
  const src = slots[fromIndex];
  if (!src) return { ok: false, reason: 'Casillero origen vacío' };

  const dst = slots[toIndex];
  if (dst && src.kind === 'item' && dst.kind === 'item' && src.id === dst.id) {
    dst.qty = (dst.qty || 1) + (src.qty || 1);
    slots[fromIndex] = null;
  } else {
    slots[toIndex] = src;
    slots[fromIndex] = dst || null;
  }
  saveGame();
  return { ok: true };
}

export function removeAdminChestSlot(accountId, slotIndex) {
  const slots = getAdminChestSlots(accountId);
  if (slotIndex < 0 || slotIndex >= ADMIN_CHEST_SLOTS || !slots[slotIndex]) {
    return { ok: false, reason: 'Casillero vacío' };
  }
  const removed = slots[slotIndex];
  slots[slotIndex] = null;
  saveGame();
  return { ok: true, removed };
}

/**
 * El jugador retira un envío del Baúl Admin hacia su inventario conservando +nivel y gema.
 */
export function claimAdminChestSlot(slotIndex, accountId = null) {
  const accId = accountId || state.account?.id || DEFAULT_ACCOUNT_ID;
  const slots = getAdminChestSlots(accId);
  if (slotIndex < 0 || slotIndex >= ADMIN_CHEST_SLOTS) {
    return { ok: false, reason: 'Casillero inválido' };
  }
  const entry = slots[slotIndex];
  if (!entry) return { ok: false, reason: 'Casillero vacío' };

  if (GEAR_SLOT_KINDS.has(entry.kind)) {
    const placed = addGearToGrid(state, GameData, entry.kind, entry.id, null, {
      refinePlus: entry.refinePlus || 0,
      gemId: entry.gemId || null
    });
    if (!placed) {
      return { ok: false, reason: 'Tu Inventario 12×5 está lleno' };
    }
    slots[slotIndex] = null;
    saveGame();
    return { ok: true, claimed: entry, placed };
  }

  if (entry.kind === 'item') {
    const wanted = Math.max(1, entry.qty || 1);
    const added = addItemToGrid(state, GameData, entry.id, wanted);
    if (added <= 0) {
      return { ok: false, reason: 'Sin espacio en tu Inventario/Materiales' };
    }
    if (added >= wanted) {
      slots[slotIndex] = null;
    } else {
      entry.qty = wanted - added;
    }
    saveGame();
    return { ok: true, claimed: { ...entry, qty: added }, partial: added < wanted };
  }

  if (entry.kind === 'tool') {
    const lv = Math.max(1, Math.min(6, entry.level || 1));
    state.tools[entry.id] = Math.max(state.tools?.[entry.id] || 0, lv);
    syncLegacyStateFromGrid(state, GameData);
    slots[slotIndex] = null;
    saveGame();
    return { ok: true, claimed: entry };
  }

  if (FUTURE_COSMETIC_KINDS.has(entry.kind)) {
    ensureBaseContainers(state);
    state.ownedCosmetics[entry.kind].push({ ...entry, claimedAt: Date.now() });
    slots[slotIndex] = null;
    saveGame();
    return { ok: true, claimed: entry };
  }

  return { ok: false, reason: 'Tipo de envío no soportado' };
}

export function claimAllAdminChest(accountId = null) {
  const accId = accountId || state.account?.id || DEFAULT_ACCOUNT_ID;
  const slots = getAdminChestSlots(accId);
  let claimedCount = 0;
  let remainingCount = 0;

  for (let i = 0; i < slots.length; i++) {
    if (!slots[i]) continue;
    const res = claimAdminChestSlot(i, accId);
    if (res.ok && !res.partial) claimedCount++;
    else {
      if (res.ok && res.partial) claimedCount++;
      remainingCount++;
    }
  }
  return { ok: claimedCount > 0, claimedCount, remainingCount };
}

// ============================================================================
// CONSTRUCCIONES Y BONIFICACIONES DE ISLA PRIVADA
// ============================================================================

export function getAllConstructions() {
  return Object.values(state.constructions).flat();
}

export function getIslandConstructions(islandId = state.currentIslandId) {
  if (!state.constructions[islandId]) state.constructions[islandId] = [];
  return state.constructions[islandId];
}

export function getRefugeBonuses() {
  const all = getAllConstructions();
  let workbenchLevel = 0;
  let houseLevel = 0;
  let asclepiusLevel = 0;
  let alchemyTowerLevel = 0;
  let shipyardLevel = 0;
  let treasureVaultLevel = 0;
  let hephaestusLevel = 0;

  for (const c of all) {
    const lv = c.level || 1;
    if (c.type === 'workbench') workbenchLevel = Math.max(workbenchLevel, lv);
    else if (c.type === 'refuge_house' || c.type === 'stone_cottage') houseLevel = Math.max(houseLevel, lv);
    else if (c.type === 'healing_shrine') asclepiusLevel = Math.max(asclepiusLevel, lv);
    else if (c.type === 'alchemy_tower') alchemyTowerLevel = Math.max(alchemyTowerLevel, lv);
    else if (c.type === 'private_shipyard') shipyardLevel = Math.max(shipyardLevel, lv);
    else if (c.type === 'treasure_vault') treasureVaultLevel = Math.max(treasureVaultLevel, lv);
    else if (c.type === 'hephaestus_anvil') hephaestusLevel = Math.max(hephaestusLevel, lv);
  }

  return {
    workbenchLevel,
    houseLevel,
    asclepiusLevel,
    alchemyTowerLevel,
    shipyardLevel,
    treasureVaultLevel,
    hephaestusLevel,
    bonusHp: asclepiusLevel * 25,
    bonusEnergy: houseLevel * 20,
    alchemyExtraChance: alchemyTowerLevel * 0.15,
    sailDiscountPct: shipyardLevel * 15,
    sellBonusPct: treasureVaultLevel * 5,
    chestSlotBonus: treasureVaultLevel * 6,
    craftBonusPct: hephaestusLevel * 12,
    craftGoldDiscountPct: hephaestusLevel * 10
  };
}

// ============================================================================
// ESTADÍSTICAS DEL HÉROE (POR INSTANCIA EQUIPADA, SIN REPLICACIÓN)
// ============================================================================

export function getPlayerStats() {
  const eqMeta = ensureEquippedGearMeta(state);

  const weapon = GameData.weapons[state.equipment.weapon] || GameData.weapons.none;
  const armor = GameData.armors[state.equipment.armor] || GameData.armors.none;
  const helmet = GameData.helmets[state.equipment.helmet] || GameData.helmets.none;
  const gauntlets = GameData.gauntlets[state.equipment.gauntlets] || GameData.gauntlets.none;
  const legs = GameData.legs[state.equipment.legs] || GameData.legs.none;
  const boots = GameData.boots[state.equipment.boots] || GameData.boots.none;

  const rawOffId = state.equipment.shield;
  const isOffHandWeapon = Boolean(rawOffId && rawOffId !== 'none' && GameData.weapons[rawOffId]);
  const offHandWeapon = isOffHandWeapon ? GameData.weapons[rawOffId] : null;
  const shield = !isOffHandWeapon
    ? GameData.shields[rawOffId] || GameData.shields.none
    : GameData.shields.none;
  const amulet = GameData.amulets[state.equipment.amulet] || GameData.amulets.none;

  const hasMainWeapon = Boolean(weapon && weapon.id !== 'none');
  const hasOffWeapon = Boolean(offHandWeapon && offHandWeapon.id !== 'none');
  const hasWeaponInSlot = hasMainWeapon || hasOffWeapon;
  const isDualWielding = hasMainWeapon && hasOffWeapon;

  const activeHand = state.equipment.activeHand || 'none';
  const isHoldingTool =
    activeHand !== 'none' && activeHand !== 'weapon' && (state.tools?.[activeHand] || 0) > 0;

  if (hasWeaponInSlot && !isHoldingTool && state.equipment.activeHand !== 'weapon') {
    state.equipment.activeHand = 'weapon';
  }
  const hasWeaponEquipped = hasWeaponInSlot && state.equipment.activeHand === 'weapon';

  // Niveles reales de la instancia equipada (1 = +0 .. 14 = +13)
  const plusOf = (slotKey, pieceObj) =>
    pieceObj && pieceObj.id !== 'none' ? clampRefinePlus(eqMeta[slotKey]?.refinePlus) : 0;

  const weaponRefinePlus = plusOf('weapon', weapon);
  const offHandRefinePlus = isOffHandWeapon ? plusOf('shield', offHandWeapon) : 0;
  const shieldRefinePlus = !isOffHandWeapon ? plusOf('shield', shield) : 0;
  const helmetRefinePlus = plusOf('helmet', helmet);
  const armorRefinePlus = plusOf('armor', armor);
  const gauntletsRefinePlus = plusOf('gauntlets', gauntlets);
  const legsRefinePlus = plusOf('legs', legs);
  const bootsRefinePlus = plusOf('boots', boots);

  const gearRefineLevels = {
    weapon: weaponRefinePlus + 1,
    shield: (isOffHandWeapon ? offHandRefinePlus : shieldRefinePlus) + 1,
    helmet: helmetRefinePlus + 1,
    armor: armorRefinePlus + 1,
    gauntlets: gauntletsRefinePlus + 1,
    legs: legsRefinePlus + 1,
    boots: bootsRefinePlus + 1
  };

  const weaponUpgradeLv = gearRefineLevels.weapon;
  const armorUpgradeLv = gearRefineLevels.armor;

  const setRefineBonusAtk = gauntletsRefinePlus * 2;
  const setRefineBonusDef =
    armorRefinePlus * 3 +
    shieldRefinePlus * 3 +
    helmetRefinePlus * 2 +
    gauntletsRefinePlus * 2 +
    legsRefinePlus * 2 +
    bootsRefinePlus * 2;
  const setRefineBonusHp =
    armorRefinePlus * 18 +
    legsRefinePlus * 12 +
    helmetRefinePlus * 10 +
    bootsRefinePlus * 8;
  const setRefineBonusBlockPct = shieldRefinePlus * 2;

  const equippedPluses = [
    weaponRefinePlus,
    isOffHandWeapon ? offHandRefinePlus : shieldRefinePlus,
    helmetRefinePlus,
    armorRefinePlus,
    gauntletsRefinePlus,
    legsRefinePlus,
    bootsRefinePlus
  ];
  const maxGearRefinePlus = Math.max(...equippedPluses);
  const highRefineCount = equippedPluses.filter((p) => p >= 10).length;

  // Aura de cuerpo completo estilo MU: solo al vestir el set completo de 5 piezas de armadura
  // (casco, pechera, guantes, piernas y botas del mismo set) en +7, +9 o +13 (compatible con dual-wield).
  const coreArmorPieces = [helmet, armor, gauntlets, legs, boots];
  const coreArmorPluses = [
    helmetRefinePlus,
    armorRefinePlus,
    gauntletsRefinePlus,
    legsRefinePlus,
    bootsRefinePlus
  ];
  const coreSetId = coreArmorPieces[0]?.id !== 'none' ? coreArmorPieces[0]?.setId || null : null;
  const hasFullArmorSet = Boolean(
    coreSetId &&
      coreArmorPieces.every((piece) => piece && piece.id !== 'none' && piece.setId === coreSetId)
  );
  const fullSetMinPlus = hasFullArmorSet ? Math.min(...coreArmorPluses) : 0;
  const fullSetAuraTier =
    fullSetMinPlus >= 13 ? 13 : fullSetMinPlus >= 9 ? 9 : fullSetMinPlus >= 7 ? 7 : 0;

  const weaponGemId = hasMainWeapon ? eqMeta.weapon?.gemId || null : null;
  const weaponGem = weaponGemId ? WEAPON_GEMS[weaponGemId] || null : null;
  const offHandGemId = hasOffWeapon ? eqMeta.shield?.gemId || null : null;
  const offHandGem = offHandGemId ? WEAPON_GEMS[offHandGemId] || null : null;

  const { str, vit, trade } = state.attributes;
  const gather = Math.max(1, Number(state.attributes.gather) || 1);
  const extraBagCells = Math.min(GRID_LOCKED_CELLS, Math.max(0, gather - 1));
  const unlockedBagCells = GRID_BASE_CELLS + extraBagCells;
  const gatherAttrSpeedPct = Math.min(48, (gather - 1) * 2);
  const refugeBonuses = getRefugeBonuses();
  const masteryBonuses = getMasteryPassiveBonuses();

  const setEval = evaluateArmorSetBonuses(state.equipment);
  const activeSets = setEval.activeSets;
  const setBonusDef = setEval.totalBonusDef;
  const wearResistPct = setEval.totalWearResistPct;

  const headArmor = (helmet.def || 0) + helmetRefinePlus * 2;
  const torsoArmor = (armor.def || 0) + armorRefinePlus * 3;
  const armsArmor =
    (gauntlets.def || 0) +
    gauntletsRefinePlus * 2 +
    Math.floor(((shield.def || 0) + shieldRefinePlus * 3) * 0.5);
  const legsArmor =
    (legs.def || 0) + legsRefinePlus * 2 + (boots.def || 0) + bootsRefinePlus * 2;
  const armorZones = {
    head: headArmor,
    torso: torsoArmor,
    arms: armsArmor,
    legs: legsArmor
  };

  const armorPieces = [helmet, armor, gauntlets, legs, boots, shield];
  const resistances = {
    fire: 0,
    cold: 0,
    poison: 0,
    pierce: 0,
    wear: wearResistPct
  };
  for (const pc of [...armorPieces, amulet]) {
    if (!pc?.resist) continue;
    resistances.fire += pc.resist.fire || 0;
    resistances.cold += pc.resist.cold || 0;
    resistances.poison += pc.resist.poison || 0;
    resistances.pierce += pc.resist.pierce || 0;
  }
  resistances.fire = Math.min(80, resistances.fire);
  resistances.cold = Math.min(80, resistances.cold);
  resistances.poison = Math.min(80, resistances.poison);
  resistances.pierce = Math.min(80, resistances.pierce);
  resistances.wear = Math.min(80, resistances.wear);

  const extraArmorHp =
    (helmet.bonusHp || 0) +
    (gauntlets.bonusHp || 0) +
    (legs.bonusHp || 0) +
    (boots.bonusHp || 0) +
    (shield.bonusHp || 0);
  const extraArmorDef =
    (helmet.def || 0) +
    (gauntlets.def || 0) +
    (legs.def || 0) +
    (boots.def || 0) +
    (shield.def || 0);

  const maxHp =
    CONFIG.PLAYER.BASE_HP +
    (state.level - 1) * 14 +
    (vit - 1) * 18 +
    (armor.bonusHp || 0) +
    extraArmorHp +
    setRefineBonusHp +
    (amulet.bonusHp || 0) +
    (weaponGem?.hp || 0) +
    (offHandGem?.hp || 0) +
    refugeBonuses.bonusHp +
    (masteryBonuses.maxHpBonus || 0);

  const maxEnergy =
    CONFIG.PLAYER.BASE_ENERGY +
    (state.level - 1) * 8 +
    (trade - 1) * 12 +
    refugeBonuses.bonusEnergy +
    (masteryBonuses.maxEnergyBonus || 0);

  const mainWeaponAtk = hasMainWeapon
    ? (weapon.atk || 0) + weaponRefinePlus * 5 + (weaponGem?.atk || 0)
    : 0;
  const offWeaponRawAtk = hasOffWeapon
    ? (offHandWeapon.atk || 0) + offHandRefinePlus * 5 + (offHandGem?.atk || 0)
    : 0;
  const offWeaponContribAtk = isDualWielding ? Math.round(offWeaponRawAtk * 0.85) : offWeaponRawAtk;

  const atk = hasWeaponInSlot
    ? CONFIG.PLAYER.BASE_ATK +
      (state.level - 1) * 2 +
      (str - 1) * 4 +
      mainWeaponAtk +
      offWeaponContribAtk +
      setRefineBonusAtk +
      (amulet.atk || 0) +
      (masteryBonuses.atkBonus || 0)
    : Math.max(
        2,
        CONFIG.PLAYER.BASE_ATK +
          (str - 1) * 2 +
          setRefineBonusAtk +
          (amulet.atk || 0) +
          (masteryBonuses.atkBonus || 0)
      );

  const baseDef =
    CONFIG.PLAYER.BASE_DEF +
    Math.floor((state.level - 1) * 0.8) +
    (vit - 1) * 2 +
    setBonusDef +
    (weaponGem?.def || 0) +
    (offHandGem?.def || 0) +
    (amulet.def || 0) +
    (masteryBonuses.defBonus || 0);

  const def = baseDef + (armor.def || 0) + extraArmorDef + setRefineBonusDef;

  const mainCrit = hasMainWeapon
    ? (weapon.crit || 0.08) + weaponRefinePlus * 0.02 + (weaponGem?.crit || 0)
    : 0;
  const offCritRaw = hasOffWeapon
    ? (offHandWeapon.crit || 0.08) + offHandRefinePlus * 0.02 + (offHandGem?.crit || 0)
    : 0;
  const weaponCritTotal = isDualWielding ? mainCrit + offCritRaw * 0.55 : mainCrit + offCritRaw;

  const critChance = hasWeaponInSlot
    ? Math.min(
        0.8,
        weaponCritTotal + (str - 1) * 0.015 + (masteryBonuses.critPct || 0) / 100
      )
    : Math.min(0.35, 0.03 + (str - 1) * 0.01 + (masteryBonuses.critPct || 0) / 100);

  const baseWeaponSpeed = hasMainWeapon
    ? weapon.attackSpeed || 1.2
    : hasOffWeapon
      ? offHandWeapon.attackSpeed || 1.2
      : 1.2;
  const dualWieldSpeedMult = isDualWielding ? 1.1 : 1.0;

  const attackSpeed = Number(
    (
      baseWeaponSpeed *
      dualWieldSpeedMult *
      (1 + Math.min(0.35, (trade - 1) * 0.015) + (masteryBonuses.atkSpeedPct || 0) / 100)
    ).toFixed(2)
  );
  const dps = Math.round(atk * attackSpeed * (1 + critChance * 0.65));

  const tradeBonus =
    1 +
    (trade - 1) * 0.04 +
    (amulet.tradePct || 0) / 100 +
    (weaponGem?.tradePct || 0) / 100 +
    (offHandGem?.tradePct || 0) / 100 +
    refugeBonuses.sellBonusPct / 100 +
    (masteryBonuses.sellPricePct || 0) / 100;

  const moveSpeedMult = 1 + (masteryBonuses.moveSpeedPct || 0) / 100;
  const speed = (CONFIG.PLAYER.BASE_SPEED + Math.min(12, (state.level - 1) * 1.2)) * moveSpeedMult;
  const walkSpeed = (CONFIG.PLAYER.WALK_SPEED + Math.min(6, (state.level - 1) * 0.6)) * moveSpeedMult;

  const blockPct = Math.min(
    75,
    (shield.blockPct || 0) + setRefineBonusBlockPct + (masteryBonuses.blockPct || 0)
  );

  let craftBonusPct = 0;
  for (const c of getAllConstructions()) {
    const defB = GameData.buildingMap[c.type];
    if (defB?.craftBonusPct) craftBonusPct += defB.craftBonusPct * (c.level || 1);
  }

  return {
    maxHp,
    maxEnergy,
    atk,
    dps,
    attackSpeed,
    def,
    baseDef,
    armorZones,
    resistances,
    blockPct,
    wearResistPct,
    activeSets,
    critChance,
    tradeBonus,
    speed,
    walkSpeed,
    weapon,
    offHandWeapon,
    offHandGem,
    isDualWielding,
    hasWeaponEquipped,
    hasWeaponInSlot,
    isHoldingTool,
    armor,
    helmet,
    gauntlets,
    legs,
    boots,
    shield,
    amulet,
    equippedGearMeta: eqMeta,
    gearRefineLevels,
    maxGearRefinePlus,
    highRefineCount,
    hasFullArmorSet,
    fullSetId: hasFullArmorSet ? coreSetId : null,
    fullSetMinPlus,
    fullSetAuraTier,
    weaponUpgradeLv,
    weaponRefinePlus,
    offHandRefinePlus,
    weaponGem,
    armorUpgradeLv,
    craftBonusPct,
    gather,
    extraBagCells,
    unlockedBagCells,
    maxBagCells: GRID_MAX_CELLS,
    gatherAttrSpeedPct,
    refugeBonuses,
    masteryBonuses
  };
}

// ============================================================================
// CINTURÓN DE HERRAMIENTAS Y MEJORA EN EL HERRERO
// ============================================================================

export function getToolBeltState() {
  const activeHand = state.equipment.activeHand || 'none';
  return BELT_TOOL_KEYS.map((key) => {
    const def = GameData.tools[key];
    const level = Math.max(0, Number(state.tools?.[key]) || 0);
    const tierInfo = level > 0 ? def?.tiers?.[level - 1] || null : null;
    return {
      key,
      name: def?.name || key,
      fullName: def?.fullName || def?.name || key,
      roleLabel: def?.roleLabel || '',
      iconKey: def?.iconKey || `tool_${key}`,
      owned: level > 0,
      level,
      title: tierInfo?.title || `${def?.name || key} (Sin fabricar)`,
      power: tierInfo?.power || 0,
      isActive: level > 0 && activeHand === key
    };
  });
}

export function useBeltTool(toolKey) {
  if (!BELT_TOOL_KEYS.includes(toolKey)) return { ok: false, reason: 'invalid_tool' };
  const level = Number(state.tools?.[toolKey]) || 0;
  if (level <= 0) return { ok: false, reason: 'not_owned' };

  const wasActive = state.equipment.activeHand === toolKey;
  if (wasActive) {
    const hasWeapon = Boolean(
      (state.equipment.weapon && state.equipment.weapon !== 'none') ||
        (state.equipment.shield &&
          state.equipment.shield !== 'none' &&
          getEquippedItemKind(GameData, 'shield', state.equipment.shield) === 'weapon')
    );
    state.equipment.activeHand = hasWeapon ? 'weapon' : 'none';
  } else {
    state.equipment.activeHand = toolKey;
  }

  saveGame();
  return {
    ok: true,
    active: !wasActive,
    toolKey,
    level,
    activeHand: state.equipment.activeHand
  };
}

export function upgradeToolWithBlacksmith(toolKey, forcedMaterialId = null) {
  const currentLevel = Number(state.tools?.[toolKey]) || 0;
  const { craftGoldDiscountPct } = getRefugeBonuses();

  const plan = getToolUpgradePlan(toolKey, currentLevel, state.inventory, state.gold, {
    goldDiscountPct: craftGoldDiscountPct
  });

  const materialId = forcedMaterialId || plan.selectedMaterialId;
  const ownedQty = materialId ? Math.max(0, Number(state.inventory?.[materialId]) || 0) : 0;

  const evaluation = evaluateBlacksmithUpgrade(
    'tool',
    toolKey,
    currentLevel,
    materialId,
    ownedQty,
    state.gold,
    { goldDiscountPct: craftGoldDiscountPct, inventory: state.inventory }
  );

  if (!evaluation.canUpgrade || evaluation.status !== UPGRADE_STATUS.READY || !evaluation.step) {
    return { ok: false, status: evaluation.status, hint: evaluation.hint, evaluation };
  }

  const step = evaluation.step;
  const goldCost = evaluation.goldCost;

  if (!removeItem(materialId, step.qty)) {
    return {
      ok: false,
      status: UPGRADE_STATUS.NOT_ENOUGH_MATERIAL,
      hint: 'No se pudieron consumir los materiales requeridos.'
    };
  }
  if (step.extraMaterials?.length) {
    consumeMaterials(step.extraMaterials);
  }

  state.gold = Math.max(0, state.gold - goldCost);
  state.tools[toolKey] = step.toLevel;
  state.stats.itemsCrafted = (state.stats.itemsCrafted || 0) + 1;
  syncLegacyStateFromGrid(state, GameData);
  saveGame();

  return {
    ok: true,
    status: UPGRADE_STATUS.READY,
    toolKey,
    previousLevel: currentLevel,
    newLevel: step.toLevel,
    tierName: step.tierName,
    materialId,
    materialQty: step.qty,
    goldSpent: goldCost
  };
}

// ============================================================================
// PERGAMINOS DE RECETAS
// ============================================================================

export function hasKnownRecipe(recipeId) {
  return isRecipeKnown(recipeId, state.discoveredRecipes, state.learnedRecipes);
}

export function hasLearnedRecipe(recipeId) {
  return hasKnownRecipe(recipeId);
}

export function learnRecipeScroll(itemId) {
  const scrollItem = GameData.itemMap[itemId];
  if (!isRecipeScroll(scrollItem)) return { ok: false, reason: 'not_a_scroll' };

  const recipe = getRecipeById(scrollItem.teachesRecipeId) || getRecipeByScrollId(scrollItem.id);
  if (!recipe) return { ok: false, reason: 'recipe_not_found' };
  if (hasKnownRecipe(recipe.id)) return { ok: false, reason: 'already_learned', recipe, scrollItem };
  if (!removeItem(itemId, 1)) return { ok: false, reason: 'not_in_inventory', recipe, scrollItem };

  if (!Array.isArray(state.learnedRecipes)) state.learnedRecipes = [];
  if (!state.learnedRecipes.includes(recipe.id)) state.learnedRecipes.push(recipe.id);
  if (!Array.isArray(state.discoveredRecipes)) state.discoveredRecipes = [];
  if (!state.discoveredRecipes.includes(recipe.id)) state.discoveredRecipes.push(recipe.id);

  saveGame();
  return { ok: true, recipe, scrollItem };
}

// ============================================================================
// NAVEGACIÓN DE CUEVAS DE MINERÍA
// ============================================================================

export function isInCave() {
  return Boolean(state.inCave && getIslandCaveDef(state.currentIslandId));
}

export function enterIslandCave(returnPos = null, islandId = state.currentIslandId) {
  const cave = getIslandCaveDef(islandId);
  if (!cave) return null;

  state.inCave = true;
  state.caveIslandId = islandId;
  state.caveReturnPos = returnPos
    ? { x: returnPos.x, y: returnPos.y }
    : { x: cave.entrance.x, y: cave.entrance.y + 92 };
  saveGame();
  return cave;
}

export function exitIslandCave() {
  const fallbackCave = getIslandCaveDef(state.currentIslandId);
  const returnPos = state.caveReturnPos
    ? { ...state.caveReturnPos }
    : fallbackCave
      ? { x: fallbackCave.entrance.x, y: fallbackCave.entrance.y + 96 }
      : null;

  state.inCave = false;
  state.caveIslandId = null;
  state.caveReturnPos = null;
  saveGame();
  return returnPos;
}

// ============================================================================
// INVENTARIO EN CUADRÍCULA, MATERIALES Y COMERCIO
// ============================================================================

export function getGridUsedCells(gridKey = 'bagGrid') {
  return getGridCellsUsed(state[gridKey] || []);
}

export function getGridTotalCells() {
  return getUnlockedGridCells(state);
}

export function getGridMaxCells() {
  return GRID_COLS * GRID_ROWS;
}

export function getCargoUsed() {
  return getGridUsedCells('bagGrid');
}

export function getMaxCargo() {
  return getGridTotalCells();
}

export function hasMaterials(reqs = []) {
  for (const r of reqs) {
    if ((state.inventory[r.id] || 0) < r.qty) return false;
  }
  return true;
}

export function consumeMaterials(reqs = []) {
  if (!hasMaterials(reqs)) return false;
  for (const r of reqs) removeItem(r.id, r.qty);
  return true;
}

export function addItem(itemId, qty = 1) {
  return addItemToGrid(state, GameData, itemId, qty);
}

export function removeItem(itemId, qty = 1) {
  return removeItemFromGrid(state, GameData, itemId, qty);
}

export function addGearToBag(slot, gearId, preferredPos = null, opts = {}) {
  if (!isValidGlbGearId(gearId) || gearId === 'none') {
    return null;
  }
  return addGearToGrid(state, GameData, slot, gearId, preferredPos, opts);
}

export function removeGridEntry(uid) {
  return removeGridEntryByUid(state, GameData, uid);
}

export function moveGridEntry(uid, x, y, gridKey = 'bagGrid') {
  return moveOrSwapInGrid(state, GameData, uid, x, y, gridKey);
}

export function equipGridEntry(uid, forcedSlot = null) {
  const res = equipFromGrid(state, GameData, uid, forcedSlot);
  if (res.ok) {
    if (res.itemKind === 'weapon' || res.slot === 'weapon') {
      state.equipment.activeHand = 'weapon';
    }
    const stats = getPlayerStats();
    state.hp = Math.min(stats.maxHp, state.hp);
  }
  return res;
}

export function swapHandSlots(fromSlot, toSlot) {
  const res = swapEquippedHandSlots(state, GameData, fromSlot, toSlot);
  if (res.ok) {
    const stats = getPlayerStats();
    state.hp = Math.min(stats.maxHp, state.hp);
  }
  return res;
}

export function unequipSlotToGrid(slot, targetX = null, targetY = null) {
  const res = unequipToGrid(state, GameData, slot, targetX, targetY);
  if (res.ok) {
    const hasAnyW =
      (state.equipment.weapon && state.equipment.weapon !== 'none') ||
      (state.equipment.shield &&
        state.equipment.shield !== 'none' &&
        getEquippedItemKind(GameData, 'shield', state.equipment.shield) === 'weapon');
    if (state.equipment.activeHand === 'weapon' && !hasAnyW) {
      state.equipment.activeHand = 'none';
    }
    const stats = getPlayerStats();
    state.hp = Math.min(stats.maxHp, state.hp);
  }
  return res;
}

export function sortBagGrid(gridKey = 'bagGrid') {
  return autoSortGrid(state, GameData, gridKey);
}

export function syncGridState() {
  syncLegacyStateFromGrid(state, GameData);
}

export function pushBuyback(entry) {
  if (!Array.isArray(state.buyback)) state.buyback = [];
  state.buyback.unshift({ ...entry, soldAt: Date.now() });
  if (state.buyback.length > 12) state.buyback.length = 12;
}

export function popBuyback(index) {
  if (!Array.isArray(state.buyback)) return null;
  if (index < 0 || index >= state.buyback.length) return null;
  return state.buyback.splice(index, 1)[0];
}

export function recordGathered(itemId, qty) {
  const item = GameData.itemMap[itemId];
  if (!item || qty <= 0) return;
  state.stats.gatheredByCat[item.category] = (state.stats.gatheredByCat[item.category] || 0) + qty;
  state.stats.gatheredByItem[itemId] = (state.stats.gatheredByItem[itemId] || 0) + qty;
}

// ============================================================================
// PROGRESIÓN, ATRIBUTOS, MAESTRÍAS, CONSUMIBLES Y PERSISTENCIA
// ============================================================================

export function addXP(amount) {
  const gain = safeNonNegInt(amount, 0);
  if (gain <= 0) return false;
  state.xp += gain;
  let needed = state.level * 120;
  let leveledUp = false;
  while (state.xp >= needed) {
    state.xp -= needed;
    state.level++;
    state.attrPoints += 2;
    state.skillPoints = (state.skillPoints || 0) + 1;
    const stats = getPlayerStats();
    state.hp = stats.maxHp;
    state.energy = stats.maxEnergy;
    needed = state.level * 120;
    leveledUp = true;
  }
  return leveledUp;
}

export function allocateAttribute(attrKey) {
  if (state.attrPoints <= 0) return false;
  if (!Object.prototype.hasOwnProperty.call(state.attributes, attrKey)) return false;
  state.attributes[attrKey]++;
  state.attrPoints--;
  const stats = getPlayerStats();
  if (attrKey === 'vit') state.hp = Math.min(stats.maxHp, state.hp + 18);
  if (attrKey === 'trade') state.energy = Math.min(stats.maxEnergy, state.energy + 12);
  saveGame();
  return true;
}

export function useConsumable(itemId) {
  const item = GameData.itemMap[itemId];
  if (!item) return null;

  if (isRecipeScroll(item)) {
    const learned = learnRecipeScroll(itemId);
    return learned.ok ? { item, learnedRecipe: learned.recipe, hpGained: 0, enGained: 0 } : null;
  }

  if (item.category !== 'consumable') return null;
  if (!removeItem(itemId, 1)) return null;
  const stats = getPlayerStats();
  const hpBefore = state.hp;
  const enBefore = state.energy;
  if (item.healHp) state.hp = Math.min(stats.maxHp, state.hp + item.healHp);
  if (item.healEnergy) state.energy = Math.min(stats.maxEnergy, state.energy + item.healEnergy);
  saveGame();
  return {
    item,
    hpGained: Math.round(state.hp - hpBefore),
    enGained: Math.round(state.energy - enBefore)
  };
}

export function getRankTitle() {
  const ranks = [
    'Viajero del Ágora',
    'Mercader del Egeo',
    'Hoplita Comerciante',
    'Arconte Constructor',
    'Estratego de los Mares',
    'Campeón del Olimpo'
  ];
  return ranks[Math.min(ranks.length - 1, Math.floor((state.level - 1) / 2))];
}

export function getSkillRank(skillId) {
  return state.skills?.[skillId] || 0;
}

export function canLearnSkill(skillId) {
  const skill = getSkillById(skillId);
  if (!skill) return { ok: false, reason: 'Habilidad inexistente.' };
  if (state.chosenMastery && skill.masteryId !== state.chosenMastery) {
    return { ok: false, reason: 'Bloqueada: ya elegiste otra Maestría.' };
  }
  const rank = getSkillRank(skillId);
  if (rank >= skill.maxRank) return { ok: false, reason: 'Rango máximo alcanzado.' };
  if (state.level < skill.reqLevel) return { ok: false, reason: `Requiere nivel ${skill.reqLevel}.` };
  if (skill.reqSkillId && getSkillRank(skill.reqSkillId) < 1) {
    const reqSkill = getSkillById(skill.reqSkillId);
    return { ok: false, reason: `Requiere aprender ${reqSkill ? reqSkill.name : skill.reqSkillId}.` };
  }
  if ((state.skillPoints || 0) < 1) {
    return { ok: false, reason: 'No tenés puntos de habilidad disponibles.' };
  }
  return { ok: true, reason: '' };
}

export function learnSkill(skillId) {
  const check = canLearnSkill(skillId);
  const skill = getSkillById(skillId);
  if (!check.ok || !skill) {
    return { ok: false, reason: check.reason, rank: getSkillRank(skillId), skill };
  }

  if (!state.skills || typeof state.skills !== 'object') state.skills = {};
  if (!state.chosenMastery) state.chosenMastery = skill.masteryId;

  state.skillPoints = Math.max(0, (state.skillPoints || 0) - 1);
  const newRank = getSkillRank(skillId) + 1;
  state.skills[skillId] = newRank;

  if (!Array.isArray(state.equippedSkills) || state.equippedSkills.length !== 4) {
    const prev = Array.isArray(state.equippedSkills) ? state.equippedSkills : [];
    state.equippedSkills = [prev[0] || null, prev[1] || null, prev[2] || null, prev[3] || null];
  }
  if (skill.type === 'active' && !state.equippedSkills.includes(skillId)) {
    const emptySlotIdx = state.equippedSkills.indexOf(null);
    if (emptySlotIdx !== -1) state.equippedSkills[emptySlotIdx] = skillId;
  }

  if (skill.type === 'passive' && skill.effects) {
    const stats = getPlayerStats();
    if (skill.effects.maxHpBonus) state.hp = Math.min(stats.maxHp, state.hp + skill.effects.maxHpBonus);
    if (skill.effects.maxEnergyBonus) {
      state.energy = Math.min(stats.maxEnergy, state.energy + skill.effects.maxEnergyBonus);
    }
  }

  saveGame();
  return { ok: true, rank: newRank, skill };
}

export function getMasteryPassiveBonuses() {
  const totals = {
    atkBonus: 0,
    critPct: 0,
    critDmgPct: 0,
    atkSpeedPct: 0,
    defBonus: 0,
    maxHpBonus: 0,
    blockPct: 0,
    hpRegenPerSec: 0,
    gatherManaReducePct: 0,
    gatherSpeedPct: 0,
    toolCritPct: 0,
    doubleDropPct: 0,
    toolCritDmgPct: 0,
    goldPct: 0,
    sellPricePct: 0,
    maxEnergyBonus: 0,
    energyRegenPct: 0,
    moveSpeedPct: 0
  };

  if (!state.skills || typeof state.skills !== 'object') return totals;

  for (const [skillId, rawRank] of Object.entries(state.skills)) {
    const rank = Math.max(0, Math.floor(Number(rawRank) || 0));
    if (rank <= 0) continue;
    const skill = getSkillById(skillId);
    if (!skill || skill.type !== 'passive' || !skill.effects) continue;

    for (const [key, value] of Object.entries(skill.effects)) {
      if (typeof value !== 'number' || !Number.isFinite(value)) continue;
      totals[key] = (totals[key] || 0) + value * rank;
    }
  }
  return totals;
}

export function saveGame() {
  try {
    localStorage.setItem(CONFIG.SAVE_KEY, JSON.stringify(state));
  } catch (e) {
    // Reintento recortando historial de recompra si localStorage alcanzó su cuota
    try {
      const compact = { ...state, buyback: (state.buyback || []).slice(0, 4) };
      localStorage.setItem(CONFIG.SAVE_KEY, JSON.stringify(compact));
    } catch {
      console.warn('No se pudo guardar:', e);
    }
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(CONFIG.SAVE_KEY);
    if (!raw) return false;
    state = hydrateState(JSON.parse(raw));
    const stats = getPlayerStats();
    const rawHp = Number(state.hp);
    const rawEn = Number(state.energy);
    state.hp = Math.min(stats.maxHp, Math.max(1, Number.isFinite(rawHp) && rawHp > 0 ? rawHp : stats.maxHp));
    state.energy = Math.min(stats.maxEnergy, Math.max(0, Number.isFinite(rawEn) ? rawEn : stats.maxEnergy));
    return true;
  } catch {
    return false;
  }
}

export function resetGame() {
  localStorage.removeItem(CONFIG.SAVE_KEY);
  state = createInitialState();
}

export function exportSaveJSON() {
  return JSON.stringify(state, null, 2);
}

export function importSaveJSON(jsonStr) {
  const parsed = JSON.parse(jsonStr);
  if (!parsed || typeof parsed.gold !== 'number') {
    throw new Error('Archivo de guardado inválido');
  }
  state = hydrateState(parsed);
  saveGame();
}
