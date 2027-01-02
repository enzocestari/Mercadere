// ============================================================================
// Mercadere — Visor 3D Interactivo del Héroe (v4.1 — Reflejo Metálico PBR + Bajo VRAM)
// ============================================================================
// - Integra mapa de entorno HDR de estudio (createMetallicEnvMap) para reflejos
//   reales en hierro, acero, bronce, oro y mitril al girar el personaje.
// - Bajo consumo VRAM para convivir con el mapa 3D en celular y Spck WebView.
// ============================================================================

import * as THREE from 'three';
import { state, getPlayerStats } from '../core/state.js';
import { bus } from '../core/eventBus.js';
import {
  modelLoader,
  syncHeroVisualEquipment,
  createMetallicEnvMap,
  HERO_ANIM_CONFIG
} from './modelLoader.js';
import { createHeldItemMesh3D, createProceduralArmorPiece3D } from './meshes3d.js';
import { createHeroRefineVfx } from './refineVfx.js';

function getRefineAtmosphereConfig(maxPlus) {
  const p = Math.max(0, Math.floor(Number(maxPlus) || 0));
  if (p >= 12) {
    return {
      tier: 6,
      ringHex: 0xff2238,
      emissiveHex: 0xff1e38,
      lightHex: 0xff3b52,
      ringEmissive: 0.48,
      lightIntensity: 0.72,
      showAura: true
    };
  }
  if (p >= 10) {
    return {
      tier: 5,
      ringHex: 0xf43f5e,
      emissiveHex: 0xe11d48,
      lightHex: 0xff5268,
      ringEmissive: 0.38,
      lightIntensity: 0.56,
      showAura: true
    };
  }
  if (p >= 9) {
    return {
      tier: 4,
      ringHex: 0x9be7ff,
      emissiveHex: 0x67d5f7,
      lightHex: 0x8be2ff,
      ringEmissive: 0.3,
      lightIntensity: 0.44,
      showAura: true
    };
  }
  if (p >= 7) {
    return {
      tier: 3,
      ringHex: 0xf7d87c,
      emissiveHex: 0xe6b647,
      lightHex: 0xffd778,
      ringEmissive: 0.24,
      lightIntensity: 0.34,
      showAura: true
    };
  }
  if (p >= 4) {
    return {
      tier: 2,
      ringHex: 0xe3b864,
      emissiveHex: 0xc98c2b,
      lightHex: 0xf2bc5e,
      ringEmissive: 0.2,
      lightIntensity: 0.32,
      showAura: false
    };
  }
  if (p >= 1) {
    return {
      tier: 1,
      ringHex: 0xd4b26e,
      emissiveHex: 0x000000,
      lightHex: 0xfff0d4,
      ringEmissive: 0.06,
      lightIntensity: 0.14,
      showAura: false
    };
  }
  return {
    tier: 0,
    ringHex: 0xc99c4e,
    emissiveHex: 0x000000,
    lightHex: 0x000000,
    ringEmissive: 0,
    lightIntensity: 0,
    showAura: false
  };
}

class HeroPreview3D {
  constructor() {
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.envMapRT = null;
    this.heroRig = null;
    this.refineVfx = null;
    this.pedestal = null;
    this.pedestalRingMat = null;
    this.auraRing = null;
    this.refineRimLight = null;
    this.refineCfg = getRefineAtmosphereConfig(0);
    this.elapsed = 0;

    this.hostEl = null;
    this.resizeObserver = null;
    this.rafId = 0;
    this.running = false;
    this.contextLost = false;
    this.webglUnavailable = false;
    this.lastTs = 0;
    this.yaw = 0.22;
    this.yawVelocity = 0;
    this.dragging = false;
    this.lastX = 0;
    this.initialized = false;
    this.equipDirty = true;
    this.unsubModelReady = null;
    this.unsubStateChanged = null;
    this.onWindowResize = () => {
      if (this.running) this.resize();
    };
  }

  _buildEnvironment() {
    if (!this.renderer || !this.scene) return;
    if (this.envMapRT) {
      this.envMapRT.dispose();
      this.envMapRT = null;
    }
    this.envMapRT = createMetallicEnvMap(this.renderer, { intensity: 1.05, blur: 0.032 });
    this.scene.environment = this.envMapRT ? this.envMapRT.texture : null;
  }

  init() {
    if (this.initialized || this.webglUnavailable) return !this.webglUnavailable;

    try {
      this.renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false,
        stencil: false,
        depth: true,
        precision: 'mediump',
        powerPreference: 'low-power'
      });
    } catch (err) {
      console.warn('[HeroPreview3D] WebGL no disponible en visor:', err?.message || err);
      this.webglUnavailable = true;
      return false;
    }

    this.initialized = true;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    const dom = this.renderer.domElement;
    dom.className = 'tq-hero-canvas';
    dom.style.touchAction = 'none';
    dom.style.cursor = 'grab';

    dom.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        this.contextLost = true;
        this.pause();
        console.warn('[HeroPreview3D] Contexto WebGL pausado por memoria GPU.');
      },
      false
    );
    dom.addEventListener(
      'webglcontextrestored',
      () => {
        this.contextLost = false;
        this._buildEnvironment();
        this.equipDirty = true;
        if (this.hostEl && this.hostEl.isConnected) {
          this.mount(this.hostEl);
        }
      },
      false
    );

    this.scene = new THREE.Scene();
    this._buildEnvironment();

    this.camera = new THREE.PerspectiveCamera(32, 1, 1, 500);
    this.camera.position.set(0, 32, 142);
    this.camera.lookAt(0, 30.5, 0);

    // Iluminación de estudio equilibrada para acompañar los reflejos HDR metálicos
    const hemi = new THREE.HemisphereLight(0xfff6e8, 0x26201c, 0.95);
    const key = new THREE.DirectionalLight(0xfff2dc, 2.05);
    key.position.set(52, 92, 76);
    const fill = new THREE.DirectionalLight(0xdcebff, 0.68);
    fill.position.set(-46, 44, 64);
    const rim = new THREE.DirectionalLight(0x9bd6f5, 0.85);
    rim.position.set(-55, 58, -58);
    this.scene.add(hemi, key, fill, rim);

    // Luz de contorno trasera para refinados altos
    this.refineRimLight = new THREE.PointLight(0xffd778, 0, 110, 1.8);
    this.refineRimLight.position.set(22, 42, -32);
    this.scene.add(this.refineRimLight);

    // Pedestal apoyado bajo los pies (y = 0)
    const pedGeo = new THREE.CylinderGeometry(18.5, 21.5, 4.2, 24);
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x262c3b,
      roughness: 0.72,
      metalness: 0.28,
      envMapIntensity: 0.9
    });
    this.pedestal = new THREE.Mesh(pedGeo, pedMat);
    this.pedestal.position.y = -2.1;

    const ringGeo = new THREE.TorusGeometry(19.1, 0.65, 8, 32);
    this.pedestalRingMat = new THREE.MeshStandardMaterial({
      color: 0xc99c4e,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
      roughness: 0.24,
      metalness: 0.92,
      envMapIntensity: 1.65
    });
    const ring = new THREE.Mesh(ringGeo, this.pedestalRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    this.pedestal.add(ring);
    this.scene.add(this.pedestal);

    // Aro sutil en la base para refinados altos (+7..+13)
    const auraGeo = new THREE.TorusGeometry(20.2, 0.28, 8, 36);
    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xf7d87c,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.auraRing = new THREE.Mesh(auraGeo, auraMat);
    this.auraRing.rotation.x = Math.PI / 2;
    this.auraRing.position.y = 2.6;
    this.auraRing.visible = false;
    this.scene.add(this.auraRing);

    // Motor VFX 3D MU Online (rayos eléctricos rojo/blanco +10..+13, cintas y partículas)
    this.refineVfx = createHeroRefineVfx({ scaleFactor: 1.04 });
    this.scene.add(this.refineVfx.group);

    // Control de rotación táctil y mouse con inercia suave
    dom.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.yawVelocity = 0;
      this.lastX = e.clientX;
      dom.style.cursor = 'grabbing';
      dom.setPointerCapture?.(e.pointerId);
    });
    dom.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      const deltaYaw = dx * 0.014;
      this.yaw += deltaYaw;
      this.yawVelocity = deltaYaw;
    });
    const endDrag = () => {
      this.dragging = false;
      dom.style.cursor = 'grab';
    };
    dom.addEventListener('pointerup', endDrag);
    dom.addEventListener('pointercancel', endDrag);

    window.addEventListener('resize', this.onWindowResize);

    this.unsubModelReady = modelLoader.onModelReady((key) => {
      if (key === 'hero' && !this.heroRig && this.running) {
        this.ensureHeroRig();
      }
      this.equipDirty = true;
    });

    this.unsubStateChanged = bus.on('state_changed', () => {
      this.equipDirty = true;
    });

    return true;
  }

  releaseHeroRig() {
    if (!this.heroRig) return;
    try {
      if (this.scene && this.heroRig.root) {
        this.scene.remove(this.heroRig.root);
      }
      this.heroRig.dispose?.();
    } catch (err) {
      console.warn('[HeroPreview3D] Error liberando rig:', err?.message || err);
    }
    this.heroRig = null;
    this.equipDirty = true;
  }

  ensureHeroRig() {
    if (this.heroRig) return true;
    if (this.contextLost || !this.scene) return false;
    if (!modelLoader.hasReadyModel('hero')) {
      modelLoader.load('hero');
      return false;
    }
    try {
      this.heroRig = modelLoader.createInstance('hero');
      if (!this.heroRig) return false;

      this.heroRig.root.position.set(0, 0, 0);
      this.heroRig.root.traverse((ch) => {
        if (ch.isSkinnedMesh) ch.frustumCulled = false;
      });
      this.heroRig._idlePhase = 'pause';
      this.heroRig._idleTimer = 0;
      this.heroRig._idleBreathDur = 0;
      this.heroRig.setAnimation('idle', true, { staticHold: true, holdTime: 0 });
      this.scene.add(this.heroRig.root);
      this.equipDirty = true;
      return true;
    } catch (err) {
      console.warn('[HeroPreview3D] Error creando instancia de héroe:', err?.message || err);
      this.heroRig = null;
      return false;
    }
  }

  updateRefineAtmosphere(stats) {
    const maxPlus =
      typeof stats?.maxGearRefinePlus === 'number'
        ? stats.maxGearRefinePlus
        : Math.max(0, (stats?.weaponUpgradeLv || 1) - 1, (stats?.armorUpgradeLv || 1) - 1);
    const highCount = Number(stats?.highRefineCount) || 0;

    const cfg = getRefineAtmosphereConfig(maxPlus);
    this.refineCfg = cfg;

    if (this.heroRig?.setTint) {
      this.heroRig.setTint(0x000000, 0);
    }

    if (this.pedestalRingMat) {
      this.pedestalRingMat.color.setHex(cfg.ringHex);
      this.pedestalRingMat.emissive.setHex(cfg.emissiveHex);
      this.pedestalRingMat.emissiveIntensity = cfg.ringEmissive;
    }

    if (this.refineRimLight) {
      this.refineRimLight.color.setHex(cfg.lightHex);
      this.refineRimLight.intensity = cfg.lightIntensity;
    }

    if (this.auraRing) {
      this.auraRing.visible = cfg.showAura;
      this.auraRing.material.color.setHex(cfg.ringHex);
    }

    if (this.refineVfx) {
      this.refineVfx.setRefineState(maxPlus, highCount);
    }
  }

  syncEquipment() {
    this.equipDirty = true;
    if (!this.heroRig || !this.running || this.contextLost) return;
    try {
      const stats = getPlayerStats();
      const hasWeapon = Boolean(
        (state.equipment?.weapon && state.equipment.weapon !== 'none') ||
          (stats?.offHandWeapon && stats.offHandWeapon.id !== 'none')
      );
      const previewState = hasWeapon
        ? { ...state, equipment: { ...state.equipment, activeHand: 'weapon' } }
        : state;
      syncHeroVisualEquipment(
        this.heroRig,
        previewState,
        stats,
        createHeldItemMesh3D,
        false,
        createProceduralArmorPiece3D
      );
      this.updateRefineAtmosphere(stats);
      this.equipDirty = false;
    } catch (err) {
      console.warn('[HeroPreview3D] Error sincronizando equipo 3D:', err?.message || err);
    }
  }

  rotateBy(deltaRad) {
    this.yaw += deltaRad;
    this.yawVelocity = 0;
  }

  mount(hostEl) {
    if (!hostEl) return;
    if (!this.init() || this.contextLost || !this.renderer) {
      hostEl.innerHTML =
        '<div style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;font-size:10px;color:#9fa6b8;text-align:center;padding:8px">Vista 3D en pausa</div>';
      return;
    }

    try {
      this.hostEl = hostEl;

      if (this.renderer.domElement.parentNode !== hostEl) {
        hostEl.innerHTML = '';
        hostEl.appendChild(this.renderer.domElement);
      }

      if (typeof ResizeObserver !== 'undefined') {
        if (this.resizeObserver) this.resizeObserver.disconnect();
        this.resizeObserver = new ResizeObserver(() => {
          if (this.running) this.resize();
        });
        this.resizeObserver.observe(hostEl);
      }

      this.resize();
      requestAnimationFrame(() => this.resize());
      this.start();
      this.ensureHeroRig();
      this.syncEquipment();
    } catch (err) {
      console.warn('[HeroPreview3D] Error montando visor 3D:', err?.message || err);
      this.pause();
    }
  }

  resize() {
    if (!this.hostEl || !this.renderer || this.contextLost) return;
    const rect = this.hostEl.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (w < 10 || h < 10) return;

    this.renderer.setSize(w, h, false);

    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    // Encuadre limpio: el héroe completo (botas + casco) entra justo dentro del cuadro negro
    const vHalfTan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const distForHeight = 35.8 / vHalfTan;
    const distForWidth = 27.5 / (vHalfTan * Math.max(0.5, aspect));
    const baseDist = Math.min(180, Math.max(106, distForHeight, distForWidth));
    const dist = Math.max(104, baseDist * 1.0);
    this.camera.position.set(0, 31.2, dist);
    this.camera.lookAt(0, 29.0, 0);
  }

  start() {
    if (this.running || this.contextLost || !this.renderer) return;
    this.running = true;
    this.lastTs = performance.now();

    const tick = (now) => {
      if (!this.running || this.contextLost) return;
      this.rafId = requestAnimationFrame(tick);

      if (!this.hostEl || !this.hostEl.isConnected) {
        this.pause();
        return;
      }

      try {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
        this.lastTs = now;
        this.elapsed += dt;

        if (!this.dragging && Math.abs(this.yawVelocity) > 0.0005) {
          this.yaw += this.yawVelocity;
          this.yawVelocity *= Math.pow(0.08, dt);
        } else if (!this.dragging) {
          this.yawVelocity = 0;
        }

        if (this.ensureHeroRig()) {
          if (this.equipDirty) this.syncEquipment();
          this.heroRig._idleTimer = (this.heroRig._idleTimer || 0) + dt;
          const pauseSec = (HERO_ANIM_CONFIG.IDLE_STATIC_PAUSE_SEC || 4.5) + 0.5;
          if (this.heroRig._idlePhase !== 'breathe') {
            if (this.heroRig._idleTimer >= pauseSec) {
              this.heroRig._idlePhase = 'breathe';
              this.heroRig._idleTimer = 0;
              this.heroRig._idleBreathDur = this.heroRig.setAnimation('idle', true, {
                loop: THREE.LoopOnce,
                clampWhenFinished: true,
                timeScale: HERO_ANIM_CONFIG.IDLE_PLAY_TIMESCALE || 0.78,
                fadeDuration: 0.25
              });
            }
          } else {
            const breathDur = Math.max(0.6, this.heroRig._idleBreathDur || 2.0);
            if (this.heroRig._idleTimer >= breathDur) {
              this.heroRig._idlePhase = 'pause';
              this.heroRig._idleTimer = 0;
              this.heroRig.setAnimation('idle', false, {
                staticHold: true,
                fadeDuration: 0.25
              });
            }
          }
          this.heroRig.root.rotation.y = this.yaw;
          this.heroRig.update(dt);
        }

        const cfg = this.refineCfg;
        if (cfg && cfg.tier > 0) {
          const wave = 0.5 + 0.5 * Math.sin(this.elapsed * (cfg.tier >= 5 ? 4.8 : cfg.tier >= 4 ? 3.2 : 2.2));
          if (this.pedestalRingMat && cfg.ringEmissive > 0) {
            this.pedestalRingMat.emissiveIntensity = cfg.ringEmissive * (0.75 + wave * 0.5);
          }
          if (this.refineRimLight) {
            this.refineRimLight.intensity = cfg.lightIntensity * (0.8 + wave * 0.35);
          }
          if (this.auraRing && this.auraRing.visible) {
            this.auraRing.position.y = 2.6 + Math.sin(this.elapsed * 2.0) * 1.4;
            this.auraRing.rotation.z = this.elapsed * 0.6;
            this.auraRing.material.opacity = 0.16 + wave * 0.18;
          }
        }

        if (this.refineVfx) {
          this.refineVfx.group.rotation.y = this.yaw;
          this.refineVfx.update(dt, this.elapsed, this.camera);
        }

        this.renderer.render(this.scene, this.camera);
      } catch (err) {
        console.warn('[HeroPreview3D] Error en frame 3D, pausando visor:', err?.message || err);
        this.pause();
      }
    };

    this.rafId = requestAnimationFrame(tick);
  }

  pause() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    // Libera mallas y materiales clonados de la GPU cuando se cierra Inventario
    this.releaseHeroRig();
    this.renderer?.renderLists?.dispose?.();
  }
}

export const heroPreview3D = new HeroPreview3D();
