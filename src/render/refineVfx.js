// ============================================================================
// Mercadere — Motor VFX 3D de Refinado Estilo MU Online (+0 a +13)
// ============================================================================
// - Zero-GC en render loop: geometrías y Float32Array prealocados.
// - +1..+3: brillo metálico templado (PBR + luz de borde sutil).
// - +4..+6: halo dorado en suelo + chispas ascendentes cálidas.
// - +7..+8: aro rúnico dorado rotativo + halo solar + motas luminosas.
// - +9: aura celeste de mitril + cinta orbital de energía + chispas diamante.
// - +10..+13: rayos eléctricos 3D ROJOS y BLANCOS (ribbons billboarded con
//   núcleo blanco incandescente + halo carmesí aditivo + ramificaciones),
//   cintas helicoidales roja y blanca, doble sello rúnico y lluvia de chispas.
// ============================================================================

import * as THREE from 'three';

const MAX_PARTICLES = 48;
const MAX_BOLTS = 8; // 5 rayos principales + 3 ramificaciones
const BOLT_SEGMENTS = 10;
const BOLT_NODES = BOLT_SEGMENTS + 1;
const RIBBON_SEGMENTS = 24;

// Buffers scratch de módulo (Zero-GC por frame)
const _camLocal = new THREE.Vector3();
const _segDir = new THREE.Vector3();
const _toCam = new THREE.Vector3();
const _side = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _perpA = new THREE.Vector3();
const _perpB = new THREE.Vector3();
const _upRef = new THREE.Vector3(0, 1, 0);
const _altRef = new THREE.Vector3(1, 0, 0);
const _tmpColor = new THREE.Color();

// Anclas anatómicas alrededor de la silueta del héroe (y = 0..60)
const HERO_ANCHORS = Object.freeze([
  Object.freeze([0, 56, 2]),     // 0: Corona / Casco
  Object.freeze([-13, 46, 3]),   // 1: Hombro Izq
  Object.freeze([13, 46, 3]),    // 2: Hombro Der
  Object.freeze([0, 38, 9]),     // 3: Pecho frontal
  Object.freeze([0, 38, -9]),    // 4: Espalda
  Object.freeze([-16, 31, 6]),   // 5: Escudo / Brazo Izq
  Object.freeze([17, 30, 8]),    // 6: Arma / Mano Der
  Object.freeze([-10, 20, 4]),   // 7: Pierna Izq
  Object.freeze([10, 20, 4]),    // 8: Pierna Der
  Object.freeze([-9, 6, 5]),     // 9: Bota Izq
  Object.freeze([9, 6, 5]),      // 10: Bota Der
  Object.freeze([0, 4, -10])     // 11: Base trasera
]);

let cachedGlowTex = null;
let cachedRuneTex = null;

function getSoftGlowTexture() {
  if (cachedGlowTex) return cachedGlowTex;
  if (typeof document === 'undefined') return null;

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.25)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  cachedGlowTex = new THREE.CanvasTexture(canvas);
  cachedGlowTex.colorSpace = THREE.SRGBColorSpace;
  cachedGlowTex.needsUpdate = true;
  return cachedGlowTex;
}

function getSacredRuneTexture() {
  if (cachedRuneTex) return cachedRuneTex;
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Halo difuso radial de fondo
  const bg = ctx.createRadialGradient(cx, cy, size * 0.26, cx, cy, size * 0.5);
  bg.addColorStop(0, 'rgba(255,255,255,0)');
  bg.addColorStop(0.68, 'rgba(255,255,255,0.22)');
  bg.addColorStop(0.84, 'rgba(255,255,255,0.48)');
  bg.addColorStop(0.95, 'rgba(255,255,255,0.12)');
  bg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Doble anillo geométrico griego
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.43, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.35, 0, Math.PI * 2);
  ctx.stroke();

  // 12 marcas rúnicas radiales + picos cardinales
  const ticks = 12;
  for (let i = 0; i < ticks; i++) {
    const a = (i / ticks) * Math.PI * 2;
    const isCardinal = i % 3 === 0;
    const r0 = size * (isCardinal ? 0.31 : 0.355);
    const r1 = size * (isCardinal ? 0.47 : 0.425);
    ctx.strokeStyle = isCardinal ? 'rgba(255,255,255,0.96)' : 'rgba(255,255,255,0.72)';
    ctx.lineWidth = isCardinal ? 3.2 : 2.0;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Estrella octogonal sutil interior
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 1.4;
  for (let pass = 0; pass < 2; pass++) {
    const offset = pass * (Math.PI / 4);
    ctx.beginPath();
    for (let k = 0; k <= 4; k++) {
      const a = offset + (k / 4) * Math.PI * 2;
      const x = cx + Math.cos(a) * size * 0.35;
      const y = cy + Math.sin(a) * size * 0.35;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  cachedRuneTex = new THREE.CanvasTexture(canvas);
  cachedRuneTex.colorSpace = THREE.SRGBColorSpace;
  cachedRuneTex.needsUpdate = true;
  return cachedRuneTex;
}

/**
 * Configuración visual de aura y rayos 3D por nivel de refinado (+0..+13).
 */
export function getRefineVfxConfig(maxPlus = 0, highRefineCount = 0) {
  const p = Math.max(0, Math.min(13, Math.floor(Number(maxPlus) || 0)));
  const setBoost = Math.min(1, Math.max(0, Number(highRefineCount) || 0) / 6);

  if (p >= 13) {
    return {
      plus: p,
      tier: 6,
      active: true,
      ringHex: 0xff2238,
      ringAltHex: 0xffffff,
      ringOpacity: 0.78 + setBoost * 0.14,
      ringScale: 27.5,
      ringSpeed: 1.55,
      secondRing: true,
      haloHex: 0xff2942,
      haloOpacity: 0.42 + setBoost * 0.08,
      haloScale: 66,
      particleCount: 48,
      particleColorA: 0xffffff,
      particleColorB: 0xff2036,
      particleSize: 6.4,
      particleSpeed: 28,
      ribbonCount: 2,
      ribbonColorA: 0xff1e38,
      ribbonColorB: 0xffffff,
      ribbonSpeed: 2.8,
      boltCount: 5,
      forkCount: 3,
      boltJitter: 6.2,
      boltOuterWidth: 3.1,
      boltCoreWidth: 0.95,
      boltRefreshMin: 0.045,
      boltRefreshMax: 0.085,
      boltOuterHex: 0xff1428,
      boltCoreHex: 0xffffff,
      rimLightHex: 0xff3b52,
      rimLightIntensity: 1.15
    };
  }
  if (p >= 12) {
    return {
      plus: p,
      tier: 6,
      active: true,
      ringHex: 0xff263d,
      ringAltHex: 0xffe4e8,
      ringOpacity: 0.68 + setBoost * 0.12,
      ringScale: 25.5,
      ringSpeed: 1.32,
      secondRing: true,
      haloHex: 0xff2c44,
      haloOpacity: 0.35 + setBoost * 0.06,
      haloScale: 60,
      particleCount: 42,
      particleColorA: 0xffffff,
      particleColorB: 0xff243a,
      particleSize: 5.8,
      particleSpeed: 25,
      ribbonCount: 2,
      ribbonColorA: 0xff2440,
      ribbonColorB: 0xfff3f6,
      ribbonSpeed: 2.35,
      boltCount: 4,
      forkCount: 2,
      boltJitter: 5.6,
      boltOuterWidth: 2.8,
      boltCoreWidth: 0.85,
      boltRefreshMin: 0.055,
      boltRefreshMax: 0.10,
      boltOuterHex: 0xff182e,
      boltCoreHex: 0xffffff,
      rimLightHex: 0xff455a,
      rimLightIntensity: 0.98
    };
  }
  if (p >= 11) {
    return {
      plus: p,
      tier: 5,
      active: true,
      ringHex: 0xff2e46,
      ringAltHex: 0xfff1f2,
      ringOpacity: 0.58 + setBoost * 0.1,
      ringScale: 24.0,
      ringSpeed: 1.12,
      secondRing: true,
      haloHex: 0xff334b,
      haloOpacity: 0.28 + setBoost * 0.05,
      haloScale: 54,
      particleCount: 34,
      particleColorA: 0xffffff,
      particleColorB: 0xff2d44,
      particleSize: 5.3,
      particleSpeed: 22,
      ribbonCount: 1,
      ribbonColorA: 0xff2942,
      ribbonColorB: 0xffffff,
      ribbonSpeed: 1.95,
      boltCount: 3,
      forkCount: 1,
      boltJitter: 5.0,
      boltOuterWidth: 2.45,
      boltCoreWidth: 0.78,
      boltRefreshMin: 0.065,
      boltRefreshMax: 0.125,
      boltOuterHex: 0xff1c32,
      boltCoreHex: 0xffffff,
      rimLightHex: 0xff4c60,
      rimLightIntensity: 0.82
    };
  }
  if (p >= 10) {
    return {
      plus: p,
      tier: 5,
      active: true,
      ringHex: 0xf43f5e,
      ringAltHex: 0xffe4e6,
      ringOpacity: 0.46,
      ringScale: 22.5,
      ringSpeed: 0.95,
      secondRing: false,
      haloHex: 0xf43f5e,
      haloOpacity: 0.22,
      haloScale: 48,
      particleCount: 28,
      particleColorA: 0xffffff,
      particleColorB: 0xf43f5e,
      particleSize: 4.8,
      particleSpeed: 19,
      ribbonCount: 0,
      ribbonColorA: 0xf43f5e,
      ribbonColorB: 0xffffff,
      ribbonSpeed: 1.5,
      boltCount: 2,
      forkCount: 0,
      boltJitter: 4.4,
      boltOuterWidth: 2.15,
      boltCoreWidth: 0.70,
      boltRefreshMin: 0.08,
      boltRefreshMax: 0.16,
      boltOuterHex: 0xff243c,
      boltCoreHex: 0xffffff,
      rimLightHex: 0xfb546c,
      rimLightIntensity: 0.68
    };
  }
  if (p >= 9) {
    return {
      plus: p,
      tier: 4,
      active: true,
      ringHex: 0x7dd3fc,
      ringAltHex: 0xe0f2fe,
      ringOpacity: 0.48,
      ringScale: 22.5,
      ringSpeed: 0.88,
      secondRing: false,
      haloHex: 0x56c8ff,
      haloOpacity: 0.22,
      haloScale: 48,
      particleCount: 24,
      particleColorA: 0xe0f7ff,
      particleColorB: 0x38bdf8,
      particleSize: 4.6,
      particleSpeed: 18,
      ribbonCount: 1,
      ribbonColorA: 0x38bdf8,
      ribbonColorB: 0xe0f7ff,
      ribbonSpeed: 1.45,
      boltCount: 0,
      forkCount: 0,
      boltJitter: 0,
      boltOuterWidth: 0,
      boltCoreWidth: 0,
      boltRefreshMin: 0.2,
      boltRefreshMax: 0.3,
      boltOuterHex: 0x38bdf8,
      boltCoreHex: 0xffffff,
      rimLightHex: 0x7dd3fc,
      rimLightIntensity: 0.65
    };
  }
  if (p >= 7) {
    return {
      plus: p,
      tier: 3,
      active: true,
      ringHex: 0xfacc15,
      ringAltHex: 0xfef08a,
      ringOpacity: 0.42,
      ringScale: 21.0,
      ringSpeed: 0.65,
      secondRing: false,
      haloHex: 0xfacc15,
      haloOpacity: 0.18,
      haloScale: 44,
      particleCount: 20,
      particleColorA: 0xfff8d6,
      particleColorB: 0xfacc15,
      particleSize: 4.3,
      particleSpeed: 15,
      ribbonCount: 0,
      ribbonColorA: 0xfacc15,
      ribbonColorB: 0xffffff,
      ribbonSpeed: 1.0,
      boltCount: 0,
      forkCount: 0,
      boltJitter: 0,
      boltOuterWidth: 0,
      boltCoreWidth: 0,
      boltRefreshMin: 0.2,
      boltRefreshMax: 0.3,
      boltOuterHex: 0xfacc15,
      boltCoreHex: 0xffffff,
      rimLightHex: 0xffd778,
      rimLightIntensity: 0.50
    };
  }
  if (p >= 4) {
    return {
      plus: p,
      tier: 2,
      active: true,
      ringHex: 0xe3b864,
      ringAltHex: 0xfde68a,
      ringOpacity: 0.26,
      ringScale: 19.5,
      ringSpeed: 0.42,
      secondRing: false,
      haloHex: 0xe3b864,
      haloOpacity: 0.09,
      haloScale: 36,
      particleCount: 12,
      particleColorA: 0xfff4d2,
      particleColorB: 0xf59e0b,
      particleSize: 3.6,
      particleSpeed: 11,
      ribbonCount: 0,
      ribbonColorA: 0xf59e0b,
      ribbonColorB: 0xffffff,
      ribbonSpeed: 0.8,
      boltCount: 0,
      forkCount: 0,
      boltJitter: 0,
      boltOuterWidth: 0,
      boltCoreWidth: 0,
      boltRefreshMin: 0.2,
      boltRefreshMax: 0.3,
      boltOuterHex: 0xf59e0b,
      boltCoreHex: 0xffffff,
      rimLightHex: 0xf2bc5e,
      rimLightIntensity: 0.30
    };
  }
  return {
    plus: p,
    tier: p >= 1 ? 1 : 0,
    active: false,
    ringHex: 0xd4b26e,
    ringAltHex: 0xf8fafc,
    ringOpacity: 0,
    ringScale: 18,
    ringSpeed: 0,
    secondRing: false,
    haloHex: 0x000000,
    haloOpacity: 0,
    haloScale: 32,
    particleCount: 0,
    particleColorA: 0xffffff,
    particleColorB: 0xffffff,
    particleSize: 3,
    particleSpeed: 8,
    ribbonCount: 0,
    ribbonColorA: 0xffffff,
    ribbonColorB: 0xffffff,
    ribbonSpeed: 0,
    boltCount: 0,
    forkCount: 0,
    boltJitter: 0,
    boltOuterWidth: 0,
    boltCoreWidth: 0,
    boltRefreshMin: 0.2,
    boltRefreshMax: 0.3,
    boltOuterHex: 0xffffff,
    boltCoreHex: 0xffffff,
    rimLightHex: p >= 1 ? 0xfff0d4 : 0x000000,
    rimLightIntensity: p >= 1 ? 0.14 : 0
  };
}

function buildIndexedRibbonIndices(boltCount, segs) {
  const indices = new Uint16Array(boltCount * segs * 6);
  const vertsPerBolt = (segs + 1) * 2;
  let ptr = 0;
  for (let b = 0; b < boltCount; b++) {
    const base = b * vertsPerBolt;
    for (let s = 0; s < segs; s++) {
      const i0 = base + s * 2;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const i3 = i0 + 3;
      indices[ptr++] = i0;
      indices[ptr++] = i2;
      indices[ptr++] = i1;
      indices[ptr++] = i1;
      indices[ptr++] = i2;
      indices[ptr++] = i3;
    }
  }
  return indices;
}

/**
 * Crea un sistema de efectos 3D MU Online acoplable al nodo raíz del héroe.
 */
export function createHeroRefineVfx(options = {}) {
  const scaleFactor = Number(options.scaleFactor) || 1.0;
  const group = new THREE.Group();
  group.name = 'HeroRefineVfx';
  group.visible = false;

  const glowTex = getSoftGlowTexture();
  const runeTex = getSacredRuneTexture();

  // 1. Sello rúnico principal (NormalBlending para rojo carmesí vibrante de día y de noche) + anillo interior blanco aditivo
  const ringGeo = new THREE.PlaneGeometry(2, 2);
  const ringMat = new THREE.MeshBasicMaterial({
    map: runeTex,
    color: 0xff1630,
    transparent: true,
    opacity: 0,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 1.4;
  ringMesh.renderOrder = 4;
  group.add(ringMesh);

  const ring2Mat = new THREE.MeshBasicMaterial({
    map: runeTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const ring2Mesh = new THREE.Mesh(ringGeo, ring2Mat);
  ring2Mesh.rotation.x = -Math.PI / 2;
  ring2Mesh.position.y = 1.9;
  ring2Mesh.visible = false;
  ring2Mesh.renderOrder = 5;
  group.add(ring2Mesh);

  // 2. Halo volumétrico aditivo detrás del torso (efecto "bloom" MU Online en WebGL ligero)
  const haloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xff2942,
    transparent: true,
    opacity: 0,
    blending: THREE.NormalBlending,
    depthWrite: false
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.position.set(0, 31 * scaleFactor, 0);
  haloSprite.renderOrder = 3;
  group.add(haloSprite);

  // 3. Partículas ascendentes luminosas (blancas + rojas/doradas/celestes)
  const pPos = new Float32Array(MAX_PARTICLES * 3);
  const pCol = new Float32Array(MAX_PARTICLES * 3);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));

  const pMat = new THREE.PointsMaterial({
    map: glowTex,
    size: 5.0 * scaleFactor,
    transparent: true,
    opacity: 0.94,
    vertexColors: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    sizeAttenuation: true
  });
  const particles = new THREE.Points(pGeo, pMat);
  particles.frustumCulled = false;
  particles.renderOrder = 7;
  group.add(particles);

  const pData = Array.from({ length: MAX_PARTICLES }, (_, i) => ({
    angle: (i / MAX_PARTICLES) * Math.PI * 2 + Math.random() * 0.6,
    radius: (11 + Math.random() * 14) * scaleFactor,
    y: Math.random() * 58 * scaleFactor,
    speed: 0.65 + Math.random() * 0.75,
    spin: (Math.random() < 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.85),
    isAlt: i % 2 === 1,
    phase: Math.random() * Math.PI * 2
  }));

  // 4. Cintas helicoidales de energía estilo MU (+9 y +11..+13): cinta roja carmesí + cinta blanca incandescente
  const ribbonVertCount = (RIBBON_SEGMENTS + 1) * 2;
  const ribbonIndices = buildIndexedRibbonIndices(1, RIBBON_SEGMENTS);
  const createOrbitRibbon = (isAdditive) => {
    const pos = new Float32Array(ribbonVertCount * 3);
    const col = new Float32Array(ribbonVertCount * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(new THREE.BufferAttribute(ribbonIndices, 1));
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: isAdditive ? 0.92 : 0.88,
      blending: isAdditive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = isAdditive ? 7 : 6;
    group.add(mesh);
    return { mesh, geo, mat, pos, col };
  };
  const orbitRibbons = [createOrbitRibbon(false), createOrbitRibbon(true)];

  // 5. Rayos eléctricos 3D (2 capas billboard: plasma rojo carmesí exterior + núcleo blanco incandescente interior)
  const boltVertTotal = MAX_BOLTS * BOLT_NODES * 2;
  const boltIndices = buildIndexedRibbonIndices(MAX_BOLTS, BOLT_SEGMENTS);

  const outerPos = new Float32Array(boltVertTotal * 3);
  const outerCol = new Float32Array(boltVertTotal * 3);
  const outerGeo = new THREE.BufferGeometry();
  outerGeo.setAttribute('position', new THREE.BufferAttribute(outerPos, 3));
  outerGeo.setAttribute('color', new THREE.BufferAttribute(outerCol, 3));
  outerGeo.setIndex(new THREE.BufferAttribute(boltIndices, 1));
  const outerMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.94,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const lightningOuterMesh = new THREE.Mesh(outerGeo, outerMat);
  lightningOuterMesh.visible = false;
  lightningOuterMesh.frustumCulled = false;
  lightningOuterMesh.renderOrder = 8;
  group.add(lightningOuterMesh);

  const corePos = new Float32Array(boltVertTotal * 3);
  const coreCol = new Float32Array(boltVertTotal * 3);
  const coreGeo = new THREE.BufferGeometry();
  coreGeo.setAttribute('position', new THREE.BufferAttribute(corePos, 3));
  coreGeo.setAttribute('color', new THREE.BufferAttribute(coreCol, 3));
  coreGeo.setIndex(new THREE.BufferAttribute(boltIndices, 1));
  const coreMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 1.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const lightningCoreMesh = new THREE.Mesh(coreGeo, coreMat);
  lightningCoreMesh.visible = false;
  lightningCoreMesh.frustumCulled = false;
  lightningCoreMesh.renderOrder = 9;
  group.add(lightningCoreMesh);

  const bolts = Array.from({ length: MAX_BOLTS }, () => ({
    nodes: Array.from({ length: BOLT_NODES }, () => new THREE.Vector3()),
    timer: 0,
    life: 0.08,
    intensity: 1,
    active: false,
    isFork: false
  }));

  let cfg = getRefineVfxConfig(0, 0);
  let lastPlus = -1;
  let lastHighCount = -1;
  let disposed = false;

  const colA = new THREE.Color();
  const colB = new THREE.Color();
  const boltOuterColor = new THREE.Color();
  const boltCoreColor = new THREE.Color();

  const regenerateBoltPath = (bolt, isFork, parentBolt = null) => {
    const nodes = bolt.nodes;
    const pStart = nodes[0];
    const pEnd = nodes[BOLT_SEGMENTS];

    if (isFork && parentBolt) {
      const splitIdx = 2 + Math.floor(Math.random() * (BOLT_SEGMENTS - 4));
      pStart.copy(parentBolt.nodes[splitIdx]);
      const angle = Math.random() * Math.PI * 2;
      const reach = (11 + Math.random() * 11) * scaleFactor;
      pEnd.set(
        pStart.x + Math.cos(angle) * reach,
        Math.max(2 * scaleFactor, pStart.y + (Math.random() - 0.5) * 18 * scaleFactor),
        pStart.z + Math.sin(angle) * reach
      );
    } else {
      const aIdx = Math.floor(Math.random() * HERO_ANCHORS.length);
      let bIdx = Math.floor(Math.random() * HERO_ANCHORS.length);
      if (bIdx === aIdx) bIdx = (aIdx + 3) % HERO_ANCHORS.length;
      const a = HERO_ANCHORS[aIdx];
      const b = HERO_ANCHORS[bIdx];
      const rSpread = 2.8 * scaleFactor;
      pStart.set(
        a[0] * scaleFactor + (Math.random() - 0.5) * rSpread,
        a[1] * scaleFactor + (Math.random() - 0.5) * rSpread,
        a[2] * scaleFactor + (Math.random() - 0.5) * rSpread
      );
      pEnd.set(
        b[0] * scaleFactor + (Math.random() - 0.5) * rSpread,
        b[1] * scaleFactor + (Math.random() - 0.5) * rSpread,
        b[2] * scaleFactor + (Math.random() - 0.5) * rSpread
      );
    }

    _segDir.subVectors(pEnd, pStart);
    const len = _segDir.length();
    if (len < 0.001) {
      _segDir.set(0, 1, 0);
    } else {
      _segDir.divideScalar(len);
    }
    const refAxis = Math.abs(_segDir.y) > 0.9 ? _altRef : _upRef;
    _perpA.crossVectors(_segDir, refAxis).normalize();
    _perpB.crossVectors(_segDir, _perpA).normalize();

    const jitterAmp = (cfg.boltJitter || 4.8) * scaleFactor * (isFork ? 0.65 : 1.0);
    for (let i = 1; i < BOLT_SEGMENTS; i++) {
      const t = i / BOLT_SEGMENTS;
      const env = Math.sin(t * Math.PI);
      _mid.lerpVectors(pStart, pEnd, t);
      const jA = (Math.random() - 0.5) * 2 * jitterAmp * env;
      const jB = (Math.random() - 0.5) * 2 * jitterAmp * env;
      nodes[i].copy(_mid).addScaledVector(_perpA, jA).addScaledVector(_perpB, jB);
    }

    bolt.isFork = isFork;
    bolt.active = true;
    bolt.timer = 0;
    bolt.life =
      (cfg.boltRefreshMin || 0.05) +
      Math.random() * Math.max(0.02, (cfg.boltRefreshMax || 0.1) - (cfg.boltRefreshMin || 0.05));
    bolt.intensity = 0.72 + Math.random() * 0.45;
  };

  const setRefineState = (maxPlus = 0, highRefineCount = 0) => {
    const p = Math.max(0, Math.min(13, Math.floor(Number(maxPlus) || 0)));
    const hc = Math.max(0, Math.floor(Number(highRefineCount) || 0));
    if (p === lastPlus && hc === lastHighCount) return;
    lastPlus = p;
    lastHighCount = hc;

    cfg = getRefineVfxConfig(p, hc);
    group.visible = cfg.active;
    if (!cfg.active) return;

    ringMat.color.setHex(cfg.ringHex);
    ring2Mat.color.setHex(cfg.ringAltHex);
    ring2Mesh.visible = cfg.secondRing;
    haloMat.color.setHex(cfg.haloHex);
    haloSprite.scale.set(cfg.haloScale * scaleFactor, cfg.haloScale * 1.18 * scaleFactor, 1);

    pMat.size = cfg.particleSize * scaleFactor;
    pGeo.setDrawRange(0, Math.min(MAX_PARTICLES, cfg.particleCount));
    colA.setHex(cfg.particleColorA);
    colB.setHex(cfg.particleColorB);
    boltOuterColor.setHex(cfg.boltOuterHex);
    boltCoreColor.setHex(cfg.boltCoreHex);

    for (let i = 0; i < orbitRibbons.length; i++) {
      orbitRibbons[i].mesh.visible = i < cfg.ribbonCount;
    }

    const totalBolts = Math.min(MAX_BOLTS, cfg.boltCount + cfg.forkCount);
    const hasBolts = totalBolts > 0;
    lightningOuterMesh.visible = hasBolts;
    lightningCoreMesh.visible = hasBolts;
    if (hasBolts) {
      outerGeo.setDrawRange(0, totalBolts * BOLT_SEGMENTS * 6);
      coreGeo.setDrawRange(0, totalBolts * BOLT_SEGMENTS * 6);
      for (let b = 0; b < totalBolts; b++) {
        const isFork = b >= cfg.boltCount;
        regenerateBoltPath(bolts[b], isFork, isFork ? bolts[b % Math.max(1, cfg.boltCount)] : null);
      }
    }
  };

  const update = (dt, timeSec, camera = null) => {
    if (disposed || !cfg.active) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * (cfg.plus >= 10 ? 5.2 : 2.8));

    // A) Anillos rúnicos de suelo
    const rScale = cfg.ringScale * scaleFactor * (0.96 + pulse * 0.08);
    ringMesh.scale.set(rScale, rScale, 1);
    ringMesh.rotation.z = timeSec * cfg.ringSpeed;
    ringMat.opacity = cfg.ringOpacity * (0.76 + pulse * 0.28);

    if (cfg.secondRing) {
      const r2Scale = rScale * 0.72;
      ring2Mesh.scale.set(r2Scale, r2Scale, 1);
      ring2Mesh.rotation.z = -timeSec * cfg.ringSpeed * 1.45;
      ring2Mat.opacity = cfg.ringOpacity * 0.58 * (0.7 + (1 - pulse) * 0.35);
    }

    // B) Halo detrás del torso
    haloMat.opacity = cfg.haloOpacity * (0.82 + pulse * 0.28);

    // C) Partículas ascendentes (blancas + rojas/doradas/celestes)
    const activeCount = Math.min(MAX_PARTICLES, cfg.particleCount);
    const maxY = 62 * scaleFactor;
    for (let i = 0; i < activeCount; i++) {
      const pd = pData[i];
      pd.y += cfg.particleSpeed * pd.speed * safeDt * scaleFactor;
      pd.angle += pd.spin * safeDt;
      if (pd.y > maxY) {
        pd.y -= maxY;
      }
      const normY = pd.y / maxY;
      const radialTaper = 1.0 - normY * 0.28;
      const r = pd.radius * radialTaper;
      const idx = i * 3;
      pPos[idx] = Math.cos(pd.angle) * r;
      pPos[idx + 1] = pd.y + 2 * scaleFactor;
      pPos[idx + 2] = Math.sin(pd.angle) * r;

      const fade = Math.sin(normY * Math.PI);
      const twinkle = 0.72 + 0.28 * Math.sin(timeSec * 8.5 + pd.phase);
      const bright = 0.74 + 0.26 * fade * twinkle;
      const srcCol = pd.isAlt ? colB : colA;
      pCol[idx] = srcCol.r * bright;
      pCol[idx + 1] = srcCol.g * bright;
      pCol[idx + 2] = srcCol.b * bright;
    }
    if (activeCount > 0) {
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.color.needsUpdate = true;
    }

    // Cámara en espacio local para billboard real de cintas y rayos
    if (camera) {
      group.updateMatrixWorld();
      _camLocal.copy(camera.position);
      group.worldToLocal(_camLocal);
    } else {
      _camLocal.set(0, 60, 140);
    }

    // D) Cintas helicoidales de energía estilo MU (+9 y +11..+13)
    for (let rIdx = 0; rIdx < cfg.ribbonCount && rIdx < orbitRibbons.length; rIdx++) {
      const rb = orbitRibbons[rIdx];
      const dir = rIdx === 0 ? 1 : -1;
      const baseAngle = timeSec * cfg.ribbonSpeed * dir + rIdx * Math.PI;
      const halfW = (rIdx === 0 ? 2.05 : 1.35) * scaleFactor;
      _tmpColor.setHex(rIdx === 0 ? cfg.ribbonColorA : cfg.ribbonColorB);

      for (let s = 0; s <= RIBBON_SEGMENTS; s++) {
        const t = s / RIBBON_SEGMENTS;
        const ang = baseAngle - t * Math.PI * 1.65 * dir;
        const rad = (17 + Math.sin(t * Math.PI * 2 + timeSec * 2.2) * 3.5) * scaleFactor;
        const y = (9 + t * 44 + Math.sin(timeSec * 3.0 + rIdx * 2 + t * 4) * 3.5) * scaleFactor;
        const px = Math.cos(ang) * rad;
        const pz = Math.sin(ang) * rad;

        // Tangente aproximada del espiral
        _segDir.set(-Math.sin(ang) * dir, 0.55, Math.cos(ang) * dir).normalize();
        _toCam.set(_camLocal.x - px, _camLocal.y - y, _camLocal.z - pz).normalize();
        _side.crossVectors(_segDir, _toCam);
        if (_side.lengthSq() < 0.0001) _side.set(1, 0, 0);
        else _side.normalize();

        const taper = Math.sin(t * Math.PI);
        const w = halfW * taper;
        const vIdx = s * 2;
        const p0 = vIdx * 3;
        const p1 = (vIdx + 1) * 3;

        rb.pos[p0] = px - _side.x * w;
        rb.pos[p0 + 1] = y - _side.y * w;
        rb.pos[p0 + 2] = pz - _side.z * w;
        rb.pos[p1] = px + _side.x * w;
        rb.pos[p1 + 1] = y + _side.y * w;
        rb.pos[p1 + 2] = pz + _side.z * w;

        const lum = rIdx === 0 ? 0.88 + pulse * 0.12 : taper * (0.82 + pulse * 0.18);
        rb.col[p0] = _tmpColor.r * lum;
        rb.col[p0 + 1] = _tmpColor.g * lum;
        rb.col[p0 + 2] = _tmpColor.b * lum;
        rb.col[p1] = _tmpColor.r * lum;
        rb.col[p1 + 1] = _tmpColor.g * lum;
        rb.col[p1 + 2] = _tmpColor.b * lum;
      }
      rb.geo.attributes.position.needsUpdate = true;
      rb.geo.attributes.color.needsUpdate = true;
    }

    // E) Rayos eléctricos 3D ROJOS y BLANCOS (+10..+13)
    const totalBolts = Math.min(MAX_BOLTS, cfg.boltCount + cfg.forkCount);
    if (totalBolts > 0) {
      const outerHalfBase = cfg.boltOuterWidth * 0.5 * scaleFactor;
      const coreHalfBase = cfg.boltCoreWidth * 0.5 * scaleFactor;

      for (let b = 0; b < totalBolts; b++) {
        const bolt = bolts[b];
        const isFork = b >= cfg.boltCount;
        bolt.timer += safeDt;
        if (bolt.timer >= bolt.life) {
          regenerateBoltPath(bolt, isFork, isFork ? bolts[b % Math.max(1, cfg.boltCount)] : null);
        }

        const lifeProg = bolt.timer / Math.max(0.01, bolt.life);
        const flicker = (1.0 - lifeProg * 0.35) * bolt.intensity * (0.8 + 0.25 * Math.sin(timeSec * 48 + b * 7));
        const widthScale = isFork ? 0.65 : 1.0;
        const nodes = bolt.nodes;
        const vertOffset = b * BOLT_NODES * 2;

        for (let i = 0; i < BOLT_NODES; i++) {
          const cur = nodes[i];
          if (i === 0) {
            _segDir.subVectors(nodes[1], cur);
          } else if (i === BOLT_SEGMENTS) {
            _segDir.subVectors(cur, nodes[i - 1]);
          } else {
            _segDir.subVectors(nodes[i + 1], nodes[i - 1]);
          }
          if (_segDir.lengthSq() < 0.0001) _segDir.set(0, 1, 0);
          else _segDir.normalize();

          _toCam.subVectors(_camLocal, cur);
          if (_toCam.lengthSq() < 0.0001) _toCam.set(0, 0, 1);
          else _toCam.normalize();

          _side.crossVectors(_segDir, _toCam);
          if (_side.lengthSq() < 0.0001) _side.set(1, 0, 0);
          else _side.normalize();

          const t = i / BOLT_SEGMENTS;
          const tipTaper = 0.28 + 0.72 * Math.sin(t * Math.PI);
          const ow = outerHalfBase * widthScale * tipTaper;
          const cw = coreHalfBase * widthScale * tipTaper;

          const v0 = (vertOffset + i * 2) * 3;
          const v1 = (vertOffset + i * 2 + 1) * 3;

          // Capa exterior: plasma eléctrico ROJO carmesí vivo (NormalBlending)
          outerPos[v0] = cur.x - _side.x * ow;
          outerPos[v0 + 1] = cur.y - _side.y * ow;
          outerPos[v0 + 2] = cur.z - _side.z * ow;
          outerPos[v1] = cur.x + _side.x * ow;
          outerPos[v1 + 1] = cur.y + _side.y * ow;
          outerPos[v1 + 2] = cur.z + _side.z * ow;

          const oLum = Math.min(1.0, Math.max(0.76, flicker * (0.72 + 0.28 * tipTaper)));
          outerCol[v0] = boltOuterColor.r * oLum;
          outerCol[v0 + 1] = boltOuterColor.g * oLum;
          outerCol[v0 + 2] = boltOuterColor.b * oLum;
          outerCol[v1] = boltOuterColor.r * oLum;
          outerCol[v1 + 1] = boltOuterColor.g * oLum;
          outerCol[v1 + 2] = boltOuterColor.b * oLum;

          // Capa interior: núcleo eléctrico BLANCO puro
          corePos[v0] = cur.x - _side.x * cw;
          corePos[v0 + 1] = cur.y - _side.y * cw;
          corePos[v0 + 2] = cur.z - _side.z * cw;
          corePos[v1] = cur.x + _side.x * cw;
          corePos[v1 + 1] = cur.y + _side.y * cw;
          corePos[v1 + 2] = cur.z + _side.z * cw;

          const cLum = Math.min(1.0, flicker * (0.65 + 0.45 * tipTaper));
          coreCol[v0] = boltCoreColor.r * cLum;
          coreCol[v0 + 1] = boltCoreColor.g * cLum;
          coreCol[v0 + 2] = boltCoreColor.b * cLum;
          coreCol[v1] = boltCoreColor.r * cLum;
          coreCol[v1 + 1] = boltCoreColor.g * cLum;
          coreCol[v1 + 2] = boltCoreColor.b * cLum;
        }
      }

      outerGeo.attributes.position.needsUpdate = true;
      outerGeo.attributes.color.needsUpdate = true;
      coreGeo.attributes.position.needsUpdate = true;
      coreGeo.attributes.color.needsUpdate = true;
    }
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    ringGeo.dispose();
    ringMat.dispose();
    ring2Mat.dispose();
    haloMat.dispose();
    pGeo.dispose();
    pMat.dispose();
    for (const rb of orbitRibbons) {
      rb.geo.dispose();
      rb.mat.dispose();
    }
    outerGeo.dispose();
    outerMat.dispose();
    coreGeo.dispose();
    coreMat.dispose();
  };

  return {
    group,
    setRefineState,
    update,
    dispose
  };
}
