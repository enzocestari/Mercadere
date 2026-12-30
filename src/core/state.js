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
  hydrateGridFromLegacy,
  syncLegacyStateFromGrid,
  addItemToGrid,
  removeItemFromGrid,
  addGearToGrid,
  removeGridEntryByUid,
  moveOrSwapInGrid,
  equipFromGrid,
  unequipToGrid,
  autoSortGrid,
  getGridCellsUsed
} from '../systems/inventoryGrid.js';

/**
 * Iluminación diurna fija (sin ciclo día/noche ni cambios automáticos de día).
 */
export const FIXED_DAYLIGHT_TIME = 0.35;

const GEAR_SLOT_KINDS = new Set([
  'weapon',
  'armor',
  'helmet',
  'gauntlets',
  'legs',
  'boots',
  'shield'
]);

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
    .map((g) => ({ ...g }));
}

function sanitizeChestSlotArray(slots) {
  if (!Array.isArray(slots)) return null;
  return slots.map((slot) => {
    if (!slot || typeof slot !== 'object') return null;
    if (GEAR_SLOT_KINDS.has(slot.kind) && (!isValidGlbGearId(slot.id) || slot.id === 'none')) {
      return null;
    }
    return { ...slot };
  });
}

/**
 * Normaliza contenedores de construcciones y baúles sin regalar edificios ni armaduras.
 * Punto 1: En partida nueva la Isla Privada arranca 100% virgen; en partidas guardadas
 * se respetan intactas las construcciones y baúles previos del jugador.
 */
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
}

export function createInitialState() {
  const initial = {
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
      trade: 1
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
    gearLevels: {
      weapon: {},
      armor: {}
    },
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
  const parsedTools = parsed.tools || {};

  const parsedChestGear = {};
  if (parsed.chestGear && typeof parsed.chestGear === 'object') {
    for (const [uid, arr] of Object.entries(parsed.chestGear)) {
      if (Array.isArray(arr)) parsedChestGear[uid] = sanitizeGearList(arr);
    }
  }

  const parsedChestSlots = {};
  if (parsed.chestSlots && typeof parsed.chestSlots === 'object') {
    for (const [uid, arr] of Object.entries(parsed.chestSlots)) {
      if (Array.isArray(arr)) {
        parsedChestSlots[uid] = sanitizeChestSlotArray(arr);
      }
    }
  }

  const parsedCarried =
    parsed.carriedChest && typeof parsed.carriedChest === 'object'
      ? {
          uid: parsed.carriedChest.uid || `chest_${Date.now().toString(36)}`,
          level: Math.max(1, Number(parsed.carriedChest.level) || 1),
          items: { ...(parsed.carriedChest.items || {}) },
          gear: sanitizeGearList(parsed.carriedChest.gear),
          slots: sanitizeChestSlotArray(parsed.carriedChest.slots)
        }
      : null;

  const parsedSkills = {};
  if (parsed.skills && typeof parsed.skills === 'object') {
    for (const [skillId, rawRank] of Object.entries(parsed.skills)) {
      const skillDef = getSkillById(skillId);
      const rank = Math.floor(Number(rawRank) || 0);
      if (skillDef && rank > 0) {
        parsedSkills[skillId] = Math.min(skillDef.maxRank || 3, rank);
      }
    }
  }

  let parsedChosenMastery = parsed.chosenMastery || null;
  if (
    parsedChosenMastery &&
    !MASTERIES_DATA.some((m) => m.id === parsedChosenMastery)
  ) {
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
  if (Array.isArray(parsed.equippedSkills)) {
    const seenEquipped = new Set();
    for (let i = 0; i < 4; i++) {
      const skillId = parsed.equippedSkills[i];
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

  const parsedSkillPoints =
    typeof parsed.skillPoints === 'number' && Number.isFinite(parsed.skillPoints)
      ? Math.max(0, Math.floor(parsed.skillPoints))
      : Math.max(1, Math.floor(Number(parsed.level) || 1));

  const sanitizeUnlocked = (arr) =>
    Array.isArray(arr) ? arr.filter((id) => isValidGlbGearId(id) && id !== 'none') : [];

  const merged = {
    ...base,
    ...parsed,
    // Siempre luz diurna fija, sin ciclo día/noche
    day: 1,
    timeOfDay: FIXED_DAYLIGHT_TIME,
    chosenMastery: parsedChosenMastery,
    skillPoints: parsedSkillPoints,
    skills: parsedSkills,
    equippedSkills: parsedEquippedSkills,
    attributes: { ...base.attributes, ...(parsed.attributes || {}) },
    equipment: { ...base.equipment, ...(parsed.equipment || {}) },
    weaponGems: { ...(parsed.weaponGems || {}) },
    unlockedWeapons: sanitizeUnlocked(parsed.unlockedWeapons),
    unlockedArmors: sanitizeUnlocked(parsed.unlockedArmors),
    unlockedHelmets: sanitizeUnlocked(parsed.unlockedHelmets),
    unlockedGauntlets: sanitizeUnlocked(parsed.unlockedGauntlets),
    unlockedLegs: sanitizeUnlocked(parsed.unlockedLegs),
    unlockedBoots: sanitizeUnlocked(parsed.unlockedBoots),
    unlockedShields: sanitizeUnlocked(parsed.unlockedShields),
    unlockedAmulets:
      Array.isArray(parsed.unlockedAmulets) && parsed.unlockedAmulets.length > 0
        ? parsed.unlockedAmulets.filter((id) => Boolean(GameData.amulets[id]))
        : base.unlockedAmulets,
    tools: {
      axe: Math.max(0, Math.min(6, Number(parsedTools.axe) || 0)),
      pickaxe: Math.max(0, Math.min(6, Number(parsedTools.pickaxe) || 0)),
      rod: Math.max(0, Math.min(6, Number(parsedTools.rod) || 0)),
      hoe: Math.max(0, Math.min(6, Number(parsedTools.hoe) || 0)),
      hammer: Math.max(0, Math.min(6, Number(parsedTools.hammer) || 0))
    },
    gearLevels: {
      weapon: { ...base.gearLevels.weapon, ...(parsed.gearLevels?.weapon || {}) },
      armor: { ...base.gearLevels.armor, ...(parsed.gearLevels?.armor || {}) }
    },
    discoveredRecipes: Array.isArray(parsed.discoveredRecipes)
      ? [...new Set(parsed.discoveredRecipes)]
      : [],
    learnedRecipes: Array.isArray(parsed.learnedRecipes)
      ? [...new Set(parsed.learnedRecipes.filter((id) => Boolean(GameData.recipeMap[id])))]
      : [],
    ship: { ...base.ship, ...(parsed.ship || {}) },
    inventory: { ...(parsed.inventory || base.inventory) },
    bagGrid: Array.isArray(parsed.bagGrid)
      ? parsed.bagGrid.filter(isEntryValidGearOrItem).map((e) => ({ ...e }))
      : [],
    materialsGrid: Array.isArray(parsed.materialsGrid)
      ? parsed.materialsGrid.map((e) => ({ ...e }))
      : [],
    buildingsGrid: Array.isArray(parsed.buildingsGrid)
      ? parsed.buildingsGrid.map((e) => ({ ...e }))
      : [],
    buyback: Array.isArray(parsed.buyback)
      ? parsed.buyback.filter(isEntryValidGearOrItem).slice(0, 12).map((b) => ({ ...b }))
      : [],
    farms: { ...(parsed.farms || {}) },
    constructions: { ...(parsed.constructions || {}) },
    chests: { ...(parsed.chests || {}) },
    chestGear: parsedChestGear,
    chestSlots: parsedChestSlots,
    carriedChest: parsedCarried,
    starterStationsSeeded: Boolean(parsed.starterStationsSeeded),
    starterArmorSeeded: Boolean(parsed.starterArmorSeeded),
    furnaces: { ...(parsed.furnaces || {}) },
    questsClaimed: Array.isArray(parsed.questsClaimed) ? parsed.questsClaimed : [],
    visitedIslands: Array.isArray(parsed.visitedIslands) ? parsed.visitedIslands : base.visitedIslands,
    inCave: Boolean(parsed.inCave),
    caveIslandId: parsed.caveIslandId || null,
    caveReturnPos:
      parsed.caveReturnPos &&
      typeof parsed.caveReturnPos.x === 'number' &&
      typeof parsed.caveReturnPos.y === 'number'
        ? { x: parsed.caveReturnPos.x, y: parsed.caveReturnPos.y }
        : null,
    stats: {
      ...base.stats,
      ...(parsed.stats || {}),
      gatheredByCat: { ...base.stats.gatheredByCat, ...(parsed.stats?.gatheredByCat || {}) },
      gatheredByItem: { ...(parsed.stats?.gatheredByItem || {}) }
    }
  };

  delete merged.armoryVault;
  delete merged.armoryVaultSeededIds;
  ensureBaseContainers(merged);

  // Normalizar upgradeProgress en construcciones existentes
  for (const list of Object.values(merged.constructions)) {
    if (!Array.isArray(list)) continue;
    for (const c of list) {
      if (!c.upgradeProgress) c.upgradeProgress = { gold: 0, mats: {} };
    }
  }

  // Validar que todo equipamiento activo sea válido (incluye Lanza Primitiva y piezas .glb)
  if (!GameData.weapons[merged.equipment.weapon] || !isValidGlbGearId(merged.equipment.weapon)) {
    merged.equipment.weapon = 'none';
  }
  if (!GameData.armors[merged.equipment.armor] || !isValidGlbGearId(merged.equipment.armor)) {
    merged.equipment.armor = 'none';
  }
  if (!GameData.helmets[merged.equipment.helmet] || !isValidGlbGearId(merged.equipment.helmet)) {
    merged.equipment.helmet = 'none';
  }
  if (!GameData.gauntlets[merged.equipment.gauntlets] || !isValidGlbGearId(merged.equipment.gauntlets)) {
    merged.equipment.gauntlets = 'none';
  }
  if (!GameData.legs[merged.equipment.legs] || !isValidGlbGearId(merged.equipment.legs)) {
    merged.equipment.legs = 'none';
  }
  if (!GameData.boots[merged.equipment.boots] || !isValidGlbGearId(merged.equipment.boots)) {
    merged.equipment.boots = 'none';
  }
  if (!GameData.shields[merged.equipment.shield] || !isValidGlbGearId(merged.equipment.shield)) {
    merged.equipment.shield = 'none';
  }
  if (!GameData.amulets[merged.equipment.amulet]) {
    merged.equipment.amulet = 'none';
  }

  // Normalizar mano activa (si hay arma equipada y no hay herramienta activa -> 'weapon')
  if (merged.equipment.weapon === 'none' && merged.equipment.activeHand === 'weapon') {
    merged.equipment.activeHand = 'none';
  }
  const activeHand = merged.equipment.activeHand || 'none';
  const hasActiveTool =
    activeHand !== 'none' &&
    activeHand !== 'weapon' &&
    (merged.tools?.[activeHand] || 0) > 0;
  if (merged.equipment.weapon !== 'none' && !hasActiveTool) {
    merged.equipment.activeHand = 'weapon';
  }

  // Validar isla actual y coherencia del estado de cueva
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
// ESTADÍSTICAS DEL HÉROE (ESTABLES Y SIN BUG DE ATK = 1)
// ============================================================================

export function getGearUpgradeLevel(kind, id) {
  return state.gearLevels?.[kind]?.[id] || 1;
}

export function getPlayerStats() {
  const weapon = GameData.weapons[state.equipment.weapon] || GameData.weapons.none;
  const armor = GameData.armors[state.equipment.armor] || GameData.armors.none;
  const helmet = GameData.helmets[state.equipment.helmet] || GameData.helmets.none;
  const gauntlets = GameData.gauntlets[state.equipment.gauntlets] || GameData.gauntlets.none;
  const legs = GameData.legs[state.equipment.legs] || GameData.legs.none;
  const boots = GameData.boots[state.equipment.boots] || GameData.boots.none;
  const shield = GameData.shields[state.equipment.shield] || GameData.shields.none;
  const amulet = GameData.amulets[state.equipment.amulet] || GameData.amulets.none;

  const hasWeaponInSlot = Boolean(weapon && weapon.id !== 'none');
  const activeHand = state.equipment.activeHand || 'none';
  const isHoldingTool =
    activeHand !== 'none' &&
    activeHand !== 'weapon' &&
    (state.tools?.[activeHand] || 0) > 0;

  if (hasWeaponInSlot && !isHoldingTool && state.equipment.activeHand !== 'weapon') {
    state.equipment.activeHand = 'weapon';
  }
  const hasWeaponEquipped = hasWeaponInSlot && state.equipment.activeHand === 'weapon';

  const weaponUpgradeLv = weapon.id === 'none' ? 1 : getGearUpgradeLevel('weapon', weapon.id);
  const armorUpgradeLv = armor.id === 'none' ? 1 : getGearUpgradeLevel('armor', armor.id);
  const weaponRefinePlus = weapon.id === 'none' ? 0 : Math.max(0, weaponUpgradeLv - 1);
  const weaponGemId = weapon.id === 'none' ? null : (state.weaponGems?.[weapon.id] || null);
  const weaponGem = weaponGemId ? WEAPON_GEMS[weaponGemId] || null : null;

  const { str, vit, trade } = state.attributes;
  const refugeBonuses = getRefugeBonuses();
  const masteryBonuses = getMasteryPassiveBonuses();

  // Bonos de set deterministas (parcial 3/6 y completo 6/6)
  const setEval = evaluateArmorSetBonuses(state.equipment);
  const activeSets = setEval.activeSets;
  const setBonusDef = setEval.totalBonusDef;
  const wearResistPct = setEval.totalWearResistPct;

  // Armadura localizada por zona
  const headArmor = helmet.def || 0;
  const torsoArmor = (armor.def || 0) + (armor.id !== 'none' ? (armorUpgradeLv - 1) * 3 : 0);
  const armsArmor = (gauntlets.def || 0) + Math.floor((shield.def || 0) * 0.5);
  const legsArmor = (legs.def || 0) + (boots.def || 0);
  const armorZones = {
    head: headArmor,
    torso: torsoArmor,
    arms: armsArmor,
    legs: legsArmor
  };

  // Resistencias agregadas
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
    (armor.id !== 'none' ? (armorUpgradeLv - 1) * 18 : 0) +
    (amulet.bonusHp || 0) +
    (weaponGem?.hp || 0) +
    refugeBonuses.bonusHp +
    (masteryBonuses.maxHpBonus || 0);

  const maxEnergy =
    CONFIG.PLAYER.BASE_ENERGY +
    (state.level - 1) * 8 +
    (trade - 1) * 12 +
    refugeBonuses.bonusEnergy +
    (masteryBonuses.maxEnergyBonus || 0);

  // Daño y crítico reflejan siempre el arma equipada en el slot ARMA (no cae a 1 al usar herramienta)
  const atk = hasWeaponInSlot
    ? CONFIG.PLAYER.BASE_ATK +
      (state.level - 1) * 2 +
      (str - 1) * 4 +
      (weapon.atk || 0) +
      weaponRefinePlus * 5 +
      (weaponGem?.atk || 0) +
      (amulet.atk || 0) +
      (masteryBonuses.atkBonus || 0)
    : Math.max(
        2,
        CONFIG.PLAYER.BASE_ATK +
          (str - 1) * 2 +
          (amulet.atk || 0) +
          (masteryBonuses.atkBonus || 0)
      );

  const baseDef =
    CONFIG.PLAYER.BASE_DEF +
    Math.floor((state.level - 1) * 0.8) +
    (vit - 1) * 2 +
    setBonusDef +
    (weaponGem?.def || 0) +
    (amulet.def || 0) +
    (masteryBonuses.defBonus || 0);

  const def =
    baseDef +
    (armor.def || 0) +
    extraArmorDef +
    (armor.id !== 'none' ? (armorUpgradeLv - 1) * 3 : 0);

  const critChance = hasWeaponInSlot
    ? Math.min(
        0.75,
        (weapon.crit || 0.08) +
          weaponRefinePlus * 0.02 +
          (weaponGem?.crit || 0) +
          (str - 1) * 0.015 +
          (masteryBonuses.critPct || 0) / 100
      )
    : Math.min(
        0.35,
        0.03 + (str - 1) * 0.01 + (masteryBonuses.critPct || 0) / 100
      );

  const attackSpeed = Number(
    (
      (weapon.attackSpeed || 1.2) *
      (1 + Math.min(0.35, (trade - 1) * 0.015) + (masteryBonuses.atkSpeedPct || 0) / 100)
    ).toFixed(2)
  );
  const dps = Math.round(atk * attackSpeed * (1 + critChance * 0.65));

  const tradeBonus =
    1 +
    (trade - 1) * 0.04 +
    (amulet.tradePct || 0) / 100 +
    (weaponGem?.tradePct || 0) / 100 +
    refugeBonuses.sellBonusPct / 100 +
    (masteryBonuses.sellPricePct || 0) / 100;

  const moveSpeedMult = 1 + (masteryBonuses.moveSpeedPct || 0) / 100;
  const speed = (CONFIG.PLAYER.BASE_SPEED + Math.min(12, (state.level - 1) * 1.2)) * moveSpeedMult;
  const walkSpeed = (CONFIG.PLAYER.WALK_SPEED + Math.min(6, (state.level - 1) * 0.6)) * moveSpeedMult;

  const blockPct = Math.min(75, (shield.blockPct || 0) + (masteryBonuses.blockPct || 0));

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
    weaponUpgradeLv,
    weaponRefinePlus,
    weaponGem,
    armorUpgradeLv,
    craftBonusPct,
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

/**
 * Equipa o guarda una herramienta del cinturón (`axe`, `pickaxe`, `hoe`, `rod`).
 * Al guardarla, restaura automáticamente el arma equipada si el slot ARMA no está vacío.
 */
export function useBeltTool(toolKey) {
  if (!BELT_TOOL_KEYS.includes(toolKey)) {
    return { ok: false, reason: 'invalid_tool' };
  }
  const level = Number(state.tools?.[toolKey]) || 0;
  if (level <= 0) {
    return { ok: false, reason: 'not_owned' };
  }

  const wasActive = state.equipment.activeHand === toolKey;
  if (wasActive) {
    const hasWeapon = Boolean(state.equipment.weapon && state.equipment.weapon !== 'none');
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

/**
 * Sube de nivel una herramienta del cinturón en el Herrero consumiendo aleación + oro.
 */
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
    { goldDiscountPct: craftGoldDiscountPct }
  );

  if (!evaluation.canUpgrade || evaluation.status !== UPGRADE_STATUS.READY || !evaluation.step) {
    return {
      ok: false,
      status: evaluation.status,
      hint: evaluation.hint,
      evaluation
    };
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

  state.gold = Math.max(0, state.gold - goldCost);
  state.tools[toolKey] = step.toLevel;
  state.stats.itemsCrafted = (state.stats.itemsCrafted || 0) + 1;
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
// PERGAMINOS DE RECETAS (APRENDIZAJE DESDE INVENTARIO — PUNTO 3)
// ============================================================================

export function hasKnownRecipe(recipeId) {
  return isRecipeKnown(recipeId, state.discoveredRecipes, state.learnedRecipes);
}

export function hasLearnedRecipe(recipeId) {
  return hasKnownRecipe(recipeId);
}

export function learnRecipeScroll(itemId) {
  const scrollItem = GameData.itemMap[itemId];
  if (!isRecipeScroll(scrollItem)) {
    return { ok: false, reason: 'not_a_scroll' };
  }

  const recipe =
    getRecipeById(scrollItem.teachesRecipeId) || getRecipeByScrollId(scrollItem.id);
  if (!recipe) {
    return { ok: false, reason: 'recipe_not_found' };
  }

  if (hasKnownRecipe(recipe.id)) {
    return { ok: false, reason: 'already_learned', recipe, scrollItem };
  }

  if (!removeItem(itemId, 1)) {
    return { ok: false, reason: 'not_in_inventory', recipe, scrollItem };
  }

  if (!Array.isArray(state.learnedRecipes)) state.learnedRecipes = [];
  if (!state.learnedRecipes.includes(recipe.id)) {
    state.learnedRecipes.push(recipe.id);
  }
  if (!Array.isArray(state.discoveredRecipes)) state.discoveredRecipes = [];
  if (!state.discoveredRecipes.includes(recipe.id)) {
    state.discoveredRecipes.push(recipe.id);
  }

  saveGame();
  return {
    ok: true,
    recipe,
    scrollItem
  };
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
  for (const r of reqs) {
    removeItem(r.id, r.qty);
  }
  return true;
}

export function addItem(itemId, qty = 1) {
  return addItemToGrid(state, GameData, itemId, qty);
}

export function removeItem(itemId, qty = 1) {
  return removeItemFromGrid(state, GameData, itemId, qty);
}

export function addGearToBag(slot, gearId, preferredPos = null) {
  if (!isValidGlbGearId(gearId) || gearId === 'none') {
    return { ok: false, reason: 'invalid_gear' };
  }
  return addGearToGrid(state, GameData, slot, gearId, preferredPos);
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
    if (res.slot === 'weapon') {
      state.equipment.activeHand = 'weapon';
    }
    const stats = getPlayerStats();
    state.hp = Math.min(stats.maxHp, state.hp);
  }
  return res;
}

export function unequipSlotToGrid(slot, targetX = null, targetY = null) {
  const res = unequipToGrid(state, GameData, slot, targetX, targetY);
  if (res.ok) {
    if (slot === 'weapon' && state.equipment.activeHand === 'weapon') {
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
  state.buyback.unshift({
    ...entry,
    soldAt: Date.now()
  });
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
  state.xp += Math.round(amount);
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

  // Permitir aprender pergaminos de recetas directamente si se invoca como consumible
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
  if (!skill) {
    return { ok: false, reason: 'Habilidad inexistente.' };
  }

  if (state.chosenMastery && skill.masteryId !== state.chosenMastery) {
    return { ok: false, reason: 'Bloqueada: ya elegiste otra Maestría.' };
  }

  const rank = getSkillRank(skillId);
  if (rank >= skill.maxRank) {
    return { ok: false, reason: 'Rango máximo alcanzado.' };
  }

  if (state.level < skill.reqLevel) {
    return { ok: false, reason: `Requiere nivel ${skill.reqLevel}.` };
  }

  if (skill.reqSkillId && getSkillRank(skill.reqSkillId) < 1) {
    const reqSkill = getSkillById(skill.reqSkillId);
    return {
      ok: false,
      reason: `Requiere aprender ${reqSkill ? reqSkill.name : skill.reqSkillId}.`
    };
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

  if (!state.skills || typeof state.skills !== 'object') {
    state.skills = {};
  }

  if (!state.chosenMastery) {
    state.chosenMastery = skill.masteryId;
  }

  state.skillPoints = Math.max(0, (state.skillPoints || 0) - 1);
  const newRank = getSkillRank(skillId) + 1;
  state.skills[skillId] = newRank;

  if (!Array.isArray(state.equippedSkills) || state.equippedSkills.length !== 4) {
    const prev = Array.isArray(state.equippedSkills) ? state.equippedSkills : [];
    state.equippedSkills = [prev[0] || null, prev[1] || null, prev[2] || null, prev[3] || null];
  }

  if (skill.type === 'active' && !state.equippedSkills.includes(skillId)) {
    const emptySlotIdx = state.equippedSkills.indexOf(null);
    if (emptySlotIdx !== -1) {
      state.equippedSkills[emptySlotIdx] = skillId;
    }
  }

  if (skill.type === 'passive' && skill.effects) {
    const stats = getPlayerStats();
    if (skill.effects.maxHpBonus) {
      state.hp = Math.min(stats.maxHp, state.hp + skill.effects.maxHpBonus);
    }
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

  if (!state.skills || typeof state.skills !== 'object') {
    return totals;
  }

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
    console.warn('No se pudo guardar:', e);
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(CONFIG.SAVE_KEY);
    if (!raw) return false;
    state = hydrateState(JSON.parse(raw));
    const stats = getPlayerStats();
    state.hp = Math.min(stats.maxHp, Math.max(1, state.hp || stats.maxHp));
    state.energy = Math.min(stats.maxEnergy, Math.max(0, state.energy ?? stats.maxEnergy));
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
  if (typeof parsed.gold !== 'number') throw new Error('Archivo de guardado inválido');
  state = hydrateState(parsed);
  saveGame();
}