// src/ui/modalMasteries.js
// Interfaz modal del Árbol de Maestrías (con regla de Maestría Exclusiva)

import {
  state,
  getSkillRank,
  canLearnSkill,
  learnSkill,
  saveGame
} from '../core/state.js';
import {
  MASTERIES_DATA,
  getMasteryById,
  getSkillById
} from '../data/masteries.js';

const OVERLAY_ID = 'masteries-modal-overlay';

const EFFECT_META = {
  dmgMult: { label: 'Daño de habilidad', format: (v) => `${Math.round(v * 100)}%` },
  rangeBonus: { label: 'Alcance extra', format: (v) => `+${trimNum(v)}m` },
  atkBonus: { label: 'Ataque físico', format: (v) => `+${trimNum(v)}` },
  critPct: { label: 'Prob. crítica', format: (v) => `+${trimNum(v)}%` },
  radius: { label: 'Radio de área', format: (v) => `${trimNum(v)}m` },
  critDmgPct: { label: 'Daño crítico', format: (v) => `+${trimNum(v)}%` },
  atkSpeedPct: { label: 'Velocidad de ataque', format: (v) => `+${trimNum(v)}%` },
  stunSec: { label: 'Aturdimiento', format: (v) => `${trimNum(v)}s` },
  defBonus: { label: 'Defensa física', format: (v) => `+${trimNum(v)}` },
  maxHpBonus: { label: 'Salud máxima', format: (v) => `+${trimNum(v)}` },
  dmgReducePct: { label: 'Reducción de daño', format: (v) => `-${trimNum(v)}%` },
  durationSec: { label: 'Duración', format: (v) => `${trimNum(v)}s` },
  blockPct: { label: 'Prob. de bloqueo', format: (v) => `+${trimNum(v)}%` },
  hpRegenPerSec: { label: 'Regen. de vida', format: (v) => `+${trimNum(v)}/s` },
  gatherDmgMult: { label: 'Poder de recolección', format: (v) => `${Math.round(v * 100)}%` },
  bonusDropPct: { label: 'Botín adicional', format: (v) => `+${trimNum(v)}%` },
  gatherManaReducePct: { label: 'Ahorro maná tala/mina', format: (v) => `-${trimNum(v)}%` },
  gatherSpeedPct: { label: 'Vel. minería y tala', format: (v) => `+${trimNum(v)}%` },
  toolCritPct: { label: 'Crítico herramientas', format: (v) => `+${trimNum(v)}%` },
  doubleDropPct: { label: 'Doble recurso', format: (v) => `+${trimNum(v)}%` },
  toolCritDmgPct: { label: 'Daño crít. herramientas', format: (v) => `+${trimNum(v)}%` },
  moveSpeedPct: { label: 'Vel. de movimiento', format: (v) => `+${trimNum(v)}%` },
  goldPct: { label: 'Oro de enemigos', format: (v) => `+${trimNum(v)}%` },
  sellPricePct: { label: 'Precio de venta', format: (v) => `+${trimNum(v)}%` },
  enemyVulnPct: { label: 'Daño recibido enemigo', format: (v) => `+${trimNum(v)}%` },
  bonusGoldPct: { label: 'Dracmas extra', format: (v) => `+${trimNum(v)}%` },
  maxEnergyBonus: { label: 'Energía máxima', format: (v) => `+${trimNum(v)}` },
  energyRegenPct: { label: 'Regen. de energía', format: (v) => `+${trimNum(v)}%` }
};

let activeMasteryId = MASTERIES_DATA[0]?.id || 'hoplita';
let selectedSkillId = MASTERIES_DATA[0]?.skills?.[0]?.id || null;
let onChangeCallback = null;
let keydownBound = false;

function trimNum(value) {
  return Number.isInteger(value) ? String(value) : Number(value.toFixed(1)).toString();
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function ensureEquippedSlots() {
  if (!Array.isArray(state.equippedSkills) || state.equippedSkills.length !== 4) {
    const prev = Array.isArray(state.equippedSkills) ? state.equippedSkills : [];
    state.equippedSkills = [prev[0] || null, prev[1] || null, prev[2] || null, prev[3] || null];
  }
  return state.equippedSkills;
}

function getMasteryProgress(mastery) {
  let spent = 0;
  let max = 0;
  for (const skill of mastery.skills) {
    spent += getSkillRank(skill.id);
    max += skill.maxRank || 3;
  }
  return { spent, max };
}

function computeEffectAtRank(key, baseVal, rank, skillType) {
  if (rank <= 0) return null;
  if (skillType === 'passive') {
    return baseVal * rank;
  }
  if (key === 'dmgMult' || key === 'gatherDmgMult') {
    return 1 + (baseVal - 1) * rank;
  }
  if (key === 'radius') {
    return baseVal + (rank - 1) * 0.5;
  }
  if (key === 'durationSec') {
    return baseVal + (rank - 1) * 1;
  }
  if (key === 'stunSec') {
    return baseVal + (rank - 1) * 0.4;
  }
  return baseVal * rank;
}

function formatEffectValue(key, value) {
  if (value === null || value === undefined) return '—';
  const meta = EFFECT_META[key];
  if (meta) return meta.format(value);
  return trimNum(value);
}

function getEffectLabel(key) {
  return EFFECT_META[key]?.label || key;
}

function notifyChange() {
  if (typeof onChangeCallback === 'function') {
    onChangeCallback();
  }
}

function handleKeyDown(e) {
  if (e.key === 'Escape') {
    closeMasteriesModal();
  }
}

function ensureOverlayElement() {
  let overlay = document.getElementById(OVERLAY_ID);
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.className = 'mast-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Árbol de Maestrías');
    document.body.appendChild(overlay);

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        closeMasteriesModal();
      }
    });
  }
  return overlay;
}

function buildEffectsHTML(skill, currentRank) {
  const entries = Object.entries(skill.effects || {});
  if (entries.length === 0) {
    return '<div class="mast-effect-row"><span class="mast-effect-label">Sin efectos numéricos</span></div>';
  }

  const isMaxed = currentRank >= skill.maxRank;
  const nextRank = isMaxed ? null : currentRank + 1;

  return entries
    .map(([key, baseVal]) => {
      const curVal = computeEffectAtRank(key, baseVal, currentRank, skill.type);
      const nextVal = nextRank ? computeEffectAtRank(key, baseVal, nextRank, skill.type) : null;
      const curStr = formatEffectValue(key, curVal);
      const nextStr = formatEffectValue(key, nextVal);

      return `
        <div class="mast-effect-row">
          <span class="mast-effect-label">${escapeHtml(getEffectLabel(key))}</span>
          <span class="mast-effect-vals">
            <span class="mast-effect-cur">${escapeHtml(curStr)}</span>
            ${
              nextRank
                ? `<span class="mast-effect-arrow">➜</span><span class="mast-effect-next">${escapeHtml(nextStr)}</span>`
                : ''
            }
          </span>
        </div>
      `;
    })
    .join('');
}

function buildEquipSectionHTML(skill, currentRank) {
  if (skill.type !== 'active' || currentRank < 1) return '';
  const slots = ensureEquippedSlots();

  const buttonsHTML = slots
    .map((slotSkillId, idx) => {
      const isThisEquipped = slotSkillId === skill.id;
      const otherSkill = slotSkillId && !isThisEquipped ? getSkillById(slotSkillId) : null;
      const statusText = isThisEquipped
        ? 'Equipada ✓'
        : otherSkill
          ? `${otherSkill.icon} Ocupada`
          : 'Vacía';

      return `
        <button
          type="button"
          class="mast-slot-btn ${isThisEquipped ? 'mast-slot-btn--equipped' : ''}"
          data-mast-slot="${idx}"
        >
          <span class="mast-slot-num">Ranura ${idx + 1}</span>
          <span class="mast-slot-status">${escapeHtml(statusText)}</span>
        </button>
      `;
    })
    .join('');

  return `
    <div class="mast-equip-box">
      <p class="mast-equip-title">Equipar en barra del HUD</p>
      <div class="mast-equip-grid">${buttonsHTML}</div>
    </div>
  `;
}

function renderMasteriesModal() {
  const overlay = ensureOverlayElement();
  const mastery = getMasteryById(activeMasteryId) || MASTERIES_DATA[0];
  activeMasteryId = mastery.id;

  const sortedSkills = [...mastery.skills].sort((a, b) => a.tier - b.tier);
  let selectedSkill = sortedSkills.find((s) => s.id === selectedSkillId);
  if (!selectedSkill) {
    selectedSkill = sortedSkills[0];
    selectedSkillId = selectedSkill.id;
  }

  const skillPoints = Math.max(0, Number(state.skillPoints) || 0);
  const equippedSlots = ensureEquippedSlots();
  const chosenMastery = state.chosenMastery || null;
  const isCurrentMasteryLocked = Boolean(chosenMastery && chosenMastery !== mastery.id);

  // Pestañas de las 4 maestrías
  const tabsHTML = MASTERIES_DATA.map((m) => {
    const progress = getMasteryProgress(m);
    const isActive = m.id === mastery.id;
    const isChosen = Boolean(chosenMastery && chosenMastery === m.id);
    const isLocked = Boolean(chosenMastery && chosenMastery !== m.id);

    const tabClasses = [
      'mast-tab',
      isActive ? 'mast-tab--active' : '',
      isChosen ? 'mast-tab--chosen' : '',
      isLocked ? 'locked' : ''
    ]
      .filter(Boolean)
      .join(' ');

    return `
      <button
        type="button"
        class="${tabClasses}"
        style="--mast-tab-color: ${escapeHtml(m.color)};"
        data-mast-tab="${escapeHtml(m.id)}"
      >
        <span class="mast-tab-icon">${isLocked ? '🔒' : escapeHtml(m.icon)}</span>
        <span class="mast-tab-info">
          <span class="mast-tab-name">${escapeHtml(m.name)}</span>
          <span class="mast-tab-meta">
            <span class="mast-tab-count">${progress.spent}/${progress.max}</span>
            ${isChosen ? '<span class="mast-tab-chosen-tag">ELEGIDA</span>' : ''}
          </span>
        </span>
      </button>
    `;
  }).join('');

  // Árbol vertical de 4 Tiers
  const treeHTML = sortedSkills
    .map((skill, idx) => {
      const rank = getSkillRank(skill.id);
      const isSelected = skill.id === selectedSkill.id;
      const isMaxed = rank >= skill.maxRank;
      const isLearned = rank > 0;
      const meetsLevel = (state.level || 1) >= skill.reqLevel;
      const meetsPrev = !skill.reqSkillId || getSkillRank(skill.reqSkillId) >= 1;
      const isLocked = isCurrentMasteryLocked || (!isLearned && (!meetsLevel || !meetsPrev));

      const equippedIdx =
        skill.type === 'active' ? equippedSlots.indexOf(skill.id) : -1;

      const connectorHTML =
        idx > 0
          ? `<div class="mast-connector ${
              getSkillRank(sortedSkills[idx - 1].id) >= 1 ? 'mast-connector--lit' : ''
            }"></div>`
          : '';

      const nodeClasses = [
        'mast-node',
        isSelected ? 'mast-node--selected' : '',
        isLearned ? 'mast-node--learned' : '',
        isMaxed ? 'mast-node--maxed' : '',
        isLocked ? 'mast-node--locked' : ''
      ]
        .filter(Boolean)
        .join(' ');

      const typeClass =
        skill.type === 'active' ? 'mast-type-tag--active' : 'mast-type-tag--passive';
      const typeLabel = skill.type === 'active' ? 'ACTIVA' : 'PASIVA';

      return `
        ${connectorHTML}
        <button type="button" class="${nodeClasses}" data-mast-skill="${escapeHtml(skill.id)}">
          <span class="mast-node-icon">${escapeHtml(skill.icon)}</span>
          <span class="mast-node-main">
            <span class="mast-node-name">${escapeHtml(skill.name)}</span>
            <span class="mast-node-meta">
              <span class="mast-type-tag ${typeClass}">${typeLabel}</span>
              <span class="mast-node-req ${meetsLevel ? 'mast-node-req--met' : ''}">
                Tier ${skill.tier} · Nv.${skill.reqLevel}
              </span>
            </span>
          </span>
          <span class="mast-node-right">
            <span class="mast-node-rank">${rank}/${skill.maxRank}</span>
            ${
              equippedIdx !== -1
                ? `<span class="mast-node-hud-tag">HUD ${equippedIdx + 1}</span>`
                : ''
            }
          </span>
        </button>
      `;
    })
    .join('');

  // Inspector de la habilidad seleccionada
  const selRank = getSkillRank(selectedSkill.id);
  const selMaxed = selRank >= selectedSkill.maxRank;
  const learnCheck = canLearnSkill(selectedSkill.id);

  let actionLabel = 'Aprender (1 pt)';
  if (selMaxed) {
    actionLabel = `Rango Máximo (${selRank}/${selectedSkill.maxRank})`;
  } else if (selRank > 0) {
    actionLabel = `Mejorar a Nv.${selRank + 1} (1 pt)`;
  }

  const selTypeClass =
    selectedSkill.type === 'active' ? 'mast-type-tag--active' : 'mast-type-tag--passive';
  const selTypeLabel = selectedSkill.type === 'active' ? 'ACTIVA' : 'PASIVA';

  const costsHTML =
    selectedSkill.type === 'active'
      ? `
        <div class="mast-insp-costs">
          <span class="mast-cost-pill">⚡ Energía: ${selectedSkill.energyCost}</span>
          <span class="mast-cost-pill">⏱️ Enfriamiento: ${selectedSkill.cooldownSec}s</span>
        </div>
      `
      : `
        <div class="mast-insp-costs">
          <span class="mast-cost-pill">✦ Efecto pasivo permanente</span>
        </div>
      `;

  const exclusiveWarningHTML = !chosenMastery
    ? `<p class="mast-exclusive-warn">⚠ Al aprender tu primera habilidad, quedarás especializado en esta Maestría y las demás se bloquearán.</p>`
    : '';

  overlay.innerHTML = `
    <div class="mast-modal" style="--mast-accent: ${escapeHtml(mastery.color)};">
      <header class="mast-header">
        <div class="mast-header-left">
          <h2 class="mast-title">MAESTRÍAS</h2>
          <span class="mast-level-pill">Nv. ${state.level || 1}</span>
        </div>
        <div class="mast-header-right">
          <span class="mast-points-badge ${skillPoints > 0 ? 'mast-points-badge--has' : ''}">
            ✦ Puntos: ${skillPoints}
          </span>
          <button type="button" class="mast-close-btn" data-mast-close aria-label="Cerrar">✕</button>
        </div>
      </header>

      <nav class="mast-tabs" aria-label="Ramas de maestría">
        ${tabsHTML}
      </nav>

      <div class="mast-body">
        <section class="mast-tree-col" aria-label="Árbol de habilidades">
          <p class="mast-branch-desc">${escapeHtml(mastery.desc)}</p>
          <div class="mast-tree-list">
            ${treeHTML}
          </div>
        </section>

        <section class="mast-inspector-col" aria-label="Detalle de habilidad">
          <div class="mast-insp-top">
            <div class="mast-insp-hero">
              <div class="mast-insp-icon">${escapeHtml(selectedSkill.icon)}</div>
              <div class="mast-insp-titles">
                <h3 class="mast-insp-name">${escapeHtml(selectedSkill.name)}</h3>
                <div class="mast-insp-badges">
                  <span class="mast-type-tag ${selTypeClass}">${selTypeLabel}</span>
                  <span class="mast-insp-rank-pill">Rango ${selRank}/${selectedSkill.maxRank}</span>
                  <span class="mast-insp-rank-pill">Req. Nv.${selectedSkill.reqLevel}</span>
                </div>
              </div>
            </div>

            <p class="mast-insp-desc">${escapeHtml(selectedSkill.desc)}</p>
            ${costsHTML}

            <div class="mast-insp-effects">
              <p class="mast-effects-title">
                ${
                  selMaxed
                    ? 'Bonificaciones actuales (Máximo)'
                    : selRank === 0
                      ? 'Efectos al aprender (Rango 1)'
                      : `Efectos: Rango ${selRank} ➜ Rango ${selRank + 1}`
                }
              </p>
              <div class="mast-effects-list">
                ${buildEffectsHTML(selectedSkill, selRank)}
              </div>
            </div>
          </div>

          <div class="mast-insp-footer">
            ${exclusiveWarningHTML}
            <button
              type="button"
              class="mast-learn-btn ${selMaxed ? 'mast-learn-btn--maxed' : ''}"
              data-mast-learn="${escapeHtml(selectedSkill.id)}"
              ${learnCheck.ok ? '' : 'disabled'}
            >
              ${escapeHtml(actionLabel)}
            </button>
            ${
              !learnCheck.ok && !selMaxed
                ? `<p class="mast-lock-reason">${escapeHtml(learnCheck.reason)}</p>`
                : ''
            }
            ${buildEquipSectionHTML(selectedSkill, selRank)}
          </div>
        </section>
      </div>
    </div>
  `;

  bindModalEvents(overlay, selectedSkill);
}

function bindModalEvents(overlay, selectedSkill) {
  const closeBtn = overlay.querySelector('[data-mast-close]');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => closeMasteriesModal());
  }

  overlay.querySelectorAll('[data-mast-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMasteryId = btn.getAttribute('data-mast-tab');
      const nextMastery = getMasteryById(nextMasteryId);
      if (!nextMastery) return;
      activeMasteryId = nextMastery.id;
      const firstSkill = [...nextMastery.skills].sort((a, b) => a.tier - b.tier)[0];
      selectedSkillId = firstSkill ? firstSkill.id : null;
      renderMasteriesModal();
    });
  });

  overlay.querySelectorAll('[data-mast-skill]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const skillId = btn.getAttribute('data-mast-skill');
      if (!skillId) return;
      selectedSkillId = skillId;
      renderMasteriesModal();
    });
  });

  const learnBtn = overlay.querySelector('[data-mast-learn]');
  if (learnBtn) {
    learnBtn.addEventListener('click', () => {
      const skillId = learnBtn.getAttribute('data-mast-learn');
      if (!skillId) return;
      const res = learnSkill(skillId);
      if (res.ok) {
        notifyChange();
        renderMasteriesModal();
      }
    });
  }

  overlay.querySelectorAll('[data-mast-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slotIndex = Number(btn.getAttribute('data-mast-slot'));
      if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex > 3) return;
      const slots = ensureEquippedSlots();

      if (slots[slotIndex] === selectedSkill.id) {
        slots[slotIndex] = null;
      } else {
        const existingIdx = slots.indexOf(selectedSkill.id);
        if (existingIdx !== -1) {
          slots[existingIdx] = null;
        }
        slots[slotIndex] = selectedSkill.id;
      }

      saveGame();
      notifyChange();
      renderMasteriesModal();
    });
  });
}

/**
 * Abre el modal del Árbol de Maestrías.
 * @param {Function} [onChange] Callback opcional ejecutado al aprender o equipar habilidades.
 */
export function openMasteriesModal(onChange) {
  onChangeCallback = typeof onChange === 'function' ? onChange : null;

  if (state.chosenMastery && getMasteryById(state.chosenMastery)) {
    activeMasteryId = state.chosenMastery;
  }

  const overlay = ensureOverlayElement();
  renderMasteriesModal();
  overlay.classList.add('mast-overlay--open');

  if (!keydownBound) {
    window.addEventListener('keydown', handleKeyDown);
    keydownBound = true;
  }
}

/**
 * Cierra el modal del Árbol de Maestrías.
 */
export function closeMasteriesModal() {
  const overlay = document.getElementById(OVERLAY_ID);
  if (overlay) {
    overlay.classList.remove('mast-overlay--open');
  }
  if (keydownBound) {
    window.removeEventListener('keydown', handleKeyDown);
    keydownBound = false;
  }
}