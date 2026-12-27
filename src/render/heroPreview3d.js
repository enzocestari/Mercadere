// ============================================================================
// Mercadere — Visor 3D Interactivo del Héroe (Modal de Personaje)
// ============================================================================

import * as THREE from 'three';
import { state, getPlayerStats } from '../core/state.js';
import { bus } from '../core/eventBus.js';
import { modelLoader, syncHeroVisualEquipment } from './modelLoader.js';
import { createHeldItemMesh3D, createProceduralArmorPiece3D } from './meshes3d.js';

class HeroPreview3D {
  constructor() {
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.heroRig = null;
    this.pedestal = null;
    this.hostEl = null;
    this.resizeObserver = null;
    this.rafId = 0;
    this.running = false;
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

  init() {
    if (this.initialized) return;
    this.initialized = true;

    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'low-power'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;

    const dom = this.renderer.domElement;
    dom.className = 'tq-hero-canvas';
    dom.style.touchAction = 'none';
    dom.style.cursor = 'grab';

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 1, 500);
    this.camera.position.set(0, 32, 150);
    this.camera.lookAt(0, 31, 0);

    // Iluminación de estudio equilibrada
    const hemi = new THREE.HemisphereLight(0xfff6e5, 0x3b2f26, 1.45);
    const key = new THREE.DirectionalLight(0xffefc8, 2.25);
    key.position.set(52, 92, 76);
    const fill = new THREE.DirectionalLight(0xffe6c2, 0.9);
    fill.position.set(-42, 40, 68);
    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.95);
    rim.position.set(-55, 55, -58);
    this.scene.add(hemi, key, fill, rim);

    // Pedestal apoyado exactamente bajo los pies (y = 0)
    const pedGeo = new THREE.CylinderGeometry(18.5, 21.5, 4.2, 28);
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x3c3329,
      roughness: 0.78,
      metalness: 0.18
    });
    this.pedestal = new THREE.Mesh(pedGeo, pedMat);
    this.pedestal.position.y = -2.1;

    const ringGeo = new THREE.TorusGeometry(19.1, 0.65, 8, 36);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xc99c4e,
      roughness: 0.35,
      metalness: 0.82
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    this.pedestal.add(ring);
    this.scene.add(this.pedestal);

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
  }

  ensureHeroRig() {
    if (this.heroRig) return true;
    if (!modelLoader.hasReadyModel('hero')) {
      modelLoader.load('hero');
      return false;
    }
    this.heroRig = modelLoader.createInstance('hero');
    if (!this.heroRig) return false;

    this.heroRig.root.position.set(0, 0, 0);
    this.heroRig.root.traverse((ch) => {
      if (ch.isSkinnedMesh) ch.frustumCulled = false;
    });
    this.heroRig.setAnimation('idle', true);
    this.scene.add(this.heroRig.root);
    this.equipDirty = true;
    return true;
  }

  syncEquipment() {
    this.equipDirty = true;
    if (!this.heroRig) return;
    const stats = getPlayerStats();
    const hasWeapon = Boolean(state.equipment?.weapon && state.equipment.weapon !== 'none');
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
    this.equipDirty = false;
  }

  rotateBy(deltaRad) {
    this.yaw += deltaRad;
    this.yawVelocity = 0;
  }

  mount(hostEl) {
    if (!hostEl) return;
    this.init();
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
    this.ensureHeroRig();
    this.syncEquipment();
    this.start();
  }

  resize() {
    if (!this.hostEl || !this.renderer) return;
    const rect = this.hostEl.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (w < 10 || h < 10) return;

    // Usar la proporción exacta 1:1 del contenedor CSS para que el 3D nunca se aplaste ni estire
    this.renderer.setSize(w, h, false);

    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    // Encuadre adaptativo: cuerpo entero (pedestal + 61.6u + casco) y margen lateral al girar
    const vHalfTan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const distForHeight = 37.5 / vHalfTan;
    const distForWidth = 35 / (vHalfTan * Math.max(0.48, aspect));
    const dist = Math.min(210, Math.max(128, distForHeight, distForWidth));
    this.camera.position.set(0, 32, dist);
    this.camera.lookAt(0, 30.5, 0);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTs = performance.now();

    const tick = (now) => {
      if (!this.running) return;
      this.rafId = requestAnimationFrame(tick);

      if (!this.hostEl || !this.hostEl.isConnected) {
        this.pause();
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;

      if (!this.dragging && Math.abs(this.yawVelocity) > 0.0005) {
        this.yaw += this.yawVelocity;
        this.yawVelocity *= Math.pow(0.08, dt);
      } else if (!this.dragging) {
        this.yawVelocity = 0;
      }

      if (this.ensureHeroRig()) {
        if (this.equipDirty) this.syncEquipment();
        this.heroRig.root.rotation.y = this.yaw;
        this.heroRig.update(dt);
      }

      this.renderer.render(this.scene, this.camera);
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
  }
}

export const heroPreview3D = new HeroPreview3D();
