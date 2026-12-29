// ============================================================================
// Mercadere — Catálogo de Enemigos, Élites y Monstruos Finales (.glb)
// ============================================================================
// - Botín de equipo: exclusivamente piezas con modelo 3D .glb activo.
// - Pergaminos de recetas: botín exclusivo de Monstruos Finales (Jefes).
// - Grupos de aparición: `small` (farmeo), `elite` (zonas élite) y `boss`.
// ============================================================================

export const ENEMY_ROLES = Object.freeze({
  MELEE: 'melee',
  RANGED: 'ranged',
  SUPPORT: 'support',
  BOSS: 'boss'
});

export const ENEMY_SPAWN_GROUPS = Object.freeze({
  SMALL: 'small',
  ELITE: 'elite',
  BOSS: 'boss'
});

/**
 * Multiplicadores deterministas al promover un enemigo común a variante Élite.
 */
export const ELITE_SCALING = Object.freeze({
  hpMult: 1.85,
  atkMult: 1.32,
  defBonus: 3,
  xpMult: 2.1,
  goldMult: 2.0,
  scaleMult: 1.24,
  dropChanceBoost: 0.14
});

function clampChance(val) {
  return Math.max(0, Math.min(1, Number(val) || 0));
}

function normalizeDrops(list = []) {
  return list
    .filter((d) => d && d.id)
    .map((d) => ({
      id: d.id,
      chance: clampChance(d.chance),
      minQty: Math.max(1, Math.round(Number(d.minQty) || 1)),
      maxQty: Math.max(1, Math.round(Number(d.maxQty || d.minQty) || 1)),
      isRecipeScroll: Boolean(d.isRecipeScroll)
    }));
}

function normalizeGearDrops(list = []) {
  return list
    .filter((g) => g && g.slot && g.id)
    .map((g) => ({
      slot: g.slot,
      id: g.id,
      chance: clampChance(g.chance)
    }));
}

/**
 * Fábrica validada que garantiza consistencia estructural para cualquier enemigo o Jefe.
 */
function defineEnemy(spec) {
  if (!spec?.id || !spec?.name) {
    throw new Error('[enemies] Toda definición de enemigo debe declarar id y name.');
  }

  const goldMin = Math.max(1, Math.round(Number(spec.goldMin) || 5));
  const goldMax = Math.max(goldMin, Math.round(Number(spec.goldMax) || goldMin));
  const isBoss = Boolean(spec.isBoss || spec.role === ENEMY_ROLES.BOSS);
  const isElite = Boolean(spec.isElite || isBoss);

  const spawnGroup =
    spec.spawnGroup ||
    (isBoss
      ? ENEMY_SPAWN_GROUPS.BOSS
      : isElite
        ? ENEMY_SPAWN_GROUPS.ELITE
        : ENEMY_SPAWN_GROUPS.SMALL);

  const drops = normalizeDrops(spec.drops);
  const gearDrops = normalizeGearDrops(spec.gearDrops);

  const def = {
    id: spec.id,
    name: spec.name,
    title: spec.title || '',
    category: spec.category || 'Bestia',
    level: Math.max(1, Math.round(Number(spec.level) || 1)),
    role: spec.role || ENEMY_ROLES.MELEE,
    tier: Math.max(1, Math.round(Number(spec.tier) || 1)),
    spawnGroup,
    isElite,
    isBoss,
    modelKey: spec.modelKey || null,
    fallbackRigType: spec.fallbackRigType || spec.id,
    scale: Math.max(0.6, Number(spec.scale) || (isBoss ? 1.42 : isElite ? 1.2 : 1.0)),
    maxHp: Math.max(10, Math.round(Number(spec.maxHp) || 40)),
    atk: Math.max(1, Math.round(Number(spec.atk) || 6)),
    def: Math.max(0, Math.round(Number(spec.def) || 0)),
    speed: Math.max(30, Number(spec.speed) || 90),
    radius: Math.max(12, Number(spec.radius) || 17),
    attackRange: Math.max(28, Number(spec.attackRange) || 42),
    preferredDist: spec.preferredDist ? Number(spec.preferredDist) : undefined,
    attackCooldown: Math.max(0.45, Number(spec.attackCooldown) || 1.25),
    healCooldown: spec.healCooldown ? Number(spec.healCooldown) : undefined,
    healAmount: spec.healAmount ? Math.round(Number(spec.healAmount)) : undefined,
    healRange: spec.healRange ? Number(spec.healRange) : undefined,
    projectileColor: spec.projectileColor || undefined,
    projectileSpeed: spec.projectileSpeed ? Number(spec.projectileSpeed) : undefined,
    respawnSeconds: Math.max(10, Number(spec.respawnSeconds) || (isBoss ? 120 : isElite ? 55 : 22)),
    xpReward: Math.max(5, Math.round(Number(spec.xpReward) || 20)),
    goldMin,
    goldMax,
    humanoid: Boolean(spec.humanoid),
    loadoutPool: spec.loadoutPool || null,
    drops,
    gearDrops,
    colors: { ...(spec.colors || {}) }
  };

  return def;
}

// ============================================================================
// 1. ENEMIGOS DE FARMEO (PEQUEÑOS / PACKS) Y ÉLITES
// ============================================================================

export const ENEMIES_DATA = {
  wild_boar: defineEnemy({
    id: 'wild_boar',
    name: 'Jabalí de Erimanto',
    category: 'Bestia',
    level: 1,
    role: ENEMY_ROLES.MELEE,
    tier: 1,
    spawnGroup: ENEMY_SPAWN_GROUPS.SMALL,
    maxHp: 46,
    atk: 8,
    def: 1,
    speed: 96,
    radius: 17,
    attackRange: 38,
    attackCooldown: 1.25,
    xpReward: 22,
    goldMin: 8,
    goldMax: 18,
    drops: [
      { id: 'piel_jabali', chance: 0.72 },
      { id: 'colmillo_jabali', chance: 0.45 },
      { id: 'pieza_filo_bronce', chance: 0.30 },
      { id: 'pocion_ambrosia', chance: 0.20 }
    ],
    gearDrops: [
      { slot: 'boots', id: 'gl_boots', chance: 0.08 }
    ],
    colors: {
      body: '#63422e',
      bodyLight: '#875c42',
      bodyDark: '#3f271a',
      mane: '#2b1a12',
      tusk: '#f7eedb',
      eye: '#ff3b30'
    }
  }),

  satyr_raider: defineEnemy({
    id: 'satyr_raider',
    name: 'Sátiro Saqueador',
    category: 'Sátiro',
    level: 2,
    role: ENEMY_ROLES.MELEE,
    tier: 2,
    spawnGroup: ENEMY_SPAWN_GROUPS.SMALL,
    maxHp: 82,
    atk: 12,
    def: 3,
    speed: 106,
    radius: 17,
    attackRange: 44,
    attackCooldown: 1.15,
    xpReward: 40,
    goldMin: 18,
    goldMax: 34,
    humanoid: true,
    loadoutPool: {
      weapons: [
        { kind: 'spear', name: 'Lanza de Bronce', atkBonus: 3, color: 0xb88635 },
        { kind: 'mace', name: 'Maza de Hierro', atkBonus: 4, color: 0x7c8794 },
        { kind: 'sword', name: 'Espada Corta', atkBonus: 2, color: 0xc2954e }
      ],
      shields: [
        { kind: 'wood', name: 'Rodela de Madera', defBonus: 2, color: 0x6e4422 },
        { kind: 'bronze', name: 'Escudo de Bronce', defBonus: 4, color: 0xb88635 }
      ],
      armors: [
        { kind: 'leather', name: 'Coraza de Cuero', defBonus: 2, color: 0x6b3e1f },
        { kind: 'bronze', name: 'Peto de Bronce', defBonus: 4, color: 0xb58234 }
      ]
    },
    drops: [
      { id: 'cuerno_satiro', chance: 0.68 },
      { id: 'pieza_filo_bronce', chance: 0.40 },
      { id: 'pieza_asta_hierro', chance: 0.22 },
      { id: 'pocion_ambrosia', chance: 0.28 }
    ],
    gearDrops: [
      { slot: 'gauntlets', id: 'gl_gauntlets', chance: 0.10 },
      { slot: 'weapon', id: 'gl_mace', chance: 0.08 }
    ],
    colors: {
      body: '#8a543b',
      bodyLight: '#ad6d4e',
      fur: '#46281a',
      armor: '#b88339',
      horn: '#dfd2ba',
      eye: '#fbbf24'
    }
  }),

  satyr_peltast: defineEnemy({
    id: 'satyr_peltast',
    name: 'Sátiro Arquero',
    category: 'Sátiro',
    level: 3,
    role: ENEMY_ROLES.RANGED,
    tier: 2,
    spawnGroup: ENEMY_SPAWN_GROUPS.SMALL,
    maxHp: 64,
    atk: 11,
    def: 2,
    speed: 102,
    radius: 16,
    attackRange: 195,
    preferredDist: 145,
    attackCooldown: 1.55,
    projectileColor: '#e5c176',
    projectileSpeed: 310,
    xpReward: 42,
    goldMin: 18,
    goldMax: 32,
    humanoid: true,
    loadoutPool: {
      weapons: [{ kind: 'bow', name: 'Arco de Caza', atkBonus: 3, color: 0x8c5628 }],
      shields: [],
      armors: [{ kind: 'leather', name: 'Chaleco de Cazador', defBonus: 2, color: 0x5c3c22 }]
    },
    drops: [
      { id: 'cuerno_satiro', chance: 0.58 },
      { id: 'pieza_asta_hierro', chance: 0.30 },
      { id: 'resina_ambar', chance: 0.32 },
      { id: 'pocion_ambrosia', chance: 0.24 }
    ],
    gearDrops: [
      { slot: 'legs', id: 'gl_legs', chance: 0.10 },
      { slot: 'boots', id: 'gl_boots', chance: 0.10 }
    ],
    colors: {
      body: '#7d4b34',
      bodyLight: '#9e6246',
      fur: '#3c2216',
      armor: '#6b4728',
      horn: '#d6c8ae',
      eye: '#fbbf24'
    }
  }),

  satyr_shaman: defineEnemy({
    id: 'satyr_shaman',
    name: 'Sátiro Chamán',
    category: 'Sátiro',
    level: 3,
    role: ENEMY_ROLES.SUPPORT,
    tier: 2,
    spawnGroup: ENEMY_SPAWN_GROUPS.SMALL,
    maxHp: 72,
    atk: 12,
    def: 2,
    speed: 92,
    radius: 16,
    attackRange: 185,
    preferredDist: 155,
    attackCooldown: 1.85,
    healCooldown: 4.4,
    healAmount: 24,
    healRange: 190,
    projectileColor: '#f97316',
    projectileSpeed: 265,
    xpReward: 48,
    goldMin: 22,
    goldMax: 38,
    humanoid: true,
    loadoutPool: {
      weapons: [{ kind: 'staff', name: 'Báculo de Fuego', atkBonus: 3, color: 0xd97706 }],
      shields: [],
      armors: [{ kind: 'shaman', name: 'Manto Ritual', defBonus: 2, color: 0x7c2d12 }]
    },
    drops: [
      { id: 'cuerno_satiro', chance: 0.65 },
      { id: 'hierba_olimpo', chance: 0.55 },
      { id: 'pieza_asta_hierro', chance: 0.28 },
      { id: 'elixir_vigor', chance: 0.22 }
    ],
    gearDrops: [
      { slot: 'helmet', id: 'gl_helmet', chance: 0.09 }
    ],
    colors: {
      body: '#8f4d36',
      bodyLight: '#b3664c',
      fur: '#3b1e14',
      armor: '#8c3318',
      horn: '#e6d8be',
      eye: '#f97316'
    }
  }),

  skeleton_hoplite: defineEnemy({
    id: 'skeleton_hoplite',
    name: 'Hoplita Esqueleto',
    category: 'No-muerto',
    level: 4,
    role: ENEMY_ROLES.MELEE,
    tier: 3,
    spawnGroup: ENEMY_SPAWN_GROUPS.SMALL,
    maxHp: 124,
    atk: 18,
    def: 6,
    speed: 96,
    radius: 18,
    attackRange: 48,
    attackCooldown: 1.12,
    xpReward: 64,
    goldMin: 28,
    goldMax: 52,
    humanoid: true,
    loadoutPool: {
      weapons: [
        { kind: 'spear', name: 'Lanza Hoplita', atkBonus: 4, color: 0x94a3b8 },
        { kind: 'sword', name: 'Kopis Oxidado', atkBonus: 5, color: 0xb8c2cc }
      ],
      shields: [
        { kind: 'bronze', name: 'Aspis de Bronce', defBonus: 4, color: 0xb88337 },
        { kind: 'iron', name: 'Escudo de Hierro', defBonus: 5, color: 0x64748b }
      ],
      armors: [
        { kind: 'bronze', name: 'Lórica Antigua', defBonus: 4, color: 0xb07c32 },
        { kind: 'iron', name: 'Peto Forjado', defBonus: 5, color: 0x6c7582 }
      ]
    },
    drops: [
      { id: 'hueso_antiguo', chance: 0.72 },
      { id: 'pieza_asta_hierro', chance: 0.36 },
      { id: 'pieza_empunadura_espartana', chance: 0.24 },
      { id: 'hierro', chance: 0.42 },
      { id: 'pocion_ambrosia', chance: 0.26 }
    ],
    gearDrops: [
      { slot: 'shield', id: 'gl_shield', chance: 0.11 },
      { slot: 'legs', id: 'gl_legs', chance: 0.10 }
    ],
    colors: {
      bone: '#eae2ce',
      boneShadow: '#b8ae97',
      shield: '#b88337',
      shieldRim: '#e8c47a',
      crest: '#a8221e',
      soul: '#38bdf8'
    }
  }),

  skeleton_archer: defineEnemy({
    id: 'skeleton_archer',
    name: 'Arquero Esqueleto',
    category: 'No-muerto',
    level: 4,
    role: ENEMY_ROLES.RANGED,
    tier: 3,
    spawnGroup: ENEMY_SPAWN_GROUPS.SMALL,
    maxHp: 90,
    atk: 16,
    def: 4,
    speed: 94,
    radius: 17,
    attackRange: 215,
    preferredDist: 160,
    attackCooldown: 1.5,
    projectileColor: '#7dd3fc',
    projectileSpeed: 335,
    xpReward: 58,
    goldMin: 26,
    goldMax: 46,
    humanoid: true,
    loadoutPool: {
      weapons: [{ kind: 'bow', name: 'Arco Óseo', atkBonus: 4, color: 0xcbc0aa }],
      shields: [],
      armors: [{ kind: 'leather', name: 'Corselete de Hueso', defBonus: 3, color: 0x5c4f3d }]
    },
    drops: [
      { id: 'hueso_antiguo', chance: 0.65 },
      { id: 'pieza_empunadura_espartana', chance: 0.24 },
      { id: 'plata', chance: 0.34 },
      { id: 'pocion_ambrosia', chance: 0.25 }
    ],
    gearDrops: [
      { slot: 'gauntlets', id: 'gl_gauntlets', chance: 0.11 },
      { slot: 'boots', id: 'gl_boots', chance: 0.11 }
    ],
    colors: {
      bone: '#e5ddc7',
      boneShadow: '#afa48d',
      shield: '#8a6b38',
      shieldRim: '#d4b475',
      crest: '#2563eb',
      soul: '#60a5fa'
    }
  }),

  skeleton_necromancer: defineEnemy({
    id: 'skeleton_necromancer',
    name: 'Místico de Ultratumba',
    category: 'No-muerto',
    level: 5,
    role: ENEMY_ROLES.SUPPORT,
    tier: 3,
    spawnGroup: ENEMY_SPAWN_GROUPS.SMALL,
    maxHp: 98,
    atk: 17,
    def: 4,
    speed: 88,
    radius: 17,
    attackRange: 200,
    preferredDist: 165,
    attackCooldown: 1.8,
    healCooldown: 4.5,
    healAmount: 32,
    healRange: 210,
    projectileColor: '#67e8f9',
    projectileSpeed: 280,
    xpReward: 68,
    goldMin: 32,
    goldMax: 56,
    humanoid: true,
    loadoutPool: {
      weapons: [{ kind: 'staff', name: 'Cetro Espectral', atkBonus: 4, color: 0x38bdf8 }],
      shields: [],
      armors: [{ kind: 'shaman', name: 'Túnica de Hades', defBonus: 3, color: 0x263547 }]
    },
    drops: [
      { id: 'hueso_antiguo', chance: 0.72 },
      { id: 'pieza_empunadura_espartana', chance: 0.30 },
      { id: 'elixir_vigor', chance: 0.30 },
      { id: 'plata', chance: 0.40 }
    ],
    gearDrops: [
      { slot: 'armor', id: 'gl_chest', chance: 0.08 }
    ],
    colors: {
      bone: '#e0d8c3',
      boneShadow: '#a69d88',
      shield: '#475569',
      shieldRim: '#94a3b8',
      crest: '#0ea5e9',
      soul: '#38bdf8'
    }
  }),

  // Guardián de Élite (zonas élite y cuevas profundas)
  obsidian_golem: defineEnemy({
    id: 'obsidian_golem',
    name: 'Gólem de Obsidiana',
    title: 'Guardián Élite',
    category: 'Constructo',
    level: 6,
    role: ENEMY_ROLES.MELEE,
    tier: 4,
    spawnGroup: ENEMY_SPAWN_GROUPS.ELITE,
    isElite: true,
    isBoss: false,
    fallbackRigType: 'obsidian_golem',
    scale: 1.18,
    maxHp: 220,
    atk: 26,
    def: 10,
    speed: 76,
    radius: 24,
    attackRange: 54,
    attackCooldown: 1.48,
    xpReward: 120,
    goldMin: 58,
    goldMax: 96,
    drops: [
      { id: 'nucleo_obsidiana', chance: 0.80 },
      { id: 'pieza_nucleo_forja', chance: 0.45 },
      { id: 'rubi', chance: 0.48 },
      { id: 'oro_mineral', chance: 0.50 },
      { id: 'elixir_vigor', chance: 0.40 }
    ],
    gearDrops: [
      { slot: 'armor', id: 'gl_chest', chance: 0.16 },
      { slot: 'shield', id: 'gl_shield', chance: 0.16 },
      { slot: 'helmet', id: 'gl_helmet', chance: 0.16 }
    ],
    colors: {
      rock: '#242029',
      rockDark: '#141118',
      highlight: '#4d4559',
      edge: '#786d8a',
      glow: '#f97316',
      core: '#fde047'
    }
  }),

  // ==========================================================================
  // 2. MONSTRUOS FINALES (JEFES DE ISLA — MODELOS .GLB + PERGAMINOS DE RECETA)
  // ==========================================================================

  boss_minotaur: defineEnemy({
    id: 'boss_minotaur',
    name: 'Minotauro de la Llanura',
    title: 'Monstruo Final',
    category: 'Jefe Bestial',
    level: 4,
    role: ENEMY_ROLES.BOSS,
    tier: 2,
    spawnGroup: ENEMY_SPAWN_GROUPS.BOSS,
    isElite: true,
    isBoss: true,
    modelKey: 'boss_minotaur',
    fallbackRigType: 'satyr_raider',
    scale: 1.48,
    maxHp: 290,
    atk: 24,
    def: 7,
    speed: 92,
    radius: 26,
    attackRange: 58,
    attackCooldown: 1.38,
    respawnSeconds: 110,
    xpReward: 175,
    goldMin: 85,
    goldMax: 140,
    humanoid: true,
    loadoutPool: {
      weapons: [{ kind: 'mace', name: 'Gran Maza de Bronce', atkBonus: 5, color: 0xb88635 }],
      shields: [],
      armors: [{ kind: 'bronze', name: 'Peto del Laberinto', defBonus: 4, color: 0x7c4a21 }]
    },
    drops: [
      { id: 'cuerno_satiro', chance: 0.95, minQty: 2, maxQty: 3 },
      { id: 'piel_jabali', chance: 0.90, minQty: 2, maxQty: 3 },
      { id: 'pocion_ambrosia', chance: 0.65 },
      // Pergaminos de Recetas aprendibles (Set Guardia de la Llanura)
      { id: 'receta_maza_llanura', chance: 0.55, isRecipeScroll: true },
      { id: 'receta_casco_llanura', chance: 0.50, isRecipeScroll: true },
      { id: 'receta_escudo_llanura', chance: 0.45, isRecipeScroll: true },
      { id: 'receta_coraza_llanura', chance: 0.42, isRecipeScroll: true }
    ],
    gearDrops: [
      { slot: 'weapon', id: 'gl_mace', chance: 0.32 },
      { slot: 'armor', id: 'gl_chest', chance: 0.28 },
      { slot: 'helmet', id: 'gl_helmet', chance: 0.28 },
      { slot: 'shield', id: 'gl_shield', chance: 0.28 }
    ],
    colors: {
      body: '#6e3a26',
      bodyLight: '#945238',
      fur: '#2d160e',
      armor: '#c28b3e',
      horn: '#f0e4cc',
      eye: '#ef4444'
    }
  }),

  boss_cyclops: defineEnemy({
    id: 'boss_cyclops',
    name: 'Cíclope de la Forja',
    title: 'Monstruo Final',
    category: 'Jefe Gigante',
    level: 6,
    role: ENEMY_ROLES.BOSS,
    tier: 3,
    spawnGroup: ENEMY_SPAWN_GROUPS.BOSS,
    isElite: true,
    isBoss: true,
    modelKey: 'boss_cyclops',
    fallbackRigType: 'skeleton_hoplite',
    scale: 1.56,
    maxHp: 420,
    atk: 32,
    def: 11,
    speed: 82,
    radius: 28,
    attackRange: 64,
    attackCooldown: 1.48,
    respawnSeconds: 130,
    xpReward: 260,
    goldMin: 135,
    goldMax: 215,
    humanoid: true,
    loadoutPool: {
      weapons: [{ kind: 'mace', name: 'Martillo Cíclope', atkBonus: 6, color: 0x64748b }],
      shields: [],
      armors: [{ kind: 'iron', name: 'Coraza de Fragua', defBonus: 5, color: 0x475569 }]
    },
    drops: [
      { id: 'hueso_antiguo', chance: 0.95, minQty: 2, maxQty: 3 },
      { id: 'pieza_empunadura_espartana', chance: 0.68 },
      { id: 'plata', chance: 0.80, minQty: 2, maxQty: 3 },
      { id: 'elixir_vigor', chance: 0.60 },
      // Pergaminos de Recetas aprendibles (Alquimia, Lujo y Set)
      { id: 'receta_nectar_olimpo', chance: 0.60, isRecipeScroll: true },
      { id: 'receta_caliz_rubi', chance: 0.50, isRecipeScroll: true },
      { id: 'receta_coraza_llanura', chance: 0.45, isRecipeScroll: true },
      { id: 'receta_maza_llanura', chance: 0.45, isRecipeScroll: true }
    ],
    gearDrops: [
      { slot: 'armor', id: 'gl_chest', chance: 0.34 },
      { slot: 'weapon', id: 'gl_mace', chance: 0.34 },
      { slot: 'shield', id: 'gl_shield', chance: 0.30 }
    ],
    colors: {
      bone: '#b99c7b',
      boneShadow: '#7a6349',
      shield: '#64748b',
      shieldRim: '#cbd5e1',
      crest: '#f97316',
      soul: '#facc15'
    }
  }),

  boss_obsidian_titan: defineEnemy({
    id: 'boss_obsidian_titan',
    name: 'Titán de Obsidiana',
    title: 'Monstruo Final',
    category: 'Jefe Titánico',
    level: 8,
    role: ENEMY_ROLES.BOSS,
    tier: 4,
    spawnGroup: ENEMY_SPAWN_GROUPS.BOSS,
    isElite: true,
    isBoss: true,
    modelKey: 'boss_obsidian_titan',
    fallbackRigType: 'obsidian_golem',
    scale: 1.65,
    maxHp: 580,
    atk: 40,
    def: 15,
    speed: 74,
    radius: 32,
    attackRange: 68,
    attackCooldown: 1.55,
    respawnSeconds: 150,
    xpReward: 390,
    goldMin: 210,
    goldMax: 340,
    drops: [
      { id: 'nucleo_obsidiana', chance: 1.0, minQty: 2, maxQty: 3 },
      { id: 'pieza_nucleo_forja', chance: 0.85 },
      { id: 'rubi', chance: 0.78, minQty: 1, maxQty: 2 },
      { id: 'mitril', chance: 0.65, minQty: 1, maxQty: 2 },
      { id: 'nectar_olimpo', chance: 0.55 },
      // Pergaminos de Recetas míticas aprendibles
      { id: 'receta_lingote_oricalco', chance: 0.65, isRecipeScroll: true },
      { id: 'receta_talisman_titan', chance: 0.58, isRecipeScroll: true },
      { id: 'receta_caliz_rubi', chance: 0.52, isRecipeScroll: true }
    ],
    gearDrops: [
      { slot: 'armor', id: 'gl_chest', chance: 0.38 },
      { slot: 'weapon', id: 'gl_mace', chance: 0.38 },
      { slot: 'helmet', id: 'gl_helmet', chance: 0.32 },
      { slot: 'shield', id: 'gl_shield', chance: 0.32 }
    ],
    colors: {
      rock: '#1e1924',
      rockDark: '#0f0c14',
      highlight: '#4c3f5c',
      edge: '#827199',
      glow: '#ff5500',
      core: '#fde047'
    }
  })
};

// ============================================================================
// 3. ÍNDICES Y HELPERS DE CONSULTA / ESCALADO
// ============================================================================

export const BOSS_ENEMY_IDS = Object.freeze(
  Object.values(ENEMIES_DATA)
    .filter((e) => e.isBoss)
    .map((e) => e.id)
);

export function getEnemyDef(enemyId) {
  return (enemyId && ENEMIES_DATA[enemyId]) || null;
}

export function isBossEnemy(enemyOrId) {
  const def = typeof enemyOrId === 'string' ? getEnemyDef(enemyOrId) : enemyOrId;
  return Boolean(def && def.isBoss);
}

export function getBossRecipeDrops(enemyOrId) {
  const def = typeof enemyOrId === 'string' ? getEnemyDef(enemyOrId) : enemyOrId;
  if (!def || !Array.isArray(def.drops)) return [];
  return def.drops.filter((d) => d.isRecipeScroll);
}

export function getEnemiesBySpawnGroup(group, maxTier = 99) {
  return Object.values(ENEMIES_DATA).filter(
    (e) => e.spawnGroup === group && e.tier <= maxTier
  );
}

/**
 * Calcula estadísticas finales para una instancia en mapa (normal, élite o jefe).
 */
export function createScaledEnemyStats(enemyId, { promoteToElite = false } = {}) {
  const def = getEnemyDef(enemyId);
  if (!def) return null;

  const isEliteInstance = Boolean(def.isElite || promoteToElite);
  const applyPromo = promoteToElite && !def.isElite && !def.isBoss;

  return {
    def,
    isBoss: def.isBoss,
    isHeroElite: isEliteInstance,
    scale: applyPromo ? +(def.scale * ELITE_SCALING.scaleMult).toFixed(2) : def.scale,
    maxHp: applyPromo ? Math.round(def.maxHp * ELITE_SCALING.hpMult) : def.maxHp,
    atk: applyPromo ? Math.round(def.atk * ELITE_SCALING.atkMult) : def.atk,
    defStat: applyPromo ? def.def + ELITE_SCALING.defBonus : def.def,
    xpReward: applyPromo ? Math.round(def.xpReward * ELITE_SCALING.xpMult) : def.xpReward,
    goldMin: applyPromo ? Math.round(def.goldMin * ELITE_SCALING.goldMult) : def.goldMin,
    goldMax: applyPromo ? Math.round(def.goldMax * ELITE_SCALING.goldMult) : def.goldMax,
    dropChanceBoost: applyPromo ? ELITE_SCALING.dropChanceBoost : 0
  };
}
