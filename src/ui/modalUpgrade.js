// ============================================================================
// Mercadere — Ventana MEJORAR (Mesa de Engarce de Gemas + Inventario Real)
// Integrada directamente con WEAPON_GEMS, state.weaponGems, bagGrid y removeItem().
// ============================================================================
import {
  GameData,
  WEAPON_GEMS,
  state,
  removeItem,
  getGearUpgradeLevel,
  saveGame
} from '../core/state.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { iconHTML } from './icons.js';
import { heroPreview3D } from '../render/heroPreview3d.js';

function getUpgradeableWeapons() {
  const ids = new Set();

  if (state.equipment?.weapon && state.equipment.weapon !== 'none') {
    ids.add(state.equipment.weapon);
  }
  for (const wId of state.unlockedWeapons || []) {
    if (wId && wId !== 'none') ids.add(wId);
  }
  for (const entry of state.bagGrid || []) {
    if (entry && entry.kind === 'weapon' && entry.id && entry.id !== 'none') {
      ids.add(entry.id);
    }
  }

  const list = [];
  for (const wId of ids) {
    const w = GameData.weapons?.[wId];
    if (!w || w.id === 'none') continue;
    const lv = getGearUpgradeLevel('weapon', wId);
    const currentGemId = state.weaponGems?.[wId] || null;
    const isEquipped = state.equipment?.weapon === wId;

    list.push({
      id: wId,
      name: `${w.name}${lv > 1 ? ` +${lv - 1}` : ''}`,
      iconKey: w.iconKey || 'slot_weapon',
      rarity: w.rarity || 'common',
      atk: (w.atk || 0) + (lv - 1) * 5,
      isEquipped,
      currentGem: currentGemId ? WEAPON_GEMS[currentGemId] || null : null
    });
  }
  return list;
}

function showUpgradeToast(shellEl, text, iconKey) {
  const toast = document.createElement('div');
  toast.className = 'fab-toast';
  toast.innerHTML = `
    <span class="fab-toast-ico">${iconHTML(iconKey, 18)}</span>
    <span class="fab-toast-txt">${text}</span>
  `;
  shellEl.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  setTimeout(() => {
    toast.classList.remove('is-visible');
    setTimeout(() => toast.remove(), 240);
  }, 2200);
}

export function renderUpgradeModal(ui, titleEl, tabsEl, bodyEl) {
  titleEl.textContent = 'Mejorar Objeto — Engarce de Gemas';

  const weapons = getUpgradeableWeapons();
  const gemDefs = Object.values(WEAPON_GEMS);

  if (!ui.upgradeState) {
    ui.upgradeState = {
      weaponId: null,
      gemId: null,
      invTab: 'objects'
    };
  }
  const us = ui.upgradeState;

  if (us.weaponId && !weapons.some((w) => w.id === us.weaponId)) {
    us.weaponId = null;
  }
  if (us.gemId && (state.inventory?.[us.gemId] || 0) <= 0) {
    us.gemId = null;
  }

  const activeWeapon = weapons.find((w) => w.id === us.weaponId) || null;
  const activeGem = us.gemId ? WEAPON_GEMS[us.gemId] || null : null;
  const activeGemOwned = us.gemId ? Math.max(0, state.inventory?.[us.gemId] || 0) : 0;
  const sameGemAlready = Boolean(
    activeWeapon?.currentGem && activeGem && activeWeapon.currentGem.id === activeGem.id
  );
  const canApply = Boolean(activeWeapon && activeGem && activeGemOwned >= 1 && !sameGemAlready);

  const ownedGemsCount = gemDefs.reduce(
    (acc, g) => acc + ((state.inventory?.[g.id] || 0) > 0 ? 1 : 0),
    0
  );

  let invCardsHtml = '';
  if (us.invTab === 'objects') {
    invCardsHtml =
      weapons.length === 0
        ? '<div class="fab-empty">No tenés armas en tu inventario ni equipadas para mejorar.</div>'
        : weapons
            .map((w) => {
              const isSel = us.weaponId === w.id;
              return `
                <button
                  type="button"
                  class="upg-inv-card ${isSel ? 'is-selected' : ''}"
                  data-upg-weapon="${w.id}"
                  title="${w.name} (tocar para colocar)"
                >
                  <span class="fab-slot has-item">${iconHTML(w.iconKey, 28)}</span>
                  <div class="upg-inv-meta">
                    <strong>${w.name}</strong>
                    <small>${w.isEquipped ? 'Equipada · ' : ''}ATK ${w.atk}</small>
                    ${w.currentGem ? `<small style="color:${w.currentGem.color}">♦ ${w.currentGem.name}</small>` : ''}
                  </div>
                </button>
              `;
            })
            .join('');
  } else {
    invCardsHtml = gemDefs
      .map((g) => {
        const qty = Math.max(0, state.inventory?.[g.id] || 0);
        const isSel = us.gemId === g.id;
        return `
          <button
            type="button"
            class="upg-inv-card ${isSel ? 'is-selected' : ''} ${qty === 0 ? 'is-exhausted' : ''}"
            data-upg-gem="${g.id}"
            ${qty === 0 ? 'disabled' : ''}
            title="${g.name} (${g.bonusLabel})"
          >
            <span class="fab-slot has-item" style="border-color:${g.color}">
              ${iconHTML(g.id, 26)}
              <span class="fab-slot-qty">×${qty}</span>
            </span>
            <div class="upg-inv-meta">
              <strong style="color:${g.color}">${g.name}</strong>
              <small>${g.bonusLabel}</small>
            </div>
          </button>
        `;
      })
      .join('');
  }

  bodyEl.innerHTML = `
    <div class="fab-shell">
      <div class="upg-body">
        <!-- COLUMNA IZQUIERDA: MESA DE MEJORA RECUADRADA -->
        <section class="fab-panel" aria-label="Mesa de mejora">
          <div class="fab-panel-head">
            <span>MESA DE MEJORA</span>
            <button type="button" id="upg-clear-all" class="fab-mini-btn">Limpiar</button>
          </div>

          <div class="upg-bench-inner">
            <div class="upg-slots-frame">
              <div class="upg-slot-box">
                <span class="upg-slot-lbl">OBJETO</span>
                <button
                  type="button"
                  id="upg-slot-weapon"
                  class="fab-slot fab-result-slot ${activeWeapon ? `has-item rar-${activeWeapon.rarity}` : ''}"
                  title="${activeWeapon ? `${activeWeapon.name} (tocar para quitar)` : 'Elegí un objeto de tu Inventario'}"
                >
                  ${activeWeapon ? iconHTML(activeWeapon.iconKey, 34) : '<span class="fab-result-empty">⚔</span>'}
                </button>
                <div class="fab-result-name">${activeWeapon ? activeWeapon.name : 'Colocar objeto'}</div>
              </div>

              <span class="upg-plus">+</span>

              <div class="upg-slot-box">
                <span class="upg-slot-lbl">GEMA</span>
                <button
                  type="button"
                  id="upg-slot-gem"
                  class="fab-slot fab-result-slot ${activeGem ? 'has-item' : ''}"
                  style="${activeGem ? `border-color:${activeGem.color}` : ''}"
                  title="${activeGem ? `${activeGem.name} (tocar para quitar)` : 'Elegí una gema de tu Inventario'}"
                >
                  ${activeGem ? iconHTML(activeGem.id, 32) : '<span class="fab-result-empty">♦</span>'}
                </button>
                <div class="fab-result-name">${activeGem ? activeGem.name : 'Colocar gema'}</div>
              </div>

              <div class="fab-arrow ${canApply ? 'is-ready' : ''}" aria-hidden="true">
                <span class="fab-arrow-shaft"></span>
                <span class="fab-arrow-head">▶</span>
              </div>

              <div class="upg-slot-box">
                <span class="upg-slot-lbl">RESULTADO</span>
                <div
                  id="upg-result-slot"
                  class="fab-slot fab-result-slot ${activeWeapon && activeGem ? `has-item rar-${activeWeapon.rarity}` : ''}"
                  style="${activeGem ? `border-color:${activeGem.color}` : ''}"
                >
                  ${activeWeapon ? iconHTML(activeWeapon.iconKey, 34) : '<span class="fab-result-empty">?</span>'}
                </div>
                <div class="fab-result-name">
                  ${canApply ? 'Listo' : activeWeapon ? 'Falta gema' : '—'}
                </div>
              </div>
            </div>

            <div class="upg-info-box">
              <div class="upg-preview-title">
                ${activeWeapon ? activeWeapon.name : '1. Elegí un objeto de tu inventario'}
              </div>
              <div class="upg-preview-sub">
                ${
                  activeWeapon
                    ? activeWeapon.currentGem
                      ? `Gema actual: <strong style="color:${activeWeapon.currentGem.color}">${activeWeapon.currentGem.name}</strong> (${activeWeapon.currentGem.bonusLabel})`
                      : 'Sin gema engarzada. Seleccioná una gema de tu inventario para potenciar este objeto.'
                    : 'Tocá un arma en el panel de Inventario (derecha) y luego elegí una gema.'
                }
              </div>
              ${
                activeGem
                  ? `<div class="upg-preview-new" style="color:${activeGem.color}">Nuevo bono: ${activeGem.bonusLabel} (consume 1× ${activeGem.name})</div>`
                  : ''
              }
            </div>

            <button
              type="button"
              id="upg-apply-btn"
              class="fab-craft-btn ${canApply ? 'is-enabled' : ''}"
              ${canApply ? '' : 'disabled'}
            >
              ${
                sameGemAlready
                  ? 'GEMA YA ENGARZADA'
                  : canApply
                    ? 'MEJORAR CON GEMA'
                    : 'MEJORAR OBJETO'
              }
            </button>
          </div>
        </section>

        <!-- COLUMNA DERECHA: INVENTARIO PARA COLOCAR OBJETOS Y GEMAS -->
        <section class="fab-panel" aria-label="Inventario para mejorar">
          <div class="fab-panel-head">
            <span>TU INVENTARIO</span>
            <div class="upg-inv-tabs">
              <button
                type="button"
                class="rec-filter-btn ${us.invTab === 'objects' ? 'is-active' : ''}"
                data-upg-tab="objects"
              >
                Objetos (${weapons.length})
              </button>
              <button
                type="button"
                class="rec-filter-btn ${us.invTab === 'gems' ? 'is-active' : ''}"
                data-upg-tab="gems"
              >
                Gemas (${ownedGemsCount})
              </button>
            </div>
          </div>

          <div class="upg-inv-grid">
            ${invCardsHtml}
          </div>
        </section>
      </div>
    </div>
  `;

  // ---- EVENTOS ----
  bodyEl.querySelectorAll('[data-upg-tab]').forEach((btn) => {
    btn.onclick = () => {
      us.invTab = btn.dataset.upgTab;
      audio?.playPlant?.();
      ui.renderModal();
    };
  });

  bodyEl.querySelectorAll('[data-upg-weapon]').forEach((btn) => {
    btn.onclick = () => {
      us.weaponId = btn.dataset.upgWeapon;
      us.invTab = 'gems'; // Pasa automáticamente a Gemas para agilizar el engarce
      audio?.playPlant?.();
      ui.renderModal();
    };
  });

  bodyEl.querySelectorAll('[data-upg-gem]').forEach((btn) => {
    btn.onclick = () => {
      if (btn.disabled) return;
      us.gemId = btn.dataset.upgGem;
      audio?.playPlant?.();
      ui.renderModal();
    };
  });

  bodyEl.querySelector('#upg-slot-weapon')?.addEventListener('click', () => {
    if (!us.weaponId) {
      us.invTab = 'objects';
      ui.renderModal();
      return;
    }
    us.weaponId = null;
    audio?.playPlant?.();
    ui.renderModal();
  });

  bodyEl.querySelector('#upg-slot-gem')?.addEventListener('click', () => {
    if (!us.gemId) {
      us.invTab = 'gems';
      ui.renderModal();
      return;
    }
    us.gemId = null;
    audio?.playPlant?.();
    ui.renderModal();
  });

  bodyEl.querySelector('#upg-clear-all')?.addEventListener('click', () => {
    us.weaponId = null;
    us.gemId = null;
    audio?.playPlant?.();
    ui.renderModal();
  });

  bodyEl.querySelector('#upg-apply-btn')?.addEventListener('click', () => {
    if (!canApply || !activeWeapon || !activeGem) {
      audio?.playError?.();
      return;
    }
    if (!removeItem(activeGem.id, 1)) {
      audio?.playError?.();
      ui.toast('No tenés esa gema en tu inventario.');
      return;
    }

    if (!state.weaponGems) state.weaponGems = {};
    state.weaponGems[activeWeapon.id] = activeGem.id;
    saveGame();
    heroPreview3D?.syncEquipment?.();
    audio?.playUpgrade?.();
    bus.emit('state_changed');
    ui.refreshHUD();
    ui.renderModal();

    const resSlot = bodyEl.querySelector('#upg-result-slot');
    if (resSlot) {
      resSlot.classList.add('is-crafted-flash');
      setTimeout(() => resSlot.classList.remove('is-crafted-flash'), 550);
    }
    const shell = bodyEl.querySelector('.fab-shell');
    if (shell) {
      showUpgradeToast(
        shell,
        `${activeGem.name} engarzada en ${activeWeapon.name} (${activeGem.bonusLabel})`,
        activeGem.id
      );
    }
  });
}
