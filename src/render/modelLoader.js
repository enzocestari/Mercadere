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

export { registerArmorSetModels };

/**
 * Registro de modelos .glb exportados desde Meshy.ai y Blender.
 * Coloca cada .glb en ./assets/models/ y cambia enabled a true para activarlo.
 */
export const MODEL_MANIFEST = {
  // Personaje principal (Rigged + Idle / Walk / Run / Attack)
  hero: {
    url: './assets/models/hero_base.glb',
    enabled: true,
    targetHeight: HERO_BODY_PROPORTIONS.targetHeight,
    bodyProportions: HERO_BODY_PROPORTIONS,
    yOffset: 0,
    rotY: 0
  },

  // Set 1: Guardia de la Llanura (único set activo con 7 piezas 3D GLB)
  gl_helmet: {
    url: './assets/models/sets/guardia_llanura/helmet.glb',
    enabled: true,
    isAttachment: true
  },
  gl_chest: {
    url: './assets/models/sets/guardia_llanura/chestplate.glb',
    enabled: true,
    isAttachment: true
  },
  gl_gauntlets: {
    url: './assets/models/sets/guardia_llanura/gauntlet.glb',
    enabled: true,
    isAttachment: true
  },
  gl_legs: {
    url: './assets/models/sets/guardia_llanura/leg_armor.glb',
    enabled: true,
    isAttachment: true
  },
  gl_boots: {
    url: './assets/models/sets/guardia_llanura/boot.glb',
    enabled: true,
    isAttachment: true
  },
  gl_shield: {
    url: './assets/models/sets/guardia_llanura/shield.glb',
    enabled: true,
    isAttachment: true
  },
  gl_mace: {
    url: './assets/models/sets/guardia_llanura/mace.glb',
    enabled: true,
    isAttachment: true
  },

  // Herramientas y Props 3D generados en Blender (.glb)
  tool_pickaxe_t1: {
    url: './assets/models/props/pico_primitivo.glb',
    enabled: true,
    isAttachment: true
  },
  prop_madera: {
    url: './assets/models/props/madera.glb',
    enabled: true,
    isProp: true,
    targetHeight: 11.5,
    yOffset: 0,
    rotY: 0
  },

  // Monstruos Finales / Jefes de Isla (.glb de Meshy.ai — activar enabled: true al subirlos)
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

  // Enemigos comunes opcionales (.glb)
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

/**
 * Parámetros de locomoción calibrados para un guerrero compacto y ágil:
 * - Arranque rápido desde quieto, paso firme al caminar y zancada enérgica al correr.
 */
export const HERO_ANIM_CONFIG = {
  IDLE_DEADZONE: 0.06,
  WALK_TO_RUN: 0.52,
  RUN_TO_WALK: 0.44,
  WALK_TIMESCALE_MIN: 0.62,
  WALK_TIMESCALE_MAX: 1.12,
  RUN_TIMESCALE_MIN: 0.96,
  RUN_TIMESCALE_MAX: 1.18,
  ATTACK_TIMESCALE: 1.05
};

const BONE_FALLBACKS = {
  Spine1: ['Spine1', 'Spine2', 'Spine01', 'Spine', 'Chest'],
  Head: ['Head', 'HeadTop_End'],
  RightForeArm: ['RightForeArm', 'RightArm'],
  LeftForeArm: ['LeftForeArm', 'LeftArm'],
  RightUpLeg: ['RightUpLeg'],
  LeftUpLeg: ['LeftUpLeg'],
  RightLeg: ['RightLeg'],
  LeftLeg: ['LeftLeg']
};

const REFINE_COLORS = [0, 0xd97706, 0xf59e0b, 0xfacc15, 0x38bdf8, 0xa855f7];
const REFINE_INTENSITY = [0, 0.22, 0.42, 0.65, 0.88, 1.1];

function resolveAttachmentKey(pieceOrKey) {
  if (!pieceOrKey) return null;
  if (typeof pieceOrKey === 'string') {
    return MODEL_MANIFEST[pieceOrKey] ? pieceOrKey : null;
  }
  if (pieceOrKey.modelKey && MODEL_MANIFEST[pieceOrKey.modelKey]) {
    return pieceOrKey.modelKey;
  }
  if (pieceOrKey.id && MODEL_MANIFEST[pieceOrKey.id]?.isAttachment) {
    return pieceOrKey.id;
  }
  return null;
}

/**
 * Sincroniza arma/herramienta en mano derecha y piezas de armadura 3D usando la misma lógica
 * tanto en el mundo 3D como en el visor 3D del inventario.
 */
export function syncHeroVisualEquipment(
  heroRig,
  stateObj,
  stats,
  createHeldItemMesh3D,
  isBuildMode = false,
  createProceduralArmorPiece3D = null
) {
  if (!heroRig) return;

  if (heroRig.setHeldItem) {
    let heldKind = null;
    let heldTier = 1;
    let heldColor = null;
    let heldModelKey = null;
    const activeHand = stateObj.equipment?.activeHand || 'none';

    if (activeHand === 'none') {
      heldKind = null;
    } else if (isBuildMode && (stateObj.tools?.hammer || 0) > 0) {
      heldKind = 'hammer';
      heldTier = stateObj.tools.hammer;
    } else if (activeHand === 'weapon') {
      if (stateObj.equipment?.weapon && stateObj.equipment.weapon !== 'none' && stats.weapon) {
        heldKind = stats.weapon.weaponShape || 'mace';
        heldTier = Math.max(1, stats.weapon.tier || 1);
        heldColor = stats.weapon.bladeColor || null;
        heldModelKey = resolveAttachmentKey(stats.weapon);
      }
    } else if ((stateObj.tools?.[activeHand] || 0) > 0) {
      heldKind = activeHand;
      heldTier = stateObj.tools[activeHand];
      if (activeHand === 'pickaxe') {
        heldModelKey = 'tool_pickaxe_t1';
      }
    }

    const isWeapon = activeHand === 'weapon';
    const heldRefine = isWeapon ? (stats.weaponRefinePlus || 0) : Math.max(0, heldTier - 1);
    const heldGemHex = isWeapon ? (stats.weaponGem?.hex || null) : null;
    heroRig.setHeldItem(heldKind, heldTier, heldColor, createHeldItemMesh3D, heldRefine, heldGemHex, heldModelKey);
  }

  if (heroRig.setArmorPieces) {
    heroRig.setArmorPieces(
      {
        helmet: stats.helmet && stats.helmet.id !== 'none' ? stats.helmet : null,
        chest: stats.armor && stats.armor.id !== 'none' ? stats.armor : null,
        gauntlets: stats.gauntlets && stats.gauntlets.id !== 'none' ? stats.gauntlets : null,
        legs: stats.legs && stats.legs.id !== 'none' ? stats.legs : null,
        boots: stats.boots && stats.boots.id !== 'none' ? stats.boots : null,
        shield: stats.shield && stats.shield.id !== 'none' ? stats.shield : null
      },
      createProceduralArmorPiece3D
    );
  }
}

class ModelLoaderManager {
  constructor() {
    this.loader = new GLTFLoader();
    this.cache = new Map();
    this.loading = new Map();
    this.listeners = new Set();
  }

  onModelReady(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  preloadEnabled() {
    const promises = [];
    for (const [key, cfg] of Object.entries(MODEL_MANIFEST)) {
      if (cfg.enabled) {
        promises.push(this.load(key));
      }
    }
    return Promise.all(promises);
  }

  load(key) {
    const cfg = MODEL_MANIFEST[key];
    if (!cfg || !cfg.enabled) return Promise.resolve(null);
    if (this.cache.has(key)) return Promise.resolve(this.cache.get(key));
    if (this.loading.has(key)) return this.loading.get(key);

    const promise = new Promise((resolve) => {
      this.loader.load(
        cfg.url,
        (gltf) => {
          const root = gltf.scene;
          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          box.getSize(size);
          const scale = size.y > 0.001 ? (cfg.targetHeight || 50) / size.y : 1;

          const entry = {
            gltf,
            scale,
            minY: box.min.y * scale,
            cfg
          };
          this.cache.set(key, entry);
          this.loading.delete(key);
          for (const cb of this.listeners) cb(key);
          resolve(entry);
        },
        undefined,
        (err) => {
          console.warn(`[ModelLoader] No se pudo cargar ${cfg.url}, usando fallback 3D.`, err?.message || err);
          this.loading.delete(key);
          resolve(null);
        }
      );
    });

    this.loading.set(key, promise);
    return promise;
  }

  hasReadyModel(key) {
    return this.cache.has(key);
  }

  createInstance(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;

    const { gltf, scale, minY, cfg } = entry;
    const clone = SkeletonUtils.clone(gltf.scene);

    // Aplicar proporciones corporales ("petizo y morrudo") cuando corresponde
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

    const materials = [];
    clone.traverse((child) => {
      if (child.isSkinnedMesh) {
        child.frustumCulled = false;
      }
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          child.material = Array.isArray(child.material)
            ? child.material.map((m) => m.clone())
            : child.material.clone();
          if (Array.isArray(child.material)) materials.push(...child.material);
          else materials.push(child.material);
        }
      }
    });

    const wrapper = new THREE.Group();
    wrapper.add(clone);

    const normalizeBoneKey = (s) =>
      String(s || '')
        .toLowerCase()
        .replace(/^mixamorig[:_]?/, '')
        .replace(/[^a-z0-9]/g, '');

    const boneByName = new Map();
    clone.traverse((child) => {
      if (child.isBone && child.name) {
        boneByName.set(child.name, child);
        boneByName.set(normalizeBoneKey(child.name), child);
      }
    });

    const findBone = (...names) => {
      for (const n of names) {
        const candidates = BONE_FALLBACKS[n] || [n];
        for (const cand of candidates) {
          if (boneByName.has(cand)) return boneByName.get(cand);
          const norm = normalizeBoneKey(cand);
          if (boneByName.has(norm)) return boneByName.get(norm);
        }
      }
      return null;
    };

    const rhSpec = HERO_SOCKET_CONFIG.rightHand;
    const rightHandBone = findBone(rhSpec.bone, 'mixamorigRightHand', 'RightHand');

    let handSocket = null;
    let currentHeldSig = '';
    if (rightHandBone) {
      wrapper.updateMatrixWorld(true);
      const boneWorldScale = new THREE.Vector3();
      rightHandBone.getWorldScale(boneWorldScale);
      const invX = 1 / Math.max(0.0001, boneWorldScale.x);
      const invY = 1 / Math.max(0.0001, boneWorldScale.y);
      const invZ = 1 / Math.max(0.0001, boneWorldScale.z);

      handSocket = new THREE.Group();
      handSocket.name = 'RightHandSocket';
      // Compensación por eje para que las armas/herramientas no se deformen por la silueta morruda
      handSocket.scale.set(invX * rhSpec.scale, invY * rhSpec.scale, invZ * rhSpec.scale);
      handSocket.position.set(
        rhSpec.pos[0] * invX,
        rhSpec.pos[1] * invY,
        rhSpec.pos[2] * invZ
      );
      handSocket.rotation.set(rhSpec.rot[0], rhSpec.rot[1], rhSpec.rot[2]);
      rightHandBone.add(handSocket);
    }

    const buildAttachmentGLB = (modelKey, refinePlus = 0, doubleSide = false) => {
      const attEntry = this.cache.get(modelKey);
      if (!attEntry) return null;
      const attClone = attEntry.gltf.scene.clone(true);
      const rIdx = Math.max(0, Math.min(5, refinePlus | 0));
      enhanceEquipmentMaterials(attClone, {
        doubleSide,
        metalBoost: 0.1,
        emissiveHex: rIdx > 0 ? REFINE_COLORS[rIdx] : 0,
        emissiveIntensity: rIdx > 0 ? REFINE_INTENSITY[rIdx] : 0
      });
      return attClone;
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
      if (!handSocket) return;
      if (modelKey && !this.cache.has(modelKey)) {
        this.load(modelKey);
      }
      const readyKey = modelKey && this.cache.has(modelKey) ? modelKey : '';
      const sig = kind ? `${kind}|${tier}|${bladeColorHex || ''}|${refinePlus}|${gemColorHex || ''}|${readyKey}` : '';
      if (sig === currentHeldSig) return;
      currentHeldSig = sig;

      while (handSocket.children.length > 0) {
        handSocket.remove(handSocket.children[0]);
      }
      if (!kind) {
        handSocket.visible = false;
        return;
      }

      if (readyKey) {
        const glbMesh = buildAttachmentGLB(readyKey, refinePlus, false);
        if (glbMesh) {
          const fitted = autoFitWeaponMesh(glbMesh, kind, true);
          handSocket.add(fitted);
          handSocket.visible = true;
          return;
        }
      }

      if (typeof meshBuilder !== 'function') {
        handSocket.visible = false;
        return;
      }
      const mesh = meshBuilder(kind, tier, bladeColorHex, refinePlus, gemColorHex);
      if (mesh) {
        const fitted = autoFitWeaponMesh(mesh, kind, false);
        handSocket.add(fitted);
        handSocket.visible = true;
      } else {
        handSocket.visible = false;
      }
    };

    const armorSlotsMounted = new Map();
    const setArmorPieces = (pieceMap = {}, proceduralBuilder = null) => {
      for (const [slot, specs] of Object.entries(HERO_SOCKET_CONFIG.armor)) {
        const raw = pieceMap[slot] || null;
        const pieceDef = raw && typeof raw === 'object' ? raw : null;
        const modelKey = resolveAttachmentKey(raw);

        if (modelKey && !this.cache.has(modelKey)) {
          this.load(modelKey);
        }
        const readyKey = modelKey && this.cache.has(modelKey) ? modelKey : '';
        const procSig = !readyKey && pieceDef?.visualMat ? `proc:${pieceDef.id}` : '';
        const sig = readyKey || procSig;

        const prev = armorSlotsMounted.get(slot);
        if (prev && prev.sig === sig) continue;

        if (prev) {
          for (const n of prev.nodes) {
            if (n.parent) n.parent.remove(n);
          }
        }

        const mountedNodes = [];
        if (readyKey) {
          for (const sp of specs) {
            const bone = findBone(sp.bone);
            if (!bone) continue;
            const needDoubleSide = sp.scale[0] < 0 || slot === 'chest' || slot === 'helmet';
            const rawPiece = buildAttachmentGLB(readyKey, 0, needDoubleSide);
            if (!rawPiece) continue;
            const piece = autoFitArmorPieceMesh(rawPiece, slot, true);
            piece.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
            piece.rotation.set(sp.rot[0], sp.rot[1], sp.rot[2]);
            piece.scale.set(sp.scale[0], sp.scale[1], sp.scale[2]);
            bone.add(piece);
            mountedNodes.push(piece);
          }
        } else if (procSig && typeof proceduralBuilder === 'function') {
          for (const sp of specs) {
            const bone = findBone(sp.bone);
            if (!bone) continue;
            const rawPiece = proceduralBuilder(slot, pieceDef);
            if (!rawPiece) continue;
            const piece = autoFitArmorPieceMesh(rawPiece, slot, false);
            piece.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
            piece.rotation.set(sp.rot[0], sp.rot[1], sp.rot[2]);
            piece.scale.set(sp.scale[0], sp.scale[1], sp.scale[2]);
            bone.add(piece);
            mountedNodes.push(piece);
          }
        }

        armorSlotsMounted.set(slot, { sig, nodes: mountedNodes });
      }
    };

    let mixer = null;
    const actions = {};
    let activeAction = null;
    let activeName = '';

    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(clone);
      const mapClip = (regex, fallbackIdx = null) => {
        const clip =
          gltf.animations.find((c) => regex.test(c.name)) ||
          (fallbackIdx !== null ? gltf.animations[fallbackIdx] : null);
        return clip ? mixer.clipAction(clip) : null;
      };
      actions.idle = mapClip(/idle|stand|breath|wait/i, 0);
      actions.walk = mapClip(/walk/i, null);
      actions.run = mapClip(/run|sprint|jog/i, null);
      if (!actions.walk && actions.run) actions.walk = actions.run;
      if (!actions.run && actions.walk) actions.run = actions.walk;
      actions.attack = mapClip(/slash|attack|hit|swing|punch|strike|chop/i, null);
      actions.death = mapClip(/death|die|fall|defeat/i, null);

      if (actions.attack) {
        actions.attack.setLoop(THREE.LoopOnce, 1);
        actions.attack.clampWhenFinished = false;
        actions.attack.timeScale = HERO_ANIM_CONFIG.ATTACK_TIMESCALE;
      }
      if (actions.death) {
        actions.death.setLoop(THREE.LoopOnce, 1);
        actions.death.clampWhenFinished = true;
      }
    }

    const setAnimation = (name, force = false, options = {}) => {
      if (!mixer) return;
      const next = actions[name] || actions.idle;
      if (!next) return;

      const targetScale =
        options.timeScale !== undefined
          ? options.timeScale
          : name === 'attack'
            ? HERO_ANIM_CONFIG.ATTACK_TIMESCALE
            : 1.0;

      if (!force && activeName === name && next.isRunning()) {
        next.setEffectiveTimeScale(targetScale);
        return;
      }

      const isWalkRunSwap =
        (activeName === 'walk' && name === 'run') || (activeName === 'run' && name === 'walk');
      const fadeDur =
        options.fadeDuration !== undefined
          ? options.fadeDuration
          : name === 'attack'
            ? 0.06
            : isWalkRunSwap
              ? 0.16
              : 0.14;

      if (activeAction && activeAction !== next) {
        next.enabled = true;
        next.setEffectiveTimeScale(targetScale);
        next.setEffectiveWeight(1);
        if (isWalkRunSwap) {
          const prevDur = activeAction.getClip()?.duration || 1;
          const nextDur = next.getClip()?.duration || 1;
          next.time = ((activeAction.time % prevDur) / prevDur) * nextDur;
        } else {
          next.reset();
        }
        next.play();
        activeAction.crossFadeTo(next, fadeDur, false);
      } else {
        next.reset();
        next.enabled = true;
        next.setEffectiveTimeScale(targetScale);
        next.setEffectiveWeight(1);
        next.play();
      }

      activeAction = next;
      activeName = name;
    };

    const setTint = (hexColor, intensity = 0) => {
      for (let i = 0; i < materials.length; i++) {
        const m = materials[i];
        if (m && m.emissive) {
          m.emissive.setHex(hexColor);
          m.emissiveIntensity = intensity;
        }
      }
    };

    const setRefineGlow = (refineLevel = 0, timeSec = 0) => {
      if (refineLevel < 5) return;
      const pulse = 0.25 + Math.sin(timeSec * 4.5) * 0.12;
      const color = refineLevel >= 9 ? 0x38bdf8 : refineLevel >= 7 ? 0xfacc15 : 0xf59e0b;
      const power = refineLevel >= 9 ? 0.55 + pulse : refineLevel >= 7 ? 0.35 + pulse * 0.8 : 0.16;
      setTint(color, power);
    };

    if (actions.idle) setAnimation('idle');

    return {
      isGLB: true,
      root: wrapper,
      handSocket,
      mixer,
      actions,
      setAnimation,
      setHeldItem,
      setArmorPieces,
      setTint,
      setRefineGlow,
      update(dt) {
        if (mixer) mixer.update(dt);
      }
    };
  }
}

export const modelLoader = new ModelLoaderManager();
