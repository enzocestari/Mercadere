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
    GATHER_ENERGY: 4,
    GATHER_ENERGY_TOOL: 4,
    GATHER_ENERGY_HAND: 7,
    AUTO_GATHER_MANA_PER_SEC_HAND: 1.4,
    AUTO_GATHER_MANA_PER_SEC_TOOL: 0.9,
    FISH_ENERGY: 6,
    FARM_ENERGY: 5,
    INTERACT_BUILDING_RANGE: 104,
    INTERACT_NODE_RANGE: 78,
    INTERACT_FARM_RANGE: 64,
    INTERACT_FISH_RANGE: 104,
    INTERACT_CAVE_RANGE: 96,
    SHRINE_HEAL_RADIUS: 145
  }),

  // Cámara ARPG un poco más alejada para explorar cómodo en celular horizontal
  CAMERA: Object.freeze({
    LERP: 0.14,
    SHAKE_DECAY: 0.85,
    FOV: 44,
    SURFACE_HEIGHT: 465,
    SURFACE_DISTANCE_Z: 420,
    CAVE_HEIGHT: 375,
    CAVE_DISTANCE_Z: 340,
    LOOK_TARGET_Y: 20,
    LOOK_AHEAD_FACTOR: 0.12,
    MOBILE_ZOOM_MULT: 1.0
  }),

  GRAPHICS: Object.freeze({
    MAX_PIXEL_RATIO: 2,
    SHADOW_MAP_SIZE: 1024,
    TONE_MAPPING_EXPOSURE: 1.14,
    FOG_NEAR_SURFACE: 620,
    FOG_FAR_SURFACE: 1950,
    FOG_NEAR_CAVE: 260,
    FOG_FAR_CAVE: 1020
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
