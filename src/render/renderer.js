// ============================================================================
// Mercadere — Motor Gráfico 3D Principal (v4.1 — Reflejos PBR + Optimizado Móvil)
// ============================================================================
// - Integra entorno HDR metálico (createMetallicEnvMap) en el mundo 3D.
// - Calibración por bioma (superficie y cuevas) sin lavar terreno ni rocas.
// - Geometrías FX compartidas, DPR inteligente móvil y manejo de context loss.
// ============================================================================

import * as THREE from 'three';
import { CONFIG } from '../config/constants.js';
import { GameData, state, getPlayerStats, getIslandConstructions } from '../core/state.js';
import { combat } from '../systems/combat.js';
import { building } from '../systems/building.js';
import { refuge } from '../systems/refuge.js';
import { worldLoot } from '../systems/loot.js';
import { bakeIslandTerrain } from './textures.js';
import {
  modelLoader,
  HERO_ANIM_CONFIG,
  syncHeroVisualEquipment,
  createMetallicEnvMap
} from './modelLoader.js';
import {
  createHeroRig3D,
  createEnemyRig3D,
  createNpcMesh3D,
  createTownBuildingMesh3D,
  createConstructionMesh3D,
  createRuinMesh3D,
  createNodeMesh3D,
  createFarmPlotMesh3D,
  createHeldItemMesh3D,
  createProceduralArmorPiece3D,
  createLootMesh3D,
  lerpAngle
} from './meshes3d.js';

import { createHeroRefineVfx } from './refineVfx.js';

const WOOD_LOOT_ITEMS = new Set(['roble', 'pino', 'caoba', 'ebano', 'tablon_noble', 'palo']);
const MAX_VISIBLE_LOOT_LABELS = 6;

const BIOME_LIGHTING = Object.freeze({
  mediterranean: Object.freeze({
    sunHex: 0xfff1d0,
    sunIntensity: 2.35,
    rimHex: 0x9ad4ff,
    rimIntensity: 0.78,
    hemiSky: 0xfff8e8,
    hemiGround: 0x6c7c59,
    hemiIntensity: 0.96,
    ambientHex: 0xfff4e0,
    ambientIntensity: 0.36,
    fogHex: 0x8cc3dd,
    envIntensity: 1.0
  }),
  aegean: Object.freeze({
    sunHex: 0xfff5d8,
    sunIntensity: 2.45,
    rimHex: 0x7dd3fc,
    rimIntensity: 0.84,
    hemiSky: 0xe8f9ff,
    hemiGround: 0x5c8056,
    hemiIntensity: 0.98,
    ambientHex: 0xf4fbff,
    ambientIntensity: 0.36,
    fogHex: 0x74c6db,
    envIntensity: 1.08
  }),
  volcanic: Object.freeze({
    sunHex: 0xffd5a6,
    sunIntensity: 2.25,
    rimHex: 0xff8a4c,
    rimIntensity: 0.9,
    hemiSky: 0xffe4cc,
    hemiGround: 0x57483e,
    hemiIntensity: 0.88,
    ambientHex: 0xffdfc4,
    ambientIntensity: 0.36,
    fogHex: 0x6e5c52,
    envIntensity: 0.92
  }),
  acropolis: Object.freeze({
    sunHex: 0xfff6dc,
    sunIntensity: 2.4,
    rimHex: 0xcbe8ff,
    rimIntensity: 0.82,
    hemiSky: 0xffffff,
    hemiGround: 0x7c7b67,
    hemiIntensity: 0.98,
    ambientHex: 0xfff8eb,
    ambientIntensity: 0.38,
    fogHex: 0xa2c8df,
    envIntensity: 1.05
  }),
  cave: Object.freeze({
    sunHex: 0x93b5d9,
    sunIntensity: 0.82,
    rimHex: 0x5ec6ff,
    rimIntensity: 0.7,
    hemiSky: 0x596c85,
    hemiGround: 0x2a2420,
    hemiIntensity: 0.72,
    ambientHex: 0x6c7d96,
    ambientIntensity: 0.42,
    fogHex: 0x121117,
    envIntensity: 0.58
  })
});

function markOwnedMat(mat) {
  if (mat) {
    if (!mat.userData) mat.userData = {};
    mat.userData.rendererOwned = true;
  }
  return mat;
}

function formatCompactHp(n) {
  const v = Math.max(0, Math.round(n || 0));
  if (v >= 10000) return `${(v / 1000).toFixed(1)}k`;
  return v.toLocaleString('es-AR');
}

function getLootLabelPriority(it) {
  if (it.isRecipeScroll) return 4;
  if (it.kind === 'gear') return 3;
  if (it.kind === 'gold') return 2;
  return 1;
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }
}

function bakeCaveFloorCanvas(island) {
  const w = 1024;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const pal = island.palette || {};
  ctx.fillStyle = pal.grass || '#2b2725';
  ctx.fillRect(0, 0, w, h);

  let seed = island.id.split('').reduce((a, c) => a + c.charCodeAt(0) * 19, 31);
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 240; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const rx = 18 + rand() * 58;
    const ry = 12 + rand() * 40;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(72, 65, 60, 0.28)' : 'rgba(18, 16, 15, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(10, 9, 10, 0.42)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 42; i++) {
    let x = 60 + rand() * (w - 120);
    let y = 60 + rand() * (h - 120);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (rand() - 0.5) * 70;
      y += (rand() - 0.5) * 55;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const crystalHex = pal.crystal || '#38bdf8';
  ctx.fillStyle = crystalHex;
  for (let i = 0; i < 55; i++) {
    ctx.globalAlpha = 0.14 + rand() * 0.22;
    ctx.beginPath();
    ctx.arc(80 + rand() * (w - 160), 80 + rand() * (h - 160), 2 + rand() * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.24, w / 2, h / 2, Math.max(w, h) * 0.56);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(8,7,10,0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  return canvas;
}

function createCavePortalMesh3D(pos, isExit, crystalHex = '#38bdf8') {
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.y);

  const rockMat = markOwnedMat(
    new THREE.MeshStandardMaterial({
      color: isExit ? 0x5c554d : 0x3b3634,
      roughness: 0.92,
      metalness: 0.06,
      envMapIntensity: 0.22
    })
  );
  const rockDarkMat = markOwnedMat(
    new THREE.MeshStandardMaterial({
      color: 0x24201f,
      roughness: 0.95,
      metalness: 0.04,
      envMapIntensity: 0.16
    })
  );

  const pillarGeo = new THREE.DodecahedronGeometry(22, 0);
  const leftPillar = new THREE.Mesh(pillarGeo, rockMat);
  leftPillar.position.set(-34, 22, 0);
  leftPillar.scale.set(0.95, 1.45, 0.9);
  leftPillar.castShadow = true;
  leftPillar.receiveShadow = true;

  const rightPillar = new THREE.Mesh(pillarGeo, rockMat);
  rightPillar.position.set(34, 22, 0);
  rightPillar.scale.set(0.95, 1.45, 0.9);
  rightPillar.castShadow = true;
  rightPillar.receiveShadow = true;

  const topArch = new THREE.Mesh(new THREE.DodecahedronGeometry(28, 0), rockDarkMat);
  topArch.position.set(0, 52, -2);
  topArch.scale.set(1.85, 0.72, 1.0);
  topArch.castShadow = true;

  const mouthMat = markOwnedMat(
    new THREE.MeshBasicMaterial({
      color: isExit ? 0xfff0c2 : 0x09080c,
      transparent: isExit,
      opacity: isExit ? 0.72 : 1.0,
      side: THREE.DoubleSide
    })
  );
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(28, 18, 0, Math.PI), mouthMat);
  mouth.position.set(0, 2, -6);

  const ringMat = markOwnedMat(
    new THREE.MeshBasicMaterial({
      color: isExit ? 0xfde047 : new THREE.Color(crystalHex),
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  const floorRing = new THREE.Mesh(new THREE.RingGeometry(28, 36, 28), ringMat);
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 1.6;

  const crysMat = markOwnedMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(crystalHex),
      emissive: new THREE.Color(crystalHex),
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.4,
      envMapIntensity: 1.3
    })
  );
  const crysGeo = new THREE.OctahedronGeometry(7, 0);
  const crysL = new THREE.Mesh(crysGeo, crysMat);
  crysL.position.set(-46, 10, 12);
  crysL.scale.set(0.7, 1.8, 0.7);
  crysL.rotation.z = 0.22;

  const crysR = new THREE.Mesh(crysGeo, crysMat);
  crysR.position.set(46, 9, 12);
  crysR.scale.set(0.65, 1.65, 0.65);
  crysR.rotation.z = -0.2;

  const torchFlames = [];
  const poleMat = markOwnedMat(
    new THREE.MeshStandardMaterial({ color: 0x4b3322, roughness: 0.85, envMapIntensity: 0.25 })
  );
  const flameMat = markOwnedMat(new THREE.MeshBasicMaterial({ color: 0xffa73b }));
  const poleGeo = new THREE.CylinderGeometry(2.2, 2.8, 28, 7);
  const flameGeo = new THREE.ConeGeometry(5, 11, 7);

  for (const side of [-1, 1]) {
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(side * 38, 14, 18);
    pole.castShadow = true;
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(side * 38, 32, 18);
    group.add(pole, flame);
    torchFlames.push(flame);
  }

  group.add(leftPillar, rightPillar, topArch, mouth, floorRing, crysL, crysR);
  group.userData = {
    isCavePortal: true,
    isExit,
    floorRing,
    torchFlames
  };
  return group;
}

function buildCavePerimeter3D(island) {
  const group = new THREE.Group();
  const w = island.size.w;
  const h = island.size.h;
  const wallMat = markOwnedMat(
    new THREE.MeshStandardMaterial({
      color: 0x262221,
      roughness: 0.94,
      metalness: 0.05,
      envMapIntensity: 0.16
    })
  );
  const crystalColor = new THREE.Color(island.palette?.crystal || '#38bdf8');
  const crysMat = markOwnedMat(
    new THREE.MeshStandardMaterial({
      color: crystalColor,
      emissive: crystalColor,
      emissiveIntensity: 0.6,
      roughness: 0.2,
      metalness: 0.4,
      envMapIntensity: 1.3
    })
  );

  const boulderGeo = new THREE.DodecahedronGeometry(68, 0);
  const crysGeo = new THREE.OctahedronGeometry(10, 0);
  const step = 115;

  const addWallBoulder = (x, z, idx) => {
    const m = new THREE.Mesh(boulderGeo, wallMat);
    const sx = 0.95 + ((idx * 37) % 10) * 0.05;
    const sy = 1.2 + ((idx * 23) % 10) * 0.06;
    const sz = 0.95 + ((idx * 17) % 10) * 0.05;
    m.scale.set(sx, sy, sz);
    m.position.set(x, 38 * sy, z);
    m.rotation.set((idx % 5) * 0.3, (idx % 7) * 0.5, 0);
    m.receiveShadow = true;
    group.add(m);

    if (idx % 4 === 0) {
      const c = new THREE.Mesh(crysGeo, crysMat);
      c.scale.set(0.75, 1.9, 0.75);
      c.position.set(x * 0.92 + (w / 2) * 0.08, 16, z * 0.92 + (h / 2) * 0.08);
      c.rotation.z = ((idx % 3) - 1) * 0.25;
      group.add(c);
    }
  };

  let idx = 0;
  for (let x = 60; x <= w - 60; x += step) {
    addWallBoulder(x, 55, idx++);
    if (!island.exit || Math.abs(x - island.exit.x) > 125) {
      addWallBoulder(x, h - 55, idx++);
    }
  }
  for (let z = 140; z <= h - 140; z += step) {
    addWallBoulder(55, z, idx++);
    addWallBoulder(w - 55, z, idx++);
  }

  return group;
}

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.camera = { x: 0, y: 0, shake: 0 };
    this.lookAhead = { x: 0, z: 0 };
    this.minimapTop = 148;
    this.lastTime = 0;
    this.currentBiome = 'mediterranean';
    this.isCaveMode = false;
    this.contextLost = false;
    this.envMapRT = null;

    this._activeFarmKeys = new Set();
    this._activeConstUids = new Set();
    this._activeLootUids = new Set();
    this._activeEnemyUids = new Set();

    const isMobile = this.w < 960 || this.h < 540;
    const maxDpr = Math.min(CONFIG.GRAPHICS?.MAX_PIXEL_RATIO || 2, isMobile ? 1.5 : 2);
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !isMobile,
      stencil: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.setSize(this.w, this.h, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = CONFIG.GRAPHICS?.TONE_MAPPING_EXPOSURE || 1.14;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b3b5b);
    this.scene.fog = new THREE.Fog(
      0x8cc3dd,
      CONFIG.GRAPHICS?.FOG_NEAR_SURFACE || 540,
      CONFIG.GRAPHICS?.FOG_FAR_SURFACE || 1750
    );

    this._buildEnvironment();

    this._onContextLost = (e) => {
      e.preventDefault();
      this.contextLost = true;
      console.warn('[GameRenderer] Contexto WebGL pausado por memoria GPU.');
    };
    this._onContextRestored = () => {
      this.contextLost = false;
      this._buildEnvironment();
      this.applyStaticBiomeLighting();
    };
    this.canvas.addEventListener('webglcontextlost', this._onContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this._onContextRestored, false);

    const fov = CONFIG.CAMERA?.FOV || 40;
    this.cam3d = new THREE.PerspectiveCamera(fov, this.w / Math.max(1, this.h), 24, 3400);
    this.camTarget = new THREE.Vector3(800, 0, 600);

    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.rayHit = new THREE.Vector3();
    this.projVec = new THREE.Vector3();

    this.ambientLight = new THREE.AmbientLight(0xfff4e0, 0.36);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xfff8e8, 0x6c7c59, 0.96);
    this.scene.add(this.hemiLight);

    const shadowSize = Math.min(1024, CONFIG.GRAPHICS?.SHADOW_MAP_SIZE || 1024);
    this.sunLight = new THREE.DirectionalLight(0xfff1d0, 2.35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.camera.near = 60;
    this.sunLight.shadow.camera.far = 1450;
    const d = 360;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x9ad4ff, 0.78);
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);

    this.heroTorch = new THREE.PointLight(0xffb45c, 0, 340, 0);
    this.scene.add(this.heroTorch);

    this.caveLights = [];
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xffa94d, 0, 420, 0);
      this.scene.add(pl);
      this.caveLights.push(pl);
    }

    this.islandGroup = new THREE.Group();
    this.dynamicGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    this.scene.add(this.islandGroup, this.dynamicGroup, this.fxGroup);

    this.oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0c5b82,
      roughness: 0.24,
      metalness: 0.34,
      envMapIntensity: 0.82
    });
    this.oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(15000, 15000), this.oceanMat);
    this.oceanMesh.rotation.x = -Math.PI / 2;
    this.oceanMesh.position.y = -3.5;
    this.oceanMesh.receiveShadow = true;
    this.scene.add(this.oceanMesh);

    this.terrainTexCache = new Map();
    this.heroRig = createHeroRig3D();
    this.dynamicGroup.add(this.heroRig.root);
    this.enemyRigs = new Map();
    this.lootMeshes = new Map();
    this.lootLabelBoxes = [];
    this.nodeMeshes = new Map();
    this.constructionMeshes = new Map();
    this.farmMeshes = new Map();
    this.fishingRipples = [];
    this.cavePortalMeshes = [];

    this.setupGroundIndicators();

    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.id = 'hudOverlayCanvas';
    this.overlayCanvas.style.cssText =
      'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:5;';
    document.body.insertBefore(this.overlayCanvas, this.canvas.nextSibling);
    this.octx = this.overlayCanvas.getContext('2d');

    this._unsubModelReady = modelLoader.onModelReady((key) => this.onMeshyModelReady(key));
    modelLoader.preloadEnabled();

    this._onWindowResize = () => this.resize();
    this.resize();
    window.addEventListener('resize', this._onWindowResize);
  }

  _buildEnvironment() {
    if (!this.renderer || !this.scene) return;
    if (this.envMapRT) {
      this.envMapRT.dispose();
      this.envMapRT = null;
    }
    this.envMapRT = createMetallicEnvMap(this.renderer, { intensity: 1.0, blur: 0.032 });
    this.scene.environment = this.envMapRT ? this.envMapRT.texture : null;
  }

  setupGroundIndicators() {
    this.targetRingMat = new THREE.MeshBasicMaterial({
      color: 0xf5c85b,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.targetRing = new THREE.Mesh(new THREE.RingGeometry(20, 26, 30), this.targetRingMat);
    this.targetRing.rotation.x = -Math.PI / 2;
    this.targetRing.position.y = 1.8;
    this.targetRing.visible = false;
    this.fxGroup.add(this.targetRing);

    this.moveRippleMat = new THREE.MeshBasicMaterial({
      color: 0xf5c85b,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.moveRipple = new THREE.Mesh(new THREE.RingGeometry(10, 15, 24), this.moveRippleMat);
    this.moveRipple.rotation.x = -Math.PI / 2;
    this.moveRipple.position.y = 1.5;
    this.moveRipple.visible = false;
    this.fxGroup.add(this.moveRipple);

    this.buildGhostMat = new THREE.MeshBasicMaterial({
      color: 0x56c286,
      transparent: true,
      opacity: 0.46,
      depthWrite: false
    });
    this.buildGhostBox = new THREE.Mesh(new THREE.BoxGeometry(1, 34, 1), this.buildGhostMat);
    this.buildGhostBox.position.y = 17;
    this.buildGhostBox.visible = false;
    this.fxGroup.add(this.buildGhostBox);

    this.heroAuraMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.heroAuraRing = new THREE.Mesh(new THREE.RingGeometry(18, 28, 32), this.heroAuraMat);
    this.heroAuraRing.rotation.x = -Math.PI / 2;
    this.heroAuraRing.position.y = 2.0;
    this.heroAuraRing.visible = false;
    this.fxGroup.add(this.heroAuraRing);

    this.heroRefineVfx = createHeroRefineVfx({ scaleFactor: 1.06 });
    this.fxGroup.add(this.heroRefineVfx.group);

    // Geometrías FX compartidas (Zero-GC en combate y drops)
    this.telegraphPool = [];
    this.slashPool = [];
    this.projPool = [];
    this.bossAuraPool = [];
    this.arcGeo = new THREE.RingGeometry(0.56, 1.0, 20, 1, -Math.PI * 0.45, Math.PI * 0.9);
    this.ringGeo = new THREE.RingGeometry(0.62, 1.0, 28);
    this.auraGeo = new THREE.RingGeometry(0.76, 1.0, 32);
    this.telegraphCircleGeo = new THREE.CircleGeometry(1, 28);
    this.projGeo = new THREE.ConeGeometry(2.8, 18, 6);
    this.lootBeamScrollGeo = new THREE.CylinderGeometry(1.4, 7.5, 78, 10, 1, true);
    this.lootBeamScrollGeo.userData.shared = true;
    this.lootBeamGearGeo = new THREE.CylinderGeometry(1.4, 7.5, 54, 10, 1, true);
    this.lootBeamGearGeo.userData.shared = true;
    this.fishRippleGeo = new THREE.RingGeometry(12, 17, 24);
    this.fishRippleGeo.userData.shared = true;
  }

  onMeshyModelReady(key) {
    if (key === 'hero') {
      const glbInst = modelLoader.createInstance('hero');
      if (glbInst) {
        if (this.heroRig?.root) {
          glbInst.root.position.copy(this.heroRig.root.position);
          glbInst.root.rotation.copy(this.heroRig.root.rotation);
        }
        this.heroRig?.dispose?.();
        this.dynamicGroup.remove(this.heroRig.root);
        this.heroRig = glbInst;
        this.dynamicGroup.add(this.heroRig.root);
      }
      return;
    }

    for (const [uid, rig] of this.enemyRigs.entries()) {
      if ((rig.lookupKey === key || rig.enemyType === key) && !rig.isGLB) {
        rig.dispose?.();
        this.dynamicGroup.remove(rig.root);
        this.enemyRigs.delete(uid);
      }
    }
    for (const [uid, mesh] of this.constructionMeshes.entries()) {
      if (mesh.userData?.constructionType === key && !mesh.userData?.isGLB) {
        this.disposeGroupResources(mesh);
        this.islandGroup.remove(mesh);
        this.constructionMeshes.delete(uid);
      }
    }
    if (key === 'prop_madera') {
      for (const [uid, mesh] of this.lootMeshes.entries()) {
        if (WOOD_LOOT_ITEMS.has(mesh.userData?.itemId) && !mesh.userData?.isGLB) {
          this.disposeLootNode(mesh);
          this.dynamicGroup.remove(mesh);
          this.lootMeshes.delete(uid);
        }
      }
    }
  }

  resize() {
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    const isMobile = this.w < 960 || this.h < 540;
    const maxDpr = Math.min(CONFIG.GRAPHICS?.MAX_PIXEL_RATIO || 2, isMobile ? 1.5 : 2);
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

    this.cam3d.aspect = this.w / Math.max(1, this.h);
    this.cam3d.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.w, this.h, false);

    this.overlayCanvas.width = Math.floor(this.w * dpr);
    this.overlayCanvas.height = Math.floor(this.h * dpr);
    this.octx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.updateMinimapAnchor();
  }

  updateMinimapAnchor() {
    const ticker = document.getElementById('hud-ticker') || document.querySelector('.economy-ticker');
    if (ticker) {
      const rect = ticker.getBoundingClientRect();
      if (rect.bottom > 40) {
        this.minimapTop = Math.round(rect.bottom + 10);
        return;
      }
    }
    this.minimapTop = this.w < 780 ? 150 : 104;
  }

  disposeGroupResources(group) {
    const disposedGeos = new Set();
    const disposedMats = new Set();
    group.traverse((child) => {
      if (!child.isMesh) return;
      if (child.geometry && !child.geometry.userData?.shared && !disposedGeos.has(child.geometry)) {
        disposedGeos.add(child.geometry);
        child.geometry.dispose();
      }
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (let i = 0; i < mats.length; i++) {
          const m = mats[i];
          if (m && m.userData?.rendererOwned && !disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        }
      }
    });
  }

  disposeLootNode(mesh) {
    if (!mesh) return;
    if (mesh.userData?.lootBeam?.material?.userData?.rendererOwned) {
      mesh.userData.lootBeam.material.dispose();
    }
  }

  prepareIsland(island) {
    this.disposeGroupResources(this.islandGroup);
    this.islandGroup.clear();
    for (const rig of this.enemyRigs.values()) {
      rig.dispose?.();
      this.dynamicGroup.remove(rig.root);
    }
    this.enemyRigs.clear();
    for (const lm of this.lootMeshes.values()) {
      this.disposeLootNode(lm);
      this.dynamicGroup.remove(lm);
    }
    this.lootMeshes.clear();
    this.lootLabelBoxes.length = 0;
    this.nodeMeshes.clear();
    this.constructionMeshes.clear();
    this.farmMeshes.clear();
    this.fishingRipples = [];
    this.cavePortalMeshes = [];

    this.isCaveMode = Boolean(island.isCave);
    this.currentBiome = this.isCaveMode ? 'cave' : (island.biome || 'mediterranean');

    let tex = this.terrainTexCache.get(island.id);
    if (!tex) {
      const bakedCanvas = this.isCaveMode ? bakeCaveFloorCanvas(island) : bakeIslandTerrain(island);
      tex = new THREE.CanvasTexture(bakedCanvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy?.() || 2);
      this.terrainTexCache.set(island.id, tex);
    }

    const groundGeo = new THREE.PlaneGeometry(island.size.w, island.size.h);
    const groundMat = markOwnedMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        transparent: !this.isCaveMode,
        roughness: this.isCaveMode ? 0.94 : 0.88,
        metalness: this.isCaveMode ? 0.05 : 0.02,
        envMapIntensity: this.isCaveMode ? 0.14 : 0.18
      })
    );
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(island.size.w / 2, 0, island.size.h / 2);
    groundMesh.receiveShadow = true;
    this.islandGroup.add(groundMesh);

    const profile = BIOME_LIGHTING[this.currentBiome] || BIOME_LIGHTING.mediterranean;
    if (this.isCaveMode) {
      this.oceanMesh.visible = false;
      const bgColor = new THREE.Color(profile.fogHex);
      this.scene.background = bgColor;
      this.scene.fog = new THREE.Fog(
        profile.fogHex,
        CONFIG.GRAPHICS?.FOG_NEAR_CAVE || 230,
        CONFIG.GRAPHICS?.FOG_FAR_CAVE || 920
      );

      this.islandGroup.add(buildCavePerimeter3D(island));

      if (island.exit) {
        const exitPortal = createCavePortalMesh3D(
          island.exit,
          true,
          island.palette?.crystal || '#38bdf8'
        );
        this.islandGroup.add(exitPortal);
        this.cavePortalMeshes.push(exitPortal);
      }

      const crystalHex = new THREE.Color(island.palette?.crystal || '#38bdf8').getHex();
      const lightCoords = [
        [island.size.w * 0.28, island.size.h * 0.34, crystalHex, 1.35],
        [island.size.w * 0.72, island.size.h * 0.34, crystalHex, 1.35],
        [island.size.w * 0.3, island.size.h * 0.72, 0xffa64a, 1.5],
        [island.size.w * 0.7, island.size.h * 0.72, 0xffa64a, 1.5]
      ];
      for (let i = 0; i < this.caveLights.length; i++) {
        const [lx, lz, col, inten] = lightCoords[i];
        this.caveLights[i].position.set(lx, 74, lz);
        this.caveLights[i].color.setHex(col);
        this.caveLights[i].userData.baseIntensity = inten;
        this.caveLights[i].intensity = inten;
      }
    } else {
      this.oceanMesh.visible = true;
      this.oceanMesh.position.set(island.size.w / 2, -3.5, island.size.h / 2);
      const deepColor = new THREE.Color(island.palette.waterDeep || '#0b3b5b');
      this.oceanMat.color.copy(deepColor);
      this.scene.background = deepColor.clone();
      this.scene.fog = new THREE.Fog(
        profile.fogHex,
        CONFIG.GRAPHICS?.FOG_NEAR_SURFACE || 540,
        CONFIG.GRAPHICS?.FOG_FAR_SURFACE || 1750
      );

      for (let i = 0; i < this.caveLights.length; i++) {
        this.caveLights[i].intensity = 0;
        this.caveLights[i].userData.baseIntensity = 0;
      }
    }

    for (const b of island.buildings || []) {
      this.islandGroup.add(createTownBuildingMesh3D(b));
    }
    for (const r of island.ruins || []) {
      this.islandGroup.add(createRuinMesh3D(r));
    }
    for (const npc of island.npcs || []) {
      this.islandGroup.add(createNpcMesh3D(npc));
    }

    if (!this.isCaveMode && island.cave?.entrance) {
      const crystalHex = island.cave.interior?.palette?.crystal || '#38bdf8';
      const entryPortal = createCavePortalMesh3D(island.cave.entrance, false, crystalHex);
      this.islandGroup.add(entryPortal);
      this.cavePortalMeshes.push(entryPortal);
    }

    for (const spot of island.resources?.fish || []) {
      const ringMat = markOwnedMat(
        new THREE.MeshBasicMaterial({
          color: 0xbaf0ff,
          transparent: true,
          opacity: 0.62,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      const ring = new THREE.Mesh(this.fishRippleGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(spot.x, 1.4, spot.y);
      this.islandGroup.add(ring);
      this.fishingRipples.push({ mesh: ring, phase: spot.x * 0.05 });
    }

    this.applyStaticBiomeLighting();
    this.updateMinimapAnchor();
  }

  applyStaticBiomeLighting() {
    const profile = BIOME_LIGHTING[this.currentBiome] || BIOME_LIGHTING.mediterranean;
    this.sunLight.color.setHex(profile.sunHex);
    this.sunLight.intensity = profile.sunIntensity;
    this.rimLight.color.setHex(profile.rimHex);
    this.rimLight.intensity = profile.rimIntensity;
    this.hemiLight.color.setHex(profile.hemiSky);
    this.hemiLight.groundColor.setHex(profile.hemiGround);
    this.hemiLight.intensity = profile.hemiIntensity;
    this.ambientLight.color.setHex(profile.ambientHex);
    this.ambientLight.intensity = profile.ambientIntensity;
    this.scene.environmentIntensity = profile.envIntensity ?? 1.0;
  }

  snapCameraTo(wx, wy) {
    this.camTarget.set(wx, 0, wy);
    this.lookAhead.x = 0;
    this.lookAhead.z = 0;
    this.camera.x = wx - this.w / 2;
    this.camera.y = wy - this.h / 2;
    this.applyCameraTransform(0, 0);
  }

  applyCameraTransform(shakeX, shakeZ) {
    const camCfg = CONFIG.CAMERA || {};
    const isMobile = this.w < 960 || this.h < 540;
    const zoomMult = isMobile ? (camCfg.MOBILE_ZOOM_MULT || 0.88) : 1.0;

    const baseHeight = this.isCaveMode
      ? (camCfg.CAVE_HEIGHT || 195)
      : (camCfg.SURFACE_HEIGHT || 225);
    const baseDistZ = this.isCaveMode
      ? (camCfg.CAVE_DISTANCE_Z || 185)
      : (camCfg.SURFACE_DISTANCE_Z || 215);

    const height = baseHeight * zoomMult;
    const distZ = baseDistZ * zoomMult;
    const targetY = camCfg.LOOK_TARGET_Y || 28;

    const focusX = this.camTarget.x + this.lookAhead.x;
    const focusZ = this.camTarget.z + this.lookAhead.z;

    this.cam3d.position.set(
      focusX + shakeX,
      height,
      focusZ + distZ + shakeZ
    );
    this.cam3d.lookAt(focusX + shakeX * 0.35, targetY, focusZ + shakeZ * 0.35);
  }

  screenToWorld(sx, sy) {
    this.ndc.x = (sx / Math.max(1, this.w)) * 2 - 1;
    this.ndc.y = -(sy / Math.max(1, this.h)) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.cam3d);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.rayHit);
    if (hit) {
      return { x: hit.x, y: hit.z };
    }
    return { x: this.camTarget.x, y: this.camTarget.z };
  }

  projectToScreen(wx, wy, wz) {
    this.projVec.set(wx, wy, wz).project(this.cam3d);
    if (this.projVec.z > 1) return null;
    return {
      x: (this.projVec.x * 0.5 + 0.5) * this.w,
      y: (-this.projVec.y * 0.5 + 0.5) * this.h
    };
  }

  triggerShake(amount = 5) {
    this.camera.shake = Math.max(this.camera.shake, amount);
  }

  /**
   * Máquina de estados de animación del héroe 3D (.glb):
   * Prioridad: Habilidad Activa (cast/aura/block) > Defensa al recibir golpe >
   * Recolección sincronizada (talar/picar) > Combo 1-2-3 > Locomoción (idle/walk/run).
   */
  updateHeroGLBAnimation(world, dt, timeSec) {
    const p = world.player;

    if (p.skillAnimTimer > 0) p.skillAnimTimer = Math.max(0, p.skillAnimTimer - dt);
    if (p.blockAnimTimer > 0) p.blockAnimTimer = Math.max(0, p.blockAnimTimer - dt);

    const targetRot = Math.PI / 2 - (p.angle ?? Math.PI / 2);
    const turnRate = p.locoMode === 'run' ? 11.0 : 13.5;
    this.heroRig.root.position.set(p.x, 0, p.y);
    this.heroRig.root.rotation.y = lerpAngle(this.heroRig.root.rotation.y, targetRot, dt * turnRate);

    let showAuraRing = false;
    let auraColor = 0xfacc15;

    if (!world.gatherSession?.active) {
      this.heroRig._lastGatherSessionId = 0;
    }

    const resetIdlePause = () => {
      this.heroRig._idlePhase = 'pause';
      this.heroRig._idleTimer = 0;
      this.heroRig._idleBreathDur = 0;
    };

    // 1. Habilidades activas (lanzar hechizo, aura tipo Goku, escudo protector)
    if (p.skillAnimTimer > 0 && p.skillAnimName) {
      resetIdlePause();
      const anim = p.skillAnimName;
      const isNewSkill = p.skillAnimSeq !== this.heroRig._lastSkillAnimSeq;
      this.heroRig._lastSkillAnimSeq = p.skillAnimSeq;
      this.heroRig.setAnimation(anim, isNewSkill, {
        fadeDuration: 0.07
      });
      if (anim === 'aura' || anim === 'block' || anim === 'cast') {
        showAuraRing = true;
        auraColor = anim === 'block' ? 0x38bdf8 : anim === 'cast' ? 0xf97316 : 0xfacc15;
      }
    }
    // 2. Defensa con escudo al recibir golpe (si no está atacando ni recolectando)
    else if (
      (p.blockAnimTimer > 0 || (p.hitFlash > 0.08 && p.swingTimer <= 0 && !world.gatherSession?.active)) &&
      this.heroRig.hasAnimation?.('block')
    ) {
      resetIdlePause();
      const isNewBlock = p.blockAnimSeq !== this.heroRig._lastBlockSeq;
      this.heroRig._lastBlockSeq = p.blockAnimSeq;
      this.heroRig.setAnimation('block', isNewBlock, {
        timeScale: HERO_ANIM_CONFIG.BLOCK_TIMESCALE,
        fadeDuration: 0.06
      });
      showAuraRing = true;
      auraColor = 0x60a5fa;
    }
    // 3. Recolección continua sincronizada con el frame de impacto de world.js
    else if (world.gatherSession?.active && world.gatherSession.node) {
      resetIdlePause();
      const gatherAnim = world.gatherSession.node.kind === 'tree' ? 'chop' : 'mine';
      const gatherScale =
        gatherAnim === 'chop' ? HERO_ANIM_CONFIG.CHOP_TIMESCALE : HERO_ANIM_CONFIG.MINE_TIMESCALE;
      const isNewGather = world.gatherSession.sessionId !== this.heroRig._lastGatherSessionId;
      this.heroRig._lastGatherSessionId = world.gatherSession.sessionId;
      this.heroRig.setAnimation(gatherAnim, isNewGather, {
        loop: THREE.LoopRepeat,
        timeScale: gatherScale,
        fadeDuration: 0.08
      });
    }
    // 4. Ataques, combos de 3 golpes y golpes manuales de recolección
    else if (p.swingTimer > 0) {
      resetIdlePause();
      const isNewSwing = p.swingSeq !== this.heroRig._lastSwingSeq;
      this.heroRig._lastSwingSeq = p.swingSeq;

      let swingAnim = p.swingAnim || null;
      if (!swingAnim) {
        if (p.swingKind === 'tree' || p.swingKind === 'chop') {
          swingAnim = 'chop';
        } else if (p.swingKind === 'rock' || p.swingKind === 'mine') {
          swingAnim = 'mine';
        } else {
          const step = ((p.comboStep || 0) % 3 + 3) % 3;
          swingAnim = step === 2 ? 'attack3' : step === 1 ? 'attack2' : 'attack1';
        }
      }

      this.heroRig.setAnimation(swingAnim, isNewSwing, {
        fadeDuration: 0.06
      });
    }
    // 5. Locomoción base (Idle con pausa estática / Walk / Run)
    else {
      const mag = p.moveMagnitude || 0;
      if (mag < HERO_ANIM_CONFIG.IDLE_DEADZONE) {
        p.locoMode = 'idle';
        if (!this.heroRig._idlePhase) {
          resetIdlePause();
        }
        this.heroRig._idleTimer += dt;

        if (this.heroRig._idlePhase === 'pause') {
          this.heroRig.setAnimation('idle', false, {
            staticHold: true,
            holdTime: 0,
            fadeDuration: 0.22
          });
          if (this.heroRig._idleTimer >= HERO_ANIM_CONFIG.IDLE_STATIC_PAUSE_SEC) {
            this.heroRig._idlePhase = 'breathe';
            this.heroRig._idleTimer = 0;
            this.heroRig._idleBreathDur = this.heroRig.setAnimation('idle', true, {
              loop: THREE.LoopOnce,
              clampWhenFinished: true,
              timeScale: HERO_ANIM_CONFIG.IDLE_PLAY_TIMESCALE,
              fadeDuration: 0.24
            });
          }
        } else {
          const breathDur = Math.max(0.6, this.heroRig._idleBreathDur || 2.0);
          if (this.heroRig._idleTimer >= breathDur) {
            this.heroRig._idlePhase = 'pause';
            this.heroRig._idleTimer = 0;
            this.heroRig.setAnimation('idle', false, {
              staticHold: true,
              fadeDuration: 0.24
            });
          }
        }
      } else {
        resetIdlePause();
        if (p.locoMode === 'run') {
          if (mag < HERO_ANIM_CONFIG.RUN_TO_WALK) p.locoMode = 'walk';
        } else {
          p.locoMode = mag > HERO_ANIM_CONFIG.WALK_TO_RUN ? 'run' : 'walk';
        }

        if (p.locoMode === 'run') {
          const runT = Math.max(
            0,
            Math.min(1, (mag - HERO_ANIM_CONFIG.RUN_TO_WALK) / (1.0 - HERO_ANIM_CONFIG.RUN_TO_WALK))
          );
          const runScale =
            HERO_ANIM_CONFIG.RUN_TIMESCALE_MIN +
            runT * (HERO_ANIM_CONFIG.RUN_TIMESCALE_MAX - HERO_ANIM_CONFIG.RUN_TIMESCALE_MIN);
          this.heroRig.setAnimation('run', false, { timeScale: runScale, fadeDuration: 0.16 });
        } else {
          const walkT = Math.max(
            0,
            Math.min(
              1,
              (mag - HERO_ANIM_CONFIG.IDLE_DEADZONE) /
                (HERO_ANIM_CONFIG.WALK_TO_RUN - HERO_ANIM_CONFIG.IDLE_DEADZONE)
            )
          );
          const walkScale =
            HERO_ANIM_CONFIG.WALK_TIMESCALE_MIN +
            walkT * (HERO_ANIM_CONFIG.WALK_TIMESCALE_MAX - HERO_ANIM_CONFIG.WALK_TIMESCALE_MIN);
          this.heroRig.setAnimation('walk', false, { timeScale: walkScale, fadeDuration: 0.15 });
        }
      }
    }

    if (this.heroAuraRing) {
      this.heroAuraRing.visible = showAuraRing;
      if (showAuraRing) {
        const pulse = 1 + Math.sin(timeSec * 11) * 0.12;
        this.heroAuraRing.position.set(p.x, 2.0, p.y);
        this.heroAuraRing.scale.setScalar(pulse);
        this.heroAuraRing.rotation.z = timeSec * 2.4;
        this.heroAuraMat.color.setHex(auraColor);
      }
    }
  }

  syncWorldEntities(world, timeSec, dt) {
    const isl = world.island;
    const now = Date.now();

    for (let i = 0; i < world.nodes.length; i++) {
      const n = world.nodes[i];
      let entry = this.nodeMeshes.get(n);
      if (!entry) {
        entry = createNodeMesh3D(n);
        this.islandGroup.add(entry.group);
        this.nodeMeshes.set(n, entry);
      }
      entry.update(n, timeSec);
    }

    const farmState = state.farms[isl.id] || {};
    const activeFarmKeys = this._activeFarmKeys;
    activeFarmKeys.clear();
    for (const plot of world.getAllFarmPlots()) {
      activeFarmKeys.add(plot.key);
      let entry = this.farmMeshes.get(plot.key);
      if (!entry) {
        entry = createFarmPlotMesh3D(plot);
        this.islandGroup.add(entry.group);
        this.farmMeshes.set(plot.key, entry);
      }
      entry.update(farmState[plot.key], now, timeSec);
    }
    for (const [key, entry] of this.farmMeshes.entries()) {
      if (!activeFarmKeys.has(key)) {
        this.islandGroup.remove(entry.group);
        this.farmMeshes.delete(key);
      }
    }

    if (!this.isCaveMode) {
      const constructions = getIslandConstructions(isl.id);
      const activeUids = this._activeConstUids;
      activeUids.clear();
      for (let i = 0; i < constructions.length; i++) {
        const c = constructions[i];
        const def = GameData.buildingMap[c.type];
        if (!def || def.isFarmPlot) continue;
        activeUids.add(c.uid);
        let mesh = this.constructionMeshes.get(c.uid);
        const curLv = c.level || 1;
        if (mesh && !mesh.userData.isGLB && mesh.userData.builtLevel !== curLv) {
          this.islandGroup.remove(mesh);
          this.constructionMeshes.delete(c.uid);
          mesh = null;
        }
        if (!mesh) {
          if (modelLoader.hasReadyModel(c.type)) {
            const glbInst = modelLoader.createInstance(c.type);
            mesh = glbInst.root;
            mesh.position.set(c.x, 0, c.y);
            mesh.userData.isGLB = true;
            mesh.userData.builtLevel = curLv;
            mesh.userData.labelY = (def.h || 52) + 10;
          } else {
            mesh = createConstructionMesh3D(c, def);
          }
          mesh.userData.constructionType = c.type;
          this.islandGroup.add(mesh);
          this.constructionMeshes.set(c.uid, mesh);
        }
        if (mesh.userData.spinTarget) {
          const baseY = mesh.userData.spinBaseY ?? 34;
          mesh.userData.spinTarget.rotation.y = timeSec * 1.4;
          mesh.userData.spinTarget.position.y = baseY + Math.sin(timeSec * 3) * 3;
        }
        if (mesh.userData.flameTarget) {
          if (mesh.userData.isFurnace) {
            const lit = refuge.isFurnaceLit(c.uid);
            mesh.userData.flameTarget.visible = lit;
            if (lit) {
              const flk = 0.85 + Math.sin(timeSec * 14 + c.x) * 0.22;
              mesh.userData.flameTarget.scale.set(
                0.95 + Math.cos(timeSec * 10) * 0.1,
                flk,
                0.95 + Math.sin(timeSec * 10) * 0.1
              );
            }
          } else {
            const flk = 0.88 + Math.sin(timeSec * 11 + c.x) * 0.16;
            mesh.userData.flameTarget.scale.set(
              0.92 + Math.cos(timeSec * 9) * 0.08,
              flk,
              0.92 + Math.sin(timeSec * 9) * 0.08
            );
          }
        }
      }
      for (const [uid, mesh] of this.constructionMeshes.entries()) {
        if (!activeUids.has(uid)) {
          this.disposeGroupResources(mesh);
          this.islandGroup.remove(mesh);
          this.constructionMeshes.delete(uid);
        }
      }
    }

    for (let i = 0; i < this.cavePortalMeshes.length; i++) {
      const portal = this.cavePortalMeshes[i];
      const ud = portal.userData;
      if (ud.floorRing) {
        ud.floorRing.scale.setScalar(0.95 + Math.sin(timeSec * 3.2 + i) * 0.07);
      }
      if (ud.torchFlames) {
        for (let f = 0; f < ud.torchFlames.length; f++) {
          const fl = ud.torchFlames[f];
          fl.scale.set(
            0.92 + Math.cos(timeSec * 12 + f) * 0.1,
            0.86 + Math.sin(timeSec * 15 + f * 2) * 0.22,
            0.92 + Math.sin(timeSec * 11 + f) * 0.1
          );
        }
      }
    }

    const stats = getPlayerStats();
    const maxPlus =
      typeof stats.maxGearRefinePlus === 'number'
        ? stats.maxGearRefinePlus
        : Math.max(0, (stats.weaponUpgradeLv || 1) - 1, (stats.armorUpgradeLv || 1) - 1);

    if (this.heroRig.isGLB) {
      const p = world.player;
      this.updateHeroGLBAnimation(world, dt, timeSec);

      syncHeroVisualEquipment(
        this.heroRig,
        state,
        stats,
        createHeldItemMesh3D,
        building.isBuildMode(),
        createProceduralArmorPiece3D
      );

      if (p.hitFlash > 0) {
        this.heroRig.setTint(0xff4433, 0.78);
      } else if (p.skillAnimTimer > 0 && p.skillAnimName === 'aura') {
        this.heroRig.setTint(0xfacc15, 0.45 + Math.sin(timeSec * 16) * 0.18);
      } else {
        this.heroRig.setTint(0x000000, 0);
        this.heroRig.setRefineGlow(maxPlus, timeSec);
      }
      this.heroRig.update(dt);
    } else {
      if (this.heroAuraRing) this.heroAuraRing.visible = false;
      this.heroRig.updateStyle(stats);
      this.heroRig.animate(world.player, timeSec, dt);
    }

    if (this.heroRefineVfx) {
      this.heroRefineVfx.group.position.set(world.player.x, 0, world.player.y);
      this.heroRefineVfx.setRefineState(maxPlus, stats.highRefineCount || 0);
      this.heroRefineVfx.update(dt, timeSec, this.cam3d);
    }

    const activeEnemyUids = this._activeEnemyUids;
    activeEnemyUids.clear();
    let auraIdx = 0;

    for (let i = 0; i < combat.enemies.length; i++) {
      const en = combat.enemies[i];
      activeEnemyUids.add(en.uid);
      let rig = this.enemyRigs.get(en.uid);
      if (!rig) {
        const def = GameData.enemies[en.type];
        if (!def) continue;
        const lookupKey = en.modelKey || en.type;
        const fallbackType = en.fallbackRigType || en.type;
        rig = modelLoader.hasReadyModel(lookupKey)
          ? modelLoader.createInstance(lookupKey)
          : createEnemyRig3D(fallbackType, def, en);
        rig.enemyType = en.type;
        rig.lookupKey = lookupKey;
        this.dynamicGroup.add(rig.root);
        this.enemyRigs.set(en.uid, rig);
      }

      if (rig.isGLB) {
        const visible = !en.dead || en.deathAnim > 0;
        rig.root.visible = visible;
        if (visible) {
          const targetRot = Math.PI / 2 - (en.angle ?? Math.PI / 2);
          rig.root.position.set(en.x, en.dead ? (en.deathZ || 0) : 0, en.y);
          rig.root.rotation.y = lerpAngle(rig.root.rotation.y, targetRot, dt * 10);
          const animName = en.dead
            ? 'death'
            : en.attackAnimTimer > 0
              ? 'attack'
              : en.windupTimer > 0
                ? 'idle'
                : 'walk';
          rig.setAnimation(animName);
          rig.setTint(en.hitFlash > 0 ? 0xffffff : 0x000000, en.hitFlash > 0 ? 0.72 : 0);
          rig.update(dt);
        }
      } else {
        rig.animate(en, timeSec, dt);
      }

      if (!en.dead && (en.isBoss || en.isHeroElite)) {
        let aura = this.bossAuraPool[auraIdx++];
        if (!aura) {
          const mat = new THREE.MeshBasicMaterial({
            color: 0xf97316,
            transparent: true,
            opacity: 0.58,
            side: THREE.DoubleSide,
            depthWrite: false
          });
          aura = new THREE.Mesh(this.auraGeo, mat);
          aura.rotation.x = -Math.PI / 2;
          aura.position.y = 1.6;
          this.fxGroup.add(aura);
          this.bossAuraPool.push(aura);
        }
        const baseR = en.isBoss ? (en.radius || 28) * 1.45 : (en.radius || 20) * 1.3;
        const pulse = 1 + Math.sin(timeSec * (en.isBoss ? 4.5 : 3.2) + i) * 0.08;
        aura.visible = true;
        aura.position.set(en.x, 1.6, en.y);
        aura.scale.setScalar(baseR * pulse);
        aura.material.color.setHex(en.isBoss ? 0xf97316 : 0xf5c85b);
        aura.material.opacity = en.isBoss ? 0.66 : 0.45;
      }
    }
    for (const [uid, rig] of this.enemyRigs.entries()) {
      if (!activeEnemyUids.has(uid)) {
        rig.dispose?.();
        this.dynamicGroup.remove(rig.root);
        this.enemyRigs.delete(uid);
      }
    }
    for (let i = auraIdx; i < this.bossAuraPool.length; i++) {
      this.bossAuraPool[i].visible = false;
    }

    const activeLootUids = this._activeLootUids;
    activeLootUids.clear();
    for (let i = 0; i < worldLoot.items.length; i++) {
      const it = worldLoot.items[i];
      activeLootUids.add(it.uid);
      let mesh = this.lootMeshes.get(it.uid);
      if (!mesh) {
        const lootItemId = it.id || it.itemId || '';
        if (WOOD_LOOT_ITEMS.has(lootItemId) && modelLoader.hasReadyModel('prop_madera')) {
          const inst = modelLoader.createInstance('prop_madera');
          if (inst && inst.root) {
            mesh = inst.root;
            mesh.userData.isGLB = true;
            mesh.userData.modelKey = 'prop_madera';
          }
        }
        if (!mesh) {
          mesh = createLootMesh3D(it);
        }
        mesh.userData.itemId = lootItemId;
        if (it.isRecipeScroll || it.kind === 'gear') {
          const beamColor = it.isRecipeScroll ? 0xfde047 : 0x38bdf8;
          const beamH = it.isRecipeScroll ? 78 : 54;
          const beamMat = markOwnedMat(
            new THREE.MeshBasicMaterial({
              color: beamColor,
              transparent: true,
              opacity: it.isRecipeScroll ? 0.34 : 0.24,
              side: THREE.DoubleSide,
              depthWrite: false,
              blending: THREE.AdditiveBlending
            })
          );
          const beam = new THREE.Mesh(
            it.isRecipeScroll ? this.lootBeamScrollGeo : this.lootBeamGearGeo,
            beamMat
          );
          beam.position.y = beamH * 0.5;
          mesh.add(beam);
          mesh.userData.lootBeam = beam;
        }
        this.dynamicGroup.add(mesh);
        this.lootMeshes.set(it.uid, mesh);
      }
      mesh.position.set(it.x, it.z, it.y);
      mesh.rotation.y = it.rotY;
      if (mesh.userData.shimmer) {
        mesh.userData.shimmer.rotation.z = timeSec * 1.6;
        mesh.userData.shimmer.scale.setScalar(0.95 + Math.sin(timeSec * 4 + i) * 0.08);
      }
      if (mesh.userData.lootBeam) {
        mesh.userData.lootBeam.material.opacity =
          (it.isRecipeScroll ? 0.30 : 0.20) + Math.sin(timeSec * 4.5 + i) * 0.09;
      }
    }
    for (const [uid, mesh] of this.lootMeshes.entries()) {
      if (!activeLootUids.has(uid)) {
        this.disposeLootNode(mesh);
        this.dynamicGroup.remove(mesh);
        this.lootMeshes.delete(uid);
      }
    }

    for (let i = 0; i < this.fishingRipples.length; i++) {
      const fr = this.fishingRipples[i];
      const sc = 0.7 + ((timeSec * 0.9 + fr.phase) % 1) * 1.1;
      fr.mesh.scale.setScalar(sc);
      fr.mesh.material.opacity = Math.max(0, 0.7 - (sc - 0.7) * 0.6);
    }
  }

  updateFX3D(world, timeSec) {
    if (world.nearestTarget && !building.isBuildMode()) {
      const t = world.nearestTarget;
      const isEnemy = t.kind === 'enemy';
      const isCavePortal = t.kind === 'cave_enter' || t.kind === 'cave_exit';
      this.targetRing.visible = true;
      this.targetRing.position.set(t.x, 1.8, t.y);
      const pulse = 1 + Math.sin(timeSec * 6.5) * 0.08;
      this.targetRing.scale.setScalar(isCavePortal ? pulse * 1.35 : pulse);
      this.targetRingMat.color.setHex(
        isEnemy ? 0xef5347 : isCavePortal ? 0x38bdf8 : 0xf5c85b
      );
    } else {
      this.targetRing.visible = false;
    }

    if (world.moveTarget && world.moveTarget.ripple > 0) {
      const p = 1 - world.moveTarget.ripple;
      this.moveRipple.visible = true;
      this.moveRipple.position.set(world.moveTarget.x, 1.5, world.moveTarget.y);
      this.moveRipple.scale.setScalar(0.6 + p * 1.8);
      this.moveRippleMat.opacity = world.moveTarget.ripple * 0.82;
    } else {
      this.moveRipple.visible = false;
    }

    if (building.isBuildMode() && building.activeType) {
      const def = GameData.buildingMap[building.activeType];
      if (def) {
        this.buildGhostBox.visible = true;
        this.buildGhostBox.scale.set(def.w || 54, 1, def.h || 54);
        this.buildGhostBox.position.set(building.ghost.x, 17, building.ghost.y);
        this.buildGhostMat.color.setHex(building.ghost.valid ? 0x56c286 : 0xef5347);
      }
    } else {
      this.buildGhostBox.visible = false;
    }

    let tIdx = 0;
    for (let i = 0; i < combat.enemies.length; i++) {
      const en = combat.enemies[i];
      if (en.dead || en.windupTimer <= 0 || en.windupDuration <= 0) continue;
      let pair = this.telegraphPool[tIdx++];
      if (!pair) {
        const outerMat = new THREE.MeshBasicMaterial({
          color: 0xf87171,
          transparent: true,
          opacity: 0.3,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const innerMat = new THREE.MeshBasicMaterial({
          color: 0xf97316,
          transparent: true,
          opacity: 0.5,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const outer = new THREE.Mesh(this.telegraphCircleGeo, outerMat);
        outer.rotation.x = -Math.PI / 2;
        outer.position.y = 1.4;
        const inner = new THREE.Mesh(this.telegraphCircleGeo, innerMat);
        inner.rotation.x = -Math.PI / 2;
        inner.position.y = 1.7;
        this.fxGroup.add(outer, inner);
        pair = { outer, inner, outerMat, innerMat };
        this.telegraphPool.push(pair);
      }
      const prog = Math.max(0.05, Math.min(1, 1 - en.windupTimer / en.windupDuration));
      const r = en.telegraphRadius || 32;
      pair.outer.visible = true;
      pair.inner.visible = true;
      pair.outer.position.set(en.telegraphX, 1.4, en.telegraphY);
      pair.outer.scale.setScalar(r);
      pair.inner.position.set(en.telegraphX, 1.7, en.telegraphY);
      pair.inner.scale.setScalar(r * prog);
      pair.innerMat.color.setHex(
        en.telegraphKind === 'slam' || en.telegraphKind === 'boss_charge' ? 0xf97316 : 0xef4444
      );
    }
    for (let i = tIdx; i < this.telegraphPool.length; i++) {
      this.telegraphPool[i].outer.visible = false;
      this.telegraphPool[i].inner.visible = false;
    }

    let sIdx = 0;
    for (let i = 0; i < world.slashEffects.length; i++) {
      const fx = world.slashEffects[i];
      const alpha = Math.max(0, Math.min(1, fx.life));
      if (alpha <= 0.01) continue;
      let mesh = this.slashPool[sIdx++];
      if (!mesh) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xf5c85b,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        mesh = new THREE.Mesh(this.ringGeo, mat);
        mesh.rotation.x = -Math.PI / 2;
        this.fxGroup.add(mesh);
        this.slashPool.push(mesh);
      }
      const isArc = fx.kind === 'arc';
      const targetGeo = isArc ? this.arcGeo : this.ringGeo;
      if (mesh.geometry !== targetGeo) mesh.geometry = targetGeo;
      mesh.visible = true;
      mesh.material.color.set(fx.color || '#f5c85b');
      mesh.material.opacity = alpha * 0.88;
      const expand =
        fx.kind === 'shockwave' ? 0.35 + (1 - alpha) * 0.85 : 0.85 + (1 - alpha) * 0.25;
      mesh.position.set(fx.x, fx.kind === 'shockwave' ? 2 : 18, fx.y);
      mesh.rotation.z = isArc ? -(fx.angle || 0) : timeSec * 6;
      mesh.scale.setScalar((fx.radius || 46) * expand);
    }
    for (let i = sIdx; i < this.slashPool.length; i++) {
      this.slashPool[i].visible = false;
    }

    let pIdx = 0;
    for (let i = 0; i < combat.projectiles.length; i++) {
      const pr = combat.projectiles[i];
      let mesh = this.projPool[pIdx++];
      if (!mesh) {
        mesh = new THREE.Mesh(
          this.projGeo,
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        mesh.rotation.x = Math.PI / 2;
        this.fxGroup.add(mesh);
        this.projPool.push(mesh);
      }
      mesh.visible = true;
      mesh.material.color.set(pr.color || '#fef08a');
      if (pr.kind === 'bolt') {
        mesh.scale.set(1.7, 0.55, 1.7);
      } else {
        mesh.scale.set(1, 1, 1);
      }
      mesh.position.set(pr.x, 24, pr.y);
      mesh.rotation.z = -pr.angle + Math.PI / 2;
    }
    for (let i = pIdx; i < this.projPool.length; i++) {
      this.projPool[i].visible = false;
    }
  }

  hitTestLootLabel(sx, sy) {
    const pad = 8;
    for (let i = this.lootLabelBoxes.length - 1; i >= 0; i--) {
      const box = this.lootLabelBoxes[i];
      if (
        sx >= box.x - pad &&
        sx <= box.x + box.w + pad &&
        sy >= box.y - pad &&
        sy <= box.y + box.h + pad
      ) {
        return box.loot;
      }
    }
    return null;
  }

  updateLighting(world, timeSec) {
    const p = world.player;
    const flicker = 0.94 + Math.sin(timeSec * 9.5) * 0.06;

    this.sunLight.position.set(p.x - 240, 460, p.y + 210);
    this.sunLight.target.position.set(p.x, 0, p.y);
    this.rimLight.position.set(p.x + 220, 260, p.y - 240);
    this.rimLight.target.position.set(p.x, 24, p.y);

    if (this.isCaveMode) {
      this.heroTorch.position.set(p.x, 60, p.y);
      this.heroTorch.intensity = 2.65 * flicker;
      for (let i = 0; i < this.caveLights.length; i++) {
        const cl = this.caveLights[i];
        const baseI = cl.userData.baseIntensity || 0;
        if (baseI > 0) {
          cl.intensity = baseI * (0.92 + Math.sin(timeSec * 6.5 + i * 1.7) * 0.08);
        }
      }
    } else {
      this.heroTorch.intensity = 0;
    }
  }

  renderOverlay2D(world) {
    const ctx = this.octx;
    ctx.clearRect(0, 0, this.w, this.h);
    this.lootLabelBoxes.length = 0;
    const isl = world.island;
    if (!isl) return;

    const drawPlaque = (
      sx,
      sy,
      label,
      borderColor = 'rgba(215, 168, 92, 0.55)',
      textColor = '#f7efe0'
    ) => {
      const tw = ctx.measureText(label).width + 14;
      ctx.fillStyle = 'rgba(14, 11, 8, 0.84)';
      drawRoundedRectPath(ctx, sx - tw / 2, sy - 11, tw, 17, 5);
      ctx.fill();
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = textColor;
      ctx.fillText(label, sx, sy + 1);
    };

    ctx.textAlign = 'center';
    const px = world.player.x;
    const py = world.player.y;

    // 0. Placa de entrada / salida de Cueva de Minería
    ctx.font = '700 11px Inter, system-ui, sans-serif';
    if (!this.isCaveMode && isl.cave?.entrance) {
      const ent = isl.cave.entrance;
      if (Math.hypot(ent.x - px, ent.y - py) < 260) {
        const pos = this.projectToScreen(ent.x, 76, ent.y);
        if (pos) {
          drawPlaque(pos.x, pos.y, ent.label || isl.cave.name, 'rgba(56, 189, 248, 0.85)', '#bae6fd');
        }
      }
    } else if (this.isCaveMode && isl.exit) {
      const ex = isl.exit;
      if (Math.hypot(ex.x - px, ex.y - py) < 260) {
        const pos = this.projectToScreen(ex.x, 76, ex.y);
        if (pos) {
          drawPlaque(pos.x, pos.y, ex.label || 'Salir de la Cueva', 'rgba(250, 204, 21, 0.85)', '#fef08a');
        }
      }
    }

    // 1. Placas de edificios (Safety / Muelle)
    ctx.font = '700 10.5px Inter, system-ui, sans-serif';
    for (const b of isl.buildings || []) {
      const title = b.label || b.name;
      if (!title) continue;
      const bx = b.x + b.w / 2;
      const by = b.y + b.h / 2;
      if (Math.hypot(bx - px, by - py) > 175) continue;
      const yH = b.type === 'dock' ? 24 : 84;
      const pos = this.projectToScreen(bx, yH, by);
      if (!pos || pos.x < -80 || pos.x > this.w + 80 || pos.y < -30 || pos.y > this.h + 30) continue;
      drawPlaque(pos.x, pos.y, title, 'rgba(245, 200, 91, 0.65)', '#f6dfa4');
    }

    // 2. Placas de construcciones del jugador
    if (!this.isCaveMode) {
      ctx.font = '600 10px Inter, system-ui, sans-serif';
      const constructions = getIslandConstructions(isl.id);
      for (let i = 0; i < constructions.length; i++) {
        const c = constructions[i];
        const def = GameData.buildingMap[c.type];
        if (!def || def.isFarmPlot) continue;
        if (Math.hypot(c.x - px, c.y - py) > 160) continue;
        const mesh = this.constructionMeshes.get(c.uid);
        const labelY = mesh?.userData?.labelY || 58;
        const pos = this.projectToScreen(c.x, labelY, c.y);
        if (!pos || pos.x < -80 || pos.x > this.w + 80 || pos.y < -30 || pos.y > this.h + 30) continue;
        const lv = c.level || 1;
        const displayName =
          c.type === 'storage_chest'
            ? `Baúl Nv.${lv}`
            : `${def.levelNames?.[lv - 1] || def.name} ${'★'.repeat(lv)}`;
        drawPlaque(pos.x, pos.y, displayName, 'rgba(86, 194, 134, 0.68)', '#e2f8ec');

        if (c.type === 'furnace') {
          const outQty = refuge.getFurnaceOutputTotal(c.uid);
          const lit = refuge.isFurnaceLit(c.uid);
          if (outQty > 0) {
            drawPlaque(pos.x, pos.y - 19, `+${outQty} refinados`, 'rgba(245, 200, 91, 0.9)', '#fde68a');
          } else if (lit) {
            drawPlaque(pos.x, pos.y - 19, 'Fundiendo...', 'rgba(249, 115, 22, 0.9)', '#fed7aa');
          }
        } else if (c.storedLoot) {
          let totalLoot = 0;
          for (const k in c.storedLoot) {
            totalLoot += c.storedLoot[k] || 0;
          }
          if (totalLoot > 0) {
            drawPlaque(pos.x, pos.y - 19, `+${totalLoot} botín`, 'rgba(245, 200, 91, 0.85)', '#fde68a');
          }
        }
      }
    }

    // 3. Fantasma de construcción
    if (building.isBuildMode() && building.activeType) {
      const def = GameData.buildingMap[building.activeType];
      if (def) {
        const pos = this.projectToScreen(building.ghost.x, 42, building.ghost.y);
        if (pos) {
          ctx.font = '700 11px Inter, system-ui, sans-serif';
          const ok = building.ghost.valid;
          const msg = ok ? `✓ ${def.name}` : `✕ ${building.ghost.reason || 'Bloqueado'}`;
          drawPlaque(
            pos.x,
            pos.y,
            msg,
            ok ? 'rgba(86, 194, 134, 0.9)' : 'rgba(239, 83, 71, 0.9)',
            ok ? '#a7f3d0' : '#fecaca'
          );
        }
      }
    }

    // 4. Etiquetas de NPCs (solo cerca)
    ctx.font = '600 10.5px Inter, system-ui, sans-serif';
    for (const npc of isl.npcs || []) {
      if (Math.hypot(npc.x - px, npc.y - py) > 155) continue;
      const pos = this.projectToScreen(npc.x, 54, npc.y);
      if (!pos || pos.x < -60 || pos.x > this.w + 60 || pos.y < -40 || pos.y > this.h + 40) continue;
      drawPlaque(pos.x, pos.y, npc.name);
    }

    // 5. Contador de cargas y barra de extracción (elevada al recolectar para no tapar los brazos)
    const activeGather = world.gatherSession?.active ? world.gatherSession : null;
    const nearNodeRef =
      world.nearestNode ||
      (world.nearestTarget && (world.nearestTarget.kind === 'tree' || world.nearestTarget.kind === 'rock')
        ? world.nearestTarget.ref
        : null);
    const selectedNodeRef = world.selectedNode || null;
    ctx.font = '700 10.5px Inter, system-ui, sans-serif';

    for (let i = 0; i < world.nodes.length; i++) {
      const n = world.nodes[i];
      if (n.depleted) continue;
      const isGathering = Boolean(activeGather && activeGather.node === n);
      const isSelected = n === selectedNodeRef;
      const isTargeted = n === nearNodeRef;
      const maxC = Math.max(1, n.maxCharges || n.maxHp || 10);
      const curC = Math.max(0, n.charges ?? n.hp ?? maxC);
      const isDamaged = curC < maxC;
      const dist = Math.hypot(n.x - px, n.y - py);
      if (!isGathering && !isSelected && !isTargeted && !isDamaged && dist > 190 && !(n.isRichVein && dist < 290)) {
        continue;
      }

      const scaleH = n.visualScale || 1;
      const yAnchor = (n.kind === 'tree' ? 68 : 42) * scaleH + (isGathering ? 28 : 0);
      const pos = this.projectToScreen(n.x, yAnchor, n.y);
      if (!pos || pos.x < -75 || pos.x > this.w + 75 || pos.y < 14 || pos.y > this.h - 14) continue;

      const itemObj = GameData.itemMap[n.item];
      const prefix = n.isRichVein ? '★' : n.kind === 'tree' ? '🪓' : '⛏️';
      const badgeLabel = `${prefix} ${itemObj?.name || n.item} · ${curC}/${maxC}`;
      drawPlaque(
        pos.x,
        pos.y - 11,
        badgeLabel,
        isGathering
          ? activeGather.auto
            ? 'rgba(245, 200, 91, 0.96)'
            : 'rgba(86, 194, 134, 0.92)'
          : isSelected || isTargeted
            ? 'rgba(246, 204, 98, 0.88)'
            : n.isRichVein
              ? 'rgba(56, 189, 248, 0.9)'
              : 'rgba(182, 148, 92, 0.58)',
        isGathering || isSelected || isTargeted ? '#fff8dc' : n.isRichVein ? '#bae6fd' : '#f3ece0'
      );

      const bw = isGathering || isSelected || isTargeted ? 60 : 46;
      const bh = 5;
      const chargeRatio = Math.max(0, Math.min(1, curC / maxC));
      ctx.fillStyle = 'rgba(10, 12, 16, 0.9)';
      ctx.fillRect(pos.x - bw / 2 - 1, pos.y + 1, bw + 2, bh + 2);
      ctx.fillStyle = n.kind === 'tree' ? '#4ade80' : n.isRichVein ? '#38bdf8' : '#f5c85b';
      ctx.fillRect(pos.x - bw / 2, pos.y + 2, bw * chargeRatio, bh);

      if (isGathering) {
        const progRatio = Math.max(0, Math.min(1, activeGather.elapsed / Math.max(0.1, activeGather.duration)));
        ctx.fillStyle = 'rgba(10, 12, 16, 0.92)';
        ctx.fillRect(pos.x - bw / 2 - 1, pos.y + 9, bw + 2, 5);
        ctx.fillStyle = activeGather.attackedAlertTimer > 0 ? '#ef4444' : '#38bdf8';
        ctx.fillRect(pos.x - bw / 2, pos.y + 10, bw * progRatio, 3);
      }
    }

    // 6. Barras de vida de Enemigos, Élites y Monstruos Finales (con HP numérico en Jefes/Élites)
    for (let i = 0; i < combat.enemies.length; i++) {
      const en = combat.enemies[i];
      if (en.dead) continue;
      const isSpecial = Boolean(en.isHeroElite || en.isBoss);
      if (en.hp >= en.maxHp && !isSpecial) continue;

      const yOff = en.isBoss ? 100 : en.isHeroElite ? 76 : 58;
      const pos = this.projectToScreen(en.x, yOff, en.y);
      if (!pos || pos.x < -100 || pos.x > this.w + 100 || pos.y < 14 || pos.y > this.h - 14) continue;

      if (isSpecial) {
        ctx.font = en.isBoss ? '800 11px Inter, system-ui, sans-serif' : '700 10px Inter, system-ui, sans-serif';
        const hpStr = `${formatCompactHp(en.hp)}/${formatCompactHp(en.maxHp)}`;
        const tag = en.isBoss ? `👑 ${en.name} · ${hpStr}` : `★ ${en.name} · ${hpStr}`;
        const tw = ctx.measureText(tag).width + 14;
        ctx.fillStyle = 'rgba(10, 9, 8, 0.88)';
        ctx.fillRect(pos.x - tw / 2, pos.y - 19, tw, 15);
        ctx.strokeStyle = en.isBoss ? '#f97316' : '#d4a64a';
        ctx.lineWidth = en.isBoss ? 1.2 : 0.9;
        ctx.strokeRect(pos.x - tw / 2, pos.y - 19, tw, 15);
        ctx.fillStyle = en.isBoss ? '#fde047' : '#f5d27a';
        ctx.fillText(tag, pos.x, pos.y - 8);
      }

      const bw = en.isBoss ? 88 : en.isHeroElite ? 58 : 42;
      const bh = en.isBoss ? 7 : isSpecial ? 5 : 4;
      const ratio = Math.max(0, Math.min(1, en.hp / Math.max(1, en.maxHp)));
      ctx.fillStyle = 'rgba(10, 8, 7, 0.92)';
      ctx.fillRect(pos.x - bw / 2 - 1, pos.y - 1, bw + 2, bh + 2);
      ctx.fillStyle = en.isBoss ? '#ea580c' : '#c82828';
      ctx.fillRect(pos.x - bw / 2, pos.y, bw * ratio, bh);
      ctx.strokeStyle = isSpecial ? '#d4a64a' : 'rgba(180, 148, 92, 0.5)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(pos.x - bw / 2 - 1, pos.y - 1, bw + 2, bh + 2);
    }

    // 7. Etiquetas de botín en suelo (máximo 6 visibles por prioridad + distancia)
    if (worldLoot.items.length > 0) {
      ctx.font = '700 10.5px Inter, system-ui, sans-serif';
      const labelEntries = [];
      for (let i = 0; i < worldLoot.items.length; i++) {
        const it = worldLoot.items[i];
        const dist = Math.hypot(it.x - px, it.y - py);
        if (dist > 340 && !it.isRecipeScroll && it.kind !== 'gear') continue;
        const pos = this.projectToScreen(it.x, (it.z || 0) + 18, it.y);
        if (!pos || pos.x < -90 || pos.x > this.w + 90 || pos.y < 16 || pos.y > this.h - 16) continue;
        const text = it.isRecipeScroll ? `📜 ${it.name}` : it.name;
        const tw = Math.ceil(ctx.measureText(text).width) + 14;
        const th = 17;
        labelEntries.push({
          loot: it,
          priority: getLootLabelPriority(it),
          dist,
          text,
          color: it.rarityInfo?.color || '#f0ede6',
          border: it.isRecipeScroll ? '#fde047' : (it.rarityInfo?.border || '#8c7246'),
          w: tw,
          h: th,
          x: Math.round(pos.x - tw / 2),
          y: Math.round(pos.y - th - 4)
        });
      }

      if (labelEntries.length > MAX_VISIBLE_LOOT_LABELS) {
        labelEntries.sort((a, b) => b.priority - a.priority || a.dist - b.dist);
        labelEntries.length = MAX_VISIBLE_LOOT_LABELS;
      }

      labelEntries.sort((a, b) => b.y - a.y);
      const pad = 2;
      for (let pass = 0; pass < 5; pass++) {
        let moved = false;
        for (let i = 0; i < labelEntries.length; i++) {
          for (let j = i + 1; j < labelEntries.length; j++) {
            const a = labelEntries[i];
            const b = labelEntries[j];
            const overlapX = a.x < b.x + b.w + pad && a.x + a.w + pad > b.x;
            const overlapY = a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;
            if (overlapX && overlapY) {
              b.y = a.y - b.h - pad - 1;
              moved = true;
            }
          }
        }
        if (!moved) break;
      }

      ctx.textAlign = 'center';
      for (let i = 0; i < labelEntries.length; i++) {
        const lb = labelEntries[i];
        ctx.fillStyle = 'rgba(8, 7, 6, 0.9)';
        ctx.fillRect(lb.x, lb.y, lb.w, lb.h);
        ctx.strokeStyle = lb.border;
        ctx.lineWidth = lb.loot.isRecipeScroll ? 1.3 : 1;
        ctx.strokeRect(lb.x + 0.5, lb.y + 0.5, lb.w - 1, lb.h - 1);
        ctx.fillStyle = lb.color;
        ctx.fillText(lb.text, lb.x + lb.w / 2, lb.y + 12);
        this.lootLabelBoxes.push({ x: lb.x, y: lb.y, w: lb.w, h: lb.h, loot: lb.loot });
      }
    }

    // 8. Partículas proyectadas
    for (let i = 0; i < world.particles.length; i++) {
      const pt = world.particles[i];
      const pos = this.projectToScreen(pt.x, 16, pt.y);
      if (!pos) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
      if (pt.shape === 'shard') {
        const s = pt.size * 0.95;
        ctx.fillStyle = pt.color;
        ctx.fillRect(pos.x - s * 0.5, pos.y - s * 0.5, s, s * 0.78);
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, pt.size * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // 9. Números de daño y avisos flotantes
    ctx.textAlign = 'center';
    for (let i = 0; i < world.floatingTexts.length; i++) {
      const ft = world.floatingTexts[i];
      const pos = this.projectToScreen(ft.x, 46, ft.y);
      if (!pos) continue;
      const life = Math.max(0, Math.min(1, ft.life));
      const isHit = typeof ft.text === 'string' && ft.text.startsWith('-');
      const pop = life > 0.82 ? 1 + (life - 0.82) * 1.5 : 1;
      const size = Math.round((isHit ? 14 : 12.5) * pop);

      ctx.globalAlpha = life;
      ctx.font = `800 ${size}px Inter, system-ui, sans-serif`;
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = 'rgba(10, 8, 6, 0.94)';
      ctx.strokeText(ft.text, pos.x, pos.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, pos.x, pos.y);
    }
    ctx.globalAlpha = 1;
  }

  drawMinimap(ctx, world) {
    const isNarrow = this.w < 780;
    const mw = isNarrow ? 94 : 128;
    const mh = isNarrow ? 68 : 92;
    const mx = this.w - mw - 14;
    const my = this.minimapTop;
    const isl = world.island;
    if (!isl) return;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 12, 9, 0.84)';
    drawRoundedRectPath(ctx, mx, my, mw, mh, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(205, 158, 86, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = isl.palette.grass;
    drawRoundedRectPath(ctx, mx + 8, my + 7, mw - 16, mh - 14, 10);
    ctx.fill();

    const mapX = (wx) => mx + (wx / isl.size.w) * mw;
    const mapY = (wy) => my + (wy / isl.size.h) * mh;

    if (!this.isCaveMode && isl.cave?.entrance) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(mapX(isl.cave.entrance.x), mapY(isl.cave.entrance.y), 3.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.isCaveMode && isl.exit) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(mapX(isl.exit.x), mapY(isl.exit.y), 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#f5c85b';
    for (const b of isl.buildings || []) {
      ctx.fillRect(mapX(b.x + b.w / 2) - 2.5, mapY(b.y + b.h / 2) - 2.5, 5, 5);
    }

    if (!this.isCaveMode) {
      ctx.fillStyle = '#56c286';
      for (const c of getIslandConstructions(isl.id)) {
        ctx.fillRect(mapX(c.x) - 2, mapY(c.y) - 2, 4, 4);
      }
    }

    for (const en of combat.enemies) {
      if (en.dead) continue;
      ctx.fillStyle = en.isBoss ? '#f97316' : en.isHeroElite ? '#facc15' : '#ef5347';
      ctx.beginPath();
      ctx.arc(mapX(en.x), mapY(en.y), en.isBoss ? 3.5 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    const px = mapX(world.player.x);
    const py = mapY(world.player.y);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5c85b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();
  }

  render(world, timeSec) {
    const isl = world.island;
    if (!isl || this.contextLost) return;

    const dt =
      this.lastTime > 0 ? Math.min(0.05, Math.max(0.001, timeSec - this.lastTime)) : 0.016;
    this.lastTime = timeSec;

    const lerpRate = CONFIG.CAMERA?.LERP || 0.14;
    const lookAheadFactor = CONFIG.CAMERA?.LOOK_AHEAD_FACTOR || 0.14;
    const desiredLaX = (world.player.moveVx || 0) * lookAheadFactor;
    const desiredLaZ = (world.player.moveVy || 0) * lookAheadFactor;

    this.lookAhead.x += (desiredLaX - this.lookAhead.x) * Math.min(1, dt * 4.5);
    this.lookAhead.z += (desiredLaZ - this.lookAhead.z) * Math.min(1, dt * 4.5);

    const camAlpha = 1 - Math.exp(-lerpRate * 60 * dt);
    this.camTarget.x += (world.player.x - this.camTarget.x) * camAlpha;
    this.camTarget.z += (world.player.y - this.camTarget.z) * camAlpha;
    this.camera.x = this.camTarget.x - this.w / 2;
    this.camera.y = this.camTarget.z - this.h / 2;

    let sx = 0;
    let sz = 0;
    if (this.camera.shake > 0.2) {
      sx = (Math.random() - 0.5) * this.camera.shake * 2.0;
      sz = (Math.random() - 0.5) * this.camera.shake * 2.0;
      this.camera.shake *= Math.pow(CONFIG.CAMERA?.SHAKE_DECAY || 0.85, dt * 60);
    } else if (this.camera.shake > 0) {
      this.camera.shake = 0;
    }
    this.applyCameraTransform(sx, sz);

    this.syncWorldEntities(world, timeSec, dt);
    this.updateFX3D(world, timeSec);
    this.updateLighting(world, timeSec);

    this.renderer.render(this.scene, this.cam3d);
    this.renderOverlay2D(world);
  }

  dispose() {
    window.removeEventListener('resize', this._onWindowResize);
    this.canvas?.removeEventListener('webglcontextlost', this._onContextLost);
    this.canvas?.removeEventListener('webglcontextrestored', this._onContextRestored);
    this._unsubModelReady?.();
    this.envMapRT?.dispose();
    this.envMapRT = null;
    this.disposeGroupResources(this.islandGroup);
    this.heroRefineVfx?.dispose?.();
    this.heroRefineVfx = null;
    this.heroRig?.dispose?.();
    for (const rig of this.enemyRigs.values()) rig.dispose?.();
    for (const tex of this.terrainTexCache.values()) tex.dispose?.();
    this.terrainTexCache.clear();
    this.overlayCanvas?.remove();
    this.renderer?.dispose?.();
  }
}
