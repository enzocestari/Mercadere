import {
  GameData,
  state,
  getIslandConstructions,
  getCargoUsed,
  getMaxCargo
} from '../core/state.js';
import { refuge } from '../systems/refuge.js';
import { iconHTML } from './icons.js';
import { renderPhysicalUpgradeCard } from './modalStation.js';

function getOwnedStorableGear() {
  const out = [];
  const kinds = ['helmet', 'armor', 'gauntlets', 'legs', 'boots', 'shield', 'weapon'];
  for (const kind of kinds) {
    const meta = refuge.getGearSlotMeta(kind);
    if (!meta) continue;
    for (const id of state[meta.unlock] || []) {
      if (!id || id === 'none' || id === 'tunica_viajero') continue;
      const obj = meta.dict?.[id];
      if (!obj) continue;
      const equipped =
        kind === 'weapon'
          ? state.equipment.weapon === id && state.equipment.activeHand === 'weapon'
          : state.equipment[kind] === id;
      out.push({ kind, id, item: obj, short: meta.short, equipped });
    }
  }
  return out;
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
  const chestGear = refuge.getChestGear(c.uid);
  const chestItemEntries = Object.entries(chestItems).filter(([, q]) => q > 0);
  const usedSlots = chestGear.length + chestItemEntries.length;
  const bagEntries = Object.entries(state.inventory).filter(([, q]) => q > 0);
  const ownedGear = getOwnedStorableGear();

  titleEl.textContent = `${lvName} — ${usedSlots}/${cap} casillas`;

  if (!ui.chestTransferMode) ui.chestTransferMode = 'one';

  const modeBar = document.createElement('div');
  modeBar.className = 'card highlight-card';
  modeBar.innerHTML = `
    <div>
      <div class="card-title">${iconHTML('storage_chest', 18)} Baúl ↔ Mochila</div>
      <div class="card-sub">Toca cualquier ítem o pieza de equipo para moverlo entre el baúl y tu mochila.</div>
    </div>
    <div style="display:flex;gap:6px;align-items:center">
      <button class="btn ${ui.chestTransferMode === 'one' ? 'btn-gold' : 'btn-ghost'} btn-sm" id="ch-mode-1">Mover ×1</button>
      <button class="btn ${ui.chestTransferMode === 'all' ? 'btn-gold' : 'btn-ghost'} btn-sm" id="ch-mode-all">Mover Todo</button>
    </div>
  `;
  bodyEl.appendChild(modeBar);

  // Split 2 paneles limpios: Baúl (izquierda) ↔ Mochila del jugador (derecha)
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
      <button class="rpg-slot rarity-${obj.rarity || 'common'}" data-chest-gear-withdraw="${g.kind}:${g.id}" title="${obj.name} — Toca para retirar a tu equipo">
        <span class="slot-badge-top" style="color:#f5d27a">${meta.short}</span>
        ${iconHTML(obj.iconKey, 34)}
      </button>
    `);
  }

  for (const [id, qty] of chestItemEntries) {
    const item = GameData.itemMap[id];
    chestSlotCells.push(`
      <button class="rpg-slot rarity-${item?.rarity || 'common'}" data-chest-withdraw="${id}" title="${item?.name || id} — Toca para sacar a tu mochila">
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

  // ---- MOCHILA Y EQUIPO DEL JUGADOR ----
  const bagCol = document.createElement('div');
  bagCol.className = 'recipe-book-panel';

  const bagGearCells = ownedGear.map((g) => `
    <button class="rpg-slot rarity-${g.item.rarity || 'common'}" data-chest-gear-deposit="${g.kind}:${g.id}" title="${g.item.name} — Toca para guardar en el baúl">
      <span class="slot-badge-top" style="color:${g.equipped ? '#4ade80' : '#f5d27a'}">${g.equipped ? 'ON' : g.short}</span>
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
      ? '<div class="card-sub" style="grid-column:1/-1;padding:8px">Tu mochila está vacía.</div>'
      : bagCombined.join('');

  bagCol.innerHTML = `
    <div class="section-heading">
      <span>Mochila del Jugador</span>
      <span class="tag tag-aegean">${getCargoUsed()}/${getMaxCargo()}</span>
    </div>
    <div class="slot-grid">${bagHtml}</div>
  `;

  split.appendChild(chestCol);
  split.appendChild(bagCol);
  bodyEl.appendChild(split);

  // Gestión física: Mejora por depósito de materiales / Recoger (solo si no es fijo y está vacío)
  const isEmpty = usedSlots === 0;
  renderPhysicalUpgradeCard(ui, islandId, c, bodyEl, !c.fixed, isEmpty ? '' : 'Vacía para recoger');

  // Events
  modeBar.querySelector('#ch-mode-1').onclick = () => {
    ui.chestTransferMode = 'one';
    ui.renderModal();
  };
  modeBar.querySelector('#ch-mode-all').onclick = () => {
    ui.chestTransferMode = 'all';
    ui.renderModal();
  };

  chestCol.querySelectorAll('[data-chest-gear-withdraw]').forEach((btn) => {
    btn.onclick = () => {
      const [kind, id] = btn.dataset.chestGearWithdraw.split(':');
      const res = refuge.withdrawGearFromChest(c.uid, kind, id);
      if (res.ok) {
        ui.toast(`Retiraste ${res.item?.name || id} (disponible en Héroe → Equipo).`);
      } else {
        ui.toast(res.reason);
      }
      ui.refreshHUD();
      ui.renderModal();
    };
  });

  bagCol.querySelectorAll('[data-chest-gear-deposit]').forEach((btn) => {
    btn.onclick = () => {
      const [kind, id] = btn.dataset.chestGearDeposit.split(':');
      const res = refuge.depositGearToChest(c.uid, c, kind, id);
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
