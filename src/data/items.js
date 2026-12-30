// ============================================================================
// Mercadere — Catálogo Maestro de Ítems, Herramientas, Equipo 3D y Recetas
// ============================================================================
// - Armas y pecheras: únicamente piezas respaldadas por modelos .glb reales.
// - Herramientas de cinturón: Hacha (talar), Pico (minar), Pala (plantar),
//   Caña (pescar), creables en Nv.1 y mejorables en el Herrero (Nv.1 -> Nv.6).
// - Pergaminos de Recetas: botín exclusivo de Monstruos Finales, aprendibles.
// ============================================================================

export const BELT_TOOL_KEYS = Object.freeze(['axe', 'pickaxe', 'hoe', 'rod']);

export const ITEMS_DATA = {
  items: [
    // ========================================================================
    // Maderas y Resinas
    // ========================================================================
    { id: 'roble', name: 'Madera de Olivo', iconKey: 'roble', category: 'wood', rarity: 'common', basePrice: 9, volatility: 0.14, tier: 1, buyable: true, source: 'Puerto / Tala', desc: 'Troncos resistentes de los bosques helénicos.' },
    { id: 'pino', name: 'Ciprés del Egeo', iconKey: 'pino', category: 'wood', rarity: 'common', basePrice: 16, volatility: 0.16, tier: 1, buyable: true, source: 'Puerto / Tala', desc: 'Madera aromática muy apreciada para construcción y barcos.' },
    { id: 'caoba', name: 'Cedro Dorado', iconKey: 'caoba', category: 'wood', rarity: 'uncommon', basePrice: 34, volatility: 0.22, tier: 2, buyable: true, source: 'Puerto / Tala', desc: 'Madera noble rojiza de costas tropicales.' },
    { id: 'ebano', name: 'Ébano Mítico', iconKey: 'ebano', category: 'wood', rarity: 'rare', basePrice: 74, volatility: 0.26, tier: 3, buyable: false, source: 'Recolección', desc: 'Madera oscura casi indestructible para obras reales.' },
    { id: 'resina_ambar', name: 'Ámbar del Olivo', iconKey: 'resina_ambar', category: 'wood', rarity: 'uncommon', basePrice: 32, volatility: 0.20, tier: 2, buyable: false, source: 'Recolección', desc: 'Resina fosilizada usada en joyería y alquimia.' },

    // ========================================================================
    // Minerales y Gemas
    // ========================================================================
    { id: 'piedra', name: 'Caliza Antigua', iconKey: 'piedra', category: 'ore', rarity: 'common', basePrice: 8, volatility: 0.12, tier: 1, buyable: true, source: 'Puerto / Minería', desc: 'Piedra blanca de cantera para muros y templos.' },
    { id: 'carbon', name: 'Carbón de Fragua', iconKey: 'carbon', category: 'ore', rarity: 'common', basePrice: 14, volatility: 0.15, tier: 1, buyable: true, source: 'Puerto / Minería', desc: 'Combustible esencial para fundir acero y metales nobles.' },
    { id: 'cobre', name: 'Mineral de Cobre', iconKey: 'cobre', category: 'ore', rarity: 'common', basePrice: 19, volatility: 0.18, tier: 1, buyable: true, source: 'Puerto / Minería', desc: 'Veta metálica cobriza lista para fundir bronce.' },
    { id: 'hierro', name: 'Mineral de Hierro', iconKey: 'hierro', category: 'ore', rarity: 'uncommon', basePrice: 36, volatility: 0.20, tier: 2, buyable: true, source: 'Puerto / Minería', desc: 'Hierro denso de cuevas y montañas volcánicas.' },
    { id: 'plata', name: 'Mineral de Plata', iconKey: 'plata', category: 'ore', rarity: 'uncommon', basePrice: 52, volatility: 0.24, tier: 2, buyable: false, source: 'Minería', desc: 'Metal lunar muy valorado por orfebres.' },
    { id: 'oro_mineral', name: 'Veta de Oro Puro', iconKey: 'oro_mineral', category: 'ore', rarity: 'rare', basePrice: 82, volatility: 0.28, tier: 3, buyable: false, source: 'Minería', desc: 'Roca cargada de pepitas de oro reluciente.' },
    { id: 'rubi', name: 'Rubí Volcánico', iconKey: 'rubi', category: 'ore', rarity: 'epic', basePrice: 128, volatility: 0.30, tier: 3, buyable: false, source: 'Minería', desc: 'Gema carmesí forjada en el corazón de Hefesto.' },
    { id: 'mitril', name: 'Cristal Oricalco', iconKey: 'mitril', category: 'ore', rarity: 'mythic', basePrice: 165, volatility: 0.34, tier: 4, buyable: false, source: 'Minería', desc: 'Cristal mítico azul celeste de energía titánica.' },

    // ========================================================================
    // Pesca
    // ========================================================================
    { id: 'sardina', name: 'Sardina del Egeo', iconKey: 'sardina', category: 'fish', rarity: 'common', basePrice: 11, volatility: 0.18, tier: 1, buyable: true, source: 'Puerto / Pesca', desc: 'Captura fresca común en costas tranquilas.' },
    { id: 'atun', name: 'Atún Plateado', iconKey: 'atun', category: 'fish', rarity: 'uncommon', basePrice: 26, volatility: 0.20, tier: 1, buyable: true, source: 'Puerto / Pesca', desc: 'Pez vigoroso de aguas profundas.' },
    { id: 'langosta', name: 'Langosta Coralina', iconKey: 'langosta', category: 'fish', rarity: 'rare', basePrice: 56, volatility: 0.25, tier: 2, buyable: false, source: 'Pesca', desc: 'Manjar real muy cotizado en puertos ricos.' },
    { id: 'perla', name: 'Perla de Poseidón', iconKey: 'perla', category: 'fish', rarity: 'epic', basePrice: 120, volatility: 0.32, tier: 3, buyable: false, source: 'Pesca', desc: 'Perla luminosa usada en coronas y amuletos.' },

    // ========================================================================
    // Cultivos y Hierbas (Solo se plantan en la Isla Privada)
    // ========================================================================
    { id: 'trigo', name: 'Trigo Dorado', iconKey: 'trigo', category: 'crop', rarity: 'common', basePrice: 15, volatility: 0.16, tier: 1, buyable: true, source: 'Puerto / Granja', desc: 'Base de provisiones y pan de miel.' },
    { id: 'algodon', name: 'Aceituna Real', iconKey: 'algodon', category: 'crop', rarity: 'common', basePrice: 28, volatility: 0.20, tier: 1, buyable: true, source: 'Puerto / Granja', desc: 'Fruto sagrado para prensar ánforas de aceite.' },
    { id: 'hierba_olimpo', name: 'Hierba de Asclepio', iconKey: 'hierba_olimpo', category: 'crop', rarity: 'uncommon', basePrice: 30, volatility: 0.18, tier: 1, buyable: false, source: 'Granja / Recolección', desc: 'Planta medicinal que potencia pociones y elíxires.' },
    { id: 'cafe', name: 'Uva de Dioniso', iconKey: 'cafe', category: 'crop', rarity: 'uncommon', basePrice: 48, volatility: 0.24, tier: 2, buyable: true, source: 'Puerto / Granja', desc: 'Racimo dulce para elaborar vino imperial.' },
    { id: 'especias', name: 'Azafrán Exótico', iconKey: 'especias', category: 'crop', rarity: 'rare', basePrice: 88, volatility: 0.30, tier: 3, buyable: false, source: 'Granja', desc: 'Especia legendaria que vale su peso en oro.' },

    // ========================================================================
    // Semillas
    // ========================================================================
    { id: 'semilla_trigo', name: 'Semilla de Trigo', iconKey: 'semilla_trigo', category: 'seed', rarity: 'common', basePrice: 5, volatility: 0.08, tier: 1, buyable: true, source: 'Mercado', growsInto: 'trigo', growSeconds: 16, yield: 2, desc: 'Se siembra con la Pala en tu Isla Privada.' },
    { id: 'semilla_algodon', name: 'Brote de Olivo', iconKey: 'semilla_algodon', category: 'seed', rarity: 'common', basePrice: 11, volatility: 0.10, tier: 1, buyable: true, source: 'Mercado', growsInto: 'algodon', growSeconds: 24, yield: 2, desc: 'Produce Aceituna Real en tu Isla Privada.' },
    { id: 'semilla_cafe', name: 'Vid Ancestral', iconKey: 'semilla_cafe', category: 'seed', rarity: 'uncommon', basePrice: 20, volatility: 0.12, tier: 2, buyable: true, source: 'Mercado', growsInto: 'cafe', growSeconds: 32, yield: 2, desc: 'Da cosechas de Uva de Dioniso en tu Isla Privada.' },
    { id: 'semilla_especias', name: 'Bulbo de Azafrán', iconKey: 'semilla_especias', category: 'seed', rarity: 'rare', basePrice: 36, volatility: 0.14, tier: 3, buyable: true, source: 'Mercado', growsInto: 'especias', growSeconds: 42, yield: 2, desc: 'Cultivo exótico de altísima rentabilidad.' },

    // ========================================================================
    // Pergaminos de Recetas (Botín de Monstruos Finales — Aprendibles)
    // ========================================================================
    { id: 'receta_maza_llanura', name: 'Receta: Maza de la Llanura', iconKey: 'recipe_scroll', category: 'recipe_scroll', rarity: 'uncommon', basePrice: 90, volatility: 0.05, tier: 1, buyable: false, teachesRecipeId: 'craft_gl_mace', source: 'Monstruo Final', desc: 'Usa este pergamino para aprender a forjar la Maza Guardia de la Llanura.' },
    { id: 'receta_coraza_llanura', name: 'Receta: Coraza de la Llanura', iconKey: 'recipe_scroll', category: 'recipe_scroll', rarity: 'uncommon', basePrice: 110, volatility: 0.05, tier: 1, buyable: false, teachesRecipeId: 'craft_gl_chest', source: 'Monstruo Final', desc: 'Usa este pergamino para aprender a forjar la Coraza Guardia de la Llanura.' },
    { id: 'receta_casco_llanura', name: 'Receta: Casco de la Llanura', iconKey: 'recipe_scroll', category: 'recipe_scroll', rarity: 'uncommon', basePrice: 95, volatility: 0.05, tier: 1, buyable: false, teachesRecipeId: 'craft_gl_helmet', source: 'Monstruo Final', desc: 'Usa este pergamino para aprender a forjar el Casco Guardia de la Llanura.' },
    { id: 'receta_escudo_llanura', name: 'Receta: Escudo de la Llanura', iconKey: 'recipe_scroll', category: 'recipe_scroll', rarity: 'uncommon', basePrice: 100, volatility: 0.05, tier: 1, buyable: false, teachesRecipeId: 'craft_gl_shield', source: 'Monstruo Final', desc: 'Usa este pergamino para aprender a forjar el Escudo Guardia de la Llanura.' },
    { id: 'receta_nectar_olimpo', name: 'Receta: Néctar del Olimpo', iconKey: 'recipe_scroll', category: 'recipe_scroll', rarity: 'rare', basePrice: 140, volatility: 0.05, tier: 2, buyable: false, teachesRecipeId: 'craft_nectar_olimpo', source: 'Monstruo Final', desc: 'Usa este pergamino para aprender a destilar Néctar del Olimpo.' },
    { id: 'receta_caliz_rubi', name: 'Receta: Cáliz de Oro y Rubí', iconKey: 'recipe_scroll', category: 'recipe_scroll', rarity: 'epic', basePrice: 185, volatility: 0.05, tier: 3, buyable: false, teachesRecipeId: 'craft_caliz_rubi', source: 'Monstruo Final', desc: 'Usa este pergamino para aprender a labrar el Cáliz de Oro y Rubí.' },
    { id: 'receta_lingote_oricalco', name: 'Receta: Lingote de Oricalco', iconKey: 'recipe_scroll', category: 'recipe_scroll', rarity: 'mythic', basePrice: 240, volatility: 0.05, tier: 4, buyable: false, teachesRecipeId: 'smelt_oricalco', source: 'Monstruo Final', desc: 'Usa este pergamino para aprender a fundir Lingotes de Oricalco.' },
    { id: 'receta_talisman_titan', name: 'Receta: Talismán del Olimpo', iconKey: 'recipe_scroll', category: 'recipe_scroll', rarity: 'mythic', basePrice: 280, volatility: 0.05, tier: 4, buyable: false, teachesRecipeId: 'craft_talisman_titan', source: 'Monstruo Final', desc: 'Usa este pergamino para aprender a forjar el Talismán del Olimpo.' },

    // ========================================================================
    // Piezas Especiales de Forja (Solo botín de combate)
    // ========================================================================
    { id: 'pieza_filo_bronce', name: 'Filo Quebrado de Bronce', iconKey: 'pieza_filo_bronce', category: 'forge_part', rarity: 'uncommon', basePrice: 38, volatility: 0.12, tier: 1, buyable: false, source: 'Botín de Combate', desc: 'Fragmento metálico usado en forja avanzada.' },
    { id: 'pieza_asta_hierro', name: 'Asta Hoplita Templada', iconKey: 'pieza_asta_hierro', category: 'forge_part', rarity: 'rare', basePrice: 68, volatility: 0.14, tier: 2, buyable: false, source: 'Botín de Sátiros / Esqueletos', desc: 'Asta reforzada de combate.' },
    { id: 'pieza_empunadura_espartana', name: 'Empuñadura Espartana', iconKey: 'pieza_empunadura_espartana', category: 'forge_part', rarity: 'epic', basePrice: 115, volatility: 0.16, tier: 3, buyable: false, source: 'Botín de Hoplitas / Élites', desc: 'Empuñadura de guerra templada.' },
    { id: 'pieza_nucleo_forja', name: 'Núcleo de Forja Titánica', iconKey: 'pieza_nucleo_forja', category: 'forge_part', rarity: 'mythic', basePrice: 210, volatility: 0.18, tier: 4, buyable: false, source: 'Botín de Colosos / Jefes', desc: 'Núcleo mítico para aleaciones de Oricalco.' },

    // ========================================================================
    // Botín de Monstruos
    // ========================================================================
    { id: 'piel_jabali', name: 'Piel de Jabalí', iconKey: 'piel_jabali', category: 'monster', rarity: 'common', basePrice: 22, volatility: 0.18, tier: 1, buyable: false, source: 'Caza', desc: 'Cuero grueso para armaduras y bolsas.' },
    { id: 'colmillo_jabali', name: 'Colmillo Afilado', iconKey: 'colmillo_jabali', category: 'monster', rarity: 'uncommon', basePrice: 34, volatility: 0.20, tier: 1, buyable: false, source: 'Caza', desc: 'Trofeo feroz usado en amuletos de fuerza.' },
    { id: 'cuerno_satiro', name: 'Cuerno de Sátiro', iconKey: 'cuerno_satiro', category: 'monster', rarity: 'uncommon', basePrice: 40, volatility: 0.22, tier: 2, buyable: false, source: 'Caza', desc: 'Componente alquímico y de forja guerrera.' },
    { id: 'hueso_antiguo', name: 'Reliquia Hoplita', iconKey: 'hueso_antiguo', category: 'monster', rarity: 'rare', basePrice: 68, volatility: 0.25, tier: 3, buyable: false, source: 'Caza', desc: 'Emblema ancestral de guerreros caídos.' },
    { id: 'nucleo_obsidiana', name: 'Núcleo Titánico', iconKey: 'nucleo_obsidiana', category: 'monster', rarity: 'mythic', basePrice: 145, volatility: 0.30, tier: 4, buyable: false, source: 'Caza', desc: 'Corazón ardiente de un Coloso de Obsidiana.' },

    // ========================================================================
    // Materiales Refinados (Nivel 2 Horno: Metales Refinados | Nivel 3 Herrero: Lingotes)
    // ========================================================================
    { id: 'tablon_noble', name: 'Tablón Labrado', iconKey: 'tablon_noble', category: 'refined', rarity: 'common', basePrice: 28, volatility: 0.14, tier: 1, buyable: false, source: 'Mesa de Crafteo', desc: 'Madera cepillada para barcos, armas y casas.' },
    { id: 'palo', name: 'Palo de Madera', iconKey: 'roble', category: 'refined', rarity: 'common', basePrice: 6, volatility: 0.10, tier: 1, buyable: false, source: 'Fabricar 3×3', desc: 'Mango tallado para herramientas, espadas y antorchas.' },
    { id: 'antorcha', name: 'Antorcha', iconKey: 'campfire', category: 'refined', rarity: 'common', basePrice: 12, volatility: 0.10, tier: 1, buyable: false, source: 'Fabricar 3×3', desc: 'Antorcha encendida con carbón y palo.' },
    { id: 'pico_madera', name: 'Pico de Madera', iconKey: 'tool_pickaxe', category: 'refined', rarity: 'common', basePrice: 22, volatility: 0.10, tier: 1, buyable: false, source: 'Fabricar 3×3', desc: 'Pico básico fabricado con tablones y palos.' },
    { id: 'espada_madera', name: 'Espada de Madera', iconKey: 'lanza_primitiva', category: 'refined', rarity: 'common', basePrice: 20, volatility: 0.10, tier: 1, buyable: false, source: 'Fabricar 3×3', desc: 'Espada ligera tallada en madera labrada.' },
    { id: 'bloque_marmol', name: 'Bloque de Mármol', iconKey: 'bloque_marmol', category: 'refined', rarity: 'common', basePrice: 32, volatility: 0.14, tier: 1, buyable: false, source: 'Mesa de Crafteo', desc: 'Bloque tallado para templos y esculturas.' },
    { id: 'cuero_curtido', name: 'Cuero Curtido', iconKey: 'cuero_curtido', category: 'refined', rarity: 'uncommon', basePrice: 54, volatility: 0.16, tier: 1, buyable: false, source: 'Mesa de Crafteo', desc: 'Cuero tratado y cosido con remaches para armaduras.' },

    // Nivel 2 — Metales Refinados (obtenidos en el Horno de Fundición con Madera)
    { id: 'cobre_refinado', name: 'Cobre Refinado', iconKey: 'cobre_refinado', category: 'refined', metalStage: 2, rarity: 'uncommon', basePrice: 36, volatility: 0.16, tier: 1, buyable: false, source: 'Horno de Fundición (Nv.2)', desc: 'Metal Nivel 2 purificado en Horno con Madera. Sirve para Set Guardia de la Llanura y forjar Lingotes en el Herrero.' },
    { id: 'hierro_refinado', name: 'Hierro Refinado', iconKey: 'hierro_refinado', category: 'refined', metalStage: 2, rarity: 'uncommon', basePrice: 54, volatility: 0.18, tier: 2, buyable: false, source: 'Horno de Fundición (Nv.2)', desc: 'Metal Nivel 2 purificado en Horno con Madera. Sirve para equipo inicial y forjar Lingotes en el Herrero.' },
    { id: 'plata_refinada', name: 'Plata Refinada', iconKey: 'plata_refinada', category: 'refined', metalStage: 2, rarity: 'rare', basePrice: 82, volatility: 0.20, tier: 2, buyable: false, source: 'Horno de Fundición (Nv.2)', desc: 'Metal lunar Nivel 2 purificado en Horno. Llévalo al Herrero para forjar Lingotes de Plata.' },
    { id: 'oro_refinado', name: 'Oro Refinado', iconKey: 'oro_refinado', category: 'refined', metalStage: 2, rarity: 'epic', basePrice: 135, volatility: 0.22, tier: 3, buyable: false, source: 'Horno de Fundición (Nv.2)', desc: 'Oro puro Nivel 2 obtenido en Horno. Llévalo al Herrero para forjar Lingotes de Oro Real.' },
    { id: 'oricalco_refinado', name: 'Oricalco Refinado', iconKey: 'oricalco_refinado', category: 'refined', metalStage: 2, rarity: 'mythic', basePrice: 240, volatility: 0.25, tier: 4, buyable: false, source: 'Horno de Fundición (Nv.2)', desc: 'Cristal metálico Nivel 2 fundido en Horno. Llévalo al Herrero para forjar Lingotes de Oricalco.' },

    // Nivel 3 — Lingotes Forjados (creados en el Herrero a partir de Metales Refinados)
    { id: 'lingote_bronce', name: 'Lingote de Bronce', iconKey: 'lingote_bronce', category: 'refined', metalStage: 3, rarity: 'uncommon', basePrice: 64, volatility: 0.18, tier: 2, buyable: false, source: 'Herrero (Nv.3)', desc: 'Lingote Nivel 3 forjado por el Herrero con Cobre Refinado. Exigido para mejorar herramientas y obras.' },
    { id: 'lingote_hierro', name: 'Lingote de Hierro', iconKey: 'lingote_hierro', category: 'refined', metalStage: 3, rarity: 'uncommon', basePrice: 88, volatility: 0.19, tier: 2, buyable: false, source: 'Herrero (Nv.3)', desc: 'Lingote Nivel 3 forjado por el Herrero con Hierro Refinado. Base de herramientas y acero.' },
    { id: 'lingote_plata', name: 'Lingote de Plata', iconKey: 'lingote_plata', category: 'refined', metalStage: 3, rarity: 'rare', basePrice: 128, volatility: 0.21, tier: 3, buyable: false, source: 'Herrero (Nv.3)', desc: 'Lingote Nivel 3 forjado por el Herrero con Plata Refinada. Exigido para equipo y herramientas rúnicas.' },
    { id: 'lingote_acero', name: 'Lingote de Acero', iconKey: 'lingote_acero', category: 'refined', metalStage: 3, rarity: 'rare', basePrice: 136, volatility: 0.20, tier: 3, buyable: false, source: 'Herrero (Nv.3)', desc: 'Lingote Nivel 3 templado por el Herrero con Hierro Refinado y Carbón para equipo de élite.' },
    { id: 'lingote_oro', name: 'Lingote de Oro Real', iconKey: 'lingote_oro', category: 'refined', metalStage: 3, rarity: 'epic', basePrice: 230, volatility: 0.24, tier: 3, buyable: false, source: 'Herrero (Nv.3)', desc: 'Lingote Nivel 3 forjado por el Herrero con Oro Refinado para reliquias y herramientas imperiales.' },
    { id: 'lingote_oricalco', name: 'Lingote de Oricalco', iconKey: 'lingote_oricalco', category: 'refined', metalStage: 3, rarity: 'mythic', basePrice: 410, volatility: 0.28, tier: 4, buyable: false, source: 'Herrero (Nv.3)', desc: 'Lingote Nivel 3 mítico forjado por el Herrero con Oricalco Refinado y Oro Real.' },

    // ========================================================================
    // Mercancía de Lujo
    // ========================================================================
    { id: 'anfora_aceite', name: 'Ánfora de Aceite', iconKey: 'anfora_aceite', category: 'luxury', rarity: 'uncommon', basePrice: 96, volatility: 0.26, tier: 2, buyable: false, source: 'Crafteo', desc: 'Cerámica sellada de exportación mediterránea.' },
    { id: 'vino_egeo', name: 'Vino del Olimpo', iconKey: 'vino_egeo', category: 'luxury', rarity: 'rare', basePrice: 155, volatility: 0.28, tier: 2, buyable: false, source: 'Crafteo', desc: 'Reserva imperial codiciada en Acrópolis Dorada.' },
    { id: 'caliz_rubi', name: 'Cáliz de Oro y Rubí', iconKey: 'caliz_rubi', category: 'luxury', rarity: 'epic', basePrice: 360, volatility: 0.30, tier: 3, buyable: false, source: 'Crafteo', desc: 'Copa real engastada con rubí volcánico.' },
    { id: 'joya_perla', name: 'Diadema de Perla', iconKey: 'joya_perla', category: 'luxury', rarity: 'epic', basePrice: 310, volatility: 0.32, tier: 3, buyable: false, source: 'Crafteo', desc: 'Corona marina digna de un arconte.' },
    { id: 'estatua_bronce', name: 'Estatua Helénica', iconKey: 'estatua_bronce', category: 'luxury', rarity: 'rare', basePrice: 235, volatility: 0.26, tier: 3, buyable: false, source: 'Crafteo', desc: 'Obra maestra de mármol y bronce pulido.' },

    // ========================================================================
    // Consumibles RPG
    // ========================================================================
    { id: 'pan_dorado', name: 'Pan de Miel', iconKey: 'pan_dorado', category: 'consumable', rarity: 'common', basePrice: 24, volatility: 0.10, tier: 1, buyable: true, source: 'Puerto / Cocina', healHp: 28, healEnergy: 48, desc: 'Restaura +28 HP y +48 Energía.' },
    { id: 'pocion_ambrosia', name: 'Poción de Ambrosía', iconKey: 'pocion_ambrosia', category: 'consumable', rarity: 'uncommon', basePrice: 32, volatility: 0.10, tier: 1, buyable: true, source: 'Mercader / Alquimia', healHp: 60, healEnergy: 15, desc: 'Restaura +60 HP y +15 Energía al instante.' },
    { id: 'elixir_vigor', name: 'Elíxir de Hermes', iconKey: 'elixir_vigor', category: 'consumable', rarity: 'rare', basePrice: 62, volatility: 0.12, tier: 2, buyable: true, source: 'Mercader / Alquimia', healHp: 80, healEnergy: 80, desc: 'Restaura +80 HP y +80 Energía.' },
    { id: 'nectar_olimpo', name: 'Néctar del Olimpo', iconKey: 'nectar_olimpo', category: 'consumable', rarity: 'epic', basePrice: 120, volatility: 0.15, tier: 3, buyable: false, source: 'Alquimia', healHp: 160, healEnergy: 120, desc: 'Bebida dorada divina que sana casi toda la vida.' },

    // ========================================================================
    // Edificios y Estaciones Colocables (Solo Isla Privada)
    // ========================================================================
    { id: 'kit_campfire', name: 'Hoguera de Campamento', iconKey: 'campfire', category: 'building', invGroup: 'buildings', buildingId: 'campfire', rarity: 'common', basePrice: 25, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo a Mano', desc: 'Colócala en tu Isla Privada para descansar gratis y recuperar 100% HP y Energía.' },
    { id: 'kit_workbench', name: 'Mesa de Crafteo', iconKey: 'workbench', category: 'building', invGroup: 'tools', buildingId: 'workbench', rarity: 'common', basePrice: 40, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo a Mano', desc: 'Colócala en tu Isla Privada para desbloquear Horno, Baúl, Mesa de Construcción y crafteo libre.' },
    { id: 'kit_build_table', name: 'Mesa de Construcción', iconKey: 'build_temple', category: 'building', invGroup: 'tools', buildingId: 'build_table', rarity: 'common', basePrice: 55, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo', desc: 'Colócala en tu Isla Privada para fabricar estaciones y edificios.' },
    { id: 'kit_furnace', name: 'Horno de Fundición', iconKey: 'furnace', category: 'building', invGroup: 'tools', buildingId: 'furnace', rarity: 'uncommon', basePrice: 65, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo', desc: 'Colócalo en tu Isla Privada para refinar minerales con Madera (50% base + 1%/nivel).' },
    { id: 'kit_storage_chest', name: 'Baúl de Almacenamiento', iconKey: 'storage_chest', category: 'building', invGroup: 'tools', buildingId: 'storage_chest', rarity: 'common', basePrice: 50, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo', desc: 'Almacenamiento ampliable (+6 ranuras por nivel en la Mesa de Trabajo).' },
    { id: 'kit_farm_terrace', name: 'Parcela de Granja', iconKey: 'farm_terrace', category: 'building', invGroup: 'tools', buildingId: 'farm_terrace', rarity: 'common', basePrice: 30, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo', desc: 'Colócala en tu Isla Privada para sembrar cultivos con tu Pala.' },
    { id: 'kit_stone_cottage', name: 'Casita de Piedra', iconKey: 'refuge_house', category: 'building', invGroup: 'buildings', buildingId: 'stone_cottage', rarity: 'common', basePrice: 100, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo', desc: 'Primera casita con cama para tu Isla Privada. Permite descansar al 100% HP/EN gratis.' },
    { id: 'kit_refuge_house', name: 'Refugio Personal', iconKey: 'refuge_house', category: 'building', invGroup: 'buildings', buildingId: 'refuge_house', rarity: 'uncommon', basePrice: 120, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo', desc: 'Descanso gratis al 100% HP/EN y +20 Energía máx. por nivel.' },
    { id: 'kit_healing_shrine', name: 'Templo de Asclepio', iconKey: 'healing_shrine', category: 'building', invGroup: 'buildings', buildingId: 'healing_shrine', rarity: 'rare', basePrice: 220, volatility: 0.05, tier: 2, buyable: false, source: 'Crafteo', desc: 'Edificio Único: +25/+50/+75 HP máx. global y regeneración pasiva.' },
    { id: 'kit_alchemy_tower', name: 'Torre Alquímica', iconKey: 'alchemy_tower', category: 'building', invGroup: 'buildings', buildingId: 'alchemy_tower', rarity: 'rare', basePrice: 240, volatility: 0.05, tier: 2, buyable: false, source: 'Crafteo', desc: 'Edificio Único: probabilidad de +1 poción extra gratis al destilar.' },
    { id: 'kit_private_shipyard', name: 'Astillero Privado', iconKey: 'private_shipyard', category: 'building', invGroup: 'buildings', buildingId: 'private_shipyard', rarity: 'rare', basePrice: 250, volatility: 0.05, tier: 2, buyable: false, source: 'Crafteo', desc: 'Edificio Único: reduce costo y tiempo de viaje entre islas.' },
    { id: 'kit_treasure_vault', name: 'Cámara del Tesoro', iconKey: 'treasure_vault', category: 'building', invGroup: 'buildings', buildingId: 'treasure_vault', rarity: 'epic', basePrice: 280, volatility: 0.05, tier: 3, buyable: false, source: 'Crafteo', desc: 'Edificio Único: +5%/+10%/+15% precio de venta global y +6 ranuras por baúl.' },
    { id: 'kit_hephaestus_anvil', name: 'Yunque de Hefesto', iconKey: 'hephaestus_anvil', category: 'building', invGroup: 'buildings', buildingId: 'hephaestus_anvil', rarity: 'epic', basePrice: 270, volatility: 0.05, tier: 3, buyable: false, source: 'Crafteo', desc: 'Edificio Único: mayor probabilidad de Obra Maestra y descuento al forjar.' },
    { id: 'kit_bronze_brazier', name: 'Brasero Olímpico', iconKey: 'bronze_brazier', category: 'building', invGroup: 'buildings', buildingId: 'bronze_brazier', rarity: 'common', basePrice: 45, volatility: 0.05, tier: 1, buyable: false, source: 'Crafteo', desc: 'Brasero ceremonial de bronce para tu Isla Privada.' }
  ],

  // ==========================================================================
  // ARMAS (Arma Primitiva inicial + Modelos .glb)
  // ==========================================================================
  weapons: {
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
      desc: 'Asta de madera con punta de piedra tallada. Ideal para cazar jabalíes y conseguir tus primeras pieles.'
    },
    gl_mace: {
      id: 'gl_mace',
      setId: 'set_guardia_llanura',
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
    }
  },

  // ==========================================================================
  // PECHERAS (Únicamente modelos .glb cargados)
  // ==========================================================================
  armors: {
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
    }
  },

  // ==========================================================================
  // RELIQUIAS Y AMULETOS
  // ==========================================================================
  amulets: {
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
      id: 'anillo_rubi',
      name: 'Anillo de Rubí Volcánico',
      iconKey: 'anillo_rubi',
      rarity: 'epic',
      atk: 14,
      def: 5,
      bonusHp: 45,
      tradePct: 6,
      desc: 'Fuego de Hefesto en tu mano: +14 ATK, +5 DEF, +45 HP, +6% comercio.'
    },
    talisman_titan: {
      id: 'talisman_titan',
      name: 'Talismán del Olimpo',
      iconKey: 'talisman_titan',
      rarity: 'mythic',
      atk: 20,
      def: 10,
      bonusHp: 90,
      tradePct: 18,
      desc: 'Reliquia suprema de oricalco y rubí: poder y fortuna inigualables.'
    }
  },

  // ==========================================================================
  // HERRAMIENTAS (Cinturón: Hacha, Pico, Pala, Caña — Nv.1 craft, Nv.2-6 Herrero)
  // ==========================================================================
  tools: {
    axe: {
      key: 'axe',
      name: 'Hacha',
      fullName: 'Hacha de Leñador',
      roleLabel: 'Talar',
      beltSlot: true,
      iconKey: 'tool_axe',
      tiers: [
        { level: 1, title: 'Hacha Primitiva', power: 10 },
        { level: 2, title: 'Hacha de Hierro Forjado', power: 18 },
        { level: 3, title: 'Hacha de Bronce Templado', power: 28 },
        { level: 4, title: 'Hacha de Plata Rúnica', power: 40 },
        { level: 5, title: 'Hacha de Acero Imperial', power: 55 },
        { level: 6, title: 'Hacha de Mitril Mítico', power: 75 }
      ]
    },
    pickaxe: {
      key: 'pickaxe',
      name: 'Pico',
      fullName: 'Pico de Minero',
      roleLabel: 'Minar',
      beltSlot: true,
      iconKey: 'tool_pickaxe',
      tiers: [
        { level: 1, title: 'Pico Primitivo', power: 10 },
        { level: 2, title: 'Pico de Hierro Forjado', power: 18 },
        { level: 3, title: 'Pico de Bronce Templado', power: 28 },
        { level: 4, title: 'Pico de Plata Rúnica', power: 40 },
        { level: 5, title: 'Pico de Acero Imperial', power: 55 },
        { level: 6, title: 'Pico de Mitril Mítico', power: 75 }
      ]
    },
    hoe: {
      key: 'hoe',
      name: 'Pala',
      fullName: 'Pala Agrícola',
      roleLabel: 'Plantar',
      beltSlot: true,
      iconKey: 'tool_hoe',
      tiers: [
        { level: 1, title: 'Pala Primitiva', power: 10 },
        { level: 2, title: 'Pala de Hierro Forjado', power: 18 },
        { level: 3, title: 'Pala de Bronce Templado', power: 28 },
        { level: 4, title: 'Pala de Plata Rúnica', power: 40 },
        { level: 5, title: 'Pala de Acero Imperial', power: 55 },
        { level: 6, title: 'Pala de Mitril Mítico', power: 75 }
      ]
    },
    rod: {
      key: 'rod',
      name: 'Caña',
      fullName: 'Caña de Pescar',
      roleLabel: 'Pescar',
      beltSlot: true,
      iconKey: 'tool_rod',
      tiers: [
        { level: 1, title: 'Caña de Bambú', power: 1 },
        { level: 2, title: 'Caña de Hierro Forjado', power: 2 },
        { level: 3, title: 'Caña de Bronce Templado', power: 3 },
        { level: 4, title: 'Caña de Plata Rúnica', power: 4 },
        { level: 5, title: 'Caña de Acero Imperial', power: 5 },
        { level: 6, title: 'Caña de Mitril Mítico', power: 6 }
      ]
    },
    hammer: {
      key: 'hammer',
      name: 'Martillo',
      fullName: 'Martillo de Obra',
      roleLabel: 'Construir',
      beltSlot: false,
      iconKey: 'workbench',
      tiers: [
        { level: 1, title: 'Martillo Primitivo', power: 10 },
        { level: 2, title: 'Martillo de Hierro Forjado', power: 18 },
        { level: 3, title: 'Martillo de Bronce Templado', power: 28 },
        { level: 4, title: 'Martillo de Plata Rúnica', power: 40 },
        { level: 5, title: 'Martillo de Acero Imperial', power: 55 },
        { level: 6, title: 'Martillo de Mitril Mítico', power: 75 }
      ]
    }
  },

  // ==========================================================================
  // MEJORAS DE BARCO
  // ==========================================================================
  shipUpgrades: {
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
  }
};

export function getItemById(id) {
  return ITEMS_DATA.items.find((it) => it.id === id) || null;
}

export function getRecipeScrolls() {
  return ITEMS_DATA.items.filter((it) => it.category === 'recipe_scroll');
}

export function isRecipeScroll(itemOrId) {
  const item = typeof itemOrId === 'string' ? getItemById(itemOrId) : itemOrId;
  return Boolean(item && item.category === 'recipe_scroll' && item.teachesRecipeId);
}
