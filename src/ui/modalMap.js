import { GameData, state, getPlayerStats } from '../core/state.js';
import { iconHTML } from './icons.js';

export function renderMapModal(ui, titleEl, bodyEl) {
  titleEl.textContent = 'Carta Náutica del Egeo';
  const cur = GameData.islandMap[state.currentIslandId];
  const sailTier = GameData.shipUpgrades.sails[state.ship.sails - 1];
  const shipyardPct = getPlayerStats().refugeBonuses?.sailDiscountPct || 0;
  const shipyardMult = 1 - shipyardPct / 100;

  if (shipyardPct > 0) {
    const bonusBanner = document.createElement('div');
    bonusBanner.className = 'card highlight-card';
    bonusBanner.innerHTML = `
      <div>
        <div class="card-title">${iconHTML('private_shipyard', 18)} Astillero Privado Activo</div>
        <div class="card-sub">Descuento activo de <strong>-${shipyardPct}%</strong> en costo y tiempo de viaje en barco.</div>
      </div>
    `;
    bodyEl.appendChild(bonusBanner);
  }

  const calcTravel = (isl) => {
    if (isl.id === cur.id) return { cost: 0, instant: false };
    const isFerry =
      (cur.id === 'isla_verde' && isl.id === 'isla_refugio') ||
      (cur.id === 'isla_refugio' && isl.id === 'isla_verde');
    if (isFerry) return { cost: 0, instant: true };
    const dist = Math.hypot(isl.mapX - cur.mapX, isl.mapY - cur.mapY);
    const cost = Math.max(5, Math.round(dist * 0.45 * sailTier.discount * shipyardMult));
    return { cost, instant: false };
  };

  const mapDiv = document.createElement('div');
  mapDiv.className = 'sea-map';

  const lines = GameData.islands
    .filter((isl) => isl.id !== cur.id)
    .map(
      (isl) =>
        `<line x1="${cur.mapX}%" y1="${cur.mapY}%" x2="${isl.mapX}%" y2="${isl.mapY}%" stroke="rgba(245,200,91,0.45)" stroke-width="2" stroke-dasharray="5 5"/>`
    )
    .join('');

  mapDiv.innerHTML = `<svg class="sea-map-svg">${lines}</svg>`;

  for (const isl of GameData.islands) {
    const tr = calcTravel(isl);
    const node = document.createElement('button');
    node.className = `map-node ${isl.id === cur.id ? 'current' : ''}`;
    node.style.left = `${isl.mapX}%`;
    node.style.top = `${isl.mapY}%`;
    node.innerHTML = `${iconHTML(isl.isRefuge ? 'refuge_house' : isl.id === cur.id ? 'sail_ship' : 'build_temple', 16)}<strong>${isl.name}</strong>`;
    if (isl.id !== cur.id) {
      node.onclick = () => (tr.instant ? ui.travelInstant(isl.id) : ui.startSailing(isl.id, tr.cost));
    }
    mapDiv.appendChild(node);
  }
  bodyEl.appendChild(mapDiv);

  for (const isl of GameData.islands) {
    const tr = calcTravel(isl);
    const builtCount = (state.constructions[isl.id] || []).length;

    const card = document.createElement('div');
    card.className = `card ${isl.id === cur.id ? 'highlight-card' : ''}`;
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${iconHTML(isl.isRefuge ? 'refuge_house' : isl.id === cur.id ? 'sail_ship' : 'build_temple', 34)}</div>
        <div>
          <div class="card-title">
            ${isl.name}
            ${isl.id === cur.id ? '<span class="tag tag-gold">ACTUAL</span>' : ''}
            ${isl.isSafeZone ? '<span class="tag tag-up">ZONA SEGURA</span>' : ''}
            ${builtCount > 0 ? `<span class="tag tag-aegean">${builtCount} obras</span>` : ''}
          </div>
          <div class="card-sub">${isl.subtitle} · <strong>${isl.specialty}</strong></div>
          <div class="card-sub">${isl.isRefuge ? 'Uso:' : 'Demanda alta:'} <strong>${isl.demand}</strong></div>
        </div>
      </div>
      <div class="card-actions">
        ${
          isl.id === cur.id
            ? ''
            : tr.instant
              ? `<button class="btn btn-success" data-instant="${isl.id}">Barquero Gratis</button>`
              : `<button class="btn btn-gold" data-sail="${isl.id}" data-cost="${tr.cost}" ${state.gold < tr.cost ? 'disabled' : ''}>Zarpar ${iconHTML('gold_coin', 14)} ${tr.cost}</button>`
        }
      </div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-instant]').forEach((b) => {
    b.onclick = () => ui.travelInstant(b.dataset.instant);
  });
  bodyEl.querySelectorAll('[data-sail]').forEach((b) => {
    b.onclick = () => ui.startSailing(b.dataset.sail, Number(b.dataset.cost));
  });
}
