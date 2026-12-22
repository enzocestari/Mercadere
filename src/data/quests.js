export const QUESTS_DATA = [
  {
    id: 'q_lenador',
    title: 'Maderas del Ágora',
    desc: 'Tala olivares y reúne 6 unidades de Madera de Olivo.',
    type: 'gather_item',
    item: 'roble',
    target: 6,
    rewardGold: 85,
    rewardXP: 50
  },
  {
    id: 'q_primera_caza',
    title: 'Caza en las Colinas',
    desc: 'Derrota 3 criaturas míticas en las afueras de la isla.',
    type: 'kills',
    target: 3,
    rewardGold: 120,
    rewardXP: 75
  },
  {
    id: 'q_primer_edificio',
    title: 'Arquitecto del Egeo',
    desc: 'Construye tu primera estructura en el mapa (abre 🏛️ Construir).',
    type: 'buildings_built',
    target: 1,
    rewardGold: 140,
    rewardXP: 90
  },
  {
    id: 'q_artesano',
    title: 'Chispas en la Forja',
    desc: 'Craftea 3 objetos en la Mesa de Crafteo (tablones, armas, pociones o lujo).',
    type: 'items_crafted',
    target: 3,
    rewardGold: 150,
    rewardXP: 95
  },
  {
    id: 'q_granjero',
    title: 'Cosecha Dorada',
    desc: 'Planta semillas en parcelas y cosecha 4 de Trigo Dorado.',
    type: 'gather_item',
    item: 'trigo',
    target: 4,
    rewardGold: 110,
    rewardXP: 65
  },
  {
    id: 'q_pescador',
    title: 'Ofrenda de Poseidón',
    desc: 'Pesca en las orillas y obtén 4 piezas marinas.',
    type: 'gather_cat',
    category: 'fish',
    target: 4,
    rewardGold: 125,
    rewardXP: 75
  },
  {
    id: 'q_viaje_mina',
    title: 'Expedición a Hefesto',
    desc: 'Zarpa hacia Montes de Hefesto desde la carta náutica.',
    type: 'visit',
    island: 'pico_hierro',
    target: 1,
    rewardGold: 160,
    rewardXP: 95
  },
  {
    id: 'q_imperio_constructor',
    title: 'Fundador de Polis',
    desc: 'Levanta 4 estructuras propias a lo largo de tus islas.',
    type: 'buildings_built',
    target: 4,
    rewardGold: 260,
    rewardXP: 150
  },
  {
    id: 'q_cazador_titan',
    title: 'Terror de los Monstruos',
    desc: 'Derrota 12 enemigos míticos en combate ARPG.',
    type: 'kills',
    target: 12,
    rewardGold: 320,
    rewardXP: 190
  },
  {
    id: 'q_capital',
    title: 'Magnate de la Acrópolis',
    desc: 'Acumula 900 dracmas de oro en ventas en los mercados.',
    type: 'earned_gold',
    target: 900,
    rewardGold: 450,
    rewardXP: 260
  }
];
