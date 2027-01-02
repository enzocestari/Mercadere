// ============================================================================
// Mercadere — Gestor de Modelos .GLB, Reflejos PBR Metálicos y Brillo MU v4.5
// ============================================================================
// - Descarga con fetch(cache: 'no-store') + GLTFLoader.parse para eliminar
//   404 cacheados o descargas cortadas en Chrome / Spck Editor WebView.
// - Prioridad dinámica: el equipo actualmente equipado salta al frente de la
//   cola delante de sets no equipados y se reintenta al abrir el visor 3D.
// - Estudio HDR procedural (createMetallicEnvMap) vía PMREMGenerator + perfiles
//   físicos por metal (bronce, hierro, acero, oro, mitril).
// - Auto-optimización de texturas PBR (.glb Meshy 2K/4K -> 512/1024) + Draco.
// ============================================================================

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {
  HERO_BODY_PROPORTIONS,
  AUTO_FIT_SOCKETS,
  autoFitWeaponMesh,
  autoFitArmorPieceMesh,
  enhanceEquipmentMaterials,
  registerArmorSetModels
} from './equipmentAutoFit.js';
import { createPieceRefineVfx } from './refineVfx.js';

export { registerArmorSetModels };

// Buffers scratch reutilizables para carga y medición (evita basura GC)
const _loadBox = new THREE.Box3();
const _loadSize = new THREE.Vector3();
const _boneWorldScale = new THREE.Vector3();

const MAX_CONCURRENT_LOADS = 2;
const MAX_LOAD_RETRIES = 3;
const FAILED_RETRY_COOLDOWN_MS = 6000;
const DRACO_DECODER_URL = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';

const MAX_TEX_SIZE_HERO = 1024;
const MAX_TEX_SIZE_ATTACHMENT = 512;
const PBR_TEXTURE_SLOTS = Object.freeze([
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'emissiveMap'
]);

/**
 * Perfiles físicos PBR por tipo de metal.
 */
export const METAL_FINISH_PROFILES = Object.freeze({
  default: Object.freeze({
    mapMetal: 0.90,
    flatMetalBoost: 0.24,
    minFlatMetal: 0.30,
    mapRoughScale: 0.72,
    flatRoughShift: -0.14,
    minRough: 0.24,
    maxRough: 0.78,
    envIntensity: 1.35
  }),
  bronze: Object.freeze({
    mapMetal: 0.94,
    flatMetalBoost: 0.36,
    minFlatMetal: 0.50,
    mapRoughScale: 0.66,
    flatRoughShift: -0.20,
    minRough: 0.22,
    maxRough: 0.68,
    envIntensity: 1.55
  }),
  iron: Object.freeze({
    mapMetal: 0.96,
    flatMetalBoost: 0.42,
    minFlatMetal: 0.56,
    mapRoughScale: 0.60,
    flatRoughShift: -0.24,
    minRough: 0.20,
    maxRough: 0.62,
    envIntensity: 1.65
  }),
  steel: Object.freeze({
    mapMetal: 1.00,
    flatMetalBoost: 0.52,
    minFlatMetal: 0.72,
    mapRoughScale: 0.50,
    flatRoughShift: -0.30,
    minRough: 0.14,
    maxRough: 0.48,
    envIntensity: 1.95
  }),
  gold: Object.freeze({
    mapMetal: 1.00,
    flatMetalBoost: 0.58,
    minFlatMetal: 0.78,
    mapRoughScale: 0.46,
    flatRoughShift: -0.32,
    minRough: 0.14,
    maxRough: 0.44,
    envIntensity: 2.10
  }),
  mithril: Object.freeze({
    mapMetal: 1.00,
    flatMetalBoost: 0.56,
    minFlatMetal: 0.76,
    mapRoughScale: 0.44,
    flatRoughShift: -0.34,
    minRough: 0.12,
    maxRough: 0.42,
    envIntensity: 2.20
  })
});

/**
 * Genera un mapa de entorno HDR de estudio en GPU (PMREM) sin archivos externos.
 */
export function createMetallicEnvMap(renderer, options = {}) {
  if (!renderer) return null;
  const { intensity = 1.0, blur = 0.035 } = options;

  let pmrem = null;
  const tempGeos = [];
  const tempMats = [];

  try {
    pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader?.();

    const envScene = new THREE.Scene();

    const addPanel = (geo, r, g, b, pos, rot = null, side = THREE.FrontSide) => {
      const mat = new THREE.MeshBasicMaterial({ side });
      mat.color.setRGB(r * intensity, g * intensity, b * intensity);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(pos[0], pos[1], pos[2]);
      if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
      envScene.add(mesh);
      tempGeos.push(geo);
      tempMats.push(mat);
    };

    addPanel(new THREE.BoxGeometry(36, 36, 36), 0.11, 0.13, 0.18, [0, 0, 0], null, THREE.BackSide);
    addPanel(new THREE.PlaneGeometry(16, 4.5), 4.0, 4.2, 4.5, [0, 12.5, 2], [Math.PI / 2, 0, 0]);
    addPanel(new THREE.PlaneGeometry(10, 9), 4.4, 3.55, 2.35, [10.5, 5.5, 9.5], [0.22, -0.78, 0]);
    addPanel(new THREE.PlaneGeometry(9.5, 9), 2.3, 2.85, 3.8, [-10.5, 4.5, 8.5], [0.18, 0.78, 0]);
    addPanel(new THREE.PlaneGeometry(7.5, 5.5), 1.85, 1.85, 1.95, [0, 2.5, 13], [0, Math.PI, 0]);
    addPanel(new THREE.PlaneGeometry(14, 5), 3.1, 3.35, 3.9, [0, 8.5, -11.5], [0.45, 0, 0]);
    addPanel(new THREE.PlaneGeometry(24, 24), 0.36, 0.30, 0.24, [0, -10, 0], [-Math.PI / 2, 0, 0]);

    const envRT = pmrem.fromScene(envScene, blur);
    return envRT;
  } catch (err) {
    console.warn('[ModelLoader] No se pudo crear mapa de reflejos PBR:', err?.message || err);
    return null;
  } finally {
    for (let i = 0; i < tempGeos.length; i++) tempGeos[i]?.dispose?.();
    for (let i = 0; i < tempMats.length; i++) tempMats[i]?.dispose?.();
    pmrem?.dispose?.();
  }
}

/**
 * Registro de modelos .glb exportados desde Meshy.ai y Blender.
 */
export const MODEL_MANIFEST = {
  hero: {
    url: './assets/models/hero_base.glb',
    enabled: true,
    targetHeight: HERO_BODY_PROPORTIONS.targetHeight,
    bodyProportions: HERO_BODY_PROPORTIONS,
    yOffset: 0,
    rotY: 0
  },

  // Set 001 — Guardia de la Llanura (Acabado Bronce)
  gl_helmet: {
    url: './assets/models/sets/guardia_llanura/helmet.glb',
    enabled: true,
    isAttachment: true,
    metalFinish: 'bronze'
  },
  gl_chest: {
    url: './assets/models/sets/guardia_llanura/chestplate.glb',
    enabled: true,
    isAttachment: true,
    metalFinish: 'bronze'
  },
  gl_gauntlets: {
    url: './assets/models/sets/guardia_llanura/gauntlet.glb',
    enabled: true,
    isAttachment: true,
    metalFinish: 'bronze'
  },
  gl_legs: {
    url: './assets/models/sets/guardia_llanura/leg_armor.glb',
    enabled: true,
    isAttachment: true,
    metalFinish: 'bronze'
  },
  gl_boots: {
    url: './assets/models/sets/guardia_llanura/boot.glb',
    enabled: true,
    isAttachment: true,
    metalFinish: 'bronze'
  },
  gl_shield: {
    url: './assets/models/sets/guardia_llanura/shield.glb',
    enabled: true,
    isAttachment: true,
    metalFinish: 'bronze'
  },
  gl_mace: {
    url: './assets/models/sets/guardia_llanura/mace.glb',
    enabled: true,
    isAttachment: true,
    metalFinish: 'bronze'
  },

  // Set 002 — Vanguardia de Hierro (Acabado Hierro + Espada Acero)
  vh_helmet: {
    url: './assets/models/sets/vanguardia_hierro/helmet.glb',
    enabled: true,
    isAttachment: true,
    metalFinish: 'iron'
  },
  vh_chest: {
    url: './assets/models/sets/vanguardia_hierro/chestplate.glb',
    enabled: true,
    isAttachment: true,
    metalFinish: 'iron'
  },
  vh_gauntlets: {
    url: './assets/models/sets/vanguardia_hierro/gauntlet.glb',
    enabled: true,
    isAttachment: true,
    metalFinish: 'iron'
  },
  vh_legs: {
    url: './assets/models/sets/vanguardia_hierro/leg_armor.glb',
    enabled: true,
    isAttachment: true,
    metalFinish: 'iron'
  },
  vh_boots: {
    url: './assets/models/sets/vanguardia_hierro/boot.glb',
    enabled: true,
    isAttachment: true,
    metalFinish: 'iron'
  },
  vh_shield: {
    url: './assets/models/sets/vanguardia_hierro/shield.glb',
    enabled: true,
    isAttachment: true,
    metalFinish: 'iron'
  },
  vh_sword: {
    url: './assets/models/sets/vanguardia_hierro/sword.glb',
    enabled: true,
    isAttachment: true,
    metalFinish: 'steel'
  },

  tool_pickaxe_t1: {
    url: './assets/models/props/pico_primitivo.glb',
    enabled: true,
    isAttachment: true,
    metalFinish: 'iron'
  },
  prop_madera: {
    url: './assets/models/props/madera.glb',
    enabled: true,
    isProp: true,
    targetHeight: 11.5,
    yOffset: 0,
    rotY: 0
  },

  boss_minotaur: {
    url: './assets/models/bosses/boss_minotaur.glb',
    enabled: false,
    targetHeight: 82,
    yOffset: 0,
    rotY: 0
  },
  boss_cyclops: {
    url: './assets/models/bosses/boss_cyclops.glb',
    enabled: false,
    targetHeight: 92,
    yOffset: 0,
    rotY: 0
  },
  boss_obsidian_titan: {
    url: './assets/models/bosses/boss_obsidian_titan.glb',
    enabled: false,
    targetHeight: 98,
    yOffset: 0,
    rotY: 0
  },

  wild_boar: {
    url: './assets/models/wild_boar.glb',
    enabled: false,
    targetHeight: 28,
    yOffset: 0,
    rotY: 0
  },
  satyr_raider: {
    url: './assets/models/satyr_raider.glb',
    enabled: false,
    targetHeight: 52,
    yOffset: 0,
    rotY: 0
  },
  skeleton_hoplite: {
    url: './assets/models/skeleton_hoplite.glb',
    enabled: false,
    targetHeight: 52,
    yOffset: 0,
    rotY: 0
  },
  obsidian_golem: {
    url: './assets/models/obsidian_golem.glb',
    enabled: false,
    targetHeight: 76,
    yOffset: 0,
    rotY: 0
  }
};

export const HERO_SOCKET_CONFIG = AUTO_FIT_SOCKETS;

export const HERO_ANIM_CONFIG = Object.freeze({
  IDLE_DEADZONE: 0.06,
  IDLE_STATIC_PAUSE_SEC: 4.5,
  IDLE_PLAY_TIMESCALE: 0.78,
  WALK_TO_RUN: 0.52,
  RUN_TO_WALK: 0.44,
  WALK_TIMESCALE_MIN: 0.62,
  WALK_TIMESCALE_MAX: 1.12,
  RUN_TIMESCALE_MIN: 0.96,
  RUN_TIMESCALE_MAX: 1.18,
  ATTACK_TIMESCALE: 1.8,
  COMBO_1_TIMESCALE: 1.9,
  COMBO_2_TIMESCALE: 2.1,
  COMBO_3_TIMESCALE: 1.95,
  SHIELD_ATK_TIMESCALE: 1.95,
  MINE_TIMESCALE: 2.15,
  CHOP_TIMESCALE: 1.5,
  BLOCK_TIMESCALE: 1.0,
  CAST_TIMESCALE: 2.5,
  AURA_TIMESCALE: 2.15,
  HIT_TIMESCALE: 1.15
});

const TOOL_MODEL_KEYS = Object.freeze({
  pickaxe: 'tool_pickaxe_t1'
});

const BONE_FALLBACKS = Object.freeze({
  Hips: Object.freeze(['Hips', 'Pelvis']),
  Spine1: Object.freeze(['Spine1', 'Spine2', 'Spine01', 'Spine', 'Chest']),
  Head: Object.freeze(['Head', 'HeadTop_End']),
  RightForeArm: Object.freeze(['RightForeArm', 'RightArm']),
  LeftForeArm: Object.freeze(['LeftForeArm', 'LeftArm']),
  RightUpLeg: Object.freeze(['RightUpLeg']),
  LeftUpLeg: Object.freeze(['LeftUpLeg']),
  RightLeg: Object.freeze(['RightLeg']),
  LeftLeg: Object.freeze(['LeftLeg'])
});

/**
 * Curva visual MU Online PBR (+0 a +13):
 * - +1..+3: templado metálico plateado/bronce
 * - +4..+6: brillo dorado forjado progresivo
 * - +7..+8: resplandor solar dorado-blanco pulsante
 * - +9: aura celeste/diamante de mitril
 * - +10..+13: cromo nacarado blanco-carmesí eléctrico estilo MU +11/+13
 */
const REFINE_PROFILES = Object.freeze([
  Object.freeze({ hex: 0x000000, hexB: 0,        base: 0.000, amp: 0.000, speed: 0.0, metal: 0.04, roughShift:  0.00, env: 1.00 }), // +0
  Object.freeze({ hex: 0xe2e8f0, hexB: 0,        base: 0.015, amp: 0.010, speed: 1.6, metal: 0.08, roughShift: -0.03, env: 1.08 }), // +1
  Object.freeze({ hex: 0xd98a2b, hexB: 0,        base: 0.024, amp: 0.014, speed: 1.8, metal: 0.10, roughShift: -0.05, env: 1.14 }), // +2
  Object.freeze({ hex: 0xe6a230, hexB: 0,        base: 0.034, amp: 0.018, speed: 2.0, metal: 0.13, roughShift: -0.08, env: 1.22 }), // +3
  Object.freeze({ hex: 0xf5a623, hexB: 0xfff0b8, base: 0.045, amp: 0.024, speed: 2.2, metal: 0.16, roughShift: -0.10, env: 1.30 }), // +4
  Object.freeze({ hex: 0xfbbf24, hexB: 0xfff4c6, base: 0.058, amp: 0.030, speed: 2.5, metal: 0.18, roughShift: -0.12, env: 1.38 }), // +5
  Object.freeze({ hex: 0xfacc15, hexB: 0xfff8dc, base: 0.072, amp: 0.038, speed: 2.8, metal: 0.20, roughShift: -0.15, env: 1.46 }), // +6
  Object.freeze({ hex: 0xfde047, hexB: 0xffffff, base: 0.055, amp: 0.028, speed: 3.0, metal: 0.22, roughShift: -0.18, env: 1.56 }), // +7
  Object.freeze({ hex: 0xfef08a, hexB: 0xffffff, base: 0.068, amp: 0.034, speed: 3.3, metal: 0.24, roughShift: -0.20, env: 1.66 }), // +8
  Object.freeze({ hex: 0x38bdf8, hexB: 0xe0f7ff, base: 0.080, amp: 0.042, speed: 3.7, metal: 0.26, roughShift: -0.22, env: 1.78 }), // +9
  Object.freeze({ hex: 0xf43f5e, hexB: 0xfff1f2, base: 0.092, amp: 0.048, speed: 4.2, metal: 0.28, roughShift: -0.24, env: 1.88 }), // +10
  Object.freeze({ hex: 0xff2942, hexB: 0xffffff, base: 0.105, amp: 0.056, speed: 4.8, metal: 0.30, roughShift: -0.26, env: 1.98 }), // +11
  Object.freeze({ hex: 0xff1e38, hexB: 0xffffff, base: 0.118, amp: 0.064, speed: 5.4, metal: 0.32, roughShift: -0.28, env: 2.10 }), // +12
  Object.freeze({ hex: 0xff1430, hexB: 0xffffff, base: 0.132, amp: 0.072, speed: 6.0, metal: 0.35, roughShift: -0.30, env: 2.25 })  // +13
]);

const REFINE_HEX_SET = new Set(
  REFINE_PROFILES.flatMap((p) => [p.hex, p.hexB]).filter((h) => h && h !== 0).concat([0x38d9ff])
);

const GEM_ONLY_GLOW = Object.freeze({
  base: 0.055,
  amp: 0.035,
  speed: 2.2
});

const MAX_HIP_HORIZ_DRIFT = 0.0;

const ONE_SHOT_ACTIONS = new Set([
  'attack',
  'attack1',
  'attack2',
  'attack3',
  'attackShield',
  'mine',
  'chop',
  'block',
  'cast',
  'aura',
  'hit',
  'jump',
  'death'
]);

const ACTION_DEFAULT_TIMESCALE = Object.freeze({
  attack: HERO_ANIM_CONFIG.ATTACK_TIMESCALE,
  attack1: HERO_ANIM_CONFIG.COMBO_1_TIMESCALE,
  attack2: HERO_ANIM_CONFIG.COMBO_2_TIMESCALE,
  attack3: HERO_ANIM_CONFIG.COMBO_3_TIMESCALE,
  attackShield: HERO_ANIM_CONFIG.SHIELD_ATK_TIMESCALE,
  mine: HERO_ANIM_CONFIG.MINE_TIMESCALE,
  chop: HERO_ANIM_CONFIG.CHOP_TIMESCALE,
  block: HERO_ANIM_CONFIG.BLOCK_TIMESCALE,
  cast: HERO_ANIM_CONFIG.CAST_TIMESCALE,
  aura: HERO_ANIM_CONFIG.AURA_TIMESCALE,
  hit: HERO_ANIM_CONFIG.HIT_TIMESCALE,
  jump: 1.15
});

const ACTION_FADE_DURATION = Object.freeze({
  attack: 0.06,
  attack1: 0.06,
  attack2: 0.07,
  attack3: 0.07,
  attackShield: 0.06,
  mine: 0.08,
  chop: 0.08,
  block: 0.05,
  cast: 0.08,
  aura: 0.1,
  hit: 0.05,
  jump: 0.08,
  death: 0.1
});

const EXACT_HERO_CLIP_PRIORITY = Object.freeze({
  idle: Object.freeze(['Idle_9', 'Idle']),
  walk: Object.freeze(['Walking']),
  run: Object.freeze(['Running']),
  mine: Object.freeze(['Attack']),
  chop: Object.freeze(['Right_Hand_Sword_Slash', 'Left_Slash']),
  attack1: Object.freeze(['Right_Hand_Sword_Slash', 'Attack']),
  attack2: Object.freeze(['Double_Combo_Attack', 'Left_Slash']),
  attack3: Object.freeze(['Axe_Spin_Attack', 'Triple_Combo_Attack']),
  attackShield: Object.freeze(['Triple_Combo_Attack', 'Attack']),
  block: Object.freeze(['Sword_Parry_Backward_2']),
  cast: Object.freeze(['mage_soell_cast_2', 'mage_spell_cast_2']),
  aura: Object.freeze(['mage_soell_cast_3', 'mage_spell_cast_3']),
  hit: Object.freeze(['Sword_Parry_Backward_2']),
  jump: Object.freeze(['Basic_Jump'])
});

function delayMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clampRefine(val) {
  return Math.max(0, Math.min(REFINE_PROFILES.length - 1, Math.floor(Number(val) || 0)));
}

function getRefineProfile(refinePlus = 0) {
  return REFINE_PROFILES[clampRefine(refinePlus)];
}

function getMetalFinishProfile(finishKey) {
  if (typeof finishKey === 'string' && METAL_FINISH_PROFILES[finishKey]) {
    return METAL_FINISH_PROFILES[finishKey];
  }
  return METAL_FINISH_PROFILES.default;
}

function normalizeBoneKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/^mixamorig[:_]?/, '')
    .replace(/[^a-z0-9]/g, '');
}

function downscaleTextureImage(img, maxDim) {
  if (!img || typeof document === 'undefined') return null;
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (w <= 0 || h <= 0 || (w <= maxDim && h <= maxDim)) return null;

  const scale = maxDim / Math.max(w, h);
  const nw = Math.max(1, Math.round(w * scale));
  const nh = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = nw;
  canvas.height = nh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, nw, nh);
  return canvas;
}

function optimizeGLTFTextures(root, maxDim) {
  if (!root || !maxDim || typeof document === 'undefined') return;
  try {
    const resizedByImage = new Map();
    const bitmapsToClose = new Set();

    root.traverse((ch) => {
      if (!ch.isMesh || !ch.material) return;
      const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
      for (let mIdx = 0; mIdx < mats.length; mIdx++) {
        const mat = mats[mIdx];
        if (!mat) continue;
        for (let sIdx = 0; sIdx < PBR_TEXTURE_SLOTS.length; sIdx++) {
          const tex = mat[PBR_TEXTURE_SLOTS[sIdx]];
          if (!tex || tex.isCompressedTexture) continue;
          const img = tex.source ? tex.source.data : tex.image;
          if (!img) continue;

          let resized = resizedByImage.get(img);
          if (resized === undefined) {
            resized = downscaleTextureImage(img, maxDim);
            resizedByImage.set(img, resized);
            if (resized && typeof img.close === 'function') {
              bitmapsToClose.add(img);
            }
          }

          if (resized) {
            if (tex.source) {
              tex.source.data = resized;
            } else {
              tex.image = resized;
            }
            tex.anisotropy = 1;
            tex.needsUpdate = true;
          }
        }
      }
    });

    for (const bmp of bitmapsToClose) {
      try {
        bmp.close();
      } catch {
        // Ignorar si el navegador ya liberó el bitmap
      }
    }
  } catch (err) {
    console.warn('[ModelLoader] Aviso optimizando texturas GLB:', err?.message || err);
  }
}

function sanitizeAnimationClip(clip) {
  if (!clip || !Array.isArray(clip.tracks) || clip.tracks.length === 0) return clip;

  const cleanTracks = [];
  for (let i = 0; i < clip.tracks.length; i++) {
    const track = clip.tracks[i];
    const name = track?.name || '';
    const values = track?.values;
    if (!values || values.length === 0) continue;

    let hasInvalidNumber = false;
    for (let j = 0; j < values.length; j++) {
      if (!Number.isFinite(values[j])) {
        hasInvalidNumber = true;
        break;
      }
    }
    if (hasInvalidNumber) continue;

    if (name.endsWith('.scale') && values.length >= 3) {
      let isIdentity = true;
      for (let j = 0; j < values.length; j++) {
        if (Math.abs(values[j] - 1) > 0.0002) {
          isIdentity = false;
          break;
        }
      }
      if (isIdentity) continue;
    }

    if (/(?:hips|pelvis)\.position$/i.test(name) && values.length >= 6) {
      const x0 = Math.abs(values[0]) <= 0.05 ? values[0] : 0;
      const z0 = Math.abs(values[2]) <= 0.05 ? values[2] : 0;
      let needsClamp = false;

      for (let j = 0; j < values.length; j += 3) {
        if (Math.hypot(values[j] - x0, values[j + 2] - z0) > MAX_HIP_HORIZ_DRIFT + 0.0005) {
          needsClamp = true;
          break;
        }
      }

      if (needsClamp) {
        const cloned = track.clone();
        const out = new Float32Array(cloned.values);
        for (let j = 0; j < out.length; j += 3) {
          if (MAX_HIP_HORIZ_DRIFT <= 0) {
            out[j] = x0;
            out[j + 2] = z0;
          } else {
            const dx = out[j] - x0;
            const dz = out[j + 2] - z0;
            const dist = Math.hypot(dx, dz);
            if (dist > MAX_HIP_HORIZ_DRIFT) {
              const k = MAX_HIP_HORIZ_DRIFT / dist;
              out[j] = x0 + dx * k;
              out[j + 2] = z0 + dz * k;
            }
          }
        }
        cloned.values = out;
        cleanTracks.push(cloned);
        continue;
      }
    }

    cleanTracks.push(track);
  }

  return new THREE.AnimationClip(clip.name || 'clip', Math.max(0.01, clip.duration || 0.01), cleanTracks);
}

function resolveAnimationClips(clips = [], isHero = false) {
  const byExact = new Map();
  for (let i = 0; i < clips.length; i++) {
    const key = String(clips[i]?.name || '').toLowerCase();
    if (key && !byExact.has(key)) byExact.set(key, clips[i]);
  }

  const resolved = {};
  const assignedClips = new Set();

  if (isHero) {
    for (const [slot, names] of Object.entries(EXACT_HERO_CLIP_PRIORITY)) {
      for (let i = 0; i < names.length; i++) {
        const hit = byExact.get(names[i].toLowerCase());
        if (hit) {
          resolved[slot] = hit;
          assignedClips.add(hit);
          break;
        }
      }
    }
  }

  const findRegex = (patterns, exclude = null) => {
    for (let i = 0; i < patterns.length; i++) {
      const rx = patterns[i];
      const found = clips.find((c) => {
        const nm = c?.name || '';
        return rx.test(nm) && (!exclude || !exclude.test(nm));
      });
      if (found) {
        assignedClips.add(found);
        return found;
      }
    }
    return null;
  };

  if (!resolved.idle) {
    resolved.idle = findRegex(
      [/\bidle\b|idle_|stand|breath|alert|ready|wait|neutral/i],
      /walk|run|sprint|attack|slash|combo|death|die|mine|chop|cast|spell|soell|block|parry|shield|power|aura/i
    );
  }
  if (!resolved.walk) resolved.walk = findRegex([/\bwalk/i, /stride|march/i], /run|sprint/i);
  if (!resolved.run) resolved.run = findRegex([/\brun/i, /sprint|jog|dash/i]);
  if (!resolved.death) resolved.death = findRegex([/death|die|dying|defeat|fall_down|knockdown/i]);
  if (!resolved.mine) resolved.mine = findRegex([/mine|mining|pickaxe|pick_?axe|dig|quarry|ore/i]);
  if (!resolved.chop) {
    resolved.chop = findRegex([/chop|woodcut|lumber|tree|axe_?swing|axe_?chop|cleave|right_?hand_?sword_?slash/i]);
  }
  if (!resolved.block) {
    resolved.block = findRegex([/parry|shield_?block|block|defend|defense|guard|brace|cover|protect/i]);
  }
  if (!resolved.cast) {
    resolved.cast = findRegex([/spell|soell|cast|magic|fireball|throw|projectile|blast|storm|wave|mage/i]);
  }
  if (!resolved.aura) {
    resolved.aura = findRegex([/power_?up|aura|charge|buff|roar|battle_?cry|shout|cast_?3|channel|energy|rage|fury/i]);
  }
  if (!resolved.hit) {
    resolved.hit = findRegex([/get_?hit|take_?hit|hit_?react|hurt|damage|stagger|flinch|parry/i]);
  }
  if (!resolved.attack1) {
    resolved.attack1 = findRegex([/right_?hand|sword_?slash|attack|slash|strike|swing/i], /left|spin|double|triple/i);
  }
  if (!resolved.attack2) {
    resolved.attack2 = findRegex([/double_?combo|combo_?2|attack_?2|left_?slash/i]);
  }
  if (!resolved.attack3) {
    resolved.attack3 = findRegex([/axe_?spin|triple_?combo|combo_?3|attack_?3|spin|heavy/i]);
  }
  if (!resolved.attackShield) {
    resolved.attackShield = findRegex([/sword_?and_?shield|shield_?bash|triple_?combo|attack/i]);
  }

  if (!resolved.idle && clips.length > 0) {
    resolved.idle = clips.find((c) => !/walk|run|sprint|death/i.test(c?.name || '')) || clips[0];
  }

  const unmapped = clips
    .filter((c) => !assignedClips.has(c) && c !== resolved.idle)
    .map((c) => c.name);
  return { resolved, unmapped };
}

function cloneMeshMaterials(root) {
  const clonedList = [];
  if (!root) return clonedList;
  root.traverse((ch) => {
    if (!ch.isMesh || !ch.material) return;
    const alreadyOwned = Boolean(ch.userData?.ownsMaterials);
    if (Array.isArray(ch.material)) {
      ch.material = ch.material.map((m) =>
        m && !alreadyOwned && typeof m.clone === 'function' ? m.clone() : m
      );
      for (let i = 0; i < ch.material.length; i++) {
        if (ch.material[i]) clonedList.push(ch.material[i]);
      }
    } else {
      if (!alreadyOwned && typeof ch.material.clone === 'function') {
        ch.material = ch.material.clone();
      }
      clonedList.push(ch.material);
    }
    if (!ch.userData) ch.userData = {};
    ch.userData.ownsMaterials = true;
  });
  return clonedList;
}

function applyMetalFinishAndPolish(root, finishKey, profile) {
  if (!root) return;
  const finish = getMetalFinishProfile(finishKey);
  const envScale = finish.envIntensity * (profile?.env || 1.0);
  const refMetal = profile?.metal || 0;
  const refRoughShift = profile?.roughShift || 0;

  root.traverse((ch) => {
    if (!ch.isMesh || !ch.material) return;
    const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i];
      if (!m) continue;

      if (typeof m.metalness === 'number') {
        if (m.metalnessMap) {
          m.metalness = THREE.MathUtils.clamp(
            Math.max(m.metalness, finish.mapMetal) + refMetal * 0.35,
            0.40,
            1.0
          );
        } else {
          m.metalness = THREE.MathUtils.clamp(
            Math.max(m.metalness + finish.flatMetalBoost, finish.minFlatMetal) + refMetal,
            0.12,
            0.96
          );
        }
      }

      if (typeof m.roughness === 'number') {
        if (m.roughnessMap) {
          m.roughness = THREE.MathUtils.clamp(
            m.roughness * finish.mapRoughScale + refRoughShift * 0.65,
            finish.minRough,
            0.84
          );
        } else {
          m.roughness = THREE.MathUtils.clamp(
            m.roughness + finish.flatRoughShift + refRoughShift,
            finish.minRough,
            finish.maxRough
          );
        }
      }

      if (typeof m.envMapIntensity === 'number') {
        m.envMapIntensity = envScale;
      }

      m.needsUpdate = true;
    }
  });
}

function disposeNodeResources(root) {
  if (!root) return;
  root.traverse((ch) => {
    if (!ch.isMesh) return;
    if (ch.userData?.ownsGeometry && !ch.userData?.sharedGeometry && ch.geometry?.dispose) {
      ch.geometry.dispose();
    }
    if (ch.userData?.ownsMaterials && ch.material) {
      const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
      for (let i = 0; i < mats.length; i++) {
        mats[i]?.dispose?.();
      }
    }
  });
}

function collectEmissiveMaterials(root) {
  const list = [];
  if (!root) return list;
  root.traverse((ch) => {
    if (!ch.isMesh || !ch.material) return;
    const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
    for (let i = 0; i < mats.length; i++) {
      if (mats[i]?.emissive) list.push(mats[i]);
    }
  });
  return list;
}

function resolveAttachmentKey(pieceOrKey) {
  if (!pieceOrKey) return null;
  if (typeof pieceOrKey === 'string') {
    return MODEL_MANIFEST[pieceOrKey]?.enabled ? pieceOrKey : null;
  }
  if (pieceOrKey.modelKey && MODEL_MANIFEST[pieceOrKey.modelKey]?.enabled) {
    return pieceOrKey.modelKey;
  }
  if (
    pieceOrKey.id &&
    MODEL_MANIFEST[pieceOrKey.id]?.enabled &&
    MODEL_MANIFEST[pieceOrKey.id]?.isAttachment
  ) {
    return pieceOrKey.id;
  }
  return null;
}

function resolveSlotRefinePlus(stateObj, stats, slotKey, pieceObj) {
  const instPlus = stateObj?.equippedGearMeta?.[slotKey]?.refinePlus;
  if (typeof instPlus === 'number' && Number.isFinite(instPlus)) {
    return clampRefine(instPlus);
  }
  const fromStats = stats?.gearRefineLevels?.[slotKey];
  if (typeof fromStats === 'number' && Number.isFinite(fromStats)) {
    return clampRefine(Math.floor(fromStats) - 1);
  }
  const pieceId = pieceObj?.id || stateObj?.equipment?.[slotKey];
  if (pieceId && pieceId !== 'none') {
    const rawLv = Number(stateObj?.gearLevels?.[slotKey]?.[pieceId]) || 1;
    return clampRefine(Math.floor(rawLv) - 1);
  }
  return 0;
}

export function syncHeroVisualEquipment(
  heroRig,
  stateObj,
  stats,
  createHeldItemMesh3D,
  isBuildMode = false,
  createProceduralArmorPiece3D = null
) {
  if (!heroRig) return;

  const activeHand = stateObj?.equipment?.activeHand || 'none';
  const isToolActive =
    activeHand !== 'none' && activeHand !== 'weapon' && (stateObj?.tools?.[activeHand] || 0) > 0;
  const isHoldingToolOrBuild = (isBuildMode && (stateObj?.tools?.hammer || 0) > 0) || isToolActive;

  if (heroRig.setHeldItem) {
    let heldKind = null;
    let heldTier = 1;
    let heldColor = null;
    let heldModelKey = null;

    if (activeHand === 'none') {
      heldKind = null;
    } else if (isBuildMode && (stateObj?.tools?.hammer || 0) > 0) {
      heldKind = 'hammer';
      heldTier = stateObj.tools.hammer;
    } else if (activeHand === 'weapon') {
      if (stateObj?.equipment?.weapon && stateObj.equipment.weapon !== 'none' && stats?.weapon) {
        heldKind = stats.weapon.weaponShape || 'mace';
        heldTier = Math.max(1, stats.weapon.tier || 1);
        heldColor = stats.weapon.bladeColor || null;
        heldModelKey = resolveAttachmentKey(stats.weapon);
      }
    } else if ((stateObj?.tools?.[activeHand] || 0) > 0) {
      heldKind = activeHand;
      heldTier = stateObj.tools[activeHand];
      const tieredKey = `tool_${activeHand}_t${heldTier}`;
      const baseKey = TOOL_MODEL_KEYS[activeHand];
      if (MODEL_MANIFEST[tieredKey]?.enabled) {
        heldModelKey = tieredKey;
      } else if (baseKey && MODEL_MANIFEST[baseKey]?.enabled) {
        heldModelKey = baseKey;
      }
    }

    const isWeapon = activeHand === 'weapon';
    const heldRefine = isWeapon
      ? resolveSlotRefinePlus(stateObj, stats, 'weapon', stats?.weapon)
      : Math.max(0, heldTier - 1);
    const heldGemHex = isWeapon ? stats?.weaponGem?.hex || null : null;

    heroRig.setHeldItem(
      heldKind,
      heldTier,
      heldColor,
      createHeldItemMesh3D,
      heldRefine,
      heldGemHex,
      heldModelKey
    );
  }

  // Mano izquierda (dual-wield): si hay un arma en la ranura de mano izquierda y no se usa herramienta
  const offWeapon =
    !isHoldingToolOrBuild && stats?.offHandWeapon && stats.offHandWeapon.id !== 'none'
      ? stats.offHandWeapon
      : null;

  if (heroRig.setOffHandItem) {
    if (offWeapon) {
      const offRefine = resolveSlotRefinePlus(stateObj, stats, 'shield', offWeapon);
      const offGemHex = stats?.offHandGem?.hex || null;
      heroRig.setOffHandItem(
        offWeapon.weaponShape || 'mace',
        Math.max(1, offWeapon.tier || 1),
        offWeapon.bladeColor || null,
        createHeldItemMesh3D,
        offRefine,
        offGemHex,
        resolveAttachmentKey(offWeapon)
      );
    } else {
      heroRig.setOffHandItem(null);
    }
  }

  if (heroRig.setArmorPieces) {
    const realShield =
      !offWeapon && stats?.shield && stats.shield.id !== 'none' ? stats.shield : null;
    heroRig.setArmorPieces(
      {
        helmet: stats?.helmet && stats.helmet.id !== 'none' ? stats.helmet : null,
        chest: stats?.armor && stats.armor.id !== 'none' ? stats.armor : null,
        gauntlets: stats?.gauntlets && stats.gauntlets.id !== 'none' ? stats.gauntlets : null,
        legs: stats?.legs && stats.legs.id !== 'none' ? stats.legs : null,
        boots: stats?.boots && stats.boots.id !== 'none' ? stats.boots : null,
        shield: realShield
      },
      createProceduralArmorPiece3D,
      {
        helmet: resolveSlotRefinePlus(stateObj, stats, 'helmet', stats?.helmet),
        chest: resolveSlotRefinePlus(stateObj, stats, 'armor', stats?.armor),
        gauntlets: resolveSlotRefinePlus(stateObj, stats, 'gauntlets', stats?.gauntlets),
        legs: resolveSlotRefinePlus(stateObj, stats, 'legs', stats?.legs),
        boots: resolveSlotRefinePlus(stateObj, stats, 'boots', stats?.boots),
        shield: realShield ? resolveSlotRefinePlus(stateObj, stats, 'shield', realShield) : 0
      }
    );
  }
}

class ModelLoaderManager {
  constructor() {
    this.loader = new GLTFLoader();
    this.cache = new Map();
    this.loading = new Map();
    this.failedAt = new Map();
    this.failedReasons = new Map();
    this.listeners = new Set();
    this._queue = [];
    this._activeLoads = 0;
    this._dracoReady = false;
    this._dracoPromise = null;
  }

  onModelReady(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  preloadEnabled() {
    const promises = [];
    for (const [key, cfg] of Object.entries(MODEL_MANIFEST)) {
      if (cfg?.enabled) {
        promises.push(this.load(key, { priority: key === 'hero' ? 0 : 2 }));
      }
    }
    return Promise.all(promises);
  }

  isLoading(key) {
    return this.loading.has(key);
  }

  hasReadyModel(key) {
    return this.cache.has(key);
  }

  clearFailedCooldowns() {
    this.failedAt.clear();
    this.failedReasons.clear();
  }

  getStats() {
    return {
      cached: Array.from(this.cache.keys()),
      loading: Array.from(this.loading.keys()),
      queued: this._queue.map((t) => t.key),
      failed: Array.from(this.failedAt.keys()),
      failedReasons: Object.fromEntries(this.failedReasons.entries())
    };
  }

  getDiagnostics() {
    const stats = this.getStats();
    console.info('[ModelLoader] Diagnóstico:', stats);
    return stats;
  }

  reload(key) {
    this.failedAt.delete(key);
    this.failedReasons.delete(key);
    return this.load(key, { priority: 1, forceRetry: true });
  }

  retryAllFailed() {
    const failedKeys = Array.from(this.failedAt.keys());
    this.clearFailedCooldowns();
    return Promise.all(failedKeys.map((k) => this.load(k, { priority: 1, forceRetry: true })));
  }

  async _ensureDracoLoader() {
    if (this._dracoReady) return true;
    if (this._dracoPromise) return this._dracoPromise;

    this._dracoPromise = import('three/addons/loaders/DRACOLoader.js')
      .then(({ DRACOLoader }) => {
        const draco = new DRACOLoader();
        draco.setDecoderPath(DRACO_DECODER_URL);
        draco.preload();
        this.loader.setDRACOLoader(draco);
        this._dracoReady = true;
        console.info('[ModelLoader] DRACOLoader activado bajo demanda.');
        return true;
      })
      .catch((err) => {
        console.warn('[ModelLoader] No se pudo activar DRACOLoader:', err?.message || err);
        this._dracoPromise = null;
        return false;
      });

    return this._dracoPromise;
  }

  async _loadOnce(url) {
    // fetch con cache:'no-store' evita 404 cacheados o descargas truncadas en Chrome/WebView
    if (typeof fetch === 'function') {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} (${res.statusText || 'Error'}) en ${url}`);
      }
      const buffer = await res.arrayBuffer();
      if (!buffer || buffer.byteLength < 64) {
        throw new Error(`GLB vacío o truncado (${buffer ? buffer.byteLength : 0} bytes) en ${url}`);
      }
      const lastSlash = url.lastIndexOf('/');
      const basePath = lastSlash >= 0 ? url.slice(0, lastSlash + 1) : '';
      return new Promise((resolve, reject) => {
        this.loader.parse(buffer, basePath, resolve, reject);
      });
    }

    return new Promise((resolve, reject) => {
      this.loader.load(url, resolve, undefined, reject);
    });
  }

  _bumpPriority(key, newPriority) {
    let changed = false;
    for (let i = 0; i < this._queue.length; i++) {
      if (this._queue[i].key === key && newPriority < this._queue[i].priority) {
        this._queue[i].priority = newPriority;
        changed = true;
      }
    }
    if (changed) {
      this._queue.sort((a, b) => a.priority - b.priority);
    }
  }

  _enqueue(key, priority, runner) {
    this._queue.push({ key, priority, runner });
    this._queue.sort((a, b) => a.priority - b.priority);
    this._drainQueue();
  }

  _drainQueue() {
    while (this._activeLoads < MAX_CONCURRENT_LOADS && this._queue.length > 0) {
      const task = this._queue.shift();
      this._activeLoads++;
      Promise.resolve()
        .then(task.runner)
        .finally(() => {
          this._activeLoads--;
          this._drainQueue();
        });
    }
  }

  _buildCacheEntry(key, cfg, gltf) {
    const root = gltf.scene;

    const maxTexSize =
      cfg.isAttachment || cfg.isProp ? MAX_TEX_SIZE_ATTACHMENT : MAX_TEX_SIZE_HERO;
    optimizeGLTFTextures(root, maxTexSize);

    root.updateMatrixWorld(true);
    _loadBox.makeEmpty().setFromObject(root);
    const hasBounds = !_loadBox.isEmpty();
    if (hasBounds) _loadBox.getSize(_loadSize);

    const scale =
      hasBounds && Number.isFinite(_loadSize.y) && _loadSize.y > 0.001
        ? (cfg.targetHeight || 50) / _loadSize.y
        : 1;
    const minY = hasBounds && Number.isFinite(_loadBox.min.y) ? _loadBox.min.y * scale : 0;

    let hasSkinnedMesh = false;
    let meshCount = 0;
    root.traverse((ch) => {
      if (ch.isMesh) meshCount++;
      if (ch.isSkinnedMesh) hasSkinnedMesh = true;
    });

    if (meshCount === 0) {
      console.warn(`[ModelLoader] ${cfg.url} cargó sin mallas visibles (meshCount = 0).`);
    }

    const sanitizedAnimations = Array.isArray(gltf.animations)
      ? gltf.animations.map(sanitizeAnimationClip).filter(Boolean)
      : [];
    const { resolved: clipMap, unmapped } = resolveAnimationClips(
      sanitizedAnimations,
      key === 'hero'
    );

    if (key === 'hero' && sanitizedAnimations.length > 0) {
      const summary = {};
      for (const [slot, clip] of Object.entries(clipMap)) {
        if (clip) summary[slot] = `${clip.name} (${clip.duration.toFixed(2)}s)`;
      }
      console.info(
        `[ModelLoader] Hero listo (${sanitizedAnimations.length} clips, root-motion X/Z bloqueado):`,
        summary
      );
    }

    return {
      gltf,
      meshCount,
      hasSkinnedMesh,
      animations: sanitizedAnimations,
      clipMap,
      unmappedClips: unmapped,
      scale,
      minY,
      cfg
    };
  }

  load(key, options = {}) {
    const cfg = MODEL_MANIFEST[key];
    if (!cfg || !cfg.enabled) return Promise.resolve(null);
    if (this.cache.has(key)) return Promise.resolve(this.cache.get(key));

    const priority =
      typeof options.priority === 'number'
        ? options.priority
        : key === 'hero'
          ? 0
          : 2;

    if (this.loading.has(key)) {
      this._bumpPriority(key, priority);
      return this.loading.get(key);
    }

    if (options.forceRetry) {
      this.failedAt.delete(key);
      this.failedReasons.delete(key);
    } else {
      const lastFail = this.failedAt.get(key);
      if (lastFail && Date.now() - lastFail < FAILED_RETRY_COOLDOWN_MS) {
        return Promise.resolve(null);
      }
    }

    const promise = new Promise((resolve) => {
      this._enqueue(key, priority, async () => {
        let lastErr = null;
        let dracoTried = false;

        for (let attempt = 0; attempt <= MAX_LOAD_RETRIES; attempt++) {
          try {
            const gltf = await this._loadOnce(cfg.url);
            const entry = this._buildCacheEntry(key, cfg, gltf);
            this.failedAt.delete(key);
            this.failedReasons.delete(key);
            this.cache.set(key, entry);
            this.loading.delete(key);

            for (const cb of this.listeners) {
              try {
                cb(key);
              } catch (err) {
                console.warn('[ModelLoader] Error en listener onModelReady:', err);
              }
            }
            resolve(entry);
            return;
          } catch (err) {
            lastErr = err;
            const errMsg = String(err?.message || err || 'Error desconocido');

            if (!dracoTried && /draco/i.test(errMsg)) {
              dracoTried = true;
              const okDraco = await this._ensureDracoLoader();
              if (okDraco) {
                attempt--;
                continue;
              }
            }

            if (/HTTP 404|not found/i.test(errMsg)) {
              break;
            }

            if (attempt < MAX_LOAD_RETRIES) {
              await delayMs(350 * (attempt + 1));
            }
          }
        }

        const reason = String(lastErr?.message || lastErr || 'Error desconocido');
        console.warn(`[ModelLoader] No se pudo cargar ${cfg.url} (${reason}). Usando fallback 3D.`);
        this.failedAt.set(key, Date.now());
        this.failedReasons.set(key, reason);
        this.loading.delete(key);
        resolve(null);
      });
    });

    this.loading.set(key, promise);
    return promise;
  }

  createInstance(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;

    const { gltf, hasSkinnedMesh, animations, clipMap, unmappedClips, scale, minY, cfg } = entry;
    const clone = hasSkinnedMesh ? SkeletonUtils.clone(gltf.scene) : gltf.scene.clone(true);

    const bp = cfg.bodyProportions;
    if (bp) {
      clone.scale.set(
        scale * (bp.widthScale || 1),
        scale * (bp.heightScale || 1),
        scale * (bp.depthScale || 1)
      );
      clone.position.y = -(minY * (bp.heightScale || 1)) + (cfg.yOffset || 0);
    } else {
      clone.scale.setScalar(scale);
      clone.position.y = -minY + (cfg.yOffset || 0);
    }
    clone.rotation.y = cfg.rotY || 0;

    const bodyMaterials = cloneMeshMaterials(clone);
    for (let i = 0; i < bodyMaterials.length; i++) {
      const bm = bodyMaterials[i];
      if (bm && typeof bm.envMapIntensity === 'number') {
        bm.envMapIntensity = 0.45;
      }
    }

    clone.traverse((child) => {
      if (child.isSkinnedMesh) child.frustumCulled = false;
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    const wrapper = new THREE.Group();
    wrapper.add(clone);

    const boneByName = new Map();
    clone.traverse((child) => {
      if (child.isBone && child.name) {
        boneByName.set(child.name, child);
        boneByName.set(normalizeBoneKey(child.name), child);
      }
    });

    const findBone = (...names) => {
      for (let i = 0; i < names.length; i++) {
        const candidates = BONE_FALLBACKS[names[i]] || [names[i]];
        for (let j = 0; j < candidates.length; j++) {
          const cand = candidates[j];
          if (boneByName.has(cand)) return boneByName.get(cand);
          const norm = normalizeBoneKey(cand);
          if (boneByName.has(norm)) return boneByName.get(norm);
        }
      }
      return null;
    };

    const rhSpec = HERO_SOCKET_CONFIG.rightHand;
    const lhSpec = HERO_SOCKET_CONFIG.leftHand || null;
    const rightHandBone = findBone(rhSpec.bone, 'mixamorigRightHand', 'RightHand');
    const leftHandBone = lhSpec ? findBone(lhSpec.bone, 'mixamorigLeftHand', 'LeftHand') : null;

    let disposed = false;
    let handSocket = null;
    let leftHandSocket = null;
    let currentHeldSig = '';
    let currentOffHandSig = '';
    let lastHeldArgs = null;
    let lastOffHandArgs = null;
    let lastArmorArgs = null;
    let pendingHeldKey = null;
    let pendingOffHandKey = null;
    const pendingArmorKeys = new Set();
    const forcedRetryOnce = new Set();

    const mountHandSocket = (bone, spec, socketName) => {
      if (!bone || !spec) return null;
      wrapper.updateMatrixWorld(true);
      bone.getWorldScale(_boneWorldScale);
      const avgScale =
        (Math.abs(_boneWorldScale.x) + Math.abs(_boneWorldScale.y) + Math.abs(_boneWorldScale.z)) / 3;
      const invUniform = 1 / Math.max(0.0001, avgScale);
      const s = invUniform * (spec.scale || 1);

      const sock = new THREE.Group();
      sock.name = socketName;
      sock.scale.setScalar(s);
      if (spec.posMeters) {
        sock.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      } else {
        sock.position.set(
          spec.pos[0] * invUniform,
          spec.pos[1] * invUniform,
          spec.pos[2] * invUniform
        );
      }
      sock.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
      bone.add(sock);
      return sock;
    };

    handSocket = mountHandSocket(rightHandBone, rhSpec, 'RightHandSocket');
    leftHandSocket = mountHandSocket(leftHandBone, lhSpec, 'LeftHandSocket');

    let heldGlowEntry = null;
    let offHandGlowEntry = null;
    const armorSlotsMounted = new Map();
    let activeGlowEntries = [];
    let glowClock = 0;

    const rebuildActiveGlowList = () => {
      const nextList = [];
      if (heldGlowEntry) nextList.push(heldGlowEntry);
      if (offHandGlowEntry) nextList.push(offHandGlowEntry);
      for (const slotData of armorSlotsMounted.values()) {
        const list = slotData.glowEntries;
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          nextList.push(list[i]);
        }
      }
      activeGlowEntries = nextList;
    };

    const requestEquippedModel = (modelKey) => {
      if (!modelKey || this.cache.has(modelKey)) return;
      const shouldForce = !forcedRetryOnce.has(modelKey);
      if (shouldForce) forcedRetryOnce.add(modelKey);
      this.load(modelKey, { priority: 1, forceRetry: shouldForce });
    };

    const buildAttachmentGLB = (modelKey, refinePlus = 0, doubleSide = false, gemColorHex = null) => {
      const attEntry = this.cache.get(modelKey);
      if (!attEntry || !attEntry.gltf?.scene) return null;

      const attClone = attEntry.hasSkinnedMesh
        ? SkeletonUtils.clone(attEntry.gltf.scene)
        : attEntry.gltf.scene.clone(true);

      const profile = getRefineProfile(refinePlus);
      const finishKey = attEntry.cfg?.metalFinish || 'default';
      const hasRefine = refinePlus > 0;
      const activeHex = hasRefine ? profile.hex : gemColorHex || 0;
      const activeBase = hasRefine ? profile.base : gemColorHex ? GEM_ONLY_GLOW.base : 0;

      enhanceEquipmentMaterials(attClone, {
        doubleSide,
        metalBoost: 0,
        envMapIntensity: 1.0,
        emissiveHex: activeHex,
        emissiveIntensity: activeBase
      });

      applyMetalFinishAndPolish(attClone, finishKey, profile);

      attClone.traverse((ch) => {
        if (ch.isMesh) {
          ch.visible = true;
          ch.frustumCulled = false;
          if (!ch.userData) ch.userData = {};
          ch.userData.ownsGeometry = false;
        }
      });
      return attClone;
    };

    const prepareProceduralMesh = (mesh, refinePlus = 0, gemColorHex = null) => {
      if (!mesh) return null;
      const profile = getRefineProfile(refinePlus);
      const hasRefine = refinePlus > 0;
      const activeHex = hasRefine ? profile.hex : gemColorHex || 0;
      const activeBase = hasRefine ? profile.base : gemColorHex ? GEM_ONLY_GLOW.base : 0;

      cloneMeshMaterials(mesh);

      mesh.traverse((ch) => {
        if (!ch.isMesh) return;
        ch.castShadow = true;
        ch.receiveShadow = true;
        if (!ch.userData) ch.userData = {};
        if (ch.userData.ownsGeometry === undefined) {
          ch.userData.ownsGeometry = !ch.userData.sharedGeometry;
        }
        if (ch.material) {
          const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
          for (let i = 0; i < mats.length; i++) {
            const m = mats[i];
            if (!m) continue;
            if (typeof m.metalness === 'number') {
              m.metalness = THREE.MathUtils.clamp(m.metalness + profile.metal, 0.05, 0.95);
            }
            if (typeof m.roughness === 'number') {
              m.roughness = THREE.MathUtils.clamp(m.roughness + profile.roughShift, 0.18, 0.86);
            }
            if (typeof m.envMapIntensity === 'number') {
              m.envMapIntensity = 1.35 * profile.env;
            }
            if (activeHex && m.emissive) {
              m.emissive.setHex(activeHex);
              m.emissiveIntensity = activeBase;
            }
          }
        }
      });
      return mesh;
    };

    const resolveFinishKey = (modelKey, pieceDef = null) => {
      if (modelKey) {
        const cfg = this.cache.get(modelKey)?.cfg || MODEL_MANIFEST[modelKey];
        if (cfg?.metalFinish) return cfg.metalFinish;
      }
      if (pieceDef?.setId === 'set_guardia_llanura') return 'bronze';
      if (pieceDef?.setId === 'set_vanguardia_hierro') return 'iron';
      return 'default';
    };

    const makeGlowEntry = (root, refinePlus = 0, gemColorHex = null, finishKey = 'default') => {
      const profile = getRefineProfile(refinePlus);
      const hasRefine = refinePlus > 0;
      const hasGem = Boolean(gemColorHex);
      const pieceVfx = refinePlus >= 7 ? createPieceRefineVfx(root, refinePlus, { finishKey }) : null;
      if (!hasRefine && !hasGem && !pieceVfx) return null;

      const mats = collectEmissiveMaterials(root);
      if (mats.length === 0 && !pieceVfx) return null;

      const secondaryHex =
        hasRefine && hasGem
          ? gemColorHex
          : hasRefine && profile.hexB
            ? profile.hexB
            : null;

      return {
        materials: mats,
        base: hasRefine ? profile.base : GEM_ONLY_GLOW.base,
        amp: hasRefine ? profile.amp : GEM_ONLY_GLOW.amp,
        speed: hasRefine ? profile.speed : GEM_ONLY_GLOW.speed,
        colorObj: new THREE.Color(),
        cA: new THREE.Color(hasRefine ? profile.hex : gemColorHex || 0xffffff),
        cB: secondaryHex ? new THREE.Color(secondaryHex) : null,
        mixStrength: refinePlus >= 10 ? 0.56 : 0.42,
        vfx: pieceVfx
      };
    };

    const mountWeaponInSocket = (
      socket,
      kind,
      tier,
      bladeColorHex,
      meshBuilder,
      clampedRefine,
      gemColorHex,
      readyKey,
      prevEntry = null,
      fallbackModelKey = null
    ) => {
      prevEntry?.vfx?.dispose?.();
      while (socket.children.length > 0) {
        const old = socket.children[0];
        disposeNodeResources(old);
        socket.remove(old);
      }

      if (!kind) {
        socket.visible = false;
        return null;
      }

      const finishKey = resolveFinishKey(readyKey || fallbackModelKey);

      if (readyKey) {
        try {
          const glbMesh = buildAttachmentGLB(readyKey, clampedRefine, false, gemColorHex);
          if (glbMesh) {
            const fitted = autoFitWeaponMesh(glbMesh, kind, true);
            const glow = makeGlowEntry(fitted, clampedRefine, gemColorHex, finishKey);
            socket.add(fitted);
            socket.visible = true;
            return glow;
          }
        } catch (err) {
          console.warn(`[ModelLoader] Error montando arma "${readyKey}":`, err);
        }
      }

      if (typeof meshBuilder !== 'function') {
        socket.visible = false;
        return null;
      }

      const mesh = prepareProceduralMesh(
        meshBuilder(kind, tier, bladeColorHex, clampedRefine, gemColorHex),
        clampedRefine,
        gemColorHex
      );
      if (mesh) {
        const fitted = autoFitWeaponMesh(mesh, kind, false);
        const glow = makeGlowEntry(fitted, clampedRefine, gemColorHex, finishKey);
        socket.add(fitted);
        socket.visible = true;
        return glow;
      }
      socket.visible = false;
      return null;
    };

    const setHeldItem = (
      kind,
      tier = 1,
      bladeColorHex = null,
      meshBuilder = null,
      refinePlus = 0,
      gemColorHex = null,
      modelKey = null
    ) => {
      if (disposed || !handSocket) return;
      lastHeldArgs = [kind, tier, bladeColorHex, meshBuilder, refinePlus, gemColorHex, modelKey];

      if (modelKey && !this.cache.has(modelKey)) {
        pendingHeldKey = modelKey;
        requestEquippedModel(modelKey);
      } else {
        pendingHeldKey = null;
      }

      const readyKey = modelKey && this.cache.has(modelKey) ? modelKey : '';
      const clampedRefine = clampRefine(refinePlus);
      const sig = kind
        ? `${kind}|${tier}|${bladeColorHex || ''}|${clampedRefine}|${gemColorHex || ''}|${readyKey}`
        : '';
      if (sig === currentHeldSig) return;
      currentHeldSig = sig;
      heldGlowEntry = mountWeaponInSocket(
        handSocket,
        kind,
        tier,
        bladeColorHex,
        meshBuilder,
        clampedRefine,
        gemColorHex,
        readyKey,
        heldGlowEntry,
        modelKey
      );
      rebuildActiveGlowList();
    };

    const setOffHandItem = (
      kind,
      tier = 1,
      bladeColorHex = null,
      meshBuilder = null,
      refinePlus = 0,
      gemColorHex = null,
      modelKey = null
    ) => {
      if (disposed || !leftHandSocket) return;
      lastOffHandArgs = [kind, tier, bladeColorHex, meshBuilder, refinePlus, gemColorHex, modelKey];

      if (modelKey && !this.cache.has(modelKey)) {
        pendingOffHandKey = modelKey;
        requestEquippedModel(modelKey);
      } else {
        pendingOffHandKey = null;
      }

      const readyKey = modelKey && this.cache.has(modelKey) ? modelKey : '';
      const clampedRefine = clampRefine(refinePlus);
      const sig = kind
        ? `${kind}|${tier}|${bladeColorHex || ''}|${clampedRefine}|${gemColorHex || ''}|${readyKey}`
        : '';
      if (sig === currentOffHandSig) return;
      currentOffHandSig = sig;
      offHandGlowEntry = mountWeaponInSocket(
        leftHandSocket,
        kind,
        tier,
        bladeColorHex,
        meshBuilder,
        clampedRefine,
        gemColorHex,
        readyKey,
        offHandGlowEntry,
        modelKey
      );
      rebuildActiveGlowList();
    };

    const setArmorPieces = (pieceMap = {}, proceduralBuilder = null, refineMap = {}) => {
      if (disposed) return;
      lastArmorArgs = [{ ...pieceMap }, proceduralBuilder, { ...refineMap }];
      pendingArmorKeys.clear();

      let changedAny = false;

      for (const [slot, specs] of Object.entries(HERO_SOCKET_CONFIG.armor)) {
        const raw = pieceMap[slot] || null;
        const pieceDef = raw && typeof raw === 'object' ? raw : null;
        const modelKey = resolveAttachmentKey(raw);
        const refinePlus = clampRefine(refineMap[slot]);

        if (modelKey && !this.cache.has(modelKey)) {
          pendingArmorKeys.add(modelKey);
          requestEquippedModel(modelKey);
        }
        const readyKey = modelKey && this.cache.has(modelKey) ? modelKey : '';
        const procSig = !readyKey && pieceDef?.visualMat ? `proc:${pieceDef.id}` : '';
        const sig = readyKey || procSig ? `${readyKey || procSig}|r${refinePlus}` : '';

        const prev = armorSlotsMounted.get(slot);
        if (prev && prev.sig === sig) continue;

        changedAny = true;

        if (prev) {
          if (prev.glowEntries) {
            for (let i = 0; i < prev.glowEntries.length; i++) {
              prev.glowEntries[i]?.vfx?.dispose?.();
            }
          }
          for (let i = 0; i < prev.nodes.length; i++) {
            const n = prev.nodes[i];
            disposeNodeResources(n);
            if (n.parent) n.parent.remove(n);
          }
        }

        const mountedNodes = [];
        const glowEntries = [];
        const finishKey = resolveFinishKey(readyKey || modelKey, pieceDef);

        if (readyKey) {
          for (let i = 0; i < specs.length; i++) {
            const sp = specs[i];
            const bone = findBone(sp.bone);
            if (!bone) continue;
            try {
              const needDoubleSide = sp.scale[0] < 0 || slot === 'chest' || slot === 'helmet';
              const rawPiece = buildAttachmentGLB(readyKey, refinePlus, needDoubleSide);
              if (!rawPiece) continue;
              const piece = autoFitArmorPieceMesh(rawPiece, slot, true);
              const g = makeGlowEntry(piece, refinePlus, null, finishKey);
              piece.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
              piece.rotation.set(sp.rot[0], sp.rot[1], sp.rot[2]);
              piece.scale.set(sp.scale[0], sp.scale[1], sp.scale[2]);
              bone.add(piece);
              mountedNodes.push(piece);
              if (g) glowEntries.push(g);
            } catch (err) {
              console.warn(`[ModelLoader] Error montando pieza "${readyKey}" en "${slot}":`, err);
            }
          }
        } else if (procSig && typeof proceduralBuilder === 'function') {
          for (let i = 0; i < specs.length; i++) {
            const sp = specs[i];
            const bone = findBone(sp.bone);
            if (!bone) continue;
            try {
              const rawPiece = prepareProceduralMesh(proceduralBuilder(slot, pieceDef), refinePlus);
              if (!rawPiece) continue;
              const piece = autoFitArmorPieceMesh(rawPiece, slot, false);
              const g = makeGlowEntry(piece, refinePlus, null, finishKey);
              piece.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
              piece.rotation.set(sp.rot[0], sp.rot[1], sp.rot[2]);
              piece.scale.set(sp.scale[0], sp.scale[1], sp.scale[2]);
              bone.add(piece);
              mountedNodes.push(piece);
              if (g) glowEntries.push(g);
            } catch (err) {
              console.warn(`[ModelLoader] Error montando pieza procedural en "${slot}":`, err);
            }
          }
        }

        armorSlotsMounted.set(slot, { sig, nodes: mountedNodes, glowEntries });
      }

      if (changedAny) {
        rebuildActiveGlowList();
      }
    };

    const unsubReady = this.onModelReady((loadedKey) => {
      if (disposed) return;
      if (pendingHeldKey === loadedKey && lastHeldArgs) {
        pendingHeldKey = null;
        currentHeldSig = '';
        setHeldItem(...lastHeldArgs);
      }
      if (pendingOffHandKey === loadedKey && lastOffHandArgs) {
        pendingOffHandKey = null;
        currentOffHandSig = '';
        setOffHandItem(...lastOffHandArgs);
      }
      if (pendingArmorKeys.has(loadedKey) && lastArmorArgs) {
        pendingArmorKeys.delete(loadedKey);
        setArmorPieces(...lastArmorArgs);
      }
    });

    // ---------------- ANIMACIONES ----------------
    let mixer = null;
    const actions = {};
    const directSlots = new Set();
    const uniqueActions = new Set();
    let activeAction = null;
    let activeName = '';
    let activeStaticHold = false;

    if (animations && animations.length > 0) {
      mixer = new THREE.AnimationMixer(clone);

      const bindAction = (slot, clip) => {
        if (!clip) return null;
        const act = mixer.clipAction(clip);
        actions[slot] = act;
        directSlots.add(slot);
        uniqueActions.add(act);
        if (ONE_SHOT_ACTIONS.has(slot)) {
          act.setLoop(THREE.LoopOnce, 1);
          act.clampWhenFinished = slot === 'death';
        } else {
          act.setLoop(THREE.LoopRepeat, Infinity);
        }
        return act;
      };

      for (const [slot, clip] of Object.entries(clipMap)) {
        bindAction(slot, clip);
      }

      if (!actions.walk && actions.run) actions.walk = actions.run;
      if (!actions.run && actions.walk) actions.run = actions.walk;
      if (!actions.walk && actions.idle) actions.walk = actions.idle;
      if (!actions.run && actions.idle) actions.run = actions.idle;

      actions.attack = actions.attack1 || actions.attackShield || actions.chop || actions.mine || null;
      actions.attack1 = actions.attack1 || actions.attack;
      actions.attack2 = actions.attack2 || actions.attack1;
      actions.attack3 = actions.attack3 || actions.attack2 || actions.attack1;
      actions.attackShield = actions.attackShield || actions.attack1;
      actions.mine = actions.mine || actions.attack1;
      actions.chop = actions.chop || actions.attack1;
      actions.block = actions.block || actions.idle;
      actions.cast = actions.cast || actions.aura || actions.attack3 || actions.attack1;
      actions.aura = actions.aura || actions.cast || actions.block || actions.idle;
      actions.hit = actions.hit || actions.block || actions.idle;
    }

    const getClipDuration = (name) => {
      const act = actions[name] || actions.idle;
      return act?.getClip?.()?.duration || 0.6;
    };

    const setAnimation = (name, force = false, options = {}) => {
      if (disposed || !mixer) return 0;
      const next = actions[name] || actions.idle;
      if (!next) return 0;

      const staticHold = Boolean(options.staticHold);
      const hasHoldTime = options.holdTime !== undefined && options.holdTime !== null;
      const holdTime = hasHoldTime ? Math.max(0, Number(options.holdTime) || 0) : 0;

      const rawScale =
        options.timeScale !== undefined
          ? options.timeScale
          : ACTION_DEFAULT_TIMESCALE[name] || 1.0;
      const targetScale = Math.max(0.05, Number(rawScale) || 1.0);

      const desiredLoop =
        options.loop !== undefined
          ? options.loop
          : ONE_SHOT_ACTIONS.has(name)
            ? THREE.LoopOnce
            : THREE.LoopRepeat;
      const desiredClamp =
        options.clampWhenFinished !== undefined
          ? options.clampWhenFinished
          : name === 'death';

      if (staticHold) {
        if (!force && activeName === name && activeStaticHold) {
          next.paused = true;
          return 0;
        }

        const fadeDur =
          options.fadeDuration !== undefined
            ? options.fadeDuration
            : ACTION_FADE_DURATION[name] !== undefined
              ? ACTION_FADE_DURATION[name]
              : 0.22;

        for (const act of uniqueActions) {
          if (act !== next && act !== activeAction && act.isRunning()) {
            act.stop();
          }
        }

        if (activeAction && activeAction !== next) {
          next.reset();
          next.enabled = true;
          next.time = holdTime;
          next.setEffectiveTimeScale(1);
          next.setEffectiveWeight(1);
          next.play();
          next.paused = true;
          activeAction.crossFadeTo(next, fadeDur, false);
        } else {
          if (force || !activeAction) {
            next.reset();
            next.time = holdTime;
          } else if (hasHoldTime) {
            next.time = holdTime;
          }
          next.enabled = true;
          next.setEffectiveTimeScale(1);
          next.setEffectiveWeight(1);
          next.play();
          next.paused = true;
        }

        activeAction = next;
        activeName = name;
        activeStaticHold = true;
        return 0;
      }

      if (!force && activeName === name && !activeStaticHold && next.isRunning()) {
        next.paused = false;
        next.setEffectiveTimeScale(targetScale);
        return getClipDuration(name) / targetScale;
      }

      next.setLoop(desiredLoop, desiredLoop === THREE.LoopOnce ? 1 : Infinity);
      next.clampWhenFinished = desiredClamp;

      const isWalkRunSwap =
        (activeName === 'walk' && name === 'run') || (activeName === 'run' && name === 'walk');
      const fadeDur =
        options.fadeDuration !== undefined
          ? options.fadeDuration
          : ACTION_FADE_DURATION[name] !== undefined
            ? ACTION_FADE_DURATION[name]
            : isWalkRunSwap
              ? 0.16
              : 0.14;

      for (const act of uniqueActions) {
        if (act !== next && act !== activeAction && act.isRunning()) {
          act.stop();
        }
      }

      if (activeAction && activeAction !== next) {
        next.enabled = true;
        next.paused = false;
        next.setEffectiveTimeScale(targetScale);
        next.setEffectiveWeight(1);
        if (isWalkRunSwap) {
          const prevDur = activeAction.getClip()?.duration || 0;
          const nextDur = next.getClip()?.duration || 0;
          if (prevDur > 0.0001 && nextDur > 0.0001) {
            next.time = ((activeAction.time % prevDur) / prevDur) * nextDur;
          } else {
            next.reset();
          }
        } else {
          next.reset();
        }
        next.play();
        activeAction.crossFadeTo(next, fadeDur, false);
      } else {
        next.reset();
        next.enabled = true;
        next.paused = false;
        next.setEffectiveTimeScale(targetScale);
        next.setEffectiveWeight(1);
        next.play();
      }

      activeAction = next;
      activeName = name;
      activeStaticHold = false;
      return getClipDuration(name) / targetScale;
    };

    const playAction = (name, options = {}) => setAnimation(name, true, options);

    // ---------------- TINTE DE DAÑO Y PULSO DE REFINADO MU (ZERO-GC) ----------------
    let lastTintHex = -1;
    let lastTintIntensity = -1;

    const setTint = (hexColor, intensity = 0) => {
      if (disposed) return;
      if (hexColor === lastTintHex && Math.abs(intensity - lastTintIntensity) < 0.005) return;
      lastTintHex = hexColor;
      lastTintIntensity = intensity;
      for (let i = 0; i < bodyMaterials.length; i++) {
        const m = bodyMaterials[i];
        if (m && m.emissive) {
          m.emissive.setHex(hexColor);
          m.emissiveIntensity = intensity;
        }
      }
    };

    const updateAttachmentGlows = (dt, timeSec, camera = null) => {
      for (let gIdx = 0; gIdx < activeGlowEntries.length; gIdx++) {
        const g = activeGlowEntries[gIdx];
        const mats = g.materials;
        if (mats && mats.length > 0) {
          const wave = 0.5 + 0.5 * Math.sin(timeSec * g.speed);
          const intensity = g.base + wave * g.amp;
          if (g.cB) {
            g.colorObj.copy(g.cA).lerp(g.cB, wave * (g.mixStrength || 0.45));
          }
          for (let i = 0; i < mats.length; i++) {
            const m = mats[i];
            if (g.cB) m.emissive.copy(g.colorObj);
            m.emissiveIntensity = intensity;
          }
        }
        if (g.vfx) {
          g.vfx.update(dt, timeSec, camera);
        }
      }
    };

    const setRefineGlow = () => {
      if (lastTintIntensity > 0 && REFINE_HEX_SET.has(lastTintHex)) {
        setTint(0x000000, 0);
      }
    };

    if (actions.idle) setAnimation('idle', true);

    return {
      isGLB: true,
      root: wrapper,
      handSocket,
      leftHandSocket,
      mixer,
      actions,
      setAnimation,
      playAction,
      hasAnimation: (name) => directSlots.has(name),
      getClipDuration,
      getActiveAnimation: () => activeName,
      getAnimationMap: () => ({
        rawClips: animations.map((c) => c.name),
        mapped: Object.fromEntries(
          Object.entries(clipMap).map(([k, v]) => [k, v ? v.name : null])
        ),
        unmapped: unmappedClips
      }),
      setHeldItem,
      setOffHandItem,
      setArmorPieces,
      setTint,
      setRefineGlow,
      update(dt, camera = null) {
        if (disposed) return;
        const safeDt = Math.min(0.05, Math.max(0, dt || 0));
        if (mixer) {
          mixer.update(safeDt);
        }
        if (activeGlowEntries.length > 0) {
          glowClock += safeDt;
          updateAttachmentGlows(safeDt, glowClock, camera);
        }
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        unsubReady();
        pendingHeldKey = null;
        pendingOffHandKey = null;
        pendingArmorKeys.clear();
        forcedRetryOnce.clear();
        for (let i = 0; i < activeGlowEntries.length; i++) {
          activeGlowEntries[i]?.vfx?.dispose?.();
        }
        heldGlowEntry = null;
        offHandGlowEntry = null;
        activeGlowEntries = [];
        if (mixer) {
          mixer.stopAllAction();
          mixer.uncacheRoot(clone);
        }
        for (const sock of [handSocket, leftHandSocket]) {
          if (!sock) continue;
          while (sock.children.length > 0) {
            const old = sock.children[0];
            disposeNodeResources(old);
            sock.remove(old);
          }
        }
        for (const slotData of armorSlotsMounted.values()) {
          for (let i = 0; i < slotData.nodes.length; i++) {
            const n = slotData.nodes[i];
            disposeNodeResources(n);
            if (n.parent) n.parent.remove(n);
          }
        }
        armorSlotsMounted.clear();
        disposeNodeResources(wrapper);
      }
    };
  }
}

export const modelLoader = new ModelLoaderManager();

if (typeof window !== 'undefined') {
  window.checkModels = () => modelLoader.getDiagnostics();
}
