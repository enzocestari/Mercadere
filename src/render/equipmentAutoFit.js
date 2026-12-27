// ============================================================================
// Mercadere — Sistema Inteligente de Auto-Ajuste 3D (Equipment Auto-Fitter)
// ============================================================================
// Analiza automáticamente la geometría real (Box3, ejes principales, distribución
// de volumen empuñadura vs hoja/cabeza y plano frontal del escudo) de CUALQUIER
// modelo .glb o malla procedural nueva y la encaja en los huesos Mixamo sin
// tener que recalibrar coordenadas a mano al agregar nuevos sets o armas.
// ============================================================================

import * as THREE from 'three';

/**
 * Perfiles canónicos de anclaje en el esqueleto Mixamo (hero_base.glb).
 * - rightHand: en Mixamo RightHand, +Y corre desde la muñeca hacia los dedos;
 *   pos = [0, 1.35, 0.25] sitúa el origen (0,0,0) exactamente en el centro de
 *   la palma cerrada (sin que el arma flote fuera de la mano).
 * - shield: en Mixamo LeftForeArm, +Y corre de codo a muñeca y -X/+X apunta
 *   hacia el costado externo del antebrazo; rotY = -Math.PI / 2 orienta la
 *   cara plana del escudo hacia afuera (nunca de costado/canto).
 */
export const AUTO_FIT_SOCKETS = {
  rightHand: {
    bone: 'mixamorig:RightHand',
    pos: [0.0, 1.35, 0.25],
    rot: [-1.52, 0.18, -1.52],
    scale: 1.0,
    targetLength: {
      sword: 30,
      mace: 28,
      axe: 28,
      spear: 42,
      pickaxe: 27,
      hoe: 29,
      hammer: 26,
      rod: 36,
      default: 29
    },
    // Porcentaje desde la base inferior donde va el centro de agarre en la palma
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
      { bone: 'Head', pos: [0, 0.105, 0.015], rot: [0, 0, 0], scale: [0.34, 0.32, 0.34] }
    ],
    chest: [
      { bone: 'Spine1', pos: [0, 0.055, 0.032], rot: [0, 0, 0], scale: [0.84, 0.72, 0.94] }
    ],
    gauntlets: [
      { bone: 'RightForeArm', pos: [0, 0.145, 0], rot: [0, 0, 0], scale: [0.44, 0.36, 0.44] },
      { bone: 'LeftForeArm', pos: [0, 0.145, 0], rot: [0, 0, 0], scale: [-0.44, 0.36, 0.44] }
    ],
    legs: [
      { bone: 'RightUpLeg', pos: [0, 0.27, 0.02], rot: [0, 0, Math.PI], scale: [0.58, 0.48, 0.58] },
      { bone: 'LeftUpLeg', pos: [0, 0.27, 0.02], rot: [0, 0, Math.PI], scale: [-0.58, 0.48, 0.58] }
    ],
    boots: [
      { bone: 'RightLeg', pos: [0, 0.25, 0.035], rot: [0, 0, Math.PI], scale: [0.46, 0.44, 0.48] },
      { bone: 'LeftLeg', pos: [0, 0.25, 0.035], rot: [0, 0, Math.PI], scale: [-0.46, 0.44, 0.48] }
    ],
    shield: [
      { bone: 'LeftForeArm', pos: [-0.085, 0.15, 0.01], rot: [0.06, -Math.PI / 2 + 0.18, 0.04], scale: [0.68, 0.68, 0.68] }
    ]
  }
};

/**
 * Analiza los vértices de un Object3D para estimar su eje longitudinal, su eje
 * más delgado (grosor de escudo/hoja) y qué extremo es más pesado (cabeza/hoja
 * vs empuñadura).
 */
function inspectMeshGeometry(object3D) {
  object3D.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object3D);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  // Ordenar ejes por extensión: [mayor, medio, menor]
  const axes = [
    { axis: 'x', len: size.x },
    { axis: 'y', len: size.y },
    { axis: 'z', len: size.z }
  ].sort((a, b) => b.len - a.len);

  const majorAxis = axes[0].axis;
  const minorAxis = axes[2].axis;

  // Muestrear dispersión transversal en el 25% inferior vs 25% superior del eje mayor
  // para detectar automáticamente si el arma vino invertida (empuñadura arriba)
  let lowSpread = 0;
  let lowCount = 0;
  let highSpread = 0;
  let highCount = 0;

  const minMajor = box.min[majorAxis];
  const spanMajor = Math.max(0.0001, size[majorAxis]);
  const v = new THREE.Vector3();
  const otherAxes = ['x', 'y', 'z'].filter((a) => a !== majorAxis);

  object3D.traverse((ch) => {
    if (!ch.isMesh || !ch.geometry?.attributes?.position) return;
    const posAttr = ch.geometry.attributes.position;
    const step = Math.max(1, Math.floor(posAttr.count / 180));
    for (let i = 0; i < posAttr.count; i += step) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(ch.matrixWorld);
      const t = (v[majorAxis] - minMajor) / spanMajor;
      const radial = Math.hypot(v[otherAxes[0]] - center[otherAxes[0]], v[otherAxes[1]] - center[otherAxes[1]]);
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

  return {
    box,
    size,
    center,
    majorAxis,
    minorAxis,
    isTopHeavier: avgHigh >= avgLow * 0.88
  };
}

/**
 * Auto-ajusta CUALQUIER arma o herramienta (GLB o procedural) para que:
 * 1) Su eje largo apunte en +Y (hacia afuera/adelante del puño).
 * 2) Su extremo de agarre (grip) quede exactamente en (0, 0, 0) dentro de la palma.
 * 3) Su longitud total sea proporcional al héroe sin sobresalir ni quedar diminuta.
 */
export function autoFitWeaponMesh(rawMesh, weaponKind = 'sword', isGLB = false) {
  const pivot = new THREE.Group();
  pivot.name = `AutoFitWeapon_${weaponKind}`;

  // Las mallas procedurales de createHeldItemMesh3D ya construyen el grip en y=0..1 y punta en +Y.
  // Solo centramos su grip exacto en (0,0,0) para evitar cualquier deriva.
  if (!isGLB) {
    pivot.add(rawMesh);
    rawMesh.position.set(0, -0.5, 0);
    return pivot;
  }

  const info = inspectMeshGeometry(rawMesh);
  const orientGroup = new THREE.Group();
  orientGroup.add(rawMesh);

  // 1. Alinear el eje mayor del GLB hacia +Y automáticamente
  if (info.majorAxis === 'x') {
    orientGroup.rotation.z = Math.PI / 2;
  } else if (info.majorAxis === 'z') {
    orientGroup.rotation.x = -Math.PI / 2;
  }

  // Si un arma (ej. maza/hacha) fue exportada cabeza abajo, invertirla 180°
  if (!info.isTopHeavier && (weaponKind === 'mace' || weaponKind === 'axe' || weaponKind === 'hammer')) {
    orientGroup.rotation.z += Math.PI;
  }

  orientGroup.updateMatrixWorld(true);
  const alignedBox = new THREE.Box3().setFromObject(orientGroup);
  const alignedSize = new THREE.Vector3();
  const alignedCenter = new THREE.Vector3();
  alignedBox.getSize(alignedSize);
  alignedBox.getCenter(alignedCenter);

  // 2. Normalizar longitud según tipo de arma
  const targetLen = AUTO_FIT_SOCKETS.rightHand.targetLength[weaponKind] || AUTO_FIT_SOCKETS.rightHand.targetLength.default;
  const maxDim = Math.max(0.001, alignedSize.y);
  const normScale = targetLen / maxDim;

  // 3. Colocar el punto de agarre (gripFraction desde la base) exactamente en (0,0,0)
  const gripFrac = AUTO_FIT_SOCKETS.rightHand.gripFraction[weaponKind] ?? AUTO_FIT_SOCKETS.rightHand.gripFraction.default;
  const gripY = alignedBox.min.y + alignedSize.y * gripFrac;

  orientGroup.scale.setScalar(normScale);
  orientGroup.position.set(
    -alignedCenter.x * normScale,
    -gripY * normScale,
    -alignedCenter.z * normScale
  );

  pivot.add(orientGroup);
  return pivot;
}

/**
 * Auto-ajusta CUALQUIER escudo (GLB o procedural) para que su cara frontal
 * quede en +Z, su altura en +Y y su centro exactamente en (0,0,0) antes de
 * montarlo sobre el costado exterior del antebrazo izquierdo.
 */
export function autoFitShieldMesh(rawMesh, isGLB = false) {
  const pivot = new THREE.Group();
  pivot.name = 'AutoFitShield';

  const orientGroup = new THREE.Group();
  orientGroup.add(rawMesh);

  if (isGLB) {
    const info = inspectMeshGeometry(rawMesh);
    // Queremos: altura (eje más largo) -> Y, grosor (eje más fino) -> Z
    if (info.minorAxis === 'x') {
      orientGroup.rotation.y = Math.PI / 2;
    } else if (info.minorAxis === 'y') {
      orientGroup.rotation.x = Math.PI / 2;
    }

    orientGroup.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(orientGroup);
    const sz2 = new THREE.Vector3();
    box2.getSize(sz2);
    // Si después de orientar la cara a Z, el escudo quedó acostado (X > Y * 1.15), pararlo vertical
    if (sz2.x > sz2.y * 1.15) {
      orientGroup.rotation.z += Math.PI / 2;
    }
  }

  orientGroup.updateMatrixWorld(true);
  const alignedBox = new THREE.Box3().setFromObject(orientGroup);
  const alignedSize = new THREE.Vector3();
  const alignedCenter = new THREE.Vector3();
  alignedBox.getSize(alignedSize);
  alignedBox.getCenter(alignedCenter);

  const maxSpan = Math.max(0.001, alignedSize.y, alignedSize.x);
  const normScale = 1.0 / maxSpan;
  orientGroup.scale.setScalar(normScale);
  orientGroup.position.set(
    -alignedCenter.x * normScale,
    -alignedCenter.y * normScale,
    -alignedCenter.z * normScale
  );

  pivot.add(orientGroup);
  return pivot;
}

/**
 * Auto-ajusta CUALQUIER pieza de armadura (casco, pechera, guantes, piernas, botas)
 * centrando su pivote y normalizando su altura a 1.0 unidad canónica del socket.
 */
export function autoFitArmorPieceMesh(rawMesh, slot, isGLB = false) {
  if (slot === 'shield') {
    return autoFitShieldMesh(rawMesh, isGLB);
  }
  const pivot = new THREE.Group();
  pivot.name = `AutoFitArmor_${slot}`;
  pivot.add(rawMesh);

  if (!isGLB) return pivot;

  rawMesh.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rawMesh);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxSpan = Math.max(0.001, size.y);
  const normScale = 1.0 / maxSpan;
  rawMesh.scale.setScalar(normScale);
  rawMesh.position.set(
    -center.x * normScale,
    -center.y * normScale,
    -center.z * normScale
  );

  return pivot;
}

/**
 * Helper declarativo para registrar nuevos sets .glb en MODEL_MANIFEST con una sola llamada.
 * Ejemplo:
 *   registerArmorSetModels(MODEL_MANIFEST, 'hoplita_bronce', './assets/models/sets/hoplita_bronce');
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
