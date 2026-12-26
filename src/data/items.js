export const ITEMS_DATA = {
  items: [
    // Maderas y Resinas
    { id: 'roble', name: 'Madera de Olivo', iconKey: 'roble', category: 'wood', rarity: 'common', basePrice: 9, volatility: 0.14, tier: 1, buyable: true, source: 'Puerto / Tala', desc: 'Troncos resistentes de los bosques helénicos.' },
    { id: 'pino', name: 'Ciprés del Egeo', iconKey: 'pino', category: 'wood', rarity: 'common', basePrice: 16, volatility: 0.16, tier: 1, buyable: true, source: 'Puerto / Tala', desc: 'Madera aromática muy apreciada para construcción y barcos.' },
    { id: 'caoba', name: 'Cedro Dorado', iconKey: 'caoba', category: 'wood', rarity: 'uncommon', basePrice: 34, volatility: 0.22, tier: 2, buyable: true, source: 'Puerto / Tala', desc: 'Madera noble rojiza de costas tropicales.' },
    { id: 'ebano', name: 'Ébano Mítico', iconKey: 'ebano', category: 'wood', rarity: 'rare', basePrice: 74, volatility: 0.26, tier: 3, buyable: false, source: 'Recolección', desc: 'Madera oscura casi indestructible para obras reales.' },
    { id: 'resina_ambar', name: 'Ámbar del Olivo', iconKey: 'resina_ambar', category: 'wood', rarity: 'uncommon', basePrice: 32, volatility: 0.20, tier: 2, buyable: false, source: 'Recolección', desc: 'Resina fosilizada usada en joyería y alquimia.' },

    // Minerales y Gemas
    { id: 'piedra', name: 'Caliza Antigua', iconKey: 'piedra', category: 'ore', rarity: 'common', basePrice: 8, volatility: 0.12, tier: 1, buyable: true, source: 'Puerto / Minería', desc: 'Piedra blanca de cantera para muros y templos.' },
    { id: 'carbon', name: 'Carbón de Fragua', iconKey: 'carbon', category: 'ore', rarity: 'common', basePrice: 14, volatility: 0.15, tier: 1, buyable: true, source: 'Puerto / Minería', desc: 'Combustible esencial para fundir acero y metales nobles.' },
    { id: 'cobre', name: 'Mineral de Cobre', iconKey: 'cobre', category: 'ore', rarity: 'common', basePrice: 19, volatility: 0.18, tier: 1, buyable: true, source: 'Puerto / Minería', desc: 'Veta metálica cobriza lista para fundir bronce.' },
    { id: 'hierro', name: 'Mineral de Hierro', iconKey: 'hierro', category: 'ore', rarity: 'uncommon', basePrice: 36, volatility: 0.20, tier: 2, buyable: true, source: 'Puerto / Minería', desc: 'Hierro denso de montañas volcánicas.' },
    { id: 'plata', name: 'Mineral de Plata', iconKey: 'plata', category: 'ore', rarity: 'uncommon', basePrice: 52, volatility: 0.24, tier: 2, buyable: false, source: 'Minería', desc: 'Metal lunar muy valorado por orfebres.' },
    { id: 'oro_mineral', name: 'Veta de Oro Puro', iconKey: 'oro_mineral', category: 'ore', rarity: 'rare', basePrice: 82, volatility: 0.28, tier: 3, buyable: false, source: 'Minería', desc: 'Roca cargada de pepitas de oro reluciente.' },
    { id: 'rubi', name: 'Rubí Volcánico', iconKey: 'rubi', category: 'ore', rarity: 'epic', basePrice: 128, volatility: 0.30, tier: 3, buyable: false, source: 'Minería', desc: 'Gema carmesí forjada en el corazón de Hefesto.' },
    { id: 'mitril', name: 'Cristal Oricalco', iconKey: 'mitril', category: 'ore', rarity: 'mythic', basePrice: 165, volatility: 0.34, tier: 4, buyable: false, source: 'Minería', desc: 'Cristal mítico azul celeste de energía titánica.' },

    // Pesca
    { id: 'sardina', name: 'Sardina del Egeo', iconKey: 'sardina', category: 'fish', rarity: 'common', basePrice: 11, volatility: 0.18, tier: 1, buyable: true, source: 'Puerto / Pesca', desc: 'Captura fresca común en costas tranquilas.' },
    { id: 'atun', name: 'Atún Plateado', iconKey: 'atun', category: 'fish', rarity: 'uncommon', basePrice: 26, volatility: 0.20, tier: 1, buyable: true, source: 'Puerto / Pesca', desc: 'Pez vigoroso de aguas profundas.' },
    { id: 'langosta', name: 'Langosta Coralina', iconKey: 'langosta', category: 'fish', rarity: 'rare', basePrice: 56, volatility: 0.25, tier: 2, buyable: false, source: 'Pesca', desc: 'Manjar real muy cotizado en puertos ricos.' },
    { id: 'perla', name: 'Perla de Poseidón', iconKey: 'perla', category: 'fish', rarity: 'epic', basePrice: 120, volatility: 0.32, tier: 3, buyable: false, source: 'Pesca', desc: 'Perla luminosa usada en coronas y amuletos.' },

    // Cultivos y Hierbas
    { id: 'trigo', name: 'Trigo Dorado', iconKey: 'trigo', category: 'crop', rarity: 'common', basePrice: 15, volatility: 0.16, tier: 1, buyable: true, source: 'Puerto / Granja', desc: 'Base de provisiones y pan de miel.' },
    { id: 'algodon', name: 'Aceituna Real', iconKey: 'algodon', category: 'crop', rarity: 'common', basePrice: 28, volatility: 0.20, tier: 1, buyable: true, source: 'Puerto / Granja', desc: 'Fruto sagrado para prensar ánforas de aceite.' },
    { id: 'hierba_olimpo', name: 'Hierba de Asclepio', iconKey: 'hierba_olimpo', category: 'crop', rarity: 'uncommon', basePrice: 30, volatility: 0.18, tier: 1, buyable: false, source: 'Granja / Recolección', desc: 'Planta medicinal que potencia pociones y elíxires.' },
    { id: 'cafe', name: 'Uva de Dioniso', iconKey: 'cafe', category: 'crop', rarity: 'uncommon', basePrice: 48, volatility: 0.24, tier: 2, buyable: true, source: 'Puerto / Granja', desc: 'Racimo dulce para elaborar vino imperial.' },
    { id: 'especias', name: 'Azafrán Exótico', iconKey: 'especias', category: 'crop', rarity: 'rare', basePrice: 88, volatility: 0.30, tier: 3, buyable: false, source: 'Granja', desc: 'Especia legendaria que vale su peso en oro.' },

    // Semillas
    { id: 'semilla_trigo', name: 'Semilla de Trigo', iconKey: 'semilla_trigo', category: 'seed', rarity: 'common', basePrice: 5, volatility: 0.08, tier: 1, buyable: true, source: 'Mercado', growsInto: 'trigo', growSeconds: 16, yield: 2, desc: 'Crece rápido en cualquier parcela irrigada.' },
    { id: 'semilla_algodon', name: 'Brote de Olivo', iconKey: 'semilla_algodon', category: 'seed', rarity: 'common', basePrice: 11, volatility: 0.10, tier: 1, buyable: true, source: 'Mercado', growsInto: 'algodon', growSeconds: 24, yield: 2, desc: 'Produce Aceituna Real en tu huerto.' },
    { id: 'semilla_cafe', name: 'Vid Ancestral', iconKey: 'semilla_cafe', category: 'seed', rarity: 'uncommon', basePrice: 20, volatility: 0.12, tier: 2, buyable: true, source: 'Mercado', growsInto: 'cafe', growSeconds: 32, yield: 2, desc: 'Da cosechas de Uva de Dioniso.' },
    { id: 'semilla_especias', name: 'Bulbo de Azafrán', iconKey: 'semilla_especias', category: 'seed', rarity: 'rare', basePrice: 36, volatility: 0.14, tier: 3, buyable: true, source: 'Mercado', growsInto: 'especias', growSeconds: 42, yield: 2, desc: 'Cultivo exótico de altísima rentabilidad.' },

    // Botín de Monstruos (RPG — SOLO VENTA)
    { id: 'piel_jabali', name: 'Piel de Jabalí', iconKey: 'piel_jabali', category: 'monster', rarity: 'common', basePrice: 22, volatility: 0.18, tier: 1, buyable: false, source: 'Caza', desc: 'Cuero grueso para armaduras y bolsas.' },
    { id: 'colmillo_jabali', name: 'Colmillo Afilado', iconKey: 'colmillo_jabali', category: 'monster', rarity: 'uncommon', basePrice: 34, volatility: 0.20, tier: 1, buyable: false, source: 'Caza', desc: 'Trofeo feroz usado en amuletos de fuerza.' },
    { id: 'cuerno_satiro', name: 'Cuerno de Sátiro', iconKey: 'cuerno_satiro', category: 'monster', rarity: 'uncommon', basePrice: 40, volatility: 0.22, tier: 2, buyable: false, source: 'Caza', desc: 'Componente alquímico y de forja guerrera.' },
    { id: 'hueso_antiguo', name: 'Reliquia Hoplita', iconKey: 'hueso_antiguo', category: 'monster', rarity: 'rare', basePrice: 68, volatility: 0.25, tier: 3, buyable: false, source: 'Caza', desc: 'Emblema ancestral de guerreros caídos.' },
    { id: 'nucleo_obsidiana', name: 'Núcleo Titánico', iconKey: 'nucleo_obsidiana', category: 'monster', rarity: 'mythic', basePrice: 145, volatility: 0.30, tier: 4, buyable: false, source: 'Caza', desc: 'Corazón ardiente de un Coloso de Obsidiana.' },

    // Materiales Refinados (Horno / Crafteo — SOLO VENTA)
    { id: 'tablon_noble', name: 'Tablón Labrado', iconKey: 'tablon_noble', category: 'refined', rarity: 'common', basePrice: 28, volatility: 0.14, tier: 1, buyable: false, source: 'Refinado', desc: 'Madera cepillada para barcos, armas y casas.' },
    { id: 'bloque_marmol', name: 'Bloque de Mármol', iconKey: 'bloque_marmol', category: 'refined', rarity: 'common', basePrice: 32, volatility: 0.14, tier: 1, buyable: false, source: 'Refinado', desc: 'Bloque tallado para templos y esculturas.' },
    { id: 'cuero_curtido', name: 'Cuero Curtido', iconKey: 'cuero_curtido', category: 'refined', rarity: 'uncommon', basePrice: 54, volatility: 0.16, tier: 1, buyable: false, source: 'Refinado', desc: 'Cuero tratado y cosido con remaches de bronce.' },
    { id: 'lingote_bronce', name: 'Lingote de Bronce', iconKey: 'lingote_bronce', category: 'refined', rarity: 'uncommon', basePrice: 50, volatility: 0.18, tier: 2, buyable: false, source: 'Refinado', desc: 'Metal clásico fundido en crisol u horno.' },
    { id: 'lingote_hierro', name: 'Lingote de Hierro', iconKey: 'lingote_hierro', category: 'refined', rarity: 'uncommon', basePrice: 68, volatility: 0.19, tier: 2, buyable: false, source: 'Refinado', desc: 'Hierro puro fundido en horno, base del acero y cofres.' },
    { id: 'lingote_acero', name: 'Lingote de Acero', iconKey: 'lingote_acero', category: 'refined', rarity: 'rare', basePrice: 92, volatility: 0.20, tier: 3, buyable: false, source: 'Refinado', desc: 'Acero templado al rojo vivo para armas de élite.' },
    { id: 'lingote_oro', name: 'Lingote de Oro Real', iconKey: 'lingote_oro', category: 'refined', rarity: 'epic', basePrice: 190, volatility: 0.24, tier: 3, buyable: false, source: 'Refinado', desc: 'Oro puro fundido, moneda de reyes y orfebres.' },
    { id: 'lingote_oricalco', name: 'Lingote de Oricalco', iconKey: 'lingote_oricalco', category: 'refined', rarity: 'mythic', basePrice: 340, volatility: 0.28, tier: 4, buyable: false, source: 'Refinado', desc: 'Aleación mítica que brilla con fuego celeste.' },

    // Mercancía de Lujo (Crafteo — SOLO VENTA)
    { id: 'anfora_aceite', name: 'Ánfora de Aceite', iconKey: 'anfora_aceite', category: 'luxury', rarity: 'uncommon', basePrice: 96, volatility: 0.26, tier: 2, buyable: false, source: 'Crafteo', desc: 'Cerámica sellada de exportación mediterránea.' },
    { id: 'vino_egeo', name: 'Vino del Olimpo', iconKey: 'vino_egeo', category: 'luxury', rarity: 'rare', basePrice: 155, volatility: 0.28, tier: 2, buyable: false, source: 'Crafteo', desc: 'Reserva imperial codiciada en Acrópolis Dorada.' },
    { id: 'caliz_rubi', name: 'Cáliz de Oro y Rubí', iconKey: 'caliz_rubi', category: 'luxury', rarity: 'epic', basePrice: 360, volatility: 0.30, tier: 3, buyable: false, source: 'Crafteo', desc: 'Copa real engastada con rubí volcánico.' },
    { id: 'joya_perla', name: 'Diadema de Perla', iconKey: 'joya_perla', category: 'luxury', rarity: 'epic', basePrice: 310, volatility: 0.32, tier: 3, buyable: false, source: 'Crafteo', desc: 'Corona marina digna de un arconte.' },
    { id: 'estatua_bronce', name: 'Estatua Helénica', iconKey: 'estatua_bronce', category: 'luxury', rarity: 'rare', basePrice: 235, volatility: 0.26, tier: 3, buyable: false, source: 'Crafteo', desc: 'Obra maestra de mármol y bronce pulido.' },

    // Consumibles RPG
    { id: 'pan_dorado', name: 'Pan de Miel', iconKey: 'pan_dorado', category: 'consumable', rarity: 'common', basePrice: 24, volatility: 0.10, tier: 1, buyable: true, source: 'Puerto / Cocina', healHp: 28, healEnergy: 48, desc: 'Restaura +28 HP y +48 Energía.' },
    { id: 'pocion_ambrosia', name: 'Poción de Ambrosía', iconKey: 'pocion_ambrosia', category: 'consumable', rarity: 'uncommon', basePrice: 32, volatility: 0.10, tier: 1, buyable: false, source: 'Alquimia', healHp: 60, healEnergy: 15, desc: 'Restaura +60 HP y +15 Energía al instante.' },
    { id: 'elixir_vigor', name: 'Elíxir de Hermes', iconKey: 'elixir_vigor', category: 'consumable', rarity: 'rare', basePrice: 62, volatility: 0.12, tier: 2, buyable: false, source: 'Alquimia', healHp: 80, healEnergy: 80, desc: 'Restaura +80 HP y +80 Energía.' },
    { id: 'nectar_olimpo', name: 'Néctar del Olimpo', iconKey: 'nectar_olimpo', category: 'consumable', rarity: 'epic', basePrice: 120, volatility: 0.15, tier: 3, buyable: false, source: 'Alquimia', healHp: 160, healEnergy: 120, desc: 'Bebida dorada divina que sana casi toda la vida.' }
  ],

  weapons: {
    espada_bronce: {
      id: 'espada_bronce',
      name: 'Gladius de Bronce',
      iconKey: 'espada_bronce',
      rarity: 'common',
      atk: 8,
      crit: 0.08,
      tier: 1,
      bladeColor: '#d49a4a',
      desc: 'Espada corta de mercader viajero.'
    },
    lanza_hierro: {
      id: 'lanza_hierro',
      name: 'Lanza Hoplita de Hierro',
      iconKey: 'lanza_hierro',
      rarity: 'uncommon',
      atk: 18,
      crit: 0.14,
      tier: 2,
      bladeColor: '#cbd5e1',
      desc: 'Forjada con hierro templado; gran alcance y golpe firme.'
    },
    hoja_acero: {
      id: 'hoja_acero',
      name: 'Kopis de Acero Espartano',
      iconKey: 'hoja_acero',
      rarity: 'rare',
      atk: 31,
      crit: 0.21,
      tier: 3,
      bladeColor: '#e8eef5',
      desc: 'Hoja curva de guerra capaz de partir escudos enemigos.'
    },
    filo_oricalco: {
      id: 'filo_oricalco',
      name: 'Espada de Oricalco Titánico',
      iconKey: 'filo_oricalco',
      rarity: 'mythic',
      atk: 52,
      crit: 0.30,
      tier: 4,
      bladeColor: '#67e8f9',
      desc: 'Arma legendaria bañada en fuego volcánico y cristal mítico.'
    }
  },

  armors: {
    tunica_viajero: {
      id: 'tunica_viajero',
      name: 'Túnica del Mercader',
      iconKey: 'tunica_viajero',
      rarity: 'common',
      def: 3,
      bonusHp: 0,
      tier: 1,
      cloakColor: '#9e2a2b',
      tunicColor: '#2c5d78',
      desc: 'Prenda ligera para rutas costeras.'
    },
    coraza_cuero: {
      id: 'coraza_cuero',
      name: 'Coraza de Piel y Bronce',
      iconKey: 'coraza_cuero',
      rarity: 'uncommon',
      def: 9,
      bonusHp: 40,
      tier: 2,
      cloakColor: '#b5382a',
      tunicColor: '#7a5228',
      desc: 'Reforzada con placas de bronce y cuero curtido.'
    },
    armadura_hoplita: {
      id: 'armadura_hoplita',
      name: 'Lórica Hoplita Imperial',
      iconKey: 'armadura_hoplita',
      rarity: 'rare',
      def: 17,
      bonusHp: 90,
      tier: 3,
      cloakColor: '#c92a2a',
      tunicColor: '#b88635',
      desc: 'Armadura de bronce bruñido digna de un estratego del Egeo.'
    },
    egida_titan: {
      id: 'egida_titan',
      name: 'Égida de Oricalco',
      iconKey: 'egida_titan',
      rarity: 'mythic',
      def: 28,
      bonusHp: 165,
      tier: 4,
      cloakColor: '#d97706',
      tunicColor: '#38bdf8',
      desc: 'Protección mítica forjada con núcleos titánicos.'
    }
  },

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

  tools: {
    axe: {
      name: 'Hacha de Leñador',
      iconKey: 'tool_axe',
      tiers: [
        { level: 1, title: 'Hacha de Bronce', power: 1, cost: 0 },
        { level: 2, title: 'Hacha de Hierro', power: 2, cost: 90, reqItem: 'roble', reqQty: 5 },
        { level: 3, title: 'Hacha de Acero', power: 3, cost: 260, reqItem: 'lingote_acero', reqQty: 2 },
        { level: 4, title: 'Hacha de Oricalco', power: 4, cost: 640, reqItem: 'mitril', reqQty: 2 }
      ]
    },
    pickaxe: {
      name: 'Pico de Minero',
      iconKey: 'tool_pickaxe',
      tiers: [
        { level: 1, title: 'Pico de Piedra', power: 1, cost: 0 },
        { level: 2, title: 'Pico de Bronce', power: 2, cost: 100, reqItem: 'cobre', reqQty: 4 },
        { level: 3, title: 'Pico de Hierro', power: 3, cost: 280, reqItem: 'hierro', reqQty: 5 },
        { level: 4, title: 'Pico Titánico', power: 4, cost: 700, reqItem: 'oro_mineral', reqQty: 4 }
      ]
    },
    rod: {
      name: 'Caña de Pescar',
      iconKey: 'tool_rod',
      tiers: [
        { level: 1, title: 'Caña de Bambú', power: 1, cost: 0 },
        { level: 2, title: 'Caña Reforzada', power: 2, cost: 95, reqItem: 'sardina', reqQty: 5 },
        { level: 3, title: 'Caña de Cedro', power: 3, cost: 270, reqItem: 'caoba', reqQty: 4 },
        { level: 4, title: 'Caña de Poseidón', power: 4, cost: 580, reqItem: 'perla', reqQty: 2 }
      ]
    },
    hoe: {
      name: 'Azada Agrícola',
      iconKey: 'tool_hoe',
      tiers: [
        { level: 1, title: 'Azada Simple', power: 1, cost: 0 },
        { level: 2, title: 'Azada Fértil', power: 2, cost: 85, reqItem: 'trigo', reqQty: 5 },
        { level: 3, title: 'Azada de Acero', power: 3, cost: 240, reqItem: 'algodon', reqQty: 5 },
        { level: 4, title: 'Azada de Deméter', power: 4, cost: 560, reqItem: 'cafe', reqQty: 5 }
      ]
    }
  },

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
