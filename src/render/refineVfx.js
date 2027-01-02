// ============================================================================
// Mercadere — Motor VFX 3D Cinematográfico de Refinado (+0 a +13, GLSL Shaders)
// ============================================================================
// Arquitectura AAA en dos capas con shaders GLSL procedurales (Zero-GC por frame):
// 1) Aura de Set Completo (createHeroRefineVfx):
//    Solo se activa al vestir las 5 piezas de armadura del mismo set (casco,
//    pechera, guantes, piernas, botas) con nivel mínimo:
//    - +7 (y +8): lluvia de destellos estelares dorados + sello arcano 512px animado.
//    - +9 (a +12): doble espiral celeste de plasma FBM ascendiendo continuamente
//      desde los pies hasta la cabeza + destellos diamante + sello arcano celeste.
//    - +13: arcos eléctricos ópticos rojos y blancos con bloom GLSL suave (sin
//      bordes pixelados), filamentos de plasma y doble sello arcano carmesí/blanco.
// 2) Destello Individual por Pieza (createPieceRefineVfx):
//    Cada pieza individual (+7, +9, +11, +13) recibe su propio aura contenida:
//    - Destello externo Fresnel animado con barrido luminoso armonizado al set.
//    - Destellos estelares ópticos (256px) flotando ceñidos a la pieza.
//    - Micro-arcos eléctricos ópticos muy tenues (+9 celeste, +11/+13 carmesí-blanco).
// ============================================================================

import * as THREE from 'three';

const MAX_PARTICLES = 54;
const MAX_BOLTS = 8; // 5 rayos principales + 3 ramificaciones
const BOLT_SEGMENTS = 14;
const BOLT_NODES = BOLT_SEGMENTS + 1;
const RIBBON_SEGMENTS = 52;

const PIECE_BOLT_SEGMENTS = 6;
const PIECE_BOLT_NODES = PIECE_BOLT_SEGMENTS + 1;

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
const _tmpColorB = new THREE.Color();
const _pieceBox = new THREE.Box3();
const _pieceSize = new THREE.Vector3();
const _pieceCenter = new THREE.Vector3();
const _pieceScale = new THREE.Vector3();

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

// Paleta base del acabado metálico del set para armonizar el destello externo por pieza
const SET_METAL_RIM_HEX = Object.freeze({
  bronze: 0xf4b961,
  iron: 0x9bc4f0,
  steel: 0xcbe2ff,
  gold: 0xf7d26a,
  mithril: 0x7dd3fc,
  default: 0xdce8f8
});

// ============================================================================
// SHADERS GLSL CINEMATOGRÁFICOS (SMOOTH OPTICAL BLOOM & FLOWING FBM PLASMA)
// ============================================================================

const FRESNEL_VERT_SHADER = `
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRESNEL_FRAG_SHADER = `
  precision highp float;
  uniform vec3 uColor;
  uniform vec3 uColorAlt;
  uniform float uIntensity;
  uniform float uPower;
  uniform float uTime;
  uniform float uSweepScale;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  void main() {
    float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
    float rim = pow(clamp(1.0 - ndotv, 0.0, 1.0), uPower);
    float sweep = 0.72 + 0.28 * sin(vLocalPos.y * uSweepScale - uTime * 3.4);
    float sheen = smoothstep(0.65, 1.0, rim);
    vec3 col = mix(uColor, uColorAlt, clamp(sheen * 0.55 + (sweep - 0.72) * 1.1, 0.0, 1.0));
    float alpha = clamp(rim * uIntensity * sweep, 0.0, 0.85);
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const RIBBON_VERT_SHADER = `
  attribute float aFade;
  varying vec2 vUv;
  varying float vFade;
  void main() {
    vUv = uv;
    vFade = aFade;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RIBBON_FRAG_SHADER = `
  precision highp float;
  uniform float uTime;
  uniform vec3 uColorCore;
  uniform vec3 uColorEdge;
  uniform float uOpacity;
  uniform float uFlowSpeed;
  varying vec2 vUv;
  varying float vFade;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 3; i++) {
      v += amp * vnoise(p);
      p = p * 2.06 + vec2(1.9, 7.3);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    float across = abs(vUv.y - 0.5) * 2.0;
    float edgeMask = smoothstep(1.0, 0.0, across);
    float endFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.80, vUv.x);

    vec2 flowUv = vec2(vUv.x * 5.2 - uTime * uFlowSpeed, vUv.y * 2.4 + uTime * 0.4);
    float n1 = fbm(flowUv);
    float n2 = fbm(flowUv * 2.2 + vec2(-uTime * uFlowSpeed * 0.65, 2.7));
    float plasma = 0.48 + 0.52 * smoothstep(0.18, 0.86, n1 * 0.62 + n2 * 0.38);

    // Filamento central suave + estela gaseosa difusa sin bordes poligonales
    float core = exp(-across * across * 16.0);
    float silk = pow(edgeMask, 1.85) * plasma;
    float energy = (silk * 0.78 + core * 0.96) * endFade * vFade;

    vec3 col = mix(uColorEdge, uColorCore, clamp(core * 1.12 + n2 * 0.24, 0.0, 1.0));
    float alpha = clamp(energy * uOpacity, 0.0, 0.94);
    if (alpha < 0.006) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const BOLT_VERT_SHADER = `
  attribute float aIntensity;
  varying vec2 vUv;
  varying float vIntensity;
  void main() {
    vUv = uv;
    vIntensity = aIntensity;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BOLT_FRAG_SHADER = `
  precision highp float;
  uniform float uTime;
  uniform vec3 uColorCore;
  uniform vec3 uColorGlow;
  uniform float uOpacity;
  varying vec2 vUv;
  varying float vIntensity;

  void main() {
    float across = abs(vUv.y - 0.5) * 2.0;
    float endFade = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
    float crackle = 0.84 + 0.16 * sin(vUv.x * 36.0 - uTime * 44.0) * cos(vUv.x * 17.0 + uTime * 29.0);

    // Bloom óptico multicapa: núcleo blanco aguja + corona plasmática suave sin dientes
    float core = exp(-across * across * 28.0);
    float midGlow = exp(-across * across * 5.6);
    float halo = pow(smoothstep(1.0, 0.0, across), 2.5);

    vec3 col = uColorGlow * (halo * 0.62 + midGlow * 1.05) + uColorCore * (core * 1.55);
    float alpha = clamp((halo * 0.44 + midGlow * 0.72 + core) * endFade * vIntensity * crackle * uOpacity, 0.0, 1.0);
    if (alpha < 0.007) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const RING_VERT_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAG_SHADER = `
  precision highp float;
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform vec3 uColorAlt;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < 0.008) discard;
    vec2 centered = vUv - 0.5;
    float r = length(centered) * 2.0;
    float ang = atan(centered.y, centered.x);
    float wave = 0.74 + 0.26 * sin(r * 18.0 - uTime * 4.2);
    float sheen = 0.5 + 0.5 * sin(ang * 4.0 + uTime * 2.6);
    vec3 col = mix(uColor, uColorAlt, clamp(tex.r * 0.35 + sheen * 0.28, 0.0, 1.0));
    float alpha = clamp(tex.a * uOpacity * wave, 0.0, 0.92);
    gl_FragColor = vec4(col, alpha);
  }
`;

let cachedGlowTex = null;
let cachedStarTex = null;
let cachedRuneTex = null;

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Halo volumétrico suave 256×256 con caída óptica cúbica.
 */
function getSoftGlowTexture() {
  if (cachedGlowTex) return cachedGlowTex;
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.18, 'rgba(255, 255, 255, 0.62)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.18)');
  grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.04)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  cachedGlowTex = new THREE.CanvasTexture(canvas);
  cachedGlowTex.colorSpace = THREE.SRGBColorSpace;
  cachedGlowTex.needsUpdate = true;
  return cachedGlowTex;
}

/**
 * Destello estelar óptico 256×256 (cruz anamórfica de 4 puntas + bokeh suave + núcleo diamante).
 */
function getStarSparkleTexture() {
  if (cachedStarTex) return cachedStarTex;
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const half = size * 0.5;

  // 1) Bokeh circular difuso
  const bg = ctx.createRadialGradient(half, half, 0, half, half, half);
  bg.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  bg.addColorStop(0.14, 'rgba(255, 255, 255, 0.78)');
  bg.addColorStop(0.36, 'rgba(255, 255, 255, 0.22)');
  bg.addColorStop(0.68, 'rgba(255, 255, 255, 0.04)');
  bg.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // 2) Rayos principales en cruz (horizontal y vertical afilados)
  const drawSpike = (angleRad, len, width, alpha) => {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(angleRad);
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0.0, 'rgba(255,255,255,0)');
    g.addColorStop(0.36, `rgba(255,255,255,${alpha * 0.42})`);
    g.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
    g.addColorStop(0.64, `rgba(255,255,255,${alpha * 0.42})`);
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -width, len, 0);
    ctx.quadraticCurveTo(0, width, -len, 0);
    ctx.fill();
    ctx.restore();
  };

  drawSpike(0, half * 0.94, 7.5, 0.95);
  drawSpike(Math.PI * 0.5, half * 0.94, 7.5, 0.95);
  drawSpike(Math.PI * 0.25, half * 0.52, 4.2, 0.52);
  drawSpike(-Math.PI * 0.25, half * 0.52, 4.2, 0.52);

  // 3) Núcleo central incandescente
  const core = ctx.createRadialGradient(half, half, 0, half, half, half * 0.22);
  core.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  core.addColorStop(0.5, 'rgba(255,255,255,0.85)');
  core.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(half, half, half * 0.22, 0, Math.PI * 2);
  ctx.fill();

  cachedStarTex = new THREE.CanvasTexture(canvas);
  cachedStarTex.colorSpace = THREE.SRGBColorSpace;
  cachedStarTex.needsUpdate = true;
  return cachedStarTex;
}

/**
 * Sello rúnico arcano 512×512 con filigrana geométrica, arcos y bloom óptico pre-horneado.
 */
function getSacredRuneTexture() {
  if (cachedRuneTex) return cachedRuneTex;
  if (typeof document === 'undefined') return null;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Halo difuso radial suave
  const bg = ctx.createRadialGradient(cx, cy, size * 0.16, cx, cy, size * 0.49);
  bg.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  bg.addColorStop(0.54, 'rgba(255,255,255,0.08)');
  bg.addColorStop(0.76, 'rgba(255,255,255,0.28)');
  bg.addColorStop(0.86, 'rgba(255,255,255,0.44)');
  bg.addColorStop(0.94, 'rgba(255,255,255,0.12)');
  bg.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.shadowColor = 'rgba(255,255,255,0.85)';
  ctx.shadowBlur = 12;

  // Triple aro concéntrico elegante
  const strokeCircle = (r, lw, alpha) => {
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  };
  strokeCircle(size * 0.44, 3.6, 0.94);
  strokeCircle(size * 0.412, 1.4, 0.56);
  strokeCircle(size * 0.345, 2.2, 0.72);
  strokeCircle(size * 0.255, 1.2, 0.32);

  // 24 marcas arcanas finas + 8 diamantes cardinales
  const ticks = 24;
  for (let i = 0; i < ticks; i++) {
    const a = (i / ticks) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    const r0 = size * (isMajor ? 0.335 : 0.365);
    const r1 = size * (isMajor ? 0.455 : 0.415);
    ctx.strokeStyle = isMajor ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.52)';
    ctx.lineWidth = isMajor ? 2.6 : 1.3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();

    if (isMajor) {
      const dr = size * 0.392;
      const dx = cx + Math.cos(a) * dr;
      const dy = cy + Math.sin(a) * dr;
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.arc(dx, dy, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Estrella octogonal entrelazada con pétalos suaves
  ctx.strokeStyle = 'rgba(255,255,255,0.40)';
  ctx.lineWidth = 1.6;
  for (let pass = 0; pass < 2; pass++) {
    const offset = pass * (Math.PI / 4);
    ctx.beginPath();
    for (let k = 0; k <= 4; k++) {
      const a = offset + (k / 4) * Math.PI * 2;
      const x = cx + Math.cos(a) * size * 0.345;
      const y = cy + Math.sin(a) * size * 0.345;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Arcos ornamentales interiores
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const px = cx + Math.cos(a) * size * 0.25;
    const py = cy + Math.sin(a) * size * 0.25;
    ctx.beginPath();
    ctx.arc(px, py, size * 0.095, a - 0.9, a + 0.9);
    ctx.stroke();
  }

  ctx.restore();

  cachedRuneTex = new THREE.CanvasTexture(canvas);
  cachedRuneTex.colorSpace = THREE.SRGBColorSpace;
  cachedRuneTex.needsUpdate = true;
  return cachedRuneTex;
}

/**
 * Configuración visual de aura de SET COMPLETO por hito (+7, +9, +13).
 * Si setAuraTier < 7, el aura de cuerpo completo permanece apagada.
 */
export function getRefineVfxConfig(setAuraTier = 0, highRefineCount = 0) {
  const p = Math.max(0, Math.min(13, Math.floor(Number(setAuraTier) || 0)));
  const setBoost = Math.min(1, Math.max(0, Number(highRefineCount) || 0) / 6);

  // Set completo +13: arcos eléctricos ópticos rojos y blancos + filamentos de plasma + doble sello
  if (p >= 13) {
    return {
      plus: p,
      tier: 6,
      active: true,
      ringHex: 0xff223c,
      ringAltHex: 0xffffff,
      ringOpacity: 0.46 + setBoost * 0.08,
      ringScale: 24.4,
      ringSpeed: 1.2,
      secondRing: true,
      haloHex: 0xff2442,
      haloOpacity: 0.16 + setBoost * 0.03,
      haloScale: 52,
      particleCount: 34,
      particleColorA: 0xffffff,
      particleColorB: 0xff334e,
      particleSize: 4.0,
      particleSpeed: 21,
      ribbonMode: 'orbit',
      ribbonCount: 2,
      ribbonCoreA: 0xffe6eb,
      ribbonEdgeA: 0xff1e3c,
      ribbonCoreB: 0xffffff,
      ribbonEdgeB: 0xff7088,
      ribbonSpeed: 2.1,
      ribbonFlowSpeed: 2.6,
      ribbonHalfWA: 1.45,
      ribbonHalfWB: 0.95,
      ribbonOpacityA: 0.62,
      ribbonOpacityB: 0.68,
      boltCount: 5,
      forkCount: 3,
      boltJitter: 4.6,
      boltWidth: 2.45,
      boltOpacity: 0.92,
      boltRefreshMin: 0.055,
      boltRefreshMax: 0.10,
      boltGlowHex: 0xff1a36,
      boltCoreHex: 0xffffff,
      rimLightHex: 0xff3b52,
      rimLightIntensity: 0.72
    };
  }

  // Set completo +9 (hasta +12): doble espiral celeste de plasma FBM ascendiendo + destellos diamante
  if (p >= 9) {
    return {
      plus: p,
      tier: 4,
      active: true,
      ringHex: 0x38bdf8,
      ringAltHex: 0xe6fbff,
      ringOpacity: 0.42,
      ringScale: 22.4,
      ringSpeed: 0.85,
      secondRing: true,
      haloHex: 0x38bdf8,
      haloOpacity: 0.14,
      haloScale: 46,
      particleCount: 28,
      particleColorA: 0xf0fcff,
      particleColorB: 0x38bdf8,
      particleSize: 3.8,
      particleSpeed: 18,
      ribbonMode: 'ascending_spiral',
      ribbonCount: 2,
      ribbonCoreA: 0xe6fcff,
      ribbonEdgeA: 0x1ca7f2,
      ribbonCoreB: 0xffffff,
      ribbonEdgeB: 0x7dd3fc,
      ribbonSpeed: 0.42,
      ribbonFlowSpeed: 2.2,
      ribbonHalfWA: 2.45,
      ribbonHalfWB: 1.65,
      ribbonOpacityA: 0.84,
      ribbonOpacityB: 0.86,
      boltCount: 0,
      forkCount: 0,
      boltJitter: 0,
      boltWidth: 0,
      boltOpacity: 0,
      boltRefreshMin: 0.2,
      boltRefreshMax: 0.3,
      boltGlowHex: 0x38bdf8,
      boltCoreHex: 0xffffff,
      rimLightHex: 0x7dd3fc,
      rimLightIntensity: 0.54
    };
  }

  // Set completo +7 (y +8): destellos estelares dorados ascendentes + sello arcano dorado
  if (p >= 7) {
    return {
      plus: p,
      tier: 3,
      active: true,
      ringHex: 0xfacc15,
      ringAltHex: 0xfff8d6,
      ringOpacity: 0.32,
      ringScale: 20.6,
      ringSpeed: 0.58,
      secondRing: false,
      haloHex: 0xf5c43b,
      haloOpacity: 0.10,
      haloScale: 40,
      particleCount: 30,
      particleColorA: 0xfffdf0,
      particleColorB: 0xfacc15,
      particleSize: 3.6,
      particleSpeed: 15,
      ribbonMode: 'orbit',
      ribbonCount: 0,
      ribbonCoreA: 0xfffbe6,
      ribbonEdgeA: 0xfacc15,
      ribbonCoreB: 0xffffff,
      ribbonEdgeB: 0xfde047,
      ribbonSpeed: 1.0,
      ribbonFlowSpeed: 1.6,
      ribbonHalfWA: 1.2,
      ribbonHalfWB: 0.8,
      ribbonOpacityA: 0.5,
      ribbonOpacityB: 0.5,
      boltCount: 0,
      forkCount: 0,
      boltJitter: 0,
      boltWidth: 0,
      boltOpacity: 0,
      boltRefreshMin: 0.2,
      boltRefreshMax: 0.3,
      boltGlowHex: 0xfacc15,
      boltCoreHex: 0xffffff,
      rimLightHex: 0xffd778,
      rimLightIntensity: 0.36
    };
  }

  return {
    plus: p,
    tier: 0,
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
    particleSize: 3.0,
    particleSpeed: 8,
    ribbonMode: 'orbit',
    ribbonCount: 0,
    ribbonCoreA: 0xffffff,
    ribbonEdgeA: 0xffffff,
    ribbonCoreB: 0xffffff,
    ribbonEdgeB: 0xffffff,
    ribbonSpeed: 0,
    ribbonFlowSpeed: 1.0,
    ribbonHalfWA: 1.0,
    ribbonHalfWB: 0.7,
    ribbonOpacityA: 0,
    ribbonOpacityB: 0,
    boltCount: 0,
    forkCount: 0,
    boltJitter: 0,
    boltWidth: 0,
    boltOpacity: 0,
    boltRefreshMin: 0.2,
    boltRefreshMax: 0.3,
    boltGlowHex: 0xffffff,
    boltCoreHex: 0xffffff,
    rimLightHex: 0x000000,
    rimLightIntensity: 0
  };
}

/**
 * Configuración de destello individual confinado a una sola pieza (+7, +9, +11, +13).
 */
export function getPieceRefineVfxConfig(refinePlus = 0, finishKey = 'default') {
  const p = Math.max(0, Math.min(13, Math.floor(Number(refinePlus) || 0)));
  if (p < 7) return null;

  const setHex = SET_METAL_RIM_HEX[finishKey] || SET_METAL_RIM_HEX.default;

  if (p >= 13) {
    _tmpColor.setHex(setHex).lerp(_tmpColorB.setHex(0xff3656), 0.60);
    return {
      plus: p,
      rimHex: _tmpColor.getHex(),
      rimAltHex: 0xfff0f4,
      rimPower: 2.25,
      rimBase: 0.56,
      rimAmp: 0.16,
      rimSpeed: 4.5,
      sparkleCount: 8,
      sparkleColorA: 0xffffff,
      sparkleColorB: _tmpColor.getHex(),
      sparkleSize: 2.55,
      sparkleOpacity: 0.86,
      sparkleSpeed: 0.54,
      boltCount: 2,
      boltGlowHex: 0xff2846,
      boltCoreHex: 0xffffff,
      boltWorldWidth: 0.92,
      boltOpacity: 0.66,
      boltDuty: 0.72,
      boltRefreshMin: 0.085,
      boltRefreshMax: 0.165
    };
  }
  if (p >= 11) {
    _tmpColor.setHex(setHex).lerp(_tmpColorB.setHex(0xff5a76), 0.54);
    return {
      plus: p,
      rimHex: _tmpColor.getHex(),
      rimAltHex: 0xfff3f6,
      rimPower: 2.38,
      rimBase: 0.48,
      rimAmp: 0.14,
      rimSpeed: 3.9,
      sparkleCount: 6,
      sparkleColorA: 0xfff8fa,
      sparkleColorB: _tmpColor.getHex(),
      sparkleSize: 2.35,
      sparkleOpacity: 0.80,
      sparkleSpeed: 0.46,
      boltCount: 1,
      boltGlowHex: 0xff4662,
      boltCoreHex: 0xffffff,
      boltWorldWidth: 0.80,
      boltOpacity: 0.54,
      boltDuty: 0.62,
      boltRefreshMin: 0.10,
      boltRefreshMax: 0.20
    };
  }
  if (p >= 9) {
    _tmpColor.setHex(setHex).lerp(_tmpColorB.setHex(0x48caff), 0.54);
    return {
      plus: p,
      rimHex: _tmpColor.getHex(),
      rimAltHex: 0xeafcff,
      rimPower: 2.48,
      rimBase: 0.42,
      rimAmp: 0.12,
      rimSpeed: 3.2,
      sparkleCount: 6,
      sparkleColorA: 0xf0fcff,
      sparkleColorB: _tmpColor.getHex(),
      sparkleSize: 2.25,
      sparkleOpacity: 0.78,
      sparkleSpeed: 0.42,
      boltCount: 1,
      boltGlowHex: 0x38c2ff,
      boltCoreHex: 0xf2fcff,
      boltWorldWidth: 0.72,
      boltOpacity: 0.44,
      boltDuty: 0.48,
      boltRefreshMin: 0.14,
      boltRefreshMax: 0.26
    };
  }
  // +7..+8: destello externo armonizado al set + destellos estelares suaves
  _tmpColor.setHex(setHex).lerp(_tmpColorB.setHex(0xffe07d), 0.46);
  return {
    plus: p,
    rimHex: _tmpColor.getHex(),
    rimAltHex: 0xfffbe2,
    rimPower: 2.62,
    rimBase: 0.35,
    rimAmp: 0.10,
    rimSpeed: 2.6,
    sparkleCount: 5,
    sparkleColorA: 0xfffdf0,
    sparkleColorB: _tmpColor.getHex(),
    sparkleSize: 2.05,
    sparkleOpacity: 0.74,
    sparkleSpeed: 0.34,
    boltCount: 0,
    boltGlowHex: 0xffe07d,
    boltCoreHex: 0xffffff,
    boltWorldWidth: 0.65,
    boltOpacity: 0,
    boltDuty: 0,
    boltRefreshMin: 0.2,
    boltRefreshMax: 0.3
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

function buildRibbonUVs(boltCount, segs) {
  const uvs = new Float32Array(boltCount * (segs + 1) * 2 * 2);
  let ptr = 0;
  for (let b = 0; b < boltCount; b++) {
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      uvs[ptr++] = u;
      uvs[ptr++] = 0.0;
      uvs[ptr++] = u;
      uvs[ptr++] = 1.0;
    }
  }
  return uvs;
}

/**
 * Crea un sistema de efectos 3D cinematográficos de SET COMPLETO (+7, +9, +13)
 * acoplable al nodo raíz del héroe.
 */
export function createHeroRefineVfx(options = {}) {
  const scaleFactor = Number(options.scaleFactor) || 1.0;
  const group = new THREE.Group();
  group.name = 'HeroRefineVfx';
  group.visible = false;

  const glowTex = getSoftGlowTexture();
  const starTex = getStarSparkleTexture();
  const runeTex = getSacredRuneTexture();

  // 1. Sello arcano principal 512px con shader animado de ondas radiales + sello interior
  const ringGeo = new THREE.PlaneGeometry(2, 2);
  const ringMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: runeTex },
      uColor: { value: new THREE.Color(0xff223c) },
      uColorAlt: { value: new THREE.Color(0xffffff) },
      uOpacity: { value: 0 },
      uTime: { value: 0 }
    },
    vertexShader: RING_VERT_SHADER,
    fragmentShader: RING_FRAG_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 1.4;
  ringMesh.renderOrder = 4;
  group.add(ringMesh);

  const ring2Mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: runeTex },
      uColor: { value: new THREE.Color(0xffffff) },
      uColorAlt: { value: new THREE.Color(0xe6fbff) },
      uOpacity: { value: 0 },
      uTime: { value: 0 }
    },
    vertexShader: RING_VERT_SHADER,
    fragmentShader: RING_FRAG_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  const ring2Mesh = new THREE.Mesh(ringGeo, ring2Mat);
  ring2Mesh.rotation.x = -Math.PI / 2;
  ring2Mesh.position.y = 1.9;
  ring2Mesh.visible = false;
  ring2Mesh.renderOrder = 5;
  group.add(ring2Mesh);

  // 2. Halo volumétrico suave detrás del torso (textura cúbica 256px)
  const haloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xff2942,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.position.set(0, 31 * scaleFactor, 0);
  haloSprite.renderOrder = 3;
  group.add(haloSprite);

  // 3. Destellos estelares ascendentes (sprite óptico 256px con rayos de 4 puntas)
  const pPos = new Float32Array(MAX_PARTICLES * 3);
  const pCol = new Float32Array(MAX_PARTICLES * 3);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));

  const pMat = new THREE.PointsMaterial({
    map: starTex,
    size: 3.6 * scaleFactor,
    transparent: true,
    opacity: 0.92,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true
  });
  const particles = new THREE.Points(pGeo, pMat);
  particles.frustumCulled = false;
  particles.renderOrder = 7;
  group.add(particles);

  const pData = Array.from({ length: MAX_PARTICLES }, (_, i) => ({
    angle: (i / MAX_PARTICLES) * Math.PI * 2 + Math.random() * 0.6,
    radius: (10 + Math.random() * 13) * scaleFactor,
    y: Math.random() * 58 * scaleFactor,
    speed: 0.62 + Math.random() * 0.72,
    spin: (Math.random() < 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.85),
    isAlt: i % 2 === 1,
    phase: Math.random() * Math.PI * 2
  }));

  // 4. Cintas helicoidales de plasma FBM suave (52 segmentos + shader Gaussiano)
  const ribbonVertCount = (RIBBON_SEGMENTS + 1) * 2;
  const ribbonIndices = buildIndexedRibbonIndices(1, RIBBON_SEGMENTS);
  const ribbonUVs = buildRibbonUVs(1, RIBBON_SEGMENTS);
  const createEnergyRibbon = (renderOrd) => {
    const pos = new Float32Array(ribbonVertCount * 3);
    const fade = new Float32Array(ribbonVertCount);
    fade.fill(1.0);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(ribbonUVs.slice(), 2));
    geo.setAttribute('aFade', new THREE.BufferAttribute(fade, 1));
    geo.setIndex(new THREE.BufferAttribute(ribbonIndices, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorCore: { value: new THREE.Color(0xe6fcff) },
        uColorEdge: { value: new THREE.Color(0x1ca7f2) },
        uOpacity: { value: 0.82 },
        uFlowSpeed: { value: 2.2 }
      },
      vertexShader: RIBBON_VERT_SHADER,
      fragmentShader: RIBBON_FRAG_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrd;
    group.add(mesh);
    return { mesh, geo, mat, pos, fade };
  };
  const orbitRibbons = [createEnergyRibbon(6), createEnergyRibbon(7)];

  // 5. Rayos eléctricos ópticos 3D (+13 set completo: shader unificado con núcleo aguja + bloom suave)
  const boltVertTotal = MAX_BOLTS * BOLT_NODES * 2;
  const boltIndices = buildIndexedRibbonIndices(MAX_BOLTS, BOLT_SEGMENTS);
  const boltUVs = buildRibbonUVs(MAX_BOLTS, BOLT_SEGMENTS);

  const boltPos = new Float32Array(boltVertTotal * 3);
  const boltInt = new Float32Array(boltVertTotal);
  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPos, 3));
  boltGeo.setAttribute('uv', new THREE.BufferAttribute(boltUVs, 2));
  boltGeo.setAttribute('aIntensity', new THREE.BufferAttribute(boltInt, 1));
  boltGeo.setIndex(new THREE.BufferAttribute(boltIndices, 1));

  const boltMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorCore: { value: new THREE.Color(0xffffff) },
      uColorGlow: { value: new THREE.Color(0xff1a36) },
      uOpacity: { value: 0.92 }
    },
    vertexShader: BOLT_VERT_SHADER,
    fragmentShader: BOLT_FRAG_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  const lightningMesh = new THREE.Mesh(boltGeo, boltMat);
  lightningMesh.visible = false;
  lightningMesh.frustumCulled = false;
  lightningMesh.renderOrder = 8;
  group.add(lightningMesh);

  const bolts = Array.from({ length: MAX_BOLTS }, () => ({
    nodes: Array.from({ length: BOLT_NODES }, () => new THREE.Vector3()),
    timer: 0,
    life: 0.08,
    intensity: 1,
    active: false,
    isFork: false
  }));

  let cfg = getRefineVfxConfig(0, 0);
  let lastTier = -1;
  let lastHighCount = -1;
  let disposed = false;

  const colA = new THREE.Color();
  const colB = new THREE.Color();

  const regenerateBoltPath = (bolt, isFork, parentBolt = null) => {
    const nodes = bolt.nodes;
    const pStart = nodes[0];
    const pEnd = nodes[BOLT_SEGMENTS];

    if (isFork && parentBolt) {
      const splitIdx = 3 + Math.floor(Math.random() * (BOLT_SEGMENTS - 6));
      pStart.copy(parentBolt.nodes[splitIdx]);
      const angle = Math.random() * Math.PI * 2;
      const reach = (10 + Math.random() * 11) * scaleFactor;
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
      const rSpread = 2.6 * scaleFactor;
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

    const jitterAmp = (cfg.boltJitter || 4.6) * scaleFactor * (isFork ? 0.62 : 1.0);
    // Desplazamiento fractal suave (onda macro + quiebres eléctricos finos)
    const macroPhase = Math.random() * Math.PI * 2;
    for (let i = 1; i < BOLT_SEGMENTS; i++) {
      const t = i / BOLT_SEGMENTS;
      const env = Math.sin(t * Math.PI);
      _mid.lerpVectors(pStart, pEnd, t);
      const swayA = Math.sin(t * Math.PI * 2.0 + macroPhase) * jitterAmp * 0.42;
      const swayB = Math.cos(t * Math.PI * 2.0 + macroPhase) * jitterAmp * 0.42;
      const jA = (swayA + (Math.random() - 0.5) * 1.45 * jitterAmp) * env;
      const jB = (swayB + (Math.random() - 0.5) * 1.45 * jitterAmp) * env;
      nodes[i].copy(_mid).addScaledVector(_perpA, jA).addScaledVector(_perpB, jB);
    }

    bolt.isFork = isFork;
    bolt.active = true;
    bolt.timer = 0;
    bolt.life =
      (cfg.boltRefreshMin || 0.055) +
      Math.random() * Math.max(0.02, (cfg.boltRefreshMax || 0.1) - (cfg.boltRefreshMin || 0.055));
    bolt.intensity = 0.78 + Math.random() * 0.35;
  };

  const setRefineState = (setAuraTier = 0, highRefineCount = 0) => {
    const p = Math.max(0, Math.min(13, Math.floor(Number(setAuraTier) || 0)));
    const hc = Math.max(0, Math.floor(Number(highRefineCount) || 0));
    if (p === lastTier && hc === lastHighCount) return;
    lastTier = p;
    lastHighCount = hc;

    cfg = getRefineVfxConfig(p, hc);
    group.visible = cfg.active;
    if (!cfg.active) return;

    ringMat.uniforms.uColor.value.setHex(cfg.ringHex);
    ringMat.uniforms.uColorAlt.value.setHex(cfg.ringAltHex);
    ring2Mat.uniforms.uColor.value.setHex(cfg.ringAltHex);
    ring2Mat.uniforms.uColorAlt.value.setHex(cfg.ringHex);
    ring2Mesh.visible = cfg.secondRing;

    haloMat.color.setHex(cfg.haloHex);
    haloSprite.scale.set(cfg.haloScale * scaleFactor, cfg.haloScale * 1.18 * scaleFactor, 1);

    pMat.size = cfg.particleSize * scaleFactor;
    pGeo.setDrawRange(0, Math.min(MAX_PARTICLES, cfg.particleCount));
    colA.setHex(cfg.particleColorA);
    colB.setHex(cfg.particleColorB);

    for (let i = 0; i < orbitRibbons.length; i++) {
      const rb = orbitRibbons[i];
      rb.mesh.visible = i < cfg.ribbonCount;
      rb.mat.uniforms.uColorCore.value.setHex(i === 0 ? cfg.ribbonCoreA : cfg.ribbonCoreB);
      rb.mat.uniforms.uColorEdge.value.setHex(i === 0 ? cfg.ribbonEdgeA : cfg.ribbonEdgeB);
      rb.mat.uniforms.uOpacity.value = i === 0 ? cfg.ribbonOpacityA : cfg.ribbonOpacityB;
      rb.mat.uniforms.uFlowSpeed.value = cfg.ribbonFlowSpeed;
    }

    boltMat.uniforms.uColorGlow.value.setHex(cfg.boltGlowHex);
    boltMat.uniforms.uColorCore.value.setHex(cfg.boltCoreHex);
    boltMat.uniforms.uOpacity.value = cfg.boltOpacity;

    const totalBolts = Math.min(MAX_BOLTS, cfg.boltCount + cfg.forkCount);
    const hasBolts = totalBolts > 0;
    lightningMesh.visible = hasBolts;
    if (hasBolts) {
      boltGeo.setDrawRange(0, totalBolts * BOLT_SEGMENTS * 6);
      for (let b = 0; b < totalBolts; b++) {
        const isFork = b >= cfg.boltCount;
        regenerateBoltPath(bolts[b], isFork, isFork ? bolts[b % Math.max(1, cfg.boltCount)] : null);
      }
    }
  };

  const update = (dt, timeSec, camera = null) => {
    if (disposed || !cfg.active) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * (cfg.plus >= 13 ? 4.8 : 2.6));

    // A) Sellos arcanos de suelo animados
    const rScale = cfg.ringScale * scaleFactor * (0.97 + pulse * 0.06);
    ringMesh.scale.set(rScale, rScale, 1);
    ringMesh.rotation.z = timeSec * cfg.ringSpeed;
    ringMat.uniforms.uOpacity.value = cfg.ringOpacity * (0.82 + pulse * 0.22);
    ringMat.uniforms.uTime.value = timeSec;

    if (cfg.secondRing) {
      const r2Scale = rScale * 0.72;
      ring2Mesh.scale.set(r2Scale, r2Scale, 1);
      ring2Mesh.rotation.z = -timeSec * cfg.ringSpeed * 1.4;
      ring2Mat.uniforms.uOpacity.value = cfg.ringOpacity * 0.62 * (0.76 + (1 - pulse) * 0.28);
      ring2Mat.uniforms.uTime.value = timeSec * 1.25;
    }

    // B) Halo volumétrico suave detrás del torso
    haloMat.opacity = cfg.haloOpacity * (0.84 + pulse * 0.24);

    // C) Destellos estelares ascendentes (256px optical starburst)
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
      const twinkle = 0.54 + 0.46 * Math.sin(timeSec * 8.2 + pd.phase);
      const bright = fade * twinkle;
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

    // D) Cintas de plasma FBM (+9 espiral celeste ascendente continua / +13 filamentos rojo-blanco)
    const isAscendingSpiral = cfg.ribbonMode === 'ascending_spiral';
    for (let rIdx = 0; rIdx < cfg.ribbonCount && rIdx < orbitRibbons.length; rIdx++) {
      const rb = orbitRibbons[rIdx];
      rb.mat.uniforms.uTime.value = timeSec + rIdx * 1.7;
      const halfW = (rIdx === 0 ? cfg.ribbonHalfWA : cfg.ribbonHalfWB) * scaleFactor;

      if (isAscendingSpiral) {
        const cycle = (timeSec * cfg.ribbonSpeed + rIdx * 0.5) % 1.0;
        const headY = -6 + cycle * 82;
        const streakHeight = 42;
        const angleBase = timeSec * 2.05 + rIdx * Math.PI;

        for (let s = 0; s <= RIBBON_SEGMENTS; s++) {
          const t = s / RIBBON_SEGMENTS;
          const rawY = headY - (1 - t) * streakHeight;
          const clampedY = Math.max(2, Math.min(62, rawY));
          const y = clampedY * scaleFactor;
          const heightFade = smoothstep(2, 10, rawY) * (1 - smoothstep(54, 63, rawY));

          const ang = angleBase + rawY * 0.142;
          const normH = (clampedY - 2) / 60;
          const rad = (17.2 - normH * 3.4 + Math.sin(rawY * 0.16 + rIdx) * 1.0) * scaleFactor;
          const px = Math.cos(ang) * rad;
          const pz = Math.sin(ang) * rad;

          _segDir.set(-Math.sin(ang) * rad * 0.142, 1.0 * scaleFactor, Math.cos(ang) * rad * 0.142).normalize();
          _toCam.set(_camLocal.x - px, _camLocal.y - y, _camLocal.z - pz).normalize();
          _side.crossVectors(_segDir, _toCam);
          if (_side.lengthSq() < 0.0001) _side.set(1, 0, 0);
          else _side.normalize();

          const endTaper = 0.25 + 0.75 * Math.sin(t * Math.PI);
          const w = halfW * endTaper * (0.3 + 0.7 * heightFade);
          const vIdx = s * 2;
          const p0 = vIdx * 3;
          const p1 = (vIdx + 1) * 3;

          rb.pos[p0] = px - _side.x * w;
          rb.pos[p0 + 1] = y - _side.y * w;
          rb.pos[p0 + 2] = pz - _side.z * w;
          rb.pos[p1] = px + _side.x * w;
          rb.pos[p1 + 1] = y + _side.y * w;
          rb.pos[p1 + 2] = pz + _side.z * w;

          const headBoost = 0.58 + 0.42 * t;
          const fVal = heightFade * headBoost;
          rb.fade[vIdx] = fVal;
          rb.fade[vIdx + 1] = fVal;
        }
      } else {
        const dir = rIdx === 0 ? 1 : -1;
        const baseAngle = timeSec * cfg.ribbonSpeed * dir + rIdx * Math.PI;

        for (let s = 0; s <= RIBBON_SEGMENTS; s++) {
          const t = s / RIBBON_SEGMENTS;
          const ang = baseAngle - t * Math.PI * 1.75 * dir;
          const rad = (17 + Math.sin(t * Math.PI * 2 + timeSec * 2.1) * 3.2) * scaleFactor;
          const y = (9 + t * 44 + Math.sin(timeSec * 2.8 + rIdx * 2 + t * 4) * 3.2) * scaleFactor;
          const px = Math.cos(ang) * rad;
          const pz = Math.sin(ang) * rad;

          _segDir.set(-Math.sin(ang) * dir, 0.55, Math.cos(ang) * dir).normalize();
          _toCam.set(_camLocal.x - px, _camLocal.y - y, _camLocal.z - pz).normalize();
          _side.crossVectors(_segDir, _toCam);
          if (_side.lengthSq() < 0.0001) _side.set(1, 0, 0);
          else _side.normalize();

          const taper = 0.2 + 0.8 * Math.sin(t * Math.PI);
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

          const fVal = 0.72 + 0.28 * pulse;
          rb.fade[vIdx] = fVal;
          rb.fade[vIdx + 1] = fVal;
        }
      }

      rb.geo.attributes.position.needsUpdate = true;
      rb.geo.attributes.aFade.needsUpdate = true;
    }

    // E) Rayos eléctricos ópticos 3D ROJOS y BLANCOS (Set completo +13)
    const totalBolts = Math.min(MAX_BOLTS, cfg.boltCount + cfg.forkCount);
    if (totalBolts > 0) {
      boltMat.uniforms.uTime.value = timeSec;
      const halfBase = cfg.boltWidth * 0.5 * scaleFactor;

      for (let b = 0; b < totalBolts; b++) {
        const bolt = bolts[b];
        const isFork = b >= cfg.boltCount;
        bolt.timer += safeDt;
        if (bolt.timer >= bolt.life) {
          regenerateBoltPath(bolt, isFork, isFork ? bolts[b % Math.max(1, cfg.boltCount)] : null);
        }

        const lifeProg = bolt.timer / Math.max(0.01, bolt.life);
        const flicker = (1.0 - lifeProg * 0.38) * bolt.intensity * (0.82 + 0.22 * Math.sin(timeSec * 44 + b * 7));
        const widthScale = isFork ? 0.68 : 1.0;
        const nodes = bolt.nodes;
        const vertOffset = b * BOLT_NODES * 2;

        for (let i = 0; i < BOLT_NODES; i++) {
          const cur = nodes[i];
          if (i === 0) _segDir.subVectors(nodes[1], cur);
          else if (i === BOLT_SEGMENTS) _segDir.subVectors(cur, nodes[i - 1]);
          else _segDir.subVectors(nodes[i + 1], nodes[i - 1]);

          if (_segDir.lengthSq() < 0.0001) _segDir.set(0, 1, 0);
          else _segDir.normalize();

          _toCam.subVectors(_camLocal, cur);
          if (_toCam.lengthSq() < 0.0001) _toCam.set(0, 0, 1);
          else _toCam.normalize();

          _side.crossVectors(_segDir, _toCam);
          if (_side.lengthSq() < 0.0001) _side.set(1, 0, 0);
          else _side.normalize();

          const t = i / BOLT_SEGMENTS;
          const tipTaper = 0.32 + 0.68 * Math.sin(t * Math.PI);
          const hw = halfBase * widthScale * tipTaper;

          const vIdx0 = vertOffset + i * 2;
          const v0 = vIdx0 * 3;
          const v1 = (vIdx0 + 1) * 3;

          boltPos[v0] = cur.x - _side.x * hw;
          boltPos[v0 + 1] = cur.y - _side.y * hw;
          boltPos[v0 + 2] = cur.z - _side.z * hw;
          boltPos[v1] = cur.x + _side.x * hw;
          boltPos[v1 + 1] = cur.y + _side.y * hw;
          boltPos[v1 + 2] = cur.z + _side.z * hw;

          boltInt[vIdx0] = flicker;
          boltInt[vIdx0 + 1] = flicker;
        }
      }

      boltGeo.attributes.position.needsUpdate = true;
      boltGeo.attributes.aIntensity.needsUpdate = true;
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
    boltGeo.dispose();
    boltMat.dispose();
  };

  return {
    group,
    setRefineState,
    update,
    dispose
  };
}

/**
 * Crea un VFX sutil y pulido confinado exclusivamente a UNA pieza equipada (+7, +9, +11, +13):
 * - Destello externo Fresnel animado con barrido metálico armonizado al color del set.
 * - Destellos estelares ópticos (256px) flotando ceñidos a la pieza.
 * - Micro-arcos eléctricos con shader óptico suave (+9 celeste sutil, +11/+13 carmesí-blanco).
 */
export function createPieceRefineVfx(pieceRoot, refinePlus = 0, options = {}) {
  const cfg = getPieceRefineVfxConfig(refinePlus, options.finishKey || 'default');
  if (!cfg || !pieceRoot) return null;

  pieceRoot.updateMatrixWorld(true);
  _pieceBox.makeEmpty().setFromObject(pieceRoot);
  if (_pieceBox.isEmpty()) return null;

  _pieceBox.getSize(_pieceSize);
  _pieceBox.getCenter(_pieceCenter);
  const hx = Math.max(0.02, _pieceSize.x * 0.5);
  const hy = Math.max(0.02, _pieceSize.y * 0.5);
  const hz = Math.max(0.02, _pieceSize.z * 0.5);
  const maxDim = Math.max(_pieceSize.x, _pieceSize.y, _pieceSize.z, 0.04);
  const cx = _pieceCenter.x;
  const cy = _pieceCenter.y;
  const cz = _pieceCenter.z;

  const vfxGroup = new THREE.Group();
  vfxGroup.name = `PieceRefineVfx_p${cfg.plus}`;
  vfxGroup.userData = { isRefineVfx: true };

  // 1) Destello externo Fresnel animado con barrido de energía
  const rimBaseCol = new THREE.Color(cfg.rimHex);
  const rimAltCol = new THREE.Color(cfg.rimAltHex);
  const rimMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: rimBaseCol.clone() },
      uColorAlt: { value: rimAltCol.clone() },
      uIntensity: { value: cfg.rimBase },
      uPower: { value: cfg.rimPower },
      uTime: { value: 0 },
      uSweepScale: { value: Math.min(24.0, Math.max(0.25, 6.0 / Math.max(0.15, maxDim))) }
    },
    vertexShader: FRESNEL_VERT_SHADER,
    fragmentShader: FRESNEL_FRAG_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });

  const rimOverlays = [];
  const sourceMeshes = [];
  pieceRoot.traverse((ch) => {
    if (!ch.isMesh || !ch.geometry || ch.userData?.isRefineVfx) return;
    const mat = Array.isArray(ch.material) ? ch.material[0] : ch.material;
    if (mat && mat.transparent) return;
    sourceMeshes.push(ch);
  });

  for (let i = 0; i < sourceMeshes.length; i++) {
    const src = sourceMeshes[i];
    const overlay = new THREE.Mesh(src.geometry, rimMat);
    overlay.name = 'PieceFresnelRim';
    overlay.frustumCulled = false;
    overlay.castShadow = false;
    overlay.receiveShadow = false;
    overlay.renderOrder = 6;
    overlay.userData = {
      ownsGeometry: false,
      ownsMaterials: false,
      isRefineVfx: true
    };
    src.add(overlay);
    rimOverlays.push(overlay);
  }

  // 2) Destellos estelares ópticos locales (256px starburst)
  const starTex = getStarSparkleTexture();
  const sCount = cfg.sparkleCount;
  const sPos = new Float32Array(sCount * 3);
  const sCol = new Float32Array(sCount * 3);
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));

  const sMat = new THREE.PointsMaterial({
    map: starTex,
    size: cfg.sparkleSize,
    transparent: true,
    opacity: cfg.sparkleOpacity,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true
  });
  const sPoints = new THREE.Points(sGeo, sMat);
  sPoints.frustumCulled = false;
  sPoints.renderOrder = 8;
  sPoints.userData = { isRefineVfx: true };
  vfxGroup.add(sPoints);

  const sColA = new THREE.Color(cfg.sparkleColorA);
  const sColB = new THREE.Color(cfg.sparkleColorB);
  const sData = Array.from({ length: sCount }, (_, i) => ({
    ux: (Math.random() - 0.5) * 2.15,
    uy: (i / Math.max(1, sCount)) * 2 - 1,
    uz: (Math.random() - 0.5) * 2.15,
    drift: 0.68 + Math.random() * 0.62,
    phase: Math.random() * Math.PI * 2,
    isAlt: i % 2 === 1
  }));

  // 3) Micro-rayitos con shader eléctrico óptico suave confinados a esta pieza (+9/+11/+13)
  const bCount = cfg.boltCount;
  let boltMesh = null;
  let boltGeo = null;
  let boltMat = null;
  let boltPos = null;
  let boltInt = null;
  let pieceBolts = null;

  const samplePieceSurfacePoint = (outVec, biasLongAxis = 0) => {
    if (hy > hx * 1.8 && hy > hz * 1.8 && biasLongAxis !== 0) {
      const yFrac =
        biasLongAxis < 0
          ? -0.78 + Math.random() * 0.52
          : 0.20 + Math.random() * 0.74;
      const a = Math.random() * Math.PI * 2;
      outVec.set(
        cx + Math.cos(a) * hx * 1.12,
        cy + yFrac * hy,
        cz + Math.sin(a) * hz * 1.12
      );
      return;
    }
    const u = (Math.random() - 0.5) * 2.08;
    const v = (Math.random() - 0.5) * 2.08;
    const w = (Math.random() - 0.5) * 2.08;
    const maxAbs = Math.max(Math.abs(u), Math.abs(v), Math.abs(w), 0.25);
    const push = 1.06 / maxAbs;
    outVec.set(
      cx + u * push * hx * 0.96,
      cy + v * push * hy * 0.96,
      cz + w * push * hz * 0.96
    );
  };

  const regenPieceBolt = (bolt) => {
    const nodes = bolt.nodes;
    samplePieceSurfacePoint(nodes[0], -1);
    samplePieceSurfacePoint(nodes[PIECE_BOLT_SEGMENTS], 1);

    _segDir.subVectors(nodes[PIECE_BOLT_SEGMENTS], nodes[0]);
    const len = _segDir.length();
    if (len < 0.0001) _segDir.set(0, 1, 0);
    else _segDir.divideScalar(len);

    const refAxis = Math.abs(_segDir.y) > 0.9 ? _altRef : _upRef;
    _perpA.crossVectors(_segDir, refAxis).normalize();
    _perpB.crossVectors(_segDir, _perpA).normalize();

    const jitter = Math.min(maxDim * 0.14, len * 0.24);
    for (let i = 1; i < PIECE_BOLT_SEGMENTS; i++) {
      const t = i / PIECE_BOLT_SEGMENTS;
      const env = Math.sin(t * Math.PI);
      _mid.lerpVectors(nodes[0], nodes[PIECE_BOLT_SEGMENTS], t);
      const jA = (Math.random() - 0.5) * 2 * jitter * env;
      const jB = (Math.random() - 0.5) * 2 * jitter * env;
      nodes[i].copy(_mid).addScaledVector(_perpA, jA).addScaledVector(_perpB, jB);
    }

    bolt.timer = 0;
    bolt.life =
      cfg.boltRefreshMin + Math.random() * Math.max(0.03, cfg.boltRefreshMax - cfg.boltRefreshMin);
    bolt.visiblePass = Math.random() < cfg.boltDuty;
    bolt.intensity = 0.72 + Math.random() * 0.32;
  };

  if (bCount > 0) {
    const vertTotal = bCount * PIECE_BOLT_NODES * 2;
    const indices = buildIndexedRibbonIndices(bCount, PIECE_BOLT_SEGMENTS);
    const uvs = buildRibbonUVs(bCount, PIECE_BOLT_SEGMENTS);
    boltPos = new Float32Array(vertTotal * 3);
    boltInt = new Float32Array(vertTotal);
    boltGeo = new THREE.BufferGeometry();
    boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPos, 3));
    boltGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    boltGeo.setAttribute('aIntensity', new THREE.BufferAttribute(boltInt, 1));
    boltGeo.setIndex(new THREE.BufferAttribute(indices, 1));

    boltMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorCore: { value: new THREE.Color(cfg.boltCoreHex) },
        uColorGlow: { value: new THREE.Color(cfg.boltGlowHex) },
        uOpacity: { value: cfg.boltOpacity }
      },
      vertexShader: BOLT_VERT_SHADER,
      fragmentShader: BOLT_FRAG_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    boltMesh = new THREE.Mesh(boltGeo, boltMat);
    boltMesh.frustumCulled = false;
    boltMesh.renderOrder = 9;
    boltMesh.userData = { ownsGeometry: false, ownsMaterials: false, isRefineVfx: true };
    vfxGroup.add(boltMesh);

    pieceBolts = Array.from({ length: bCount }, () => ({
      nodes: Array.from({ length: PIECE_BOLT_NODES }, () => new THREE.Vector3()),
      timer: Math.random() * 0.15,
      life: 0.12,
      visiblePass: false,
      intensity: 1
    }));
    for (let b = 0; b < bCount; b++) {
      regenPieceBolt(pieceBolts[b]);
    }
  }

  pieceRoot.add(vfxGroup);

  let disposed = false;
  const phaseOffset = Math.random() * Math.PI * 2;

  const update = (dt, timeSec, camera = null) => {
    if (disposed) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    const wave = 0.5 + 0.5 * Math.sin(timeSec * cfg.rimSpeed + phaseOffset);

    // 1) Pulso y barrido suave del destello externo Fresnel
    rimMat.uniforms.uIntensity.value = cfg.rimBase + wave * cfg.rimAmp;
    rimMat.uniforms.uTime.value = timeSec + phaseOffset;

    // 2) Destellos estelares locales subiendo sobre la pieza
    for (let i = 0; i < sCount; i++) {
      const sp = sData[i];
      sp.uy += cfg.sparkleSpeed * sp.drift * safeDt;
      if (sp.uy > 1.15) {
        sp.uy = -1.05;
        sp.ux = (Math.random() - 0.5) * 2.15;
        sp.uz = (Math.random() - 0.5) * 2.15;
      }
      const normY = (sp.uy + 1.05) / 2.2;
      const fade = Math.sin(Math.max(0, Math.min(1, normY)) * Math.PI);
      const twinkle = 0.46 + 0.54 * Math.sin(timeSec * 8.2 + sp.phase);
      const lum = fade * twinkle;

      const idx = i * 3;
      sPos[idx] = cx + sp.ux * hx;
      sPos[idx + 1] = cy + sp.uy * hy;
      sPos[idx + 2] = cz + sp.uz * hz;

      const c = sp.isAlt ? sColB : sColA;
      sCol[idx] = c.r * lum;
      sCol[idx + 1] = c.g * lum;
      sCol[idx + 2] = c.b * lum;
    }
    sGeo.attributes.position.needsUpdate = true;
    sGeo.attributes.color.needsUpdate = true;

    // 3) Micro-rayitos ópticos muy tenues confinados a la pieza
    if (bCount > 0 && pieceBolts && boltMesh && boltMat) {
      boltMat.uniforms.uTime.value = timeSec + phaseOffset;
      vfxGroup.updateMatrixWorld();
      vfxGroup.getWorldScale(_pieceScale);
      const avgWorldScale = Math.max(
        0.001,
        (Math.abs(_pieceScale.x) + Math.abs(_pieceScale.y) + Math.abs(_pieceScale.z)) / 3
      );
      const localHalfW = Math.min(maxDim * 0.095, (cfg.boltWorldWidth * 0.5) / avgWorldScale);

      if (camera) {
        _camLocal.copy(camera.position);
        vfxGroup.worldToLocal(_camLocal);
      } else {
        _camLocal.set(cx, cy + maxDim * 2, cz + maxDim * 4);
      }

      for (let b = 0; b < bCount; b++) {
        const bolt = pieceBolts[b];
        bolt.timer += safeDt;
        if (bolt.timer >= bolt.life) {
          regenPieceBolt(bolt);
        }

        const nodes = bolt.nodes;
        const vertOffset = b * PIECE_BOLT_NODES * 2;
        if (!bolt.visiblePass) {
          for (let i = 0; i < PIECE_BOLT_NODES; i++) {
            const vIdx0 = vertOffset + i * 2;
            const v0 = vIdx0 * 3;
            const v1 = (vIdx0 + 1) * 3;
            boltPos[v0] = cx;
            boltPos[v0 + 1] = cy;
            boltPos[v0 + 2] = cz;
            boltPos[v1] = cx;
            boltPos[v1 + 1] = cy;
            boltPos[v1 + 2] = cz;
            boltInt[vIdx0] = 0;
            boltInt[vIdx0 + 1] = 0;
          }
          continue;
        }

        const lifeProg = bolt.timer / Math.max(0.01, bolt.life);
        const fade = (1.0 - lifeProg * 0.52) * bolt.intensity;

        for (let i = 0; i < PIECE_BOLT_NODES; i++) {
          const cur = nodes[i];
          if (i === 0) _segDir.subVectors(nodes[1], cur);
          else if (i === PIECE_BOLT_SEGMENTS) _segDir.subVectors(cur, nodes[i - 1]);
          else _segDir.subVectors(nodes[i + 1], nodes[i - 1]);

          if (_segDir.lengthSq() < 0.000001) _segDir.set(0, 1, 0);
          else _segDir.normalize();

          _toCam.subVectors(_camLocal, cur);
          if (_toCam.lengthSq() < 0.000001) _toCam.set(0, 0, 1);
          else _toCam.normalize();

          _side.crossVectors(_segDir, _toCam);
          if (_side.lengthSq() < 0.000001) _side.set(1, 0, 0);
          else _side.normalize();

          const t = i / PIECE_BOLT_SEGMENTS;
          const taper = 0.30 + 0.70 * Math.sin(t * Math.PI);
          const hw = localHalfW * taper;

          const vIdx0 = vertOffset + i * 2;
          const v0 = vIdx0 * 3;
          const v1 = (vIdx0 + 1) * 3;
          boltPos[v0] = cur.x - _side.x * hw;
          boltPos[v0 + 1] = cur.y - _side.y * hw;
          boltPos[v0 + 2] = cur.z - _side.z * hw;
          boltPos[v1] = cur.x + _side.x * hw;
          boltPos[v1 + 1] = cur.y + _side.y * hw;
          boltPos[v1 + 2] = cur.z + _side.z * hw;

          boltInt[vIdx0] = fade;
          boltInt[vIdx0 + 1] = fade;
        }
      }

      boltGeo.attributes.position.needsUpdate = true;
      boltGeo.attributes.aIntensity.needsUpdate = true;
    }
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < rimOverlays.length; i++) {
      const ov = rimOverlays[i];
      if (ov.parent) ov.parent.remove(ov);
    }
    rimOverlays.length = 0;
    rimMat.dispose();
    sGeo.dispose();
    sMat.dispose();
    if (boltGeo) boltGeo.dispose();
    if (boltMat) boltMat.dispose();
    if (vfxGroup.parent) vfxGroup.parent.remove(vfxGroup);
  };

  return {
    group: vfxGroup,
    update,
    dispose
  };
}
