export const ISLANDS_DATA = [
  {
    id: 'isla_verde',
    name: 'Ágora Segura (Safety)',
    subtitle: 'Ciudad Santuario sin enemigos · Mercado, Forja, Alquimia y Puerto',
    mapX: 22,
    mapY: 64,
    biome: 'mediterranean',
    isSafeZone: true,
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
      { type: 'market', x: 725, y: 385, w: 150, h: 92, label: 'Ágora Mercante', icon: '⚖️', roofColor: '#b84b2c' },
      { type: 'craft', x: 935, y: 415, w: 132, h: 86, label: 'Forja de Bronce', icon: '⚒️', roofColor: '#5c4b42' },
      { type: 'alchemy', x: 1120, y: 455, w: 124, h: 82, label: 'Boticario de Asclepio', icon: '⚗️', roofColor: '#2d7a5e' },
      { type: 'guild', x: 540, y: 415, w: 128, h: 86, label: 'Templo del Gremio', icon: '📜', roofColor: '#36687d' },
      { type: 'dock', x: 735, y: 920, w: 130, h: 88, label: 'Puerto del Egeo', icon: '⛵', roofColor: '#7c4b24' }
    ],
    ruins: [
      { x: 430, y: 365, kind: 'colonnade' },
      { x: 1210, y: 345, kind: 'arch' },
      { x: 1180, y: 790, kind: 'pillar_broken' },
      { x: 430, y: 785, kind: 'statue' }
    ],
    npcs: [
      { name: 'Mercader Nikias', x: 800, y: 530, role: 'market', cloak: '#c97b2b' },
      { name: 'Herrero Damón', x: 998, y: 542, role: 'craft', cloak: '#7f3328' },
      { name: 'Alquimista Circe', x: 1182, y: 576, role: 'alchemy', cloak: '#258a66' },
      { name: 'Escriba Helena', x: 604, y: 542, role: 'quests', cloak: '#2c6d85' },
      { name: 'Barquero del Refugio', x: 685, y: 890, role: 'refuge', cloak: '#1d6f8a' },
      { name: 'Capitán de Flota', x: 915, y: 890, role: 'map', cloak: '#8b2f3c' }
    ],
    farmPlots: [
      { x: 560, y: 650 }, { x: 616, y: 650 }, { x: 672, y: 650 },
      { x: 560, y: 706 }, { x: 616, y: 706 }, { x: 672, y: 706 }
    ],
    resources: {
      trees: [
        { item: 'roble', count: 8 },
        { item: 'pino', count: 5 }
      ],
      rocks: [
        { item: 'piedra', count: 5 },
        { item: 'carbon', count: 2 },
        { item: 'cobre', count: 4 }
      ],
      fish: [
        { pool: ['sardina', 'atun'], x: 430, y: 955 },
        { pool: ['sardina', 'atun'], x: 1160, y: 945 }
      ]
    },
    enemySpawns: [],
    marketModifiers: { wood: 0.85, crop: 0.88, ore: 1.18, fish: 1.05, seed: 0.92, monster: 1.10, refined: 1.05, luxury: 1.12, consumable: 1.0 },
    specialty: 'Ciudad Segura · Semillas, Olivo y Cultivos básicos',
    demand: 'Botín de monstruos, Lingotes y Bienes de Lujo'
  },
  {
    id: 'isla_refugio',
    name: 'Isla Refugio',
    subtitle: 'Tu isla privada virgen · Construye desde cero tu base, hornos, baúles y granja',
    mapX: 35,
    mapY: 78,
    biome: 'mediterranean',
    isSafeZone: true,
    isRefuge: true,
    palette: {
      waterDeep: '#0b4e6e',
      waterShallow: '#218eb0',
      sand: '#e8d2a2',
      sandWet: '#c7ae7c',
      cliff: '#82735e',
      grass: '#698a47',
      grassLight: '#84a65a',
      grassDark: '#4f6d34',
      dirt: '#bca072',
      cobble: '#c8bca3',
      cobbleDark: '#a0937a'
    },
    size: { w: 1600, h: 1180 },
    townCenter: { x: 800, y: 580 },
    spawn: { x: 800, y: 840 },
    buildings: [
      { type: 'dock', x: 735, y: 920, w: 130, h: 88, label: 'Bote al Safety', icon: '⛵', roofColor: '#7c4b24', action: 'safety' }
    ],
    ruins: [],
    npcs: [
      { name: 'Barquero al Safety', x: 705, y: 895, role: 'safety', cloak: '#1d6f8a' }
    ],
    farmPlots: [],
    resources: {
      trees: [],
      rocks: [],
      fish: [
        { pool: ['sardina', 'atun'], x: 440, y: 955 },
        { pool: ['sardina', 'atun'], x: 1150, y: 945 }
      ]
    },
    enemySpawns: [],
    marketModifiers: { wood: 1.0, crop: 1.0, ore: 1.0, fish: 1.0, seed: 1.0, monster: 1.0, refined: 1.0, luxury: 1.0, consumable: 1.0 },
    specialty: 'Terreno libre 100% edificable (0 enemigos)',
    demand: 'Tu base privada: Hornos, Baúles y Edificios Únicos'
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
      // Escuadrón Sátiro (Tanque + Arquero + Chamán)
      { type: 'satyr_raider', x: 380, y: 690 },
      { type: 'satyr_peltast', x: 335, y: 725 },
      { type: 'satyr_shaman', x: 345, y: 650 },
      // Escuadrón No-muerto Oeste (Hoplita + Arquero + Héroe Élite)
      { type: 'skeleton_hoplite', x: 405, y: 420 },
      { type: 'skeleton_archer', x: 360, y: 390 },
      { type: 'skeleton_hoplite', x: 440, y: 385, isHeroElite: true, eliteName: 'Nikandro el Inmortal' },
      // Escuadrón No-muerto Este (Hoplita + Místico + Arquero)
      { type: 'skeleton_hoplite', x: 1185, y: 435 },
      { type: 'skeleton_necromancer', x: 1230, y: 405 },
      { type: 'skeleton_archer', x: 1180, y: 710 },
      { type: 'skeleton_hoplite', x: 1145, y: 740 },
      // Jefe Coloso del Volcán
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
      // Manada de bestias
      { type: 'wild_boar', x: 380, y: 450 },
      { type: 'wild_boar', x: 425, y: 425 },
      // Campamento Sátiro Sur (Héroe Élite + Arquero + Chamán)
      { type: 'satyr_raider', x: 390, y: 710, isHeroElite: true, eliteName: 'Kratos el Astado' },
      { type: 'satyr_peltast', x: 345, y: 745 },
      { type: 'satyr_shaman', x: 350, y: 670 },
      // Campamento Sátiro Noreste
      { type: 'satyr_raider', x: 1190, y: 410 },
      { type: 'satyr_peltast', x: 1235, y: 390 },
      // Patrulla Hoplita Sureste
      { type: 'skeleton_hoplite', x: 1190, y: 740 },
      { type: 'skeleton_archer', x: 1235, y: 720 }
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
      // Falange Noroeste (Héroe Élite + Arquero + Místico)
      { type: 'skeleton_hoplite', x: 310, y: 380, isHeroElite: true, eliteName: 'Leónidas Espectral' },
      { type: 'skeleton_archer', x: 270, y: 410 },
      { type: 'skeleton_necromancer', x: 280, y: 345 },
      // Falange Noreste
      { type: 'skeleton_hoplite', x: 1275, y: 420 },
      { type: 'skeleton_archer', x: 1315, y: 390 },
      { type: 'skeleton_necromancer', x: 1255, y: 375 },
      // Guardianes Colosos
      { type: 'obsidian_golem', x: 330, y: 740 },
      { type: 'obsidian_golem', x: 1270, y: 740 }
    ],
    marketModifiers: { wood: 1.28, ore: 1.24, fish: 1.32, crop: 1.35, seed: 1.05, monster: 1.30, refined: 1.26, luxury: 1.48, consumable: 1.15 },
    specialty: 'Centro imperial y mejoras supremas',
    demand: 'Paga fortunas por Bienes de Lujo, Vino y Joyas'
  }
];
