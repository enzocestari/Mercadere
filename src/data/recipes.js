// ============================================================================
// Mercadere — Catálogo Maestro de Recetas de Crafteo y Fundición
// ============================================================================
// - Herramientas: únicamente creación en Nv.1 (Pico, Hacha, Pala y Caña).
//   Las mejoras Nv.2 -> Nv.6 se realizan exclusivamente en el Herrero.
// - Equipo: únicamente piezas con modelo 3D .glb activo + reliquias.
// - Recetas de Jefes: marcadas con `requiresScroll: true` y vinculadas 1:1
//   con su pergamino dropeable (`scrollItemId`) en `src/data/items.js`.
// ============================================================================

export const RECIPE_CATEGORIES = Object.freeze({
  TOOL: 'tool',
  BUILDING: 'building',
  REFINED: 'refined',
  GEAR: 'gear',
  CONSUMABLE: 'consumable',
  LUXURY: 'luxury'
});

/**
 * Fábrica validada que garantiza estructura consistente en todas las recetas.
 */
function defineRecipe(spec) {
  if (!spec?.id || !spec?.name || !spec?.output) {
    throw new Error(`[recipes] Receta inválida: falta id, name u output.`);
  }
  if (!Array.isArray(spec.inputs) || spec.inputs.length === 0) {
    throw new Error(`[recipes] La receta "${spec.id}" debe declarar al menos un ingrediente.`);
  }

  return {
    id: spec.id,
    category: spec.category || RECIPE_CATEGORIES.REFINED,
    rarity: spec.rarity || 'common',
    name: spec.name,
    iconKey: spec.iconKey || spec.output.id,
    desc: spec.desc || '',
    inputs: spec.inputs.map((inp) => ({
      id: inp.id,
      qty: Math.max(1, Math.round(Number(inp.qty) || 1))
    })),
    output: { ...spec.output },
    goldCost: Math.max(0, Math.round(Number(spec.goldCost) || 0)),
    reqWorkbench: Math.max(0, Math.round(Number(spec.reqWorkbench) || 0)),
    requiresScroll: Boolean(spec.requiresScroll),
    scrollItemId: spec.scrollItemId || null,
    xp: Math.max(0, Math.round(Number(spec.xp) || 10))
  };
}

export const RECIPES_DATA = [
  // ==========================================================================
  // 1. HERRAMIENTAS DE CINTURÓN (SOLO CREACIÓN EN NV.1 CON MATERIALES)
  // ==========================================================================
  defineRecipe({
    id: 'craft_pickaxe_prim',
    category: RECIPE_CATEGORIES.TOOL,
    rarity: 'common',
    name: 'Pico Primitivo (Nv.1)',
    iconKey: 'tool_pickaxe',
    desc: 'Herramienta para minar en cuevas y vetas. Mejóralo en el Herrero.',
    inputs: [{ id: 'piedra', qty: 2 }, { id: 'roble', qty: 3 }],
    output: { type: 'tool', id: 'pickaxe', level: 1 },
    goldCost: 0,
    xp: 18
  }),
  defineRecipe({
    id: 'craft_axe_prim',
    category: RECIPE_CATEGORIES.TOOL,
    rarity: 'common',
    name: 'Hacha Primitiva (Nv.1)',
    iconKey: 'tool_axe',
    desc: 'Herramienta para talar bosques. Mejórala en el Herrero.',
    inputs: [{ id: 'piedra', qty: 2 }, { id: 'roble', qty: 3 }],
    output: { type: 'tool', id: 'axe', level: 1 },
    goldCost: 0,
    xp: 18
  }),
  defineRecipe({
    id: 'craft_hoe_prim',
    category: RECIPE_CATEGORIES.TOOL,
    rarity: 'common',
    name: 'Pala Primitiva (Nv.1)',
    iconKey: 'tool_hoe',
    desc: 'Herramienta para plantar y cosechar en tu Isla Privada. Mejórala en el Herrero.',
    inputs: [{ id: 'piedra', qty: 2 }, { id: 'roble', qty: 3 }],
    output: { type: 'tool', id: 'hoe', level: 1 },
    goldCost: 0,
    xp: 18
  }),
  defineRecipe({
    id: 'craft_rod_prim',
    category: RECIPE_CATEGORIES.TOOL,
    rarity: 'common',
    name: 'Caña de Pescar (Nv.1)',
    iconKey: 'tool_rod',
    desc: 'Herramienta para pescar en zonas costeras. Mejórala en el Herrero.',
    inputs: [{ id: 'roble', qty: 3 }, { id: 'trigo', qty: 1 }],
    output: { type: 'tool', id: 'rod', level: 1 },
    goldCost: 0,
    xp: 18
  }),

  // ==========================================================================
  // 2. ESTACIONES Y EDIFICIOS COLOCABLES (SOLO ISLA PRIVADA)
  // ==========================================================================
  defineRecipe({
    id: 'craft_kit_workbench',
    category: RECIPE_CATEGORIES.BUILDING,
    rarity: 'common',
    name: 'Mesa de Crafteo',
    iconKey: 'workbench',
    desc: 'Colócala en tu Isla Privada para fabricar objetos y mejorar baúles.',
    inputs: [{ id: 'roble', qty: 4 }, { id: 'piedra', qty: 2 }],
    output: { type: 'item', id: 'kit_workbench', qty: 1 },
    goldCost: 0,
    xp: 20
  }),
  defineRecipe({
    id: 'craft_kit_build_table',
    category: RECIPE_CATEGORIES.BUILDING,
    rarity: 'common',
    name: 'Mesa de Construcción',
    iconKey: 'build_temple',
    desc: 'Colócala en tu Isla Privada para construir estaciones y edificios únicos.',
    inputs: [{ id: 'roble', qty: 5 }, { id: 'piedra', qty: 3 }],
    output: { type: 'item', id: 'kit_build_table', qty: 1 },
    goldCost: 0,
    xp: 24
  }),
  defineRecipe({
    id: 'craft_kit_furnace',
    category: RECIPE_CATEGORIES.BUILDING,
    rarity: 'uncommon',
    name: 'Horno de Fundición',
    iconKey: 'furnace',
    desc: 'Colócalo en tu Isla Privada para fundir minerales y crear lingotes.',
    inputs: [{ id: 'piedra', qty: 5 }, { id: 'carbon', qty: 2 }],
    output: { type: 'item', id: 'kit_furnace', qty: 1 },
    goldCost: 0,
    xp: 28
  }),
  defineRecipe({
    id: 'craft_kit_chest',
    category: RECIPE_CATEGORIES.BUILDING,
    rarity: 'common',
    name: 'Baúl de Almacenamiento',
    iconKey: 'storage_chest',
    desc: 'Baúl Nv.1 (18 ranuras). Mejóralo en la Mesa de Trabajo con 4 de madera.',
    inputs: [{ id: 'roble', qty: 4 }, { id: 'cobre', qty: 1 }],
    output: { type: 'item', id: 'kit_storage_chest', qty: 1 },
    goldCost: 0,
    xp: 22
  }),
  defineRecipe({
    id: 'craft_kit_farm',
    category: RECIPE_CATEGORIES.BUILDING,
    rarity: 'common',
    name: 'Parcela de Granja',
    iconKey: 'farm_terrace',
    desc: 'Parcela fértil para sembrar con tu Pala en tu Isla Privada.',
    inputs: [{ id: 'roble', qty: 2 }, { id: 'piedra', qty: 1 }],
    output: { type: 'item', id: 'kit_farm_terrace', qty: 1 },
    goldCost: 0,
    xp: 16
  }),
  defineRecipe({
    id: 'craft_kit_stone_cottage',
    category: RECIPE_CATEGORIES.BUILDING,
    rarity: 'common',
    name: 'Casita de Piedra',
    iconKey: 'refuge_house',
    desc: 'Casita con cama para descansar al 100% HP/EN en tu Isla Privada.',
    inputs: [{ id: 'piedra', qty: 50 }],
    output: { type: 'item', id: 'kit_stone_cottage', qty: 1 },
    goldCost: 0,
    xp: 45
  }),
  defineRecipe({
    id: 'craft_kit_house',
    category: RECIPE_CATEGORIES.BUILDING,
    rarity: 'uncommon',
    name: 'Refugio Personal',
    iconKey: 'refuge_house',
    desc: 'Descanso gratis al 100% HP/EN y +20 Energía máx. en tu Isla Privada.',
    inputs: [{ id: 'roble', qty: 6 }, { id: 'piedra', qty: 4 }],
    output: { type: 'item', id: 'kit_refuge_house', qty: 1 },
    goldCost: 0,
    xp: 38
  }),

  // ==========================================================================
  // 3. REFINADO Y FUNDICIÓN
  // ==========================================================================
  defineRecipe({
    id: 'craft_tablon',
    category: RECIPE_CATEGORIES.REFINED,
    rarity: 'common',
    name: 'Tablón Labrado',
    iconKey: 'tablon_noble',
    desc: 'Madera cepillada para arquitectura, astilleros y equipo.',
    inputs: [{ id: 'roble', qty: 2 }],
    output: { type: 'item', id: 'tablon_noble', qty: 1 },
    goldCost: 0,
    xp: 12
  }),
  defineRecipe({
    id: 'craft_marmol',
    category: RECIPE_CATEGORIES.REFINED,
    rarity: 'common',
    name: 'Bloque de Mármol',
    iconKey: 'bloque_marmol',
    desc: 'Caliza tallada para templos, almacenes y estatuas.',
    inputs: [{ id: 'piedra', qty: 2 }],
    output: { type: 'item', id: 'bloque_marmol', qty: 1 },
    goldCost: 0,
    xp: 14
  }),
  defineRecipe({
    id: 'craft_cuero',
    category: RECIPE_CATEGORIES.REFINED,
    rarity: 'uncommon',
    name: 'Cuero Curtido',
    iconKey: 'cuero_curtido',
    desc: 'Piel curtida con remaches para armaduras y bolsas.',
    inputs: [{ id: 'piel_jabali', qty: 2 }],
    output: { type: 'item', id: 'cuero_curtido', qty: 1 },
    goldCost: 0,
    xp: 16
  }),
  defineRecipe({
    id: 'craft_bronce',
    category: RECIPE_CATEGORIES.REFINED,
    rarity: 'uncommon',
    name: 'Lingote de Bronce',
    iconKey: 'lingote_bronce',
    desc: 'Aleación helénica clásica fundida en crisol.',
    inputs: [{ id: 'cobre', qty: 2 }, { id: 'piedra', qty: 1 }],
    output: { type: 'item', id: 'lingote_bronce', qty: 1 },
    goldCost: 0,
    xp: 18
  }),
  defineRecipe({
    id: 'craft_hierro',
    category: RECIPE_CATEGORIES.REFINED,
    rarity: 'uncommon',
    name: 'Lingote de Hierro',
    iconKey: 'lingote_hierro',
    desc: 'Hierro puro fundido en horno o forja.',
    inputs: [{ id: 'hierro', qty: 2 }, { id: 'carbon', qty: 1 }],
    output: { type: 'item', id: 'lingote_hierro', qty: 1 },
    goldCost: 0,
    reqWorkbench: 1,
    xp: 22
  }),
  defineRecipe({
    id: 'craft_acero',
    category: RECIPE_CATEGORIES.REFINED,
    rarity: 'rare',
    name: 'Lingote de Acero',
    iconKey: 'lingote_acero',
    desc: 'Lingotes de hierro templados con carbón de fragua.',
    inputs: [{ id: 'lingote_hierro', qty: 2 }, { id: 'carbon', qty: 1 }],
    output: { type: 'item', id: 'lingote_acero', qty: 1 },
    goldCost: 10,
    reqWorkbench: 2,
    xp: 28
  }),
  defineRecipe({
    id: 'craft_oro',
    category: RECIPE_CATEGORIES.REFINED,
    rarity: 'epic',
    name: 'Lingote de Oro Real',
    iconKey: 'lingote_oro',
    desc: 'Oro puro refinado para joyas imperiales y amuletos.',
    inputs: [{ id: 'oro_mineral', qty: 2 }, { id: 'carbon', qty: 1 }],
    output: { type: 'item', id: 'lingote_oro', qty: 1 },
    goldCost: 15,
    reqWorkbench: 2,
    xp: 36
  }),
  defineRecipe({
    id: 'smelt_oricalco',
    category: RECIPE_CATEGORIES.REFINED,
    rarity: 'mythic',
    name: 'Lingote de Oricalco',
    iconKey: 'lingote_oricalco',
    desc: 'Metal legendario forjado con cristal celeste y oro. Requiere pergamino de Jefe.',
    inputs: [{ id: 'mitril', qty: 2 }, { id: 'lingote_oro', qty: 1 }],
    output: { type: 'item', id: 'lingote_oricalco', qty: 1 },
    goldCost: 30,
    reqWorkbench: 3,
    requiresScroll: true,
    scrollItemId: 'receta_lingote_oricalco',
    xp: 55
  }),

  // ==========================================================================
  // 4. EQUIPO 3D (.GLB): SET GUARDIA DE LA LLANURA + RELIQUIAS
  // ==========================================================================
  defineRecipe({
    id: 'craft_gl_gauntlets',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'uncommon',
    name: 'Guanteletes Guardia de la Llanura',
    iconKey: 'gl_gauntlets',
    desc: 'Set Guardia de la Llanura (+4 DEF · +10 HP).',
    inputs: [{ id: 'cobre', qty: 2 }, { id: 'piel_jabali', qty: 1 }],
    output: { type: 'gauntlets', id: 'gl_gauntlets' },
    goldCost: 30,
    xp: 24
  }),
  defineRecipe({
    id: 'craft_gl_legs',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'uncommon',
    name: 'Quijotes Guardia de la Llanura',
    iconKey: 'gl_legs',
    desc: 'Set Guardia de la Llanura (+5 DEF · +15 HP).',
    inputs: [{ id: 'cobre', qty: 2 }, { id: 'piel_jabali', qty: 2 }],
    output: { type: 'legs', id: 'gl_legs' },
    goldCost: 40,
    xp: 30
  }),
  defineRecipe({
    id: 'craft_gl_boots',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'uncommon',
    name: 'Botas Guardia de la Llanura',
    iconKey: 'gl_boots',
    desc: 'Set Guardia de la Llanura (+3 DEF · +10 HP).',
    inputs: [{ id: 'piel_jabali', qty: 2 }, { id: 'piedra', qty: 2 }],
    output: { type: 'boots', id: 'gl_boots' },
    goldCost: 25,
    xp: 22
  }),
  defineRecipe({
    id: 'craft_gl_helmet',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'uncommon',
    name: 'Casco Guardia de la Llanura',
    iconKey: 'gl_helmet',
    desc: 'Set Guardia de la Llanura (+5 DEF · +15 HP). Requiere pergamino de Jefe.',
    inputs: [{ id: 'piedra', qty: 2 }, { id: 'cobre', qty: 2 }, { id: 'piel_jabali', qty: 1 }],
    output: { type: 'helmet', id: 'gl_helmet' },
    goldCost: 35,
    requiresScroll: true,
    scrollItemId: 'receta_casco_llanura',
    xp: 28
  }),
  defineRecipe({
    id: 'craft_gl_chest',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'uncommon',
    name: 'Coraza Guardia de la Llanura',
    iconKey: 'gl_chest',
    desc: 'Set Guardia de la Llanura (+8 DEF · +25 HP). Requiere pergamino de Jefe.',
    inputs: [{ id: 'cobre', qty: 3 }, { id: 'piel_jabali', qty: 2 }, { id: 'roble', qty: 2 }],
    output: { type: 'armor', id: 'gl_chest' },
    goldCost: 60,
    requiresScroll: true,
    scrollItemId: 'receta_coraza_llanura',
    xp: 40
  }),
  defineRecipe({
    id: 'craft_gl_shield',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'uncommon',
    name: 'Escudo Guardia de la Llanura',
    iconKey: 'gl_shield',
    desc: 'Set Guardia de la Llanura (+4 DEF · +12 HP · +14% Bloqueo). Requiere pergamino de Jefe.',
    inputs: [{ id: 'roble', qty: 4 }, { id: 'cobre', qty: 2 }],
    output: { type: 'shield', id: 'gl_shield' },
    goldCost: 45,
    requiresScroll: true,
    scrollItemId: 'receta_escudo_llanura',
    xp: 32
  }),
  defineRecipe({
    id: 'craft_gl_mace',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'uncommon',
    name: 'Maza Guardia de la Llanura',
    iconKey: 'gl_mace',
    desc: 'Arma del Set Guardia de la Llanura (+15 ATK · 10% Crít). Requiere pergamino de Jefe.',
    inputs: [{ id: 'roble', qty: 3 }, { id: 'cobre', qty: 3 }, { id: 'piedra', qty: 2 }],
    output: { type: 'weapon', id: 'gl_mace' },
    goldCost: 55,
    requiresScroll: true,
    scrollItemId: 'receta_maza_llanura',
    xp: 38
  }),

  // Reliquias y Amuletos
  defineRecipe({
    id: 'craft_amuleto_colmillo',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'uncommon',
    name: 'Amuleto de Colmillo',
    iconKey: 'amuleto_colmillo',
    desc: 'Reliquia: +6 ATK, +2 DEF, +20 HP Máx.',
    inputs: [{ id: 'colmillo_jabali', qty: 2 }, { id: 'resina_ambar', qty: 1 }],
    output: { type: 'amulet', id: 'amuleto_colmillo' },
    goldCost: 35,
    xp: 40
  }),
  defineRecipe({
    id: 'craft_sello_mercader',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'rare',
    name: 'Sello de Hermes',
    iconKey: 'sello_mercader',
    desc: 'Reliquia: +12% precios de venta en todos los mercados + defensa.',
    inputs: [{ id: 'lingote_oro', qty: 1 }, { id: 'plata', qty: 2 }],
    output: { type: 'amulet', id: 'sello_mercader' },
    goldCost: 90,
    xp: 70
  }),
  defineRecipe({
    id: 'craft_anillo_rubi',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'epic',
    name: 'Anillo de Rubí Volcánico',
    iconKey: 'anillo_rubi',
    desc: 'Reliquia: +14 ATK, +5 DEF, +45 HP y +6% comercio.',
    inputs: [{ id: 'lingote_oro', qty: 1 }, { id: 'rubi', qty: 1 }, { id: 'cuerno_satiro', qty: 1 }],
    output: { type: 'amulet', id: 'anillo_rubi' },
    goldCost: 165,
    xp: 110
  }),
  defineRecipe({
    id: 'craft_talisman_titan',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'mythic',
    name: 'Talismán del Olimpo',
    iconKey: 'talisman_titan',
    desc: 'Reliquia Suprema: +20 ATK, +10 DEF, +90 HP, +18% comercio. Requiere pergamino de Jefe.',
    inputs: [{ id: 'lingote_oricalco', qty: 1 }, { id: 'rubi', qty: 1 }, { id: 'perla', qty: 1 }],
    output: { type: 'amulet', id: 'talisman_titan' },
    goldCost: 340,
    requiresScroll: true,
    scrollItemId: 'receta_talisman_titan',
    xp: 170
  }),

  // ==========================================================================
  // 5. ALQUIMIA Y PROVISIONES
  // ==========================================================================
  defineRecipe({
    id: 'craft_pan_dorado',
    category: RECIPE_CATEGORIES.CONSUMABLE,
    rarity: 'common',
    name: 'Pan de Miel',
    iconKey: 'pan_dorado',
    desc: 'Restaura +28 HP y +48 Energía al instante.',
    inputs: [{ id: 'trigo', qty: 2 }],
    output: { type: 'item', id: 'pan_dorado', qty: 2 },
    goldCost: 0,
    xp: 12
  }),
  defineRecipe({
    id: 'craft_pocion_ambrosia',
    category: RECIPE_CATEGORIES.CONSUMABLE,
    rarity: 'uncommon',
    name: 'Poción de Ambrosía',
    iconKey: 'pocion_ambrosia',
    desc: 'Restaura +60 HP y +15 Energía en combate.',
    inputs: [{ id: 'trigo', qty: 1 }, { id: 'hierba_olimpo', qty: 1 }],
    output: { type: 'item', id: 'pocion_ambrosia', qty: 2 },
    goldCost: 0,
    xp: 18
  }),
  defineRecipe({
    id: 'craft_elixir_vigor',
    category: RECIPE_CATEGORIES.CONSUMABLE,
    rarity: 'rare',
    name: 'Elíxir de Hermes',
    iconKey: 'elixir_vigor',
    desc: 'Restaura +80 HP y +80 Energía.',
    inputs: [{ id: 'cafe', qty: 1 }, { id: 'hierba_olimpo', qty: 1 }, { id: 'cuerno_satiro', qty: 1 }],
    output: { type: 'item', id: 'elixir_vigor', qty: 2 },
    goldCost: 10,
    xp: 30
  }),
  defineRecipe({
    id: 'craft_nectar_olimpo',
    category: RECIPE_CATEGORIES.CONSUMABLE,
    rarity: 'epic',
    name: 'Néctar del Olimpo',
    iconKey: 'nectar_olimpo',
    desc: 'Elíxir sagrado (+160 HP y +120 Energía). Requiere pergamino de Jefe.',
    inputs: [{ id: 'resina_ambar', qty: 1 }, { id: 'especias', qty: 1 }, { id: 'hierba_olimpo', qty: 1 }],
    output: { type: 'item', id: 'nectar_olimpo', qty: 2 },
    goldCost: 20,
    requiresScroll: true,
    scrollItemId: 'receta_nectar_olimpo',
    xp: 48
  }),

  // ==========================================================================
  // 6. MERCANCÍA DE LUJO
  // ==========================================================================
  defineRecipe({
    id: 'craft_anfora_aceite',
    category: RECIPE_CATEGORIES.LUXURY,
    rarity: 'uncommon',
    name: 'Ánfora de Aceite',
    iconKey: 'anfora_aceite',
    desc: 'Exportación clásica muy rentable en mercados mineros.',
    inputs: [{ id: 'algodon', qty: 2 }, { id: 'piedra', qty: 1 }],
    output: { type: 'item', id: 'anfora_aceite', qty: 1 },
    goldCost: 5,
    xp: 24
  }),
  defineRecipe({
    id: 'craft_vino_egeo',
    category: RECIPE_CATEGORIES.LUXURY,
    rarity: 'rare',
    name: 'Vino del Olimpo',
    iconKey: 'vino_egeo',
    desc: 'Cosecha noble con gran prima en mercados ricos.',
    inputs: [{ id: 'cafe', qty: 2 }, { id: 'tablon_noble', qty: 1 }],
    output: { type: 'item', id: 'vino_egeo', qty: 1 },
    goldCost: 10,
    xp: 32
  }),
  defineRecipe({
    id: 'craft_estatua_bronce',
    category: RECIPE_CATEGORIES.LUXURY,
    rarity: 'rare',
    name: 'Estatua Helénica',
    iconKey: 'estatua_bronce',
    desc: 'Escultura de mármol y bronce muy demandada por nobles.',
    inputs: [{ id: 'bloque_marmol', qty: 2 }, { id: 'lingote_bronce', qty: 2 }],
    output: { type: 'item', id: 'estatua_bronce', qty: 1 },
    goldCost: 18,
    xp: 46
  }),
  defineRecipe({
    id: 'craft_joya_perla',
    category: RECIPE_CATEGORIES.LUXURY,
    rarity: 'epic',
    name: 'Diadema de Perla',
    iconKey: 'joya_perla',
    desc: 'Joya real de perla marina y oro fundido.',
    inputs: [{ id: 'perla', qty: 1 }, { id: 'lingote_oro', qty: 1 }],
    output: { type: 'item', id: 'joya_perla', qty: 1 },
    goldCost: 24,
    xp: 60
  }),
  defineRecipe({
    id: 'craft_caliz_rubi',
    category: RECIPE_CATEGORIES.LUXURY,
    rarity: 'epic',
    name: 'Cáliz de Oro y Rubí',
    iconKey: 'caliz_rubi',
    desc: 'Tesoro de orfebrería de valor récord. Requiere pergamino de Jefe.',
    inputs: [{ id: 'lingote_oro', qty: 1 }, { id: 'rubi', qty: 1 }],
    output: { type: 'item', id: 'caliz_rubi', qty: 1 },
    goldCost: 30,
    requiresScroll: true,
    scrollItemId: 'receta_caliz_rubi',
    xp: 68
  })
];

// ============================================================================
// ÍNDICES Y UTILIDADES DE CONSULTA (O(1))
// ============================================================================

export const RECIPE_BY_ID = Object.freeze(
  RECIPES_DATA.reduce((acc, rec) => {
    acc[rec.id] = rec;
    return acc;
  }, {})
);

export const SCROLL_TO_RECIPE_ID = Object.freeze(
  RECIPES_DATA.reduce((acc, rec) => {
    if (rec.requiresScroll && rec.scrollItemId) {
      acc[rec.scrollItemId] = rec.id;
    }
    return acc;
  }, {})
);

export function getRecipeById(recipeId) {
  return (recipeId && RECIPE_BY_ID[recipeId]) || null;
}

export function getRecipeByScrollId(scrollItemId) {
  const recId = scrollItemId ? SCROLL_TO_RECIPE_ID[scrollItemId] : null;
  return recId ? RECIPE_BY_ID[recId] : null;
}

/**
 * Determina si una receta está disponible para el jugador según los pergaminos aprendidos.
 */
export function isRecipeUnlocked(recipeOrId, learnedRecipes = []) {
  const rec = typeof recipeOrId === 'string' ? getRecipeById(recipeOrId) : recipeOrId;
  if (!rec) return false;
  if (!rec.requiresScroll) return true;
  if (learnedRecipes instanceof Set) return learnedRecipes.has(rec.id);
  return Array.isArray(learnedRecipes) && learnedRecipes.includes(rec.id);
}

/**
 * Filtra recetas por categoría respetando el desbloqueo por pergamino.
 */
export function getRecipesByCategory(category, learnedRecipes = [], includeLocked = false) {
  return RECIPES_DATA.filter((rec) => {
    if (category && rec.category !== category) return false;
    return includeLocked || isRecipeUnlocked(rec, learnedRecipes);
  });
}
