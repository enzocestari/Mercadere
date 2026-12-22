export const QUESTS_DATA = [
  {
    id: 'q_lenador',
    title: 'Primeros Tablones',
    desc: 'Tala árboles y recolecta 6 de Madera de Roble en total.',
    type: 'gather_item',
    item: 'roble',
    target: 6,
    rewardGold: 75,
    rewardXP: 40
  },
  {
    id: 'q_granjero',
    title: 'Cosecha de Puerto',
    desc: 'Planta semillas en las parcelas y cosecha 4 de Trigo Dorado.',
    type: 'gather_item',
    item: 'trigo',
    target: 4,
    rewardGold: 95,
    rewardXP: 50
  },
  {
    id: 'q_pescador',
    title: 'Marea Generosa',
    desc: 'Pesca en las orillas y obtén 4 piezas de pescado.',
    type: 'gather_cat',
    category: 'fish',
    target: 4,
    rewardGold: 110,
    rewardXP: 60
  },
  {
    id: 'q_viaje_mina',
    title: 'Rumbo a las Montañas',
    desc: 'Zarpa en tu barco hacia Pico de Hierro.',
    type: 'visit',
    island: 'pico_hierro',
    target: 1,
    rewardGold: 130,
    rewardXP: 75
  },
  {
    id: 'q_herramienta',
    title: 'Forja Profesional',
    desc: 'Mejora cualquiera de tus herramientas a Nivel 2.',
    type: 'tool_level',
    target: 2,
    rewardGold: 150,
    rewardXP: 90
  },
  {
    id: 'q_ruta_coral',
    title: 'Comercio de Bahía Coral',
    desc: 'Reúne 3 unidades de Madera de Caoba o Langosta Coralina.',
    type: 'gather_any',
    items: ['caoba', 'langosta'],
    target: 3,
    rewardGold: 180,
    rewardXP: 110
  },
  {
    id: 'q_capital',
    title: 'Audiencia en la Ciudadela',
    desc: 'Acumula 600 de oro en ventas totales en los mercados.',
    type: 'earned_gold',
    target: 600,
    rewardGold: 350,
    rewardXP: 200
  }
];
