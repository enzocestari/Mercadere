import { CONFIG } from '../config/constants.js';
import { ITEMS_DATA } from '../data/items.js';
import { ARMOR_SETS_CATALOG, EXTRA_GEAR_SLOTS } from '../data/armorSets.js';
import { RECIPES_DATA } from '../data/recipes.js';
import { BUILDINGS_DATA } from '../data/buildings.js';
import { ENEMIES_DATA } from '../data/enemies.js';
import { ISLANDS_DATA } from '../data/islands.js';
import { QUESTS_DATA } from '../data/quests.js';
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
  shipUpgrades: ITEMS_DATA.shipUpgrades,
  recipes: RECIPES_DATA,
  recipeMap: Object.fromEntries(RECIPES_DATA.map((r) => [r.id, r])),
  buildings: BUILDINGS_DATA,
  buildingMap: Object.fromEntries(BUILDINGS_DATA.map((b) => [b.id, b])),
  enemies: ENEMIES_DATA,
  islands: ISLANDS_DATA,
  islandMap: Object.fromEntries(ISLANDS_DATA.map((i) => [i.id, i])),
  quests: QUESTS_DATA
};

export const WEAPON_GEMS = {
  resina_ambar: { id: 'resina_ambar', name: 'Ámbar Solar', color: '#f59e0b', hex: 0xf59e0b, atk: 4, crit: 0.04, bonusLabel: '+4 ATK · +4% Crít' },
  plata: { id: 'plata', name: 'Gema de Plata', color: '#e2e8f0', hex: 0xe2e8f0, atk: 6, hp: 18, bonusLabel: '+6 ATK · +18 HP' },
  oro_mineral: { id: 'oro_mineral', name: 'Gema de Oro', color: '#facc15', hex: 0xfacc15, atk: 5, tradePct: 10, bonusLabel: '+5 ATK · +10% Comercio' },
  rubi: { id: 'rubi', name: 'Rubí Carmesí', color: '#f43f5e', hex: 0xf43f5e, atk: 10, crit: 0.08, bonusLabel: '+10 ATK · +8% Crít' },
  mitril: { id: 'mitril', name: 'Cristal de Mitril', color: '#38bdf8', hex: 0x38bdf8, atk: 14, def: 5, crit: 0.1, bonusLabel: '+14 ATK · +5 DEF · +10% Crít' }
};

function makeStarterStation(uid, type, x, y) {
  return {
    uid,
    type,
    x,
    y,
    level: 1,
    fixed: true,
    storedLoot: {},
    upgradeProgress: { gold: 0, mats: {} },
    attackTimer: 0
  };
}

const STARTER_CHEST_ARMOR = [
  { kind: 'helmet', id: 'gl_helmet' },
  { kind: 'armor', id: 'gl_chest' },
  { kind: 'gauntlets', id: 'gl_gauntlets' },
  { kind: 'legs', id: 'gl_legs' },
  { kind: 'boots', id: 'gl_boots' },
  { kind: 'shield', id: 'gl_shield' },
  { kind: 'weapon', id: 'gl_mace' }
];

function ensureStarterBaseStations(targetState) {
  if (!targetState.constructions || typeof targetState.constructions !== 'object') {
    targetState.constructions = {};
  }
  if (!targetState.chestGear || typeof targetState.chestGear !== 'object') {
    targetState.chestGear = {};
  }
  if (!targetState.chestSlots || typeof targetState.chestSlots !== 'object') {
    targetState.chestSlots = {};
  }

  const carriedUid = targetState.carriedChest?.uid || null;

  // Base del jugador en Isla Refugio: Mesa de Crafteo + Baúl físico 3D al lado
  if (!Array.isArray(targetState.constructions.isla_refugio)) {
    targetState.constructions.isla_refugio = [];
  }
  const refList = targetState.constructions.isla_refugio;
  if (!refList.some((c) => c.type === 'workbench')) {
    refList.push(makeStarterStation('base_refugio_workbench', 'workbench', 744, 720));
  }
  if (!refList.some((c) => c.type === 'storage_chest') && carriedUid !== 'base_refugio_chest' && !targetState.starterStationsSeeded) {
    refList.push(makeStarterStation('base_refugio_chest', 'storage_chest', 840, 720));
  }

  // Ágora Segura: Mesa de Crafteo + Baúl de depósito en la plaza
  if (!Array.isArray(targetState.constructions.isla_verde)) {
    targetState.constructions.isla_verde = [];
  }
  const agoraList = targetState.constructions.isla_verde;
  if (!agoraList.some((c) => c.type === 'workbench')) {
    agoraList.push(makeStarterStation('agora_workbench', 'workbench', 912, 648));
  }
  if (!agoraList.some((c) => c.type === 'storage_chest') && carriedUid !== 'agora_chest' && !targetState.starterStationsSeeded) {
    agoraList.push(makeStarterStation('agora_chest', 'storage_chest', 1008, 648));
  }
  targetState.starterStationsSeeded = true;

  // Colocar el set de armadura Guardia de la Llanura (7 piezas) en el baúl físico de madera
  if (!targetState.starterArmorSeeded) {
    const targetChestUid =
      targetState.currentIslandId === 'isla_refugio'
        ? (refList.find((c) => c.type === 'storage_chest')?.uid || 'base_refugio_chest')
        : (agoraList.find((c) => c.type === 'storage_chest')?.uid || 'agora_chest');

    if (!Array.isArray(targetState.chestGear[targetChestUid])) {
      targetState.chestGear[targetChestUid] = [];
    }
    const unlockMap = {
      weapon: targetState.unlockedWeapons || [],
      armor: targetState.unlockedArmors || [],
      helmet: targetState.unlockedHelmets || [],
      gauntlets: targetState.unlockedGauntlets || [],
      legs: targetState.unlockedLegs || [],
      boots: targetState.unlockedBoots || [],
      shield: targetState.unlockedShields || []
    };
    const allStoredGear = Object.values(targetState.chestGear).flat();
    for (const pc of STARTER_CHEST_ARMOR) {
      const owned = (unlockMap[pc.kind] || []).includes(pc.id);
      const inAnyChest = allStoredGear.some((g) => g.kind === pc.kind && g.id === pc.id);
      if (!owned && !inAnyChest) {
        targetState.chestGear[targetChestUid].push({ ...pc });
      }
    }
    targetState.starterArmorSeeded = true;
  }
}

export function createInitialState() {
  const initial = {
    gold: 180,
    day: 1,
    timeOfDay: 0.28,
    hp: CONFIG.PLAYER.BASE_HP,
    energy: CONFIG.PLAYER.BASE_ENERGY,
    xp: 0,
    level: 1,
    attrPoints: 0,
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
    currentIslandId: 'isla_verde',
    visitedIslands: ['isla_verde'],
    activeSeedId: 'semilla_trigo',
    inventory: {
      roble: 4,
      piedra: 3,
      semilla_trigo: 2,
      pocion_ambrosia: 2
    },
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
    ship: {
      hull: 1,
      sails: 1
    },
    farms: {},
    constructions: {},
    chests: {},
    chestGear: {},
    chestSlots: {},
    carriedChest: null,
    starterStationsSeeded: false,
    starterArmorSeeded: false,
    furnaces: {},
    questsClaimed: [],
    stats: {
      earnedGold: 0,
      gatheredByCat: { wood: 0, ore: 0, fish: 0, crop: 0, monster: 0 },
      gatheredByItem: {},
      kills: 0,
      itemsCrafted: 0,
      buildingsBuilt: 0,
      trips: 0
    },
    economy: null,
    soundEnabled: true
  };
  ensureStarterBaseStations(initial);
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
      if (Array.isArray(arr)) parsedChestGear[uid] = arr.map((e) => ({ ...e }));
    }
  }
  const parsedChestSlots = {};
  if (parsed.chestSlots && typeof parsed.chestSlots === 'object') {
    for (const [uid, arr] of Object.entries(parsed.chestSlots)) {
      if (Array.isArray(arr)) {
        parsedChestSlots[uid] = arr.map((slot) => (slot ? { ...slot } : null));
      }
    }
  }
  const parsedCarried =
    parsed.carriedChest && typeof parsed.carriedChest === 'object'
      ? {
          uid: parsed.carriedChest.uid || `chest_${Date.now().toString(36)}`,
          level: Math.max(1, Number(parsed.carriedChest.level) || 1),
          items: { ...(parsed.carriedChest.items || {}) },
          gear: Array.isArray(parsed.carriedChest.gear)
            ? parsed.carriedChest.gear.map((g) => ({ ...g }))
            : [],
          slots: Array.isArray(parsed.carriedChest.slots)
            ? parsed.carriedChest.slots.map((s) => (s ? { ...s } : null))
            : null
        }
      : null;

  const merged = {
    ...base,
    ...parsed,
    attributes: { ...base.attributes, ...(parsed.attributes || {}) },
    equipment: { ...base.equipment, ...(parsed.equipment || {}) },
    weaponGems: { ...(parsed.weaponGems || {}) },
    unlockedWeapons: Array.isArray(parsed.unlockedWeapons)
      ? parsed.unlockedWeapons
      : base.unlockedWeapons,
    unlockedArmors: Array.isArray(parsed.unlockedArmors) && parsed.unlockedArmors.length > 0
      ? parsed.unlockedArmors
      : base.unlockedArmors,
    unlockedHelmets: Array.isArray(parsed.unlockedHelmets) ? parsed.unlockedHelmets : [],
    unlockedGauntlets: Array.isArray(parsed.unlockedGauntlets) ? parsed.unlockedGauntlets : [],
    unlockedLegs: Array.isArray(parsed.unlockedLegs) ? parsed.unlockedLegs : [],
    unlockedBoots: Array.isArray(parsed.unlockedBoots) ? parsed.unlockedBoots : [],
    unlockedShields: Array.isArray(parsed.unlockedShields) ? parsed.unlockedShields : [],
    unlockedAmulets: Array.isArray(parsed.unlockedAmulets) && parsed.unlockedAmulets.length > 0
      ? parsed.unlockedAmulets
      : base.unlockedAmulets,
    tools: {
      axe: parsedTools.axe ?? 0,
      pickaxe: parsedTools.pickaxe ?? 0,
      rod: parsedTools.rod ?? 0,
      hoe: parsedTools.hoe ?? 0,
      hammer: parsedTools.hammer ?? 0
    },
    gearLevels: {
      weapon: { ...base.gearLevels.weapon, ...(parsed.gearLevels?.weapon || {}) },
      armor: { ...base.gearLevels.armor, ...(parsed.gearLevels?.armor || {}) }
    },
    discoveredRecipes: Array.isArray(parsed.discoveredRecipes) ? parsed.discoveredRecipes : [],
    ship: { ...base.ship, ...(parsed.ship || {}) },
    inventory: { ...(parsed.inventory || base.inventory) },
    bagGrid: Array.isArray(parsed.bagGrid) ? parsed.bagGrid.map((e) => ({ ...e })) : [],
    materialsGrid: Array.isArray(parsed.materialsGrid) ? parsed.materialsGrid.map((e) => ({ ...e })) : [],
    buildingsGrid: Array.isArray(parsed.buildingsGrid) ? parsed.buildingsGrid.map((e) => ({ ...e })) : [],
    buyback: Array.isArray(parsed.buyback) ? parsed.buyback.slice(0, 12).map((b) => ({ ...b })) : [],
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
    stats: {
      ...base.stats,
      ...(parsed.stats || {}),
      gatheredByCat: { ...base.stats.gatheredByCat, ...(parsed.stats?.gatheredByCat || {}) },
      gatheredByItem: { ...(parsed.stats?.gatheredByItem || {}) }
    }
  };
  delete merged.armoryVault;
  delete merged.armoryVaultSeededIds;
  ensureStarterBaseStations(merged);

  // Normalizar upgradeProgress en construcciones existentes
  for (const list of Object.values(merged.constructions)) {
    if (!Array.isArray(list)) continue;
    for (const c of list) {
      if (!c.upgradeProgress) c.upgradeProgress = { gold: 0, mats: {} };
    }
  }
  if (!GameData.weapons[merged.equipment.weapon]) merged.equipment.weapon = 'none';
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
  if (!GameData.armors[merged.equipment.armor] || merged.equipment.armor === 'tunica_viajero') {
    merged.equipment.armor = 'none';
  }
  merged.unlockedArmors = (merged.unlockedArmors || []).filter((id) => id !== 'tunica_viajero');
  merged.bagGrid = (merged.bagGrid || []).filter((e) => !(e.kind === 'armor' && e.id === 'tunica_viajero'));
  if (!GameData.helmets[merged.equipment.helmet]) merged.equipment.helmet = 'none';
  if (!GameData.gauntlets[merged.equipment.gauntlets]) merged.equipment.gauntlets = 'none';
  if (!GameData.legs[merged.equipment.legs]) merged.equipment.legs = 'none';
  if (!GameData.boots[merged.equipment.boots]) merged.equipment.boots = 'none';
  if (!GameData.shields[merged.equipment.shield]) merged.equipment.shield = 'none';
  if (!GameData.amulets[merged.equipment.amulet]) merged.equipment.amulet = 'none';
  if (!GameData.islandMap[merged.currentIslandId]) merged.currentIslandId = 'isla_verde';

  hydrateGridFromLegacy(merged, GameData);
  return merged;
}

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

  // Contar piezas equipadas por set (6 piezas de armadura: casco, coraza, guantes, piernas, botas, escudo)
  const setCounts = {};
  const armorPieces = [helmet, armor, gauntlets, legs, boots, shield];
  for (const pc of armorPieces) {
    if (pc?.setId) setCounts[pc.setId] = (setCounts[pc.setId] || 0) + 1;
  }
  const activeSets = [];
  let setBonusDef = 0;
  let wearResistPct = 0;
  for (const [setId, count] of Object.entries(setCounts)) {
    const defSet = GameData.armorSets[setId];
    if (!defSet) continue;
    const isFull = count >= 6;
    activeSets.push({ id: setId, name: defSet.name, count, needed: 6, active: isFull, bonusDesc: defSet.bonusDesc });
    if (isFull) {
      setBonusDef += defSet.bonusDef || 0;
      wearResistPct += defSet.wearResistPct || 0;
    }
  }

  // Armadura localizada por zona (Cabeza 20%, Torso 40%, Brazos 20%, Piernas 20%)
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

  // Resistencias agregadas desde todas las piezas equipadas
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
    refugeBonuses.bonusHp;

  const maxEnergy =
    CONFIG.PLAYER.BASE_ENERGY +
    (state.level - 1) * 8 +
    (trade - 1) * 12 +
    refugeBonuses.bonusEnergy;

  const atk = hasWeaponEquipped
    ? CONFIG.PLAYER.BASE_ATK +
      (state.level - 1) * 2 +
      (str - 1) * 4 +
      (weapon.atk || 0) +
      weaponRefinePlus * 5 +
      (weaponGem?.atk || 0) +
      (amulet.atk || 0)
    : 1;

  const baseDef =
    CONFIG.PLAYER.BASE_DEF +
    Math.floor((state.level - 1) * 0.8) +
    (vit - 1) * 2 +
    setBonusDef +
    (weaponGem?.def || 0) +
    (amulet.def || 0);

  const def =
    baseDef +
    (armor.def || 0) +
    extraArmorDef +
    (armor.id !== 'none' ? (armorUpgradeLv - 1) * 3 : 0);

  const critChance = hasWeaponEquipped
    ? Math.min(
        0.68,
        (weapon.crit || 0.08) + weaponRefinePlus * 0.02 + (weaponGem?.crit || 0) + (str - 1) * 0.015
      )
    : 0;

  const attackSpeed = Number(
    ((weapon.attackSpeed || 1.2) * (1 + Math.min(0.35, (trade - 1) * 0.015))).toFixed(2)
  );
  const dps = Math.round(atk * attackSpeed * (1 + critChance * 0.65));

  const tradeBonus =
    1 +
    (trade - 1) * 0.04 +
    (amulet.tradePct || 0) / 100 +
    (weaponGem?.tradePct || 0) / 100 +
    refugeBonuses.sellBonusPct / 100;
  const speed = CONFIG.PLAYER.BASE_SPEED + Math.min(12, (state.level - 1) * 1.2);
  const walkSpeed = CONFIG.PLAYER.WALK_SPEED + Math.min(6, (state.level - 1) * 0.6);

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
    blockPct: shield.blockPct || 0,
    wearResistPct,
    activeSets,
    critChance,
    tradeBonus,
    speed,
    walkSpeed,
    weapon,
    hasWeaponEquipped,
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
    refugeBonuses
  };
}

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

export function addXP(amount) {
  state.xp += Math.round(amount);
  let needed = state.level * 120;
  let leveledUp = false;
  while (state.xp >= needed) {
    state.xp -= needed;
    state.level++;
    state.attrPoints += 2;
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
  if (!item || item.category !== 'consumable') return null;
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
