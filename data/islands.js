export const ISLANDS_DATA = [
  {
    id: 'isla_verde',
    name: 'Isla Verde',
    subtitle: 'Puerto agrícola y bosques templados',
    mapX: 22,
    mapY: 62,
    palette: {
      water: '#0c638c',
      sand: '#e9d5a1',
      grass: '#4d9a4c',
      grassDark: '#3b7d3b',
      path: '#c7ad7c'
    },
    size: { w: 1240, h: 900 },
    spawn: { x: 620, y: 540 },
    buildings: [
      { type: 'market', x: 540, y: 330, w: 140, h: 90, label: 'Mercado', icon: '🏪', color: '#d97706' },
      { type: 'forge', x: 760, y: 350, w: 120, h: 85, label: 'Herrería', icon: '⚒️', color: '#475569' },
      { type: 'guild', x: 360, y: 360, w: 115, h: 85, label: 'Gremio', icon: '📜', color: '#7c3aed' },
      { type: 'dock', x: 570, y: 730, w: 130, h: 90, label: 'Muelle', icon: '⛵', color: '#92400e' }
    ],
    farmPlots: [
      { x: 450, y: 530 }, { x: 505, y: 530 }, { x: 560, y: 530 },
      { x: 450, y: 585 }, { x: 505, y: 585 }, { x: 560, y: 585 }
    ],
    resources: {
      trees: [
        { item: 'roble', count: 7 },
        { item: 'pino', count: 4 }
      ],
      rocks: [
        { item: 'piedra', count: 5 },
        { item: 'cobre', count: 3 }
      ],
      fish: [
        { pool: ['sardina', 'atun'], x: 320, y: 720 },
        { pool: ['sardina', 'atun'], x: 860, y: 710 }
      ]
    },
    marketModifiers: { wood: 0.85, crop: 0.90, ore: 1.18, fish: 1.05, seed: 0.95 },
    specialty: 'Madera y Cultivos baratos',
    demand: 'Minerales y Especias'
  },
  {
    id: 'pico_hierro',
    name: 'Pico de Hierro',
    subtitle: 'Montañas mineras y forjas ancestrales',
    mapX: 46,
    mapY: 24,
    palette: {
      water: '#104c73',
      sand: '#a8a29e',
      grass: '#64748b',
      grassDark: '#475569',
      path: '#78716c'
    },
    size: { w: 1240, h: 900 },
    spawn: { x: 620, y: 560 },
    buildings: [
      { type: 'market', x: 540, y: 330, w: 140, h: 90, label: 'Lonja Minera', icon: '🏪', color: '#b45309' },
      { type: 'forge', x: 760, y: 340, w: 130, h: 90, label: 'Gran Forja', icon: '⚒️', color: '#334155' },
      { type: 'dock', x: 570, y: 730, w: 130, h: 90, label: 'Muelle', icon: '⛵', color: '#78350f' }
    ],
    farmPlots: [
      { x: 450, y: 540 }, { x: 505, y: 540 }
    ],
    resources: {
      trees: [{ item: 'pino', count: 4 }],
      rocks: [
        { item: 'cobre', count: 5 },
        { item: 'hierro', count: 6 },
        { item: 'oro_mineral', count: 3 },
        { item: 'mitril', count: 2 }
      ],
      fish: [{ pool: ['sardina', 'atun'], x: 880, y: 700 }]
    },
    marketModifiers: { ore: 0.72, wood: 1.32, crop: 1.36, fish: 1.35, seed: 1.25 },
    specialty: 'Hierro, Oro y Mitril baratos',
    demand: 'Pescado, Cultivos y Madera'
  },
  {
    id: 'bahia_coral',
    name: 'Bahía Coral',
    subtitle: 'Lagunas tropicales, pesca exótica y caoba',
    mapX: 74,
    mapY: 70,
    palette: {
      water: '#0891b2',
      sand: '#fef08a',
      grass: '#22c55e',
      grassDark: '#15803d',
      path: '#fde68a'
    },
    size: { w: 1240, h: 900 },
    spawn: { x: 620, y: 550 },
    buildings: [
      { type: 'market', x: 540, y: 330, w: 140, h: 90, label: 'Mercado Coral', icon: '🏪', color: '#0284c7' },
      { type: 'guild', x: 360, y: 350, w: 115, h: 85, label: 'Cofradía', icon: '📜', color: '#0d9488' },
      { type: 'dock', x: 570, y: 730, w: 130, h: 90, label: 'Muelle', icon: '⛵', color: '#92400e' }
    ],
    farmPlots: [
      { x: 740, y: 530 }, { x: 795, y: 530 }, { x: 850, y: 530 },
      { x: 740, y: 585 }, { x: 795, y: 585 }, { x: 850, y: 585 }
    ],
    resources: {
      trees: [
        { item: 'caoba', count: 6 },
        { item: 'ebano', count: 2 }
      ],
      rocks: [{ item: 'piedra', count: 3 }],
      fish: [
        { pool: ['atun', 'langosta', 'perla'], x: 290, y: 700 },
        { pool: ['atun', 'langosta', 'perla'], x: 890, y: 690 },
        { pool: ['langosta', 'perla'], x: 960, y: 460 }
      ]
    },
    marketModifiers: { fish: 0.74, wood: 0.88, ore: 1.38, crop: 1.10, seed: 0.85 },
    specialty: 'Langosta, Perlas, Caoba y Semillas',
    demand: 'Hierro y Metales'
  },
  {
    id: 'ciudadela_dorada',
    name: 'Ciudadela Dorada',
    subtitle: 'Capital mercante del Archipiélago',
    mapX: 82,
    mapY: 25,
    palette: {
      water: '#0369a1',
      sand: '#f5d0a9',
      grass: '#65a30d',
      grassDark: '#4d7c0f',
      path: '#e2e8f0'
    },
    size: { w: 1240, h: 900 },
    spawn: { x: 620, y: 560 },
    buildings: [
      { type: 'market', x: 520, y: 310, w: 165, h: 95, label: 'Bolsa Real', icon: '🏛️', color: '#ca8a04' },
      { type: 'forge', x: 760, y: 340, w: 130, h: 88, label: 'Astillero Real', icon: '⚒️', color: '#1e3a8a' },
      { type: 'guild', x: 330, y: 340, w: 125, h: 88, label: 'Senado', icon: '👑', color: '#9333ea' },
      { type: 'dock', x: 570, y: 730, w: 135, h: 90, label: 'Gran Puerto', icon: '⛵', color: '#78350f' }
    ],
    farmPlots: [
      { x: 420, y: 540 }, { x: 475, y: 540 }, { x: 530, y: 540 }
    ],
    resources: {
      trees: [
        { item: 'roble', count: 3 },
        { item: 'ebano', count: 3 }
      ],
      rocks: [{ item: 'oro_mineral', count: 2 }],
      fish: [{ pool: ['atun', 'langosta'], x: 310, y: 720 }]
    },
    marketModifiers: { wood: 1.28, ore: 1.24, fish: 1.32, crop: 1.35, seed: 1.05 },
    specialty: 'Centro financiero y mejoras reales',
    demand: 'Paga primas altísimas por bienes exóticos'
  }
];
