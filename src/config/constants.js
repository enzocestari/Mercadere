// ============================================================================
// Mercadere — Configuración Global del Motor, Jugador, Cámara y Combate
// ============================================================================
// Única fuente de verdad para parámetros de gameplay, cámara equilibrada móvil,
// iluminación diurna fija (sin ciclo día/noche) y límites de rendimiento.
// ============================================================================

export const CONFIG = Object.freeze({
  SAVE_KEY: 'mercadere_arpg_save_v3',

  WORLD: Object.freeze({
    DEFAULT_WIDTH: 1600,
    DEFAULT_HEIGHT: 1180,
    EXPLORATION_WIDTH: 3600,
    EXPLORATION_HEIGHT: 2640,
    COAST_PADDING: 135,
    TOWN_SAFE_RADIUS: 315,
    ENABLE_DAY_NIGHT: false,
    DAY_CYCLE_SPEED: 0,
    FIXED_DAYLIGHT_TIME: 0.35,
    BUILD_GRID: 24
  }),

  PLAYER: Object.freeze({
    WALK_SPEED: 82,
    BASE_SPEED: 152,
    BASE_HP: 100,
    BASE_ENERGY: 100,
    BASE_ATK: 12,
    BASE_DEF: 3,
    MELEE_RANGE: 86,
    MELEE_COOLDOWN: 0.68,
    MELEE_SWING_DURATION: 0.64,
    MELEE_HIT_DELAY: 0.28,
    GATHER_SWING_TOOL: 0.68,
    GATHER_SWING_HAND: 0.80,
    WHIRLWIND_RANGE: 132,
    WHIRLWIND_COOLDOWN: 4.5,
    WHIRLWIND_ENERGY: 14,
    GATHER_ENERGY: 12,
    GATHER_ENERGY_TOOL: 12,
    GATHER_ENERGY_HAND: 21,
    AUTO_GATHER_MANA_MULT: 2,
    FISH_ENERGY: 6,
    FARM_ENERGY: 5,
    INTERACT_BUILDING_RANGE: 104,
    INTERACT_NODE_RANGE: 78,
    INTERACT_FARM_RANGE: 64,
    INTERACT_FISH_RANGE: 104,
    INTERACT_CAVE_RANGE: 96,
    SHRINE_HEAL_RADIUS: 145
  }),

  // Cámara ARPG heroica inclinada (~34°): más alejada y con mayor perspectiva frontal para lucir el mundo, armaduras y auras
  CAMERA: Object.freeze({
    LERP: 0.14,
    SHAKE_DECAY: 0.85,
    FOV: 41,
    SURFACE_HEIGHT: 318,
    SURFACE_DISTANCE_Z: 422,
    CAVE_HEIGHT: 268,
    CAVE_DISTANCE_Z: 356,
    LOOK_TARGET_Y: 32,
    LOOK_AHEAD_FACTOR: 0.11,
    MOBILE_ZOOM_MULT: 0.96
  }),

  GRAPHICS: Object.freeze({
    MAX_PIXEL_RATIO: 2,
    SHADOW_MAP_SIZE: 1024,
    TONE_MAPPING_EXPOSURE: 1.14,
    FOG_NEAR_SURFACE: 760,
    FOG_FAR_SURFACE: 2350,
    FOG_NEAR_CAVE: 330,
    FOG_FAR_CAVE: 1250
  }),

  COMBAT: Object.freeze({
    AGGRO_RANGE: 245,
    LEASH_RANGE: 420,
    BOSS_AGGRO_RANGE: 320,
    BOSS_LEASH_RANGE: 520,
    ENEMY_RESPAWN_SEC: 26,
    TOWER_RANGE: 265,
    TOWER_COOLDOWN: 1.15
  })
});
