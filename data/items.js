export const ITEMS_DATA = {
  items: [
    { id: 'roble', name: 'Madera de Roble', icon: '🪵', category: 'wood', basePrice: 8, volatility: 0.14, tier: 1 },
    { id: 'pino', name: 'Madera de Pino', icon: '🌲', category: 'wood', basePrice: 14, volatility: 0.16, tier: 1 },
    { id: 'caoba', name: 'Madera de Caoba', icon: '🌴', category: 'wood', basePrice: 32, volatility: 0.22, tier: 2 },
    { id: 'ebano', name: 'Ébano Real', icon: '🪵', category: 'wood', basePrice: 68, volatility: 0.26, tier: 3 },

    { id: 'piedra', name: 'Piedra Caliza', icon: '🪨', category: 'ore', basePrice: 7, volatility: 0.12, tier: 1 },
    { id: 'cobre', name: 'Mineral de Cobre', icon: '🟠', category: 'ore', basePrice: 18, volatility: 0.18, tier: 1 },
    { id: 'hierro', name: 'Lingote de Hierro', icon: '⛓️', category: 'ore', basePrice: 34, volatility: 0.20, tier: 2 },
    { id: 'oro_mineral', name: 'Pepita de Oro', icon: '✨', category: 'ore', basePrice: 75, volatility: 0.28, tier: 3 },
    { id: 'mitril', name: 'Cristal de Mitril', icon: '💎', category: 'ore', basePrice: 145, volatility: 0.34, tier: 4 },

    { id: 'sardina', name: 'Sardina Fresca', icon: '🐟', category: 'fish', basePrice: 10, volatility: 0.18, tier: 1 },
    { id: 'atun', name: 'Atún de Altura', icon: '🐠', category: 'fish', basePrice: 24, volatility: 0.20, tier: 1 },
    { id: 'langosta', name: 'Langosta Coralina', icon: '🦞', category: 'fish', basePrice: 52, volatility: 0.25, tier: 2 },
    { id: 'perla', name: 'Perla Abisal', icon: '🦪', category: 'fish', basePrice: 110, volatility: 0.32, tier: 3 },

    { id: 'trigo', name: 'Trigo Dorado', icon: '🌾', category: 'crop', basePrice: 15, volatility: 0.16, tier: 1 },
    { id: 'algodon', name: 'Algodón Fino', icon: '☁️', category: 'crop', basePrice: 28, volatility: 0.20, tier: 1 },
    { id: 'cafe', name: 'Grano de Café', icon: '☕', category: 'crop', basePrice: 46, volatility: 0.24, tier: 2 },
    { id: 'especias', name: 'Especias Exóticas', icon: '🌶️', category: 'crop', basePrice: 84, volatility: 0.30, tier: 3 },

    { id: 'semilla_trigo', name: 'Semilla de Trigo', icon: '🌱', category: 'seed', basePrice: 5, volatility: 0.08, tier: 1, growsInto: 'trigo', growSeconds: 18, yield: 2 },
    { id: 'semilla_algodon', name: 'Semilla de Algodón', icon: '🌱', category: 'seed', basePrice: 11, volatility: 0.10, tier: 1, growsInto: 'algodon', growSeconds: 26, yield: 2 },
    { id: 'semilla_cafe', name: 'Semilla de Café', icon: '🫘', category: 'seed', basePrice: 20, volatility: 0.12, tier: 2, growsInto: 'cafe', growSeconds: 35, yield: 2 },
    { id: 'semilla_especias', name: 'Semilla de Especias', icon: '🌿', category: 'seed', basePrice: 36, volatility: 0.14, tier: 3, growsInto: 'especias', growSeconds: 45, yield: 2 }
  ],
  tools: {
    axe: {
      name: 'Hacha de Leñador',
      icon: '🪓',
      tiers: [
        { level: 1, title: 'Hacha de Bronce', power: 1, cost: 0 },
        { level: 2, title: 'Hacha de Hierro', power: 2, cost: 90, reqItem: 'roble', reqQty: 5 },
        { level: 3, title: 'Hacha de Acero', power: 3, cost: 260, reqItem: 'hierro', reqQty: 6 },
        { level: 4, title: 'Hacha de Mitril', power: 4, cost: 650, reqItem: 'mitril', reqQty: 3 }
      ]
    },
    pickaxe: {
      name: 'Pico de Minero',
      icon: '⛏️',
      tiers: [
        { level: 1, title: 'Pico de Piedra', power: 1, cost: 0 },
        { level: 2, title: 'Pico de Cobre', power: 2, cost: 100, reqItem: 'cobre', reqQty: 4 },
        { level: 3, title: 'Pico de Hierro', power: 3, cost: 280, reqItem: 'hierro', reqQty: 6 },
        { level: 4, title: 'Pico de Mitril', power: 4, cost: 720, reqItem: 'oro_mineral', reqQty: 5 }
      ]
    },
    rod: {
      name: 'Caña de Pescar',
      icon: '🎣',
      tiers: [
        { level: 1, title: 'Caña de Bambú', power: 1, cost: 0 },
        { level: 2, title: 'Caña Reforzada', power: 2, cost: 95, reqItem: 'sardina', reqQty: 5 },
        { level: 3, title: 'Caña de Caoba', power: 3, cost: 270, reqItem: 'caoba', reqQty: 5 },
        { level: 4, title: 'Caña Maestra', power: 4, cost: 600, reqItem: 'perla', reqQty: 3 }
      ]
    },
    hoe: {
      name: 'Azada Agrícola',
      icon: '🧑‍🌾',
      tiers: [
        { level: 1, title: 'Azada Simple', power: 1, cost: 0 },
        { level: 2, title: 'Azada Fértil', power: 2, cost: 85, reqItem: 'trigo', reqQty: 5 },
        { level: 3, title: 'Azada de Acero', power: 3, cost: 240, reqItem: 'algodon', reqQty: 6 },
        { level: 4, title: 'Azada Real', power: 4, cost: 580, reqItem: 'cafe', reqQty: 6 }
      ]
    }
  },
  shipUpgrades: {
    hull: [
      { level: 1, name: 'Bote de Madera', cargo: 25, cost: 0 },
      { level: 2, name: 'Balandra Mercante', cargo: 50, cost: 160, reqItem: 'roble', reqQty: 8 },
      { level: 3, name: 'Carabela Comercial', cargo: 90, cost: 420, reqItem: 'caoba', reqQty: 8 },
      { level: 4, name: 'Galeón Imperial', cargo: 160, cost: 950, reqItem: 'ebano', reqQty: 6 }
    ],
    sails: [
      { level: 1, name: 'Velas de Lino', discount: 1.0, speed: 1.0, cost: 0 },
      { level: 2, name: 'Velas de Algodón', discount: 0.8, speed: 1.35, cost: 140, reqItem: 'algodon', reqQty: 6 },
      { level: 3, name: 'Velas Latinas', discount: 0.6, speed: 1.75, cost: 380, reqItem: 'hierro', reqQty: 6 },
      { level: 4, name: 'Velas de Viento Real', discount: 0.4, speed: 2.3, cost: 820, reqItem: 'especias', reqQty: 5 }
    ]
  }
};
