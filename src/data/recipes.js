// ============================================================================
// Mercadere — Catálogo Maestro de Recetas (Crafteo a Mano y Descubrimiento Libre)
// ============================================================================
// - Crafteo a Mano (`handCraftable: true`, `reqWorkbench: 0`): herramientas
//   primitivas sin metal (3 Madera + 2 Piedra), Lanza Primitiva, Hoguera y
//   Mesa de Crafteo (15 Madera + 10 Piedra).
// - Descubrimiento Libre: NINGUNA receta está bloqueada por pergaminos. Si el
//   jugador combina manualmente los materiales correctos, puede fabricarla y
//   la aprende automáticamente. Los pergaminos enseñan la fórmula en limpio.
// - Metales en 3 niveles: Nv.2 Metales Refinados (Horno) para Set Guardia de
//   la Llanura; Nv.3 Lingotes (Herrero) para equipo/reliquias/lujo avanzados.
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
    throw new Error('[recipes] Receta inválida: falta id, name u output.');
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
    output: spec.output.type === 'item' ? { ...spec.output, qty: 1 } : { ...spec.output },
    goldCost: Math.max(0, Math.round(Number(spec.goldCost) || 0)),
    reqWorkbench: Math.max(0, Math.round(Number(spec.reqWorkbench) || 0)),
    handCraftable: Boolean(spec.handCraftable),
    // Punto 3: ningún bloqueo duro por pergamino; `scrollItemId` solo vincula pergaminos aprendibles
    requiresScroll: false,
    hasScroll: Boolean(spec.scrollItemId),
    scrollItemId: spec.scrollItemId || null,
    xp: Math.max(0, Math.round(Number(spec.xp) || 10))
  };
}

export const RECIPES_DATA = [
  // ==========================================================================
  // 1. CRAFTEO RÁPIDO DE MANO (SIN MESA, SIN METAL — PUNTO 1)
  // ==========================================================================
  defineRecipe({
    id: 'craft_axe_prim',
    category: RECIPE_CATEGORIES.TOOL,
    rarity: 'common',
    name: 'Hacha Primitiva (Nv.1)',
    iconKey: 'tool_axe',
    desc: 'Reduce el tiempo de tala en árboles Nv.1 (~11–12 s) y el gasto de energía.',
    inputs: [{ id: 'roble', qty: 3 }, { id: 'piedra', qty: 2 }],
    output: { type: 'tool', id: 'axe', level: 1 },
    goldCost: 0,
    reqWorkbench: 0,
    handCraftable: true,
    xp: 18
  }),
  defineRecipe({
    id: 'craft_pickaxe_prim',
    category: RECIPE_CATEGORIES.TOOL,
    rarity: 'common',
    name: 'Pico Primitivo (Nv.1)',
    iconKey: 'tool_pickaxe',
    desc: 'Acelera la minería de piedra (~11–12 s) y habilita picar vetas de Carbón y Cobre.',
    inputs: [{ id: 'roble', qty: 3 }, { id: 'piedra', qty: 2 }],
    output: { type: 'tool', id: 'pickaxe', level: 1 },
    goldCost: 0,
    reqWorkbench: 0,
    handCraftable: true,
    xp: 18
  }),
  defineRecipe({
    id: 'craft_lanza_primitiva',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'common',
    name: 'Lanza Primitiva',
    iconKey: 'lanza_primitiva',
    desc: 'Primera arma primitiva (+8 ATK). Permite cazar jabalíes para conseguir pieles y botín.',
    inputs: [{ id: 'roble', qty: 3 }, { id: 'piedra', qty: 2 }],
    output: { type: 'weapon', id: 'lanza_primitiva' },
    goldCost: 0,
    reqWorkbench: 0,
    handCraftable: true,
    xp: 20
  }),
  defineRecipe({
    id: 'craft_hammer_prim',
    category: RECIPE_CATEGORIES.TOOL,
    rarity: 'common',
    name: 'Martillo Primitivo (Nv.1)',
    iconKey: 'workbench',
    desc: 'Martillo rústico de obra para levantar y mejorar tus estructuras en la isla.',
    inputs: [{ id: 'roble', qty: 3 }, { id: 'piedra', qty: 2 }],
    output: { type: 'tool', id: 'hammer', level: 1 },
    goldCost: 0,
    reqWorkbench: 0,
    handCraftable: true,
    xp: 16
  }),
  defineRecipe({
    id: 'craft_kit_workbench',
    category: RECIPE_CATEGORIES.BUILDING,
    rarity: 'common',
    name: 'Mesa de Crafteo',
    iconKey: 'workbench',
    desc: 'Salto a la base: colócala en tu Isla Privada para desbloquear Horno, Baúl y Mesa de Construcción.',
    inputs: [{ id: 'roble', qty: 15 }, { id: 'piedra', qty: 10 }],
    output: { type: 'item', id: 'kit_workbench', qty: 1 },
    goldCost: 0,
    reqWorkbench: 0,
    handCraftable: true,
    xp: 36
  }),
  defineRecipe({
    id: 'craft_kit_campfire',
    category: RECIPE_CATEGORIES.BUILDING,
    rarity: 'common',
    name: 'Hoguera de Campamento',
    iconKey: 'campfire',
    desc: 'Colócala en tu Isla Privada para descansar gratis y recuperar 100% HP y Energía.',
    inputs: [{ id: 'roble', qty: 5 }, { id: 'piedra', qty: 4 }],
    output: { type: 'item', id: 'kit_campfire', qty: 1 },
    goldCost: 0,
    reqWorkbench: 0,
    handCraftable: true,
    xp: 22
  }),

  // ==========================================================================
  // 2. OTRAS HERRAMIENTAS NV.1 (CON MESA DE CRAFTEO)
  // ==========================================================================
  defineRecipe({
    id: 'craft_hoe_prim',
    category: RECIPE_CATEGORIES.TOOL,
    rarity: 'common',
    name: 'Pala Primitiva (Nv.1)',
    iconKey: 'tool_hoe',
    desc: 'Herramienta para plantar y cosechar en tu Isla Privada. Mejórala en el Herrero.',
    inputs: [{ id: 'roble', qty: 3 }, { id: 'piedra', qty: 2 }],
    output: { type: 'tool', id: 'hoe', level: 1 },
    goldCost: 0,
    reqWorkbench: 1,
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
    reqWorkbench: 1,
    xp: 18
  }),

  // ==========================================================================
  // 3. ESTACIONES Y EDIFICIOS COLOCABLES (DESBLOQUEADOS CON MESA DE CRAFTEO)
  // ==========================================================================
  defineRecipe({
    id: 'craft_kit_furnace',
    category: RECIPE_CATEGORIES.BUILDING,
    rarity: 'uncommon',
    name: 'Horno de Fundición',
    iconKey: 'furnace',
    desc: 'Colócalo en tu Isla Privada para refinar mineral bruto con Madera (10 minerales → 1 refinado).',
    inputs: [{ id: 'piedra', qty: 8 }, { id: 'carbon', qty: 2 }],
    output: { type: 'item', id: 'kit_furnace', qty: 1 },
    goldCost: 0,
    reqWorkbench: 1,
    xp: 32
  }),
  defineRecipe({
    id: 'craft_kit_chest',
    category: RECIPE_CATEGORIES.BUILDING,
    rarity: 'common',
    name: 'Baúl de Almacenamiento',
    iconKey: 'storage_chest',
    desc: 'Baúl Nv.1 (18 ranuras). Mejóralo en la Mesa de Crafteo con madera.',
    inputs: [{ id: 'roble', qty: 6 }, { id: 'piedra', qty: 2 }],
    output: { type: 'item', id: 'kit_storage_chest', qty: 1 },
    goldCost: 0,
    reqWorkbench: 1,
    xp: 24
  }),
  defineRecipe({
    id: 'craft_kit_build_table',
    category: RECIPE_CATEGORIES.BUILDING,
    rarity: 'common',
    name: 'Mesa de Construcción',
    iconKey: 'build_temple',
    desc: 'Colócala en tu Isla Privada para construir estaciones avanzadas y edificios únicos.',
    inputs: [{ id: 'roble', qty: 8 }, { id: 'piedra', qty: 5 }],
    output: { type: 'item', id: 'kit_build_table', qty: 1 },
    goldCost: 0,
    reqWorkbench: 1,
    xp: 28
  }),
  defineRecipe({
    id: 'craft_kit_farm',
    category: RECIPE_CATEGORIES.BUILDING,
    rarity: 'common',
    name: 'Parcela de Granja',
    iconKey: 'farm_terrace',
    desc: 'Parcela fértil para sembrar con tu Pala en tu Isla Privada.',
    inputs: [{ id: 'roble', qty: 3 }, { id: 'piedra', qty: 2 }],
    output: { type: 'item', id: 'kit_farm_terrace', qty: 1 },
    goldCost: 0,
    reqWorkbench: 1,
    xp: 16
  }),
  defineRecipe({
    id: 'craft_kit_stone_cottage',
    category: RECIPE_CATEGORIES.BUILDING,
    rarity: 'common',
    name: 'Casita de Piedra',
    iconKey: 'refuge_house',
    desc: 'Cierre de etapa inicial: casita con cama para descansar gratis al 100% HP/EN.',
    inputs: [{ id: 'piedra', qty: 30 }, { id: 'roble', qty: 10 }],
    output: { type: 'item', id: 'kit_stone_cottage', qty: 1 },
    goldCost: 0,
    reqWorkbench: 1,
    xp: 48
  }),
  defineRecipe({
    id: 'craft_kit_house',
    category: RECIPE_CATEGORIES.BUILDING,
    rarity: 'uncommon',
    name: 'Refugio Personal',
    iconKey: 'refuge_house',
    desc: 'Descanso gratis al 100% HP/EN y +20 Energía máx. por nivel en tu Isla Privada.',
    inputs: [{ id: 'tablon_noble', qty: 6 }, { id: 'bloque_marmol', qty: 4 }],
    output: { type: 'item', id: 'kit_refuge_house', qty: 1 },
    goldCost: 0,
    reqWorkbench: 1,
    xp: 42
  }),

  // ==========================================================================
  // 4. REFINADO Y SUBIDA DE TIER DE MATERIALES (10 → 1 EN CADA ESCALÓN)
  // ==========================================================================
  defineRecipe({
    id: 'craft_tablon',
    category: RECIPE_CATEGORIES.REFINED,
    rarity: 'common',
    name: 'Tablón',
    iconKey: 'tablon_noble',
    desc: '10 Troncos → 1 Tablón (Nv. 2) para arquitectura, astilleros, escudos y palos.',
    inputs: [{ id: 'roble', qty: 10 }],
    output: { type: 'item', id: 'tablon_noble', qty: 1 },
    goldCost: 0,
    reqWorkbench: 1,
    xp: 16
  }),
  defineRecipe({
    id: 'craft_palo',
    category: RECIPE_CATEGORIES.REFINED,
    rarity: 'common',
    name: 'Palo de Madera',
    iconKey: 'roble',
    desc: '10 Tablones → 1 Palo de Madera resistente para herramientas y armas.',
    inputs: [{ id: 'tablon_noble', qty: 10 }],
    output: { type: 'item', id: 'palo', qty: 1 },
    goldCost: 0,
    reqWorkbench: 1,
    xp: 20
  }),
  defineRecipe({
    id: 'craft_viga',
    category: RECIPE_CATEGORIES.REFINED,
    rarity: 'uncommon',
    name: 'Viga',
    iconKey: 'caoba',
    desc: '10 Tablones → 1 Viga (Nv. 3) reforzada para obras y mejoras avanzadas.',
    inputs: [{ id: 'tablon_noble', qty: 10 }],
    output: { type: 'item', id: 'caoba', qty: 1 },
    goldCost: 0,
    reqWorkbench: 1,
    xp: 24
  }),
  defineRecipe({
    id: 'craft_viga_ebano',
    category: RECIPE_CATEGORIES.REFINED,
    rarity: 'rare',
    name: 'Viga de Ébano',
    iconKey: 'ebano',
    desc: '10 Vigas → 1 Viga de Ébano (Nv. 4) casi indestructible para obras reales.',
    inputs: [{ id: 'caoba', qty: 10 }],
    output: { type: 'item', id: 'ebano', qty: 1 },
    goldCost: 0,
    reqWorkbench: 1,
    xp: 34
  }),
  defineRecipe({
    id: 'craft_marmol',
    category: RECIPE_CATEGORIES.REFINED,
    rarity: 'common',
    name: 'Roca Pulida',
    iconKey: 'bloque_marmol',
    desc: '10 Rocas → 1 Roca Pulida (Nv. 2) para templos, almacenes y estatuas.',
    inputs: [{ id: 'piedra', qty: 10 }],
    output: { type: 'item', id: 'bloque_marmol', qty: 1 },
    goldCost: 0,
    reqWorkbench: 1,
    xp: 18
  }),
  defineRecipe({
    id: 'craft_cuero',
    category: RECIPE_CATEGORIES.REFINED,
    rarity: 'uncommon',
    name: 'Cuero Curtido',
    iconKey: 'cuero_curtido',
    desc: '10 Pieles de Jabalí → 1 Cuero Curtido para armaduras y bolsas.',
    inputs: [{ id: 'piel_jabali', qty: 10 }],
    output: { type: 'item', id: 'cuero_curtido', qty: 1 },
    goldCost: 0,
    reqWorkbench: 1,
    xp: 22
  }),
  defineRecipe({
    id: 'smelt_oricalco',
    category: RECIPE_CATEGORIES.REFINED,
    rarity: 'mythic',
    name: 'Lingote de Mitril',
    iconKey: 'lingote_oricalco',
    desc: '10 Mitril Refinado + 1 Lingote de Oro Real → 1 Lingote de Mitril (Nv. 3).',
    inputs: [{ id: 'oricalco_refinado', qty: 10 }, { id: 'lingote_oro', qty: 1 }],
    output: { type: 'item', id: 'lingote_oricalco', qty: 1 },
    goldCost: 30,
    reqWorkbench: 2,
    scrollItemId: 'receta_lingote_oricalco',
    xp: 75
  }),

  // ==========================================================================
  // 5. EQUIPO 3D (.GLB): SET GUARDIA DE LA LLANURA (METALES REFINADOS NV.2)
  // ==========================================================================
  defineRecipe({
    id: 'craft_gl_helmet',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'uncommon',
    name: 'Casco Guardia de la Llanura',
    iconKey: 'gl_helmet',
    desc: 'Set Guardia de la Llanura (+5 DEF · +15 HP). Usa Cobre Refinado del Horno.',
    inputs: [{ id: 'cobre_refinado', qty: 2 }, { id: 'cuero_curtido', qty: 1 }],
    output: { type: 'helmet', id: 'gl_helmet' },
    goldCost: 25,
    reqWorkbench: 1,
    scrollItemId: 'receta_casco_llanura',
    xp: 30
  }),
  defineRecipe({
    id: 'craft_gl_chest',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'uncommon',
    name: 'Coraza Guardia de la Llanura',
    iconKey: 'gl_chest',
    desc: 'Set Guardia de la Llanura (+8 DEF · +25 HP). Usa Hierro Refinado del Horno.',
    inputs: [{ id: 'hierro_refinado', qty: 3 }, { id: 'cuero_curtido', qty: 2 }],
    output: { type: 'armor', id: 'gl_chest' },
    goldCost: 45,
    reqWorkbench: 1,
    scrollItemId: 'receta_coraza_llanura',
    xp: 44
  }),
  defineRecipe({
    id: 'craft_gl_gauntlets',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'uncommon',
    name: 'Guanteletes Guardia de la Llanura',
    iconKey: 'gl_gauntlets',
    desc: 'Set Guardia de la Llanura (+4 DEF · +10 HP). Usa Cobre Refinado del Horno.',
    inputs: [{ id: 'cobre_refinado', qty: 2 }, { id: 'piel_jabali', qty: 1 }],
    output: { type: 'gauntlets', id: 'gl_gauntlets' },
    goldCost: 20,
    reqWorkbench: 1,
    xp: 24
  }),
  defineRecipe({
    id: 'craft_gl_legs',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'uncommon',
    name: 'Quijotes Guardia de la Llanura',
    iconKey: 'gl_legs',
    desc: 'Set Guardia de la Llanura (+5 DEF · +15 HP). Usa Hierro Refinado del Horno.',
    inputs: [{ id: 'hierro_refinado', qty: 2 }, { id: 'piel_jabali', qty: 2 }],
    output: { type: 'legs', id: 'gl_legs' },
    goldCost: 30,
    reqWorkbench: 1,
    xp: 30
  }),
  defineRecipe({
    id: 'craft_gl_boots',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'uncommon',
    name: 'Botas Guardia de la Llanura',
    iconKey: 'gl_boots',
    desc: 'Set Guardia de la Llanura (+3 DEF · +10 HP). Usa Cobre Refinado del Horno.',
    inputs: [{ id: 'cobre_refinado', qty: 1 }, { id: 'piel_jabali', qty: 2 }],
    output: { type: 'boots', id: 'gl_boots' },
    goldCost: 18,
    reqWorkbench: 1,
    xp: 22
  }),
  defineRecipe({
    id: 'craft_gl_shield',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'uncommon',
    name: 'Escudo Guardia de la Llanura',
    iconKey: 'gl_shield',
    desc: 'Set Guardia de la Llanura (+4 DEF · +12 HP · +14% Bloqueo). Usa Cobre Refinado.',
    inputs: [{ id: 'cobre_refinado', qty: 2 }, { id: 'tablon_noble', qty: 2 }],
    output: { type: 'shield', id: 'gl_shield' },
    goldCost: 35,
    reqWorkbench: 1,
    scrollItemId: 'receta_escudo_llanura',
    xp: 34
  }),
  defineRecipe({
    id: 'craft_gl_mace',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'uncommon',
    name: 'Maza Guardia de la Llanura',
    iconKey: 'gl_mace',
    desc: 'Arma del Set Guardia de la Llanura (+15 ATK · 10% Crít). Usa Cobre y Hierro Refinados.',
    inputs: [{ id: 'hierro_refinado', qty: 2 }, { id: 'cobre_refinado', qty: 1 }, { id: 'roble', qty: 2 }],
    output: { type: 'weapon', id: 'gl_mace' },
    goldCost: 40,
    reqWorkbench: 1,
    scrollItemId: 'receta_maza_llanura',
    xp: 40
  }),

  // ==========================================================================
  // 6. RELIQUIAS Y AMULETOS AVANZADOS (EXIGEN LINGOTES NV.3 DEL HERRERO)
  // ==========================================================================
  defineRecipe({
    id: 'craft_amuleto_colmillo',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'uncommon',
    name: 'Amuleto de Colmillo',
    iconKey: 'amuleto_colmillo',
    desc: 'Reliquia inicial: +6 ATK, +2 DEF, +20 HP Máx.',
    inputs: [{ id: 'colmillo_jabali', qty: 2 }, { id: 'resina_ambar', qty: 1 }],
    output: { type: 'amulet', id: 'amuleto_colmillo' },
    goldCost: 35,
    reqWorkbench: 1,
    xp: 40
  }),
  defineRecipe({
    id: 'craft_sello_mercader',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'rare',
    name: 'Sello de Hermes',
    iconKey: 'sello_mercader',
    desc: 'Reliquia avanzada (Lingotes Nv.3): +12% precios de venta + defensa.',
    inputs: [{ id: 'lingote_oro', qty: 1 }, { id: 'lingote_plata', qty: 1 }],
    output: { type: 'amulet', id: 'sello_mercader' },
    goldCost: 90,
    reqWorkbench: 1,
    xp: 75
  }),
  defineRecipe({
    id: 'craft_anillo_rubi',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'epic',
    name: 'Anillo de Rubí Volcánico',
    iconKey: 'anillo_rubi',
    desc: 'Reliquia avanzada (Lingotes Nv.3): +14 ATK, +5 DEF, +45 HP y +6% comercio.',
    inputs: [{ id: 'lingote_oro', qty: 1 }, { id: 'rubi', qty: 1 }, { id: 'cuerno_satiro', qty: 1 }],
    output: { type: 'amulet', id: 'anillo_rubi' },
    goldCost: 165,
    reqWorkbench: 1,
    xp: 115
  }),
  defineRecipe({
    id: 'craft_talisman_titan',
    category: RECIPE_CATEGORIES.GEAR,
    rarity: 'mythic',
    name: 'Talismán del Olimpo',
    iconKey: 'talisman_titan',
    desc: 'Reliquia Suprema (Lingote de Oricalco Nv.3): +20 ATK, +10 DEF, +90 HP, +18% comercio.',
    inputs: [{ id: 'lingote_oricalco', qty: 1 }, { id: 'rubi', qty: 1 }, { id: 'perla', qty: 1 }],
    output: { type: 'amulet', id: 'talisman_titan' },
    goldCost: 340,
    reqWorkbench: 1,
    scrollItemId: 'receta_talisman_titan',
    xp: 180
  }),

  // ==========================================================================
  // 7. ALQUIMIA Y PROVISIONES (SIEMPRE ×1 · POCIÓN DE HP NO DA MANÁ)
  // ==========================================================================
  defineRecipe({
    id: 'craft_pan_dorado',
    category: RECIPE_CATEGORIES.CONSUMABLE,
    rarity: 'common',
    name: 'Pan de Miel',
    iconKey: 'pan_dorado',
    desc: 'Alimento básico: restaura +25 HP y +35 Maná al instante.',
    inputs: [{ id: 'trigo', qty: 2 }],
    output: { type: 'item', id: 'pan_dorado', qty: 1 },
    goldCost: 0,
    reqWorkbench: 0,
    xp: 12
  }),
  defineRecipe({
    id: 'craft_pocion_ambrosia',
    category: RECIPE_CATEGORIES.CONSUMABLE,
    rarity: 'uncommon',
    name: 'Poción de Ambrosía',
    iconKey: 'pocion_ambrosia',
    desc: 'Poción de vida: restaura +60 HP al instante (no restaura maná).',
    inputs: [{ id: 'trigo', qty: 1 }, { id: 'hierba_olimpo', qty: 1 }],
    output: { type: 'item', id: 'pocion_ambrosia', qty: 1 },
    goldCost: 0,
    reqWorkbench: 0,
    xp: 18
  }),
  defineRecipe({
    id: 'craft_elixir_vigor',
    category: RECIPE_CATEGORIES.CONSUMABLE,
    rarity: 'rare',
    name: 'Elíxir de Hermes',
    iconKey: 'elixir_vigor',
    desc: 'Elíxir de maná: restaura +80 Maná al instante.',
    inputs: [{ id: 'cafe', qty: 1 }, { id: 'hierba_olimpo', qty: 1 }, { id: 'cuerno_satiro', qty: 1 }],
    output: { type: 'item', id: 'elixir_vigor', qty: 1 },
    goldCost: 10,
    reqWorkbench: 0,
    xp: 30
  }),
  defineRecipe({
    id: 'craft_nectar_olimpo',
    category: RECIPE_CATEGORIES.CONSUMABLE,
    rarity: 'epic',
    name: 'Néctar del Olimpo',
    iconKey: 'nectar_olimpo',
    desc: 'Poción divina de vida: restaura +160 HP al instante (no restaura maná).',
    inputs: [{ id: 'resina_ambar', qty: 1 }, { id: 'especias', qty: 1 }, { id: 'hierba_olimpo', qty: 1 }],
    output: { type: 'item', id: 'nectar_olimpo', qty: 1 },
    goldCost: 20,
    reqWorkbench: 0,
    scrollItemId: 'receta_nectar_olimpo',
    xp: 48
  }),

  // ==========================================================================
  // 8. MERCANCÍA DE LUJO (USA LINGOTES NV.3 EN PIEZAS METÁLICAS)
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
    reqWorkbench: 1,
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
    reqWorkbench: 1,
    xp: 32
  }),
  defineRecipe({
    id: 'craft_estatua_bronce',
    category: RECIPE_CATEGORIES.LUXURY,
    rarity: 'rare',
    name: 'Estatua Helénica',
    iconKey: 'estatua_bronce',
    desc: 'Escultura de mármol y Lingotes de Bronce (Nv.3) muy demandada por nobles.',
    inputs: [{ id: 'bloque_marmol', qty: 2 }, { id: 'lingote_bronce', qty: 2 }],
    output: { type: 'item', id: 'estatua_bronce', qty: 1 },
    goldCost: 18,
    reqWorkbench: 1,
    xp: 48
  }),
  defineRecipe({
    id: 'craft_joya_perla',
    category: RECIPE_CATEGORIES.LUXURY,
    rarity: 'epic',
    name: 'Diadema de Perla',
    iconKey: 'joya_perla',
    desc: 'Joya real de perla marina y Lingote de Oro Real (Nv.3).',
    inputs: [{ id: 'perla', qty: 1 }, { id: 'lingote_oro', qty: 1 }],
    output: { type: 'item', id: 'joya_perla', qty: 1 },
    goldCost: 24,
    reqWorkbench: 1,
    xp: 62
  }),
  defineRecipe({
    id: 'craft_caliz_rubi',
    category: RECIPE_CATEGORIES.LUXURY,
    rarity: 'epic',
    name: 'Cáliz de Oro y Rubí',
    iconKey: 'caliz_rubi',
    desc: 'Tesoro de orfebrería con Lingote de Oro Real (Nv.3) y Rubí.',
    inputs: [{ id: 'lingote_oro', qty: 1 }, { id: 'rubi', qty: 1 }],
    output: { type: 'item', id: 'caliz_rubi', qty: 1 },
    goldCost: 30,
    reqWorkbench: 1,
    scrollItemId: 'receta_caliz_rubi',
    xp: 70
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
    if (rec.scrollItemId) {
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
 * Punto 3: Todas las recetas están abiertas al crafteo libre por combinación manual.
 * Mantenida por compatibilidad con llamadas heredadas.
 */
export function isRecipeUnlocked(recipeOrId) {
  const rec = typeof recipeOrId === 'string' ? getRecipeById(recipeOrId) : recipeOrId;
  return Boolean(rec);
}

/**
 * Indica si el jugador ya conoce/registró la receta en su Libro de Recetas
 * (por descubrimiento manual al fabricarla o por haber leído un pergamino).
 */
export function isRecipeKnown(recipeOrId, discoveredRecipes = [], learnedRecipes = []) {
  const rec = typeof recipeOrId === 'string' ? getRecipeById(recipeOrId) : recipeOrId;
  if (!rec) return false;
  const hasIn = (col) =>
    col instanceof Set ? col.has(rec.id) : Array.isArray(col) && col.includes(rec.id);
  return hasIn(discoveredRecipes) || hasIn(learnedRecipes);
}

export function getHandCraftRecipes() {
  return RECIPES_DATA.filter((rec) => rec.handCraftable);
}

export function getRecipesByCategory(category) {
  return RECIPES_DATA.filter((rec) => !category || rec.category === category);
}
