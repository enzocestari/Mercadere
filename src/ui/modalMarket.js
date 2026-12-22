import {
  GameData,
  state,
  getCargoUsed,
  getMaxCargo,
  addItem,
  removeItem,
  saveGame
} from '../core/state.js';
import { economy } from '../systems/economy.js';
import { audio } from '../core/audio.js';

const MARKET_CATS = [
  { id: 'all', label: 'Todos' },
  { id: 'wood', label: '🪵 Madera' },
  { id: 'ore', label: '⛏️ Minería' },
  { id: 'fish', label: '🐟 Pesca' },
  { id: 'crop', label: '🌾 Cultivos' },
  { id: 'monster', label: '🦴 Botín RPG' },
  { id: 'refined', label: '🧱 Refinados' },
  { id: 'luxury', label: '🏺 Lujo' },
  { id: 'consumable', label: '🧪 Pociones' },
  { id: 'seed', label: '🌱 Semillas' }
];

function buildSparklineSVG(history = []) {
  if (!history || history.length < 2) return '';
  const w = 54;
  const h = 18;
  const min = Math.min(...history);
  const max = Math.max(...history);
  const span = Math.max(1, max - min);
  const pts = history
    .map((val, idx) => {
      const x = (idx / (history.length - 1)) * (w - 4) + 2;
      const y = h - 2 - ((val - min) / span) * (h - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const rising = history[history.length - 1] >= history[0];
  const color = rising ? '#56c286' : '#ef5347';
  return `<span class="sparkline-wrap" title="Tendencia reciente"><svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><polyline fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/></svg></span>`;
}

export function renderMarketModal(ui, titleEl, tabsEl, bodyEl) {
  const isl = GameData.islandMap[state.currentIslandId];
  titleEl.textContent = `⚖️ Mercado — ${isl.name}`;

  for (const c of MARKET_CATS) {
    const b = document.createElement('button');
    b.className = `tab-btn ${ui.marketFilter === c.id ? 'active' : ''}`;
    b.textContent = c.label;
    b.onclick = () => {
      ui.marketFilter = c.id;
      ui.renderModal();
    };
    tabsEl.appendChild(b);
  }

  const banner = document.createElement('div');
  banner.className = 'card highlight-card';
  banner.innerHTML = `
    <div>
      <div class="card-title">📊 Bolsa Local de ${isl.name}</div>
      <div class="card-sub">Barato aquí: <strong>${isl.specialty}</strong> · Paga primas por: <strong>${isl.demand}</strong></div>
    </div>
    <div style="display:flex;gap:6px;align-items:center">
      <span class="tag tag-gold">🪙 ${state.gold}</span>
      <span class="tag tag-aegean">🎒 ${getCargoUsed()}/${getMaxCargo()}</span>
    </div>
  `;
  bodyEl.appendChild(banner);

  const list = GameData.items.filter((i) => ui.marketFilter === 'all' || i.category === ui.marketFilter);

  for (const item of list) {
    const entry = economy.getMarketEntry(isl.id, item.id);
    const buyP = economy.getBuyPrice(isl.id, item.id);
    const sellP = economy.getSellPrice(isl.id, item.id);
    const owned = state.inventory[item.id] || 0;
    const diff = entry.price - entry.prevPrice;
    const trendHtml =
      diff > 0
        ? `<span class="tag tag-up">▲ +${diff}</span>`
        : diff < 0
          ? `<span class="tag tag-down">▼ ${diff}</span>`
          : '';
    const spark = buildSparklineSVG(entry.history);
    const best = economy.getBestIslandFor(item.id);
    const bestHint = best && best.island.id !== isl.id ? ` · Mejor venta: ${best.island.name} (${best.price}g)` : ' · ⭐ Mejor puerto aquí';

    const canBuy1 = state.gold >= buyP && entry.stock >= 1 && getCargoUsed() < getMaxCargo();
    const canBuy5 = state.gold >= buyP * 5 && entry.stock >= 5 && getCargoUsed() + 5 <= getMaxCargo();

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${item.icon}</div>
        <div>
          <div class="card-title">${item.name} ${spark} ${trendHtml}</div>
          <div class="card-sub">Stock: <strong>${entry.stock}</strong> · Tienes: <strong>${owned}</strong> · Compra: ${buyP}g · Venta: ${sellP}g${bestHint}</div>
        </div>
      </div>
      <div class="card-actions">
        <button class="btn btn-primary btn-sm" data-buy="${item.id}" data-qty="1" ${canBuy1 ? '' : 'disabled'}>+1 (${buyP}g)</button>
        <button class="btn btn-ghost btn-sm" data-buy="${item.id}" data-qty="5" ${canBuy5 ? '' : 'disabled'}>×5</button>
        <button class="btn btn-success btn-sm" data-sell="${item.id}" data-qty="1" ${owned <= 0 ? 'disabled' : ''}>Vender (${sellP}g)</button>
        ${owned > 1 ? `<button class="btn btn-gold btn-sm" data-sell="${item.id}" data-qty="${owned}">Todo</button>` : ''}
      </div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-buy]').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.buy;
      const qty = Number(b.dataset.qty);
      const islId = state.currentIslandId;
      const total = economy.getBuyPrice(islId, id) * qty;
      const entry = economy.getMarketEntry(islId, id);
      if (state.gold < total || entry.stock < qty || getCargoUsed() + qty > getMaxCargo()) {
        audio.playError();
        return;
      }
      state.gold -= total;
      addItem(id, qty);
      economy.recordTrade(islId, id, qty, true);
      audio.playCoin();
      saveGame();
      ui.refreshHUD();
      ui.renderModal();
    };
  });

  bodyEl.querySelectorAll('[data-sell]').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.sell;
      const qty = Math.min(Number(b.dataset.qty), state.inventory[id] || 0);
      if (qty <= 0) return;
      const islId = state.currentIslandId;
      const total = economy.getSellPrice(islId, id) * qty;
      if (!removeItem(id, qty)) return;
      state.gold += total;
      state.stats.earnedGold += total;
      economy.recordTrade(islId, id, qty, false);
      audio.playCoin();
      ui.toast(`🪙 Vendiste ×${qty} por ${total} dracmas de oro`);
      saveGame();
      ui.refreshHUD();
      ui.renderModal();
    };
  });
}
