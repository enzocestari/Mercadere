// ============================================================================
// Mercadere — Mercader estilo Titan Quest 1 (Tienda + Recompra al lado de Grilla 12×5)
// - Regla estricta: NUNCA se venden armas por oro (solo consumibles, materiales,
//   semillas y armaduras básicas permitidas).
// - Clic derecho o toque rápido para comprar / vender al instante.
// - Pestaña simple de "Recompra" (Buyback) para recuperar ítems vendidos por error.
// ============================================================================

import {
  GameData,
  state,
  getPlayerStats,
  getGridUsedCells,
  getGridTotalCells,
  addItem,
  addGearToBag,
  removeGridEntry,
  pushBuyback,
  popBuyback,
  saveGame
} from '../core/state.js';
import {
  GEAR_SLOT_META,
  getRarityInfo,
  getGearDef
} from '../systems/inventoryGrid.js';
import { economy } from '../systems/economy.js';
import { audio } from '../core/audio.js';
import { iconHTML } from './icons.js';
import { renderTetrisGrid, hideTQTooltip, showTQTooltip } from './modalCharacter.js';

function getMerchantArmorCatalog() {
  // Armaduras permitidas en tienda (NUNCA armas — weapon estrictamente excluido)
  const allowedSlots = ['helmet', 'armor', 'gauntlets', 'legs', 'boots', 'shield'];
  const list = [];
  for (const slot of allowedSlots) {
    const meta = GEAR_SLOT_META[slot];
    const dict = GameData[meta.dictKey] || {};
    for (const piece of Object.values(dict)) {
      if (!piece || piece.id === 'none' || !piece.buyable || !piece.priceGold) continue;
      list.push({
        kind: slot,
        id: piece.id,
        name: piece.name,
        iconKey: piece.iconKey,
        rarity: piece.rarity || 'common',
        price: piece.priceGold,
        def: piece,
        desc: piece.desc || ''
      });
    }
  }
  return list;
}

function getMerchantItemCatalog(isl) {
  return GameData.items
    .filter((it) => economy.isItemBuyable(it.id))
    .map((it) => {
      const entry = economy.getMarketEntry(isl.id, it.id);
      return {
        kind: 'item',
        id: it.id,
        name: it.name,
        iconKey: it.iconKey,
        rarity: it.rarity || 'common',
        price: economy.getBuyPrice(isl.id, it.id),
        stock: entry.stock,
        def: it,
        desc: it.desc || ''
      };
    });
}

export function renderMarketModal(ui, titleEl, tabsEl, bodyEl) {
  hideTQTooltip();
  tabsEl.innerHTML = '';

  const isl = GameData.islandMap[state.currentIslandId];
  titleEl.textContent = `Mercader — ${isl.name}`;

  if (ui.marketTab !== 'shop' && ui.marketTab !== 'buyback') {
    ui.marketTab = 'shop';
  }
  if (!ui.marketShopGroup) ui.marketShopGroup = 'all';

  const { refugeBonuses } = getPlayerStats();
  const vaultBonusPct = refugeBonuses?.sellBonusPct || 0;
  const buybackList = state.buyback || [];

  const shopItems = getMerchantItemCatalog(isl);
  const shopArmors = getMerchantArmorCatalog();
  const combinedShop =
    ui.marketShopGroup === 'armor'
      ? shopArmors
      : ui.marketShopGroup === 'consumable'
        ? shopItems.filter((i) => i.def.category === 'consumable' || i.def.category === 'seed')
        : ui.marketShopGroup === 'material'
          ? shopItems.filter((i) => i.def.category !== 'consumable' && i.def.category !== 'seed')
          : [...shopItems, ...shopArmors];

  const wrap = document.createElement('div');
  wrap.className = 'tq1-market-wrap';
  wrap.innerHTML = `
    <div class="tq1-market-split">
      <!-- IZQUIERDA: TIENDA DEL MERCADER + RECOMPRA (BUYBACK) -->
      <section class="tq1-market-left">
        <div class="tq1-market-bar">
          <div class="tq1-seg-tabs">
            <button type="button" class="tq1-seg-btn ${ui.marketTab === 'shop' ? 'active' : ''}" data-mk-tab="shop">Mercader</button>
            <button type="button" class="tq1-seg-btn ${ui.marketTab === 'buyback' ? 'active' : ''}" data-mk-tab="buyback">Recompra (${buybackList.length})</button>
          </div>
          ${ui.marketTab === 'shop'
            ? `<div class="tq1-seg-sub">
                 <button type="button" class="tq1-mini-btn ${ui.marketShopGroup === 'all' ? 'active' : ''}" data-mk-grp="all">Todo</button>
                 <button type="button" class="tq1-mini-btn ${ui.marketShopGroup === 'consumable' ? 'active' : ''}" data-mk-grp="consumable">Poc./Sem.</button>
                 <button type="button" class="tq1-mini-btn ${ui.marketShopGroup === 'material' ? 'active' : ''}" data-mk-grp="material">Mat.</button>
                 <button type="button" class="tq1-mini-btn ${ui.marketShopGroup === 'armor' ? 'active' : ''}" data-mk-grp="armor">Armaduras</button>
               </div>`
            : ''}
        </div>
        <div class="tq1-market-hint">
          ${ui.marketTab === 'shop'
            ? (vaultBonusPct > 0 ? `+${vaultBonusPct}% valor de venta` : '')
            : 'Recompra al mismo precio'}
        </div>
        <div id="tq1-merchant-list" class="tq1-merchant-grid"></div>
      </section>

      <!-- DERECHA: INVENTARIO / MATERIALES EN CUADRÍCULA 12×5 DEL JUGADOR -->
      <section class="tq1-market-right">
        <div class="tq1-market-bar">
          <div class="tq1-seg-tabs">
            <button type="button" class="tq1-seg-btn ${ui.marketBagKey !== 'materialsGrid' ? 'active' : ''}" data-mk-bag="bagGrid">Inventario</button>
            <button type="button" class="tq1-seg-btn ${ui.marketBagKey === 'materialsGrid' ? 'active' : ''}" data-mk-bag="materialsGrid">Materiales</button>
          </div>
          <span class="tq1-cap-txt">Celdas ${getGridUsedCells(ui.marketBagKey || 'bagGrid')}/${getGridTotalCells()}</span>
        </div>
        <div id="tq1-market-bag-host"></div>
        <div class="tq1-bag-footer">
          <span class="tq1-cap-txt">Especialidad: <b>${isl.specialty}</b></span>
          <div class="tq1-gold-box" title="Oro">
            ${iconHTML('gold_coin', 13)}
            <span>${state.gold.toLocaleString('es-AR')}</span>
          </div>
        </div>
      </section>
    </div>
  `;

  bodyEl.appendChild(wrap);

  wrap.querySelectorAll('[data-mk-tab]').forEach((btn) => {
    btn.onclick = () => {
      ui.marketTab = btn.dataset.mkTab;
      ui.renderModal();
    };
  });

  wrap.querySelectorAll('[data-mk-grp]').forEach((btn) => {
    btn.onclick = () => {
      ui.marketShopGroup = btn.dataset.mkGrp;
      ui.renderModal();
    };
  });

  wrap.querySelectorAll('[data-mk-bag]').forEach((btn) => {
    btn.onclick = () => {
      ui.marketBagKey = btn.dataset.mkBag;
      ui.renderModal();
    };
  });

  // ---- RENDER LISTA DEL MERCADER O RECOMPRA ----
  const merchListEl = wrap.querySelector('#tq1-merchant-list');

  if (ui.marketTab === 'shop') {
    for (const offer of combinedShop) {
      // Garantía absoluta: jamás listar armas
      if (offer.kind === 'weapon') continue;
      const rar = getRarityInfo(offer.rarity);
      const canAfford = state.gold >= offer.price;
      const outOfStock = offer.kind === 'item' && offer.stock <= 0;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tq1-merch-card ${!canAfford || outOfStock ? 'disabled' : ''}`;
      btn.style.borderColor = rar.border;
      btn.innerHTML = `
        <div class="tq1-merch-ico">${iconHTML(offer.iconKey, 28)}</div>
        <div class="tq1-merch-info">
          <div class="tq1-merch-name" style="color:${rar.color}">${offer.name}</div>
          <div class="tq1-merch-sub">${GEAR_SLOT_META[offer.kind] ? GEAR_SLOT_META[offer.kind].label : `Stock ${offer.stock}`}</div>
        </div>
        <div class="tq1-merch-price">${iconHTML('gold_coin', 11)} ${offer.price}</div>
      `;

      const buyOffer = () => {
        hideTQTooltip();
        if (offer.kind === 'weapon') return;
        if (state.gold < offer.price) {
          audio.playError();
          ui.toast('Oro insuficiente.');
          return;
        }
        if (offer.kind === 'item') {
          const entry = economy.getMarketEntry(isl.id, offer.id);
          if (entry.stock < 1) {
            audio.playError();
            ui.toast('Sin stock en este puerto.');
            return;
          }
          const added = addItem(offer.id, 1);
          if (added <= 0) {
            audio.playError();
            ui.toast('Cuadrícula 12×5 llena.');
            return;
          }
          state.gold -= offer.price;
          economy.recordTrade(isl.id, offer.id, 1, true);
        } else {
          const placed = addGearToBag(offer.kind, offer.id);
          if (!placed) {
            audio.playError();
            ui.toast('No cabe en tu cuadrícula 12×5.');
            return;
          }
          state.gold -= offer.price;
        }
        audio.playCoin();
        saveGame();
        ui.refreshHUD();
        ui.renderModal();
      };

      btn.onclick = buyOffer;
      btn.oncontextmenu = (e) => {
        e.preventDefault();
        buyOffer();
      };
      btn.onpointerenter = (e) => {
        if (e.pointerType === 'touch') return;
        showTQTooltip(
          ui,
          {
            source: 'shop',
            slot: GEAR_SLOT_META[offer.kind] ? offer.kind : null,
            itemDef: offer.def,
            rarity: offer.rarity,
            name: offer.name,
            desc: offer.desc,
            sellPrice: offer.price,
            w: offer.def?.gridSize?.[0] || 1,
            h: offer.def?.gridSize?.[1] || 1,
            qty: 1
          },
          e.clientX,
          e.clientY,
          false
        );
      };
      btn.onpointerleave = () => hideTQTooltip();
      merchListEl.appendChild(btn);
    }
  } else {
    if (buybackList.length === 0) {
      merchListEl.innerHTML = '<div class="tq1-empty-msg">No has vendido ningún objeto todavía.</div>';
    } else {
      buybackList.forEach((bb, idx) => {
        const rar = getRarityInfo(bb.rarity || 'common');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `tq1-merch-card ${state.gold < bb.price ? 'disabled' : ''}`;
        btn.style.borderColor = rar.border;
        btn.innerHTML = `
          <div class="tq1-merch-ico">${iconHTML(bb.iconKey, 28)}</div>
          <div class="tq1-merch-info">
            <div class="tq1-merch-name" style="color:${rar.color}">${bb.name}${bb.qty > 1 ? ` ×${bb.qty}` : ''}</div>
            <div class="tq1-merch-sub">Recompra garantizada</div>
          </div>
          <div class="tq1-merch-price">${iconHTML('gold_coin', 11)} ${bb.price}</div>
        `;

        const doBuyback = () => {
          hideTQTooltip();
          if (state.gold < bb.price) {
            audio.playError();
            ui.toast('Oro insuficiente para recomprar.');
            return;
          }
          if (bb.kind === 'item') {
            const added = addItem(bb.id, bb.qty || 1);
            if (added < (bb.qty || 1)) {
              audio.playError();
              ui.toast('Sin espacio en tu cuadrícula 12×5.');
              return;
            }
          } else if (GEAR_SLOT_META[bb.kind]) {
            const placed = addGearToBag(bb.kind, bb.id);
            if (!placed) {
              audio.playError();
              ui.toast('Sin espacio en tu cuadrícula 12×5.');
              return;
            }
          }
          state.gold -= bb.price;
          popBuyback(idx);
          audio.playCoin();
          ui.toast(`Recompraste ${bb.name}`);
          saveGame();
          ui.refreshHUD();
          ui.renderModal();
        };

        btn.onclick = doBuyback;
        btn.oncontextmenu = (e) => {
          e.preventDefault();
          doBuyback();
        };
        merchListEl.appendChild(btn);
      });
    }
  }

  // ---- RENDER CUADRÍCULA 12×5 DEL JUGADOR PARA VENTA DIRECTA ----
  const bagHost = wrap.querySelector('#tq1-market-bag-host');
  const getSellValueForEntry = (entry, meta) => {
    if (entry.kind === 'item') {
      return economy.getSellPrice(isl.id, entry.id) * (entry.qty || 1);
    }
    const gDef = getGearDef(GameData, entry.kind, entry.id);
    const { tradeBonus = 1 } = getPlayerStats();
    const base = gDef?.sellPrice || meta?.sellPrice || 18;
    return Math.max(5, Math.round(base * tradeBonus));
  };

  const sellGridEntry = (entry, meta) => {
    if (entry.kind === 'tool') return;
    hideTQTooltip();
    const totalGold = getSellValueForEntry(entry, meta);
    const removed = removeGridEntry(entry.uid);
    if (!removed) return;

    state.gold += totalGold;
    state.stats.earnedGold = (state.stats.earnedGold || 0) + totalGold;
    if (removed.kind === 'item') {
      economy.recordTrade(isl.id, removed.id, removed.qty || 1, false);
    }
    pushBuyback({
      kind: removed.kind,
      id: removed.id,
      qty: removed.qty || 1,
      name: meta.name,
      iconKey: meta.iconKey,
      rarity: meta.rarity || 'common',
      price: totalGold
    });

    audio.playCoin();
    ui.toast(`Vendiste ${meta.name}${removed.qty > 1 ? ` ×${removed.qty}` : ''} por ${totalGold} Oro`);
    saveGame();
    ui.refreshHUD();
    ui.renderModal();
  };

  renderTetrisGrid(bagHost, ui, {
    gridKey: ui.marketBagKey || 'bagGrid',
    allowDrag: false,
    onItemClick: sellGridEntry,
    onItemRightClick: sellGridEntry,
    getItemTooltipExtra: (entry, meta) => ({
      sellPrice: entry.kind === 'tool' ? 0 : getSellValueForEntry(entry, meta),
      desc: meta.desc
    })
  });
}
