import { GameData, state, getIslandConstructions } from '../core/state.js';
import { building } from '../systems/building.js';
import { iconHTML } from './icons.js';
import { renderPhysicalUpgradeCard } from './modalStation.js';

function renderCostChips(materials, gold) {
  const chips = gold > 0
    ? [`<span class="mat-chip ${state.gold >= gold ? 'ok' : 'missing'}">${iconHTML('gold_coin', 14)} ${gold}</span>`]
    : [];
  for (const m of materials || []) {
    const item = GameData.itemMap[m.id];
    const have = state.inventory[m.id] || 0;
    chips.push(
      `<span class="mat-chip ${have >= m.qty ? 'ok' : 'missing'}">${iconHTML(item?.iconKey || 'roble', 14)} ${item?.name || m.id}: ${have}/${m.qty}</span>`
    );
  }
  return `<div class="mat-list">${chips.join('')}</div>`;
}

// Mesa de Construcción física: fabrica kits de edificios hacia Inventario > Edificios (sin mejoras globales)
export function renderBuildModal(ui, titleEl, tabsEl, bodyEl) {
  const isl = GameData.islandMap[state.currentIslandId];
  const ctx = ui.modalContext || {};
  const islandId = ctx.islandId || isl.id;
  const placedTable = ctx.uid ? getIslandConstructions(islandId).find((x) => x.uid === ctx.uid) : null;

  titleEl.textContent = `Mesa de Construcción — ${isl.name}`;

  const tabs = [
    { id: 'station', label: 'Estaciones', iconKey: 'workbench' },
    { id: 'unique', label: 'Edificios Únicos', iconKey: 'treasure_vault' },
    { id: 'catalog', label: 'Generales', iconKey: 'build_temple' }
  ];
  if (placedTable) {
    tabs.push({ id: 'upgrade', label: 'Mejorar Mesa', iconKey: 'market_stall' });
  }
  if (!tabs.some((t) => t.id === ui.buildTab)) ui.buildTab = 'station';

  for (const t of tabs) {
    const b = document.createElement('button');
    b.className = `tab-btn ${ui.buildTab === t.id ? 'active' : ''}`;
    b.innerHTML = `${iconHTML(t.iconKey, 16)} <span>${t.label}</span>`;
    b.onclick = () => {
      ui.buildTab = t.id;
      ui.renderModal();
    };
    tabsEl.appendChild(b);
  }

  if (ui.buildTab === 'upgrade' && placedTable) {
    renderPhysicalUpgradeCard(ui, islandId, placedTable, bodyEl, true);
    return;
  }

  const isUniqueTab = ui.buildTab === 'unique';
  const isStationTab = ui.buildTab === 'station';

  const banner = document.createElement('div');
  banner.className = 'card highlight-card';
  banner.innerHTML = `
    <div>
      <div class="card-title">${isUniqueTab ? 'Edificios Únicos del Refugio (Máx. 1 c/u)' : isStationTab ? 'Estaciones de Isla Refugio' : 'Obras Generales'}</div>
      <div class="card-sub">Los edificios fabricados aquí se guardan en <strong>Inventario → Edificios</strong> para plantarlos físicamente en tu Isla Refugio. Para mejorar un edificio ya colocado, acércate a él en el mapa.</div>
    </div>
    <button class="btn btn-primary btn-sm" id="bld-open-inv">Ver Inventario → Edificios</button>
  `;
  bodyEl.appendChild(banner);

  banner.querySelector('#bld-open-inv').onclick = () => {
    ui.charTab = 'hero';
    ui.bagFilter = 'building';
    ui.openModal('character');
  };

  const list = GameData.buildings.filter((bDef) => {
    if (isStationTab) return bDef.category === 'station';
    if (isUniqueTab) return bDef.category === 'unique';
    return bDef.category !== 'station' && bDef.category !== 'unique';
  });

  for (const bDef of list) {
    const kitItem = GameData.items.find((i) => i.category === 'building' && i.buildingId === bDef.id);
    const alreadyUnique = bDef.unique && building.hasUniqueBuilt(bDef.id);
    const ownedKitQty = kitItem ? (state.inventory[kitItem.id] || 0) : 0;
    const canAfford = building.canAfford(bDef.id);
    const canCraftKit = !alreadyUnique && canAfford;

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${iconHTML(bDef.iconKey, 36)}</div>
        <div>
          <div class="card-title">
            ${bDef.name}
            ${alreadyUnique ? '<span class="tag tag-up">Ya construido</span>' : ''}
            ${ownedKitQty > 0 ? `<span class="tag tag-gold">En mochila ×${ownedKitQty}</span>` : ''}
          </div>
          <div class="card-sub">${bDef.desc}</div>
          ${renderCostChips(bDef.materials, bDef.goldCost)}
        </div>
      </div>
      <div class="card-actions">
        ${kitItem
          ? `<button class="btn btn-gold" data-craft-kit="${bDef.id}" ${canCraftKit ? '' : 'disabled'}>${alreadyUnique ? 'Construido' : 'Fabricar Kit'}</button>`
          : `<button class="btn btn-gold" data-place-direct="${bDef.id}" ${canCraftKit && building.canBuildHere(bDef.id, isl.id).ok ? '' : 'disabled'}>Colocar</button>`}
      </div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-craft-kit]').forEach((btn) => {
    btn.onclick = () => {
      const res = building.craftBuildingKit(btn.dataset.craftKit);
      if (res.ok) {
        ui.toast(`Fabricado: ${res.kitItem.name} (guardado en Inventario → Edificios).`);
        ui.refreshHUD();
        ui.renderModal();
      } else {
        ui.toast(res.reason);
      }
    };
  });

  bodyEl.querySelectorAll('[data-place-direct]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.placeDirect;
      ui.closeModal();
      building.startBuildMode(id, ui.world);
    };
  });
}
