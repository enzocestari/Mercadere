// ============================================================================
// Mercadere — Inventario de Edificios (Cuadrícula limpia + Baúl en mano)
// ============================================================================

import { state, getGridUsedCells, getGridTotalCells } from '../core/state.js';
import { building } from '../systems/building.js';
import { audio } from '../core/audio.js';
import { iconHTML } from './icons.js';
import { renderTetrisGrid, hideTQTooltip } from './modalCharacter.js';

export function renderBuildingsInventoryModal(ui, titleEl, tabsEl, bodyEl) {
  hideTQTooltip();
  tabsEl.innerHTML = '';
  titleEl.textContent = 'Edificios';

  const entries = state.buildingsGrid || [];
  const usedCells = getGridUsedCells('buildingsGrid');
  const totalCells = getGridTotalCells();
  const carried = state.carriedChest;

  const panel = document.createElement('section');
  panel.className = 'tq1-bag-panel tq1-buildings-panel';
  panel.setAttribute('aria-label', 'Inventario de Edificios');

  const carriedHtml = carried
    ? `
      <div class="carried-chest-bar">
        <div class="carried-chest-info">
          ${iconHTML('storage_chest', 20)}
          <span>Baúl Nv.${carried.level || 1} <small>(en mano)</small></span>
        </div>
        <button type="button" class="btn btn-gold btn-sm" id="btn-place-carried-chest">Colocar</button>
      </div>
    `
    : '';

  panel.innerHTML = `
    ${carriedHtml}
    <div class="tq1-buildings-grid-wrap">
      <div id="tq1-buildings-grid-host"></div>
    </div>
    <div class="tq1-bag-footer">
      <span class="tq1-cap-txt">Edificios ${usedCells}/${totalCells}</span>
    </div>
  `;

  bodyEl.appendChild(panel);

  panel.querySelector('#btn-place-carried-chest')?.addEventListener('click', () => {
    ui.closeModal();
    building.startPlacementFromCarriedChest(ui.world);
  });

  const gridHost = panel.querySelector('#tq1-buildings-grid-host');

  const handleSelectBuilding = (entry) => {
    hideTQTooltip();
    if (!entry || entry.kind !== 'item') return;
    if (state.currentIslandId !== 'isla_refugio') {
      audio.playError();
      ui.toast('Solo se puede colocar en tu Isla Privada.');
      return;
    }
    ui.closeModal();
    building.startPlacementFromInventory(entry.id, ui.world);
  };

  renderTetrisGrid(gridHost, ui, {
    gridKey: 'buildingsGrid',
    entries,
    allowDrag: false,
    onItemClick: handleSelectBuilding,
    onItemRightClick: handleSelectBuilding
  });
}
