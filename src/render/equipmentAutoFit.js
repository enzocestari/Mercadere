// ============================================================================
// Mercadere — Sistema Inteligente de Auto-Ajuste 3D (Equipment Auto-Fitter)
// ============================================================================
// Calibrado a los ejes reales del esqueleto Mixamo (hero_base.glb).
// Define proporciones físicas del héroe (compacto y robusto), anclajes de mano
// derecha (maza/herramientas), escudo y armaduras, además de realce PBR.
// ============================================================================

import * as THREE from 'three';

/**
 * Proporciones corporales del héroe ("petizo y morrudo"):
 * - targetHeight: altura visual en unidades de mundo (más compacto y sólido).
 * - widthScale / depthScale: ensancha hombros, pecho y piernas para silueta fornida.
 * - heightScale: comprime suavemente la estatura sin perder legibilidad en celular.
 */
export const HERO_BODY_PROPORTIONS = {
  targetHeight: 56.0,
  widthScale: 1.15,
  heightScale: 0.89,
  depthScale: 1.14
};

/**
 * Perfiles canónicos de anclaje en el esqueleto Mixamo (hero_base.glb).
 * - rightHand: agarre firme dentro de la palma cerrada, proyectado al frente (+35°)
 *   y con despeje lateral natural para maza y herramientas.
 * - shield: apoyado sobre el costado externo del antebrazo izquierdo en guardia.
 * - armor: posiciones locales en metros del rig base; las dimensiones finales se
 *   resuelven por límites físicos dentro de ARMOR_FIT_SPECS.
 */
export const AUTO_FIT_SOCKETS = {
  rightHand: {
    bone: 'mixamorig:RightHand',
    pos: [0.0, 2.38, 0.62],
    rot: [-1.52, 0.60, -1.44],
    scale: 0.96,
    targetLength: {
      mace: 29.0,
      axe: 27.0,
      pickaxe: 27.0,
      hoe: 28.5,
      rod: 36.0,
      sword: 30.0,
      hammer: 25.0,
      default: 28.5
    },
    gripFraction: {
      mace: 0.25,
      axe: 0.24,
      pickaxe: 0.24,
      hoe: 0.24,
      rod: 0.18,
      sword: 0.19,
      hammer: 0.24,
      default: 0.22
    }
  },
  armor: {
    helmet: [
      { bone: 'Head', pos: [0, 0.136, 0.016], rot: [0, 0, 0], scale: [1, 1, 1] }
    ],
    chest: [
      { bone: 'Spine1', pos: [0, 0.105, 0.020], rot: [0, 0, 0], scale: [1, 1, 1] }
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
      { bone: 'LeftForeArm', pos: [-0.028, 0.145, -0.088], rot: [0.06, -2.02, Math.PI + 0.04], scale: [1, 1, 1] }
    ]
  }
};

/**
 * Límites físicos (en metros del rig base) calibrados a la anatomía real del héroe.
 * Pechera en punto intermedio: hombros contenidos (X) y profundidad (Z) suficiente
 * para envolver pecho y espalda sin que asome la túnica blanca.
 */
const ARMOR_FIT_SPECS = {
  helmet: {
    h: 0.295,
    minX: 0.255,
    maxX: 0.315,
    minZ: 0.270,
    maxZ: 0.335,
    anchorY: 'center'
  },
  chest: {
    h: 0.555,
    minX: 0.480,
    maxX: 0.545,
    minZ: 0.415,
    maxZ: 0.465,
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
    maxSpan: 0.68
  }
};

const TOP_HEAVY_WEAPONS = new Set(['mace', 'axe', 'hammer', 'pickaxe', 'hoe']);

function measureBounds(object3D) {
  object3D.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object3D);
  const size = new THREE.Vector3(1, 1, 1);
  const center = new THREE.Vector3();

  if (!box.isEmpty()) {
    box.getSize(size);
    box.getCenter(center);
  }

  const axes = [
    { axis: 'x', len: size.x },
    { axis: 'y', len: size.y },
    { axis: 'z', len: size.z }
  ].sort((a, b) => b.len - a.len);

  return {
    box,
    size,
    center,
    majorAxis: axes[0].axis,
    minorAxis: axes[2].axis
  };
}

function isTopEndHeavierY(object3D, box, size, center) {
  let lowSpread = 0;
  let lowCount = 0;
  let highSpread = 0;
  let highCount = 0;

  const minY = box.min.y;
  const spanY = Math.max(0.0001, size.y);
  const v = new THREE.Vector3();

  object3D.traverse((ch) => {
    if (!ch.isMesh || !ch.geometry?.attributes?.position) return;
    const posAttr = ch.geometry.attributes.position;
    const step = Math.max(1, Math.floor(posAttr.count / 180));
    for (let i = 0; i < posAttr.count; i += step) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(ch.matrixWorld);
      const t = (v.y - minY) / spanY;
      const radial = Math.hypot(v.x - center.x, v.z - center.z);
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

function clampScaleForAxis(dim, baseScale, minLen, maxLen) {
  const safeDim = Math.max(0.001, dim);
  const scaled = safeDim * baseScale;
  if (minLen !== undefined && scaled < minLen) return minLen / safeDim;
  if (maxLen !== undefined && scaled > maxLen) return maxLen / safeDim;
  return baseScale;
}

/**
 * Realza materiales PBR de equipo GLB (armadura, maza, escudo) para que los
 * reflejos metálicos y relieves se distingan nítidos en pantallas móviles.
 */
export function enhanceEquipmentMaterials(object3D, options = {}) {
  const {
    doubleSide = false,
    metalBoost = 0.08,
    roughnessClampMin = 0.24,
    roughnessClampMax = 0.86,
    emissiveHex = 0,
    emissiveIntensity = 0
  } = options;

  object3D.traverse((ch) => {
    if (!ch.isMesh) return;
    ch.frustumCulled = false;
    ch.castShadow = true;
    ch.receiveShadow = true;

    if (!ch.material) return;
    const upgradeMat = (m) => {
      const mc = m.clone();
      if (doubleSide) mc.side = THREE.DoubleSide;
      if (typeof mc.metalness === 'number') {
        mc.metalness = THREE.MathUtils.clamp(mc.metalness + metalBoost, 0.05, 0.95);
      }
      if (typeof mc.roughness === 'number') {
        mc.roughness = THREE.MathUtils.clamp(mc.roughness, roughnessClampMin, roughnessClampMax);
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
  });
}

/**
 * Auto-ajusta cualquier arma o herramienta (GLB o procedural):
 * 1) Eje longitudinal en +Y.
 * 2) Cabeza pesada arriba (maza/hacha/pico/pala).
 * 3) Plano de filo/cabeza alineado en Z para el tajo vertical.
 * 4) Empuñadura clavada en (0, 0, 0) dentro de la palma.
 */
export function autoFitWeaponMesh(rawMesh, weaponKind = 'mace', isGLB = false) {
  const pivot = new THREE.Group();
  pivot.name = `AutoFitWeapon_${weaponKind}`;

  if (!isGLB) {
    pivot.add(rawMesh);
    rawMesh.position.set(0, -0.5, 0);
    return pivot;
  }

  const orientGroup = new THREE.Group();
  orientGroup.add(rawMesh);

  const initial = measureBounds(orientGroup);
  if (initial.majorAxis === 'x') {
    orientGroup.rotation.z = Math.PI / 2;
  } else if (initial.majorAxis === 'z') {
    orientGroup.rotation.x = -Math.PI / 2;
  }

  let aligned = measureBounds(orientGroup);
  if (
    TOP_HEAVY_WEAPONS.has(weaponKind) &&
    !isTopEndHeavierY(orientGroup, aligned.box, aligned.size, aligned.center)
  ) {
    orientGroup.rotation.z += Math.PI;
    aligned = measureBounds(orientGroup);
  }

  if (aligned.size.x > aligned.size.z * 1.15) {
    orientGroup.rotation.y += Math.PI / 2;
    aligned = measureBounds(orientGroup);
  }

  const rh = AUTO_FIT_SOCKETS.rightHand;
  const targetLen = rh.targetLength[weaponKind] || rh.targetLength.default;
  const normScale = targetLen / Math.max(0.001, aligned.size.y);
  const gripFrac = rh.gripFraction[weaponKind] ?? rh.gripFraction.default;
  const gripY = aligned.box.min.y + aligned.size.y * gripFrac;

  const scaleGroup = new THREE.Group();
  scaleGroup.add(orientGroup);
  scaleGroup.scale.setScalar(normScale);
  scaleGroup.position.set(
    -aligned.center.x * normScale,
    -gripY * normScale,
    -aligned.center.z * normScale
  );

  pivot.add(scaleGroup);
  return pivot;
}

/**
 * Auto-ajusta cualquier escudo (GLB o procedural):
 * Cara frontal en +Z, altura en +Y, centro en (0, 0, 0) y tamaño físico real.
 */
export function autoFitShieldMesh(rawMesh, isGLB = false) {
  const pivot = new THREE.Group();
  pivot.name = 'AutoFitShield';

  const orientGroup = new THREE.Group();
  orientGroup.add(rawMesh);

  if (isGLB) {
    const info = measureBounds(orientGroup);
    if (info.minorAxis === 'x') {
      orientGroup.rotation.y = Math.PI / 2;
    } else if (info.minorAxis === 'y') {
      orientGroup.rotation.x = Math.PI / 2;
    }

    const post = measureBounds(orientGroup);
    if (post.size.x > post.size.y * 1.15) {
      orientGroup.rotation.z += Math.PI / 2;
    }
  }

  const aligned = measureBounds(orientGroup);
  const maxDim = Math.max(0.001, aligned.size.y, aligned.size.x);
  const normScale = ARMOR_FIT_SPECS.shield.maxSpan / maxDim;

  const scaleGroup = new THREE.Group();
  scaleGroup.add(orientGroup);
  scaleGroup.scale.setScalar(normScale);
  scaleGroup.position.set(
    -aligned.center.x * normScale,
    -aligned.center.y * normScale,
    -aligned.center.z * normScale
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

  const spec = ARMOR_FIT_SPECS[slot];
  if (!spec) {
    pivot.add(rawMesh);
    return pivot;
  }

  const orientGroup = new THREE.Group();
  orientGroup.add(rawMesh);

  let bounds = measureBounds(orientGroup);

  if (isGLB && spec.alignMajorY && bounds.majorAxis !== 'y') {
    if (bounds.majorAxis === 'x') {
      orientGroup.rotation.z = Math.PI / 2;
    } else if (bounds.majorAxis === 'z') {
      orientGroup.rotation.x = -Math.PI / 2;
    }
    bounds = measureBounds(orientGroup);
  }

  if (isGLB && spec.alignFootForwardZ && bounds.size.x > bounds.size.z * 1.12) {
    orientGroup.rotation.y += Math.PI / 2;
    bounds = measureBounds(orientGroup);
  }

  const sy = spec.h / Math.max(0.001, bounds.size.y);
  const sx = clampScaleForAxis(bounds.size.x, sy, spec.minX, spec.maxX);
  const sz = clampScaleForAxis(bounds.size.z, sy, spec.minZ, spec.maxZ);

  const anchorY = spec.anchorY === 'bottom' ? bounds.box.min.y : bounds.center.y;

  const scaleGroup = new THREE.Group();
  scaleGroup.add(orientGroup);
  scaleGroup.scale.set(sx, sy, sz);
  scaleGroup.position.set(
    -bounds.center.x * sx,
    -anchorY * sy,
    -bounds.center.z * sz
  );

  pivot.add(scaleGroup);
  return pivot;
}

/**
 * Helper declarativo para registrar nuevos sets .glb en MODEL_MANIFEST.
 */
export function registerArmorSetModels(manifest, prefix, baseDir, enabled = true) {
  const parts = [
    ['helmet', 'helmet.glb'],
    ['chest', 'chestplate.glb'],
    ['gauntlets', 'gauntlet.glb'],
    ['legs', 'leg_armor.glb'],
    ['boots', 'boot.glb'],
    ['shield', 'shield.glb'],
    ['weapon', 'weapon.glb']
  ];
  for (const [slot, file] of parts) {
    const key = `${prefix}_${slot}`;
    if (!manifest[key]) {
      manifest[key] = {
        url: `${baseDir}/${file}`,
        enabled,
        isAttachment: true
      };
    }
  }
}
