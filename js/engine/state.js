const SAVE_KEY = 'archipielago_mercante_save_v2';

export const GameData = {
  items: [],
  itemMap: {},
  tools: {},
  shipUpgrades: {},
  islands: [],
  islandMap: {},
  quests: []
};

export function createInitialState() {
  return {
    gold: 100,
    day: 1,
    timeOfDay: 0.25,
    energy: 100,
    maxEnergy: 100,
    xp: 0,
    level: 1,
    currentIslandId: 'isla_verde',
    visitedIslands: ['isla_verde'],
    activeSeedId: 'semilla_trigo',
    inventory: {
      semilla_trigo: 4
    },
    tools: {
      axe: 1,
      pickaxe: 1,
      rod: 1,
      hoe: 1
    },
    ship: {
      hull: 1,
      sails: 1
    },
    farms: {},
    questsClaimed: [],
    stats: {
      earnedGold: 0,
      gatheredByCat: { wood: 0, ore: 0, fish: 0, crop: 0 },
      gatheredByItem: {},
      trips: 0
    },
    economy: null,
    soundEnabled: true
  };
}

export let state = createInitialState();

function hydrateState(parsed) {
  const base = createInitialState();
  return {
    ...base,
    ...parsed,
    tools: { ...base.tools, ...(parsed.tools || {}) },
    ship: { ...base.ship, ...(parsed.ship || {}) },
    inventory: { ...(parsed.inventory || base.inventory) },
    farms: { ...(parsed.farms || {}) },
    stats: {
      ...base.stats,
      ...(parsed.stats || {}),
      gatheredByCat: { ...base.stats.gatheredByCat, ...(parsed.stats?.gatheredByCat || {}) },
      gatheredByItem: { ...(parsed.stats?.gatheredByItem || {}) }
    }
  };
}

export function getCargoUsed() {
  return Object.values(state.inventory).reduce((sum, qty) => sum + (qty > 0 ? qty : 0), 0);
}

export function getMaxCargo() {
  const hullTier = GameData.shipUpgrades.hull?.[state.ship.hull - 1];
  return hullTier ? hullTier.cargo : 25;
}

export function addItem(itemId, qty = 1) {
  const free = getMaxCargo() - getCargoUsed();
  const toAdd = Math.min(qty, free);
  if (toAdd <= 0) return 0;
  state.inventory[itemId] = (state.inventory[itemId] || 0) + toAdd;
  return toAdd;
}

export function removeItem(itemId, qty = 1) {
  const have = state.inventory[itemId] || 0;
  if (have < qty) return false;
  state.inventory[itemId] = have - qty;
  if (state.inventory[itemId] <= 0) delete state.inventory[itemId];
  return true;
}

export function recordGathered(itemId, qty) {
  const item = GameData.itemMap[itemId];
  if (!item || qty <= 0) return;
  state.stats.gatheredByCat[item.category] = (state.stats.gatheredByCat[item.category] || 0) + qty;
  state.stats.gatheredByItem[itemId] = (state.stats.gatheredByItem[itemId] || 0) + qty;
}

export function addXP(amount) {
  state.xp += amount;
  let needed = state.level * 120;
  let leveledUp = false;
  while (state.xp >= needed) {
    state.xp -= needed;
    state.level++;
    state.maxEnergy += 10;
    state.energy = state.maxEnergy;
    needed = state.level * 120;
    leveledUp = true;
  }
  return leveledUp;
}

export function getRankTitle() {
  const ranks = [
    'Aprendiz de Puerto',
    'Mercader Costero',
    'Capitán Comerciante',
    'Barón del Archipiélago',
    'Almirante Mercante',
    'Emperador de los Mares'
  ];
  return ranks[Math.min(ranks.length - 1, Math.floor((state.level - 1) / 2))];
}

export function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('No se pudo guardar:', e);
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    state = hydrateState(JSON.parse(raw));
    return true;
  } catch {
    return false;
  }
}

export function resetGame() {
  localStorage.removeItem(SAVE_KEY);
  state = createInitialState();
}

export function exportSaveJSON() {
  return JSON.stringify(state, null, 2);
}

export function importSaveJSON(jsonStr) {
  const parsed = JSON.parse(jsonStr);
  if (typeof parsed.gold !== 'number') throw new Error('Archivo inválido');
  state = hydrateState(parsed);
  saveGame();
}
