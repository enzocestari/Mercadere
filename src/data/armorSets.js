// ============================================================================
// Mercadere — Registro de Sets de Armaduras (8 Sets Progresivos)
// Set 1 (Guardia de la Llanura) activo con 7 modelos 3D GLB + íconos pintados.
// ============================================================================

export const ARMOR_SETS_CATALOG = {
  set_guardia_llanura: {
    id: 'set_guardia_llanura',
    name: 'Guardia de la Llanura',
    rarity: 'common',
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
    pieces: {
      helmet: 'gl_helmet',
      armor: 'gl_chest',
      gauntlets: 'gl_gauntlets',
      legs: 'gl_legs',
      boots: 'gl_boots',
      shield: 'gl_shield',
      weapon: 'gl_mace'
    }
  },
  set_forja_cantera: {
    id: 'set_forja_cantera',
    name: 'Forja de la Cantera',
    rarity: 'common',
    tier: 1,
    origin: 'Minas Hundidas de Grava Gris',
    visualDesc: 'Bronce envejecido con ribetes de granito gris pulido y correas ocre.',
    bonusDesc: '+12% daño a vetas minerales y +20 HP Máx',
    totalDef: 31,
    totalHp: 115,
    weaponAtk: 18,
    priceGold: 395,
    weaponDropActive: true,
    enabled: false
  },
  set_marea_coral_negro: {
    id: 'set_marea_coral_negro',
    name: 'Marea de Coral Negro',
    rarity: 'uncommon',
    tier: 2,
    origin: 'Arrecifes del Mar de Salina Eterna',
    visualDesc: 'Azul abisal, negro nacarado y reflejos turquesa en placas escamadas.',
    bonusDesc: '+10% velocidad de ataque y +15% resistencia en zonas costeras',
    totalDef: 52,
    totalHp: 196,
    weaponAtk: 30,
    priceGold: 875,
    weaponDropActive: true,
    enabled: false
  },
  set_bosque_ferreo: {
    id: 'set_bosque_ferreo',
    name: 'Centinela del Bosque Férreo',
    rarity: 'uncommon',
    tier: 2,
    origin: 'Espesura de los Robles de Hierro',
    visualDesc: 'Madera pétrea verde musgo, acero ennegrecido e incrustaciones de ámbar.',
    bonusDesc: 'Regeneración +2 HP/s y +10% bono al talar',
    totalDef: 58,
    totalHp: 221,
    weaponAtk: 32,
    priceGold: 955,
    weaponDropActive: true,
    enabled: false
  },
  set_volcano: {
    id: 'set_volcano',
    name: 'Volcano',
    rarity: 'rare',
    tier: 3,
    origin: 'Fosa del Mar de Piroclasto',
    visualDesc: 'Basalto carmesí y obsidiana negra con fisuras incandescentes de magma.',
    bonusDesc: 'Quemadura al golpear (15% daño ígneo extra) y +30% resistencia al fuego',
    totalDef: 93,
    totalHp: 364,
    weaponAtk: 61,
    priceGold: 2320,
    weaponDropActive: false,
    enabled: false
  },
  set_escarcha_eterna: {
    id: 'set_escarcha_eterna',
    name: 'Velo de Escarcha Eterna',
    rarity: 'rare',
    tier: 3,
    origin: 'Glaciares del Mar Helado de Kryos',
    visualDesc: 'Plata pulida, cristal azul cian eterno y piel blanca invernal.',
    bonusDesc: 'Ralentiza enemigos un 20% al golpear y +12% probabilidad crítica',
    totalDef: 88,
    totalHp: 347,
    weaponAtk: 51,
    priceGold: 2380,
    weaponDropActive: false,
    enabled: false
  },
  set_arenas_solares: {
    id: 'set_arenas_solares',
    name: 'Soberano de las Arenas Solares',
    rarity: 'epic',
    tier: 4,
    origin: 'Ciudad Enterrada del Desierto de Heliópolis',
    visualDesc: 'Oro bruñido, bronce celestial, cristal solar ámbar y telas carmesí.',
    bonusDesc: 'Aura Solar (+18% ATK diurno y +15% bono de oro en comercio)',
    totalDef: 140,
    totalHp: 557,
    weaponAtk: 95,
    priceGold: 5440,
    weaponDropActive: false,
    enabled: false
  },
  set_abismo_astral: {
    id: 'set_abismo_astral',
    name: 'Égida del Abismo Astral',
    rarity: 'mythic',
    tier: 5,
    origin: 'Vórtice del Mar de Éter',
    visualDesc: 'Metal meteórico azul medianoche y violeta con filigranas oro blanco y energía celeste.',
    bonusDesc: 'Escudo Astral (absorbe 15% daño) + Cometa (+25% ATK y +15% Crítico)',
    totalDef: 208,
    totalHp: 855,
    weaponAtk: 157,
    priceGold: 13350,
    weaponDropActive: false,
    enabled: false
  }
};

export const EXTRA_GEAR_SLOTS = {
  helmets: {
    none: {
      id: 'none',
      name: 'Sin Casco',
      iconKey: 'hero_shield',
      rarity: 'common',
      def: 0,
      bonusHp: 0,
      tier: 0,
      desc: 'Cabeza descubierta.'
    },
    gl_helmet: {
      id: 'gl_helmet',
      setId: 'set_guardia_llanura',
      name: 'Casco Guardia de la Llanura',
      iconKey: 'gl_helmet',
      modelKey: 'gl_helmet',
      rarity: 'common',
      def: 4,
      bonusHp: 15,
      tier: 1,
      desc: 'Yelmo de bronce envejecido y hierro remachado de las Colinas de Bruma Roja.'
    }
  },
  gauntlets: {
    none: {
      id: 'none',
      name: 'Sin Guanteletes',
      iconKey: 'hand_craft',
      rarity: 'common',
      def: 0,
      bonusHp: 0,
      tier: 0,
      desc: 'Antebrazos descubiertos.'
    },
    gl_gauntlets: {
      id: 'gl_gauntlets',
      setId: 'set_guardia_llanura',
      name: 'Guanteletes Guardia de la Llanura',
      iconKey: 'gl_gauntlets',
      modelKey: 'gl_gauntlets',
      rarity: 'common',
      def: 3,
      bonusHp: 10,
      tier: 1,
      desc: 'Brazales y guanteletes articulados de cuero curtido y placas de hierro.'
    }
  },
  legs: {
    none: {
      id: 'none',
      name: 'Sin Grebas',
      iconKey: 'tunica_viajero',
      rarity: 'common',
      def: 0,
      bonusHp: 0,
      tier: 0,
      desc: 'Pantalones simples de viajero.'
    },
    gl_legs: {
      id: 'gl_legs',
      setId: 'set_guardia_llanura',
      name: 'Quijotes Guardia de la Llanura',
      iconKey: 'gl_legs',
      modelKey: 'gl_legs',
      rarity: 'common',
      def: 4,
      bonusHp: 15,
      tier: 1,
      desc: 'Pantalones reforzados con musleras y rodilleras de bronce remachado.'
    }
  },
  boots: {
    none: {
      id: 'none',
      name: 'Sin Botas',
      iconKey: 'tunica_viajero',
      rarity: 'common',
      def: 0,
      bonusHp: 0,
      tier: 0,
      desc: 'Calzado básico de tela.'
    },
    gl_boots: {
      id: 'gl_boots',
      setId: 'set_guardia_llanura',
      name: 'Botas Guardia de la Llanura',
      iconKey: 'gl_boots',
      modelKey: 'gl_boots',
      rarity: 'common',
      def: 2,
      bonusHp: 10,
      tier: 1,
      desc: 'Botas altas de marcha con puntera de hierro y grebas frontales.'
    }
  },
  shields: {
    none: {
      id: 'none',
      name: 'Sin Escudo',
      iconKey: 'hero_shield',
      rarity: 'common',
      def: 0,
      bonusHp: 0,
      blockPct: 0,
      tier: 0,
      desc: 'Mano izquierda libre.'
    },
    gl_shield: {
      id: 'gl_shield',
      setId: 'set_guardia_llanura',
      name: 'Escudo Guardia de la Llanura',
      iconKey: 'gl_shield',
      modelKey: 'gl_shield',
      rarity: 'common',
      def: 3,
      bonusHp: 10,
      blockPct: 12,
      tier: 1,
      desc: 'Escudo hexagonal de madera curada y marco de hierro remachado (+12% Bloqueo).'
    }
  }
};
