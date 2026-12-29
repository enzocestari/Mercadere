// ============================================================================
// Mercadere — Sistema de Mejora de Herramientas en el Herrero (Nv.1 -> Nv.6)
// ============================================================================
// Las herramientas del cinturón (Hacha, Pico, Pala y Caña) se fabrican solo en
// Nv.1 y evolucionan exclusivamente en el Herrero aportando aleaciones + oro.
// ============================================================================

export const MIN_TOOL_LEVEL = 1;
export const MAX_TOOL_LEVEL = 6;

export const UPGRADEABLE_TOOL_IDS = Object.freeze(['axe', 'pickaxe', 'hoe', 'rod']);

export const UPGRADE_STATUS = Object.freeze({
  INVALID_TARGET: 'invalid_target',
  NOT_OWNED: 'not_owned',
  MAX: 'max',
  NEED_MATERIAL: 'need_material',
  WRONG_ALLOY: 'wrong_alloy',
  NOT_ENOUGH_MATERIAL: 'not_enough',
  NOT_ENOUGH_GOLD: 'not_enough_gold',
  READY: 'ready'
});

export const TOOL_BASE_NAMES = Object.freeze({
  axe: 'Hacha',
  pickaxe: 'Pico',
  hoe: 'Pala',
  rod: 'Caña de Pescar',
  hammer: 'Martillo de Obra'
});

export const TOOL_ROLES = Object.freeze({
  axe: 'Talar',
  pickaxe: 'Minar',
  hoe: 'Plantar',
  rod: 'Pescar'
});

function defineAlloyTier(spec) {
  if (!spec || spec.fromLevel < MIN_TOOL_LEVEL || spec.toLevel > MAX_TOOL_LEVEL) {
    throw new Error(`[upgrades] Nivel de aleación fuera de rango: ${spec?.fromLevel} -> ${spec?.toLevel}`);
  }
  if (!Array.isArray(spec.acceptedMaterials) || spec.acceptedMaterials.length === 0) {
    throw new Error(`[upgrades] El nivel ${spec.toLevel} debe declarar materiales aceptados.`);
  }

  return Object.freeze({
    fromLevel: spec.fromLevel,
    toLevel: spec.toLevel,
    tierName: spec.tierName,
    rarity: spec.rarity,
    acceptedMaterials: Object.freeze([...spec.acceptedMaterials]),
    preferredLabel: spec.preferredLabel,
    qty: Math.max(1, Math.round(spec.qty || 1)),
    goldFee: Math.max(0, Math.round(spec.goldFee || 0)),
    powerBonusPct: Math.max(0, Math.round(spec.powerBonusPct || 0)),
    glowTier: Math.max(0, spec.toLevel - 1),
    hint: spec.hint || ''
  });
}

/**
 * Progresión escalonada de aleaciones del Herrero (Nv.1 -> Nv.6).
 * Exige Lingotes Nivel 3 forjados por el Herrero a partir de Metales Refinados (Nv.2).
 */
export const ALLOY_TIERS = Object.freeze([
  defineAlloyTier({
    fromLevel: 1,
    toLevel: 2,
    tierName: 'Hierro Forjado',
    rarity: 'uncommon',
    acceptedMaterials: ['lingote_bronce', 'lingote_hierro'],
    preferredLabel: 'Lingote de Bronce o Hierro (Nv.3)',
    qty: 3,
    goldFee: 45,
    powerBonusPct: 80,
    hint: 'Requiere Lingotes de Bronce o Hierro (Nv.3) forjados en el Herrero.'
  }),
  defineAlloyTier({
    fromLevel: 2,
    toLevel: 3,
    tierName: 'Bronce Templado',
    rarity: 'rare',
    acceptedMaterials: ['lingote_hierro', 'lingote_bronce'],
    preferredLabel: 'Lingote de Hierro o Bronce (Nv.3)',
    qty: 3,
    goldFee: 95,
    powerBonusPct: 180,
    hint: 'Una herramienta Nv.2 requiere Lingotes de Hierro o Bronce (Nv.3) forjados en el Herrero.'
  }),
  defineAlloyTier({
    fromLevel: 3,
    toLevel: 4,
    tierName: 'Plata Rúnica',
    rarity: 'rare',
    acceptedMaterials: ['lingote_plata'],
    preferredLabel: 'Lingote de Plata (Nv.3)',
    qty: 3,
    goldFee: 165,
    powerBonusPct: 300,
    hint: 'Requiere Lingotes de Plata (Nv.3) forjados en el Herrero con Plata Refinada.'
  }),
  defineAlloyTier({
    fromLevel: 4,
    toLevel: 5,
    tierName: 'Acero Imperial',
    rarity: 'epic',
    acceptedMaterials: ['lingote_acero', 'lingote_oro'],
    preferredLabel: 'Lingote de Acero u Oro Real (Nv.3)',
    qty: 3,
    goldFee: 270,
    powerBonusPct: 450,
    hint: 'La Plata Rúnica solo evoluciona con Lingotes de Acero u Oro Real (Nv.3).'
  }),
  defineAlloyTier({
    fromLevel: 5,
    toLevel: 6,
    tierName: 'Mitril Mítico',
    rarity: 'mythic',
    acceptedMaterials: ['lingote_oricalco'],
    preferredLabel: 'Lingote de Oricalco (Nv.3)',
    qty: 3,
    goldFee: 450,
    powerBonusPct: 650,
    hint: 'El Acero Imperial solo alcanza su forma mítica con Lingotes de Oricalco (Nv.3).'
  })
]);

const STEP_BY_FROM_LEVEL = Object.freeze(
  ALLOY_TIERS.reduce((acc, step) => {
    acc[step.fromLevel] = step;
    return acc;
  }, {})
);

export function isUpgradeableTool(toolId) {
  return typeof toolId === 'string' && UPGRADEABLE_TOOL_IDS.includes(toolId);
}

export function getNextAlloyStep(currentLevel) {
  const lv = Math.floor(Number(currentLevel) || 0);
  return STEP_BY_FROM_LEVEL[lv] || null;
}

/**
 * Calcula la tarifa real de oro aplicando descuento opcional (ej. Yunque de Hefesto).
 */
export function calculateUpgradeGoldFee(step, goldDiscountPct = 0) {
  if (!step) return 0;
  const clampedDiscount = Math.max(0, Math.min(75, Number(goldDiscountPct) || 0));
  return Math.max(1, Math.round(step.goldFee * (1 - clampedDiscount / 100)));
}

/**
 * Evalúa si una mejora en el Herrero es válida con la herramienta, aleación y oro actuales.
 * Mantiene compatibilidad total con llamadas de 5 argumentos (sin `playerGold`).
 */
export function evaluateBlacksmithUpgrade(
  targetKind,
  targetId,
  currentLevel,
  materialId,
  materialQtyOwned = 0,
  playerGold = undefined,
  options = {}
) {
  const lv = Math.floor(Number(currentLevel) || 0);
  const ownedQty = Math.max(0, Math.floor(Number(materialQtyOwned) || 0));

  if (targetKind === 'tool' && !isUpgradeableTool(targetId)) {
    return {
      status: UPGRADE_STATUS.INVALID_TARGET,
      canUpgrade: false,
      step: null,
      goldCost: 0,
      hint: 'Solo se pueden mejorar herramientas del cinturón (Hacha, Pico, Pala o Caña).'
    };
  }

  if (lv < MIN_TOOL_LEVEL) {
    return {
      status: UPGRADE_STATUS.NOT_OWNED,
      canUpgrade: false,
      step: null,
      goldCost: 0,
      hint: 'Primero fabrica esta herramienta en Nv.1 en la Mesa de Crafteo.'
    };
  }

  const step = getNextAlloyStep(lv);
  if (!step) {
    return {
      status: UPGRADE_STATUS.MAX,
      canUpgrade: false,
      step: null,
      goldCost: 0,
      hint: `Nivel máximo alcanzado (Nv.${MAX_TOOL_LEVEL}).`
    };
  }

  const goldCost = calculateUpgradeGoldFee(step, options.goldDiscountPct || 0);

  if (!materialId) {
    return {
      status: UPGRADE_STATUS.NEED_MATERIAL,
      canUpgrade: false,
      step,
      goldCost,
      hint: `Requiere ${step.qty}× ${step.preferredLabel} + ${goldCost} Oro.`
    };
  }

  if (!step.acceptedMaterials.includes(materialId)) {
    return {
      status: UPGRADE_STATUS.WRONG_ALLOY,
      canUpgrade: false,
      step,
      goldCost,
      hint: step.hint
    };
  }

  if (ownedQty < step.qty) {
    return {
      status: UPGRADE_STATUS.NOT_ENOUGH_MATERIAL,
      canUpgrade: false,
      step,
      goldCost,
      hint: `Faltan materiales: necesitas ${step.qty} (tienes ${ownedQty}).`
    };
  }

  if (playerGold !== undefined && Number(playerGold) < goldCost) {
    return {
      status: UPGRADE_STATUS.NOT_ENOUGH_GOLD,
      canUpgrade: false,
      step,
      goldCost,
      hint: `Oro insuficiente: necesitas ${goldCost} Oro (tienes ${Math.floor(Number(playerGold) || 0)}).`
    };
  }

  const baseName = TOOL_BASE_NAMES[targetId] || 'Herramienta';
  return {
    status: UPGRADE_STATUS.READY,
    canUpgrade: true,
    step,
    goldCost,
    hint: `Listo: ${baseName} Nv.${lv} → ${step.tierName} (Nv.${step.toLevel}) por ${step.qty}× material + ${goldCost} Oro.`
  };
}

/**
 * Construye el plan completo de mejora para una herramienta al colocarla en el Herrero:
 * detecta automáticamente la mejor aleación disponible en mochila y el costo exacto en oro.
 */
export function getToolUpgradePlan(toolId, currentLevel, inventory = {}, playerGold = 0, options = {}) {
  const lv = Math.floor(Number(currentLevel) || 0);
  const step = getNextAlloyStep(lv);

  if (!isUpgradeableTool(toolId)) {
    return {
      toolId,
      currentLevel: lv,
      step: null,
      selectedMaterialId: null,
      ownedMaterialQty: 0,
      goldCost: 0,
      evaluation: evaluateBlacksmithUpgrade('tool', toolId, lv, null, 0, playerGold, options)
    };
  }

  if (!step) {
    return {
      toolId,
      currentLevel: lv,
      step: null,
      selectedMaterialId: null,
      ownedMaterialQty: 0,
      goldCost: 0,
      evaluation: evaluateBlacksmithUpgrade('tool', toolId, lv, null, 0, playerGold, options)
    };
  }

  // Seleccionar el material aceptado del que el jugador tenga mayor stock
  let bestMatId = step.acceptedMaterials[0];
  let bestQty = Math.max(0, Number(inventory?.[bestMatId]) || 0);

  for (let i = 1; i < step.acceptedMaterials.length; i++) {
    const candId = step.acceptedMaterials[i];
    const candQty = Math.max(0, Number(inventory?.[candId]) || 0);
    if (candQty > bestQty) {
      bestMatId = candId;
      bestQty = candQty;
    }
  }

  const evaluation = evaluateBlacksmithUpgrade(
    'tool',
    toolId,
    lv,
    bestMatId,
    bestQty,
    playerGold,
    options
  );

  return {
    toolId,
    toolName: TOOL_BASE_NAMES[toolId] || toolId,
    toolRole: TOOL_ROLES[toolId] || '',
    currentLevel: lv,
    nextLevel: step.toLevel,
    step,
    selectedMaterialId: bestMatId,
    ownedMaterialQty: bestQty,
    goldCost: evaluation.goldCost,
    canUpgrade: evaluation.canUpgrade,
    evaluation
  };
}
