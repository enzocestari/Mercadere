export const RECIPES_DATA = [
  // Refinado y Materiales de Construcción
  {
    id: 'craft_tablon',
    category: 'refined',
    name: 'Tablón Labrado',
    icon: '🧱',
    desc: 'Madera tratada esencial para arquitectura y astilleros.',
    inputs: [{ id: 'roble', qty: 2 }],
    output: { type: 'item', id: 'tablon_noble', qty: 1 },
    goldCost: 0,
    xp: 12
  },
  {
    id: 'craft_marmol',
    category: 'refined',
    name: 'Bloque de Mármol',
    icon: '🏛️',
    desc: 'Piedra tallada para templos, almacenes y atalayas.',
    inputs: [{ id: 'piedra', qty: 3 }],
    output: { type: 'item', id: 'bloque_marmol', qty: 1 },
    goldCost: 0,
    xp: 14
  },
  {
    id: 'craft_bronce',
    category: 'refined',
    name: 'Lingote de Bronce',
    icon: '🥉',
    desc: 'Aleación clásica para armas, estatuas y edificios.',
    inputs: [{ id: 'cobre', qty: 2 }, { id: 'piedra', qty: 1 }],
    output: { type: 'item', id: 'lingote_bronce', qty: 1 },
    goldCost: 5,
    xp: 18
  },
  {
    id: 'craft_acero',
    category: 'refined',
    name: 'Lingote de Acero',
    icon: '⚔️',
    desc: 'Metal templado de alta resistencia para forja experta.',
    inputs: [{ id: 'hierro', qty: 2 }, { id: 'roble', qty: 1 }],
    output: { type: 'item', id: 'lingote_acero', qty: 1 },
    goldCost: 12,
    xp: 26
  },

  // Armas y Armaduras RPG
  {
    id: 'craft_lanza_hierro',
    category: 'gear',
    name: 'Lanza Hoplita de Hierro',
    icon: '🔱',
    desc: '+17 ATK · 14% Crítico. Se equipa automáticamente.',
    inputs: [{ id: 'lingote_bronce', qty: 2 }, { id: 'tablon_noble', qty: 2 }, { id: 'piel_jabali', qty: 1 }],
    output: { type: 'weapon', id: 'lanza_hierro' },
    goldCost: 65,
    xp: 45
  },
  {
    id: 'craft_hoja_acero',
    category: 'gear',
    name: 'Kopis de Acero Espartano',
    icon: '⚔️',
    desc: '+29 ATK · 20% Crítico. Espada curva de élite.',
    inputs: [{ id: 'lingote_acero', qty: 3 }, { id: 'cuerno_satiro', qty: 2 }],
    output: { type: 'weapon', id: 'hoja_acero' },
    goldCost: 180,
    xp: 85
  },
  {
    id: 'craft_filo_oricalco',
    category: 'gear',
    name: 'Espada de Oricalco Titánico',
    icon: '🌟',
    desc: '+48 ATK · 28% Crítico. Arma mítica definitiva.',
    inputs: [{ id: 'mitril', qty: 3 }, { id: 'nucleo_obsidiana', qty: 2 }, { id: 'oro_mineral', qty: 2 }],
    output: { type: 'weapon', id: 'filo_oricalco' },
    goldCost: 460,
    xp: 160
  },
  {
    id: 'craft_coraza_cuero',
    category: 'gear',
    name: 'Coraza de Piel y Bronce',
    icon: '🦺',
    desc: '+8 DEF · +35 HP Máx. Gran protección inicial.',
    inputs: [{ id: 'piel_jabali', qty: 3 }, { id: 'lingote_bronce', qty: 1 }],
    output: { type: 'armor', id: 'coraza_cuero' },
    goldCost: 55,
    xp: 42
  },
  {
    id: 'craft_armadura_hoplita',
    category: 'gear',
    name: 'Lórica Hoplita Imperial',
    icon: '🛡️',
    desc: '+15 DEF · +80 HP Máx. Armadura dorada de guerra.',
    inputs: [{ id: 'lingote_acero', qty: 2 }, { id: 'hueso_antiguo', qty: 2 }, { id: 'bloque_marmol', qty: 1 }],
    output: { type: 'armor', id: 'armadura_hoplita' },
    goldCost: 195,
    xp: 90
  },
  {
    id: 'craft_egida_titan',
    category: 'gear',
    name: 'Égida de Oricalco',
    icon: '👑',
    desc: '+26 DEF · +150 HP Máx. Armadura legendaria.',
    inputs: [{ id: 'mitril', qty: 2 }, { id: 'nucleo_obsidiana', qty: 2 }, { id: 'lingote_acero', qty: 2 }],
    output: { type: 'armor', id: 'egida_titan' },
    goldCost: 480,
    xp: 165
  },

  // Alquimia y Provisiones
  {
    id: 'craft_pan_dorado',
    category: 'consumable',
    name: 'Pan de Miel y Trigo',
    icon: '🥖',
    desc: 'Restaura +25 HP y +45 Energía al instante.',
    inputs: [{ id: 'trigo', qty: 2 }],
    output: { type: 'item', id: 'pan_dorado', qty: 2 },
    goldCost: 0,
    xp: 12
  },
  {
    id: 'craft_pocion_ambrosia',
    category: 'consumable',
    name: 'Poción de Ambrosía',
    icon: '🧪',
    desc: 'Restaura +55 HP y +15 Energía en combate.',
    inputs: [{ id: 'trigo', qty: 1 }, { id: 'algodon', qty: 1 }],
    output: { type: 'item', id: 'pocion_ambrosia', qty: 2 },
    goldCost: 6,
    xp: 16
  },
  {
    id: 'craft_elixir_vigor',
    category: 'consumable',
    name: 'Elíxir de Hermes',
    icon: '⚗️',
    desc: 'Restaura +75 HP y +75 Energía.',
    inputs: [{ id: 'cafe', qty: 1 }, { id: 'cuerno_satiro', qty: 1 }],
    output: { type: 'item', id: 'elixir_vigor', qty: 2 },
    goldCost: 15,
    xp: 28
  },

  // Mercancía de Lujo para Mercados
  {
    id: 'craft_anfora_aceite',
    category: 'luxury',
    name: 'Ánfora de Aceite Real',
    icon: '🏺',
    desc: 'Bien de exportación muy demandado en mercados portuarios.',
    inputs: [{ id: 'algodon', qty: 2 }, { id: 'piedra', qty: 1 }],
    output: { type: 'item', id: 'anfora_aceite', qty: 1 },
    goldCost: 8,
    xp: 24
  },
  {
    id: 'craft_vino_egeo',
    category: 'luxury',
    name: 'Vino del Olimpo',
    icon: '🍷',
    desc: 'Cosecha noble con gran margen de ganancia en Acrópolis Dorada.',
    inputs: [{ id: 'cafe', qty: 2 }, { id: 'tablon_noble', qty: 1 }],
    output: { type: 'item', id: 'vino_egeo', qty: 1 },
    goldCost: 14,
    xp: 32
  },
  {
    id: 'craft_estatua_bronce',
    category: 'luxury',
    name: 'Estatua Helénica',
    icon: '🗽',
    desc: 'Obra maestra de mármol y bronce de alto valor mercantil.',
    inputs: [{ id: 'bloque_marmol', qty: 2 }, { id: 'lingote_bronce', qty: 2 }],
    output: { type: 'item', id: 'estatua_bronce', qty: 1 },
    goldCost: 22,
    xp: 44
  },
  {
    id: 'craft_joya_perla',
    category: 'luxury',
    name: 'Diadema de Perla',
    icon: '👑',
    desc: 'Joya imperial que se vende a precio récord en la Capital.',
    inputs: [{ id: 'perla', qty: 1 }, { id: 'oro_mineral', qty: 1 }],
    output: { type: 'item', id: 'joya_perla', qty: 1 },
    goldCost: 30,
    xp: 56
  }
];
