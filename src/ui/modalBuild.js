import { GameData, state, getIslandConstructions, hasMaterials } from '../core/state.js';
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

export function renderBuildModal(ui, titleEl, tabsEl, bodyEl) {
  const isl = GameData.islandMap[state.currentIslandId];
  titleEl.textContent = `Mesa del Arquitecto — ${isl.name}`;

  const placed = getIslandConstructions(isl.id);
  const tabs = [
    { id: 'catalog', label: 'Planos de Obra', iconKey: 'build_temple' },
    { id: 'placed', label: `Construidas aquí (${placed.length})`, iconKey: 'market_stall' }
  ];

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

  if (ui.buildTab === 'placed') {
    renderPlacedTab(ui, isl.id, placed, bodyEl);
    return;
  }

  const banner = document.createElement('div');
  banner.className = 'card highlight-card';
  banner.innerHTML = `
    <div>
      <div class="card-title">Arquitectura del Imperio</div>
      <div class="card-sub">Selecciona una estructura para posicionarla libremente sobre la isla. Cada obra potencia tu economía, crafteo o defensa.</div>
    </div>
  `;
  bodyEl.appendChild(banner);

  for (const bDef of GameData.buildings) {
    const canAfford = building.canAfford(bDef.id);
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${iconHTML(bDef.iconKey, 36)}</div>
        <div>
          <div class="card-title">${bDef.name} ${bDef.maxLevel > 1 ? `<span class="tag tag-tier">Hasta Nv.${bDef.maxLevel}</span>` : ''}</div>
          <div class="card-sub">${bDef.desc}</div>
          ${renderCostChips(bDef.materials, bDef.goldCost)}
        </div>
      </div>
      <div class="card-actions">
        <button class="btn btn-gold" data-place="${bDef.id}" ${canAfford ? '' : 'disabled'}>Colocar en mapa</button>
      </div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-place]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.place;
      ui.closeModal();
      building.startBuildMode(id, ui.world);
    };
  });
}

function renderPlacedTab(ui, islandId, placed, bodyEl) {
  if (placed.length === 0) {
    bodyEl.innerHTML = `<div class="card"><div class="card-sub">Aún no has levantado estructuras en esta isla. Abre <strong>Planos de Obra</strong> para construir tu primer edificio.</div></div>`;
    return;
  }

  for (const c of placed) {
    const def = GameData.buildingMap[c.type];
    if (!def) continue;
    const lv = c.level || 1;
    const canUpgrade = lv < (def.maxLevel || 1);
    const upCost = canUpgrade ? building.getUpgradeCost(c) : null;
    const canAffordUp = upCost && state.gold >= upCost.gold && hasMaterials(upCost.materials);
    const storedQty = Object.values(c.storedLoot || {}).reduce((s, v) => s + v, 0);

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${iconHTML(def.iconKey, 36)}</div>
        <div>
          <div class="card-title">${def.name} <span class="tag tag-gold">${'★'.repeat(lv)} Nv.${lv}</span></div>
          <div class="card-sub">${def.desc}</div>
          ${upCost ? renderCostChips(upCost.materials, upCost.gold) : '<div class="card-sub"><span class="tag tag-up">Nivel Máximo</span></div>'}
        </div>
      </div>
      <div class="card-actions">
        ${storedQty > 0 ? `<button class="btn btn-success btn-sm" data-collect="${c.uid}">Recoger (${storedQty})</button>` : ''}
        ${canUpgrade ? `<button class="btn btn-gold btn-sm" data-upgrade="${c.uid}" ${canAffordUp ? '' : 'disabled'}>Mejorar</button>` : ''}
        <button class="btn btn-danger btn-sm" data-demolish="${c.uid}">Demoler</button>
      </div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-collect]').forEach((btn) => {
    btn.onclick = () => {
      const c = placed.find((x) => x.uid === btn.dataset.collect);
      if (c) building.collectProduction(ui.world, c);
      ui.refreshHUD();
      ui.renderModal();
    };
  });

  bodyEl.querySelectorAll('[data-upgrade]').forEach((btn) => {
    btn.onclick = () => {
      const res = building.upgradeConstruction(islandId, btn.dataset.upgrade);
      if (res.ok) {
        ui.toast(`${res.name} mejorado a Nivel ${res.level}`);
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });

  bodyEl.querySelectorAll('[data-demolish]').forEach((btn) => {
    btn.onclick = () => {
      if (!confirm('¿Demoler esta estructura y recuperar 50% de recursos?')) return;
      building.demolishConstruction(islandId, btn.dataset.demolish);
      ui.toast('Estructura demolida (50% de materiales reembolsados).');
      ui.refreshHUD();
      ui.renderModal();
    };
  });
}
