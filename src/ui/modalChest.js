// ============================================================================
// Mercadere — Modal de Baúl Físico (Caja Portátil ↔ Mochila 12×5)
// - Solo muestra objetos que están en tu inventario (nunca equipo ya puesto).
// - Si el baúl está vacío, permite recogerlo intacto al Inventario de Herramientas.
// ============================================================================

import {
  GameData,
  state,
  getIslandConstructions,
  getGridUsedCells,
  getGridTotalCells
} from '../core/state.js';
import { GEAR_SLOT_META } from '../systems/inventoryGrid.js';
import { refuge } from '../systems/refuge.js';
import { building } from '../systems/building.js';
import { iconHTML } from './icons.js';
import { renderPhysicalUpgradeCard } from './modalStation.js';

function getBagStorableGear() {
  const out = [];
  for (const entry of state.bagGrid || []) {
    if (!GEAR_SLOT_META[entry.kind]) continue;
    const meta = refuge.getGearSlotMeta(entry.kind);
    const obj = meta?.dict?.[entry.id];
    if (!obj) continue;
    out.push({ uid: entry.uid, kind: entry.kind, id: entry.id, item: obj, short: meta.short });
  }
  return out;
}

export function renderChestModal(ui, titleEl, tabsEl, bodyEl) {
  tabsEl.innerHTML = '';
  const ctx = ui.modalContext || {};
  const islandId = ctx.islandId || state.currentIslandId;
  const placed = getIslandConstructions(islandId);
  const c = placed.find((x) => x.uid === ctx.uid);

  if (!c) {
    titleEl.textContent = 'Baúl de Madera';
    bodyEl.innerHTML = `<div class="card"><div class="card-sub">Este baúl ya no está disponible.</div></div>`;
    return;
  }

  const def = GameData.buildingMap.storage_chest;
  const lv = c.level || 1;
  const lvName = def.levelNames?.[lv - 1] || def.name;
  const cap = refuge.getChestCapacity(c);
  const chestItems = refuge.getChestItems(c.uid);
  const chestGear = refuge.getChestGear(c.uid);
  const chestItemEntries = Object.entries(chestItems).filter(([, q]) => q > 0);
  const usedSlots = chestGear.length + chestItemEntries.length;
  const bagEntries = Object.entries(state.inventory).filter(([, q]) => q > 0);
  const bagGear = getBagStorableGear();
  const isEmpty = usedSlots === 0;

  titleEl.textContent = `${lvName} — ${usedSlots}/${cap} casillas`;

  if (!ui.chestTransferMode) ui.chestTransferMode = 'one';

  const modeBar = document.createElement('div');
  modeBar.className = 'card highlight-card';
  modeBar.innerHTML = `
    <div>
      <div class="card-title">${iconHTML('storage_chest', 18)} Baúl ↔ Inventario</div>
      <div class="card-sub">Toca cualquier objeto para moverlo. Lo que llevas equipado en tu personaje no aparece aquí.</div>
    </div>
    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
      <button class="btn ${ui.chestTransferMode === 'one' ? 'btn-gold' : 'btn-ghost'} btn-sm" id="ch-mode-1">Mover ×1</button>
      <button class="btn ${ui.chestTransferMode === 'all' ? 'btn-gold' : 'btn-ghost'} btn-sm" id="ch-mode-all">Mover Todo</button>
      <button class="btn ${isEmpty ? 'btn-primary' : 'btn-ghost'} btn-sm" id="ch-pickup-box" ${isEmpty ? '' : 'disabled'} title="${isEmpty ? 'Guardar este baúl vacío en tu Inventario de Herramientas' : 'Vacía el baúl primero para poder recogerlo'}">
        ${isEmpty ? 'Recoger Baúl → Herramientas' : 'Vacía el baúl para recogerlo'}
      </button>
    </div>
  `;
  bodyEl.appendChild(modeBar);

  // Split 2 paneles: Baúl (izquierda) ↔ Inventario del jugador (derecha)
  const split = document.createElement('div');
  split.className = 'workbench-split';

  // ---- BAÚL ----
  const chestCol = document.createElement('div');
  chestCol.className = 'forge-table-panel';
  const chestSlotCells = [];

  for (const g of chestGear) {
    const meta = refuge.getGearSlotMeta(g.kind);
    const obj = meta?.dict?.[g.id];
    if (!obj) continue;
    chestSlotCells.push(`
      <button class="rpg-slot rarity-${obj.rarity || 'common'}" data-chest-gear-withdraw="${g.kind}:${g.id}" title="${obj.name} — Toca para pasar a tu inventario">
        <span class="slot-badge-top" style="color:#f5d27a">${meta.short}</span>
        ${iconHTML(obj.iconKey, 34)}
      </button>
    `);
  }

  for (const [id, qty] of chestItemEntries) {
    const item = GameData.itemMap[id];
    chestSlotCells.push(`
      <button class="rpg-slot rarity-${item?.rarity || 'common'}" data-chest-withdraw="${id}" title="${item?.name || id} — Toca para pasar a tu inventario">
        ${iconHTML(item?.iconKey || 'roble', 34)}
        <span class="slot-qty">×${qty}</span>
      </button>
    `);
  }

  while (chestSlotCells.length < cap) {
    chestSlotCells.push(`<div class="rpg-slot empty-slot" style="opacity:0.45;pointer-events:none"></div>`);
  }

  chestCol.innerHTML = `
    <div class="section-heading">
      <span>Baúl (${usedSlots}/${cap})</span>
      <span class="tag tag-gold">${'★'.repeat(lv)} Nv.${lv}</span>
    </div>
    <div class="slot-grid">${chestSlotCells.join('')}</div>
  `;

  // ---- INVENTARIO DEL JUGADOR (SOLO LO QUE ESTÁ EN LA MOCHILA, NUNCA LO EQUIPADO) ----
  const bagCol = document.createElement('div');
  bagCol.className = 'recipe-book-panel';

  const bagGearCells = bagGear.map((g) => `
    <button class="rpg-slot rarity-${g.item.rarity || 'common'}" data-chest-gear-deposit="${g.kind}:${g.id}:${g.uid}" title="${g.item.name} — Toca para guardar en el baúl">
      <span class="slot-badge-top" style="color:#f5d27a">${g.short}</span>
      ${iconHTML(g.item.iconKey, 34)}
    </button>
  `);

  const bagItemCells = bagEntries.map(([id, qty]) => {
    const item = GameData.itemMap[id];
    if (!item) return '';
    return `
      <button class="rpg-slot rarity-${item.rarity || 'common'}" data-chest-deposit="${id}" title="${item.name} — Toca para guardar en el baúl">
        ${iconHTML(item.iconKey, 34)}
        <span class="slot-qty">×${qty}</span>
      </button>
    `;
  });

  const bagCombined = [...bagGearCells, ...bagItemCells].filter(Boolean);
  const bagHtml =
    bagCombined.length === 0
      ? '<div class="card-sub" style="grid-column:1/-1;padding:8px">Tu inventario está vacío.</div>'
      : bagCombined.join('');

  bagCol.innerHTML = `
    <div class="section-heading">
      <span>Tu Inventario</span>
      <span class="tag tag-aegean">Celdas ${getGridUsedCells()}/${getGridTotalCells()}</span>
    </div>
    <div class="slot-grid">${bagHtml}</div>
  `;

  split.appendChild(chestCol);
  split.appendChild(bagCol);
  bodyEl.appendChild(split);

  // Gestión física: Mejora por depósito de materiales
  renderPhysicalUpgradeCard(ui, islandId, c, bodyEl, false, '');

  // Events
  modeBar.querySelector('#ch-mode-1').onclick = () => {
    ui.chestTransferMode = 'one';
    ui.renderModal();
  };
  modeBar.querySelector('#ch-mode-all').onclick = () => {
    ui.chestTransferMode = 'all';
    ui.renderModal();
  };

  const pickupBtn = modeBar.querySelector('#ch-pickup-box');
  if (pickupBtn && isEmpty) {
    pickupBtn.onclick = () => {
      const res = building.pickupStationToInventory(islandId, c.uid);
      if (res.ok) {
        ui.closeModal();
        ui.toast('Baúl recogido y guardado en tu Inventario de Herramientas.');
        ui.refreshHUD();
      } else {
        ui.toast(res.reason || 'No se pudo recoger el baúl.');
      }
    };
  }

  chestCol.querySelectorAll('[data-chest-gear-withdraw]').forEach((btn) => {
    btn.onclick = () => {
      const [kind, id] = btn.dataset.chestGearWithdraw.split(':');
      const res = refuge.withdrawGearFromChest(c.uid, kind, id);
      if (res.ok) {
        ui.toast(`Retiraste ${res.item?.name || id} a tu inventario.`);
      } else {
        ui.toast(res.reason);
      }
      ui.refreshHUD();
      ui.renderModal();
    };
  });

  bagCol.querySelectorAll('[data-chest-gear-deposit]').forEach((btn) => {
    btn.onclick = () => {
      const [kind, id, entryUid] = btn.dataset.chestGearDeposit.split(':');
      const res = refuge.depositGearToChest(c.uid, c, kind, id, entryUid);
      if (res.ok) {
        ui.toast(`Guardaste ${res.item?.name || id} en el baúl.`);
      } else {
        ui.toast(res.reason);
      }
      ui.refreshHUD();
      ui.renderModal();
    };
  });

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
}
