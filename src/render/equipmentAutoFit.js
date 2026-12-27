// ============================================================================
// Mercadere — Sistema Inteligente de Auto-Ajuste 3D (Equipment Auto-Fitter)
// ============================================================================
// Calibrado matemáticamente sobre los ejes reales de los huesos Mixamo de
// hero_base.glb (altura 1.80 m, pies en Y = 0). Normaliza cualquier .glb o
// malla procedural para evitar armas torcidas, escudos de canto o clipping.
// ============================================================================

import * as THREE from 'three';

/**
 * Perfiles canónicos de anclaje en el esqueleto Mixamo (hero_base.glb):
 * - rightHand (Idle_9): +X = adelante, +Y = hacia dedos (abajo), +Z = palma (adentro).
 *   rot = [-1.57, 0.72, -1.42] orienta el arma en postura de combate natural
 *   (+40° hacia adelante y arriba, filo hacia el frente-abajo y despeje lateral).
 * - shield en LeftForeArm (Idle_9): -Z = costado externo del brazo, -Y = arriba.
 *   pos = [-0.025, 0.14, -0.085] y rot = [0.04, -2.15, Math.PI] apoyan el escudo
 *   derecho por fuera del antebrazo con la cara frontal hacia afuera y adelante.
 */
export const AUTO_FIT_SOCKETS = {
  rightHand: {
    bone: 'mixamorig:RightHand',
    pos: [0.0, 2.55, 0.72],
    rot: [-1.57, 0.72, -1.42],
    scale: 0.90,
    targetLength: {
      sword: 30,
      mace: 26,
      axe: 26,
      spear: 42,
      pickaxe: 26,
      hoe: 28,
      hammer: 24,
      rod: 36,
      default: 28
    },
    gripFraction: {
      sword: 0.19,
      mace: 0.22,
      axe: 0.24,
      spear: 0.42,
      pickaxe: 0.24,
      hoe: 0.24,
      hammer: 0.24,
      rod: 0.18,
      default: 0.20
    }
  },
  armor: {
    helmet: [
      { bone: 'Head', pos: [0, 0.125, 0.012], rot: [0, 0, 0], scale: [1, 1, 1] }
    ],
    chest: [
      {
        bone: 'Spine1',
        fallbackBones: ['Spine2', 'Spine', 'Spine01', 'Spine02', 'Chest', 'UpperChest', 'Torso', 'Hips'],
        pos: [0, 0.032, 0.048],
        rot: [0.11, 0, 0],
        scale: [1, 1, 1]
      }
    ],
    gauntlets: [
      { bone: 'RightForeArm', pos: [0, 0.165, 0.0], rot: [0, 0, 0], scale: [1, 1, 1] },
      { bone: 'LeftForeArm', pos: [0, 0.165, 0.0], rot: [0, 0, 0], scale: [-1, 1, 1] }
    ],
    legs: [
      { bone: 'RightUpLeg', pos: [0, 0.235, 0.012], rot: [0, 0, Math.PI], scale: [1, 1, 1] },
      { bone: 'LeftUpLeg', pos: [0, 0.235, 0.012], rot: [0, 0, Math.PI], scale: [-1, 1, 1] }
    ],
    boots: [
      { bone: 'RightLeg', pos: [0, 0.478, 0.055], rot: [0, 0, Math.PI], scale: [1, 1, 1] },
      { bone: 'LeftLeg', pos: [0, 0.478, 0.055], rot: [0, 0, Math.PI], scale: [-1, 1, 1] }
    ],
    shield: [
      { bone: 'LeftForeArm', pos: [-0.025, 0.14, -0.085], rot: [0.04, -2.15, Math.PI], scale: [1, 1, 1] }
    ]
  }
};

const ARMOR_FIT_SPECS = {
  helmet: {
    h: 0.255,
    minX: 0.21,
    maxX: 0.265,
    minZ: 0.225,
    maxZ: 0.285,
    anchorY: 'center'
  },
  chest: {
    h: 0.69,
    minX: 0.75,
    maxX: 0.80,
    minZ: 0.48,
    maxZ: 0.54,
    anchorY: 'center',
    procedural: {
      h: 0.56,
      minX: 0.57,
      maxX: 0.62,
      minZ: 0.43,
      maxZ: 0.49
    }
  },
  gauntlets: {
    h: 0.25,
    minX: 0.14,
    maxX: 0.185,
    minZ: 0.14,
    maxZ: 0.185,
    anchorY: 'center',
    alignMajorY: true
  },
  legs: {
    h: 0.35,
    minX: 0.19,
    maxX: 0.25,
    minZ: 0.20,
    maxZ: 0.26,
    anchorY: 'center',
    alignMajorY: true
  },
  boots: {
    h: 0.39,
    minX: 0.155,
    maxX: 0.205,
    minZ: 0.27,
    maxZ: 0.34,
    anchorY: 'bottom',
    alignMajorY: true,
    alignFootForwardZ: true
  },
  shield: {
    maxSpan: 0.64
  }
};

const TOP_HEAVY_WEAPONS = new Set(['mace', 'axe', 'hammer', 'pickaxe', 'hoe']);

function measureBounds(object3D) {
  object3D.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object3D);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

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

export function autoFitWeaponMesh(rawMesh, weaponKind = 'sword', isGLB = false) {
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
  if (TOP_HEAVY_WEAPONS.has(weaponKind) && !isTopEndHeavierY(orientGroup, aligned.box, aligned.size, aligned.center)) {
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

export function autoFitArmorPieceMesh(rawMesh, slot, isGLB = false) {
  if (slot === 'shield') {
    return autoFitShieldMesh(rawMesh, isGLB);
  }

  const pivot = new THREE.Group();
  pivot.name = `AutoFitArmor_${slot}`;

  const baseSpec = ARMOR_FIT_SPECS[slot];
  if (!baseSpec) {
    pivot.add(rawMesh);
    return pivot;
  }
  const spec = !isGLB && baseSpec.procedural ? { ...baseSpec, ...baseSpec.procedural } : baseSpec;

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
