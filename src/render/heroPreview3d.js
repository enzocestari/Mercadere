import * as THREE from 'three';
import { state, getPlayerStats } from '../core/state.js';
import { modelLoader } from './modelLoader.js';
import { createHeldItemMesh3D } from './meshes3d.js';

/**
 * Visor 3D interactivo en vivo del héroe para el panel estilo Titan Quest.
 * Reutiliza un único WebGLRenderer para no filtrar contextos WebGL en móviles.
 */
class HeroPreview3D {
  constructor() {
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.heroRig = null;
    this.pedestal = null;
    this.hostEl = null;
    this.rafId = 0;
    this.running = false;
    this.lastTs = 0;
    this.yaw = 0.25;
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
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.domElement.className = 'tq-hero-canvas';

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 0.68, 1, 400);
    this.camera.position.set(0, 36, 118);
    this.camera.lookAt(0, 31, 0);

    const hemi = new THREE.HemisphereLight(0xfff5e0, 0x3b2f26, 1.35);
    const key = new THREE.DirectionalLight(0xffebc2, 2.2);
    key.position.set(48, 86, 68);
    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.9);
    rim.position.set(-55, 50, -50);
    this.scene.add(hemi, key, rim);

    // Pedestal de piedra clásica
    const pedGeo = new THREE.CylinderGeometry(20, 23, 5, 24);
    const pedMat = new THREE.MeshStandardMaterial({ color: 0x3c3329, roughness: 0.78, metalness: 0.18 });
    this.pedestal = new THREE.Mesh(pedGeo, pedMat);
    this.pedestal.position.y = -2.5;
    const ringGeo = new THREE.TorusGeometry(20.6, 0.75, 8, 32);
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

    if (this.heroRig.setHeldItem) {
      let heldKind = null;
      let heldTier = 1;
      let heldColor = null;
      let heldModelKey = null;
      const activeHand = state.equipment?.activeHand || 'none';

      if (activeHand === 'weapon' && state.equipment?.weapon && state.equipment.weapon !== 'none' && stats.weapon) {
        heldKind = 'sword';
        heldTier = Math.max(1, stats.weapon.tier || 1);
        heldColor = stats.weapon.bladeColor || null;
        heldModelKey = stats.weapon.modelKey || null;
      } else if (activeHand && activeHand !== 'none' && activeHand !== 'weapon' && (state.tools[activeHand] || 0) > 0) {
        heldKind = activeHand;
        heldTier = state.tools[activeHand];
      }

      const heldRefine = heldKind === 'sword' ? (stats.weaponRefinePlus || 0) : Math.max(0, heldTier - 1);
      const heldGemHex = heldKind === 'sword' ? (stats.weaponGem?.hex || null) : null;
      this.heroRig.setHeldItem(heldKind, heldTier, heldColor, createHeldItemMesh3D, heldRefine, heldGemHex, heldModelKey);
    }

    if (this.heroRig.setArmorPieces) {
      this.heroRig.setArmorPieces({
        helmet: stats.helmet?.modelKey || null,
        chest: stats.armor?.modelKey || null,
        gauntlets: stats.gauntlets?.modelKey || null,
        legs: stats.legs?.modelKey || null,
        boots: stats.boots?.modelKey || null,
        shield: stats.shield?.modelKey || null
      });
    }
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
    this.resize();
    this.ensureHeroRig();
    this.syncEquipment();
    this.start();
  }

  resize() {
    if (!this.hostEl || !this.renderer) return;
    const rect = this.hostEl.getBoundingClientRect();
    const w = Math.max(110, Math.round(rect.width || 160));
    const h = Math.max(160, Math.round(rect.height || 230));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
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
  }
}

export const heroPreview3D = new HeroPreview3D();
