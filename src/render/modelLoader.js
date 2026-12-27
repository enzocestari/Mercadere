import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

/**
 * Registro de modelos .glb exportados desde Meshy.ai.
 * Coloca cada .glb en ./assets/models/ y cambia enabled a true para activarlo.
 */
export const MODEL_MANIFEST = {
  // Personaje principal (Rigged + Animaciones Idle_9 / Running / Walking / Right_Hand_Sword_Slash)
  hero: {
    url: './assets/models/hero_base.glb',
    enabled: true,
    targetHeight: 61.6,
    yOffset: 0,
    rotY: 0
  },

  // Set 1: Guardia de la Llanura (7 piezas 3D GLB optimizadas)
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

  // Enemigos (Rigged + Animaciones)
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
    targetHeight: 74,
    yOffset: 0,
    rotY: 0
  },

  // Construcciones y estaciones (Modelos estáticos .glb de Meshy.ai)
  market_stall: {
    url: './assets/models/market_stall.glb',
    enabled: false,
    targetHeight: 46,
    yOffset: 0,
    rotY: 0
  },
  artisan_forge: {
    url: './assets/models/artisan_forge.glb',
    enabled: false,
    targetHeight: 50,
    yOffset: 0,
    rotY: 0
  },
  stone_warehouse: {
    url: './assets/models/stone_warehouse.glb',
    enabled: false,
    targetHeight: 54,
    yOffset: 0,
    rotY: 0
  },
  watchtower: {
    url: './assets/models/watchtower.glb',
    enabled: false,
    targetHeight: 82,
    yOffset: 0,
    rotY: 0
  },
  healing_shrine: {
    url: './assets/models/healing_shrine.glb',
    enabled: false,
    targetHeight: 52,
    yOffset: 0,
    rotY: 0
  },
  lumber_camp: {
    url: './assets/models/lumber_camp.glb',
    enabled: false,
    targetHeight: 44,
    yOffset: 0,
    rotY: 0
  },
  bronze_brazier: {
    url: './assets/models/bronze_brazier.glb',
    enabled: false,
    targetHeight: 38,
    yOffset: 0,
    rotY: 0
  },
  workbench: {
    url: './assets/models/workbench.glb',
    enabled: false,
    targetHeight: 34,
    yOffset: 0,
    rotY: 0
  },
  furnace: {
    url: './assets/models/stone_furnace.glb',
    enabled: false,
    targetHeight: 46,
    yOffset: 0,
    rotY: 0
  },
  storage_chest: {
    url: './assets/models/storage_chest.glb',
    enabled: false,
    targetHeight: 26,
    yOffset: 0,
    rotY: 0
  },
  refuge_house: {
    url: './assets/models/refuge_house.glb',
    enabled: false,
    targetHeight: 62,
    yOffset: 0,
    rotY: 0
  },
  alchemy_tower: {
    url: './assets/models/alchemy_tower.glb',
    enabled: false,
    targetHeight: 74,
    yOffset: 0,
    rotY: 0
  },
  private_shipyard: {
    url: './assets/models/private_shipyard.glb',
    enabled: false,
    targetHeight: 56,
    yOffset: 0,
    rotY: 0
  },
  treasure_vault: {
    url: './assets/models/treasure_vault.glb',
    enabled: false,
    targetHeight: 58,
    yOffset: 0,
    rotY: 0
  },
  hephaestus_anvil: {
    url: './assets/models/hephaestus_anvil.glb',
    enabled: false,
    targetHeight: 46,
    yOffset: 0,
    rotY: 0
  }
};

/**
 * Configuración única y compartida de sockets 3D del héroe (mundo 3D + visor 3D del inventario).
 * - rightHand: posición/escala en unidades de mundo (compensadas por invScale del hueso) y rotación Euler XYZ.
 *   En Mixamo RightHand (Idle_9): +X=adelante, +Y=abajo, +Z=hacia adentro (palma).
 *   rot = [-1.57, 0.43, -1.35] proyecta la hoja/cabeza hacia adelante (+0.89), levemente elevada (+24°)
 *   y con despeje natural (~13° afuera de la túnica/pierna), manteniendo el filo en el plano vertical de corte.
 * - armor: posiciones/rotaciones/escalas en espacio local del hueso (metros del héroe 1.80m).
 */
export const HERO_SOCKET_CONFIG = {
  rightHand: {
    bone: 'mixamorig:RightHand',
    pos: [0.8, 2.5, -0.3],
    rot: [-1.57, 0.43, -1.35],
    scale: 1.08,
    glbWeapon: {
      pos: [0, 8.0, 0],
      rot: [0, 0, 0],
      scale: 21
    }
  },
  armor: {
    helmet: [
      { bone: 'Head', pos: [0, 0.105, 0.015], rot: [0, 0, 0], scale: [0.34, 0.32, 0.34] }
    ],
    chest: [
      { bone: 'Spine1', pos: [0, 0.055, 0.032], rot: [0, 0, 0], scale: [0.84, 0.72, 0.94] }
    ],
    gauntlets: [
      { bone: 'RightForeArm', pos: [0, 0.145, 0], rot: [0, 0, 0], scale: [0.44, 0.36, 0.44] },
      { bone: 'LeftForeArm', pos: [0, 0.145, 0], rot: [0, 0, 0], scale: [-0.44, 0.36, 0.44] }
    ],
    legs: [
      { bone: 'RightUpLeg', pos: [0, 0.27, 0.02], rot: [0, 0, Math.PI], scale: [0.58, 0.48, 0.58] },
      { bone: 'LeftUpLeg', pos: [0, 0.27, 0.02], rot: [0, 0, Math.PI], scale: [-0.58, 0.48, 0.58] }
    ],
    boots: [
      { bone: 'RightLeg', pos: [0, 0.25, 0.035], rot: [0, 0, Math.PI], scale: [0.46, 0.44, 0.48] },
      { bone: 'LeftLeg', pos: [0, 0.25, 0.035], rot: [0, 0, Math.PI], scale: [-0.46, 0.44, 0.48] }
    ],
    shield: [
      { bone: 'LeftForeArm', pos: [-0.09, 0.14, 0.07], rot: [0.04, -0.25, -0.10], scale: [0.68, 0.68, 0.68] }
    ]
  }
};

export const HERO_ANIM_CONFIG = {
  IDLE_DEADZONE: 0.08,
  WALK_TO_RUN: 0.60,
  RUN_TO_WALK: 0.54,
  WALK_TIMESCALE_MIN: 0.45,
  WALK_TIMESCALE_MAX: 1.00,
  RUN_TIMESCALE_MIN: 0.86,
  RUN_TIMESCALE_MAX: 1.02,
  ATTACK_TIMESCALE: 0.90
};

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
        heldKind = 'sword';
        heldTier = Math.max(1, stats.weapon.tier || 1);
        heldColor = stats.weapon.bladeColor || null;
        heldModelKey = stats.weapon.modelKey || null;
      }
    } else if ((stateObj.tools?.[activeHand] || 0) > 0) {
      heldKind = activeHand;
      heldTier = stateObj.tools[activeHand];
    }

    const heldRefine = heldKind === 'sword' ? (stats.weaponRefinePlus || 0) : Math.max(0, heldTier - 1);
    const heldGemHex = heldKind === 'sword' ? (stats.weaponGem?.hex || null) : null;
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
    for (const [key, cfg] of Object.entries(MODEL_MANIFEST)) {
      if (cfg.enabled) {
        this.load(key);
      }
    }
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
          // Normalizar escala y pivote al suelo (y = 0) automáticamente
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
          console.warn(`[ModelLoader] No se pudo cargar ${cfg.url}, usando 3D procedural.`, err?.message || err);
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
    clone.scale.setScalar(scale);
    clone.position.y = -minY + (cfg.yOffset || 0);
    clone.rotation.y = cfg.rotY || 0;

    const materials = [];
    clone.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          // Clonar material para hit-flash y brillo independiente por instancia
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

    // Mapa normalizado de huesos Mixamo (Three.js GLTFLoader quita ':' -> 'mixamorigRightHand')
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
        if (boneByName.has(n)) return boneByName.get(n);
        const norm = normalizeBoneKey(n);
        if (boneByName.has(norm)) return boneByName.get(norm);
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
      const avgBoneScale = Math.max(0.0001, (boneWorldScale.x + boneWorldScale.y + boneWorldScale.z) / 3);
      const invScale = 1 / avgBoneScale;

      handSocket = new THREE.Group();
      handSocket.name = 'RightHandSocket';
      handSocket.scale.setScalar(invScale * rhSpec.scale);
      handSocket.position.set(
        rhSpec.pos[0] * invScale,
        rhSpec.pos[1] * invScale,
        rhSpec.pos[2] * invScale
      );
      handSocket.rotation.set(rhSpec.rot[0], rhSpec.rot[1], rhSpec.rot[2]);
      rightHandBone.add(handSocket);
    }

    // Helper para clonar un GLB de pieza de armadura/arma (altura normalizada 1.0)
    const buildAttachmentGLB = (modelKey, refinePlus = 0, gemColorHex = null) => {
      const attEntry = this.cache.get(modelKey);
      if (!attEntry) return null;
      const attClone = attEntry.gltf.scene.clone(true);
      const refineColors = [0, 0xd97706, 0xf59e0b, 0xfacc15, 0x38bdf8, 0xa855f7];
      const refineIntensity = [0, 0.22, 0.42, 0.65, 0.88, 1.1];
      const rIdx = Math.max(0, Math.min(5, refinePlus | 0));
      attClone.traverse((ch) => {
        if (ch.isMesh) {
          ch.castShadow = true;
          ch.receiveShadow = true;
          if (ch.material && (rIdx > 0 || gemColorHex)) {
            const cloneMat = (m) => {
              const mc = m.clone();
              if (mc.emissive && rIdx > 0) {
                mc.emissive.setHex(refineColors[rIdx]);
                mc.emissiveIntensity = refineIntensity[rIdx];
              }
              return mc;
            };
            ch.material = Array.isArray(ch.material) ? ch.material.map(cloneMat) : cloneMat(ch.material);
          }
        }
      });
      return attClone;
    };

    const setHeldItem = (kind, tier = 1, bladeColorHex = null, meshBuilder = null, refinePlus = 0, gemColorHex = null, modelKey = null) => {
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
        const glbMesh = buildAttachmentGLB(readyKey, refinePlus, gemColorHex);
        if (glbMesh) {
          const gw = rhSpec.glbWeapon;
          glbMesh.scale.setScalar(gw.scale);
          glbMesh.position.set(gw.pos[0], gw.pos[1], gw.pos[2]);
          glbMesh.rotation.set(gw.rot[0], gw.rot[1], gw.rot[2]);
          handSocket.add(glbMesh);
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
        handSocket.add(mesh);
        handSocket.visible = true;
      } else {
        handSocket.visible = false;
      }
    };

    const armorSlotsMounted = new Map(); // slot -> { sig, nodes: [] }
    const setArmorPieces = (pieceMap = {}, proceduralBuilder = null) => {
      for (const [slot, specs] of Object.entries(HERO_SOCKET_CONFIG.armor)) {
        const raw = pieceMap[slot] || null;
        const pieceDef = raw && typeof raw === 'object' ? raw : null;
        const modelKey = typeof raw === 'string' ? raw : (pieceDef?.modelKey || null);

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
            const piece = buildAttachmentGLB(readyKey, 0, null);
            if (!piece) continue;
            piece.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
            piece.rotation.set(sp.rot[0], sp.rot[1], sp.rot[2]);
            piece.scale.set(sp.scale[0], sp.scale[1], sp.scale[2]);
            if (sp.scale[0] < 0) {
              piece.traverse((ch) => {
                if (ch.isMesh && ch.material) {
                  const fixSide = (m) => {
                    const mc = m.clone();
                    mc.side = THREE.DoubleSide;
                    return mc;
                  };
                  ch.material = Array.isArray(ch.material) ? ch.material.map(fixSide) : fixSide(ch.material);
                }
              });
            }
            bone.add(piece);
            mountedNodes.push(piece);
          }
        } else if (procSig && typeof proceduralBuilder === 'function') {
          for (const sp of specs) {
            const bone = findBone(sp.bone);
            if (!bone) continue;
            const piece = proceduralBuilder(slot, pieceDef);
            if (!piece) continue;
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
        const clip = gltf.animations.find((c) => regex.test(c.name)) || (fallbackIdx !== null ? gltf.animations[fallbackIdx] : null);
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
            ? 0.08
            : isWalkRunSwap
              ? 0.22
              : 0.18;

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

    // Brillo progresivo para equipo refinado (+5 a +9)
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
