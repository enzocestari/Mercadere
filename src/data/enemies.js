export const ENEMIES_DATA = {
  wild_boar: {
    id: 'wild_boar',
    name: 'Jabalí de Erimanto',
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
    goldMax: 16,
    drops: [
      { id: 'piel_jabali', chance: 0.78 },
      { id: 'colmillo_jabali', chance: 0.55 },
      { id: 'hierba_olimpo', chance: 0.30 }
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
    tier: 2,
    maxHp: 78,
    atk: 13,
    def: 3,
    speed: 108,
    radius: 17,
    attackRange: 44,
    attackCooldown: 1.15,
    xpReward: 38,
    goldMin: 16,
    goldMax: 28,
    drops: [
      { id: 'cuerno_satiro', chance: 0.72 },
      { id: 'resina_ambar', chance: 0.35 },
      { id: 'pocion_ambrosia', chance: 0.25 }
    ],
    colors: {
      body: '#8a543b',
      bodyLight: '#ad6d4e',
      fur: '#46281a',
      armor: '#c28b3e',
      horn: '#dfd2ba',
      eye: '#fbbf24'
    }
  },
  skeleton_hoplite: {
    id: 'skeleton_hoplite',
    name: 'Hoplita Esqueleto',
    tier: 3,
    maxHp: 122,
    atk: 20,
    def: 6,
    speed: 98,
    radius: 18,
    attackRange: 48,
    attackCooldown: 1.1,
    xpReward: 62,
    goldMin: 28,
    goldMax: 46,
    drops: [
      { id: 'hueso_antiguo', chance: 0.75 },
      { id: 'hierro', chance: 0.42 },
      { id: 'plata', chance: 0.38 }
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
  obsidian_golem: {
    id: 'obsidian_golem',
    name: 'Coloso de Obsidiana',
    tier: 4,
    isElite: true,
    maxHp: 215,
    atk: 30,
    def: 11,
    speed: 74,
    radius: 25,
    attackRange: 56,
    attackCooldown: 1.5,
    xpReward: 115,
    goldMin: 55,
    goldMax: 92,
    drops: [
      { id: 'nucleo_obsidiana', chance: 0.80 },
      { id: 'rubi', chance: 0.55 },
      { id: 'oro_mineral', chance: 0.50 },
      { id: 'mitril', chance: 0.35 }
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
