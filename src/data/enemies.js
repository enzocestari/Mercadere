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
    colors: { body: '#5a3d2b', mane: '#382317', tusk: '#f4ead5' }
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
    colors: { body: '#7c4b34', fur: '#4a2b1d', armor: '#b6833c' }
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
    colors: { bone: '#e6dec8', shield: '#b88337', crest: '#9f231e' }
  },
  obsidian_golem: {
    id: 'obsidian_golem',
    name: 'Coloso de Obsidiana',
    tier: 4,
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
    colors: { rock: '#2c2930', glow: '#f97316', highlight: '#524b59' }
  }
};
