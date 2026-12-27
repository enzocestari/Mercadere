// ============================================================================
// Mercadere — Inventario de Edificios (Cuadrícula limpia idéntica al Inventario)
// - Muestra únicamente los edificios ya fabricados por el jugador.
// - Al tocar un edificio:
//   * En Isla Privada (isla_refugio): cierra y activa el modo colocación.
//   * En otra isla: muestra aviso breve de que solo se coloca en Isla Privada.
// ============================================================================

import { state, getGridUsedCells, getGridTotalCells } from '../core/state.js';
import { building } from '../systems/building.js';
import { audio } from '../core/audio.js';
import { renderTetrisGrid, hideTQTooltip } from './modalCharacter.js';

export function renderBuildingsInventoryModal(ui, titleEl, tabsEl, bodyEl) {
  hideTQTooltip();
  tabsEl.innerHTML = '';
  titleEl.textContent = 'Edificios';

  const entries = state.buildingsGrid || [];
  const usedCells = getGridUsedCells('buildingsGrid');
  const totalCells = getGridTotalCells();

  const panel = document.createElement('section');
  panel.className = 'tq1-bag-panel';
  panel.setAttribute('aria-label', 'Inventario de Edificios');
  panel.innerHTML = `
    <div id="tq1-buildings-grid-host"></div>
    <div class="tq1-bag-footer">
      <span class="tq1-cap-txt">Edificios ${usedCells}/${totalCells}</span>
      ${entries.length === 0 ? '<span class="tq1-cap-txt">Sin edificios fabricados</span>' : ''}
    </div>
  `;

  bodyEl.appendChild(panel);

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
