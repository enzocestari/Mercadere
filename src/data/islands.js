// ============================================================================
// Mercadere — Catálogo de Islas, Zonas de Exploración y Cuevas de Minería
// ============================================================================
// - Ágora Segura (Safety): ciudad santuario con edificios y NPCs (0 enemigos).
// - Isla Refugio (Privada): única isla donde se construye y se planta.
// - Islas de Exploración (5× superficie): zonas de farmeo, zona élite,
//   guarida de Monstruo Final (.glb), bosque de tala, cueva de minería,
//   cala de pesca y únicamente el NPC de viaje.
// ============================================================================

export const ISLAND_BIOMES = Object.freeze({
  MEDITERRANEAN: 'mediterranean',
  AEGEAN: 'aegean',
  VOLCANIC: 'volcanic',
  ACROPOLIS: 'acropolis',
  CAVE: 'cave'
});

export const ZONE_TYPES = Object.freeze({
  SAFE_SHORE: 'safe_shore',
  LOGGING: 'logging',
  FISHING: 'fishing',
  MINING_CAVE: 'mining_cave',
  FARMING: 'farming',
  ELITE: 'elite',
  BOSS: 'boss',
  PLANTING: 'planting'
});

function defineCave(spec) {
  if (!spec) return null;
  return {
    id: spec.id,
    name: spec.name,
    entrance: {
      x: spec.entrance.x,
      y: spec.entrance.y,
      radius: spec.entrance.radius || 76,
      label: spec.entrance.label || spec.name
    },
    interior: {
      biome: ISLAND_BIOMES.CAVE,
      size: { w: spec.interior.size?.w || 1600, h: spec.interior.size?.h || 1200 },
      spawn: { x: spec.interior.spawn?.x || 800, y: spec.interior.spawn?.y || 960 },
      exit: {
        x: spec.interior.exit?.x || 800,
        y: spec.interior.exit?.y || 1030,
        radius: spec.interior.exit?.radius || 72,
        label: 'Salir de la Cueva'
      },
      palette: {
        floor: '#2b2826',
        floorAlt: '#383330',
        wall: '#1a1817',
        crystal: spec.interior.crystalColor || '#38bdf8',
        ambient: spec.interior.ambientColor || '#475569',
        torch: '#ff9436'
      },
      rocks: (spec.interior.rocks || []).map((r) => ({ ...r })),
      enemySpawns: (spec.interior.enemySpawns || []).map((e) => ({ ...e }))
    }
  };
}

function defineIsland(spec) {
  if (!spec?.id || !spec?.name || !spec?.size) {
    throw new Error('[islands] Toda isla debe declarar id, name y size.');
  }

  const isRefuge = Boolean(spec.isRefuge);
  const isSafeZone = Boolean(spec.isSafeZone || isRefuge);

  return {
    id: spec.id,
    name: spec.name,
    subtitle: spec.subtitle || '',
    tier: Math.max(1, Math.round(Number(spec.tier) || 1)),
    recommendedLevel: Math.max(1, Math.round(Number(spec.recommendedLevel) || 1)),
    mapX: Number(spec.mapX) || 50,
    mapY: Number(spec.mapY) || 50,
    biome: spec.biome || ISLAND_BIOMES.MEDITERRANEAN,
    isSafeZone,
    isRefuge,
    canBuild: isRefuge,
    canPlant: isRefuge,
    palette: { ...spec.palette },
    size: { w: spec.size.w, h: spec.size.h },
    townCenter: { ...spec.townCenter },
    spawn: { ...spec.spawn },
    buildings: isSafeZone ? (spec.buildings || []).map((b) => ({ ...b })) : [],
    ruins: (spec.ruins || []).map((r) => ({ ...r })),
    npcs: (spec.npcs || []).map((n) => ({ ...n })),
    farmPlots: isRefuge ? (spec.farmPlots || []).map((p) => ({ ...p })) : [],
    zones: (spec.zones || []).map((z) => ({ ...z })),
    cave: defineCave(spec.cave || null),
    resources: {
      trees: (spec.resources?.trees || []).map((t) => ({ ...t })),
      rocks: (spec.resources?.rocks || []).map((r) => ({ ...r })),
      fish: (spec.resources?.fish || []).map((f) => ({ ...f, pool: [...f.pool] }))
    },
    enemySpawns: isSafeZone ? [] : (spec.enemySpawns || []).map((e) => ({ ...e })),
    marketModifiers: { ...(spec.marketModifiers || {}) },
    specialty: spec.specialty || '',
    demand: spec.demand || ''
  };
}

export const ISLANDS_DATA = [
  // ==========================================================================
  // 1. ÁGORA SEGURA (SAFETY — Única ciudad con edificios y NPCs)
  // ==========================================================================
  defineIsland({
    id: 'isla_verde',
    name: 'Ágora Segura (Safety)',
    subtitle: 'Ciudad Santuario · Mercado, Herrero, Alquimia y Puerto',
    tier: 1,
    recommendedLevel: 1,
    mapX: 20,
    mapY: 64,
    biome: ISLAND_BIOMES.MEDITERRANEAN,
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
      { type: 'craft', x: 935, y: 415, w: 132, h: 86, label: 'Herrero de Bronce', icon: '⚒️', roofColor: '#5c4b42' },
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
    zones: [
      { id: 'safety_fishing_w', type: ZONE_TYPES.FISHING, name: 'Muelle Oeste', x: 430, y: 940, radius: 140 },
      { id: 'safety_fishing_e', type: ZONE_TYPES.FISHING, name: 'Muelle Este', x: 1160, y: 935, radius: 140 }
    ],
    resources: {
      trees: [
        { item: 'roble', count: 6 }
      ],
      rocks: [
        { item: 'piedra', count: 4 }
      ],
      fish: [
        { pool: ['sardina', 'atun'], x: 430, y: 955 },
        { pool: ['sardina', 'atun'], x: 1160, y: 945 }
      ]
    },
    enemySpawns: [],
    marketModifiers: { wood: 0.85, crop: 0.88, ore: 1.18, fish: 1.05, seed: 0.92, monster: 1.10, refined: 1.05, luxury: 1.12, consumable: 1.0 },
    specialty: 'Ciudad Segura · Herrero, Comercio y Puerto',
    demand: 'Botín de monstruos, Lingotes y Bienes de Lujo'
  }),

  // ==========================================================================
  // 2. ISLA PRIVADA (REFUGIO — Única isla edificable y cultivable)
  // ==========================================================================
  defineIsland({
    id: 'isla_refugio',
    name: 'Isla Refugio',
    subtitle: 'Tu isla privada · Única tierra donde puedes construir y plantar',
    tier: 1,
    recommendedLevel: 1,
    mapX: 34,
    mapY: 78,
    biome: ISLAND_BIOMES.MEDITERRANEAN,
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
    size: { w: 2400, h: 1760 },
    townCenter: { x: 1200, y: 880 },
    spawn: { x: 1200, y: 1260 },
    buildings: [
      { type: 'dock', x: 1135, y: 1365, w: 130, h: 88, label: 'Bote al Safety', icon: '⛵', roofColor: '#7c4b24', action: 'safety' }
    ],
    ruins: [],
    npcs: [
      { name: 'Barquero al Safety', x: 1095, y: 1325, role: 'safety', cloak: '#1d6f8a' }
    ],
    // 4 parcelas iniciales listas para plantar con la Pala (ampliables con kits)
    farmPlots: [
      { x: 920, y: 1010 }, { x: 984, y: 1010 },
      { x: 920, y: 1068 }, { x: 984, y: 1068 }
    ],
    zones: [
      { id: 'refuge_farm', type: ZONE_TYPES.PLANTING, name: 'Huerta Privada', x: 952, y: 1040, radius: 220 },
      { id: 'refuge_fish_w', type: ZONE_TYPES.FISHING, name: 'Cala del Refugio', x: 680, y: 1410, radius: 160 },
      { id: 'refuge_fish_e', type: ZONE_TYPES.FISHING, name: 'Costa Serena', x: 1720, y: 1400, radius: 160 }
    ],
    resources: {
      trees: [
        { item: 'roble', count: 10 }
      ],
      rocks: [
        { item: 'piedra', count: 8 },
        { item: 'carbon', count: 3 },
        { item: 'cobre', count: 3 }
      ],
      fish: [
        { pool: ['sardina', 'atun'], x: 680, y: 1410 },
        { pool: ['sardina', 'atun'], x: 1720, y: 1400 }
      ]
    },
    enemySpawns: [],
    marketModifiers: { wood: 1.0, crop: 1.0, ore: 1.0, fish: 1.0, seed: 1.0, monster: 1.0, refined: 1.0, luxury: 1.0, consumable: 1.0 },
    specialty: 'Terreno privado edificable y cultivable',
    demand: 'Tu base: Mesas, Hornos, Baúles y Huerta'
  }),

  // ==========================================================================
  // 3. BAHÍA DEL EGEO (Exploración Tier 1-2 · 5× Superficie · Jefe Minotauro)
  // ==========================================================================
  defineIsland({
    id: 'bahia_coral',
    name: 'Bahía del Egeo',
    subtitle: 'Bosques de cedro, cuevas costeras y territorio del Minotauro',
    tier: 1,
    recommendedLevel: 2,
    mapX: 68,
    mapY: 72,
    biome: ISLAND_BIOMES.AEGEAN,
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
    size: { w: 3600, h: 2640 },
    townCenter: { x: 1800, y: 1320 },
    spawn: { x: 1800, y: 2110 },
    buildings: [],
    ruins: [
      { x: 1080, y: 1220, kind: 'pillar_broken' },
      { x: 2540, y: 920, kind: 'colonnade' },
      { x: 1720, y: 740, kind: 'arch' },
      { x: 1880, y: 740, kind: 'statue' }
    ],
    npcs: [
      { name: 'Barquero de Viaje', x: 1710, y: 2160, role: 'map', cloak: '#1d6f8a' }
    ],
    zones: [
      { id: 'bahia_shore', type: ZONE_TYPES.SAFE_SHORE, name: 'Desembarco del Egeo', x: 1800, y: 2120, radius: 240 },
      { id: 'bahia_logging', type: ZONE_TYPES.LOGGING, name: 'Bosque de Cedro', x: 960, y: 1680, radius: 340 },
      { id: 'bahia_fishing', type: ZONE_TYPES.FISHING, name: 'Cala de Perlas', x: 2660, y: 2040, radius: 300 },
      { id: 'bahia_cave_zone', type: ZONE_TYPES.MINING_CAVE, name: 'Cueva de Caliza y Cobre', x: 940, y: 740, radius: 220 },
      { id: 'bahia_farm_w', type: ZONE_TYPES.FARMING, name: 'Pradera de Jabalíes', x: 1240, y: 1260, radius: 340 },
      { id: 'bahia_farm_e', type: ZONE_TYPES.FARMING, name: 'Campamento Sátiro', x: 2380, y: 1460, radius: 360 },
      { id: 'bahia_elite', type: ZONE_TYPES.ELITE, name: 'Claro del Astado (Élite)', x: 2620, y: 860, radius: 280 },
      { id: 'bahia_boss', type: ZONE_TYPES.BOSS, name: 'Guarida del Minotauro', x: 1800, y: 590, radius: 300 }
    ],
    cave: {
      id: 'cave_bahia_coral',
      name: 'Cueva de la Bahía',
      entrance: { x: 940, y: 740, radius: 82, label: 'Entrar a Cueva Minera' },
      interior: {
        size: { w: 1600, h: 1200 },
        spawn: { x: 800, y: 940 },
        exit: { x: 800, y: 1030, radius: 74 },
        crystalColor: '#d97706',
        ambientColor: '#4f5d6b',
        rocks: [
          { item: 'piedra', count: 8 },
          { item: 'carbon', count: 7 },
          { item: 'cobre', count: 10 },
          { item: 'hierro', count: 4 }
        ],
        enemySpawns: [
          { type: 'wild_boar', x: 520, y: 580 },
          { type: 'satyr_raider', x: 1080, y: 540 },
          { type: 'satyr_peltast', x: 800, y: 420 }
        ]
      }
    },
    resources: {
      trees: [
        { item: 'roble', count: 12, zoneId: 'bahia_logging' },
        { item: 'caoba', count: 14, zoneId: 'bahia_logging' },
        { item: 'ebano', count: 5, zoneId: 'bahia_logging' }
      ],
      rocks: [
        { item: 'piedra', count: 6, zoneId: 'bahia_cave_zone' },
        { item: 'cobre', count: 5, zoneId: 'bahia_cave_zone' }
      ],
      fish: [
        { pool: ['sardina', 'atun', 'langosta'], x: 2480, y: 2070 },
        { pool: ['atun', 'langosta', 'perla'], x: 2660, y: 2030 },
        { pool: ['langosta', 'perla'], x: 2820, y: 1960 }
      ]
    },
    enemySpawns: [
      // Zona de Farmeo Oeste: Manada de Jabalíes
      { type: 'wild_boar', x: 1120, y: 1340 },
      { type: 'wild_boar', x: 1210, y: 1260 },
      { type: 'wild_boar', x: 1320, y: 1320 },
      { type: 'wild_boar', x: 1260, y: 1170 },
      { type: 'wild_boar', x: 1140, y: 1190 },
      // Zona de Farmeo Este: Campamento Sátiro
      { type: 'satyr_raider', x: 2290, y: 1520 },
      { type: 'satyr_raider', x: 2410, y: 1480 },
      { type: 'satyr_peltast', x: 2490, y: 1410 },
      { type: 'satyr_shaman', x: 2350, y: 1380 },
      { type: 'satyr_raider', x: 2260, y: 1410 },
      // Zona Élite Noreste: Kratos el Astado + Escolta
      { type: 'satyr_raider', x: 2620, y: 860, isHeroElite: true, eliteName: 'Kratos el Astado' },
      { type: 'satyr_peltast', x: 2540, y: 910 },
      { type: 'satyr_shaman', x: 2700, y: 900 },
      // Monstruo Final (Norte): Minotauro de la Llanura
      { type: 'boss_minotaur', x: 1800, y: 590 }
    ],
    marketModifiers: { fish: 0.74, wood: 0.86, ore: 1.38, crop: 1.08, seed: 0.85, monster: 1.18, refined: 1.16, luxury: 1.18, consumable: 1.05 },
    specialty: 'Bosque de Cedro, Pesca de Perlas y Cueva de Cobre',
    demand: 'Hierro, Acero y Estatuas'
  }),

  // ==========================================================================
  // 4. MONTES DE HEFESTO (Exploración Tier 2-3 · 5× Superficie · Jefe Cíclope)
  // ==========================================================================
  defineIsland({
    id: 'pico_hierro',
    name: 'Montes de Hefesto',
    subtitle: 'Riscos volcánicos, mina profunda de hierro y fragua del Cíclope',
    tier: 2,
    recommendedLevel: 4,
    mapX: 46,
    mapY: 24,
    biome: ISLAND_BIOMES.VOLCANIC,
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
    size: { w: 3600, h: 2640 },
    townCenter: { x: 1800, y: 1320 },
    spawn: { x: 1800, y: 2110 },
    buildings: [],
    ruins: [
      { x: 1120, y: 1160, kind: 'arch' },
      { x: 2560, y: 880, kind: 'colonnade' },
      { x: 1800, y: 740, kind: 'statue' },
      { x: 2320, y: 1580, kind: 'pillar_broken' }
    ],
    npcs: [
      { name: 'Barquero de Viaje', x: 1710, y: 2160, role: 'map', cloak: '#1d6f8a' }
    ],
    zones: [
      { id: 'hefesto_shore', type: ZONE_TYPES.SAFE_SHORE, name: 'Desembarco de Ceniza', x: 1800, y: 2120, radius: 240 },
      { id: 'hefesto_logging', type: ZONE_TYPES.LOGGING, name: 'Pinar de Ceniza', x: 960, y: 1680, radius: 330 },
      { id: 'hefesto_fishing', type: ZONE_TYPES.FISHING, name: 'Ensenada Termal', x: 2640, y: 2040, radius: 290 },
      { id: 'hefesto_cave_zone', type: ZONE_TYPES.MINING_CAVE, name: 'Caverna de Hierro y Plata', x: 940, y: 740, radius: 220 },
      { id: 'hefesto_farm_w', type: ZONE_TYPES.FARMING, name: 'Desfiladero Sátiro', x: 1240, y: 1260, radius: 350 },
      { id: 'hefesto_farm_e', type: ZONE_TYPES.FARMING, name: 'Ruinas Hoplitas', x: 2380, y: 1460, radius: 360 },
      { id: 'hefesto_elite', type: ZONE_TYPES.ELITE, name: 'Altar del Inmortal (Élite)', x: 2620, y: 860, radius: 290 },
      { id: 'hefesto_boss', type: ZONE_TYPES.BOSS, name: 'Forja del Cíclope', x: 1800, y: 590, radius: 310 }
    ],
    cave: {
      id: 'cave_pico_hierro',
      name: 'Mina Profunda de Hefesto',
      entrance: { x: 940, y: 740, radius: 82, label: 'Entrar a Mina de Hefesto' },
      interior: {
        size: { w: 1680, h: 1260 },
        spawn: { x: 840, y: 980 },
        exit: { x: 840, y: 1080, radius: 74 },
        crystalColor: '#94a3b8',
        ambientColor: '#574a42',
        rocks: [
          { item: 'carbon', count: 6 },
          { item: 'cobre', count: 6 },
          { item: 'hierro', count: 11 },
          { item: 'plata', count: 7 },
          { item: 'oro_mineral', count: 4 }
        ],
        enemySpawns: [
          { type: 'skeleton_hoplite', x: 520, y: 600 },
          { type: 'skeleton_archer', x: 1160, y: 580 },
          { type: 'skeleton_hoplite', x: 840, y: 420, isHeroElite: true, eliteName: 'Capataz de la Mina' }
        ]
      }
    },
    resources: {
      trees: [
        { item: 'pino', count: 16, zoneId: 'hefesto_logging' },
        { item: 'caoba', count: 6, zoneId: 'hefesto_logging' }
      ],
      rocks: [
        { item: 'cobre', count: 5, zoneId: 'hefesto_cave_zone' },
        { item: 'hierro', count: 6, zoneId: 'hefesto_cave_zone' }
      ],
      fish: [
        { pool: ['sardina', 'atun'], x: 2490, y: 2070 },
        { pool: ['atun', 'langosta'], x: 2660, y: 2025 },
        { pool: ['atun', 'langosta'], x: 2810, y: 1965 }
      ]
    },
    enemySpawns: [
      // Zona de Farmeo Oeste: Escuadrón Sátiro
      { type: 'satyr_raider', x: 1130, y: 1330 },
      { type: 'satyr_raider', x: 1240, y: 1270 },
      { type: 'satyr_peltast', x: 1330, y: 1310 },
      { type: 'satyr_shaman', x: 1220, y: 1170 },
      { type: 'satyr_peltast', x: 1120, y: 1200 },
      // Zona de Farmeo Este: Falange No-muerta
      { type: 'skeleton_hoplite', x: 2290, y: 1520 },
      { type: 'skeleton_hoplite', x: 2420, y: 1480 },
      { type: 'skeleton_archer', x: 2510, y: 1410 },
      { type: 'skeleton_necromancer', x: 2360, y: 1370 },
      { type: 'skeleton_archer', x: 2260, y: 1400 },
      // Zona Élite Noreste: Nikandro el Inmortal + Escolta
      { type: 'skeleton_hoplite', x: 2620, y: 860, isHeroElite: true, eliteName: 'Nikandro el Inmortal' },
      { type: 'skeleton_archer', x: 2530, y: 920 },
      { type: 'skeleton_necromancer', x: 2710, y: 900 },
      // Monstruo Final (Norte): Cíclope de la Forja
      { type: 'boss_cyclops', x: 1800, y: 590 }
    ],
    marketModifiers: { ore: 0.72, wood: 1.32, crop: 1.36, fish: 1.34, seed: 1.24, monster: 1.15, refined: 0.92, luxury: 1.24, consumable: 1.18 },
    specialty: 'Mina de Hierro, Plata y Oro · Ruinas Hoplitas',
    demand: 'Pescado, Pan, Madera y Cultivos'
  }),

  // ==========================================================================
  // 5. ACRÓPOLIS DORADA (Exploración Tier 3-4 · 5× Superficie · Titán Obsidiana)
  // ==========================================================================
  defineIsland({
    id: 'ciudadela_dorada',
    name: 'Acrópolis Dorada',
    subtitle: 'Ruinas imperiales, cueva de oricalco y trono del Titán de Obsidiana',
    tier: 3,
    recommendedLevel: 6,
    mapX: 82,
    mapY: 25,
    biome: ISLAND_BIOMES.ACROPOLIS,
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
    size: { w: 3600, h: 2640 },
    townCenter: { x: 1800, y: 1320 },
    spawn: { x: 1800, y: 2110 },
    buildings: [],
    ruins: [
      { x: 1120, y: 1180, kind: 'colonnade' },
      { x: 2540, y: 880, kind: 'colonnade' },
      { x: 1700, y: 740, kind: 'arch' },
      { x: 1900, y: 740, kind: 'statue' }
    ],
    npcs: [
      { name: 'Barquero de Viaje', x: 1710, y: 2160, role: 'map', cloak: '#1d6f8a' }
    ],
    zones: [
      { id: 'acropolis_shore', type: ZONE_TYPES.SAFE_SHORE, name: 'Desembarco Imperial', x: 1800, y: 2120, radius: 240 },
      { id: 'acropolis_logging', type: ZONE_TYPES.LOGGING, name: 'Arboleda de Ébano', x: 960, y: 1680, radius: 340 },
      { id: 'acropolis_fishing', type: ZONE_TYPES.FISHING, name: 'Bahía de Poseidón', x: 2660, y: 2040, radius: 300 },
      { id: 'acropolis_cave_zone', type: ZONE_TYPES.MINING_CAVE, name: 'Gruta de Rubí y Oricalco', x: 940, y: 740, radius: 220 },
      { id: 'acropolis_farm_w', type: ZONE_TYPES.FARMING, name: 'Patio de los Caídos', x: 1240, y: 1260, radius: 360 },
      { id: 'acropolis_farm_e', type: ZONE_TYPES.FARMING, name: 'Calzada Espectral', x: 2380, y: 1460, radius: 360 },
      { id: 'acropolis_elite', type: ZONE_TYPES.ELITE, name: 'Bastión de Obsidiana (Élite)', x: 2620, y: 860, radius: 300 },
      { id: 'acropolis_boss', type: ZONE_TYPES.BOSS, name: 'Trono del Titán', x: 1800, y: 590, radius: 320 }
    ],
    cave: {
      id: 'cave_ciudadela_dorada',
      name: 'Gruta del Oricalco',
      entrance: { x: 940, y: 740, radius: 82, label: 'Entrar a Gruta de Oricalco' },
      interior: {
        size: { w: 1720, h: 1280 },
        spawn: { x: 860, y: 1000 },
        exit: { x: 860, y: 1100, radius: 74 },
        crystalColor: '#38bdf8',
        ambientColor: '#3b4a61',
        rocks: [
          { item: 'hierro', count: 5 },
          { item: 'plata', count: 6 },
          { item: 'oro_mineral', count: 8 },
          { item: 'rubi', count: 7 },
          { item: 'mitril', count: 6 }
        ],
        enemySpawns: [
          { type: 'skeleton_hoplite', x: 540, y: 620 },
          { type: 'skeleton_necromancer', x: 1180, y: 600 },
          { type: 'obsidian_golem', x: 860, y: 420 }
        ]
      }
    },
    resources: {
      trees: [
        { item: 'caoba', count: 10, zoneId: 'acropolis_logging' },
        { item: 'ebano', count: 14, zoneId: 'acropolis_logging' }
      ],
      rocks: [
        { item: 'oro_mineral', count: 5, zoneId: 'acropolis_cave_zone' },
        { item: 'rubi', count: 4, zoneId: 'acropolis_cave_zone' }
      ],
      fish: [
        { pool: ['atun', 'langosta', 'perla'], x: 2480, y: 2070 },
        { pool: ['langosta', 'perla'], x: 2660, y: 2030 },
        { pool: ['langosta', 'perla'], x: 2820, y: 1960 }
      ]
    },
    enemySpawns: [
      // Zona de Farmeo Oeste: Falange Espectral
      { type: 'skeleton_hoplite', x: 1140, y: 1330 },
      { type: 'skeleton_hoplite', x: 1250, y: 1260 },
      { type: 'skeleton_archer', x: 1340, y: 1300 },
      { type: 'skeleton_necromancer', x: 1220, y: 1170 },
      { type: 'skeleton_archer', x: 1120, y: 1190 },
      // Zona de Farmeo Este: Guardia de Ultratumba
      { type: 'skeleton_hoplite', x: 2290, y: 1520 },
      { type: 'skeleton_hoplite', x: 2420, y: 1470 },
      { type: 'skeleton_archer', x: 2510, y: 1410 },
      { type: 'skeleton_necromancer', x: 2360, y: 1370 },
      { type: 'skeleton_hoplite', x: 2260, y: 1400 },
      // Zona Élite Noreste: Leónidas Espectral + Gólem de Obsidiana
      { type: 'skeleton_hoplite', x: 2560, y: 890, isHeroElite: true, eliteName: 'Leónidas Espectral' },
      { type: 'obsidian_golem', x: 2680, y: 840 },
      { type: 'skeleton_necromancer', x: 2620, y: 940 },
      // Monstruo Final (Norte): Titán de Obsidiana
      { type: 'boss_obsidian_titan', x: 1800, y: 590 }
    ],
    marketModifiers: { wood: 1.28, ore: 1.24, fish: 1.32, crop: 1.35, seed: 1.05, monster: 1.30, refined: 1.26, luxury: 1.48, consumable: 1.15 },
    specialty: 'Ébano, Gruta de Rubí/Oricalco y Titán de Obsidiana',
    demand: 'Paga fortunas por Bienes de Lujo, Vino y Joyas'
  })
];

// ============================================================================
// ÍNDICES Y HELPERS DE CONSULTA (O(1))
// ============================================================================

export const ISLAND_BY_ID = Object.freeze(
  ISLANDS_DATA.reduce((acc, isl) => {
    acc[isl.id] = isl;
    return acc;
  }, {})
);

export function getIslandById(islandId) {
  return (islandId && ISLAND_BY_ID[islandId]) || ISLANDS_DATA[0];
}

export function isBuildingAllowedOnIsland(islandOrId) {
  const isl = typeof islandOrId === 'string' ? getIslandById(islandOrId) : islandOrId;
  return Boolean(isl && isl.canBuild);
}

export function isPlantingAllowedOnIsland(islandOrId) {
  const isl = typeof islandOrId === 'string' ? getIslandById(islandOrId) : islandOrId;
  return Boolean(isl && isl.canPlant);
}

export function getIslandCaveDef(islandOrId) {
  const isl = typeof islandOrId === 'string' ? getIslandById(islandOrId) : islandOrId;
  return isl?.cave || null;
}

export function getExplorationIslands() {
  return ISLANDS_DATA.filter((isl) => !isl.isSafeZone);
}

/**
 * Devuelve la zona nombrada donde se encuentra una posición (x, y) de la isla.
 */
export function getZoneAtPosition(islandOrId, x, y) {
  const isl = typeof islandOrId === 'string' ? getIslandById(islandOrId) : islandOrId;
  if (!isl || !Array.isArray(isl.zones)) return null;

  let bestZone = null;
  let bestDist = Infinity;
  for (const z of isl.zones) {
    const dist = Math.hypot(x - z.x, y - z.y);
    if (dist <= z.radius && dist < bestDist) {
      bestDist = dist;
      bestZone = z;
    }
  }
  return bestZone;
}
