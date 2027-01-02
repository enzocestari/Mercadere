// ============================================================================
// Mercadere — Catálogo de Sets, Equipamiento 3D (.glb) e Índices Numéricos v5.1
// ============================================================================
// Única fuente de verdad orientada a datos, inmutable y con índices O(1):
// - Categorías numéricas fijas (0=Arma, 1=Escudo, 2=Casco, 3=Pecho, 4=Manos,
//   5=Piernas, 6=Botas, 7=Amuleto, 8=Herramienta, 9=Alas, 10=Mascota, 11=Ítem).
// - Sets activos:
//     001 = Guardia de la Llanura (gl, Tier 1)
//     002 = Vanguardia de Hierro  (vh, Tier 1.5)
// - Generador y parser de Código de Instancia estilo MU:
//     <cat>-<idx>-+<plus>-G<gem>[#<uid>]  (ej: "0-002-+8-G1")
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

export const ITEM_CATEGORY_ID = Object.freeze({
  weapon: 0,
  shield: 1,
  helmet: 2,
  armor: 3,
  gauntlets: 4,
  legs: 5,
  boots: 6,
  amulet: 7,
  tool: 8,
  wings: 9,
  pet: 10,
  item: 11
});

export const CATEGORY_ID_TO_SLOT = Object.freeze(
  Object.entries(ITEM_CATEGORY_ID).reduce((acc, [slot, catId]) => {
    acc[catId] = slot;
    return acc;
  }, {})
);

export const GEM_CODE_MAP = Object.freeze({
  none: 0,
  rubi: 1,
  resina_ambar: 2,
  gema_verde: 3,
  esmeralda: 3,
  perla: 4,
  mitril: 5
});

export const GEM_ID_BY_CODE = Object.freeze({
  0: null,
  1: 'rubi',
  2: 'resina_ambar',
  3: 'gema_verde',
  4: 'perla',
  5: 'mitril'
});

export const ARMOR_SET_SLOTS = Object.freeze([
  'helmet',
  'armor',
  'gauntlets',
  'legs',
  'boots',
  'shield'
]);

export const ALL_GEAR_SLOTS = Object.freeze([
  ...ARMOR_SET_SLOTS,
  'weapon'
]);

export const GEAR_SLOT_SCHEMA = Object.freeze({
  helmet: Object.freeze({
    categoryId: ITEM_CATEGORY_ID.helmet,
    catalogKey: 'helmets',
    armorZone: ARMOR_ZONES.HEAD,
    gridSize: Object.freeze([2, 2]),
    emptyName: 'Sin Casco',
    emptyIconKey: 'slot_helmet',
    emptyDesc: 'Cabeza descubierta.'
  }),
  armor: Object.freeze({
    categoryId: ITEM_CATEGORY_ID.armor,
    catalogKey: 'armors',
    armorZone: ARMOR_ZONES.TORSO,
    gridSize: Object.freeze([2, 3]),
    emptyName: 'Sin Pechera',
    emptyIconKey: 'slot_armor',
    emptyDesc: 'Túnica básica de viajero.'
  }),
  gauntlets: Object.freeze({
    categoryId: ITEM_CATEGORY_ID.gauntlets,
    catalogKey: 'gauntlets',
    armorZone: ARMOR_ZONES.ARMS,
    gridSize: Object.freeze([2, 2]),
    emptyName: 'Sin Guantes',
    emptyIconKey: 'slot_gauntlets',
    emptyDesc: 'Antebrazos descubiertos.'
  }),
  legs: Object.freeze({
    categoryId: ITEM_CATEGORY_ID.legs,
    catalogKey: 'legs',
    armorZone: ARMOR_ZONES.LEGS,
    gridSize: Object.freeze([2, 2]),
    emptyName: 'Sin Pantalones',
    emptyIconKey: 'slot_legs',
    emptyDesc: 'Pantalones simples de viajero.'
  }),
  boots: Object.freeze({
    categoryId: ITEM_CATEGORY_ID.boots,
    catalogKey: 'boots',
    armorZone: ARMOR_ZONES.LEGS,
    gridSize: Object.freeze([2, 2]),
    emptyName: 'Sin Botas',
    emptyIconKey: 'slot_boots',
    emptyDesc: 'Calzado básico de viaje.'
  }),
  shield: Object.freeze({
    categoryId: ITEM_CATEGORY_ID.shield,
    catalogKey: 'shields',
    armorZone: ARMOR_ZONES.ARMS,
    gridSize: Object.freeze([2, 3]),
    emptyName: 'Sin Escudo',
    emptyIconKey: 'slot_shield',
    emptyDesc: 'Mano izquierda libre.'
  }),
  weapon: Object.freeze({
    categoryId: ITEM_CATEGORY_ID.weapon,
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
const INSTANCE_CODE_RX = /^(\d{1,2})-(\d{1,3})(?:-\+(\d{1,2}))?(?:-G(\d))?(?:#([A-Za-z0-9_-]+))?$/i;

function nonNegNum(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function clampItemIndex(value, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(999, Math.floor(n));
}

function clampPlus(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(13, Math.floor(n));
}

export function formatItemIndex(itemIndex) {
  return String(clampItemIndex(itemIndex, 0)).padStart(3, '0');
}

export function makeBaseGearCode(categoryId, itemIndex) {
  const cat = Number.isInteger(categoryId) ? categoryId : -1;
  if (cat < 0) return '';
  return `${cat}-${formatItemIndex(itemIndex)}`;
}

export function getGearCategoryId(slotKey) {
  if (typeof slotKey !== 'string') return -1;
  const val = ITEM_CATEGORY_ID[slotKey];
  return typeof val === 'number' ? val : -1;
}

export function getSlotByCategoryId(categoryId) {
  const n = Number(categoryId);
  if (!Number.isInteger(n)) return null;
  return CATEGORY_ID_TO_SLOT[n] || null;
}

export function getGemCode(gemId) {
  if (!gemId || gemId === 'none') return 0;
  const code = GEM_CODE_MAP[gemId];
  return typeof code === 'number' ? code : 0;
}

export function getGemIdByCode(code) {
  const n = Number(code);
  if (!Number.isInteger(n)) return null;
  return GEM_ID_BY_CODE[n] ?? null;
}

function normalizeResist(rawResist) {
  if (!rawResist || typeof rawResist !== 'object') return undefined;
  const clean = {};
  let count = 0;
  for (let i = 0; i < RESIST_KEYS.length; i++) {
    const key = RESIST_KEYS[i];
    const val = nonNegNum(rawResist[key], 0);
    if (val > 0) {
      clean[key] = Math.min(80, Math.round(val));
      count++;
    }
  }
  return count > 0 ? Object.freeze(clean) : undefined;
}

function createEmptySlotEntry(slotKey) {
  const schema = GEAR_SLOT_SCHEMA[slotKey];
  const entry = {
    id: 'none',
    slot: slotKey,
    categoryId: schema.categoryId,
    itemIndex: -1,
    numericId: -1,
    baseCode: '',
    setId: null,
    name: schema.emptyName,
    iconKey: schema.emptyIconKey,
    rarity: GEAR_RARITY.COMMON,
    def: 0,
    bonusHp: 0,
    tier: 0,
    gridSize: schema.gridSize,
    armorZone: schema.armorZone,
    buyable: false,
    priceGold: 0,
    sellPrice: 0,
    hasModel3D: false,
    desc: schema.emptyDesc
  };
  if (slotKey === 'shield') {
    entry.blockPct = 0;
  }
  return Object.freeze(entry);
}

function createGearPiece(slotKey, spec) {
  const schema = GEAR_SLOT_SCHEMA[slotKey];
  if (!schema) {
    throw new Error(`[armorSets] Slot desconocido: "${slotKey}"`);
  }
  if (!spec?.id || !spec?.modelKey || !spec?.name) {
    throw new Error(`[armorSets] La pieza en "${slotKey}" debe declarar id, name y modelKey (.glb).`);
  }

  const priceGold = Math.round(nonNegNum(spec.priceGold, 0));
  const sellPrice =
    spec.sellPrice !== undefined
      ? Math.max(1, Math.round(nonNegNum(spec.sellPrice, 1)))
      : Math.max(1, Math.round(priceGold * SELL_PRICE_RATIO));

  const gridSize =
    Array.isArray(spec.gridSize) && spec.gridSize.length === 2
      ? Object.freeze([Math.max(1, spec.gridSize[0] | 0), Math.max(1, spec.gridSize[1] | 0)])
      : schema.gridSize;

  const itemIndex = clampItemIndex(spec.itemIndex, 1);
  const categoryId = schema.categoryId;
  const baseCode = makeBaseGearCode(categoryId, itemIndex);
  const numericId = categoryId * 1000 + itemIndex;

  const piece = {
    id: spec.id,
    slot: slotKey,
    categoryId,
    itemIndex,
    numericId,
    baseCode,
    setId: spec.setId || null,
    setName: spec.setName || null,
    name: spec.name,
    iconKey: spec.iconKey || spec.id,
    modelKey: spec.modelKey,
    rarity: spec.rarity || GEAR_RARITY.UNCOMMON,
    def: Math.round(nonNegNum(spec.def, 0)),
    bonusHp: Math.round(nonNegNum(spec.bonusHp, 0)),
    tier: Math.max(1, Math.round(nonNegNum(spec.tier, 1))),
    gridSize,
    armorZone: schema.armorZone,
    buyable: Boolean(spec.buyable),
    priceGold,
    sellPrice,
    hasModel3D: true,
    desc: spec.desc || ''
  };

  if (slotKey === 'shield') {
    piece.blockPct = Math.min(75, Math.round(nonNegNum(spec.blockPct, 0)));
  }

  const resist = normalizeResist(spec.resist);
  if (resist) {
    piece.resist = resist;
  }

  return Object.freeze(piece);
}

function buildSlotCatalog(slotKey, specs) {
  const catalog = {
    none: createEmptySlotEntry(slotKey)
  };
  for (let i = 0; i < specs.length; i++) {
    const piece = createGearPiece(slotKey, specs[i]);
    if (catalog[piece.id]) {
      throw new Error(`[armorSets] ID de pieza duplicado en "${slotKey}": "${piece.id}"`);
    }
    catalog[piece.id] = piece;
  }
  return Object.freeze(catalog);
}

function defineArmorSet(spec) {
  if (!spec?.id || !spec?.name || !spec?.pieces) {
    throw new Error('[armorSets] Todo set debe declarar id, name y pieces.');
  }

  const setIndex = clampItemIndex(spec.setIndex, 1);
  const cleanPieces = {};
  let pieceCount = 0;
  let armorPieceCount = 0;

  for (let i = 0; i < ALL_GEAR_SLOTS.length; i++) {
    const slot = ALL_GEAR_SLOTS[i];
    const id = spec.pieces[slot];
    if (typeof id === 'string' && id.trim() && id !== 'none') {
      cleanPieces[slot] = id.trim();
      pieceCount++;
      if (slot !== 'weapon') armorPieceCount++;
    }
  }

  const normalizedBonuses = Array.isArray(spec.bonuses)
    ? spec.bonuses
        .filter((b) => b && nonNegNum(b.required, 0) > 0)
        .map((b) =>
          Object.freeze({
            required: Math.round(nonNegNum(b.required, 1)),
            bonusDef: Math.round(nonNegNum(b.bonusDef, 0)),
            bonusAtk: Math.round(nonNegNum(b.bonusAtk, 0)),
            bonusHp: Math.round(nonNegNum(b.bonusHp, 0)),
            critPct: nonNegNum(b.critPct, 0),
            wearResistPct: Math.round(nonNegNum(b.wearResistPct, 0)),
            desc: b.desc || ''
          })
        )
        .sort((a, b) => a.required - b.required)
    : [];

  const fullBonus = normalizedBonuses[normalizedBonuses.length - 1] || null;

  return Object.freeze({
    id: spec.id,
    setIndex,
    prefix: spec.prefix || null,
    name: spec.name,
    rarity: spec.rarity || GEAR_RARITY.UNCOMMON,
    tier: Math.max(1, Math.round(nonNegNum(spec.tier, 1))),
    origin: spec.origin || '',
    visualDesc: spec.visualDesc || '',
    modelsDir: spec.modelsDir || null,
    iconsDir: spec.iconsDir || null,
    bonusDesc: spec.bonusDesc || fullBonus?.desc || '',
    bonusDef: Math.round(nonNegNum(spec.bonusDef ?? fullBonus?.bonusDef, 0)),
    wearResistPct: Math.round(nonNegNum(spec.wearResistPct ?? fullBonus?.wearResistPct, 0)),
    totalDef: Math.round(nonNegNum(spec.totalDef, 0)),
    totalHp: Math.round(nonNegNum(spec.totalHp, 0)),
    weaponAtk: Math.round(nonNegNum(spec.weaponAtk, 0)),
    priceGold: Math.round(nonNegNum(spec.priceGold, 0)),
    weaponDropActive: spec.weaponDropActive !== false,
    enabled: spec.enabled !== false,
    pieceCount,
    armorPieceCount,
    bonuses: Object.freeze(normalizedBonuses),
    pieces: Object.freeze(cleanPieces)
  });
}

// ============================================================================
// 1. CATÁLOGO DE SETS ACTIVOS (100% RESPALDADOS POR MODELOS .GLB)
// ============================================================================

export const ARMOR_SETS_CATALOG = Object.freeze({
  set_guardia_llanura: defineArmorSet({
    id: 'set_guardia_llanura',
    setIndex: 1,
    prefix: 'gl',
    name: 'Guardia de la Llanura',
    rarity: GEAR_RARITY.UNCOMMON,
    tier: 1,
    origin: 'Colinas de Bruma Roja',
    visualDesc: 'Cuero curtido marrón oscuro reforzado con hierro opaco remachado.',
    modelsDir: './assets/models/sets/guardia_llanura',
    iconsDir: './assets/icons/sets/guardia_llanura',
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
  }),

  set_vanguardia_hierro: defineArmorSet({
    id: 'set_vanguardia_hierro',
    setIndex: 2,
    prefix: 'vh',
    name: 'Vanguardia de Hierro',
    rarity: GEAR_RARITY.RARE,
    tier: 2,
    origin: 'Bastión del Yunque',
    visualDesc: 'Placas de hierro forjado y remachado sobre cuero templado con grebas altas y rodela de roble.',
    modelsDir: './assets/models/sets/vanguardia_hierro',
    iconsDir: './assets/icons/sets/vanguardia_hierro',
    bonusDesc: '+8 DEF, +35 HP y +14% resistencia al desgaste',
    bonusDef: 8,
    wearResistPct: 14,
    totalDef: 36,
    totalHp: 126,
    weaponAtk: 21,
    priceGold: 540,
    weaponDropActive: true,
    enabled: true,
    bonuses: [
      { required: 3, bonusDef: 4, bonusHp: 15, wearResistPct: 6, desc: '+4 DEF, +15 HP y +6% resistencia al desgaste' },
      { required: 6, bonusDef: 8, bonusHp: 35, wearResistPct: 14, desc: '+8 DEF, +35 HP y +14% resistencia al desgaste' }
    ],
    pieces: {
      helmet: 'vh_helmet',
      armor: 'vh_chest',
      gauntlets: 'vh_gauntlets',
      legs: 'vh_legs',
      boots: 'vh_boots',
      shield: 'vh_shield',
      weapon: 'vh_sword'
    }
  })
});

// ============================================================================
// 2. PIEZAS SUELTAS (SIN SET) INDEXADAS POR CATEGORÍA NUMÉRICA
// ============================================================================

export const STANDALONE_GEAR_INDEX = Object.freeze([
  Object.freeze({ slot: 'weapon', id: 'lanza_primitiva', itemIndex: 0 })
]);

// ============================================================================
// 3. RANURAS DE ARMADURA SECUNDARIA (SOLO PIEZAS CON MODELO 3D .GLB)
// ============================================================================

export const EXTRA_GEAR_SLOTS = Object.freeze({
  helmets: buildSlotCatalog('helmet', [
    {
      id: 'gl_helmet',
      itemIndex: 1,
      setId: 'set_guardia_llanura',
      setName: 'Guardia de la Llanura',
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
    },
    {
      id: 'vh_helmet',
      itemIndex: 2,
      setId: 'set_vanguardia_hierro',
      setName: 'Vanguardia de Hierro',
      name: 'Casco Vanguardia de Hierro',
      iconKey: 'vh_helmet',
      modelKey: 'vh_helmet',
      rarity: GEAR_RARITY.RARE,
      def: 7,
      bonusHp: 22,
      tier: 2,
      priceGold: 175,
      sellPrice: 77,
      resist: { pierce: 7, fire: 6 },
      desc: 'Yelmo abierto de hierro forjado con protector nasal recto y carrilleras de cuero.'
    }
  ]),

  gauntlets: buildSlotCatalog('gauntlets', [
    {
      id: 'gl_gauntlets',
      itemIndex: 1,
      setId: 'set_guardia_llanura',
      setName: 'Guardia de la Llanura',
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
    },
    {
      id: 'vh_gauntlets',
      itemIndex: 2,
      setId: 'set_vanguardia_hierro',
      setName: 'Vanguardia de Hierro',
      name: 'Guanteletes Vanguardia de Hierro',
      iconKey: 'vh_gauntlets',
      modelKey: 'vh_gauntlets',
      rarity: GEAR_RARITY.RARE,
      def: 5,
      bonusHp: 16,
      tier: 2,
      priceGold: 155,
      sellPrice: 68,
      resist: { pierce: 6, cold: 4 },
      desc: 'Guantes pesados de cuero cosido con placas de hierro remachado en los nudillos.'
    }
  ]),

  legs: buildSlotCatalog('legs', [
    {
      id: 'gl_legs',
      itemIndex: 1,
      setId: 'set_guardia_llanura',
      setName: 'Guardia de la Llanura',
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
    },
    {
      id: 'vh_legs',
      itemIndex: 2,
      setId: 'set_vanguardia_hierro',
      setName: 'Vanguardia de Hierro',
      name: 'Quijotes Vanguardia de Hierro',
      iconKey: 'vh_legs',
      modelKey: 'vh_legs',
      rarity: GEAR_RARITY.RARE,
      def: 6,
      bonusHp: 22,
      tier: 2,
      priceGold: 170,
      sellPrice: 75,
      resist: { pierce: 7, cold: 6 },
      desc: 'Calzas de lino grueso protegidas por un faldón de tiras de cuero remachado.'
    }
  ]),

  boots: buildSlotCatalog('boots', [
    {
      id: 'gl_boots',
      itemIndex: 1,
      setId: 'set_guardia_llanura',
      setName: 'Guardia de la Llanura',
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
    },
    {
      id: 'vh_boots',
      itemIndex: 2,
      setId: 'set_vanguardia_hierro',
      setName: 'Vanguardia de Hierro',
      name: 'Botas Vanguardia de Hierro',
      iconKey: 'vh_boots',
      modelKey: 'vh_boots',
      rarity: GEAR_RARITY.RARE,
      def: 4,
      bonusHp: 16,
      tier: 2,
      priceGold: 145,
      sellPrice: 64,
      resist: { cold: 7, pierce: 4 },
      desc: 'Grebas altas de hierro bruñido sujetas con hebillas sobre botas de suela claveteada.'
    }
  ]),

  shields: buildSlotCatalog('shield', [
    {
      id: 'gl_shield',
      itemIndex: 1,
      setId: 'set_guardia_llanura',
      setName: 'Guardia de la Llanura',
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
    },
    {
      id: 'vh_shield',
      itemIndex: 2,
      setId: 'set_vanguardia_hierro',
      setName: 'Vanguardia de Hierro',
      name: 'Rodela de Vanguardia',
      iconKey: 'vh_shield',
      modelKey: 'vh_shield',
      rarity: GEAR_RARITY.RARE,
      def: 5,
      bonusHp: 18,
      blockPct: 18,
      tier: 2,
      priceGold: 195,
      sellPrice: 86,
      resist: { pierce: 8, fire: 6 },
      desc: 'Rodela redonda de tablones de roble con aro de hierro golpeado y umbo central (+18% Bloqueo).'
    }
  ])
});

// ============================================================================
// 4. REGISTRO NUMÉRICO O(1) Y SISTEMA DE CÓDIGOS DE INSTANCIA (ESTILO MU)
// ============================================================================

export const ENABLED_ARMOR_SETS = Object.freeze(
  Object.values(ARMOR_SETS_CATALOG).filter((setDef) => setDef.enabled)
);

const PIECE_ID_TO_SET = Object.create(null);
const NUMERIC_BY_SLOT_ID = Object.create(null);
const NUMERIC_BY_PIECE_ID = Object.create(null);
const NUMERIC_BY_BASE_CODE = Object.create(null);

export function registerGearNumericEntry(slotKey, pieceId, itemIndex, extra = null) {
  const categoryId = getGearCategoryId(slotKey);
  if (categoryId < 0 || !pieceId || pieceId === 'none') return null;

  const idx = clampItemIndex(itemIndex, 0);
  const baseCode = makeBaseGearCode(categoryId, idx);
  const slotIdKey = `${slotKey}:${pieceId}`;

  const existingByCode = NUMERIC_BY_BASE_CODE[baseCode];
  if (existingByCode && (existingByCode.slot !== slotKey || existingByCode.id !== pieceId)) {
    throw new Error(
      `[armorSets] Colisión de código numérico ${baseCode}: "${existingByCode.id}" vs "${pieceId}"`
    );
  }

  const record = Object.freeze({
    slot: slotKey,
    id: pieceId,
    categoryId,
    itemIndex: idx,
    numericId: categoryId * 1000 + idx,
    baseCode,
    setId: extra?.setId || null
  });

  NUMERIC_BY_SLOT_ID[slotIdKey] = record;
  if (!NUMERIC_BY_PIECE_ID[pieceId]) {
    NUMERIC_BY_PIECE_ID[pieceId] = record;
  }
  NUMERIC_BY_BASE_CODE[baseCode] = record;
  return record;
}

function buildRegistries() {
  const ids = new Set(['none']);

  for (let i = 0; i < STANDALONE_GEAR_INDEX.length; i++) {
    const entry = STANDALONE_GEAR_INDEX[i];
    ids.add(entry.id);
    registerGearNumericEntry(entry.slot, entry.id, entry.itemIndex);
  }

  for (let i = 0; i < ENABLED_ARMOR_SETS.length; i++) {
    const setDef = ENABLED_ARMOR_SETS[i];
    for (let s = 0; s < ALL_GEAR_SLOTS.length; s++) {
      const slot = ALL_GEAR_SLOTS[s];
      const pieceId = setDef.pieces[slot];
      if (!pieceId) continue;
      ids.add(pieceId);
      PIECE_ID_TO_SET[pieceId] = setDef;
      registerGearNumericEntry(slot, pieceId, setDef.setIndex, { setId: setDef.id });
    }
  }

  for (const slotMap of Object.values(EXTRA_GEAR_SLOTS)) {
    for (const [id, piece] of Object.entries(slotMap)) {
      if (id === 'none') continue;
      if (piece?.hasModel3D) ids.add(id);
      if (!NUMERIC_BY_SLOT_ID[`${piece.slot}:${id}`]) {
        registerGearNumericEntry(piece.slot, id, piece.itemIndex, { setId: piece.setId });
      }
    }
  }

  return ids;
}

export const ACTIVE_GLB_GEAR_IDS = buildRegistries();

export function getGearNumericMeta(slotOrPieceId, maybePieceId = null) {
  if (!slotOrPieceId) return null;
  if (maybePieceId) {
    return NUMERIC_BY_SLOT_ID[`${slotOrPieceId}:${maybePieceId}`] || null;
  }
  return NUMERIC_BY_PIECE_ID[slotOrPieceId] || null;
}

export function formatGearInstanceCode(spec, { includeUid = false } = {}) {
  if (!spec) return '';
  const slot = spec.slot || spec.kind || null;
  const id = spec.id || null;
  const meta = slot && id ? getGearNumericMeta(slot, id) : getGearNumericMeta(id);
  if (!meta) return '';

  const plus = clampPlus(spec.refinePlus);
  const gemCode = meta.slot === 'weapon' ? getGemCode(spec.gemId) : 0;
  const core = `${meta.baseCode}-+${plus}-G${gemCode}`;
  return includeUid && spec.uid ? `${core}#${spec.uid}` : core;
}

export function parseGearInstanceCode(code) {
  if (typeof code !== 'string') return null;
  const match = INSTANCE_CODE_RX.exec(code.trim());
  if (!match) return null;

  const categoryId = Number(match[1]);
  const itemIndex = clampItemIndex(match[2], 0);
  const refinePlus = clampPlus(match[3] ?? 0);
  const gemCode = Math.max(0, Math.min(9, Number(match[4] ?? 0) || 0));
  const uid = match[5] || null;

  const baseCode = makeBaseGearCode(categoryId, itemIndex);
  const reg = NUMERIC_BY_BASE_CODE[baseCode] || null;
  const slot = reg?.slot || getSlotByCategoryId(categoryId);
  const gemId = slot === 'weapon' ? getGemIdByCode(gemCode) : null;

  return {
    categoryId,
    slot,
    itemIndex,
    numericId: categoryId * 1000 + itemIndex,
    id: reg?.id || null,
    setId: reg?.setId || null,
    refinePlus,
    gemCode: slot === 'weapon' ? gemCode : 0,
    gemId,
    uid,
    baseCode,
    instanceCode: `${baseCode}-+${refinePlus}-G${slot === 'weapon' ? gemCode : 0}`
  };
}

export function resolveGearByCode(code) {
  const parsed = parseGearInstanceCode(code);
  return parsed && parsed.id ? parsed : null;
}

export function getAllGearRegistryEntries(categoryId = null) {
  const list = Object.values(NUMERIC_BY_BASE_CODE);
  const filtered =
    categoryId === null || categoryId === undefined
      ? list
      : list.filter((entry) => entry.categoryId === Number(categoryId));
  return filtered.sort((a, b) => a.numericId - b.numericId);
}

// ============================================================================
// 5. HELPERS DE CONSULTA Y EVALUADOR DE BONOS DE SET (ZERO-GC)
// ============================================================================

export function isValidGlbGearId(gearId) {
  return typeof gearId === 'string' && ACTIVE_GLB_GEAR_IDS.has(gearId);
}

export function getGearSlotSchema(slotKey) {
  return (slotKey && GEAR_SLOT_SCHEMA[slotKey]) || null;
}

export function getAllEnabledArmorSets() {
  return ENABLED_ARMOR_SETS;
}

export function getArmorSetById(setId) {
  return (setId && ARMOR_SETS_CATALOG[setId]) || null;
}

export function getArmorSetByPieceId(pieceId) {
  return (typeof pieceId === 'string' && PIECE_ID_TO_SET[pieceId]) || null;
}

export function getExtraGearPiece(slotOrCatalogKey, gearId) {
  const catalogKey = GEAR_SLOT_SCHEMA[slotOrCatalogKey]?.catalogKey || slotOrCatalogKey;
  const slotMap = EXTRA_GEAR_SLOTS[catalogKey];
  if (!slotMap) return null;
  if (gearId && slotMap[gearId]) return slotMap[gearId];
  return slotMap.none || null;
}

export function getDroppableSetPieces(setId, { includeWeapon = true } = {}) {
  const setDef = getArmorSetById(setId);
  if (!setDef || !setDef.enabled) return [];

  const allowWeapon = includeWeapon && setDef.weaponDropActive;
  const result = [];
  for (let i = 0; i < ALL_GEAR_SLOTS.length; i++) {
    const slot = ALL_GEAR_SLOTS[i];
    const id = setDef.pieces[slot];
    if (id && (allowWeapon || slot !== 'weapon')) {
      result.push({ slot, id });
    }
  }
  return result;
}

export function evaluateArmorSetBonuses(equipped = null) {
  const activeSets = [];
  let totalBonusDef = 0;
  let totalBonusAtk = 0;
  let totalBonusHp = 0;
  let totalBonusCritPct = 0;
  let totalWearResistPct = 0;

  if (!equipped || typeof equipped !== 'object') {
    return {
      activeSets,
      totalBonusDef,
      totalBonusAtk,
      totalBonusHp,
      totalBonusCritPct,
      totalWearResistPct
    };
  }

  for (let i = 0; i < ENABLED_ARMOR_SETS.length; i++) {
    const setDef = ENABLED_ARMOR_SETS[i];
    let count = 0;

    for (let s = 0; s < ARMOR_SET_SLOTS.length; s++) {
      const slot = ARMOR_SET_SLOTS[s];
      const expectedId = setDef.pieces[slot];
      if (expectedId && equipped[slot] === expectedId) {
        count++;
      }
    }

    if (count === 0) continue;

    const needed = setDef.armorPieceCount;
    let appliedBonus = null;
    let nextBonus = null;

    for (let b = 0; b < setDef.bonuses.length; b++) {
      const tierBonus = setDef.bonuses[b];
      if (count >= tierBonus.required) {
        appliedBonus = tierBonus;
      } else if (!nextBonus) {
        nextBonus = tierBonus;
      }
    }

    const isFullActive = needed > 0 && count >= needed;
    const bonusDef = appliedBonus ? appliedBonus.bonusDef : isFullActive ? setDef.bonusDef : 0;
    const bonusAtk = appliedBonus ? appliedBonus.bonusAtk : 0;
    const bonusHp = appliedBonus ? appliedBonus.bonusHp : 0;
    const bonusCritPct = appliedBonus ? appliedBonus.critPct : 0;
    const wearResistPct = appliedBonus
      ? appliedBonus.wearResistPct
      : isFullActive
        ? setDef.wearResistPct
        : 0;

    totalBonusDef += bonusDef;
    totalBonusAtk += bonusAtk;
    totalBonusHp += bonusHp;
    totalBonusCritPct += bonusCritPct;
    totalWearResistPct += wearResistPct;

    activeSets.push({
      id: setDef.id,
      setIndex: setDef.setIndex,
      name: setDef.name,
      count,
      needed,
      active: Boolean(appliedBonus) || isFullActive,
      fullActive: isFullActive,
      bonusDef,
      bonusAtk,
      bonusHp,
      bonusCritPct,
      wearResistPct,
      bonusDesc: appliedBonus?.desc || setDef.bonusDesc,
      nextBonus
    });
  }

  return {
    activeSets,
    totalBonusDef,
    totalBonusAtk,
    totalBonusHp,
    totalBonusCritPct,
    totalWearResistPct
  };
}
