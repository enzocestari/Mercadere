// ============================================================================
// Mercadere — Mejora de Herramientas (Nv.1->6) y Refinado MU de 7 Piezas (+1->+9)
// ============================================================================

export const MIN_TOOL_LEVEL = 1;
export const MAX_TOOL_LEVEL = 6;
export const MAX_GEAR_PLUS = 13; // Nivel interno 14 = +13

export const UPGRADEABLE_TOOL_IDS = Object.freeze(['axe', 'pickaxe', 'hoe', 'rod']);

export const REFINEABLE_GEAR_SLOTS = Object.freeze([
  'weapon',
  'shield',
  'helmet',
  'armor',
  'gauntlets',
  'legs',
  'boots'
]);

export const GEAR_SLOT_LABELS = Object.freeze({
  weapon: 'Arma',
  shield: 'Escudo',
  helmet: 'Casco',
  armor: 'Pechera',
  gauntlets: 'Manos',
  legs: 'Piernas',
  boots: 'Botas'
});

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

export function isUpgradeableTool(toolId) {
  return typeof toolId === 'string' && UPGRADEABLE_TOOL_IDS.includes(toolId);
}

export function isRefineableGearSlot(kind) {
  return typeof kind === 'string' && REFINEABLE_GEAR_SLOTS.includes(kind);
}

/**
 * Devuelve el tier visual de refinado (0 a 6) para aplicar brillo 2D y VFX 3D estilo MU Online:
 *  0 = +0 | 1 = +1..+3 (templado) | 2 = +4..+6 (dorado) | 3 = +7..+8 (radiante)
 *  4 = +9 (mitril celeste) | 5 = +10..+11 (rayos rojo/blanco) | 6 = +12..+13 (tormenta divina)
 */
export function getRefineVisualTier(plusLevel = 0) {
  const p = Math.max(0, Math.floor(Number(plusLevel) || 0));
  if (p >= 12) return 6;
  if (p >= 10) return 5;
  if (p >= 9) return 4;
  if (p >= 7) return 3;
  if (p >= 4) return 2;
  if (p >= 1) return 1;
  return 0;
}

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
    extraMaterials: Object.freeze((spec.extraMaterials || []).map((m) => Object.freeze({ ...m }))),
    preferredLabel: spec.preferredLabel,
    qty: Math.max(1, Math.round(spec.qty || 1)),
    goldFee: Math.max(0, Math.round(spec.goldFee || 0)),
    successRate: Math.max(5, Math.min(100, Math.round(spec.successRate ?? 100))),
    breakChanceOnFail: Math.max(0, Math.min(100, Math.round(spec.breakChanceOnFail ?? 0))),
    powerBonusPct: Math.max(0, Math.round(spec.powerBonusPct || 0)),
    glowTier: Math.max(0, spec.toLevel - 1),
    hint: spec.hint || ''
  });
}

export const ALLOY_TIERS = Object.freeze([
  defineAlloyTier({
    fromLevel: 1,
    toLevel: 2,
    tierName: 'Hierro Forjado',
    rarity: 'uncommon',
    acceptedMaterials: ['cobre_refinado', 'hierro_refinado', 'lingote_bronce', 'lingote_hierro'],
    extraMaterials: [
      { id: 'roble', qty: 12 },
      { id: 'piedra', qty: 8 }
    ],
    preferredLabel: 'Cobre/Hierro Refinado o Lingote',
    qty: 4,
    goldFee: 120,
    successRate: 100,
    breakChanceOnFail: 0,
    powerBonusPct: 80,
    hint: 'Requiere 4× Cobre/Hierro Refinado (Horno) + 12× Tronco + 8× Roca.'
  }),
  defineAlloyTier({
    fromLevel: 2,
    toLevel: 3,
    tierName: 'Bronce Templado',
    rarity: 'rare',
    acceptedMaterials: ['lingote_bronce', 'lingote_hierro'],
    extraMaterials: [{ id: 'tablon_noble', qty: 10 }],
    preferredLabel: 'Lingote de Bronce o Hierro (Nv.3)',
    qty: 6,
    goldFee: 280,
    successRate: 85,
    breakChanceOnFail: 0,
    powerBonusPct: 180,
    hint: 'Requiere 6× Lingotes de Bronce/Hierro + 10× Tablón. (85% éxito, sin rotura).'
  }),
  defineAlloyTier({
    fromLevel: 3,
    toLevel: 4,
    tierName: 'Plata Rúnica',
    rarity: 'rare',
    acceptedMaterials: ['lingote_plata', 'lingote_hierro'],
    extraMaterials: [{ id: 'caoba', qty: 10 }],
    preferredLabel: 'Lingote de Plata (Nv.3)',
    qty: 6,
    goldFee: 560,
    successRate: 70,
    breakChanceOnFail: 15,
    powerBonusPct: 300,
    hint: 'Requiere 6× Lingotes de Plata + 10× Viga. (70% éxito · 15% rotura si falla).'
  }),
  defineAlloyTier({
    fromLevel: 4,
    toLevel: 5,
    tierName: 'Acero Imperial',
    rarity: 'epic',
    acceptedMaterials: ['lingote_acero', 'lingote_oro'],
    extraMaterials: [
      { id: 'caoba', qty: 12 },
      { id: 'resina_ambar', qty: 1 }
    ],
    preferredLabel: 'Lingote de Acero u Oro Real (Nv.3)',
    qty: 8,
    goldFee: 1100,
    successRate: 55,
    breakChanceOnFail: 25,
    powerBonusPct: 450,
    hint: 'Requiere 8× Lingotes de Acero/Oro + 12× Viga + 1× Gema de Ámbar.'
  }),
  defineAlloyTier({
    fromLevel: 5,
    toLevel: 6,
    tierName: 'Mitril Mítico',
    rarity: 'mythic',
    acceptedMaterials: ['lingote_oricalco'],
    extraMaterials: [
      { id: 'ebano', qty: 14 },
      { id: 'rubi', qty: 2 }
    ],
    preferredLabel: 'Lingote de Mitril (Nv.3)',
    qty: 8,
    goldFee: 2400,
    successRate: 40,
    breakChanceOnFail: 35,
    powerBonusPct: 650,
    hint: 'Requiere 8× Lingotes de Mitril + 14× Viga de Ébano + 2× Gema Rubí.'
  })
]);

/**
 * Refinado estilo MU Online (+0 -> +9) válido para las 7 piezas del set.
 * Nivel interno 1 = +0, 2 = +1, ..., 10 = +9.
 */
export const GEAR_REFINE_TIERS = Object.freeze([
  Object.freeze({
    fromLevel: 1, toLevel: 2, plus: 1, tierName: '+1', rarity: 'common',
    inputs: [{ id: 'resina_ambar', qty: 1 }],
    goldFee: 150, successRate: 95, onFail: 'safe', breakChanceOnFail: 0
  }),
  Object.freeze({
    fromLevel: 2, toLevel: 3, plus: 2, tierName: '+2', rarity: 'uncommon',
    inputs: [{ id: 'resina_ambar', qty: 1 }],
    goldFee: 250, successRate: 90, onFail: 'safe', breakChanceOnFail: 0
  }),
  Object.freeze({
    fromLevel: 3, toLevel: 4, plus: 3, tierName: '+3', rarity: 'uncommon',
    inputs: [{ id: 'resina_ambar', qty: 2 }],
    goldFee: 400, successRate: 85, onFail: 'safe', breakChanceOnFail: 0
  }),
  Object.freeze({
    fromLevel: 4, toLevel: 5, plus: 4, tierName: '+4', rarity: 'rare',
    inputs: [{ id: 'resina_ambar', qty: 2 }, { id: 'lingote_bronce', qty: 2 }],
    goldFee: 650, successRate: 75, onFail: 'downgrade', breakChanceOnFail: 0
  }),
  Object.freeze({
    fromLevel: 5, toLevel: 6, plus: 5, tierName: '+5', rarity: 'rare',
    inputs: [{ id: 'resina_ambar', qty: 2 }, { id: 'lingote_hierro', qty: 3 }],
    goldFee: 900, successRate: 68, onFail: 'downgrade', breakChanceOnFail: 0
  }),
  Object.freeze({
    fromLevel: 6, toLevel: 7, plus: 6, tierName: '+6', rarity: 'epic',
    inputs: [{ id: 'rubi', qty: 1 }, { id: 'lingote_plata', qty: 3 }],
    goldFee: 1200, successRate: 60, onFail: 'downgrade', breakChanceOnFail: 0
  }),
  Object.freeze({
    fromLevel: 7, toLevel: 8, plus: 7, tierName: '+7', rarity: 'epic',
    inputs: [{ id: 'rubi', qty: 1 }, { id: 'perla', qty: 1 }, { id: 'lingote_acero', qty: 4 }],
    goldFee: 2000, successRate: 50, onFail: 'break', breakChanceOnFail: 25
  }),
  Object.freeze({
    fromLevel: 8, toLevel: 9, plus: 8, tierName: '+8', rarity: 'mythic',
    inputs: [{ id: 'rubi', qty: 2 }, { id: 'perla', qty: 1 }, { id: 'lingote_oro', qty: 4 }],
    goldFee: 3200, successRate: 40, onFail: 'break', breakChanceOnFail: 35
  }),
  Object.freeze({
    fromLevel: 9, toLevel: 10, plus: 9, tierName: '+9', rarity: 'mythic',
    inputs: [{ id: 'rubi', qty: 2 }, { id: 'perla', qty: 2 }, { id: 'lingote_oricalco', qty: 4 }],
    goldFee: 4500, successRate: 30, onFail: 'break', breakChanceOnFail: 45
  }),
  Object.freeze({
    fromLevel: 10, toLevel: 11, plus: 10, tierName: '+10', rarity: 'mythic',
    inputs: [{ id: 'rubi', qty: 3 }, { id: 'perla', qty: 2 }, { id: 'lingote_oricalco', qty: 5 }],
    goldFee: 6500, successRate: 25, onFail: 'break', breakChanceOnFail: 50
  }),
  Object.freeze({
    fromLevel: 11, toLevel: 12, plus: 11, tierName: '+11', rarity: 'mythic',
    inputs: [{ id: 'rubi', qty: 3 }, { id: 'perla', qty: 3 }, { id: 'lingote_oricalco', qty: 6 }],
    goldFee: 9000, successRate: 20, onFail: 'break', breakChanceOnFail: 55
  }),
  Object.freeze({
    fromLevel: 12, toLevel: 13, plus: 12, tierName: '+12', rarity: 'mythic',
    inputs: [{ id: 'rubi', qty: 4 }, { id: 'perla', qty: 3 }, { id: 'lingote_oricalco', qty: 7 }],
    goldFee: 12500, successRate: 15, onFail: 'break', breakChanceOnFail: 60
  }),
  Object.freeze({
    fromLevel: 13, toLevel: 14, plus: 13, tierName: '+13', rarity: 'mythic',
    inputs: [{ id: 'rubi', qty: 5 }, { id: 'perla', qty: 4 }, { id: 'lingote_oricalco', qty: 8 }],
    goldFee: 17000, successRate: 10, onFail: 'break', breakChanceOnFail: 65
  })
]);

const STEP_BY_FROM_LEVEL = Object.freeze(
  ALLOY_TIERS.reduce((acc, step) => {
    acc[step.fromLevel] = step;
    return acc;
  }, {})
);

const GEAR_STEP_BY_FROM_LEVEL = Object.freeze(
  GEAR_REFINE_TIERS.reduce((acc, step) => {
    acc[step.fromLevel] = step;
    return acc;
  }, {})
);

export function getNextAlloyStep(currentLevel) {
  const lv = Math.floor(Number(currentLevel) || 0);
  return STEP_BY_FROM_LEVEL[lv] || null;
}

export function getNextGearRefineStep(currentLevel) {
  const lv = Math.floor(Number(currentLevel) || 1);
  return GEAR_STEP_BY_FROM_LEVEL[lv] || null;
}

export function calculateUpgradeGoldFee(step, goldDiscountPct = 0) {
  if (!step) return 0;
  const clampedDiscount = Math.max(0, Math.min(75, Number(goldDiscountPct) || 0));
  return Math.max(1, Math.round(step.goldFee * (1 - clampedDiscount / 100)));
}

export function evaluateGearRefine(
  targetKind,
  targetId,
  currentLevel,
  inventory = {},
  playerGold = 0,
  options = {}
) {
  if (!isRefineableGearSlot(targetKind)) {
    return {
      status: UPGRADE_STATUS.INVALID_TARGET,
      canUpgrade: false,
      step: null,
      goldCost: 0,
      hint: 'Pieza no refinable.'
    };
  }

  const lv = Math.max(1, Math.floor(Number(currentLevel) || 1));
  const step = getNextGearRefineStep(lv);
  if (!step) {
    return {
      status: UPGRADE_STATUS.MAX,
      canUpgrade: false,
      step: null,
      goldCost: 0,
      hint: `Refinado máximo alcanzado (+${MAX_GEAR_PLUS}).`
    };
  }

  const goldCost = calculateUpgradeGoldFee(step, options.goldDiscountPct || 0);
  for (const inp of step.inputs) {
    const have = Math.max(0, Number(inventory?.[inp.id]) || 0);
    if (have < inp.qty) {
      return {
        status: UPGRADE_STATUS.NOT_ENOUGH_MATERIAL,
        canUpgrade: false,
        step,
        goldCost,
        hint: `Faltan gemas o lingotes para intentar +${step.plus}.`
      };
    }
  }

  if (Number(playerGold) < goldCost) {
    return {
      status: UPGRADE_STATUS.NOT_ENOUGH_GOLD,
      canUpgrade: false,
      step,
      goldCost,
      hint: `Oro insuficiente: necesitas ${goldCost} Oro.`
    };
  }

  return {
    status: UPGRADE_STATUS.READY,
    canUpgrade: true,
    step,
    goldCost,
    hint: `Intento a +${step.plus} (${step.successRate}% éxito).`
  };
}

export function evaluateBlacksmithUpgrade(
  targetKind,
  targetId,
  currentLevel,
  materialId,
  materialQtyOwned = 0,
  playerGold = undefined,
  options = {}
) {
  if (isRefineableGearSlot(targetKind)) {
    return evaluateGearRefine(
      targetKind,
      targetId,
      currentLevel,
      options.inventory || {},
      playerGold ?? 0,
      options
    );
  }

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
      hint: 'Primero fabrica esta herramienta en Nv.1 en Fabricar.'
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

  if (options.inventory && Array.isArray(step.extraMaterials)) {
    for (const extra of step.extraMaterials) {
      const haveExtra = Math.max(0, Number(options.inventory[extra.id]) || 0);
      if (haveExtra < extra.qty) {
        return {
          status: UPGRADE_STATUS.NOT_ENOUGH_MATERIAL,
          canUpgrade: false,
          step,
          goldCost,
          hint: `Faltan materiales adicionales para subir a Nv.${step.toLevel}.`
        };
      }
    }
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
    hint: `Listo: ${baseName} Nv.${lv} → ${step.tierName} (Nv.${step.toLevel}) · ${step.successRate}% éxito.`
  };
}

export function getToolUpgradePlan(toolId, currentLevel, inventory = {}, playerGold = 0, options = {}) {
  const lv = Math.floor(Number(currentLevel) || 0);
  const step = getNextAlloyStep(lv);

  if (!isUpgradeableTool(toolId) || !step) {
    return {
      toolId,
      currentLevel: lv,
      step: null,
      selectedMaterialId: null,
      ownedMaterialQty: 0,
      goldCost: 0,
      evaluation: evaluateBlacksmithUpgrade('tool', toolId, lv, null, 0, playerGold, { ...options, inventory })
    };
  }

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
    { ...options, inventory }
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
