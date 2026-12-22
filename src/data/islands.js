export const ISLANDS_DATA = [
  {
    id: 'isla_verde',
    name: 'Ágora de Olivos',
    subtitle: 'Colinas helénicas, olivares dorados y puerto mercante',
    mapX: 22,
    mapY: 64,
    biome: 'mediterranean',
    palette: {
      waterDeep: '#0a486b',
      waterShallow: '#1b7da1',
      sand: '#dfc694',
      sandWet: '#bfa36f',
      cliff: '#786855',
      grass: '#6f8545',
      grassLight: '#899f54',
      grassDark: '#526632',
      dirt: '#b89a6b',
      cobble: '#c4b89f',
      cobbleDark: '#9e9178'
    },
    size: { w: 1600, h: 1180 },
    townCenter: { x: 800, y: 520 },
    spawn: { x: 800, y: 635 },
    buildings: [
      { type: 'market', x: 725, y: 390, w: 150, h: 92, label: 'Ágora Mercante', icon: '⚖️', roofColor: '#b84b2c' },
      { type: 'craft', x: 935, y: 420, w: 132, h: 86, label: 'Forja de Bronce', icon: '⚒️', roofColor: '#5c4b42' },
      { type: 'guild', x: 540, y: 420, w: 128, h: 86, label: 'Templo del Gremio', icon: '📜', roofColor: '#36687d' },
      { type: 'dock', x: 735, y: 920, w: 130, h: 88, label: 'Muelle del Sur', icon: '⛵', roofColor: '#7c4b24' }
    ],
    ruins: [
      { x: 430, y: 365, kind: 'colonnade' },
      { x: 1185, y: 365, kind: 'arch' },
      { x: 1180, y: 790, kind: 'pillar_broken' },
      { x: 430, y: 785, kind: 'statue' }
    ],
    npcs: [
      { name: 'Mercader Nikias', x: 800, y: 534, role: 'market', cloak: '#c97b2b' },
      { name: 'Herrero Damón', x: 998, y: 546, role: 'craft', cloak: '#7f3328' },
      { name: 'Escriba Helena', x: 604, y: 546, role: 'quests', cloak: '#2c6d85' }
    ],
    farmPlots: [
      { x: 600, y: 650 }, { x: 656, y: 650 }, { x: 712, y: 650 },
      { x: 600, y: 706 }, { x: 656, y: 706 }, { x: 712, y: 706 }
    ],
    resources: {
      trees: [
        { item: 'roble', count: 11 },
        { item: 'pino', count: 7 }
      ],
      rocks: [
        { item: 'piedra', count: 6 },
        { item: 'carbon', count: 3 },
        { item: 'cobre', count: 5 },
        { item: 'oro_mineral', count: 2 }
      ],
      fish: [
        { pool: ['sardina', 'atun'], x: 430, y: 955 },
        { pool: ['sardina', 'atun'], x: 1160, y: 945 }
      ]
    },
    enemySpawns: [
      { type: 'wild_boar', x: 300, y: 380 },
      { type: 'wild_boar', x: 340, y: 720 },
      { type: 'wild_boar', x: 1260, y: 420 },
      { type: 'satyr_raider', x: 1290, y: 740 },
      { type: 'satyr_raider', x: 320, y: 270 }
    ],
    marketModifiers: { wood: 0.85, crop: 0.88, ore: 1.18, fish: 1.05, seed: 0.92, monster: 1.10, refined: 1.05, luxury: 1.12, consumable: 1.0 },
    specialty: 'Olivo, Ciprés y Cultivos baratos',
    demand: 'Minerales, Acero y Ánforas'
  },
  {
    id: 'pico_hierro',
    name: 'Montes de Hefesto',
    subtitle: 'Riscos volcánicos, vetas ancestrales y ruinas hoplitas',
    mapX: 46,
    mapY: 24,
    biome: 'volcanic',
    palette: {
      waterDeep: '#10374d',
      waterShallow: '#215873',
      sand: '#9e8f80',
      sandWet: '#7c6e61',
      cliff: '#4a423d',
      grass: '#706352',
      grassLight: '#877863',
      grassDark: '#52473a',
      dirt: '#8a6f56',
      cobble: '#91877d',
      cobbleDark: '#6b635b'
    },
    size: { w: 1600, h: 1180 },
    townCenter: { x: 800, y: 520 },
    spawn: { x: 800, y: 635 },
    buildings: [
      { type: 'market', x: 725, y: 390, w: 150, h: 92, label: 'Lonja de Hefesto', icon: '⚖️', roofColor: '#993d24' },
      { type: 'craft', x: 935, y: 410, w: 140, h: 90, label: 'Gran Forja Volcánica', icon: '⚒️', roofColor: '#3d3430' },
      { type: 'dock', x: 735, y: 920, w: 130, h: 88, label: 'Muelle Basalto', icon: '⛵', roofColor: '#694022' }
    ],
    ruins: [
      { x: 430, y: 365, kind: 'arch' },
      { x: 1185, y: 365, kind: 'colonnade' },
      { x: 1180, y: 785, kind: 'statue' }
    ],
    npcs: [
      { name: 'Fundidor Brontes', x: 1002, y: 545, role: 'craft', cloak: '#b84b2c' },
      { name: 'Tasador Krios', x: 800, y: 534, role: 'market', cloak: '#c49037' }
    ],
    farmPlots: [
      { x: 615, y: 655 }, { x: 671, y: 655 }, { x: 727, y: 655 }
    ],
    resources: {
      trees: [{ item: 'pino', count: 6 }],
      rocks: [
        { item: 'cobre', count: 7 },
        { item: 'hierro', count: 8 },
        { item: 'oro_mineral', count: 4 },
        { item: 'mitril', count: 3 }
      ],
      fish: [{ pool: ['sardina', 'atun'], x: 1150, y: 945 }]
    },
    enemySpawns: [
      { type: 'satyr_raider', x: 380, y: 690 },
      { type: 'skeleton_hoplite', x: 400, y: 420 },
      { type: 'skeleton_hoplite', x: 1190, y: 430 },
      { type: 'skeleton_hoplite', x: 1180, y: 720 },
      { type: 'obsidian_golem', x: 1160, y: 315 }
    ],
    marketModifiers: { ore: 0.72, wood: 1.32, crop: 1.36, fish: 1.34, seed: 1.24, monster: 1.15, refined: 0.92, luxury: 1.24, consumable: 1.18 },
    specialty: 'Hierro, Oro y Oricalco baratos',
    demand: 'Pescado, Pan, Madera y Cultivos'
  },
  {
    id: 'bahia_coral',
    name: 'Bahía del Egeo',
    subtitle: 'Calas turquesas, perlas míticas y bosques de cedro',
    mapX: 74,
    mapY: 70,
    biome: 'aegean',
    palette: {
      waterDeep: '#096380',
      waterShallow: '#21a4b8',
      sand: '#f0dfa9',
      sandWet: '#d4be81',
      cliff: '#9e8e74',
      grass: '#599449',
      grassLight: '#77b35d',
      grassDark: '#3f7333',
      dirt: '#d6be89',
      cobble: '#ddd3bd',
      cobbleDark: '#b5aa91'
    },
    size: { w: 1600, h: 1180 },
    townCenter: { x: 800, y: 520 },
    spawn: { x: 800, y: 635 },
    buildings: [
      { type: 'market', x: 725, y: 390, w: 150, h: 92, label: 'Mercado de Coral', icon: '⚖️', roofColor: '#1f7a96' },
      { type: 'guild', x: 540, y: 420, w: 128, h: 86, label: 'Cofradía Naval', icon: '📜', roofColor: '#23786c' },
      { type: 'dock', x: 735, y: 920, w: 130, h: 88, label: 'Muelle Turquesa', icon: '⛵', roofColor: '#875126' }
    ],
    ruins: [
      { x: 430, y: 365, kind: 'pillar_broken' },
      { x: 1185, y: 360, kind: 'statue' },
      { x: 435, y: 785, kind: 'colonnade' }
    ],
    npcs: [
      { name: 'Navegante Calisto', x: 800, y: 534, role: 'market', cloak: '#2287a3' },
      { name: 'Capitana Iris', x: 604, y: 546, role: 'quests', cloak: '#2c8577' }
    ],
    farmPlots: [
      { x: 920, y: 645 }, { x: 976, y: 645 }, { x: 1032, y: 645 },
      { x: 920, y: 701 }, { x: 976, y: 701 }, { x: 1032, y: 701 }
    ],
    resources: {
      trees: [
        { item: 'caoba', count: 9 },
        { item: 'ebano', count: 4 }
      ],
      rocks: [{ item: 'piedra', count: 5 }, { item: 'cobre', count: 3 }],
      fish: [
        { pool: ['atun', 'langosta', 'perla'], x: 400, y: 950 },
        { pool: ['atun', 'langosta', 'perla'], x: 1180, y: 940 },
        { pool: ['langosta', 'perla'], x: 1365, y: 575 }
      ]
    },
    enemySpawns: [
      { type: 'wild_boar', x: 380, y: 450 },
      { type: 'satyr_raider', x: 390, y: 710 },
      { type: 'satyr_raider', x: 1190, y: 410 },
      { type: 'skeleton_hoplite', x: 1190, y: 740 }
    ],
    marketModifiers: { fish: 0.74, wood: 0.86, ore: 1.38, crop: 1.08, seed: 0.85, monster: 1.18, refined: 1.16, luxury: 1.18, consumable: 1.05 },
    specialty: 'Langostas, Perlas, Cedro y Semillas',
    demand: 'Hierro, Acero y Estatuas'
  },
  {
    id: 'ciudadela_dorada',
    name: 'Acrópolis Dorada',
    subtitle: 'Capital imperial de mármol blanco y gran bolsa mercantil',
    mapX: 82,
    mapY: 25,
    biome: 'acropolis',
    palette: {
      waterDeep: '#0c527a',
      waterShallow: '#298bb8',
      sand: '#e8d8b7',
      sandWet: '#c7b48d',
      cliff: '#9e9588',
      grass: '#7a944a',
      grassLight: '#96b05d',
      grassDark: '#5b7334',
      dirt: '#d6c8ad',
      cobble: '#ebe4d5',
      cobbleDark: '#c9bfa8'
    },
    size: { w: 1600, h: 1180 },
    townCenter: { x: 800, y: 520 },
    spawn: { x: 800, y: 635 },
    buildings: [
      { type: 'market', x: 715, y: 375, w: 170, h: 98, label: 'Bolsa Imperial', icon: '🏛️', roofColor: '#b88628' },
      { type: 'craft', x: 945, y: 410, w: 136, h: 88, label: 'Astillero Real', icon: '⚒️', roofColor: '#284a70' },
      { type: 'guild', x: 520, y: 410, w: 134, h: 88, label: 'Senado del Egeo', icon: '👑', roofColor: '#7d2f3a' },
      { type: 'dock', x: 735, y: 920, w: 135, h: 90, label: 'Gran Puerto Real', icon: '⛵', roofColor: '#75461e' }
    ],
    ruins: [
      { x: 430, y: 365, kind: 'colonnade' },
      { x: 1185, y: 365, kind: 'colonnade' },
      { x: 435, y: 785, kind: 'arch' },
      { x: 1180, y: 785, kind: 'statue' }
    ],
    npcs: [
      { name: 'Arconte Solón', x: 800, y: 534, role: 'market', cloak: '#d49a2a' },
      { name: 'Maestro Dédalo', x: 1012, y: 546, role: 'craft', cloak: '#2c5882' },
      { name: 'Senadora Atenea', x: 588, y: 546, role: 'quests', cloak: '#8f2c3c' }
    ],
    farmPlots: [
      { x: 590, y: 650 }, { x: 646, y: 650 }, { x: 702, y: 650 }
    ],
    resources: {
      trees: [
        { item: 'roble', count: 5 },
        { item: 'ebano', count: 5 }
      ],
      rocks: [{ item: 'oro_mineral', count: 4 }, { item: 'piedra', count: 4 }],
      fish: [{ pool: ['atun', 'langosta', 'perla'], x: 420, y: 950 }]
    },
    enemySpawns: [
      { type: 'skeleton_hoplite', x: 310, y: 380 },
      { type: 'skeleton_hoplite', x: 1280, y: 420 },
      { type: 'obsidian_golem', x: 330, y: 740 },
      { type: 'obsidian_golem', x: 1270, y: 740 }
    ],
    marketModifiers: { wood: 1.28, ore: 1.24, fish: 1.32, crop: 1.35, seed: 1.05, monster: 1.30, refined: 1.26, luxury: 1.48, consumable: 1.15 },
    specialty: 'Centro imperial y mejoras supremas',
    demand: 'Paga fortunas por Bienes de Lujo, Vino y Joyas'
  }
];
