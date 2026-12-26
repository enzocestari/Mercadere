import {
  GameData,
  state,
  getPlayerStats,
  getCargoUsed,
  getMaxCargo,
  addItem,
  removeItem,
  saveGame
} from '../core/state.js';
import { economy } from '../systems/economy.js';
import { audio } from '../core/audio.js';
import { iconHTML } from './icons.js';

const MARKET_CATS = [
  { id: 'all', label: 'Todos' },
  { id: 'wood', label: 'Maderas' },
  { id: 'ore', label: 'Minerales' },
  { id: 'fish', label: 'Pesca' },
  { id: 'crop', label: 'Cultivos' },
  { id: 'monster', label: 'Botín RPG' },
  { id: 'refined', label: 'Refinados' },
  { id: 'luxury', label: 'Lujo' },
  { id: 'consumable', label: 'Alquimia' },
  { id: 'seed', label: 'Semillas' }
];

function buildAreaChartSVG(history = []) {
  if (!history || history.length < 2) return '';
  const w = 240;
  const h = 64;
  const min = Math.min(...history);
  const max = Math.max(...history);
  const span = Math.max(2, max - min);
  const coords = history.map((val, idx) => {
    const x = (idx / (history.length - 1)) * (w - 14) + 7;
    const y = h - 10 - ((val - min) / span) * (h - 20);
    return [x, y];
  });
  const linePts = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const areaPts = `7,${h - 4} ${linePts} ${w - 7},${h - 4}`;
  const rising = history[history.length - 1] >= history[0];
  const stroke = rising ? '#56c286' : '#ef5347';
  const fill = rising ? 'rgba(86, 194, 134, 0.18)' : 'rgba(239, 83, 71, 0.18)';
  const [lx, ly] = coords[coords.length - 1];

  return `
    <svg width="100%" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
      <polygon fill="${fill}" points="${areaPts}"/>
      <polyline fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${linePts}"/>
      <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="3.6" fill="${stroke}" stroke="#fff" stroke-width="1.2"/>
    </svg>
  `;
}

export function renderMarketModal(ui, titleEl, tabsEl, bodyEl) {
  const isl = GameData.islandMap[state.currentIslandId];
  titleEl.textContent = `Bazar del Ágora — ${isl.name}`;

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

  const list = GameData.items.filter((i) => ui.marketFilter === 'all' || i.category === ui.marketFilter);
  if (!ui.selectedMarketItemId || !list.some((i) => i.id === ui.selectedMarketItemId)) {
    ui.selectedMarketItemId = list[0]?.id || null;
  }

  const { refugeBonuses } = getPlayerStats();
  const vaultBonusPct = refugeBonuses?.sellBonusPct || 0;

  const banner = document.createElement('div');
  banner.className = 'card highlight-card';
  banner.innerHTML = `
    <div>
      <div class="card-title">Bolsa Mercantil de ${isl.name} ${vaultBonusPct > 0 ? `<span class="tag tag-gold">+${vaultBonusPct}% Venta (Cámara del Tesoro)</span>` : ''}</div>
      <div class="card-sub">Barato aquí: <strong>${isl.specialty}</strong> · Paga primas por: <strong>${isl.demand}</strong></div>
    </div>
    <span class="tag tag-aegean">${iconHTML('bag_cargo', 14)} ${getCargoUsed()}/${getMaxCargo()}</span>
  `;
  bodyEl.appendChild(banner);

  const split = document.createElement('div');
  split.className = 'market-split';

  // ---- LEFT: VISUAL RPG MERCHANT SLOT GRID ----
  const grid = document.createElement('div');
  grid.className = 'market-slot-grid';

  for (const item of list) {
    const entry = economy.getMarketEntry(isl.id, item.id);
    const isBuyable = economy.isItemBuyable(item.id);
    const displayPrice = isBuyable ? economy.getBuyPrice(isl.id, item.id) : economy.getSellPrice(isl.id, item.id);
    const owned = state.inventory[item.id] || 0;
    const diff = entry.price - entry.prevPrice;
    const selected = ui.selectedMarketItemId === item.id;

    const slot = document.createElement('button');
    slot.className = `rpg-slot market-slot rarity-${item.rarity || 'common'} ${selected ? 'selected' : ''}`;
    slot.title = isBuyable ? item.name : `${item.name} (SOLO VENTA · ${item.source || 'Botín'})`;
    slot.innerHTML = `
      ${owned > 0 ? `<span class="slot-badge-top" style="color:#7ee2aa">×${owned}</span>` : (!isBuyable ? `<span class="slot-badge-top" style="color:#f5c85b;font-size:8px">VENTA</span>` : '')}
      ${diff !== 0 ? `<span style="position:absolute;top:2px;right:4px;font-size:9px;font-weight:800;color:${diff > 0 ? '#56c286' : '#ef5347'}">${diff > 0 ? '▲' : '▼'}</span>` : ''}
      ${iconHTML(item.iconKey, 34)}
      <span class="market-slot-price" style="${isBuyable ? '' : 'color:#7ee2aa'}">${iconHTML('gold_coin', 12)} ${displayPrice}</span>
    `;
    slot.onclick = () => {
      ui.selectedMarketItemId = item.id;
      ui.renderModal();
    };
    grid.appendChild(slot);
  }

  // ---- RIGHT: SELECTED ITEM INSPECTOR & TRADE DESK ----
  const inspector = document.createElement('div');
  inspector.className = 'inspector-panel';

  const selItem = GameData.itemMap[ui.selectedMarketItemId];
  if (selItem) {
    const entry = economy.getMarketEntry(isl.id, selItem.id);
    const isBuyable = economy.isItemBuyable(selItem.id);
    const buyP = economy.getBuyPrice(isl.id, selItem.id);
    const sellP = economy.getSellPrice(isl.id, selItem.id);
    const owned = state.inventory[selItem.id] || 0;
    const diff = entry.price - entry.prevPrice;
    const best = economy.getBestIslandFor(selItem.id);

    const canBuy1 = isBuyable && state.gold >= buyP && entry.stock >= 1 && getCargoUsed() < getMaxCargo();
    const canBuy5 = isBuyable && state.gold >= buyP * 5 && entry.stock >= 5 && getCargoUsed() + 5 <= getMaxCargo();

    const rarityLabels = {
      common: 'Común',
      uncommon: 'Poco Común',
      rare: 'Raro',
      epic: 'Épico',
      mythic: 'Mítico'
    };

    inspector.innerHTML = `
      <div class="inspector-hero">
        <div class="inspector-icon-pedestal rarity-${selItem.rarity || 'common'}">
          ${iconHTML(selItem.iconKey, 46)}
        </div>
        <div style="flex:1;min-width:0">
          <div class="card-title">${selItem.name}</div>
          <div style="display:flex;gap:5px;margin-top:4px;flex-wrap:wrap">
            <span class="tag tag-tier">${rarityLabels[selItem.rarity] || 'Común'}</span>
            ${!isBuyable ? '<span class="tag tag-gold">SOLO VENTA</span>' : ''}
            ${diff > 0 ? `<span class="tag tag-up">▲ +${diff}</span>` : diff < 0 ? `<span class="tag tag-down">▼ ${diff}</span>` : '<span class="tag tag-aegean">Estable</span>'}
          </div>
          <div class="card-sub">${selItem.desc || ''}</div>
        </div>
      </div>

      <div class="price-chart-box">
        <div style="display:flex;justify-content:space-between;font-size:10px;color:var(--text-muted);margin-bottom:4px">
          <span>Historial de Cotización</span>
          <span>${isBuyable ? `Stock en puerto: <strong style="color:var(--text-parchment)">${entry.stock}</strong>` : `Origen: <strong style="color:#f5c85b">${selItem.source || 'Aventura'}</strong>`}</span>
        </div>
        ${buildAreaChartSVG(entry.history)}
      </div>

      ${isBuyable
        ? `<div class="stat-line"><span>Precio de Compra</span><span class="inline-price">${iconHTML('gold_coin', 15)} ${buyP}</span></div>`
        : `<div class="stat-line"><span>Disponibilidad</span><span style="color:#f5c85b;font-weight:700">No se vende · Origen: ${selItem.source || 'Aventura'}</span></div>`}
      <div class="stat-line"><span>Precio de Venta</span><span class="inline-price" style="color:#7ee2aa">${iconHTML('gold_coin', 15)} ${sellP}</span></div>
      <div class="stat-line"><span>En tu Bodega</span><strong>${owned} u.</strong></div>
      <div class="stat-line"><span>Mejor Puerto de Venta</span><strong>${best ? `${best.island.name} (${best.price})` : '—'}</strong></div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:4px">
        ${isBuyable
          ? `<button class="btn btn-primary" id="mk-buy-1" ${canBuy1 ? '' : 'disabled'}>Comprar ×1</button>
             <button class="btn btn-ghost" id="mk-buy-5" ${canBuy5 ? '' : 'disabled'}>Comprar ×5</button>`
          : `<div style="grid-column:1/-1;padding:7px 10px;border-radius:8px;background:rgba(245,200,91,0.1);border:1px solid rgba(245,200,91,0.3);font-size:11px;color:#f6dfa4;text-align:center">
               <strong>SOLO VENTA</strong> — Consíguelo mediante <strong>${selItem.source || 'Caza / Minería / Crafteo'}</strong>
             </div>`}
        <button class="btn btn-success" id="mk-sell-1" ${owned <= 0 ? 'disabled' : ''}>Vender ×1</button>
        <button class="btn btn-gold" id="mk-sell-all" ${owned <= 0 ? 'disabled' : ''}>Vender Todo (${owned})</button>
      </div>
    `;

    const doBuy = (qty) => {
      if (!economy.isItemBuyable(selItem.id)) {
        audio.playError();
        return;
      }
      const total = economy.getBuyPrice(isl.id, selItem.id) * qty;
      if (state.gold < total || entry.stock < qty || getCargoUsed() + qty > getMaxCargo()) {
        audio.playError();
        return;
      }
      state.gold -= total;
      addItem(selItem.id, qty);
      economy.recordTrade(isl.id, selItem.id, qty, true);
      audio.playCoin();
      saveGame();
      ui.refreshHUD();
      ui.renderModal();
    };

    const doSell = (qty) => {
      const realQty = Math.min(qty, state.inventory[selItem.id] || 0);
      if (realQty <= 0) return;
      const total = economy.getSellPrice(isl.id, selItem.id) * realQty;
      if (!removeItem(selItem.id, realQty)) return;
      state.gold += total;
      state.stats.earnedGold += total;
      economy.recordTrade(isl.id, selItem.id, realQty, false);
      audio.playCoin();
      ui.toast(`Vendiste ×${realQty} ${selItem.name} por ${total} de oro`);
      saveGame();
      ui.refreshHUD();
      ui.renderModal();
    };

    const buy1Btn = inspector.querySelector('#mk-buy-1');
    const buy5Btn = inspector.querySelector('#mk-buy-5');
    if (buy1Btn) buy1Btn.onclick = () => doBuy(1);
    if (buy5Btn) buy5Btn.onclick = () => doBuy(5);
    inspector.querySelector('#mk-sell-1').onclick = () => doSell(1);
    inspector.querySelector('#mk-sell-all').onclick = () => doSell(owned);
  }

  split.appendChild(grid);
  split.appendChild(inspector);
  bodyEl.appendChild(split);
}
