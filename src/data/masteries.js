// src/data/masteries.js
// Definición de las 4 maestrías de Mercadere y sus árboles de habilidades

export const MASTERIES_DATA = [
  {
    id: 'hoplita',
    name: 'Guerrero Hoplita',
    desc: 'Dominio del combate cuerpo a cuerpo, lanzas, espadas y daño físico directo.',
    icon: '⚔️',
    color: '#c94a38',
    skills: [
      {
        id: 'estocada_falange',
        masteryId: 'hoplita',
        tier: 1,
        reqLevel: 1,
        reqSkillId: null,
        name: 'Estocada de Falange',
        desc: 'Ataque frontal veloz que atraviesa al enemigo con daño físico aumentado.',
        icon: '🗡️',
        type: 'active',
        maxRank: 3,
        energyCost: 12,
        cooldownSec: 5,
        effects: {
          dmgMult: 1.45,
          rangeBonus: 0.5
        }
      },
      {
        id: 'filo_espartano',
        masteryId: 'hoplita',
        tier: 2,
        reqLevel: 3,
        reqSkillId: 'estocada_falange',
        name: 'Filo Espartano',
        desc: 'Perfecciona la técnica ofensiva, otorgando ataque base y probabilidad crítica por rango.',
        icon: '⚔️',
        type: 'passive',
        maxRank: 3,
        energyCost: 0,
        cooldownSec: 0,
        effects: {
          atkBonus: 5,
          critPct: 4
        }
      },
      {
        id: 'torbellino_bronce',
        masteryId: 'hoplita',
        tier: 3,
        reqLevel: 5,
        reqSkillId: 'filo_espartano',
        name: 'Torbellino de Bronce',
        desc: 'Ejecuta un giro amplio de 360° que golpea a todos los enemigos alrededor.',
        icon: '🌪️',
        type: 'active',
        maxRank: 3,
        energyCost: 22,
        cooldownSec: 10,
        effects: {
          dmgMult: 1.75,
          radius: 3.2
        }
      },
      {
        id: 'furia_ares',
        masteryId: 'hoplita',
        tier: 4,
        reqLevel: 8,
        reqSkillId: 'torbellino_bronce',
        name: 'Furia de Ares',
        desc: 'Desata una ofensiva implacable que aumenta el daño crítico y la velocidad de ataque por rango.',
        icon: '🔥',
        type: 'passive',
        maxRank: 3,
        energyCost: 0,
        cooldownSec: 0,
        effects: {
          critDmgPct: 18,
          atkSpeedPct: 6
        }
      }
    ]
  },
  {
    id: 'baluarte',
    name: 'Baluarte de Bronce',
    desc: 'Resistencia inquebrantable, maestría con escudo, bloqueo y mitigación de daño.',
    icon: '🛡️',
    color: '#3f7cac',
    skills: [
      {
        id: 'golpe_escudo',
        masteryId: 'baluarte',
        tier: 1,
        reqLevel: 1,
        reqSkillId: null,
        name: 'Golpe de Escudo',
        desc: 'Embiste al objetivo con el escudo, causando daño y aturdiéndolo brevemente.',
        icon: '🛡️',
        type: 'active',
        maxRank: 3,
        energyCost: 14,
        cooldownSec: 7,
        effects: {
          dmgMult: 1.15,
          stunSec: 1.2
        }
      },
      {
        id: 'piel_bronce',
        masteryId: 'baluarte',
        tier: 2,
        reqLevel: 3,
        reqSkillId: 'golpe_escudo',
        name: 'Piel de Bronce',
        desc: 'Templa el cuerpo en batalla, sumando defensa física y salud máxima por rango.',
        icon: '🏺',
        type: 'passive',
        maxRank: 3,
        energyCost: 0,
        cooldownSec: 0,
        effects: {
          defBonus: 6,
          maxHpBonus: 25
        }
      },
      {
        id: 'muro_hoplita',
        masteryId: 'baluarte',
        tier: 3,
        reqLevel: 5,
        reqSkillId: 'piel_bronce',
        name: 'Muro Hoplita',
        desc: 'Adopta una postura férrea que reduce drásticamente el daño recibido durante unos segundos.',
        icon: '🏛️',
        type: 'active',
        maxRank: 3,
        energyCost: 20,
        cooldownSec: 14,
        effects: {
          dmgReducePct: 22,
          durationSec: 5
        }
      },
      {
        id: 'bloqueo_inquebrantable',
        masteryId: 'baluarte',
        tier: 4,
        reqLevel: 8,
        reqSkillId: 'muro_hoplita',
        name: 'Bloqueo Inquebrantable',
        desc: 'Incrementa la probabilidad de bloqueo y otorga regeneración constante de vida por rango.',
        icon: '💎',
        type: 'passive',
        maxRank: 3,
        energyCost: 0,
        cooldownSec: 0,
        effects: {
          blockPct: 8,
          hpRegenPerSec: 2
        }
      }
    ]
  },
  {
    id: 'forjador',
    name: 'Maestro Forjador',
    desc: 'Recolección acelerada, minería, tala experta y golpes críticos con herramientas.',
    icon: '⚒️',
    color: '#d98a2b',
    skills: [
      {
        id: 'golpe_veta',
        masteryId: 'forjador',
        tier: 1,
        reqLevel: 1,
        reqSkillId: null,
        name: 'Golpe de Veta',
        desc: 'Impacto preciso sobre rocas o árboles que multiplica el daño de recolección y el botín extra.',
        icon: '⛏️',
        type: 'active',
        maxRank: 3,
        energyCost: 10,
        cooldownSec: 6,
        effects: {
          gatherDmgMult: 1.6,
          bonusDropPct: 15
        }
      },
      {
        id: 'brazos_hefesto',
        masteryId: 'forjador',
        tier: 2,
        reqLevel: 3,
        reqSkillId: 'golpe_veta',
        name: 'Brazos de Hefesto',
        desc: 'Reduce el costo de maná al talar y picar, y mejora la velocidad y crítico de herramientas por rango.',
        icon: '🪓',
        type: 'passive',
        maxRank: 3,
        energyCost: 0,
        cooldownSec: 0,
        effects: {
          gatherManaReducePct: 18,
          gatherSpeedPct: 12,
          toolCritPct: 6
        }
      },
      {
        id: 'pulso_fragua',
        masteryId: 'forjador',
        tier: 3,
        reqLevel: 5,
        reqSkillId: 'brazos_hefesto',
        name: 'Pulso de Fragua',
        desc: 'Descarga un golpe resonante que impacta todos los nodos de recursos cercanos al instante.',
        icon: '⚒️',
        type: 'active',
        maxRank: 3,
        energyCost: 22,
        cooldownSec: 15,
        effects: {
          gatherDmgMult: 2.0,
          radius: 4.0
        }
      },
      {
        id: 'ojo_artesano',
        masteryId: 'forjador',
        tier: 4,
        reqLevel: 8,
        reqSkillId: 'pulso_fragua',
        name: 'Ojo del Artesano',
        desc: 'Otorga probabilidad de duplicar materiales recolectados y potencia el crítico de herramientas.',
        icon: '✨',
        type: 'passive',
        maxRank: 3,
        energyCost: 0,
        cooldownSec: 0,
        effects: {
          doubleDropPct: 10,
          toolCritDmgPct: 25
        }
      }
    ]
  },
  {
    id: 'mercader',
    name: 'Estratego Mercader',
    desc: 'Riqueza en dracmas, ventajas comerciales, movilidad ágil y gestión superior de energía.',
    icon: '🪙',
    color: '#2e9e6b',
    skills: [
      {
        id: 'paso_hermes',
        masteryId: 'mercader',
        tier: 1,
        reqLevel: 1,
        reqSkillId: null,
        name: 'Paso de Hermes',
        desc: 'Impulso veloz que aumenta la velocidad de movimiento para esquivar o recorrer el mapa rápido.',
        icon: '🪽',
        type: 'active',
        maxRank: 3,
        energyCost: 12,
        cooldownSec: 9,
        effects: {
          moveSpeedPct: 18,
          durationSec: 4
        }
      },
      {
        id: 'bolsa_dracmas',
        masteryId: 'mercader',
        tier: 2,
        reqLevel: 3,
        reqSkillId: 'paso_hermes',
        name: 'Bolsa de Dracmas',
        desc: 'Aumenta el oro obtenido de enemigos y mejora los precios de venta en el ágora por rango.',
        icon: '🪙',
        type: 'passive',
        maxRank: 3,
        energyCost: 0,
        cooldownSec: 0,
        effects: {
          goldPct: 10,
          sellPricePct: 5
        }
      },
      {
        id: 'marca_botin',
        masteryId: 'mercader',
        tier: 3,
        reqLevel: 5,
        reqSkillId: 'bolsa_dracmas',
        name: 'Marca de Botín',
        desc: 'Marca a los enemigos cercanos para que reciban más daño y suelten dracmas adicionales.',
        icon: '⚖️',
        type: 'active',
        maxRank: 3,
        energyCost: 18,
        cooldownSec: 14,
        effects: {
          enemyVulnPct: 15,
          bonusGoldPct: 25,
          durationSec: 8
        }
      },
      {
        id: 'vigor_mercante',
        masteryId: 'mercader',
        tier: 4,
        reqLevel: 8,
        reqSkillId: 'marca_botin',
        name: 'Vigor Mercante',
        desc: 'Aumenta la energía máxima, su regeneración y la velocidad base de desplazamiento por rango.',
        icon: '⚡',
        type: 'passive',
        maxRank: 3,
        energyCost: 0,
        cooldownSec: 0,
        effects: {
          maxEnergyBonus: 20,
          energyRegenPct: 12,
          moveSpeedPct: 4
        }
      }
    ]
  }
];

// Índices internos para búsqueda rápida O(1)
const MASTERIES_BY_ID = new Map();
const SKILLS_BY_ID = new Map();

for (const mastery of MASTERIES_DATA) {
  MASTERIES_BY_ID.set(mastery.id, mastery);
  for (const skill of mastery.skills) {
    SKILLS_BY_ID.set(skill.id, skill);
  }
}

/**
 * Devuelve el objeto de maestría según su id, o null si no existe.
 * @param {string} masteryId
 * @returns {object|null}
 */
export function getMasteryById(masteryId) {
  return MASTERIES_BY_ID.get(masteryId) || null;
}

/**
 * Devuelve el objeto de habilidad según su id, o null si no existe.
 * @param {string} skillId
 * @returns {object|null}
 */
export function getSkillById(skillId) {
  return SKILLS_BY_ID.get(skillId) || null;
}