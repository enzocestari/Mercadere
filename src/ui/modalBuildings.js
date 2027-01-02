// ============================================================================
// Mercadere — Inventario de Edificios (Cuadrícula 12×5 limpia)
// ============================================================================

import { state, getGridUsedCells, getGridTotalCells } from '../core/state.js';
import { findFreeSlot, getUnlockedGridCells } from '../systems/inventoryGrid.js';
import { building } from '../systems/building.js';
import { renderTetrisGrid, showTQTooltip, hideTQTooltip } from './modalCharacter.js';

export function renderBuildingsInventoryModal(ui, titleEl, tabsEl, bodyEl) {
  hideTQTooltip();
  tabsEl.innerHTML = '';
  titleEl.textContent = 'Edificios';

  const baseEntries = (state.buildingsGrid || []).map((e) => ({ ...e }));
  const carried = state.carriedChest;
  const entries = [...baseEntries];

  if (carried) {
    const spot = findFreeSlot(entries, 1, 1, null, getUnlockedGridCells(state));
    if (spot) {
      entries.unshift({
        uid: 'carried_chest_entry',
        kind: 'carried_chest',
        id: 'storage_chest',
        level: Math.max(1, Number(carried.level) || 1),
        x: spot.x,
        y: spot.y,
        w: 1,
        h: 1,
        qty: 1,
        carriedChest: carried
      });
    }
  }

  const usedCells = getGridUsedCells('buildingsGrid') + (carried ? 1 : 0);
  const totalCells = getGridTotalCells();

  const panel = document.createElement('section');
  panel.className = 'tq1-bag-panel tq1-buildings-panel';
  panel.setAttribute('aria-label', 'Inventario de Edificios');

  panel.innerHTML = `
    <div class="tq1-buildings-grid-wrap">
      <div id="tq1-buildings-grid-host"></div>
    </div>
    <div class="tq1-bag-footer">
      <span class="tq1-cap-txt">Edificios ${usedCells}/${totalCells}</span>
    </div>
  `;

  bodyEl.appendChild(panel);

  const gridHost = panel.querySelector('#tq1-buildings-grid-host');

  const startPlaceBuilding = (entry) => {
    hideTQTooltip();
    if (!entry) return;
    if (entry.kind === 'carried_chest') {
      if (building.startPlacementFromCarriedChest(ui.world)) {
        ui.closeModal();
      }
      return;
    }
    if (entry.kind === 'item') {
      if (building.startPlacementFromInventory(entry.id, ui.world)) {
        ui.closeModal();
      }
    }
  };

  let lastPinnedUid = null;

  const handleSelectBuilding = (entry, meta, ev) => {
    if (!entry || !meta) return;
    if (lastPinnedUid === entry.uid) {
      hideTQTooltip();
      lastPinnedUid = null;
      return;
    }
    lastPinnedUid = entry.uid;
    const rect = ev?.currentTarget?.getBoundingClientRect?.();
    const cx = ev?.clientX || (rect ? rect.left + rect.width * 0.5 : window.innerWidth * 0.5);
    const cy = ev?.clientY || (rect ? rect.top + rect.height * 0.5 : window.innerHeight * 0.5);
    showTQTooltip(
      ui,
      {
        source: 'grid',
        slot: null,
        entry,
        itemDef: meta.def,
        rarity: meta.rarity,
        name: meta.name,
        desc: meta.desc,
        sellPrice: 0,
        w: entry.w,
        h: entry.h,
        qty: entry.qty
      },
      cx,
      cy,
      true,
      ev?.currentTarget || null
    );
  };

  renderTetrisGrid(gridHost, ui, {
    gridKey: 'buildingsGrid',
    entries,
    allowDrag: false,
    onItemClick: handleSelectBuilding,
    onItemRightClick: startPlaceBuilding
  });

  panel.addEventListener('pointerdown', (e) => {
    if (lastPinnedUid && !e.target.closest('#tq-tooltip') && !e.target.closest('.tq1-item')) {
      hideTQTooltip();
      lastPinnedUid = null;
    }
  });
}
