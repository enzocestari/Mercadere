import {
  GameData,
  state,
  getIslandConstructions,
  getCargoUsed,
  getMaxCargo,
  hasMaterials
} from '../core/state.js';
import { refuge } from '../systems/refuge.js';
import { building } from '../systems/building.js';
import { iconHTML } from './icons.js';

function renderCostChips(materials, gold) {
  const chips = [
    `<span class="mat-chip ${state.gold >= gold ? 'ok' : 'missing'}">${iconHTML('gold_coin', 14)} ${gold}</span>`
  ];
  for (const m of materials) {
    const item = GameData.itemMap[m.id];
    const have = state.inventory[m.id] || 0;
    chips.push(
      `<span class="mat-chip ${have >= m.qty ? 'ok' : 'missing'}">${iconHTML(item?.iconKey || 'roble', 14)} ${item?.name || m.id}: ${have}/${m.qty}</span>`
    );
  }
  return `<div class="mat-list">${chips.join('')}</div>`;
}

export function renderChestModal(ui, titleEl, tabsEl, bodyEl) {
  const ctx = ui.modalContext || {};
  const islandId = ctx.islandId || state.currentIslandId;
  const placed = getIslandConstructions(islandId);
  const c = placed.find((x) => x.uid === ctx.uid);

  if (!c) {
    titleEl.textContent = 'Baúl de Almacenamiento';
    bodyEl.innerHTML = `<div class="card"><div class="card-sub">Este baúl ya no está disponible.</div></div>`;
    return;
  }

  const def = GameData.buildingMap.storage_chest;
  const lv = c.level || 1;
  const lvName = def.levelNames?.[lv - 1] || def.name;
  const cap = refuge.getChestCapacity(c);
  const chestItems = refuge.getChestItems(c.uid);
  const chestEntries = Object.entries(chestItems).filter(([, q]) => q > 0);
  const usedSlots = chestEntries.length;
  const bagEntries = Object.entries(state.inventory).filter(([, q]) => q > 0);

  titleEl.textContent = `${lvName} — ${usedSlots}/${cap} casillas`;

  if (!ui.chestTransferMode) ui.chestTransferMode = 'one';

  const modeBar = document.createElement('div');
  modeBar.className = 'card highlight-card';
  modeBar.innerHTML = `
    <div>
      <div class="card-title">${iconHTML('storage_chest', 18)} Almacén Privado (estilo MU)</div>
      <div class="card-sub">Toca cualquier casilla para transferir al instante sin ocupar tu bodega de viaje.</div>
    </div>
    <div style="display:flex;gap:6px;align-items:center">
      <button class="btn ${ui.chestTransferMode === 'one' ? 'btn-gold' : 'btn-ghost'} btn-sm" id="ch-mode-1">Transferir ×1</button>
      <button class="btn ${ui.chestTransferMode === 'all' ? 'btn-gold' : 'btn-ghost'} btn-sm" id="ch-mode-all">Transferir Todo</button>
    </div>
  `;
  bodyEl.appendChild(modeBar);

  // Split 2 columnas oscuras estilo MU Online: Baúl (izquierda) | Mochila de viaje (derecha)
  const split = document.createElement('div');
  split.className = 'workbench-split';

  // ---- BAÚL ----
  const chestCol = document.createElement('div');
  chestCol.className = 'forge-table-panel';
  const chestSlotCells = [];
  for (let i = 0; i < cap; i++) {
    const entry = chestEntries[i];
    if (entry) {
      const [id, qty] = entry;
      const item = GameData.itemMap[id];
      chestSlotCells.push(`
        <button class="rpg-slot rarity-${item?.rarity || 'common'}" data-chest-withdraw="${id}" title="${item?.name || id} — Toca para retirar">
          ${iconHTML(item?.iconKey || 'roble', 34)}
          <span class="slot-qty">×${qty}</span>
        </button>
      `);
    } else {
      chestSlotCells.push(`<div class="rpg-slot empty-slot" style="opacity:0.45;pointer-events:none"></div>`);
    }
  }
  chestCol.innerHTML = `
    <div class="section-heading">
      <span>Baúl (${usedSlots}/${cap} casillas)</span>
      <span class="tag tag-gold">${'★'.repeat(lv)} Nv.${lv}</span>
    </div>
    <div class="slot-grid">${chestSlotCells.join('')}</div>
  `;

  // ---- MOCHILA DE VIAJE ----
  const bagCol = document.createElement('div');
  bagCol.className = 'recipe-book-panel';
  const bagHtml = bagEntries.length === 0
    ? '<div class="card-sub" style="grid-column:1/-1;padding:8px">Tu mochila de viaje está vacía.</div>'
    : bagEntries.map(([id, qty]) => {
        const item = GameData.itemMap[id];
        if (!item) return '';
        return `
          <button class="rpg-slot rarity-${item.rarity || 'common'}" data-chest-deposit="${id}" title="${item.name} — Toca para depositar">
            ${iconHTML(item.iconKey, 34)}
            <span class="slot-qty">×${qty}</span>
          </button>
        `;
      }).join('');

  bagCol.innerHTML = `
    <div class="section-heading">
      <span>Tu Bodega de Viaje</span>
      <span class="tag tag-aegean">${getCargoUsed()}/${getMaxCargo()}</span>
    </div>
    <div class="slot-grid">${bagHtml}</div>
  `;

  split.appendChild(chestCol);
  split.appendChild(bagCol);
  bodyEl.appendChild(split);

  // Gestión: Mejorar / Recoger (solo si está vacío)
  const canUpgrade = lv < (def.maxLevel || 1);
  const upCost = canUpgrade ? building.getUpgradeCost(c) : null;
  const canAffordUp = upCost && state.gold >= upCost.gold && hasMaterials(upCost.materials);
  const isEmpty = usedSlots === 0;

  const mgmtCard = document.createElement('div');
  mgmtCard.className = 'card';
  mgmtCard.innerHTML = `
    <div class="card-info">
      <div>
        <div class="card-title">Gestión del Baúl</div>
        <div class="card-sub">${canUpgrade ? 'Mejorar a Cofre de Hierro (30 casillas base + bonos de Cámara del Tesoro):' : 'Nivel máximo alcanzado.'}</div>
        ${upCost ? renderCostChips(upCost.materials, upCost.gold) : ''}
      </div>
    </div>
    <div class="card-actions">
      ${canUpgrade ? `<button class="btn btn-gold btn-sm" id="ch-upgrade" ${canAffordUp ? '' : 'disabled'}>Mejorar</button>` : ''}
      <button class="btn btn-danger btn-sm" id="ch-demolish" ${isEmpty ? '' : 'disabled'} title="${isEmpty ? 'Recoger baúl vacío' : 'Vacía el baúl antes de recogerlo'}">
        ${isEmpty ? 'Recoger' : 'Vacía para recoger'}
      </button>
    </div>
  `;
  bodyEl.appendChild(mgmtCard);

  // Events
  modeBar.querySelector('#ch-mode-1').onclick = () => {
    ui.chestTransferMode = 'one';
    ui.renderModal();
  };
  modeBar.querySelector('#ch-mode-all').onclick = () => {
    ui.chestTransferMode = 'all';
    ui.renderModal();
  };

  chestCol.querySelectorAll('[data-chest-withdraw]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.chestWithdraw;
      const qty = ui.chestTransferMode === 'all' ? (chestItems[id] || 1) : 1;
      const res = refuge.withdrawFromChest(c.uid, id, qty);
      if (!res.ok) ui.toast(res.reason);
      ui.refreshHUD();
      ui.renderModal();
    };
  });

  bagCol.querySelectorAll('[data-chest-deposit]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.chestDeposit;
      const qty = ui.chestTransferMode === 'all' ? (state.inventory[id] || 1) : 1;
      const res = refuge.depositToChest(c.uid, c, id, qty);
      if (!res.ok) ui.toast(res.reason);
      ui.refreshHUD();
      ui.renderModal();
    };
  });

  const upBtn = mgmtCard.querySelector('#ch-upgrade');
  if (upBtn) {
    upBtn.onclick = () => {
      const res = building.upgradeConstruction(islandId, c.uid);
      if (res.ok) {
        ui.toast(`Baúl mejorado a Cofre de Hierro (Nv.${res.level}).`);
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  }

  const demBtn = mgmtCard.querySelector('#ch-demolish');
  if (demBtn && isEmpty) {
    demBtn.onclick = () => {
      if (!confirm('¿Recoger este baúl vacío y recuperar 50% de recursos?')) return;
      const res = building.demolishConstruction(islandId, c.uid);
      if (res.ok) {
        ui.closeModal();
        ui.toast('Baúl recogido.');
        ui.refreshHUD();
      }
    };
  }
}
