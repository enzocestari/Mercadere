export const ITEMS_DATA = {
  items: [
    // Maderas
    { id: 'roble', name: 'Madera de Olivo', icon: '🪵', category: 'wood', basePrice: 9, volatility: 0.14, tier: 1 },
    { id: 'pino', name: 'Ciprés del Egeo', icon: '🌲', category: 'wood', basePrice: 16, volatility: 0.16, tier: 1 },
    { id: 'caoba', name: 'Cedro Dorado', icon: '🌴', category: 'wood', basePrice: 34, volatility: 0.22, tier: 2 },
    { id: 'ebano', name: 'Ébano Mítico', icon: '🪵', category: 'wood', basePrice: 72, volatility: 0.26, tier: 3 },

    // Minerales y Piedra
    { id: 'piedra', name: 'Caliza Antigua', icon: '🪨', category: 'ore', basePrice: 8, volatility: 0.12, tier: 1 },
    { id: 'cobre', name: 'Mineral de Cobre', icon: '🟠', category: 'ore', basePrice: 18, volatility: 0.18, tier: 1 },
    { id: 'hierro', name: 'Mineral de Hierro', icon: '⛓️', category: 'ore', basePrice: 35, volatility: 0.20, tier: 2 },
    { id: 'oro_mineral', name: 'Veta de Oro', icon: '✨', category: 'ore', basePrice: 78, volatility: 0.28, tier: 3 },
    { id: 'mitril', name: 'Cristal Oricalco', icon: '💎', category: 'ore', basePrice: 150, volatility: 0.34, tier: 4 },

    // Pesca
    { id: 'sardina', name: 'Sardina del Egeo', icon: '🐟', category: 'fish', basePrice: 11, volatility: 0.18, tier: 1 },
    { id: 'atun', name: 'Atún Plateado', icon: '🐠', category: 'fish', basePrice: 25, volatility: 0.20, tier: 1 },
    { id: 'langosta', name: 'Langosta Coralina', icon: '🦞', category: 'fish', basePrice: 54, volatility: 0.25, tier: 2 },
    { id: 'perla', name: 'Perla de Poseidón', icon: '🦪', category: 'fish', basePrice: 115, volatility: 0.32, tier: 3 },

    // Cultivos
    { id: 'trigo', name: 'Trigo Dorado', icon: '🌾', category: 'crop', basePrice: 15, volatility: 0.16, tier: 1 },
    { id: 'algodon', name: 'Aceituna Real', icon: '🫒', category: 'crop', basePrice: 28, volatility: 0.20, tier: 1 },
    { id: 'cafe', name: 'Uva de Dioniso', icon: '🍇', category: 'crop', basePrice: 46, volatility: 0.24, tier: 2 },
    { id: 'especias', name: 'Azafrán Exótico', icon: '🌶️', category: 'crop', basePrice: 86, volatility: 0.30, tier: 3 },

    // Semillas
    { id: 'semilla_trigo', name: 'Semilla de Trigo', icon: '🌱', category: 'seed', basePrice: 5, volatility: 0.08, tier: 1, growsInto: 'trigo', growSeconds: 16, yield: 2 },
    { id: 'semilla_algodon', name: 'Brote de Olivo', icon: '🌿', category: 'seed', basePrice: 11, volatility: 0.10, tier: 1, growsInto: 'algodon', growSeconds: 24, yield: 2 },
    { id: 'semilla_cafe', name: 'Vid Ancestral', icon: '🪴', category: 'seed', basePrice: 20, volatility: 0.12, tier: 2, growsInto: 'cafe', growSeconds: 32, yield: 2 },
    { id: 'semilla_especias', name: 'Bulbo de Azafrán', icon: '🌺', category: 'seed', basePrice: 36, volatility: 0.14, tier: 3, growsInto: 'especias', growSeconds: 42, yield: 2 },

    // Botín de Monstruos (RPG)
    { id: 'piel_jabali', name: 'Piel de Jabalí', icon: '🐗', category: 'monster', basePrice: 22, volatility: 0.18, tier: 1 },
    { id: 'cuerno_satiro', name: 'Cuerno de Sátiro', icon: '🦴', category: 'monster', basePrice: 38, volatility: 0.22, tier: 2 },
    { id: 'hueso_antiguo', name: 'Reliquia Hoplita', icon: '💀', category: 'monster', basePrice: 64, volatility: 0.25, tier: 3 },
    { id: 'nucleo_obsidiana', name: 'Núcleo Titánico', icon: '🔥', category: 'monster', basePrice: 135, volatility: 0.30, tier: 4 },

    // Materiales Refinados (Crafteo)
    { id: 'tablon_noble', name: 'Tablón Labrado', icon: '🧱', category: 'refined', basePrice: 28, volatility: 0.14, tier: 1 },
    { id: 'bloque_marmol', name: 'Bloque de Mármol', icon: '🏛️', category: 'refined', basePrice: 32, volatility: 0.14, tier: 1 },
    { id: 'lingote_bronce', name: 'Lingote de Bronce', icon: '🥉', category: 'refined', basePrice: 48, volatility: 0.18, tier: 2 },
    { id: 'lingote_acero', name: 'Lingote de Acero', icon: '⚔️', category: 'refined', basePrice: 88, volatility: 0.20, tier: 3 },

    // Mercancía de Lujo (Comercio Avanzado)
    { id: 'anfora_aceite', name: 'Ánfora de Aceite', icon: '🏺', category: 'luxury', basePrice: 92, volatility: 0.26, tier: 2 },
    { id: 'vino_egeo', name: 'Vino del Olimpo', icon: '🍷', category: 'luxury', basePrice: 145, volatility: 0.28, tier: 2 },
    { id: 'joya_perla', name: 'Diadema de Perla', icon: '👑', category: 'luxury', basePrice: 280, volatility: 0.32, tier: 3 },
    { id: 'estatua_bronce', name: 'Estatua Helénica', icon: '🗽', category: 'luxury', basePrice: 220, volatility: 0.26, tier: 3 },

    // Consumibles RPG
    { id: 'pocion_ambrosia', name: 'Poción de Ambrosía', icon: '🧪', category: 'consumable', basePrice: 30, volatility: 0.10, tier: 1, healHp: 55, healEnergy: 15 },
    { id: 'pan_dorado', name: 'Pan de Miel y Trigo', icon: '🥖', category: 'consumable', basePrice: 24, volatility: 0.10, tier: 1, healHp: 25, healEnergy: 45 },
    { id: 'elixir_vigor', name: 'Elíxir de Hermes', icon: '⚗️', category: 'consumable', basePrice: 58, volatility: 0.12, tier: 2, healHp: 75, healEnergy: 75 }
  ],

  weapons: {
    espada_bronce: {
      id: 'espada_bronce',
      name: 'Gladius de Bronce',
      icon: '🗡️',
      atk: 8,
      crit: 0.08,
      tier: 1,
      bladeColor: '#d49a4a',
      desc: 'Espada corta de mercader viajero.'
    },
    lanza_hierro: {
      id: 'lanza_hierro',
      name: 'Lanza Hoplita de Hierro',
      icon: '🔱',
      atk: 17,
      crit: 0.14,
      tier: 2,
      bladeColor: '#cbd5e1',
      desc: 'Forjada con hierro templado; gran alcance y golpe firme.'
    },
    hoja_acero: {
      id: 'hoja_acero',
      name: 'Kopis de Acero Espartano',
      icon: '⚔️',
      atk: 29,
      crit: 0.20,
      tier: 3,
      bladeColor: '#e8eef5',
      desc: 'Hoja curva de guerra capaz de partir escudos enemigos.'
    },
    filo_oricalco: {
      id: 'filo_oricalco',
      name: 'Espada de Oricalco Titánico',
      icon: '🌟',
      atk: 48,
      crit: 0.28,
      tier: 4,
      bladeColor: '#67e8f9',
      desc: 'Arma legendaria bañada en fuego volcánico y cristal mítico.'
    }
  },

  armors: {
    tunica_viajero: {
      id: 'tunica_viajero',
      name: 'Túnica del Mercader',
      icon: '🧥',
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
      icon: '🦺',
      def: 8,
      bonusHp: 35,
      tier: 2,
      cloakColor: '#b5382a',
      tunicColor: '#7a5228',
      desc: 'Reforzada con placas de bronce y piel curtida de jabalí.'
    },
    armadura_hoplita: {
      id: 'armadura_hoplita',
      name: 'Lórica Hoplita Imperial',
      icon: '🛡️',
      def: 15,
      bonusHp: 80,
      tier: 3,
      cloakColor: '#c92a2a',
      tunicColor: '#b88635',
      desc: 'Armadura de bronce bruñido digna de un estratego del Egeo.'
    },
    egida_titan: {
      id: 'egida_titan',
      name: 'Égida de Oricalco',
      icon: '👑',
      def: 26,
      bonusHp: 150,
      tier: 4,
      cloakColor: '#d97706',
      tunicColor: '#38bdf8',
      desc: 'Protección mítica forjada con núcleos titánicos.'
    }
  },

  tools: {
    axe: {
      name: 'Hacha de Leñador',
      icon: '🪓',
      tiers: [
        { level: 1, title: 'Hacha de Bronce', power: 1, cost: 0 },
        { level: 2, title: 'Hacha de Hierro', power: 2, cost: 90, reqItem: 'roble', reqQty: 5 },
        { level: 3, title: 'Hacha de Acero', power: 3, cost: 260, reqItem: 'lingote_acero', reqQty: 3 },
        { level: 4, title: 'Hacha de Oricalco', power: 4, cost: 640, reqItem: 'mitril', reqQty: 3 }
      ]
    },
    pickaxe: {
      name: 'Pico de Minero',
      icon: '⛏️',
      tiers: [
        { level: 1, title: 'Pico de Piedra', power: 1, cost: 0 },
        { level: 2, title: 'Pico de Bronce', power: 2, cost: 100, reqItem: 'cobre', reqQty: 4 },
        { level: 3, title: 'Pico de Hierro', power: 3, cost: 280, reqItem: 'hierro', reqQty: 5 },
        { level: 4, title: 'Pico Titánico', power: 4, cost: 700, reqItem: 'oro_mineral', reqQty: 4 }
      ]
    },
    rod: {
      name: 'Caña de Pescar',
      icon: '🎣',
      tiers: [
        { level: 1, title: 'Caña de Bambú', power: 1, cost: 0 },
        { level: 2, title: 'Caña Reforzada', power: 2, cost: 95, reqItem: 'sardina', reqQty: 5 },
        { level: 3, title: 'Caña de Cedro', power: 3, cost: 270, reqItem: 'caoba', reqQty: 4 },
        { level: 4, title: 'Caña de Poseidón', power: 4, cost: 580, reqItem: 'perla', reqQty: 2 }
      ]
    },
    hoe: {
      name: 'Azada Agrícola',
      icon: '🌾',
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
      { level: 4, name: 'Galeón del Olimpo', cargo: 160, cost: 920, reqItem: 'ebano', reqQty: 6 }
    ],
    sails: [
      { level: 1, name: 'Velas de Lino', discount: 1.0, speed: 1.0, cost: 0 },
      { level: 2, name: 'Velas del Egeo', discount: 0.8, speed: 1.35, cost: 140, reqItem: 'algodon', reqQty: 5 },
      { level: 3, name: 'Velas Latinas', discount: 0.6, speed: 1.75, cost: 360, reqItem: 'lingote_bronce', reqQty: 4 },
      { level: 4, name: 'Velas de Céfiro', discount: 0.4, speed: 2.3, cost: 800, reqItem: 'especias', reqQty: 5 }
    ]
  }
};
