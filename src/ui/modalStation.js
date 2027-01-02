import { GameData, state, getIslandConstructions } from '../core/state.js';
import { building } from '../systems/building.js';
import { iconHTML } from './icons.js';

// Panel reutilizable de mejora física por depósito de materiales (solo muestra el siguiente nivel inmediato)
export function renderPhysicalUpgradeCard(ui, islandId, c, parentEl, allowDemolish = true, demolishDisabledReason = '') {
  const def = GameData.buildingMap[c.type];
  if (!def) return;
  const lv = c.level || 1;
  const lvName = def.levelNames?.[lv - 1] || def.name;
  const canUpgrade = lv < (def.maxLevel || 1);

  const card = document.createElement('div');
  card.className = 'card';
  card.style.flexDirection = 'column';
  card.style.alignItems = 'stretch';

  if (!canUpgrade) {
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <div>
          <div class="card-title">${lvName} <span class="tag tag-up">Nivel Máximo (Nv.${lv})</span></div>
          <div class="card-sub">Esta estructura alcanzó su máxima evolución.</div>
        </div>
        ${allowDemolish
          ? `<button class="btn btn-danger btn-sm" id="phys-demolish" ${demolishDisabledReason ? 'disabled' : ''} title="${demolishDisabledReason || 'Recoger estructura'}">${demolishDisabledReason || 'Recoger / Demoler'}</button>`
          : ''}
      </div>
    `;
  } else {
    const cost = building.getUpgradeCost(c);
    const prog = building.getUpgradeProgress(c);
    const ready = building.isUpgradeReady(c);
    const goldDep = prog.gold || 0;
    const goldNeed = Math.max(0, cost.gold - goldDep);

    const matRows = cost.materials.map((m) => {
      const it = GameData.itemMap[m.id];
      const dep = prog.mats[m.id] || 0;
      const need = Math.max(0, m.qty - dep);
      const have = state.inventory[m.id] || 0;
      const done = need <= 0;
      return `
        <div class="stat-line" style="padding:5px 0">
          <div style="display:flex;align-items:center;gap:6px">
            ${iconHTML(it?.iconKey || 'roble', 18)}
            <span><strong>${it?.name || m.id}</strong>: ${dep}/${m.qty}</span>
            ${done ? '<span class="tag tag-up">Listo</span>' : `<small style="color:var(--text-muted)">(Tienes ${have})</small>`}
          </div>
          ${done ? '' : `
            <div style="display:flex;gap:4px">
              <button class="btn btn-ghost btn-sm" data-dep-mat="${m.id}" data-dep-qty="1" ${have <= 0 ? 'disabled' : ''}>+1</button>
              <button class="btn btn-primary btn-sm" data-dep-mat="${m.id}" data-dep-qty="${need}" ${have <= 0 ? 'disabled' : ''}>Depositar</button>
            </div>
          `}
        </div>
      `;
    }).join('');

    const goldRow = cost.gold > 0 ? `
      <div class="stat-line" style="padding:5px 0">
        <div style="display:flex;align-items:center;gap:6px">
          ${iconHTML('gold_coin', 18)}
          <span><strong>Oro de obra</strong>: ${goldDep}/${cost.gold}</span>
          ${goldNeed <= 0 ? '<span class="tag tag-up">Listo</span>' : ''}
        </div>
        ${goldNeed <= 0 ? '' : `<button class="btn btn-gold btn-sm" id="phys-dep-gold" ${state.gold <= 0 ? 'disabled' : ''}>Aportar Oro</button>`}
      </div>
    ` : '';

    card.innerHTML = `
      <div class="section-heading">
        <span>Obra de Mejora Física → Nivel ${lv + 1}</span>
        <span class="tag tag-gold">${'★'.repeat(lv)} Nv.${lv}</span>
      </div>
      <div class="card-sub" style="margin-bottom:6px">Deposita los materiales directamente en la estructura para completar la mejora:</div>
      ${matRows}
      ${goldRow}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px;flex-wrap:wrap">
        <button class="btn btn-gold" id="phys-complete-up" ${ready ? '' : 'disabled'}>
          ${ready ? `Completar Mejora a Nv.${lv + 1}` : 'Faltan materiales por depositar'}
        </button>
        ${allowDemolish
          ? `<button class="btn btn-danger btn-sm" id="phys-demolish" ${demolishDisabledReason ? 'disabled' : ''} title="${demolishDisabledReason || 'Recoger estructura'}">${demolishDisabledReason || 'Recoger / Demoler'}</button>`
          : ''}
      </div>
    `;
  }

  parentEl.appendChild(card);

  card.querySelectorAll('[data-dep-mat]').forEach((btn) => {
    btn.onclick = () => {
      const res = building.depositUpgradeMaterial(islandId, c.uid, btn.dataset.depMat, Number(btn.dataset.depQty));
      if (!res.ok) ui.toast(res.reason);
      ui.refreshHUD();
      ui.renderModal();
    };
  });

  const goldBtn = card.querySelector('#phys-dep-gold');
  if (goldBtn) {
    goldBtn.onclick = () => {
      const res = building.depositUpgradeGold(islandId, c.uid);
      if (!res.ok) ui.toast(res.reason);
      ui.refreshHUD();
      ui.renderModal();
    };
  }

  const compBtn = card.querySelector('#phys-complete-up');
  if (compBtn) {
    compBtn.onclick = () => {
      const res = building.completeDepositedUpgrade(islandId, c.uid);
      if (res.ok) {
        ui.toast(`¡${res.name} evolucionó a Nivel ${res.level}!`);
        ui.refreshHUD();
        ui.renderModal();
      } else {
        ui.toast(res.reason);
      }
    };
  }

  const demBtn = card.querySelector('#phys-demolish');
  if (demBtn && !demolishDisabledReason) {
    demBtn.onclick = () => {
      if (!confirm(`¿Recoger/demoler ${lvName} y recuperar 50% de materiales?`)) return;
      const res = building.demolishConstruction(islandId, c.uid);
      if (res.ok) {
        ui.closeModal();
        ui.toast(`${lvName} recogido.`);
        ui.refreshHUD();
      }
    };
  }
}

function getActiveBonusSummary(c, def) {
  const lv = c.level || 1;
  switch (c.type) {
    case 'campfire':
      return 'Descanso gratuito junto al fuego (100% HP y Energía al instante).';
    case 'stone_cottage':
      return `Descanso gratuito en tu primera casita (100% HP/Energía) y +${lv * 15} Energía máxima.`;
    case 'refuge_house':
      return `Descanso gratuito (100% HP/Energía) y +${lv * 20} Energía máxima permanente.`;
    case 'healing_shrine':
      return `+${lv * 25} HP máximo global y regeneración pasiva acelerada en tu Isla Refugio.`;
    case 'alchemy_tower':
      return `-${lv * 15}% costo en oro y +${lv * 15}% XP al destilar pociones y elíxires.`;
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
  titleEl.textContent = `${lvName} (Nv.${lv})`;

  const heroCard = document.createElement('div');
  heroCard.className = 'card highlight-card';
  heroCard.innerHTML = `
    <div class="card-info">
      <div class="card-ico">${iconHTML(def.iconKey, 42)}</div>
      <div>
        <div class="card-title">
          ${lvName}
          <span class="tag tag-gold">${'★'.repeat(lv)} Nv.${lv}</span>
          ${def.unique ? '<span class="tag tag-aegean">Edificio Único</span>' : ''}
        </div>
        <div class="card-sub" style="margin-top:4px"><strong>Bono activo:</strong> ${getActiveBonusSummary(c, def)}</div>
      </div>
    </div>
  `;
  bodyEl.appendChild(heroCard);

  const actionsCard = document.createElement('div');
  actionsCard.className = 'card';
  actionsCard.style.flexWrap = 'wrap';
  actionsCard.style.gap = '8px';

  const quickButtons = [];
  if (c.type === 'campfire') {
    quickButtons.push(`<button class="btn btn-success" id="st-rest">Descansar en la Hoguera (100% HP/EN Gratis)</button>`);
  } else if (c.type === 'refuge_house' || c.type === 'stone_cottage') {
    quickButtons.push(`<button class="btn btn-success" id="st-rest">Descansar en la Cama (100% HP/EN Gratis)</button>`);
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

  renderPhysicalUpgradeCard(ui, islandId, c, bodyEl, true);

  const restBtn = actionsCard.querySelector('#st-rest');
  if (restBtn) {
    restBtn.onclick = () => {
      ui.restAtRefuge();
      ui.renderModal();
    };
  }
  const alchBtn = actionsCard.querySelector('#st-open-alchemy');
  if (alchBtn) alchBtn.onclick = () => ui.openModal('alchemy');

  const mapBtn = actionsCard.querySelector('#st-open-map');
  if (mapBtn) mapBtn.onclick = () => ui.openModal('map');

  const mkBtn = actionsCard.querySelector('#st-open-market');
  if (mkBtn) mkBtn.onclick = () => ui.openModal('market');
}
