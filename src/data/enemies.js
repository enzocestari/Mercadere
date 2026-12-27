// ============================================================================
// Mercadere — Enemigos estilo Titan Quest 1 (Roles Tácticos, WYSIWYG y Élites)
// Regla de economía: las 4 armas superiores de Tiers 3-5 tienen 0% de drop.
// ============================================================================

export const ENEMIES_DATA = {
  wild_boar: {
    id: 'wild_boar',
    name: 'Jabalí de Erimanto',
    category: 'Bestia',
    level: 1,
    role: 'melee',
    tier: 1,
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
      { id: 'pieza_filo_bronce', chance: 0.34 },
      { id: 'pocion_ambrosia', chance: 0.20 }
    ],
    gearDrops: [
      { slot: 'boots', id: 'botas_cuero', chance: 0.14 },
      { slot: 'helmet', id: 'yelmo_cuero', chance: 0.12 }
    ],
    colors: {
      body: '#63422e',
      bodyLight: '#875c42',
      bodyDark: '#3f271a',
      mane: '#2b1a12',
      tusk: '#f7eedb',
      eye: '#ff3b30'
    }
  },

  satyr_raider: {
    id: 'satyr_raider',
    name: 'Sátiro Saqueador',
    category: 'Sátiro',
    level: 2,
    role: 'melee',
    tier: 2,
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
      { id: 'pieza_filo_bronce', chance: 0.42 },
      { id: 'pieza_asta_hierro', chance: 0.24 },
      { id: 'pocion_ambrosia', chance: 0.28 }
    ],
    gearDrops: [
      { slot: 'shield', id: 'escudo_madera', chance: 0.14 },
      { slot: 'gauntlets', id: 'brazales_cuero', chance: 0.14 },
      { slot: 'weapon', id: 'gl_mace', chance: 0.16 }
    ],
    colors: {
      body: '#8a543b',
      bodyLight: '#ad6d4e',
      fur: '#46281a',
      armor: '#b88339',
      horn: '#dfd2ba',
      eye: '#fbbf24'
    }
  },

  satyr_peltast: {
    id: 'satyr_peltast',
    name: 'Sátiro Arquero',
    category: 'Sátiro',
    level: 3,
    role: 'ranged',
    tier: 2,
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
      { id: 'pieza_asta_hierro', chance: 0.34 },
      { id: 'resina_ambar', chance: 0.32 },
      { id: 'pocion_ambrosia', chance: 0.24 }
    ],
    gearDrops: [
      { slot: 'legs', id: 'grebas_cuero', chance: 0.15 },
      { slot: 'boots', id: 'botas_cuero', chance: 0.15 }
    ],
    colors: {
      body: '#7d4b34',
      bodyLight: '#9e6246',
      fur: '#3c2216',
      armor: '#6b4728',
      horn: '#d6c8ae',
      eye: '#fbbf24'
    }
  },

  satyr_shaman: {
    id: 'satyr_shaman',
    name: 'Sátiro Chamán',
    category: 'Sátiro',
    level: 3,
    role: 'support',
    tier: 2,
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
      { id: 'pieza_asta_hierro', chance: 0.30 },
      { id: 'elixir_vigor', chance: 0.22 }
    ],
    gearDrops: [
      { slot: 'helmet', id: 'yelmo_cuero', chance: 0.14 },
      { slot: 'armor', id: 'coraza_cuero', chance: 0.10 }
    ],
    colors: {
      body: '#8f4d36',
      bodyLight: '#b3664c',
      fur: '#3b1e14',
      armor: '#8c3318',
      horn: '#e6d8be',
      eye: '#f97316'
    }
  },

  skeleton_hoplite: {
    id: 'skeleton_hoplite',
    name: 'Hoplita Esqueleto',
    category: 'No-muerto',
    level: 4,
    role: 'melee',
    tier: 3,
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
      { id: 'pieza_asta_hierro', chance: 0.38 },
      { id: 'pieza_empunadura_espartana', chance: 0.26 },
      { id: 'hierro', chance: 0.42 },
      { id: 'pocion_ambrosia', chance: 0.26 }
    ],
    gearDrops: [
      { slot: 'helmet', id: 'yelmo_bronce', chance: 0.12 },
      { slot: 'shield', id: 'escudo_bronce', chance: 0.12 },
      { slot: 'legs', id: 'grebas_bronce', chance: 0.12 }
    ],
    colors: {
      bone: '#eae2ce',
      boneShadow: '#b8ae97',
      shield: '#b88337',
      shieldRim: '#e8c47a',
      crest: '#a8221e',
      soul: '#38bdf8'
    }
  },

  skeleton_archer: {
    id: 'skeleton_archer',
    name: 'Arquero Esqueleto',
    category: 'No-muerto',
    level: 4,
    role: 'ranged',
    tier: 3,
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
      { slot: 'gauntlets', id: 'brazales_bronce', chance: 0.14 },
      { slot: 'boots', id: 'botas_bronce', chance: 0.14 }
    ],
    colors: {
      bone: '#e5ddc7',
      boneShadow: '#afa48d',
      shield: '#8a6b38',
      shieldRim: '#d4b475',
      crest: '#2563eb',
      soul: '#60a5fa'
    }
  },

  skeleton_necromancer: {
    id: 'skeleton_necromancer',
    name: 'Místico de Ultratumba',
    category: 'No-muerto',
    level: 5,
    role: 'support',
    tier: 3,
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
      { id: 'pieza_empunadura_espartana', chance: 0.32 },
      { id: 'elixir_vigor', chance: 0.30 },
      { id: 'plata', chance: 0.40 }
    ],
    gearDrops: [
      { slot: 'armor', id: 'armadura_hoplita', chance: 0.10 }
    ],
    colors: {
      bone: '#e0d8c3',
      boneShadow: '#a69d88',
      shield: '#475569',
      shieldRim: '#94a3b8',
      crest: '#0ea5e9',
      soul: '#38bdf8'
    }
  },

  obsidian_golem: {
    id: 'obsidian_golem',
    name: 'Coloso de Obsidiana',
    category: 'Constructo',
    level: 7,
    role: 'boss',
    tier: 4,
    isElite: true,
    isBoss: true,
    maxHp: 245,
    atk: 30,
    def: 11,
    speed: 74,
    radius: 25,
    attackRange: 58,
    attackCooldown: 1.5,
    xpReward: 135,
    goldMin: 68,
    goldMax: 118,
    drops: [
      { id: 'nucleo_obsidiana', chance: 0.85 },
      { id: 'pieza_nucleo_forja', chance: 0.52 },
      { id: 'rubi', chance: 0.55 },
      { id: 'oro_mineral', chance: 0.50 },
      { id: 'mitril', chance: 0.35 },
      { id: 'elixir_vigor', chance: 0.45 }
    ],
    gearDrops: [
      { slot: 'armor', id: 'armadura_hoplita', chance: 0.22 },
      { slot: 'shield', id: 'escudo_bronce', chance: 0.22 },
      { slot: 'helmet', id: 'yelmo_bronce', chance: 0.22 }
    ],
    colors: {
      rock: '#242029',
      rockDark: '#141118',
      highlight: '#4d4559',
      edge: '#786d8a',
      glow: '#f97316',
      core: '#fde047'
    }
  }
};
