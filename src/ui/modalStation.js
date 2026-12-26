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

function getActiveBonusSummary(c, def) {
  const lv = c.level || 1;
  switch (c.type) {
    case 'workbench':
      return `Desbloquea recetas de forja hasta Nivel ${lv} (${def.levelNames?.[lv - 1] || def.name}).`;
    case 'refuge_house':
      return `Descanso gratuito (100% HP/Energía) y +${lv * 20} Energía máxima permanente.`;
    case 'healing_shrine':
      return `+${lv * 25} HP máximo global y regeneración pasiva acelerada en tu Isla Refugio.`;
    case 'alchemy_tower':
      return `${lv * 15}% de probabilidad de obtener +1 poción extra gratis al alquimizar.`;
    case 'private_shipyard':
      return `-${lv * 15}% en costo de oro y tiempo de viaje en barco.`;
    case 'treasure_vault':
      return `+${lv * 5}% en precio de venta global y +${lv * 6} casillas extra en cada baúl.`;
    case 'hephaestus_anvil':
      return `+${lv * 12}% bono de crafteo/Obra Maestra y -${lv * 10}% costo en oro al forjar.`;
    default:
      return def.desc;
  }
}

export function renderStationModal(ui, titleEl, tabsEl, bodyEl) {
  const ctx = ui.modalContext || {};
  const islandId = ctx.islandId || state.currentIslandId;
  const placed = getIslandConstructions(islandId);
  const c = placed.find((x) => x.uid === ctx.uid);

  if (!c) {
    titleEl.textContent = 'Estructura';
    bodyEl.innerHTML = `<div class="card"><div class="card-sub">Esta estructura ya no existe.</div></div>`;
    return;
  }

  const def = GameData.buildingMap[c.type];
  const lv = c.level || 1;
  const lvName = def.levelNames?.[lv - 1] || def.name;
  const canUpgrade = lv < (def.maxLevel || 1);
  const upCost = canUpgrade ? building.getUpgradeCost(c) : null;
  const canAffordUp = upCost && state.gold >= upCost.gold && hasMaterials(upCost.materials);

  titleEl.textContent = `${lvName} (Nv.${lv})`;

  const heroCard = document.createElement('div');
  heroCard.className = 'card highlight-card';
  heroCard.innerHTML = `
    <div class="card-info">
      <div class="card-ico">${iconHTML(def.iconKey, 42)}</div>
      <div>
        <div class="card-title">
          ${lvName}
          <span class="tag tag-gold">${'★'.repeat(lv)} Nv.${lv}/${def.maxLevel || 1}</span>
          ${def.unique ? '<span class="tag tag-aegean">Edificio Único</span>' : ''}
        </div>
        <div class="card-sub" style="margin-top:4px"><strong>Bono activo:</strong> ${getActiveBonusSummary(c, def)}</div>
      </div>
    </div>
  `;
  bodyEl.appendChild(heroCard);

  // Acciones directas según tipo de estación
  const actionsCard = document.createElement('div');
  actionsCard.className = 'card';
  actionsCard.style.flexWrap = 'wrap';
  actionsCard.style.gap = '8px';

  const quickButtons = [];
  if (c.type === 'refuge_house') {
    quickButtons.push(`<button class="btn btn-success" id="st-rest">Descansar Gratis (100% HP/EN · Día +1)</button>`);
  } else if (c.type === 'workbench' || c.type === 'artisan_forge' || c.type === 'hephaestus_anvil') {
    quickButtons.push(`<button class="btn btn-primary" id="st-open-craft">Abrir Mesa de Crafteo</button>`);
  } else if (c.type === 'alchemy_tower') {
    quickButtons.push(`<button class="btn btn-success" id="st-open-alchemy">Abrir Alquimia</button>`);
  } else if (c.type === 'private_shipyard') {
    quickButtons.push(`<button class="btn btn-primary" id="st-open-map">Abrir Carta Náutica</button>`);
  } else if (c.type === 'market_stall') {
    quickButtons.push(`<button class="btn btn-primary" id="st-open-market">Abrir Mercado</button>`);
  }

  if (quickButtons.length > 0) {
    actionsCard.innerHTML = quickButtons.join('');
    bodyEl.appendChild(actionsCard);
  }

  // Tarjeta de Mejora y Recoger/Demoler
  const upgradeCard = document.createElement('div');
  upgradeCard.className = 'card';
  const nextLvName = def.levelNames?.[lv] ? ` (${def.levelNames[lv]})` : '';
  upgradeCard.innerHTML = `
    <div class="card-info">
      <div>
        <div class="card-title">${canUpgrade ? `Mejorar a Nivel ${lv + 1}${nextLvName}` : 'Nivel Máximo Alcanzado'}</div>
        <div class="card-sub">${canUpgrade ? 'Aumenta permanentemente los bonos de esta estructura:' : 'Esta obra está en su máximo esplendor.'}</div>
        ${upCost ? renderCostChips(upCost.materials, upCost.gold) : ''}
      </div>
    </div>
    <div class="card-actions">
      ${canUpgrade ? `<button class="btn btn-gold" id="st-upgrade" ${canAffordUp ? '' : 'disabled'}>Mejorar</button>` : ''}
      <button class="btn btn-danger btn-sm" id="st-demolish">Recoger / Demoler</button>
    </div>
  `;
  bodyEl.appendChild(upgradeCard);

  // Wire events
  const restBtn = actionsCard.querySelector('#st-rest');
  if (restBtn) {
    restBtn.onclick = () => {
      ui.restAtRefuge();
      ui.renderModal();
    };
  }
  const craftBtn = actionsCard.querySelector('#st-open-craft');
  if (craftBtn) craftBtn.onclick = () => ui.openModal({ type: 'craft', tab: 'workbench' });

  const alchBtn = actionsCard.querySelector('#st-open-alchemy');
  if (alchBtn) alchBtn.onclick = () => ui.openModal({ type: 'craft', tab: 'alchemy' });

  const mapBtn = actionsCard.querySelector('#st-open-map');
  if (mapBtn) mapBtn.onclick = () => ui.openModal('map');

  const mkBtn = actionsCard.querySelector('#st-open-market');
  if (mkBtn) mkBtn.onclick = () => ui.openModal('market');

  const upBtn = upgradeCard.querySelector('#st-upgrade');
  if (upBtn) {
    upBtn.onclick = () => {
      const res = building.upgradeConstruction(islandId, c.uid);
      if (res.ok) {
        ui.toast(`${def.levelNames?.[res.level - 1] || res.name} mejorado a Nivel ${res.level}!`);
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  }

  upgradeCard.querySelector('#st-demolish').onclick = () => {
    if (!confirm(`¿Recoger/demoler ${lvName} y recuperar 50% de materiales?`)) return;
    const res = building.demolishConstruction(islandId, c.uid);
    if (res.ok) {
      ui.closeModal();
      ui.toast(`${lvName} recogido (50% de recursos reembolsados).`);
      ui.refreshHUD();
    }
  };
}
