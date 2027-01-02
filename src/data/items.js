// ============================================================================
// Mercadere — Catálogo Maestro de Ítems, Herramientas, Equipo 3D y Recetas v2.0
// ============================================================================
// - Todos los IDs se conservan intactos para compatibilidad con guardados.
// - Integración completa con el sistema de Categorías Numéricas (armorSets.js):
//     0 = Armas | 3 = Pecheras | 7 = Amuletos | 8 = Herramientas | 11 = Ítems
// - Índices O(1) (ITEMS_BY_ID, ITEMS_BY_CATEGORY), caché visual Zero-GC e
//   inmutabilidad profunda del catálogo maestro.
// ============================================================================

import {
  ITEM_CATEGORY_ID,
  getGearNumericMeta,
  makeBaseGearCode,
  registerGearNumericEntry,
  resolveGearByCode
} from './armorSets.js';

export const BELT_TOOL_KEYS = Object.freeze(['axe', 'pickaxe', 'hoe', 'rod']);

/**
 * Rangos reservados dentro de la categoría 11 (Ítems / Materiales / Consumibles)
 * para sumar contenido futuro sin desplazar códigos existentes.
 */
export const ITEM_INDEX_RANGES = Object.freeze({
  WOOD: 1,         // 11-001 .. 11-049
  ORE_GEM: 50,     // 11-050 .. 11-099
  FISH: 100,       // 11-100 .. 11-149
  CROP: 150,       // 11-150 .. 11-199
  SEED: 200,       // 11-200 .. 11-249
  SCROLL: 250,     // 11-250 .. 11-299
  FORGE_PART: 300, // 11-300 .. 11-349
  MONSTER: 350,    // 11-350 .. 11-399
  REFINED: 400,    // 11-400 .. 11-499
  LUXURY: 500,     // 11-500 .. 11-549
  CONSUMABLE: 550, // 11-550 .. 11-599
  BUILDING: 600    // 11-600 .. 11-699
});

function deepFreeze(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  Object.freeze(obj);
  const values = Array.isArray(obj) ? obj : Object.values(obj);
  for (let i = 0; i < values.length; i++) {
    const val = values[i];
    if (val && typeof val === 'object' && !Object.isFrozen(val)) {
      deepFreeze(val);
    }
  }
  return obj;
}

function attachNumericFields(slotKey, entry, fallbackIndex = null) {
  if (!entry || !entry.id || entry.id === 'none') {
    const catId = ITEM_CATEGORY_ID[slotKey] ?? -1;
    return {
      ...entry,
      categoryId: catId,
      itemIndex: -1,
      numericId: -1,
      baseCode: ''
    };
  }

  let reg = getGearNumericMeta(slotKey, entry.id);
  if (!reg && fallbackIndex !== null && fallbackIndex !== undefined) {
    reg = registerGearNumericEntry(slotKey, entry.id, fallbackIndex, {
      setId: entry.setId || null
    });
  }

  const categoryId = reg?.categoryId ?? (ITEM_CATEGORY_ID[slotKey] ?? -1);
  const itemIndex = reg?.itemIndex ?? (fallbackIndex ?? -1);
  const baseCode =
    reg?.baseCode || (categoryId >= 0 && itemIndex >= 0 ? makeBaseGearCode(categoryId, itemIndex) : '');
  const numericId = reg?.numericId ?? (categoryId >= 0 && itemIndex >= 0 ? categoryId * 1000 + itemIndex : -1);

  return {
    ...entry,
    categoryId,
    itemIndex,
    numericId,
    baseCode
  };
}

// ============================================================================
// 1. DEFINICIONES DE CATÁLOGO (ORDENADAS POR FAMILIA Y RANGO NUMÉRICO)
// ============================================================================

const RAW_ITEMS = [
  // Maderas (11-001 .. 11-049)
  { itemIndex: 1, id: 'roble', name: 'Tronco', iconKey: 'roble', category: 'wood', visualFamily: 'wood', materialLevel: 1, rarity: 'common', basePrice: 9, volatility: 0.14, tier: 1, buyable: true, source: 'Puerto / Tala', desc: 'Madera básica Nv. 1. Se tala en bosques y sirve para tablones y mejoras iniciales.' },
  { itemIndex: 2, id: 'pino', name: 'Tronco de Pino', iconKey: 'pino', category: 'wood', visualFamily: 'wood', materialLevel: 1, rarity: 'common', basePrice: 16, volatility: 0.16, tier: 1, buyable: true, source: 'Puerto / Tala', desc: 'Madera resistente Nv. 1 ideal para construcción y barcos.' },
  { itemIndex: 3, id: 'caoba', name: 'Viga', iconKey: 'caoba', category: 'wood', visualFamily: 'wood', materialLevel: 3, rarity: 'uncommon', basePrice: 34, volatility: 0.22, tier: 2, buyable: true, source: 'Puerto / Tala', desc: 'Madera reforzada Nv. 3 para barcos grandes y estructuras.' },
  { itemIndex: 4, id: 'ebano', name: 'Viga de Ébano', iconKey: 'ebano', category: 'wood', visualFamily: 'wood', materialLevel: 4, rarity: 'rare', basePrice: 74, volatility: 0.26, tier: 3, buyable: false, source: 'Recolección', desc: 'Madera noble Nv. 4 casi indestructible para obras reales.' },
  { itemIndex: 5, id: 'resina_ambar', name: 'Gema de Ámbar', iconKey: 'resina_ambar', category: 'wood', visualFamily: 'gem', materialLevel: 2, rarity: 'uncommon', basePrice: 32, volatility: 0.20, tier: 2, buyable: false, source: 'Recolección', desc: 'Gema cálida para encastrar en armas o usar en joyería y alquimia.' },

  // Piedra, Minerales y Gemas (11-050 .. 11-099)
  { itemIndex: 50, id: 'piedra', name: 'Roca', iconKey: 'piedra', category: 'ore', visualFamily: 'stone', materialLevel: 1, rarity: 'common', basePrice: 8, volatility: 0.12, tier: 1, buyable: true, source: 'Puerto / Minería', desc: 'Piedra básica Nv. 1 de cantera para herramientas y muros.' },
  { itemIndex: 51, id: 'carbon', name: 'Carbón', iconKey: 'carbon', category: 'ore', visualFamily: 'ore', materialLevel: 1, rarity: 'common', basePrice: 14, volatility: 0.15, tier: 1, buyable: true, source: 'Puerto / Minería', desc: 'Combustible esencial para fundir acero y metales nobles.' },
  { itemIndex: 52, id: 'cobre', name: 'Mineral de Cobre', iconKey: 'cobre', category: 'ore', visualFamily: 'ore', materialLevel: 1, rarity: 'common', basePrice: 19, volatility: 0.18, tier: 1, buyable: true, source: 'Puerto / Minería', desc: 'Mineral Nv. 1 listo para refinar en el Horno y forjar bronce.' },
  { itemIndex: 53, id: 'hierro', name: 'Mineral de Hierro', iconKey: 'hierro', category: 'ore', visualFamily: 'ore', materialLevel: 2, rarity: 'uncommon', basePrice: 36, volatility: 0.20, tier: 2, buyable: true, source: 'Puerto / Minería', desc: 'Mineral Nv. 2 de cuevas y montañas volcánicas.' },
  { itemIndex: 54, id: 'plata', name: 'Mineral de Plata', iconKey: 'plata', category: 'ore', visualFamily: 'ore', materialLevel: 2, rarity: 'uncommon', basePrice: 52, volatility: 0.24, tier: 2, buyable: false, source: 'Minería', desc: 'Mineral lunar Nv. 2 muy valorado por herreros y orfebres.' },
  { itemIndex: 55, id: 'oro_mineral', name: 'Mineral de Oro', iconKey: 'oro_mineral', category: 'ore', visualFamily: 'ore', materialLevel: 3, rarity: 'rare', basePrice: 82, volatility: 0.28, tier: 3, buyable: false, source: 'Minería', desc: 'Veta Nv. 3 cargada de pepitas de oro reluciente.' },
  { itemIndex: 56, id: 'rubi', name: 'Gema Rubí', iconKey: 'rubi', category: 'ore', visualFamily: 'gem', materialLevel: 3, rarity: 'epic', basePrice: 128, volatility: 0.30, tier: 3, buyable: false, source: 'Minería', desc: 'Gema carmesí para encastrar en armas y forjar reliquias.' },
  { itemIndex: 57, id: 'mitril', name: 'Cristal de Mitril', iconKey: 'mitril', category: 'ore', visualFamily: 'ore', materialLevel: 4, rarity: 'mythic', basePrice: 165, volatility: 0.34, tier: 4, buyable: false, source: 'Minería', desc: 'Mineral mítico Nv. 4 de energía titánica.' },

  // Pesca (11-100 .. 11-149)
  { itemIndex: 100, id: 'sardina', name: 'Sardina del Egeo', iconKey: 'sardina', category: 'fish', rarity: 'common', basePrice: 11, volatility: 0.18, tier: 1, buyable: true, source: 'Puerto / Pesca', desc: 'Captura fresca común en costas tranquilas.' },
  { itemIndex: 101, id: 'atun', name: 'Atún Plateado', iconKey: 'atun', category: 'fish', rarity: 'uncommon', basePrice: 26, volatility: 0.20, tier: 1, buyable: true, source: 'Puerto / Pesca', desc: 'Pez vigoroso de aguas profundas.' },
  { itemIndex: 102, id: 'langosta', name: 'Langosta Coralina', iconKey: 'langosta', category: 'fish', rarity: 'rare', basePrice: 56, volatility: 0.25, tier: 2, buyable: false, source: 'Pesca', desc: 'Manjar real muy cotizado en puertos ricos.' },
  { itemIndex: 103, id: 'perla', name: 'Gema de Perla', iconKey: 'perla', category: 'fish', visualFamily: 'gem', materialLevel: 3, rarity: 'epic', basePrice: 120, volatility: 0.32, tier: 3, buyable: false, source: 'Pesca', desc: 'Gema marina luminosa para encastrar o crear amuletos.' },

  // Cultivos y Hierbas (11-150 .. 11-199)
  { itemIndex: 150, id: 'trigo', name: 'Trigo Dorado', iconKey: 'trigo', category: 'crop', rarity: 'common', basePrice: 15, volatility: 0.16, tier: 1, buyable: true, source: 'Puerto / Granja', desc: 'Base de provisiones y pan de miel.' },
  { itemIndex: 151, id: 'algodon', name: 'Aceituna Real', iconKey: 'algodon', category: 'crop', rarity: 'common', basePrice: 28, volatility: 0.20, tier: 1, buyable: true, source: 'Puerto / Granja', desc: 'Fruto sagrado para prensar ánforas de aceite.' },
  { itemIndex: 152, id: 'hierba_olimpo', name: 'Hierba de Asclepio', iconKey: 'hierba_olimpo', category: 'crop', rarity: 'uncommon', basePrice: 30, volatility: 0.18, tier: 1, buyable: false, source: 'Granja / Recolección', desc: 'Planta medicinal que potencia pociones y elíxires.' },
  { itemIndex: 153, id: 'cafe', name: 'Uva de Dioniso', iconKey: 'cafe', category: 'crop', rarity: 'uncommon', basePrice: 48, volatility: 0.24, tier: 2, buyable: true, source: 'Puerto / Granja', desc: 'Racimo dulce para elaborar vino imperial.' },
  { itemIndex: 154, id: 'especias', name: 'Azafrán Exótico', iconKey: 'especias', category: 'crop', rarity: 'rare', basePrice: 88, volatility: 0.30, tier: 3, buyable: false, source: 'Granja', desc: 'Especia legendaria que vale su peso en oro.' },

  // Semillas (11-200 .. 11-249)
  { itemIndex: 200, id: 'semilla_trigo', name: 'Semilla de Trigo', iconKey: 'semilla_trigo', category: 'seed', rarity: 'common', basePrice: 5, volatility: 0.08, tier: 1, buyable: true, source: 'Mercado', growsInto: 'trigo', growSeconds: 16, yield: 2, desc: 'Se siembra con la Pala en tu Isla Privada.' },
  { itemIndex: 201, id: 'semilla_algodon', name: 'Brote de Olivo', iconKey: 'semilla_algodon', category: 'seed', rarity: 'common', basePrice: 11, volatility: 0.10, tier: 1, buyable: true, source: 'Mercado', growsInto: 'algodon', growSeconds: 24, yield: 2, desc: 'Produce Aceituna Real en tu Isla Privada.' },
  { itemIndex: 202, id: 'semilla_cafe', name: 'Vid Ancestral', iconKey: 'semilla_cafe', category: 'seed', rarity: 'uncommon', basePrice: 20, volatility: 0.12, tier: 2, buyable: true, source: 'Mercado', growsInto: 'cafe', growSeconds: 32, yield: 2, desc: 'Da cosechas de Uva de Dioniso en tu Isla Privada.' },
  { itemIndex: 203, id: 'semilla_especias', name: 'Bulbo de Azafrán', iconKey: 'semilla_especias', category: 'seed', rarity: 'rare', basePrice: 36, volatility: 0.14, tier: 3, buyable: true, source: 'Mercado', growsInto: 'especias', growSeconds: 42, yield: 2, desc: 'Cultivo exótico de altísima rentabilidad.' },

  // Pergaminos de Recetas (11-250 .. 11-299)
  { itemIndex: 250, id: 'receta_maza_llanura', name: 'Receta: Maza de la Llanura', iconKey: 'recipe_scroll', category: 'recipe_scroll', rarity: 'uncommon', basePrice: 90, volatility: 0.05, tier: 1, buyable: false, teachesRecipeId: 'craft_gl_mace', source: 'Monstruo Final', desc: 'Usa este pergamino para aprender a forjar la Maza Guardia de la Llanura.' },
  { itemIndex: 251, id: 'receta_coraza_llanura', name: 'Receta: Coraza de la Llanura', iconKey: 'recipe_scroll', category: 'recipe_scroll', rarity: 'uncommon', basePrice: 110, volatility: 0.05, tier: 1, buyable: false, teachesRecipeId: 'craft_gl_chest', source: 'Monstruo Final', desc: 'Usa este pergamino para aprender a forjar la Coraza Guardia de la Llanura.' },
  { itemIndex: 252, id: 'receta_casco_llanura', name: 'Receta: Casco de la Llanura', iconKey: 'recipe_scroll', category: 'recipe_scroll', rarity: 'uncommon', basePrice: 95, volatility: 0.05, tier: 1, buyable: false, teachesRecipeId: 'craft_gl_helmet', source: 'Monstruo Final', desc: 'Usa este pergamino para aprender a forjar el Casco Guardia de la Llanura.' },
  { itemIndex: 253, id: 'receta_escudo_llanura', name: 'Receta: Escudo de la Llanura', iconKey: 'recipe_scroll', category: 'recipe_scroll', rarity: 'uncommon', basePrice: 100, volatility: 0.05, tier: 1, buyable: false, teachesRecipeId: 'craft_gl_shield', source: 'Monstruo Final', desc: 'Usa este pergamino para aprender a forjar el Escudo Guardia de la Llanura.' },
  { itemIndex: 254, id: 'receta_nectar_olimpo', name: 'Receta: Néctar del Olimpo', iconKey: 'recipe_scroll', category: 'recipe_scroll', rarity: 'rare', basePrice: 140, volatility: 0.05, tier: 2, buyable: false, teachesRecipeId: 'craft_nectar_olimpo', source: 'Monstruo Final', desc: 'Usa este pergamino para aprender a destilar Néctar del Olimpo.' },
  { itemIndex: 255, id: 'receta_caliz_rubi', name: 'Receta: Cáliz de Oro y Rubí', iconKey: 'recipe_scroll', category: 'recipe_scroll', rarity: 'epic', basePrice: 185, volatility: 0.05, tier: 3, buyable: false, teachesRecipeId: 'craft_caliz_rubi', source: 'Monstruo Final', desc: 'Usa este pergamino para aprender a labrar el Cáliz de Oro y Rubí.' },
  { itemIndex: 256, id: 'receta_lingote_oricalco', name: 'Receta: Lingote de Mitril', iconKey: 'recipe_scroll', category: 'recipe_scroll', rarity: 'mythic', basePrice: 240, volatility: 0.05, tier: 4, buyable: false, teachesRecipeId: 'smelt_oricalco', source: 'Monstruo Final', desc: 'Usa este pergamino para aprender a fundir Lingotes de Mitril.' },
  { itemIndex: 257, id: 'receta_talisman_titan', name: 'Receta: Talismán del Olimpo', iconKey: 'recipe_scroll', category: 'recipe_scroll', rarity: 'mythic', basePrice: 280, volatility: 0.05, tier: 4, buyable: false, teachesRecipeId: 'craft_talisman_titan', source: 'Monstruo Final', desc: 'Usa este pergamino para aprender a forjar el Talismán del Olimpo.' },

  // Piezas Especiales de Forja (11-300 .. 11-349)
  { itemIndex: 300, id: 'pieza_filo_bronce', name: 'Filo Quebrado de Bronce', iconKey: 'pieza_filo_bronce', category: 'forge_part', rarity: 'uncommon', basePrice: 38, volatility: 0.12, tier: 1, buyable: false, source: 'Botín de Combate', desc: 'Fragmento metálico usado en forja avanzada.' },
  { itemIndex: 301, id: 'pieza_asta_hierro', name: 'Asta Hoplita Templada', iconKey: 'pieza_asta_hierro', category: 'forge_part', rarity: 'rare', basePrice: 68, volatility: 0.14, tier: 2, buyable: false, source: 'Botín de Sátiros / Esqueletos', desc: 'Asta reforzada de combate.' },
  { itemIndex: 302, id: 'pieza_empunadura_espartana', name: 'Empuñadura Espartana', iconKey: 'pieza_empunadura_espartana', category: 'forge_part', rarity: 'epic', basePrice: 115, volatility: 0.16, tier: 3, buyable: false, source: 'Botín de Hoplitas / Élites', desc: 'Empuñadura de guerra templada.' },
  { itemIndex: 303, id: 'pieza_nucleo_forja', name: 'Núcleo de Forja Titánica', iconKey: 'pieza_nucleo_forja', category: 'forge_part', rarity: 'mythic', basePrice: 210, volatility: 0.18, tier: 4, buyable: false, source: 'Botín de Colosos / Jefes', desc: 'Núcleo mítico para aleaciones de Mitril.' },

  // Botín de Monstruos (11-350 .. 11-399)
  { itemIndex: 350, id: 'piel_jabali', name: 'Piel de Jabalí', iconKey: 'piel_jabali', category: 'monster', rarity: 'common', basePrice: 22, volatility: 0.18, tier: 1, buyable: false, source: 'Caza', desc: 'Cuero grueso para armaduras y bolsas.' },
  { itemIndex: 351, id: 'colmillo_jabali', name: 'Colmillo Afilado', iconKey: 'colmillo_jabali', category: 'monster', rarity: 'uncommon', basePrice: 34, volatility: 0.20, tier: 1, buyable: false, source: 'Caza', desc: 'Trofeo feroz usado en amuletos de fuerza.' },
  { itemIndex: 352, id: 'cuerno_satiro', name: 'Cuerno de Sátiro', iconKey: 'cuerno_satiro', category: 'monster', rarity: 'uncommon', basePrice: 40, volatility: 0.22, tier: 2, buyable: false, source: 'Caza', desc: 'Componente alquímico y de forja guerrera.' },
  { itemIndex: 353, id: 'hueso_antiguo', name: 'Reliquia Hoplita', iconKey: 'hueso_antiguo', category: 'monster', rarity: 'rare', basePrice: 68, volatility: 0.25, tier: 3, buyable: false, source: 'Caza', desc: 'Emblema ancestral de guerreros caídos.' },
  { itemIndex: 354, id: 'nucleo_obsidiana', name: 'Núcleo Titánico', iconKey: 'nucleo_obsidiana', category: 'monster', rarity: 'mythic', basePrice: 145, volatility: 0.30, tier: 4, buyable: false, source: 'Caza', desc: 'Corazón ardiente de un Coloso de Obsidiana.' },

  // Materiales Procesados, Refinados y Lingotes (11-400 .. 11-499)
  { itemIndex: 400, id: 'tablon_noble', name: 'Tablón', iconKey: 'tablon_noble', category: 'refined', visualFamily: 'wood', materialLevel: 2, rarity: 'common', basePrice: 28, volatility: 0.14, tier: 1, buyable: false, source: 'Mesa de Crafteo', desc: 'Madera procesada Nv. 2 para barcos, armas y mejoras.' },
  { itemIndex: 401, id: 'palo', name: 'Palo de Madera', iconKey: 'roble', category: 'refined', visualFamily: 'wood', materialLevel: 1, rarity: 'common', basePrice: 6, volatility: 0.10, tier: 1, buyable: false, source: 'Fabricar 3×3', desc: 'Mango tallado para herramientas, espadas y antorchas.' },
  { itemIndex: 402, id: 'antorcha', name: 'Antorcha', iconKey: 'campfire', category: 'refined', rarity: 'common', basePrice: 12, volatility: 0.10, tier: 1, buyable: false, source: 'Fabricar 3×3', desc: 'Antorcha encendida con carbón y palo.' },
  { itemIndex: 403, id: 'pico_madera', name: 'Pico de Madera', iconKey: 'tool_pickaxe', category: 'refined', rarity: 'common', basePrice: 22, volatility: 0.10, tier: 1, buyable: false, source: 'Fabricar 3×3', desc: 'Pico básico fabricado con tablones y palos.' },
  { itemIndex: 404, id: 'espada_madera', name: 'Espada de Madera', iconKey: 'lanza_primitiva', category: 'refined', rarity: 'common', basePrice: 20, volatility: 0.10, tier: 1, buyable: false, source: 'Fabricar 3×3', desc: 'Espada ligera tallada en madera.' },
  { itemIndex: 405, id: 'bloque_marmol', name: 'Roca Pulida', iconKey: 'bloque_marmol', category: 'refined', visualFamily: 'stone', materialLevel: 2, rarity: 'common', basePrice: 32, volatility: 0.14, tier: 1, buyable: false, source: 'Mesa de Crafteo', desc: 'Piedra tallada Nv. 2 para templos, muros y estaciones.' },
  { itemIndex: 406, id: 'cuero_curtido', name: 'Cuero Curtido', iconKey: 'cuero_curtido', category: 'refined', rarity: 'uncommon', basePrice: 54, volatility: 0.16, tier: 1, buyable: false, source: 'Mesa de Crafteo', desc: 'Cuero tratado y cosido con remaches para armaduras.' },

  // Metales Refinados (Horno Nv. 2)
  { itemIndex: 410, id: 'cobre_refinado', name: 'Cobre Refinado', iconKey: 'cobre_refinado', category: 'refined', visualFamily: 'ingot', metalStage: 2, materialLevel: 2, rarity: 'uncommon', basePrice: 36, volatility: 0.16, tier: 1, buyable: false, source: 'Horno (Nv.2)', desc: 'Metal Nv. 2 purificado en el Horno. Sirve para mejorar equipo y forjar Lingotes.' },
  { itemIndex: 411, id: 'hierro_refinado', name: 'Hierro Refinado', iconKey: 'hierro_refinado', category: 'refined', visualFamily: 'ingot', metalStage: 2, materialLevel: 2, rarity: 'uncommon', basePrice: 54, volatility: 0.18, tier: 2, buyable: false, source: 'Horno (Nv.2)', desc: 'Metal Nv. 2 purificado en el Horno. Sirve para equipo y forjar Lingotes.' },
  { itemIndex: 412, id: 'plata_refinada', name: 'Plata Refinada', iconKey: 'plata_refinada', category: 'refined', visualFamily: 'ingot', metalStage: 2, materialLevel: 2, rarity: 'rare', basePrice: 82, volatility: 0.20, tier: 2, buyable: false, source: 'Horno (Nv.2)', desc: 'Metal lunar Nv. 2 purificado en el Horno. Llévalo a la Forja para crear Lingotes.' },
  { itemIndex: 413, id: 'oro_refinado', name: 'Oro Refinado', iconKey: 'oro_refinado', category: 'refined', visualFamily: 'ingot', metalStage: 2, materialLevel: 2, rarity: 'epic', basePrice: 135, volatility: 0.22, tier: 3, buyable: false, source: 'Horno (Nv.2)', desc: 'Oro puro Nv. 2 obtenido en el Horno. Sirve para Lingotes de Oro Real.' },
  { itemIndex: 414, id: 'oricalco_refinado', name: 'Mitril Refinado', iconKey: 'oricalco_refinado', category: 'refined', visualFamily: 'ingot', metalStage: 2, materialLevel: 2, rarity: 'mythic', basePrice: 240, volatility: 0.25, tier: 4, buyable: false, source: 'Horno (Nv.2)', desc: 'Cristal metálico Nv. 2 fundido en el Horno para Lingotes de Mitril.' },

  // Lingotes Forjados (Forja Nv. 3)
  { itemIndex: 420, id: 'lingote_bronce', name: 'Lingote de Bronce', iconKey: 'lingote_bronce', category: 'refined', visualFamily: 'ingot', metalStage: 3, materialLevel: 3, rarity: 'uncommon', basePrice: 64, volatility: 0.18, tier: 2, buyable: false, source: 'Forja (Nv.3)', desc: 'Lingote Nv. 3 forjado con Cobre Refinado. Usado en mejoras de herramientas y obras.' },
  { itemIndex: 421, id: 'lingote_hierro', name: 'Lingote de Hierro', iconKey: 'lingote_hierro', category: 'refined', visualFamily: 'ingot', metalStage: 3, materialLevel: 3, rarity: 'uncommon', basePrice: 88, volatility: 0.19, tier: 2, buyable: false, source: 'Forja (Nv.3)', desc: 'Lingote Nv. 3 forjado con Hierro Refinado. Base de herramientas y acero.' },
  { itemIndex: 422, id: 'lingote_plata', name: 'Lingote de Plata', iconKey: 'lingote_plata', category: 'refined', visualFamily: 'ingot', metalStage: 3, materialLevel: 3, rarity: 'rare', basePrice: 128, volatility: 0.21, tier: 3, buyable: false, source: 'Forja (Nv.3)', desc: 'Lingote Nv. 3 forjado con Plata Refinada para equipo y herramientas rúnicas.' },
  { itemIndex: 423, id: 'lingote_acero', name: 'Lingote de Acero', iconKey: 'lingote_acero', category: 'refined', visualFamily: 'ingot', metalStage: 3, materialLevel: 3, rarity: 'rare', basePrice: 136, volatility: 0.20, tier: 3, buyable: false, source: 'Forja (Nv.3)', desc: 'Lingote Nv. 3 templado con Hierro Refinado y Carbón para equipo de élite.' },
  { itemIndex: 424, id: 'lingote_oro', name: 'Lingote de Oro Real', iconKey: 'lingote_oro', category: 'refined', visualFamily: 'ingot', metalStage: 3, materialLevel: 3, rarity: 'epic', basePrice: 230, volatility: 0.24, tier: 3, buyable: false, source: 'Forja (Nv.3)', desc: 'Lingote Nv. 3 forjado con Oro Refinado para reliquias y herramientas imperiales.' },
  { itemIndex: 425, id: 'lingote_oricalco', name: 'Lingote de Mitril', iconKey: 'lingote_oricalco', category: 'refined', visualFamily: 'ingot', metalStage: 3, materialLevel: 4, rarity: 'mythic', basePrice: 410, volatility: 0.28, tier: 4, buyable: false, source: 'Forja (Nv.3)', desc: 'Lingote mítico forjado con Mitril Refinado y Oro Real.' },

  // Mercancía de Lujo (11-500 .. 11-549)
  { itemIndex: 500, id: 'anfora_aceite', name: 'Ánfora de Aceite', iconKey: 'anfora_aceite', category: 'luxury', rarity: 'uncommon', basePrice: 96, volatility: 0.26, tier: 2, buyable: false, source: 'Crafteo', desc: 'Cerámica sellada de exportación mediterránea.' },
  { itemIndex: 501, id: 'vino_egeo', name: 'Vino del Olimpo', iconKey: 'vino_egeo', category: 'luxury', rarity: 'rare', basePrice: 155, volatility: 0.28, tier: 2, buyable: false, source: 'Crafteo', desc: 'Reserva imperial codiciada en Acrópolis Dorada.' },
  { itemIndex: 502, id: 'caliz_rubi', name: 'Cáliz de Oro y Rubí', iconKey: 'caliz_rubi', category: 'luxury', rarity: 'epic', basePrice: 360, volatility: 0.30, tier: 3, buyable: false, source: 'Crafteo', desc: 'Copa real engastada con gema rubí.' },
  { itemIndex: 503, id: 'joya_perla', name: 'Diadema de Perla', iconKey: 'joya_perla', category: 'luxury', rarity: 'epic', basePrice: 310, volatility: 0.32, tier: 3, buyable: false, source: 'Crafteo', desc: 'Corona marina digna de un arconte.' },
  { itemIndex: 504, id: 'estatua_bronce', name: 'Estatua Helénica', iconKey: 'estatua_bronce', category: 'luxury', rarity: 'rare', basePrice: 235, volatility: 0.26, tier: 3, buyable: false, source: 'Crafteo', desc: 'Obra maestra de piedra pulida y bronce.' },

  // Consumibles RPG (11-550 .. 11-599)
  { itemIndex: 550, id: 'pan_dorado', name: 'Pan de Miel', iconKey: 'pan_dorado', category: 'consumable', rarity: 'common', basePrice: 24, volatility: 0.10, tier: 1, buyable: true, source: 'Puerto / Cocina', healHp: 25, healEnergy: 35, desc: 'Alimento básico: restaura +25 HP y +35 Maná.' },
  { itemIndex: 551, id: 'pocion_ambrosia', name: 'Poción de Ambrosía', iconKey: 'pocion_ambrosia', category: 'consumable', rarity: 'uncommon', basePrice: 32, volatility: 0.10, tier: 1, buyable: true, source: 'Mercader / Alquimia', healHp: 60, healEnergy: 0, desc: 'Poción de vida: restaura +60 HP al instante (no restaura maná).' },
  { itemIndex: 552, id: 'elixir_vigor', name: 'Elíxir de Hermes', iconKey: 'elixir_vigor', category: 'consumable', rarity: 'rare', basePrice: 62, volatility: 0.12, tier: 2, buyable: true, source: 'Mercader / Alquimia', healHp: 0, healEnergy: 80, desc: 'Elíxir de maná: restaura +80 Maná al instante.' },
  { itemIndex: 553, id: 'nectar_olimpo', name: 'Néctar del Olimpo', iconKey: 'nectar_olimpo', category: 'consumable', rarity: 'epic', basePrice: 120, volatility: 0.15, tier: 3, buyable: false, source: 'Alquimia', healHp: 160, healEnergy: 0, desc: 'Poción divina de vida: restaura +160 HP al instante (no restaura maná).' },

  // Edificios y Estaciones Colocables (11-600 .. 11-699)
  { itemIndex: 600, id: 'kit_campfire', name: 'Hoguera de Campamento', iconKey: 'campfire', category: 'building', invGroup: 'buildings', buildingId: 'campfire', rarity: 'common', basePrice: 25, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo a Mano', desc: 'Colócala en tu Isla Privada para descansar gratis y recuperar 100% HP y Energía.' },
  { itemIndex: 601, id: 'kit_workbench', name: 'Mesa de Crafteo', iconKey: 'workbench', category: 'building', invGroup: 'tools', buildingId: 'workbench', rarity: 'common', basePrice: 40, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo a Mano', desc: 'Colócala en tu Isla Privada para desbloquear Horno, Baúl, Mesa de Construcción y crafteo libre.' },
  { itemIndex: 602, id: 'kit_build_table', name: 'Mesa de Construcción', iconKey: 'build_temple', category: 'building', invGroup: 'tools', buildingId: 'build_table', rarity: 'common', basePrice: 55, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo', desc: 'Colócala en tu Isla Privada para fabricar estaciones y edificios.' },
  { itemIndex: 603, id: 'kit_furnace', name: 'Horno de Fundición', iconKey: 'furnace', category: 'building', invGroup: 'tools', buildingId: 'furnace', rarity: 'uncommon', basePrice: 65, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo', desc: 'Colócalo en tu Isla Privada para refinar minerales con Troncos (50% base + 1%/nivel).' },
  { itemIndex: 604, id: 'kit_storage_chest', name: 'Baúl de Almacenamiento', iconKey: 'storage_chest', category: 'building', invGroup: 'tools', buildingId: 'storage_chest', rarity: 'common', basePrice: 50, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo', desc: 'Almacenamiento ampliable (+6 ranuras por nivel en la Mesa de Trabajo).' },
  { itemIndex: 605, id: 'kit_farm_terrace', name: 'Parcela de Granja', iconKey: 'farm_terrace', category: 'building', invGroup: 'tools', buildingId: 'farm_terrace', rarity: 'common', basePrice: 30, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo', desc: 'Colócala en tu Isla Privada para sembrar cultivos con tu Pala.' },
  { itemIndex: 606, id: 'kit_stone_cottage', name: 'Casita de Piedra', iconKey: 'refuge_house', category: 'building', invGroup: 'buildings', buildingId: 'stone_cottage', rarity: 'common', basePrice: 100, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo', desc: 'Primera casita con cama para tu Isla Privada. Permite descansar al 100% HP/EN gratis.' },
  { itemIndex: 607, id: 'kit_refuge_house', name: 'Refugio Personal', iconKey: 'refuge_house', category: 'building', invGroup: 'buildings', buildingId: 'refuge_house', rarity: 'uncommon', basePrice: 120, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo', desc: 'Descanso gratis al 100% HP/EN y +20 Energía máx. por nivel.' },
  { itemIndex: 608, id: 'kit_healing_shrine', name: 'Templo de Asclepio', iconKey: 'healing_shrine', category: 'building', invGroup: 'buildings', buildingId: 'healing_shrine', rarity: 'rare', basePrice: 220, volatility: 0.05, tier: 2, buyable: false, source: 'Crafteo', desc: 'Edificio Único: +25/+50/+75 HP máx. global y regeneración pasiva.' },
  { itemIndex: 609, id: 'kit_alchemy_tower', name: 'Torre Alquímica', iconKey: 'alchemy_tower', category: 'building', invGroup: 'buildings', buildingId: 'alchemy_tower', rarity: 'rare', basePrice: 240, volatility: 0.05, tier: 2, buyable: false, source: 'Crafteo', desc: 'Edificio Único: reduce el costo en oro y otorga XP extra al destilar pociones.' },
  { itemIndex: 610, id: 'kit_private_shipyard', name: 'Astillero Privado', iconKey: 'private_shipyard', category: 'building', invGroup: 'buildings', buildingId: 'private_shipyard', rarity: 'rare', basePrice: 250, volatility: 0.05, tier: 2, buyable: false, source: 'Crafteo', desc: 'Edificio Único: reduce costo y tiempo de viaje entre islas.' },
  { itemIndex: 611, id: 'kit_treasure_vault', name: 'Cámara del Tesoro', iconKey: 'treasure_vault', category: 'building', invGroup: 'buildings', buildingId: 'treasure_vault', rarity: 'epic', basePrice: 280, volatility: 0.05, tier: 3, buyable: false, source: 'Crafteo', desc: 'Edificio Único: +5%/+10%/+15% precio de venta global y +6 ranuras por baúl.' },
  { itemIndex: 612, id: 'kit_hephaestus_anvil', name: 'Yunque de Hefesto', iconKey: 'hephaestus_anvil', category: 'building', invGroup: 'buildings', buildingId: 'hephaestus_anvil', rarity: 'epic', basePrice: 270, volatility: 0.05, tier: 3, buyable: false, source: 'Crafteo', desc: 'Edificio Único: mayor probabilidad de Obra Maestra y descuento al forjar.' },
  { itemIndex: 613, id: 'kit_bronze_brazier', name: 'Brasero Olímpico', iconKey: 'bronze_brazier', category: 'building', invGroup: 'buildings', buildingId: 'bronze_brazier', rarity: 'common', basePrice: 45, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo', desc: 'Brasero ceremonial de bronce para tu Isla Privada.' }
];

// ============================================================================
// 2. ARMAS (Categoría 0 — Arma Primitiva inicial + Modelos 3D .glb)
// ============================================================================

const RAW_WEAPONS = {
  none: {
    id: 'none',
    name: 'Manos Vacías',
    iconKey: 'slot_weapon',
    rarity: 'common',
    atk: 0,
    crit: 0.03,
    attackSpeed: 1.15,
    tier: 0,
    gridSize: [1, 2],
    buyable: false,
    bladeColor: null,
    hasModel3D: false,
    desc: 'Sin arma equipada.'
  },
  lanza_primitiva: {
    id: 'lanza_primitiva',
    name: 'Lanza Primitiva',
    iconKey: 'lanza_primitiva',
    rarity: 'common',
    atk: 8,
    crit: 0.06,
    attackSpeed: 1.24,
    tier: 1,
    gridSize: [1, 3],
    weaponShape: 'spear',
    buyable: false,
    priceGold: 28,
    sellPrice: 12,
    bladeColor: '#b8b0a2',
    hasModel3D: false,
    isPrimitiveGear: true,
    desc: 'Asta de madera con punta de roca tallada. Ideal para cazar jabalíes y conseguir tus primeras pieles.'
  },
  gl_mace: {
    id: 'gl_mace',
    setId: 'set_guardia_llanura',
    setName: 'Guardia de la Llanura',
    name: 'Maza Guardia de la Llanura',
    iconKey: 'gl_mace',
    modelKey: 'gl_mace',
    rarity: 'uncommon',
    atk: 15,
    crit: 0.10,
    attackSpeed: 1.28,
    tier: 1,
    gridSize: [2, 3],
    weaponShape: 'mace',
    buyable: false,
    priceGold: 165,
    sellPrice: 75,
    bladeColor: '#b98345',
    hasModel3D: true,
    desc: 'Maza de guerra con cabeza de bronce remachado (Set Guardia de la Llanura).'
  },
  vh_sword: {
    id: 'vh_sword',
    setId: 'set_vanguardia_hierro',
    setName: 'Vanguardia de Hierro',
    name: 'Espada de Vanguardia',
    iconKey: 'vh_sword',
    modelKey: 'vh_sword',
    rarity: 'rare',
    atk: 21,
    crit: 0.12,
    attackSpeed: 1.32,
    tier: 2,
    gridSize: [2, 3],
    weaponShape: 'sword',
    buyable: false,
    priceGold: 245,
    sellPrice: 108,
    bladeColor: '#cbd5e1',
    hasModel3D: true,
    desc: 'Hoja recta de hierro templado con guarda en cruz y empuñadura encordada (Set Vanguardia de Hierro).'
  }
};

// ============================================================================
// 3. PECHERAS (Categoría 3 — Únicamente modelos 3D .glb cargados)
// ============================================================================

const RAW_ARMORS = {
  none: {
    id: 'none',
    name: 'Sin Pechera',
    iconKey: 'slot_armor',
    rarity: 'common',
    def: 0,
    bonusHp: 0,
    tier: 0,
    gridSize: [2, 3],
    armorZone: 'torso',
    buyable: false,
    cloakColor: '#5c3b28',
    tunicColor: '#4a4339',
    hasModel3D: false,
    desc: 'Torso sin armadura.'
  },
  gl_chest: {
    id: 'gl_chest',
    setId: 'set_guardia_llanura',
    setName: 'Guardia de la Llanura',
    name: 'Coraza Guardia de la Llanura',
    iconKey: 'gl_chest',
    modelKey: 'gl_chest',
    rarity: 'uncommon',
    def: 8,
    bonusHp: 25,
    tier: 1,
    gridSize: [2, 3],
    armorZone: 'torso',
    buyable: false,
    priceGold: 135,
    sellPrice: 62,
    cloakColor: '#6b4226',
    tunicColor: '#8f6336',
    hasModel3D: true,
    resist: { pierce: 6, fire: 4 },
    desc: 'Pechera de cuero curtido marrón oscuro reforzado con hierro opaco remachado.'
  },
  vh_chest: {
    id: 'vh_chest',
    setId: 'set_vanguardia_hierro',
    setName: 'Vanguardia de Hierro',
    name: 'Coraza Vanguardia de Hierro',
    iconKey: 'vh_chest',
    modelKey: 'vh_chest',
    rarity: 'rare',
    def: 9,
    bonusHp: 32,
    tier: 2,
    gridSize: [2, 3],
    armorZone: 'torso',
    buyable: false,
    priceGold: 210,
    sellPrice: 92,
    cloakColor: '#4f3a2c',
    tunicColor: '#6b7280',
    hasModel3D: true,
    resist: { pierce: 8, fire: 6, cold: 4 },
    desc: 'Peto de cuero endurecido con tres placas horizontales de hierro remachado sobre el pecho.'
  }
};

// ============================================================================
// 4. RELIQUIAS Y AMULETOS (Categoría 7)
// ============================================================================

const RAW_AMULETS = {
  none: {
    id: 'none',
    name: 'Sin Reliquia',
    iconKey: 'sello_mercader',
    rarity: 'common',
    atk: 0,
    def: 0,
    bonusHp: 0,
    tradePct: 0,
    desc: 'Forja un amuleto o anillo en la Mesa de Crafteo.'
  },
  amuleto_colmillo: {
    itemIndex: 1,
    id: 'amuleto_colmillo',
    name: 'Amuleto de Colmillo',
    iconKey: 'amuleto_colmillo',
    rarity: 'uncommon',
    atk: 6,
    def: 2,
    bonusHp: 20,
    tradePct: 0,
    desc: 'Tallado con colmillo de jabalí y ámbar: +6 ATK, +2 DEF, +20 HP.'
  },
  sello_mercader: {
    itemIndex: 2,
    id: 'sello_mercader',
    name: 'Sello de Hermes',
    iconKey: 'sello_mercader',
    rarity: 'rare',
    atk: 3,
    def: 3,
    bonusHp: 25,
    tradePct: 12,
    desc: 'Anillo gremial de oro: +12% a precios de venta en mercados.'
  },
  anillo_rubi: {
    itemIndex: 3,
    id: 'anillo_rubi',
    name: 'Anillo de Gema Rubí',
    iconKey: 'anillo_rubi',
    rarity: 'epic',
    atk: 14,
    def: 5,
    bonusHp: 45,
    tradePct: 6,
    desc: 'Fuego de Hefesto en tu mano: +14 ATK, +5 DEF, +45 HP, +6% comercio.'
  },
  talisman_titan: {
    itemIndex: 4,
    id: 'talisman_titan',
    name: 'Talismán del Olimpo',
    iconKey: 'talisman_titan',
    rarity: 'mythic',
    atk: 20,
    def: 10,
    bonusHp: 90,
    tradePct: 18,
    desc: 'Reliquia suprema de mitril y rubí: poder y fortuna inigualables.'
  }
};

// ============================================================================
// 5. HERRAMIENTAS (Categoría 8 — Cinturón: Hacha, Pico, Pala, Caña + Martillo)
// ============================================================================

const STANDARD_TOOL_TIERS = [
  { level: 1, titleSuffix: 'Primitivo', power: 10 },
  { level: 2, titleSuffix: 'de Hierro Forjado', power: 18 },
  { level: 3, titleSuffix: 'de Bronce Templado', power: 28 },
  { level: 4, titleSuffix: 'de Plata Rúnica', power: 40 },
  { level: 5, titleSuffix: 'de Acero Imperial', power: 55 },
  { level: 6, titleSuffix: 'de Mitril Mítico', power: 75 }
];

function buildToolTiers(prefix, feminine = false, customFirst = null, customPowers = null) {
  return STANDARD_TOOL_TIERS.map((t, idx) => {
    const suffix =
      idx === 0 && customFirst
        ? customFirst
        : idx === 0 && feminine
          ? 'Primitiva'
          : t.titleSuffix;
    return {
      level: t.level,
      title: `${prefix} ${suffix}`,
      power: customPowers ? customPowers[idx] : t.power
    };
  });
}

const RAW_TOOLS = {
  axe: {
    itemIndex: 1,
    id: 'axe',
    key: 'axe',
    name: 'Hacha',
    fullName: 'Hacha de Leñador',
    roleLabel: 'Talar',
    beltSlot: true,
    iconKey: 'tool_axe',
    tiers: buildToolTiers('Hacha', true)
  },
  pickaxe: {
    itemIndex: 2,
    id: 'pickaxe',
    key: 'pickaxe',
    name: 'Pico',
    fullName: 'Pico de Minero',
    roleLabel: 'Minar',
    beltSlot: true,
    iconKey: 'tool_pickaxe',
    tiers: buildToolTiers('Pico', false)
  },
  hoe: {
    itemIndex: 3,
    id: 'hoe',
    key: 'hoe',
    name: 'Pala',
    fullName: 'Pala Agrícola',
    roleLabel: 'Plantar',
    beltSlot: true,
    iconKey: 'tool_hoe',
    tiers: buildToolTiers('Pala', true)
  },
  rod: {
    itemIndex: 4,
    id: 'rod',
    key: 'rod',
    name: 'Caña',
    fullName: 'Caña de Pescar',
    roleLabel: 'Pescar',
    beltSlot: true,
    iconKey: 'tool_rod',
    tiers: buildToolTiers('Caña', true, 'de Bambú', [1, 2, 3, 4, 5, 6])
  },
  hammer: {
    itemIndex: 5,
    id: 'hammer',
    key: 'hammer',
    name: 'Martillo',
    fullName: 'Martillo de Obra',
    roleLabel: 'Construir',
    beltSlot: false,
    iconKey: 'workbench',
    tiers: buildToolTiers('Martillo', false)
  }
};

// ============================================================================
// 6. MEJORAS DE BARCO
// ============================================================================

const RAW_SHIP_UPGRADES = {
  hull: [
    { level: 1, name: 'Barca Costera', cargo: 30, cost: 0 },
    { level: 2, name: 'Birreme Mercante', cargo: 55, cost: 160, reqItem: 'tablon_noble', reqQty: 4 },
    { level: 3, name: 'Trirreme Comercial', cargo: 95, cost: 420, reqItem: 'caoba', reqQty: 7 },
    { level: 4, name: 'Galeón del Olimpo', cargo: 165, cost: 920, reqItem: 'ebano', reqQty: 6 }
  ],
  sails: [
    { level: 1, name: 'Velas de Lino', discount: 1.0, speed: 1.0, cost: 0 },
    { level: 2, name: 'Velas del Egeo', discount: 0.8, speed: 1.35, cost: 140, reqItem: 'algodon', reqQty: 5 },
    { level: 3, name: 'Velas Latinas', discount: 0.6, speed: 1.75, cost: 360, reqItem: 'lingote_bronce', reqQty: 3 },
    { level: 4, name: 'Velas de Céfiro', discount: 0.4, speed: 2.3, cost: 800, reqItem: 'especias', reqQty: 5 }
  ]
};

// ============================================================================
// 7. COMPILACIÓN, REGISTRO NUMÉRICO E ÍNDICES O(1)
// ============================================================================

const ITEMS_BY_ID = Object.create(null);
const ITEMS_BY_CATEGORY = Object.create(null);
const COMPILED_ITEMS = [];

for (let i = 0; i < RAW_ITEMS.length; i++) {
  const raw = RAW_ITEMS[i];
  if (ITEMS_BY_ID[raw.id]) {
    throw new Error(`[items] ID de ítem duplicado: "${raw.id}"`);
  }
  const enriched = deepFreeze(attachNumericFields('item', raw, raw.itemIndex));
  COMPILED_ITEMS.push(enriched);
  ITEMS_BY_ID[enriched.id] = enriched;

  if (!ITEMS_BY_CATEGORY[enriched.category]) {
    ITEMS_BY_CATEGORY[enriched.category] = [];
  }
  ITEMS_BY_CATEGORY[enriched.category].push(enriched);
}

for (const catKey of Object.keys(ITEMS_BY_CATEGORY)) {
  Object.freeze(ITEMS_BY_CATEGORY[catKey]);
}

function compileCatalogMap(slotKey, rawMap) {
  const out = {};
  for (const [key, entry] of Object.entries(rawMap)) {
    out[key] = deepFreeze(attachNumericFields(slotKey, entry, entry.itemIndex ?? null));
  }
  return Object.freeze(out);
}

const COMPILED_WEAPONS = compileCatalogMap('weapon', RAW_WEAPONS);
const COMPILED_ARMORS = compileCatalogMap('armor', RAW_ARMORS);
const COMPILED_AMULETS = compileCatalogMap('amulet', RAW_AMULETS);
const COMPILED_TOOLS = compileCatalogMap('tool', RAW_TOOLS);

export const ITEMS_DATA = Object.freeze({
  items: Object.freeze(COMPILED_ITEMS),
  weapons: COMPILED_WEAPONS,
  armors: COMPILED_ARMORS,
  amulets: COMPILED_AMULETS,
  tools: COMPILED_TOOLS,
  shipUpgrades: deepFreeze(RAW_SHIP_UPGRADES)
});

const EMPTY_LIST = Object.freeze([]);
const RECIPE_SCROLLS_LIST = ITEMS_BY_CATEGORY.recipe_scroll || EMPTY_LIST;

// ============================================================================
// 8. CONSULTAS O(1) Y METADATOS VISUALES (ZERO-GC)
// ============================================================================

export function getItemById(id) {
  return (typeof id === 'string' && ITEMS_BY_ID[id]) || null;
}

export function getItemsByCategory(category) {
  return (typeof category === 'string' && ITEMS_BY_CATEGORY[category]) || EMPTY_LIST;
}

export function getRecipeScrolls() {
  return RECIPE_SCROLLS_LIST;
}

export function isRecipeScroll(itemOrId) {
  const item = typeof itemOrId === 'string' ? getItemById(itemOrId) : itemOrId;
  return Boolean(item && item.category === 'recipe_scroll' && item.teachesRecipeId);
}

export function getWeaponById(id) {
  return (typeof id === 'string' && COMPILED_WEAPONS[id]) || COMPILED_WEAPONS.none;
}

export function getArmorById(id) {
  return (typeof id === 'string' && COMPILED_ARMORS[id]) || COMPILED_ARMORS.none;
}

export function getAmuletById(id) {
  return (typeof id === 'string' && COMPILED_AMULETS[id]) || COMPILED_AMULETS.none;
}

export function getToolDef(toolKey) {
  return (typeof toolKey === 'string' && COMPILED_TOOLS[toolKey]) || null;
}

export function getToolTier(toolKey, level = 1) {
  const def = getToolDef(toolKey);
  if (!def || !def.tiers.length) return null;
  const idx = Math.max(0, Math.min(def.tiers.length - 1, (Math.floor(Number(level) || 1) - 1)));
  return def.tiers[idx];
}

/**
 * Resuelve cualquier código numérico del juego ("0-002", "0-002-+8-G1",
 * "3-002", "7-003", "8-002", "11-056") devolviendo tanto el parseo como la
 * definición completa del catálogo correspondiente.
 */
export function getCatalogEntryByCode(code) {
  const parsed = resolveGearByCode(code);
  if (!parsed) return null;

  let entry = null;
  if (parsed.slot === 'weapon') entry = COMPILED_WEAPONS[parsed.id] || null;
  else if (parsed.slot === 'armor') entry = COMPILED_ARMORS[parsed.id] || null;
  else if (parsed.slot === 'amulet') entry = COMPILED_AMULETS[parsed.id] || null;
  else if (parsed.slot === 'tool') entry = COMPILED_TOOLS[parsed.id] || null;
  else if (parsed.slot === 'item') entry = ITEMS_BY_ID[parsed.id] || null;

  return { ...parsed, entry };
}

const DEFAULT_VISUAL_META = Object.freeze({
  family: 'default',
  label: 'Objeto',
  color: '#f8f2e4',
  cssClass: 'item-glow-text'
});

function computeItemVisualMeta(item) {
  if (!item) return DEFAULT_VISUAL_META;

  const lv = item.materialLevel || item.tier || 1;
  const fam = item.visualFamily || item.category;

  if (fam === 'gem') {
    return Object.freeze({
      family: 'gem',
      label: 'Gema · Encastrar',
      color: '#38e57d',
      cssClass: 'item-glow-text item-cat-gem'
    });
  }
  if (fam === 'wood') {
    return Object.freeze({
      family: 'wood',
      label: `Madera · Nv. ${lv}`,
      color: '#c97a38',
      cssClass: 'item-glow-text item-cat-wood'
    });
  }
  if (fam === 'stone') {
    return Object.freeze({
      family: 'stone',
      label: `Piedra · Nv. ${lv}`,
      color: '#cbd5e1',
      cssClass: 'item-glow-text item-cat-ore'
    });
  }
  if (fam === 'ingot' || item.metalStage) {
    const stageLbl = item.metalStage === 3 ? `Lingote · Nv. ${lv}` : `Refinado · Nv. ${lv}`;
    return Object.freeze({
      family: 'ingot',
      label: stageLbl,
      color: '#f8ca54',
      cssClass: 'item-glow-text item-cat-ingot'
    });
  }
  if (fam === 'ore') {
    return Object.freeze({
      family: 'ore',
      label: `Mineral · Nv. ${lv}`,
      color: '#cbd5e1',
      cssClass: 'item-glow-text item-cat-ore'
    });
  }
  if (item.category === 'recipe_scroll') {
    return Object.freeze({
      family: 'recipe',
      label: 'Receta',
      color: '#fde047',
      cssClass: 'item-glow-text item-cat-recipe'
    });
  }
  if (item.category === 'consumable') {
    return Object.freeze({
      family: 'consumable',
      label: 'Consumible',
      color: '#4cc9f0',
      cssClass: 'item-glow-text item-cat-consum'
    });
  }

  return Object.freeze({
    family: item.category || 'default',
    label: `Material · Nv. ${lv}`,
    color: '#f8f2e4',
    cssClass: 'item-glow-text'
  });
}

const VISUAL_META_CACHE = Object.create(null);
for (let i = 0; i < COMPILED_ITEMS.length; i++) {
  const it = COMPILED_ITEMS[i];
  VISUAL_META_CACHE[it.id] = computeItemVisualMeta(it);
}

/**
 * Devuelve la familia visual, color, etiqueta de nivel y clase CSS con
 * delineado blanco brilloso (.item-glow-text) en O(1) y Zero-GC.
 */
export function getItemVisualMeta(itemOrId) {
  if (!itemOrId) return DEFAULT_VISUAL_META;
  if (typeof itemOrId === 'string') {
    return VISUAL_META_CACHE[itemOrId] || DEFAULT_VISUAL_META;
  }
  if (itemOrId.id && VISUAL_META_CACHE[itemOrId.id]) {
    return VISUAL_META_CACHE[itemOrId.id];
  }
  return computeItemVisualMeta(itemOrId);
}
