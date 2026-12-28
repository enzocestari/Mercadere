// ============================================================================
// Mercadere — Modal de Baúl (Doble Panel Horizontal + Regla Estricto No-Swap)
// - Izquierda: Baúl Nv.X (cuadrícula en filas de 6) + botón compacto Recoger.
// - Derecha Arriba: 7 ranuras de equipamiento sincronizadas.
// - Derecha Abajo: Inventario | Materiales | Estadísticas (deshabilitada en gris).
// ============================================================================

import {
  GameData,
  state,
  getPlayerStats,
  getIslandConstructions,
  getGridUsedCells,
  getGridTotalCells,
  moveGridEntry,
  equipGridEntry,
  unequipSlotToGrid,
  saveGame
} from '../core/state.js';
import {
  GRID_COLS,
  GRID_ROWS,
  GEAR_SLOT_META,
  getRarityInfo,
  getEntryMeta,
  getEntrySize,
  getMaxStack,
  getGridKeyForItem,
  canPlaceAt,
  canMergeStackAt
} from '../systems/inventoryGrid.js';
import { refuge } from '../systems/refuge.js';
import { building } from '../systems/building.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { iconHTML } from './icons.js';
import { renderTetrisGrid, hideTQTooltip } from './modalCharacter.js';

const EQUIP_ORDER = [
  { key: 'weapon', label: 'Arma', emptyIcon: 'slot_weapon' },
  { key: 'helmet', label: 'Casco', emptyIcon: 'slot_helmet' },
  { key: 'armor', label: 'Pecho', emptyIcon: 'slot_armor' },
  { key: 'gauntlets', label: 'Manos', emptyIcon: 'slot_gauntlets' },
  { key: 'legs', label: 'Piernas', emptyIcon: 'slot_legs' },
  { key: 'boots', label: 'Botas', emptyIcon: 'slot_boots' },
  { key: 'shield', label: 'Escudo', emptyIcon: 'slot_shield' }
];

function getChestEntryMeta(slotData) {
  if (!slotData) return null;
  if (slotData.kind === 'item') {
    const it = GameData.itemMap?.[slotData.id];
    if (!it) return null;
    return {
      name: it.name,
      iconKey: it.iconKey || 'roble',
      rarity: it.rarity || 'common',
      short: null
    };
  }
  if (slotData.kind === 'tool') {
    const tDef = GameData.tools?.[slotData.id];
    if (!tDef) return null;
    const lv = Math.max(1, Number(slotData.level) || 1);
    const tierObj = tDef.tiers?.[lv - 1];
    return {
      name: tierObj?.title || tDef.name || slotData.id,
      iconKey: tDef.iconKey || 'tool_pickaxe',
      rarity: lv >= 5 ? 'epic' : lv >= 3 ? 'rare' : lv >= 2 ? 'uncommon' : 'common',
      short: `N${lv}`
    };
  }
  const meta = refuge.getGearSlotMeta(slotData.kind);
  const obj = meta?.dict?.[slotData.id];
  if (!obj) return null;
  return {
    name: obj.name,
    iconKey: obj.iconKey,
    rarity: obj.rarity || 'common',
    short: meta.short
  };
}

function buildCompactEquipRowHTML(stats) {
  return EQUIP_ORDER.map((s) => {
    const piece = stats[s.key];
    const filled = Boolean(piece && piece.id !== 'none');
    const rar = filled ? getRarityInfo(piece.rarity) : null;
    const styleAttr = filled ? `style="border-color:${rar.border};background:${rar.bg}"` : '';
    return `
      <div
        class="chest-eq-slot ${filled ? 'filled' : 'empty'}"
        data-chest-eq="${s.key}"
        ${styleAttr}
        title="${s.label}: ${filled ? piece.name : 'Vacío'}"
      >
        <span class="chest-eq-lbl">${s.label}</span>
        <div class="chest-eq-art">${iconHTML(filled ? piece.iconKey : s.emptyIcon, 28, 'tq1-art-img')}</div>
      </div>
    `;
  }).join('');
}

export function renderChestModal(ui, titleEl, tabsEl, bodyEl) {
  hideTQTooltip();
  tabsEl.innerHTML = '';

  const ctx = ui.modalContext || {};
  const islandId = ctx.islandId || state.currentIslandId;
  const placed = getIslandConstructions(islandId);
  const c = placed.find((x) => x.uid === ctx.uid);

  if (!c) {
    titleEl.textContent = 'Baúl';
    bodyEl.innerHTML = `<div class="tq1-empty-msg">Baúl no disponible.</div>`;
    return;
  }

  if (!ui.chestRightTab || !['inventory', 'materials'].includes(ui.chestRightTab)) {
    ui.chestRightTab = 'inventory';
  }

  const lv = Math.max(1, Number(c.level) || 1);
  const cap = refuge.getChestCapacity(c);
  const slots = refuge.getChestSlots(c.uid, c);
  const usedSlots = slots.slice(0, cap).filter(Boolean).length;
  const stats = getPlayerStats();

  titleEl.textContent = `Baúl Nv.${lv}`;

  const wrap = document.createElement('div');
  wrap.className = 'chest-two-col';

  const chestCellsHtml = [];
  for (let i = 0; i < cap; i++) {
    const entry = slots[i] || null;
    if (!entry) {
      chestCellsHtml.push(`<div class="chest-cell empty" data-chest-idx="${i}"></div>`);
    } else {
      const meta = getChestEntryMeta(entry);
      const rar = getRarityInfo(meta?.rarity || 'common');
      chestCellsHtml.push(`
        <div
          class="chest-cell filled"
          data-chest-idx="${i}"
          style="border-color:${rar.border};background:linear-gradient(180deg, ${rar.bg}, rgba(10,9,8,0.92))"
          title="${meta?.name || entry.id}"
        >
          ${meta?.short ? `<span class="chest-cell-tag">${meta.short}</span>` : ''}
          <div class="chest-cell-art">${iconHTML(meta?.iconKey || 'roble', 34, 'tq1-art-img')}</div>
          ${entry.kind === 'item' && (entry.qty || 1) > 1 ? `<span class="chest-cell-qty">${entry.qty}</span>` : ''}
        </div>
      `);
    }
  }

  wrap.innerHTML = `
    <section class="chest-col-left" aria-label="Baúl">
      <div class="chest-col-head">
        <span class="chest-col-title">Baúl Nv.${lv} <small>${usedSlots}/${cap}</small></span>
        <button type="button" class="tq1-mini-btn" id="btn-chest-pickup" ${state.carriedChest ? 'disabled' : ''}>Recoger</button>
      </div>
      <div class="chest-grid-6" id="chest-grid-host">${chestCellsHtml.join('')}</div>
    </section>

    <section class="chest-col-right" aria-label="Equipo e Inventario">
      <div class="chest-eq-strip" id="chest-eq-strip">
        ${buildCompactEquipRowHTML(stats)}
      </div>

      <div class="chest-bag-box">
        <div class="tq1-bag-switchbar">
          <div class="tq1-seg-tabs">
            <button type="button" class="tq1-seg-btn ${ui.chestRightTab === 'inventory' ? 'active' : ''}" data-chest-tab="inventory">Inventario</button>
            <button type="button" class="tq1-seg-btn ${ui.chestRightTab === 'materials' ? 'active' : ''}" data-chest-tab="materials">Materiales</button>
            <button type="button" class="tq1-seg-btn is-disabled" disabled aria-disabled="true">Estadísticas</button>
          </div>
          <span class="tq1-cap-txt" id="chest-bag-cap"></span>
        </div>
        <div class="chest-grid-host-wrap">
          <div id="chest-bag-grid-host"></div>
        </div>
      </div>
    </section>
  `;

  bodyEl.appendChild(wrap);

  const chestGridHost = wrap.querySelector('#chest-grid-host');
  const chestSlotEls = Array.from(chestGridHost.querySelectorAll('[data-chest-idx]'));
  const eqSlotEls = Array.from(wrap.querySelectorAll('[data-chest-eq]'));
  const bagGridHost = wrap.querySelector('#chest-bag-grid-host');
  const bagCapEl = wrap.querySelector('#chest-bag-cap');

  let activeGridKey = ui.chestRightTab === 'materials' ? 'materialsGrid' : 'bagGrid';
  let bagCellNodes = [];

  // Recoger baúl en la mano conservando nivel e ítems
  wrap.querySelector('#btn-chest-pickup')?.addEventListener('click', () => {
    const res = building.pickupChestToHand(islandId, c.uid);
    if (res.ok) {
      ui.closeModal();
      ui.toast(`Baúl Nv.${res.chest.level} en mano.`);
      ui.refreshHUD();
    } else {
      ui.toast(res.reason || 'No se pudo recoger el baúl.');
    }
  });

  const clearHighlights = () => {
    for (const el of chestSlotEls) el.classList.remove('hl-ok', 'hl-bad');
    for (const el of bagCellNodes) el.classList.remove('hl-ok', 'hl-bad');
    for (const el of eqSlotEls) el.classList.remove('hl-ok', 'hl-bad');
  };

  const getChestSlotAtPoint = (clientX, clientY) => {
    for (const el of chestSlotEls) {
      const r = el.getBoundingClientRect();
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
        return Number(el.dataset.chestIdx);
      }
    }
    return null;
  };

  const getEqSlotAtPoint = (clientX, clientY) => {
    for (const el of eqSlotEls) {
      const r = el.getBoundingClientRect();
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
        return el;
      }
    }
    return null;
  };

  const getBagCoordsAtPoint = (clientX, clientY, w, h) => {
    if (!bagGridHost) return null;
    const rect = bagGridHost.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
      return null;
    }
    const cellW = rect.width / GRID_COLS;
    const cellH = rect.height / GRID_ROWS;
    const rawX = Math.floor((clientX - rect.left) / cellW - (w - 1) * 0.5);
    const rawY = Math.floor((clientY - rect.top) / cellH - (h - 1) * 0.5);
    const gx = Math.max(0, Math.min(GRID_COLS - w, rawX));
    const gy = Math.max(0, Math.min(GRID_ROWS - h, rawY));
    return { gx, gy };
  };

  const canDropOnChestSlot = (payload, targetIdx) => {
    if (targetIdx === null || targetIdx < 0 || targetIdx >= cap) return false;
    if (payload.source === 'equipped') return false;
    if (payload.source === 'chest' && payload.slotIdx === targetIdx) return true;
    const dst = slots[targetIdx];
    if (!dst) return true;
    if (payload.kind === 'item' && dst.kind === 'item' && dst.id === payload.id) {
      const maxStack = getMaxStack(GameData, 'item', payload.id);
      return (dst.qty || 1) < maxStack;
    }
    return false;
  };

  const canDropOnBagGrid = (payload, gx, gy) => {
    const properKey = payload.kind === 'item' ? getGridKeyForItem(GameData, payload.id) : 'bagGrid';
    if (properKey !== activeGridKey) return false;
    const gridArr = state[activeGridKey] || [];
    const ignoreUid = payload.source === 'grid' ? payload.uid : null;
    const chk = canPlaceAt(gridArr, gx, gy, payload.w, payload.h, ignoreUid);
    if (chk.fits) return true;
    if (payload.kind === 'item' && chk.inBounds && chk.overlappingUids.length === 1) {
      const other = gridArr.find((e) => e.uid === chk.overlappingUids[0]);
      if (other && other.kind === 'item' && other.id === payload.id) {
        return (other.qty || 1) < getMaxStack(GameData, 'item', payload.id);
      }
    }
    return false;
  };

  const startDrag = (e, payload) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const startX = e.clientX;
    const startY = e.clientY;
    const pointerId = e.pointerId;
    let moved = false;
    let ghostEl = null;

    const onMove = (ev) => {
      if (ev.pointerId !== pointerId) return;
      if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 7) return;

      if (!moved) {
        moved = true;
        hideTQTooltip();
        payload.el.classList.add('is-dragging');
        ghostEl = document.createElement('div');
        ghostEl.className = 'tq1-drag-ghost';
        ghostEl.style.width = '40px';
        ghostEl.style.height = '40px';
        ghostEl.innerHTML = iconHTML(payload.iconKey || 'roble', 36, 'tq1-art-img');
        document.body.appendChild(ghostEl);
      }

      if (ghostEl) {
        ghostEl.style.left = `${ev.clientX}px`;
        ghostEl.style.top = `${ev.clientY}px`;
      }

      clearHighlights();

      const overChestIdx = getChestSlotAtPoint(ev.clientX, ev.clientY);
      if (overChestIdx !== null) {
        const ok = canDropOnChestSlot(payload, overChestIdx);
        chestSlotEls[overChestIdx]?.classList.add(ok ? 'hl-ok' : 'hl-bad');
        return;
      }

      const overEq = getEqSlotAtPoint(ev.clientX, ev.clientY);
      if (overEq && payload.source === 'grid' && payload.gridKey === 'bagGrid') {
        const ok = GEAR_SLOT_META[payload.kind] && overEq.dataset.chestEq === payload.kind;
        overEq.classList.add(ok ? 'hl-ok' : 'hl-bad');
        return;
      }

      const gc = getBagCoordsAtPoint(ev.clientX, ev.clientY, payload.w, payload.h);
      if (gc) {
        const ok = canDropOnBagGrid(payload, gc.gx, gc.gy);
        const cls = ok ? 'hl-ok' : 'hl-bad';
        for (let dy = 0; dy < payload.h; dy++) {
          for (let dx = 0; dx < payload.w; dx++) {
            const idx = (gc.gy + dy) * GRID_COLS + (gc.gx + dx);
            bagCellNodes[idx]?.classList.add(cls);
          }
        }
      }
    };

    const finish = (ev) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);

      if (ghostEl) ghostEl.remove();
      payload.el.classList.remove('is-dragging');
      clearHighlights();

      // Toque rápido sin arrastrar -> transferir entre Baúl e Inventario/Materiales
      if (!moved) {
        if (payload.source === 'chest') {
          const res = refuge.withdrawChestSlotToGrid(c.uid, c, payload.slotIdx);
          if (!res.ok) ui.toast(res.reason);
          ui.refreshHUD();
          ui.renderModal();
        } else if (payload.source === 'grid') {
          const res = refuge.depositGridEntryToChestSlot(c.uid, c, payload.gridKey, payload.uid, null);
          if (!res.ok) ui.toast(res.reason);
          ui.refreshHUD();
          ui.renderModal();
        } else if (payload.source === 'equipped') {
          const res = unequipSlotToGrid(payload.slot);
          if (res.ok) {
            audio.playCraft();
            saveGame();
            bus.emit('state_changed');
          } else {
            audio.playError();
            ui.toast(res.reason || 'Sin espacio');
          }
          ui.refreshHUD();
          ui.renderModal();
        }
        return;
      }

      // Soltar en ranura del Baúl (estricto sin swap)
      const overChestIdx = getChestSlotAtPoint(ev.clientX, ev.clientY);
      if (overChestIdx !== null) {
        if (payload.source === 'chest') {
          const res = refuge.moveChestSlot(c.uid, c, payload.slotIdx, overChestIdx);
          if (!res.ok && res.reason) ui.toast(res.reason);
        } else if (payload.source === 'grid') {
          const res = refuge.depositGridEntryToChestSlot(c.uid, c, payload.gridKey, payload.uid, overChestIdx);
          if (!res.ok && res.reason) ui.toast(res.reason);
        } else {
          audio.playError();
        }
        ui.refreshHUD();
        ui.renderModal();
        return;
      }

      // Soltar en ranura de Equipamiento
      const overEq = getEqSlotAtPoint(ev.clientX, ev.clientY);
      if (overEq && payload.source === 'grid' && payload.gridKey === 'bagGrid') {
        const res = equipGridEntry(payload.uid, overEq.dataset.chestEq);
        if (res.ok) {
          audio.playDropMetal();
          saveGame();
          bus.emit('state_changed');
        } else {
          audio.playError();
        }
        ui.refreshHUD();
        ui.renderModal();
        return;
      }

      // Soltar en grilla de Inventario / Materiales (estricto sin swap)
      const gc = getBagCoordsAtPoint(ev.clientX, ev.clientY, payload.w, payload.h);
      if (gc) {
        if (payload.source === 'chest') {
          const res = refuge.withdrawChestSlotToGrid(c.uid, c, payload.slotIdx, activeGridKey, gc.gx, gc.gy);
          if (!res.ok && res.reason) ui.toast(res.reason);
        } else if (payload.source === 'grid') {
          const res = moveGridEntry(payload.uid, gc.gx, gc.gy, activeGridKey);
          if (res.ok) {
            audio.playPlant();
            saveGame();
          } else {
            audio.playError();
          }
        } else if (payload.source === 'equipped') {
          if (activeGridKey === 'bagGrid') {
            const res = unequipSlotToGrid(payload.slot, gc.gx, gc.gy);
            if (res.ok) {
              audio.playCraft();
              saveGame();
              bus.emit('state_changed');
            } else {
              audio.playError();
            }
          } else {
            audio.playError();
          }
        }
        ui.refreshHUD();
        ui.renderModal();
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  };

  // Wire eventos de las ranuras del Baúl
  chestSlotEls.forEach((el) => {
    const idx = Number(el.dataset.chestIdx);
    const entry = slots[idx];
    if (!entry) return;
    const meta = getChestEntryMeta(entry);
    const [w, h] = getEntrySize(GameData, entry.kind, entry.id);
    el.addEventListener('pointerdown', (e) => {
      startDrag(e, {
        source: 'chest',
        slotIdx: idx,
        kind: entry.kind,
        id: entry.id,
        w,
        h,
        iconKey: meta?.iconKey || 'roble',
        el
      });
    });
  });

  // Wire eventos de las 7 ranuras de equipamiento compactas
  eqSlotEls.forEach((el) => {
    const slotKey = el.dataset.chestEq;
    const eqId = state.equipment?.[slotKey];
    if (!eqId || eqId === 'none') return;
    const piece = stats[slotKey];
    if (!piece) return;
    const [w, h] = getEntrySize(GameData, slotKey, eqId);
    el.addEventListener('pointerdown', (e) => {
      startDrag(e, {
        source: 'equipped',
        slot: slotKey,
        kind: slotKey,
        id: eqId,
        w,
        h,
        iconKey: piece.iconKey,
        el
      });
    });
  });

  const renderBagGrid = () => {
    activeGridKey = ui.chestRightTab === 'materials' ? 'materialsGrid' : 'bagGrid';
    const used = getGridUsedCells(activeGridKey);
    const total = getGridTotalCells();
    if (bagCapEl) {
      bagCapEl.textContent = `${ui.chestRightTab === 'materials' ? 'Materiales' : 'Inventario'} ${used}/${total}`;
    }
    wrap.querySelectorAll('[data-chest-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.chestTab === ui.chestRightTab);
    });

    bagCellNodes = renderTetrisGrid(bagGridHost, ui, {
      gridKey: activeGridKey,
      allowDrag: true,
      onItemRightClick: (entry) => {
        const res = refuge.depositGridEntryToChestSlot(c.uid, c, activeGridKey, entry.uid, null);
        if (!res.ok) ui.toast(res.reason);
        ui.refreshHUD();
        ui.renderModal();
      },
      onDragStartItem: (e, dragPayload) => {
        startDrag(e, {
          source: 'grid',
          gridKey: activeGridKey,
          uid: dragPayload.uid,
          kind: dragPayload.kind,
          id: dragPayload.id,
          w: dragPayload.w,
          h: dragPayload.h,
          iconKey: dragPayload.meta?.iconKey || 'roble',
          el: dragPayload.el
        });
      }
    });
  };

  wrap.querySelectorAll('[data-chest-tab]').forEach((btn) => {
    btn.onclick = () => {
      const next = btn.dataset.chestTab;
      if (ui.chestRightTab === next) return;
      ui.chestRightTab = next;
      renderBagGrid();
    };
  });

  renderBagGrid();
}
