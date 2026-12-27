import * as THREE from 'three';
import { state, getPlayerStats } from '../core/state.js';
import { modelLoader, syncHeroVisualEquipment } from './modelLoader.js';
import { createHeldItemMesh3D, createProceduralArmorPiece3D } from './meshes3d.js';

/**
 * Visor 3D interactivo en vivo del héroe para el modal de Personaje.
 * Comparte exactamente los mismos sockets y equipamiento 3D que el mundo principal.
 */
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
    this.yaw = 0.28;
    this.dragging = false;
    this.lastX = 0;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;

    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    this.renderer.domElement.className = 'tq-hero-canvas';

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 0.72, 1, 500);
    this.camera.position.set(0, 32, 150);
    this.camera.lookAt(0, 30, 0);

    // Iluminación equilibrada para ver detalles de armadura, rostro y arma con nitidez
    const hemi = new THREE.HemisphereLight(0xfff6e5, 0x3b2f26, 1.45);
    const key = new THREE.DirectionalLight(0xffefc8, 2.3);
    key.position.set(52, 90, 74);
    const fill = new THREE.DirectionalLight(0xffe6c2, 0.85);
    fill.position.set(-40, 42, 65);
    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.95);
    rim.position.set(-55, 52, -55);
    this.scene.add(hemi, key, fill, rim);

    // Pedestal clásico centrado bajo los pies (y = 0)
    const pedGeo = new THREE.CylinderGeometry(19, 22, 4.5, 24);
    const pedMat = new THREE.MeshStandardMaterial({ color: 0x3c3329, roughness: 0.78, metalness: 0.18 });
    this.pedestal = new THREE.Mesh(pedGeo, pedMat);
    this.pedestal.position.y = -2.25;
    const ringGeo = new THREE.TorusGeometry(19.6, 0.7, 8, 32);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xc99c4e, roughness: 0.35, metalness: 0.82 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    this.pedestal.add(ring);
    this.scene.add(this.pedestal);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
      dom.setPointerCapture?.(e.pointerId);
    });
    dom.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      this.yaw += dx * 0.015;
    });
    const endDrag = () => {
      this.dragging = false;
    };
    dom.addEventListener('pointerup', endDrag);
    dom.addEventListener('pointercancel', endDrag);

    window.addEventListener('resize', () => {
      if (this.running) this.resize();
    });

    modelLoader.onModelReady((key) => {
      if (key === 'hero' && !this.heroRig && this.running) {
        this.ensureHeroRig();
      }
      if (this.running) this.syncEquipment();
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
    this.heroRig.setAnimation('idle', true);
    this.scene.add(this.heroRig.root);
    return true;
  }

  syncEquipment() {
    if (!this.heroRig) return;
    const stats = getPlayerStats();
    syncHeroVisualEquipment(this.heroRig, state, stats, createHeldItemMesh3D, false, createProceduralArmorPiece3D);
  }

  rotateBy(deltaRad) {
    this.yaw += deltaRad;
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
    const w = Math.max(120, Math.round(rect.width || 168));
    const h = Math.max(170, Math.round(rect.height || 230));
    this.renderer.setSize(w, h, false);

    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    // Encuadre adaptativo para que el héroe entero (de pies a cabeza, con arma y escudo al rotar) nunca se recorte
    const vHalfTan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const distForHeight = 39 / vHalfTan; // 78u verticales (pedestal + altura 61.6u + margen casco)
    const distForWidth = 37 / (vHalfTan * Math.max(0.52, aspect)); // 74u horizontales (arma + escudo al girar)
    const dist = Math.min(215, Math.max(138, distForHeight, distForWidth));
    this.camera.position.set(0, 32, dist);
    this.camera.lookAt(0, 30, 0);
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
      this.ensureHeroRig();
      if (this.heroRig) {
        this.syncEquipment();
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
