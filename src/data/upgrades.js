// Progresión de aleaciones del Herrero (Nv.1 -> Nv.6) estilo Máquina de Chaos
export const ALLOY_TIERS = [
  {
    fromLevel: 1,
    toLevel: 2,
    tierName: 'Hierro Forjado',
    rarity: 'uncommon',
    acceptedMaterials: ['hierro', 'lingote_hierro'],
    preferredLabel: 'Hierro (Mineral o Lingote)',
    qty: 3,
    goldFee: 45,
    hint: 'Primero necesita templarse con Hierro antes de aceptar metales más nobles.'
  },
  {
    fromLevel: 2,
    toLevel: 3,
    tierName: 'Bronce Templado',
    rarity: 'rare',
    acceptedMaterials: ['lingote_bronce'],
    preferredLabel: 'Lingote de Bronce',
    qty: 3,
    goldFee: 95,
    hint: 'Una pieza de Hierro Forjado requiere Lingotes de Bronce fundidos en horno para templarse.'
  },
  {
    fromLevel: 3,
    toLevel: 4,
    tierName: 'Plata Rúnica',
    rarity: 'rare',
    acceptedMaterials: ['plata'],
    preferredLabel: 'Mineral de Plata',
    qty: 3,
    goldFee: 165,
    hint: 'El Bronce Templado pide Plata para grabar runas de poder antes de pasar al Acero.'
  },
  {
    fromLevel: 4,
    toLevel: 5,
    tierName: 'Acero Imperial',
    rarity: 'epic',
    acceptedMaterials: ['lingote_acero', 'lingote_oro'],
    preferredLabel: 'Lingote de Acero u Oro Real',
    qty: 3,
    goldFee: 270,
    hint: 'La Plata Rúnica solo evoluciona al combinarse con Lingotes de Acero u Oro Real.'
  },
  {
    fromLevel: 5,
    toLevel: 6,
    tierName: 'Mitril Mítico',
    rarity: 'mythic',
    acceptedMaterials: ['lingote_oricalco', 'mitril'],
    preferredLabel: 'Lingote de Oricalco o Cristal Oricalco',
    qty: 3,
    goldFee: 450,
    hint: 'El Acero Imperial solo alcanza su forma mítica con Oricalco / Mitril.'
  }
];

export const TOOL_BASE_NAMES = {
  pickaxe: 'Pico',
  axe: 'Hacha',
  hoe: 'Pala / Azada',
  rod: 'Caña de Pescar',
  hammer: 'Martillo de Obra'
};

export function getNextAlloyStep(currentLevel) {
  return ALLOY_TIERS.find((t) => t.fromLevel === currentLevel) || null;
}

export function evaluateBlacksmithUpgrade(targetKind, targetId, currentLevel, materialId, materialQtyOwned) {
  const step = getNextAlloyStep(currentLevel);
  if (!step) {
    return {
      status: 'max',
      hint: 'Herrero Damón: «Esta obra ya alcanzó la perfección mítica (Nv.6).»'
    };
  }

  if (!materialId) {
    return {
      status: 'need_material',
      step,
      hint: 'Coloca un mineral o lingote en la Ranura 2 para probar la aleación.'
    };
  }

  if (!step.acceptedMaterials.includes(materialId)) {
    return {
      status: 'wrong_alloy',
      step,
      hint: `Herrero Damón: «${step.hint}»`
    };
  }

  if (materialQtyOwned < step.qty) {
    return {
      status: 'not_enough',
      step,
      hint: `Necesitas ${step.qty} unidades de esta aleación (tienes ${materialQtyOwned}).`
    };
  }

  return {
    status: 'ready',
    step,
    hint: `Combinación válida: evolucionará a ${step.tierName} (Nv.${step.toLevel}).`
  };
}
