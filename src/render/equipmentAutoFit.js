// ============================================================================
// Mercadere — Sistema Inteligente de Auto-Ajuste 3D (Equipment Auto-Fitter v4.1)
// ============================================================================
// Calibrado matemáticamente a los ejes del esqueleto Mixamo (hero_base.glb):
// - rightHand: empuñadura centrada en palma cerrada.
// - shield (LeftForeArm): estrictamente paralelo al antebrazo (rx=0, rz=PI),
//   anclado en la muñeca (y=0.215) y con la cara protectora (+Z) alineada a la
//   normal externa real del antebrazo (ry=-1.90, offset colineal de 11.8 cm).
// - Medición Zero-GC con buffers scratch reutilizables e inmutabilidad profunda.
// ============================================================================

import * as THREE from 'three';

const DIM_EPS = 1e-4;
const MAX_SAFE_SCALE = 250;

// Buffers reutilizables de módulo (Zero-GC en cambios rápidos de equipo)
const _scratchBox = new THREE.Box3();
const _scratchSize = new THREE.Vector3();
const _scratchCenter = new THREE.Vector3();
const _scratchVec = new THREE.Vector3();

function deepFreeze(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  Object.freeze(obj);
  for (const val of Object.values(obj)) {
    if (val && typeof val === 'object' && !Object.isFrozen(val)) {
      deepFreeze(val);
    }
  }
  return obj;
}

/**
 * Proporciones corporales del héroe ("petizo y morrudo"):
 * - targetHeight: altura visual en unidades de mundo (más compacto y sólido).
 * - widthScale / depthScale: ensancha hombros, pecho y piernas para silueta fornida.
 * - heightScale: comprime suavemente la estatura sin perder legibilidad en celular.
 */
export const HERO_BODY_PROPORTIONS = deepFreeze({
  targetHeight: 62.0,
  widthScale: 1.15,
  heightScale: 0.92,
  depthScale: 1.14
});

/**
 * Perfiles canónicos de anclaje en el esqueleto Mixamo (hero_base.glb).
 * - shield: normal externa del antebrazo n = (sin(-1.90), 0, cos(-1.90)) = (-0.946, 0, -0.323).
 *   Offset lateral = 0.118 * n = (-0.112, 0, -0.038), altura en muñeca y = 0.215.
 */
export const AUTO_FIT_SOCKETS = deepFreeze({
  rightHand: {
    bone: 'mixamorig:RightHand',
    posMeters: true,
    pos: [0.008, 0.095, 0.028],
    rot: [1.588, 0.054, -1.881],
    scale: 0.96,
    targetLength: {
      mace: 30.5,
      axe: 29.2,
      pickaxe: 29.2,
      hoe: 31.0,
      rod: 39.5,
      sword: 32.5,
      hammer: 27.0,
      default: 30.5
    },
    gripFraction: {
      mace: 0.20,
      axe: 0.22,
      pickaxe: 0.24,
      hoe: 0.22,
      rod: 0.14,
      sword: 0.155,
      hammer: 0.22,
      default: 0.19
    }
  },
  leftHand: {
    bone: 'mixamorig:LeftHand',
    posMeters: true,
    pos: [-0.008, 0.095, 0.028],
    rot: [1.583, -0.057, 1.788],
    scale: 0.96
  },
  armor: {
    helmet: [
      { bone: 'Head', pos: [0, 0.130, -0.009], rot: [0, 0, 0], scale: [1, 1, 1] }
    ],
    chest: [
      { bone: 'Spine1', pos: [0, 0.124, 0.018], rot: [0, 0, 0], scale: [1, 1, 1] }
    ],
    gauntlets: [
      { bone: 'RightForeArm', pos: [0, 0.162, 0.0], rot: [0, 0, 0], scale: [1, 1, 1] },
      { bone: 'LeftForeArm', pos: [0, 0.162, 0.0], rot: [0, 0, 0], scale: [-1, 1, 1] }
    ],
    legs: [
      { bone: 'RightUpLeg', pos: [0, 0.232, 0.014], rot: [0, 0, Math.PI], scale: [1, 1, 1] },
      { bone: 'LeftUpLeg', pos: [0, 0.232, 0.014], rot: [0, 0, Math.PI], scale: [-1, 1, 1] }
    ],
    boots: [
      { bone: 'RightLeg', pos: [0, 0.476, 0.058], rot: [0, 0, Math.PI], scale: [1, 1, 1] },
      { bone: 'LeftLeg', pos: [0, 0.476, 0.058], rot: [0, 0, Math.PI], scale: [-1, 1, 1] }
    ],
    shield: [
      {
        bone: 'LeftForeArm',
        pos: [0.055, 0.215, -0.105],
        rot: [0, Math.PI - 0.55, Math.PI],
        scale: [1, 1, 1]
      }
    ]
  }
});

/**
 * Límites físicos (en metros del rig base) calibrados a la anatomía real del héroe.
 */
const ARMOR_FIT_SPECS = deepFreeze({
  helmet: {
    h: 0.278,
    minX: 0.240,
    maxX: 0.274,
    minZ: 0.286,
    maxZ: 0.304,
    anchorY: 'center'
  },
  chest: {
    h: 0.488,
    minX: 0.505,
    maxX: 0.535,
    minZ: 0.378,
    maxZ: 0.398,
    anchorY: 'center'
  },
  gauntlets: {
    h: 0.282,
    minX: 0.175,
    maxX: 0.225,
    minZ: 0.175,
    maxZ: 0.225,
    anchorY: 'center',
    alignMajorY: true
  },
  legs: {
    h: 0.392,
    minX: 0.238,
    maxX: 0.300,
    minZ: 0.248,
    maxZ: 0.312,
    anchorY: 'center',
    alignMajorY: true
  },
  boots: {
    h: 0.422,
    minX: 0.186,
    maxX: 0.242,
    minZ: 0.308,
    maxZ: 0.382,
    anchorY: 'bottom',
    alignMajorY: true,
    alignFootForwardZ: true
  },
  shield: {
    maxSpan: 0.62,
    maxThickness: 0.088
  }
});

const TOP_HEAVY_WEAPONS = Object.freeze(
  new Set(['mace', 'axe', 'hammer', 'pickaxe', 'hoe'])
);

const SET_MODEL_PARTS = deepFreeze([
  ['helmet', 'helmet.glb'],
  ['chest', 'chestplate.glb'],
  ['gauntlets', 'gauntlet.glb'],
  ['legs', 'leg_armor.glb'],
  ['boots', 'boot.glb'],
  ['shield', 'shield.glb'],
  ['weapon', 'weapon.glb']
]);

function measureBounds(object3D) {
  object3D.updateMatrixWorld(true);
  _scratchBox.makeEmpty().setFromObject(object3D);

  if (_scratchBox.isEmpty()) {
    return {
      empty: true,
      minY: -0.5,
      maxY: 0.5,
      sx: 1,
      sy: 1,
      sz: 1,
      cx: 0,
      cy: 0,
      cz: 0,
      majorAxis: 'y',
      minorAxis: 'z'
    };
  }

  _scratchBox.getSize(_scratchSize);
  _scratchBox.getCenter(_scratchCenter);

  const sx = Number.isFinite(_scratchSize.x) ? _scratchSize.x : 1;
  const sy = Number.isFinite(_scratchSize.y) ? _scratchSize.y : 1;
  const sz = Number.isFinite(_scratchSize.z) ? _scratchSize.z : 1;

  let majorAxis = 'y';
  let minorAxis = 'z';

  if (sx >= sy && sx >= sz) majorAxis = 'x';
  else if (sz >= sx && sz >= sy) majorAxis = 'z';

  if (sx <= sy && sx <= sz) minorAxis = 'x';
  else if (sy <= sx && sy <= sz) minorAxis = 'y';

  return {
    empty: false,
    minY: _scratchBox.min.y,
    maxY: _scratchBox.max.y,
    sx,
    sy,
    sz,
    cx: _scratchCenter.x,
    cy: _scratchCenter.y,
    cz: _scratchCenter.z,
    majorAxis,
    minorAxis
  };
}

function isTopEndHeavierY(object3D, bounds) {
  let lowSpread = 0;
  let lowCount = 0;
  let highSpread = 0;
  let highCount = 0;

  const minY = bounds.minY;
  const spanY = Math.max(DIM_EPS, bounds.sy);
  const cx = bounds.cx;
  const cz = bounds.cz;

  object3D.traverse((ch) => {
    if (!ch.isMesh || !ch.geometry?.attributes?.position) return;
    const posAttr = ch.geometry.attributes.position;
    const count = posAttr.count;
    if (count <= 0) return;

    const step = Math.max(1, Math.floor(count / 180));
    for (let i = 0; i < count; i += step) {
      _scratchVec.fromBufferAttribute(posAttr, i).applyMatrix4(ch.matrixWorld);
      const t = (_scratchVec.y - minY) / spanY;
      const radial = Math.hypot(_scratchVec.x - cx, _scratchVec.z - cz);
      if (t <= 0.28) {
        lowSpread += radial;
        lowCount++;
      } else if (t >= 0.72) {
        highSpread += radial;
        highCount++;
      }
    }
  });

  const avgLow = lowCount > 0 ? lowSpread / lowCount : 0;
  const avgHigh = highCount > 0 ? highSpread / highCount : 0;
  return avgHigh >= avgLow * 0.9;
}

function computeGripSliceCenterXZ(object3D, bounds, gripY) {
  const halfBand = Math.max(DIM_EPS, bounds.sy * 0.08);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let count = 0;

  object3D.traverse((ch) => {
    if (!ch.isMesh || !ch.geometry?.attributes?.position) return;
    const posAttr = ch.geometry.attributes.position;
    const total = posAttr.count;
    if (total <= 0) return;

    const step = Math.max(1, Math.floor(total / 600));
    for (let i = 0; i < total; i += step) {
      _scratchVec.fromBufferAttribute(posAttr, i).applyMatrix4(ch.matrixWorld);
      if (Math.abs(_scratchVec.y - gripY) <= halfBand) {
        if (_scratchVec.x < minX) minX = _scratchVec.x;
        if (_scratchVec.x > maxX) maxX = _scratchVec.x;
        if (_scratchVec.z < minZ) minZ = _scratchVec.z;
        if (_scratchVec.z > maxZ) maxZ = _scratchVec.z;
        count++;
      }
    }
  });

  if (count >= 4 && Number.isFinite(minX) && Number.isFinite(minZ)) {
    return {
      cx: (minX + maxX) * 0.5,
      cz: (minZ + maxZ) * 0.5
    };
  }
  return { cx: bounds.cx, cz: bounds.cz };
}

function clampScaleForAxis(dim, baseScale, minLen, maxLen) {
  const safeDim = Math.max(DIM_EPS, dim);
  const safeBase = THREE.MathUtils.clamp(baseScale, DIM_EPS, MAX_SAFE_SCALE);
  const scaled = safeDim * safeBase;

  if (minLen !== undefined && scaled < minLen) {
    return THREE.MathUtils.clamp(minLen / safeDim, DIM_EPS, MAX_SAFE_SCALE);
  }
  if (maxLen !== undefined && scaled > maxLen) {
    return THREE.MathUtils.clamp(maxLen / safeDim, DIM_EPS, MAX_SAFE_SCALE);
  }
  return safeBase;
}

/**
 * Realza materiales PBR de equipo GLB sin doble clonado de materiales GPU
 * y preserva el emisivo original para los refinados +0..+9.
 */
export function enhanceEquipmentMaterials(object3D, options = {}) {
  if (!object3D || typeof object3D.traverse !== 'function') return;

  const {
    doubleSide = false,
    metalBoost = 0.08,
    roughnessClampMin = 0.24,
    roughnessClampMax = 0.86,
    emissiveHex = 0,
    emissiveIntensity = 0,
    envMapIntensity = null
  } = options;

  object3D.traverse((ch) => {
    if (!ch.isMesh) return;
    ch.frustumCulled = false;
    ch.castShadow = true;
    ch.receiveShadow = true;

    if (!ch.material) return;
    const alreadyOwned = Boolean(ch.userData?.ownsMaterials);

    const upgradeMat = (m) => {
      if (!m) return m;
      const mc = alreadyOwned || typeof m.clone !== 'function' ? m : m.clone();

      if (!mc.userData) mc.userData = {};
      if (mc.emissive && mc.userData._baseEmissiveHex === undefined) {
        mc.userData._baseEmissiveHex = mc.emissive.getHex();
        mc.userData._baseEmissiveIntensity =
          typeof mc.emissiveIntensity === 'number' ? mc.emissiveIntensity : 0;
      }

      if (doubleSide) mc.side = THREE.DoubleSide;
      if (typeof mc.metalness === 'number') {
        mc.metalness = THREE.MathUtils.clamp(mc.metalness + metalBoost, 0.05, 0.95);
      }
      if (typeof mc.roughness === 'number') {
        mc.roughness = THREE.MathUtils.clamp(mc.roughness, roughnessClampMin, roughnessClampMax);
      }
      if (envMapIntensity !== null && typeof mc.envMapIntensity === 'number') {
        mc.envMapIntensity = THREE.MathUtils.clamp(envMapIntensity, 0.1, 2.5);
      }
      if (mc.emissive && emissiveHex && emissiveIntensity > 0) {
        mc.emissive.setHex(emissiveHex);
        mc.emissiveIntensity = emissiveIntensity;
      }

      mc.needsUpdate = true;
      return mc;
    };

    ch.material = Array.isArray(ch.material)
      ? ch.material.map(upgradeMat)
      : upgradeMat(ch.material);
    if (!ch.userData) ch.userData = {};
    ch.userData.ownsMaterials = true;
  });
}

/**
 * Auto-ajusta cualquier arma o herramienta (GLB o procedural):
 * 1) Eje longitudinal alineado en +Y.
 * 2) Cabeza pesada arriba (maza, hacha, pico, pala, martillo).
 * 3) Plano de filo/cabeza alineado en Z para el tajo vertical.
 * 4) Empuñadura clavada en (0, 0, 0) dentro de la palma derecha.
 */
export function autoFitWeaponMesh(rawMesh, weaponKind = 'mace', isGLB = false) {
  const pivot = new THREE.Group();
  pivot.name = `AutoFitWeapon_${weaponKind}`;
  if (!rawMesh) return pivot;

  if (!isGLB) {
    pivot.add(rawMesh);
    rawMesh.position.set(0, -0.5, 0);
    return pivot;
  }

  const orientGroup = new THREE.Group();
  orientGroup.add(rawMesh);

  const initial = measureBounds(orientGroup);
  if (initial.empty) {
    pivot.add(orientGroup);
    return pivot;
  }

  if (initial.majorAxis === 'x') {
    orientGroup.rotation.z = Math.PI / 2;
  } else if (initial.majorAxis === 'z') {
    orientGroup.rotation.x = -Math.PI / 2;
  }

  let aligned = measureBounds(orientGroup);
  if (TOP_HEAVY_WEAPONS.has(weaponKind) && !isTopEndHeavierY(orientGroup, aligned)) {
    orientGroup.rotation.z += Math.PI;
    aligned = measureBounds(orientGroup);
  }

  if (aligned.sx > aligned.sz * 1.15) {
    orientGroup.rotation.y += Math.PI / 2;
    aligned = measureBounds(orientGroup);
  }

  const rh = AUTO_FIT_SOCKETS.rightHand;
  const targetLen = rh.targetLength[weaponKind] || rh.targetLength.default;
  const normScale = THREE.MathUtils.clamp(
    targetLen / Math.max(DIM_EPS, aligned.sy),
    DIM_EPS,
    MAX_SAFE_SCALE
  );
  const gripFrac = rh.gripFraction[weaponKind] ?? rh.gripFraction.default;
  const gripY = aligned.minY + aligned.sy * gripFrac;
  const handleCenter = computeGripSliceCenterXZ(orientGroup, aligned, gripY);

  const scaleGroup = new THREE.Group();
  scaleGroup.add(orientGroup);
  scaleGroup.scale.setScalar(normScale);
  scaleGroup.position.set(
    -handleCenter.cx * normScale,
    -gripY * normScale,
    -handleCenter.cz * normScale
  );

  pivot.add(scaleGroup);
  return pivot;
}

/**
 * Auto-ajusta cualquier escudo (GLB o procedural):
 * Cara frontal protectora en +Z, eje largo en +Y, grosor contenido para evitar
 * clipping con el guantelete izquierdo y centro geométrico en (0, 0, 0).
 */
export function autoFitShieldMesh(rawMesh, isGLB = false) {
  const pivot = new THREE.Group();
  pivot.name = 'AutoFitShield';
  if (!rawMesh) return pivot;

  const orientGroup = new THREE.Group();
  orientGroup.add(rawMesh);

  if (isGLB) {
    const info = measureBounds(orientGroup);
    if (!info.empty) {
      if (info.minorAxis === 'x') {
        orientGroup.rotation.y = Math.PI / 2;
      } else if (info.minorAxis === 'y') {
        orientGroup.rotation.x = Math.PI / 2;
      }

      const post = measureBounds(orientGroup);
      if (!post.empty && post.sx > post.sy * 1.15) {
        orientGroup.rotation.z += Math.PI / 2;
      }
    }
  }

  const aligned = measureBounds(orientGroup);
  if (aligned.empty) {
    pivot.add(orientGroup);
    return pivot;
  }

  const spec = ARMOR_FIT_SPECS.shield;
  const maxDim = Math.max(DIM_EPS, aligned.sy, aligned.sx);
  const normScale = THREE.MathUtils.clamp(spec.maxSpan / maxDim, DIM_EPS, MAX_SAFE_SCALE);
  const sz = clampScaleForAxis(aligned.sz, normScale, undefined, spec.maxThickness);

  const scaleGroup = new THREE.Group();
  scaleGroup.add(orientGroup);
  scaleGroup.scale.set(normScale, normScale, sz);
  scaleGroup.position.set(
    -aligned.cx * normScale,
    -aligned.cy * normScale,
    -aligned.cz * sz
  );

  pivot.add(scaleGroup);
  return pivot;
}

/**
 * Auto-ajusta cualquier pieza de armadura (casco, pechera, guantes, piernas, botas)
 * a sus límites físicos reales sobre el héroe, evitando clipping o deformaciones.
 */
export function autoFitArmorPieceMesh(rawMesh, slot, isGLB = false) {
  if (slot === 'shield') {
    return autoFitShieldMesh(rawMesh, isGLB);
  }

  const pivot = new THREE.Group();
  pivot.name = `AutoFitArmor_${slot}`;
  if (!rawMesh) return pivot;

  const spec = ARMOR_FIT_SPECS[slot];
  if (!spec) {
    pivot.add(rawMesh);
    return pivot;
  }

  const orientGroup = new THREE.Group();
  orientGroup.add(rawMesh);

  let bounds = measureBounds(orientGroup);
  if (bounds.empty) {
    pivot.add(orientGroup);
    return pivot;
  }

  if (isGLB && spec.alignMajorY && bounds.majorAxis !== 'y') {
    if (bounds.majorAxis === 'x') {
      orientGroup.rotation.z = Math.PI / 2;
    } else if (bounds.majorAxis === 'z') {
      orientGroup.rotation.x = -Math.PI / 2;
    }
    bounds = measureBounds(orientGroup);
  }

  if (isGLB && spec.alignFootForwardZ && bounds.sx > bounds.sz * 1.12) {
    orientGroup.rotation.y += Math.PI / 2;
    bounds = measureBounds(orientGroup);
  }

  const sy = THREE.MathUtils.clamp(spec.h / Math.max(DIM_EPS, bounds.sy), DIM_EPS, MAX_SAFE_SCALE);
  const sx = clampScaleForAxis(bounds.sx, sy, spec.minX, spec.maxX);
  const sz = clampScaleForAxis(bounds.sz, sy, spec.minZ, spec.maxZ);
  const anchorY = spec.anchorY === 'bottom' ? bounds.minY : bounds.cy;

  const scaleGroup = new THREE.Group();
  scaleGroup.add(orientGroup);
  scaleGroup.scale.set(sx, sy, sz);
  scaleGroup.position.set(
    -bounds.cx * sx,
    -anchorY * sy,
    -bounds.cz * sz
  );

  pivot.add(scaleGroup);
  return pivot;
}

/**
 * Helper declarativo para registrar nuevos sets .glb en MODEL_MANIFEST.
 */
export function registerArmorSetModels(manifest, prefix, baseDir, enabled = true, fileOverrides = null) {
  if (!manifest || !prefix || !baseDir) return;
  const cleanDir = String(baseDir).replace(/\/+$/, '');

  for (let i = 0; i < SET_MODEL_PARTS.length; i++) {
    const [slot, defaultFile] = SET_MODEL_PARTS[i];
    const file = fileOverrides?.[slot] || defaultFile;
    const key = `${prefix}_${slot}`;
    if (!manifest[key]) {
      manifest[key] = {
        url: `${cleanDir}/${file}`,
        enabled: Boolean(enabled),
        isAttachment: true
      };
    }
  }
}
