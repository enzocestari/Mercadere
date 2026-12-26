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
    { id: 'station', label: 'Estaciones', iconKey: 'workbench' },
    { id: 'unique', label: 'Edificios Únicos', iconKey: 'treasure_vault' },
    { id: 'catalog', label: 'Generales', iconKey: 'build_temple' },
    { id: 'placed', label: `Mis Obras (${placed.length})`, iconKey: 'market_stall' }
  ];

  if (!tabs.some((t) => t.id === ui.buildTab)) {
    ui.buildTab = isl.isRefuge ? 'station' : 'station';
  }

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

  const isUniqueTab = ui.buildTab === 'unique';
  const isStationTab = ui.buildTab === 'station';

  const banner = document.createElement('div');
  banner.className = 'card highlight-card';
  banner.innerHTML = `
    <div>
      <div class="card-title">${isUniqueTab ? 'Edificios Únicos del Refugio (Máx. 1 c/u)' : isStationTab ? 'Estaciones Colocables (estilo Rust)' : 'Obras Generales'}</div>
      <div class="card-sub">
        ${
          isUniqueTab
            ? 'Cada edificio único otorga mejoras globales permanentes de Nv.1 a Nv.3 en tu Isla Refugio.'
            : isStationTab
              ? 'Fabrica y coloca Mesas de Trabajo, Hornos de Fundición, Baúles, Parcelas y tu Casa Personal desde cero.'
              : 'Estructuras comerciales, defensivas e iluminación para tus islas.'
        }
      </div>
    </div>
    ${!isl.isRefuge && (isUniqueTab || isStationTab) ? `<button class="btn btn-gold btn-sm" id="bld-go-refuge">Ir a Isla Refugio</button>` : ''}
  `;
  bodyEl.appendChild(banner);

  const goRefBtn = banner.querySelector('#bld-go-refuge');
  if (goRefBtn) {
    goRefBtn.onclick = () => {
      ui.closeModal();
      ui.travelInstant('isla_refugio');
    };
  }

  const list = GameData.buildings.filter((bDef) => {
    if (isStationTab) return bDef.category === 'station';
    if (isUniqueTab) return bDef.category === 'unique';
    return bDef.category !== 'station' && bDef.category !== 'unique';
  });

  for (const bDef of list) {
    const rule = building.canBuildHere(bDef.id, isl.id);
    const alreadyUnique = bDef.unique && building.hasUniqueBuilt(bDef.id);
    const canAfford = building.canAfford(bDef.id);
    const canPlace = rule.ok && canAfford;

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${iconHTML(bDef.iconKey, 36)}</div>
        <div>
          <div class="card-title">
            ${bDef.name}
            ${bDef.maxLevel > 1 ? `<span class="tag tag-tier">Hasta Nv.${bDef.maxLevel}</span>` : ''}
            ${alreadyUnique ? '<span class="tag tag-up">Ya construido</span>' : ''}
            ${!alreadyUnique && bDef.refugeOnly && !isl.isRefuge ? '<span class="tag tag-gold">Solo Isla Refugio</span>' : ''}
          </div>
          <div class="card-sub">${bDef.desc}</div>
          ${renderCostChips(bDef.materials, bDef.goldCost)}
        </div>
      </div>
      <div class="card-actions">
        <button class="btn btn-gold" data-place="${bDef.id}" ${canPlace ? '' : 'disabled'}>
          ${alreadyUnique ? 'Construido' : !rule.ok ? 'Requiere Refugio' : 'Colocar en mapa'}
        </button>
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
    bodyEl.innerHTML = `<div class="card"><div class="card-sub">Aún no has levantado estructuras en esta isla. Abre <strong>Estaciones</strong> o <strong>Edificios Únicos</strong> para construir desde cero.</div></div>`;
    return;
  }

  for (const c of placed) {
    const def = GameData.buildingMap[c.type];
    if (!def) continue;
    const lv = c.level || 1;
    const lvName = def.levelNames?.[lv - 1] || def.name;
    const canUpgrade = lv < (def.maxLevel || 1);
    const upCost = canUpgrade ? building.getUpgradeCost(c) : null;
    const canAffordUp = upCost && state.gold >= upCost.gold && hasMaterials(upCost.materials);
    const storedQty = Object.values(c.storedLoot || {}).reduce((s, v) => s + v, 0);

    const openAction =
      c.type === 'furnace' ? 'furnace' :
      c.type === 'storage_chest' ? 'chest' :
      !def.isFarmPlot ? 'station' : null;

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${iconHTML(def.iconKey, 36)}</div>
        <div>
          <div class="card-title">${lvName} <span class="tag tag-gold">${'★'.repeat(lv)} Nv.${lv}</span></div>
          <div class="card-sub">${def.desc}</div>
          ${upCost ? renderCostChips(upCost.materials, upCost.gold) : '<div class="card-sub"><span class="tag tag-up">Nivel Máximo</span></div>'}
        </div>
      </div>
      <div class="card-actions">
        ${openAction ? `<button class="btn btn-primary btn-sm" data-open-station="${openAction}" data-uid="${c.uid}">Abrir</button>` : ''}
        ${storedQty > 0 ? `<button class="btn btn-success btn-sm" data-collect="${c.uid}">Recoger (${storedQty})</button>` : ''}
        ${canUpgrade ? `<button class="btn btn-gold btn-sm" data-upgrade="${c.uid}" ${canAffordUp ? '' : 'disabled'}>Mejorar</button>` : ''}
        <button class="btn btn-danger btn-sm" data-demolish="${c.uid}">Demoler</button>
      </div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-open-station]').forEach((btn) => {
    btn.onclick = () => {
      ui.openModal({ type: btn.dataset.openStation, uid: btn.dataset.uid, islandId });
    };
  });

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
      if (!confirm('¿Recoger/demoler esta estructura y recuperar 50% de recursos?')) return;
      const res = building.demolishConstruction(islandId, btn.dataset.demolish);
      if (res.ok) {
        ui.toast('Estructura demolida (50% de materiales reembolsados).');
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });
}
