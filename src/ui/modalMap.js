import { GameData, state } from '../core/state.js';
import { iconHTML } from './icons.js';

export function renderMapModal(ui, titleEl, bodyEl) {
  titleEl.textContent = 'Carta Náutica del Egeo';
  const cur = GameData.islandMap[state.currentIslandId];
  const sailTier = GameData.shipUpgrades.sails[state.ship.sails - 1];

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
    const dist = Math.hypot(isl.mapX - cur.mapX, isl.mapY - cur.mapY);
    const cost = isl.id === cur.id ? 0 : Math.max(8, Math.round(dist * 0.45 * sailTier.discount));

    const node = document.createElement('button');
    node.className = `map-node ${isl.id === cur.id ? 'current' : ''}`;
    node.style.left = `${isl.mapX}%`;
    node.style.top = `${isl.mapY}%`;
    node.innerHTML = `${iconHTML(isl.id === cur.id ? 'sail_ship' : 'build_temple', 16)}<strong>${isl.name}</strong>`;
    if (isl.id !== cur.id) {
      node.onclick = () => ui.startSailing(isl.id, cost);
    }
    mapDiv.appendChild(node);
  }
  bodyEl.appendChild(mapDiv);

  for (const isl of GameData.islands) {
    const dist = Math.hypot(isl.mapX - cur.mapX, isl.mapY - cur.mapY);
    const cost = isl.id === cur.id ? 0 : Math.max(8, Math.round(dist * 0.45 * sailTier.discount));
    const builtCount = (state.constructions[isl.id] || []).length;

    const card = document.createElement('div');
    card.className = `card ${isl.id === cur.id ? 'highlight-card' : ''}`;
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${iconHTML(isl.id === cur.id ? 'sail_ship' : 'build_temple', 34)}</div>
        <div>
          <div class="card-title">${isl.name} ${isl.id === cur.id ? '<span class="tag tag-gold">ACTUAL</span>' : ''} ${builtCount > 0 ? `<span class="tag tag-up">${builtCount} obras</span>` : ''}</div>
          <div class="card-sub">${isl.subtitle} · <strong>${isl.specialty}</strong></div>
          <div class="card-sub">Demanda alta: <strong>${isl.demand}</strong></div>
        </div>
      </div>
      <div class="card-actions">
        ${
          isl.id === cur.id
            ? ''
            : `<button class="btn btn-gold" data-sail="${isl.id}" data-cost="${cost}" ${state.gold < cost ? 'disabled' : ''}>Zarpar ${iconHTML('gold_coin', 14)} ${cost}</button>`
        }
      </div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-sail]').forEach((b) => {
    b.onclick = () => ui.startSailing(b.dataset.sail, Number(b.dataset.cost));
  });
}
