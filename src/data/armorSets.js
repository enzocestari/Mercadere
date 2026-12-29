// ============================================================================
// Mercadere — Catálogo de Sets y Equipamiento 3D (.glb)
// ============================================================================
// Arquitectura orientada a datos con validación estricta de modelos .glb.
// Única fuente de verdad para sets activos, ranuras de armadura secundaria,
// cálculo determinista de bonificaciones y saneamiento de partidas guardadas.
// ============================================================================

export const ARMOR_ZONES = Object.freeze({
  HEAD: 'head',
  TORSO: 'torso',
  ARMS: 'arms',
  LEGS: 'legs',
  WEAPON: 'weapon'
});

export const GEAR_RARITY = Object.freeze({
  COMMON: 'common',
  UNCOMMON: 'uncommon',
  RARE: 'rare',
  EPIC: 'epic',
  MYTHIC: 'mythic'
});

/**
 * Esquema canónico de los 7 slots de equipamiento del héroe.
 */
export const GEAR_SLOT_SCHEMA = Object.freeze({
  helmet: Object.freeze({
    catalogKey: 'helmets',
    armorZone: ARMOR_ZONES.HEAD,
    gridSize: Object.freeze([2, 2]),
    emptyName: 'Sin Casco',
    emptyIconKey: 'slot_helmet',
    emptyDesc: 'Cabeza descubierta.'
  }),
  armor: Object.freeze({
    catalogKey: 'armors',
    armorZone: ARMOR_ZONES.TORSO,
    gridSize: Object.freeze([2, 3]),
    emptyName: 'Sin Pechera',
    emptyIconKey: 'slot_armor',
    emptyDesc: 'Túnica básica de viajero.'
  }),
  gauntlets: Object.freeze({
    catalogKey: 'gauntlets',
    armorZone: ARMOR_ZONES.ARMS,
    gridSize: Object.freeze([2, 2]),
    emptyName: 'Sin Guantes',
    emptyIconKey: 'slot_gauntlets',
    emptyDesc: 'Antebrazos descubiertos.'
  }),
  legs: Object.freeze({
    catalogKey: 'legs',
    armorZone: ARMOR_ZONES.LEGS,
    gridSize: Object.freeze([2, 2]),
    emptyName: 'Sin Pantalones',
    emptyIconKey: 'slot_legs',
    emptyDesc: 'Pantalones simples de viajero.'
  }),
  boots: Object.freeze({
    catalogKey: 'boots',
    armorZone: ARMOR_ZONES.LEGS,
    gridSize: Object.freeze([2, 2]),
    emptyName: 'Sin Botas',
    emptyIconKey: 'slot_boots',
    emptyDesc: 'Calzado básico de viaje.'
  }),
  shield: Object.freeze({
    catalogKey: 'shields',
    armorZone: ARMOR_ZONES.ARMS,
    gridSize: Object.freeze([2, 3]),
    emptyName: 'Sin Escudo',
    emptyIconKey: 'slot_shield',
    emptyDesc: 'Mano izquierda libre.'
  }),
  weapon: Object.freeze({
    catalogKey: 'weapons',
    armorZone: ARMOR_ZONES.WEAPON,
    gridSize: Object.freeze([2, 4]),
    emptyName: 'Sin Arma',
    emptyIconKey: 'slot_weapon',
    emptyDesc: 'Combate a mano descubierta.'
  })
});

const RESIST_KEYS = Object.freeze(['fire', 'cold', 'poison', 'pierce']);
const SELL_PRICE_RATIO = 0.44;

function normalizeResist(rawResist) {
  if (!rawResist || typeof rawResist !== 'object') return undefined;
  const clean = {};
  let count = 0;
  for (const key of RESIST_KEYS) {
    const val = Number(rawResist[key]) || 0;
    if (val > 0) {
      clean[key] = Math.round(val);
      count++;
    }
  }
  return count > 0 ? clean : undefined;
}

function createEmptySlotEntry(slotKey) {
  const schema = GEAR_SLOT_SCHEMA[slotKey];
  const entry = {
    id: 'none',
    slot: slotKey,
    name: schema.emptyName,
    iconKey: schema.emptyIconKey,
    rarity: GEAR_RARITY.COMMON,
    def: 0,
    bonusHp: 0,
    tier: 0,
    gridSize: [schema.gridSize[0], schema.gridSize[1]],
    armorZone: schema.armorZone,
    buyable: false,
    hasModel3D: false,
    desc: schema.emptyDesc
  };
  if (slotKey === 'shield') {
    entry.blockPct = 0;
  }
  return entry;
}

/**
 * Fábrica validada para piezas de armadura 3D (.glb).
 * Exige `modelKey` en toda pieza no vacía para garantizar integridad visual.
 */
function createGearPiece(slotKey, spec) {
  const schema = GEAR_SLOT_SCHEMA[slotKey];
  if (!schema) {
    throw new Error(`[armorSets] Slot desconocido: "${slotKey}"`);
  }
  if (!spec?.id || !spec?.modelKey) {
    throw new Error(`[armorSets] La pieza en "${slotKey}" debe declarar id y modelKey (.glb).`);
  }

  const priceGold = Math.max(0, Math.round(spec.priceGold ?? 0));
  const sellPrice =
    spec.sellPrice !== undefined
      ? Math.max(1, Math.round(spec.sellPrice))
      : Math.max(1, Math.round(priceGold * SELL_PRICE_RATIO));

  const gridSize = Array.isArray(spec.gridSize)
    ? [spec.gridSize[0], spec.gridSize[1]]
    : [schema.gridSize[0], schema.gridSize[1]];

  const piece = {
    id: spec.id,
    slot: slotKey,
    setId: spec.setId || null,
    name: spec.name,
    iconKey: spec.iconKey || spec.id,
    modelKey: spec.modelKey,
    rarity: spec.rarity || GEAR_RARITY.UNCOMMON,
    def: Math.max(0, Number(spec.def) || 0),
    bonusHp: Math.max(0, Number(spec.bonusHp) || 0),
    tier: Math.max(1, Number(spec.tier) || 1),
    gridSize,
    armorZone: schema.armorZone,
    buyable: Boolean(spec.buyable),
    priceGold,
    sellPrice,
    hasModel3D: true,
    desc: spec.desc || ''
  };

  if (slotKey === 'shield') {
    piece.blockPct = Math.max(0, Number(spec.blockPct) || 0);
  }

  const resist = normalizeResist(spec.resist);
  if (resist) {
    piece.resist = resist;
  }

  return piece;
}

function buildSlotCatalog(slotKey, specs) {
  const catalog = {
    none: createEmptySlotEntry(slotKey)
  };
  for (const spec of specs) {
    const piece = createGearPiece(slotKey, spec);
    catalog[piece.id] = piece;
  }
  return catalog;
}

/**
 * Fábrica declarativa para registrar un set completo 3D (.glb).
 */
function defineArmorSet(spec) {
  const pieces = { ...spec.pieces };
  const pieceIds = Object.values(pieces).filter(Boolean);
  const fullBonus = spec.bonuses?.[spec.bonuses.length - 1] || {};

  return {
    id: spec.id,
    name: spec.name,
    rarity: spec.rarity || GEAR_RARITY.UNCOMMON,
    tier: Math.max(1, Number(spec.tier) || 1),
    origin: spec.origin || '',
    visualDesc: spec.visualDesc || '',
    bonusDesc: spec.bonusDesc || fullBonus.desc || '',
    bonusDef: Number(spec.bonusDef ?? fullBonus.bonusDef ?? 0),
    wearResistPct: Number(spec.wearResistPct ?? fullBonus.wearResistPct ?? 0),
    totalDef: Number(spec.totalDef) || 0,
    totalHp: Number(spec.totalHp) || 0,
    weaponAtk: Number(spec.weaponAtk) || 0,
    priceGold: Number(spec.priceGold) || 0,
    weaponDropActive: spec.weaponDropActive !== false,
    enabled: spec.enabled !== false,
    pieceCount: pieceIds.length,
    bonuses: Array.isArray(spec.bonuses) ? spec.bonuses.map((b) => ({ ...b })) : [],
    pieces
  };
}

// ============================================================================
// 1. CATÁLOGO DE SETS ACTIVOS (100% RESPALDADOS POR MODELOS .GLB)
// ============================================================================

export const ARMOR_SETS_CATALOG = {
  set_guardia_llanura: defineArmorSet({
    id: 'set_guardia_llanura',
    name: 'Guardia de la Llanura',
    rarity: GEAR_RARITY.UNCOMMON,
    tier: 1,
    origin: 'Colinas de Bruma Roja',
    visualDesc: 'Cuero curtido marrón oscuro reforzado con hierro opaco remachado.',
    bonusDesc: '+5 DEF y +10% resistencia al desgaste',
    bonusDef: 5,
    wearResistPct: 10,
    totalDef: 23,
    totalHp: 85,
    weaponAtk: 15,
    priceGold: 325,
    weaponDropActive: true,
    enabled: true,
    bonuses: [
      { required: 3, bonusDef: 2, wearResistPct: 4, desc: '+2 DEF y +4% resistencia al desgaste' },
      { required: 6, bonusDef: 5, wearResistPct: 10, desc: '+5 DEF y +10% resistencia al desgaste' }
    ],
    pieces: {
      helmet: 'gl_helmet',
      armor: 'gl_chest',
      gauntlets: 'gl_gauntlets',
      legs: 'gl_legs',
      boots: 'gl_boots',
      shield: 'gl_shield',
      weapon: 'gl_mace'
    }
  })
};

// ============================================================================
// 2. RANURAS DE ARMADURA SECUNDARIA (SOLO PIEZAS CON MODELO 3D .GLB)
// ============================================================================

export const EXTRA_GEAR_SLOTS = {
  helmets: buildSlotCatalog('helmet', [
    {
      id: 'gl_helmet',
      setId: 'set_guardia_llanura',
      name: 'Casco Guardia de la Llanura',
      iconKey: 'gl_helmet',
      modelKey: 'gl_helmet',
      rarity: GEAR_RARITY.UNCOMMON,
      def: 5,
      bonusHp: 15,
      tier: 1,
      priceGold: 110,
      sellPrice: 48,
      resist: { pierce: 5, fire: 4 },
      desc: 'Yelmo de bronce envejecido y hierro remachado de las Colinas de Bruma Roja.'
    }
  ]),

  gauntlets: buildSlotCatalog('gauntlets', [
    {
      id: 'gl_gauntlets',
      setId: 'set_guardia_llanura',
      name: 'Guanteletes Guardia de la Llanura',
      iconKey: 'gl_gauntlets',
      modelKey: 'gl_gauntlets',
      rarity: GEAR_RARITY.UNCOMMON,
      def: 4,
      bonusHp: 10,
      tier: 1,
      priceGold: 95,
      sellPrice: 42,
      resist: { pierce: 4 },
      desc: 'Brazales y guanteletes articulados de cuero curtido y placas de hierro.'
    }
  ]),

  legs: buildSlotCatalog('legs', [
    {
      id: 'gl_legs',
      setId: 'set_guardia_llanura',
      name: 'Quijotes Guardia de la Llanura',
      iconKey: 'gl_legs',
      modelKey: 'gl_legs',
      rarity: GEAR_RARITY.UNCOMMON,
      def: 5,
      bonusHp: 15,
      tier: 1,
      priceGold: 105,
      sellPrice: 46,
      resist: { pierce: 5, cold: 4 },
      desc: 'Pantalones reforzados con musleras y rodilleras de bronce remachado.'
    }
  ]),

  boots: buildSlotCatalog('boots', [
    {
      id: 'gl_boots',
      setId: 'set_guardia_llanura',
      name: 'Botas Guardia de la Llanura',
      iconKey: 'gl_boots',
      modelKey: 'gl_boots',
      rarity: GEAR_RARITY.UNCOMMON,
      def: 3,
      bonusHp: 10,
      tier: 1,
      priceGold: 85,
      sellPrice: 38,
      resist: { cold: 5 },
      desc: 'Botas altas de marcha con puntera de hierro y grebas frontales.'
    }
  ]),

  shields: buildSlotCatalog('shield', [
    {
      id: 'gl_shield',
      setId: 'set_guardia_llanura',
      name: 'Escudo Guardia de la Llanura',
      iconKey: 'gl_shield',
      modelKey: 'gl_shield',
      rarity: GEAR_RARITY.UNCOMMON,
      def: 4,
      bonusHp: 12,
      blockPct: 14,
      tier: 1,
      priceGold: 125,
      sellPrice: 56,
      resist: { pierce: 6, fire: 4 },
      desc: 'Escudo hexagonal de madera curada y marco de hierro remachado (+14% Bloqueo).'
    }
  ])
};

// ============================================================================
// 3. ÍNDICE DINÁMICO DE EQUIPO VÁLIDO Y HELPERS DE CONSULTA / SET BONUSES
// ============================================================================

function collectActiveGlbGearIds() {
  const ids = new Set(['none', 'lanza_primitiva']);
  for (const setDef of Object.values(ARMOR_SETS_CATALOG)) {
    if (!setDef.enabled) continue;
    for (const pieceId of Object.values(setDef.pieces || {})) {
      if (pieceId) ids.add(pieceId);
    }
  }
  for (const slotMap of Object.values(EXTRA_GEAR_SLOTS)) {
    for (const [id, piece] of Object.entries(slotMap)) {
      if (id === 'none' || piece?.hasModel3D) ids.add(id);
    }
  }
  return ids;
}

export const ACTIVE_GLB_GEAR_IDS = collectActiveGlbGearIds();

export function isValidGlbGearId(gearId) {
  return typeof gearId === 'string' && ACTIVE_GLB_GEAR_IDS.has(gearId);
}

export function getArmorSetById(setId) {
  return (setId && ARMOR_SETS_CATALOG[setId]) || null;
}

/**
 * Obtiene una pieza secundaria de forma segura con fallback automático a 'none'.
 * Acepta tanto clave de slot ('helmet') como clave de catálogo ('helmets').
 */
export function getExtraGearPiece(slotOrCatalogKey, gearId) {
  const catalogKey = GEAR_SLOT_SCHEMA[slotOrCatalogKey]?.catalogKey || slotOrCatalogKey;
  const slotMap = EXTRA_GEAR_SLOTS[catalogKey];
  if (!slotMap) return null;
  if (gearId && slotMap[gearId]) return slotMap[gearId];
  return slotMap.none || null;
}

/**
 * Devuelve las piezas dropeables de un set activo en formato [{ slot, id }]
 * para tablas de botín de enemigos élite y jefes finales.
 */
export function getDroppableSetPieces(setId, { includeWeapon = true } = {}) {
  const setDef = getArmorSetById(setId);
  if (!setDef || !setDef.enabled) return [];
  return Object.entries(setDef.pieces)
    .filter(([slot, id]) => Boolean(id) && (includeWeapon || slot !== 'weapon'))
    .map(([slot, id]) => ({ slot, id }));
}

/**
 * Evalúa los sets activos según el equipamiento actual del héroe.
 * Retorna lista de estados por set y totales acumulados de bonificación.
 */
export function evaluateArmorSetBonuses(equipped = {}) {
  const activeSets = [];
  let totalBonusDef = 0;
  let totalWearResistPct = 0;

  for (const setDef of Object.values(ARMOR_SETS_CATALOG)) {
    if (!setDef.enabled) continue;

    let count = 0;
    const armorSlots = ['helmet', 'armor', 'gauntlets', 'legs', 'boots', 'shield'];
    for (const slot of armorSlots) {
      const expectedId = setDef.pieces[slot];
      if (expectedId && equipped[slot] === expectedId) {
        count++;
      }
    }

    if (count === 0) continue;

    const needed = armorSlots.filter((s) => Boolean(setDef.pieces[s])).length;
    let appliedBonus = null;
    for (const tierBonus of setDef.bonuses) {
      if (count >= tierBonus.required) {
        appliedBonus = tierBonus;
      }
    }

    const isFullActive = count >= needed;
    const bonusDef = appliedBonus ? (appliedBonus.bonusDef || 0) : (isFullActive ? setDef.bonusDef : 0);
    const wearResistPct = appliedBonus ? (appliedBonus.wearResistPct || 0) : (isFullActive ? setDef.wearResistPct : 0);

    totalBonusDef += bonusDef;
    totalWearResistPct += wearResistPct;

    activeSets.push({
      id: setDef.id,
      name: setDef.name,
      count,
      needed,
      active: Boolean(appliedBonus) || isFullActive,
      fullActive: isFullActive,
      bonusDef,
      wearResistPct,
      bonusDesc: appliedBonus?.desc || setDef.bonusDesc
    });
  }

  return {
    activeSets,
    totalBonusDef,
    totalWearResistPct
  };
}
