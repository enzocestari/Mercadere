// ============================================================================
// Mercadere — Categorías y Recetas Posicionales 3×3 (Pestaña FABRICAR)
// ============================================================================

export const FABRICAR_CATEGORIES = Object.freeze([
  { id: 'all',          label: 'Todos',        icon: '⚒' },
  { id: 'tools',        label: 'Herramientas', icon: '⛏' },
  { id: 'weapons',      label: 'Armas',        icon: '⚔' },
  { id: 'armors',       label: 'Armaduras',    icon: '🛡' },
  { id: 'blocks',       label: 'Bloques',      icon: '🧱' },
  { id: 'construction', label: 'Construcción', icon: '🏛' },
  { id: 'decoration',   label: 'Decoración',   icon: '🕯' },
  { id: 'food',         label: 'Comida',       icon: '🍞' },
  { id: 'materials',    label: 'Materiales',   icon: '🪵' },
  { id: 'other',        label: 'Otros',        icon: '✦' }
]);

export const GRID_RECIPES = [
  {
    id: 'grid_tablon',
    name: 'Tablón',
    category: 'materials',
    rarity: 'common',
    iconKey: 'tablon_noble',
    output: { id: 'tablon_noble', qty: 1 },
    pattern: ['W'],
    key: { W: 'roble' },
    ingredients: { roble: 10 },
    desc: '10 Troncos → 1 Tablón (Nv. 2) listo para fabricar.'
  },
  {
    id: 'grid_palo',
    name: 'Palo de Madera',
    category: 'materials',
    rarity: 'common',
    iconKey: 'roble',
    output: { id: 'palo', qty: 1 },
    pattern: [
      'P',
      'P'
    ],
    key: { P: 'tablon_noble' },
    ingredients: { tablon_noble: 10 },
    desc: '10 Tablones → 1 Palo de Madera resistente para herramientas y armas.'
  },
  {
    id: 'grid_viga',
    name: 'Viga',
    category: 'materials',
    rarity: 'uncommon',
    iconKey: 'caoba',
    output: { id: 'caoba', qty: 1 },
    pattern: ['PPP'],
    key: { P: 'tablon_noble' },
    ingredients: { tablon_noble: 10 },
    desc: '10 Tablones → 1 Viga (Nv. 3) reforzada para barcos y mejoras.'
  },
  {
    id: 'grid_viga_ebano',
    name: 'Viga de Ébano',
    category: 'materials',
    rarity: 'rare',
    iconKey: 'ebano',
    output: { id: 'ebano', qty: 1 },
    pattern: ['VVV'],
    key: { V: 'caoba' },
    ingredients: { caoba: 10 },
    desc: '10 Vigas → 1 Viga de Ébano (Nv. 4) noble de máxima resistencia.'
  },
  {
    id: 'grid_workbench',
    name: 'Mesa de Trabajo',
    category: 'construction',
    rarity: 'common',
    iconKey: 'workbench',
    output: { id: 'kit_workbench', qty: 1 },
    pattern: [
      'WW',
      'WW'
    ],
    key: { W: 'roble' },
    desc: '4 maderas en bloque 2×2. Estación esencial para tu Isla Privada.'
  },
  {
    id: 'grid_pico_madera',
    name: 'Pico de Madera',
    category: 'tools',
    rarity: 'common',
    iconKey: 'tool_pickaxe',
    output: { id: 'pico_madera', qty: 1, unlockBeltTool: 'pickaxe' },
    pattern: [
      'PPP',
      ' S ',
      ' S '
    ],
    key: { P: 'tablon_noble', S: 'palo' },
    desc: '3 tablones arriba + 2 palos en el centro. Desbloquea el Pico en tu cinturón.'
  },
  {
    id: 'grid_espada_madera',
    name: 'Espada de Madera',
    category: 'weapons',
    rarity: 'common',
    iconKey: 'lanza_primitiva',
    output: { id: 'espada_madera', qty: 1 },
    pattern: [
      'P',
      'P',
      'S'
    ],
    key: { P: 'tablon_noble', S: 'palo' },
    desc: '2 tablones sobre 1 palo. Espada ligera de entrenamiento.'
  },
  {
    id: 'grid_antorcha',
    name: 'Antorcha',
    category: 'decoration',
    rarity: 'common',
    iconKey: 'campfire',
    output: { id: 'antorcha', qty: 1 },
    pattern: [
      'C',
      'S'
    ],
    key: { C: 'carbon', S: 'palo' },
    desc: '1 carbón sobre 1 palo → 1 Antorcha para iluminar expediciones.'
  },
  {
    id: 'grid_horno',
    name: 'Horno',
    category: 'construction',
    rarity: 'uncommon',
    iconKey: 'furnace',
    output: { id: 'kit_furnace', qty: 1 },
    pattern: [
      'RRR',
      'R R',
      'RRR'
    ],
    key: { R: 'piedra' },
    desc: '8 bloques de piedra en anillo. Horno de fundición para tu Isla Privada.'
  },
  {
    id: 'grid_bloque_marmol',
    name: 'Roca Pulida',
    category: 'blocks',
    rarity: 'common',
    iconKey: 'bloque_marmol',
    output: { id: 'bloque_marmol', qty: 1 },
    pattern: [
      'RR',
      'RR'
    ],
    key: { R: 'piedra' },
    ingredients: { piedra: 10 },
    desc: '10 Rocas → 1 Roca Pulida (Nv. 2) para muros, pisos y templos.'
  },
  {
    id: 'grid_cuero_curtido',
    name: 'Cuero Curtido',
    category: 'armors',
    rarity: 'uncommon',
    iconKey: 'cuero_curtido',
    output: { id: 'cuero_curtido', qty: 1 },
    pattern: ['JJ'],
    key: { J: 'piel_jabali' },
    ingredients: { piel_jabali: 10 },
    desc: '10 Pieles de Jabalí → 1 Cuero Curtido para armaduras y equipamiento.'
  },
  {
    id: 'grid_pan_dorado',
    name: 'Pan de Miel',
    category: 'food',
    rarity: 'common',
    iconKey: 'pan_dorado',
    output: { id: 'pan_dorado', qty: 1 },
    pattern: ['TTT'],
    key: { T: 'trigo' },
    desc: '3 de trigo en fila → 1 Pan de Miel (+25 HP y +35 Maná).'
  },
  {
    id: 'grid_baul',
    name: 'Baúl de Almacenamiento',
    category: 'other',
    rarity: 'common',
    iconKey: 'storage_chest',
    output: { id: 'kit_storage_chest', qty: 1 },
    pattern: [
      'PPP',
      'P P',
      'PPP'
    ],
    key: { P: 'tablon_noble' },
    desc: '8 tablones en anillo. Baúl colocable en tu Isla Privada.'
  }
];

export function getRecipeIngredientsMap(recipe) {
  if (recipe?.ingredients && typeof recipe.ingredients === 'object') {
    const out = {};
    for (const [id, qty] of Object.entries(recipe.ingredients)) {
      out[id] = Math.max(1, Math.round(Number(qty) || 1));
    }
    return out;
  }
  const counts = {};
  for (const row of recipe.pattern) {
    for (const ch of row) {
      if (ch === ' ') continue;
      const itemId = recipe.key[ch];
      if (!itemId) continue;
      counts[itemId] = (counts[itemId] || 0) + 1;
    }
  }
  return counts;
}

function extractTrimmedMatrix(grid9) {
  let minR = 3, maxR = -1, minC = 3, maxC = -1;
  for (let i = 0; i < 9; i++) {
    if (!grid9[i]) continue;
    const r = Math.floor(i / 3);
    const c = i % 3;
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
    if (c < minC) minC = c;
    if (c > maxC) maxC = c;
  }
  if (maxR === -1) return null;

  const rows = [];
  for (let r = minR; r <= maxR; r++) {
    const row = [];
    for (let c = minC; c <= maxC; c++) {
      row.push(grid9[r * 3 + c] || null);
    }
    rows.push(row);
  }
  return rows;
}

export function matchGridRecipe(grid9) {
  const trimmed = extractTrimmedMatrix(grid9);
  if (!trimmed) return null;

  const h = trimmed.length;
  const w = trimmed[0].length;

  for (const recipe of GRID_RECIPES) {
    const ph = recipe.pattern.length;
    const pw = recipe.pattern[0].length;
    if (ph !== h || pw !== w) continue;

    let ok = true;
    for (let r = 0; r < ph && ok; r++) {
      for (let c = 0; c < pw; c++) {
        const ch = recipe.pattern[r][c];
        const expected = ch === ' ' ? null : (recipe.key[ch] || null);
        if (trimmed[r][c] !== expected) {
          ok = false;
          break;
        }
      }
    }
    if (ok) return recipe;
  }
  return null;
}

export function recipeToGrid9(recipe) {
  const out = Array(9).fill(null);
  const ph = recipe.pattern.length;
  const pw = recipe.pattern[0].length;
  const rOff = ph === 1 ? 1 : 0;
  const cOff = pw === 1 ? 1 : 0;

  for (let r = 0; r < ph; r++) {
    for (let c = 0; c < pw; c++) {
      const ch = recipe.pattern[r][c];
      if (ch === ' ') continue;
      out[(r + rOff) * 3 + (c + cOff)] = recipe.key[ch] || null;
    }
  }
  return out;
}
