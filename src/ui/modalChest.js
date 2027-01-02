// ============================================================================
// Mercadere — Modal de Baúl Privado y Baúl Admin (v4.0 — Instancias +0..+9)
// - Baúl normal: doble panel horizontal, estricto no-swap, instancias y gemas.
// - Baúl Admin: grilla 6×4 de solo retiro para entregas directas por cuenta.
// ============================================================================

import {
  ADMIN_CHEST_SLOTS,
  GameData,
  WEAPON_GEMS,
  state,
  getPlayerStats,
  getEquippedGearPlus,
  getEquippedGearGem,
  getCurrentAccount,
  getAdminChestSlots,
  getAdminChestCount,
  claimAdminChestSlot,
  claimAllAdminChest,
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
  clampRefinePlus,
  getRarityInfo,
  getGearDef,
  getEntrySize,
  getMaxStack,
  getGridKeyForItem,
  getUnlockedGridCells,
  canPlaceAt
} from '../systems/inventoryGrid.js';
import { getRefineVisualTier } from '../data/upgrades.js';
import { refuge } from '../systems/refuge.js';
import { building } from '../systems/building.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { iconHTML, toolIconKey } from './icons.js';
import { renderTetrisGrid, hideTQTooltip } from './modalCharacter.js';
import { heroPreview3D } from '../render/heroPreview3d.js';

const EQUIP_ORDER = Object.freeze([
  { key: 'weapon', label: 'Arma', emptyIcon: 'slot_weapon' },
  { key: 'helmet', label: 'Casco', emptyIcon: 'slot_helmet' },
  { key: 'armor', label: 'Pecho', emptyIcon: 'slot_armor' },
  { key: 'gauntlets', label: 'Manos', emptyIcon: 'slot_gauntlets' },
  { key: 'legs', label: 'Piernas', emptyIcon: 'slot_legs' },
  { key: 'boots', label: 'Botas', emptyIcon: 'slot_boots' },
  { key: 'shield', label: 'Escudo', emptyIcon: 'slot_shield' }
]);

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getToolVisualTier(lv) {
  const n = Number(lv) || 0;
  if (n >= 6) return 4;
  if (n >= 5) return 3;
  if (n >= 3) return 2;
  if (n >= 2) return 1;
  return 0;
}

function cleanupOrphanGhosts() {
  document.querySelectorAll('.tq1-drag-ghost').forEach((g) => g.remove());
}

function getChestEntryMeta(slotData) {
  if (!slotData) return null;

  if (slotData.kind === 'item') {
    const it = GameData.itemMap?.[slotData.id];
    if (!it) return null;
    return {
      name: it.name,
      sub: `Ítem · ×${slotData.qty || 1}`,
      iconKey: it.iconKey || 'roble',
      rarity: it.rarity || 'common',
      short: null,
      plus: 0,
      gemObj: null,
      visualTier: 0,
      note: slotData.note || ''
    };
  }

  if (slotData.kind === 'tool') {
    const tDef = GameData.tools?.[slotData.id];
    if (!tDef) return null;
    const lv = Math.max(1, Math.min(6, Number(slotData.level) || 1));
    const tierObj = tDef.tiers?.[lv - 1];
    return {
      name: tierObj?.title || tDef.name || slotData.id,
      sub: `Herramienta · Nv.${lv}`,
      iconKey: toolIconKey(slotData.id, lv),
      rarity: lv >= 5 ? 'epic' : lv >= 3 ? 'rare' : lv >= 2 ? 'uncommon' : 'common',
      short: `N${lv}`,
      plus: 0,
      gemObj: null,
      visualTier: getToolVisualTier(lv),
      note: slotData.note || ''
    };
  }

  if (slotData.kind === 'wings' || slotData.kind === 'pet') {
    const plus = clampRefinePlus(slotData.refinePlus);
    const kindLbl = slotData.kind === 'wings' ? 'Alas' : 'Mascota';
    return {
      name: `${slotData.name || slotData.id}${plus > 0 ? ` +${plus}` : ''}`,
      sub: `${kindLbl} (Cosmético)`,
      iconKey: slotData.iconKey || 'gold_coin',
      rarity: slotData.rarity || 'mythic',
      short: plus > 0 ? `+${plus}` : kindLbl.slice(0, 3).toUpperCase(),
      plus,
      gemObj: null,
      visualTier: getRefineVisualTier(plus),
      note: slotData.note || ''
    };
  }

  const gDef = getGearDef(GameData, slotData.kind, slotData.id);
  if (!gDef) return null;
  const plus = clampRefinePlus(slotData.refinePlus);
  const gemObj =
    slotData.kind === 'weapon' && slotData.gemId ? WEAPON_GEMS[slotData.gemId] || null : null;
  const slotLabel = GEAR_SLOT_META[slotData.kind]?.label || slotData.kind;

  return {
    name: `${gDef.name}${plus > 0 ? ` +${plus}` : ''}`,
    sub: `${slotLabel}${gemObj ? ` · ♦ ${gemObj.name}` : ''}`,
    iconKey: gDef.iconKey || `slot_${slotData.kind}`,
    rarity: gDef.rarity || 'common',
    short: plus > 0 ? `+${plus}` : null,
    plus,
    gemObj,
    visualTier: getRefineVisualTier(plus),
    note: slotData.note || ''
  };
}

function buildCompactEquipRowHTML(stats) {
  return EQUIP_ORDER.map((s) => {
    const piece =
      s.key === 'shield' && stats.offHandWeapon && stats.offHandWeapon.id !== 'none'
        ? stats.offHandWeapon
        : stats[s.key];
    const isOffWeapon = s.key === 'shield' && Boolean(stats.offHandWeapon && stats.offHandWeapon.id !== 'none');
    const filled = Boolean(piece && piece.id !== 'none');
    const rar = filled ? getRarityInfo(piece.rarity) : null;
    const plus = filled ? getEquippedGearPlus(s.key) : 0;
    const gemId = filled && (s.key === 'weapon' || isOffWeapon) ? getEquippedGearGem(s.key) : null;
    const gemObj = gemId ? WEAPON_GEMS[gemId] || null : null;
    const vTier = filled ? getRefineVisualTier(plus) : 0;
    const refCls = vTier > 0 ? `refine-tier-${vTier}` : '';
    const styleAttr = filled ? `style="border-color:${rar.border};background:${rar.bg}"` : '';
    const slotLabel = isOffWeapon ? 'Arma 2' : s.label;
    const titleStr = filled
      ? `${slotLabel}: ${piece.name}${plus > 0 ? ` +${plus}` : ''}${gemObj ? ` (♦ ${gemObj.name})` : ''}`
      : `${slotLabel}: Vacío`;

    return `
      <div
        class="chest-eq-slot ${filled ? 'filled' : 'empty'} ${refCls}"
        data-chest-eq="${s.key}"
        ${styleAttr}
        title="${escapeHtml(titleStr)}"
      >
        <span class="chest-eq-lbl">${slotLabel}</span>
        <div class="chest-eq-art">${iconHTML(filled ? piece.iconKey : s.emptyIcon, 28, 'tq1-art-img')}</div>
        ${gemObj ? `<span style="position:absolute;bottom:1px;left:2px;font-size:8px;color:${gemObj.color};text-shadow:0 1px 2px #000;z-index:4;pointer-events:none">♦</span>` : ''}
        ${plus > 0 ? `<span style="position:absolute;bottom:0;right:2px;font-size:8px;font-weight:800;color:#f8ca54;text-shadow:0 1px 2px #000;z-index:4;pointer-events:none">+${plus}</span>` : ''}
      </div>
    `;
  }).join('');
}

// ============================================================================
// 1. BAÚL NORMAL DE EDIFICIO (DEPÓSITO + RETIRO ESTRICTO NO-SWAP)
// ============================================================================
export function renderChestModal(ui, titleEl, tabsEl, bodyEl) {
  cleanupOrphanGhosts();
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
      const refCls = meta?.visualTier > 0 ? `refine-tier-${meta.visualTier}` : '';
      chestCellsHtml.push(`
        <div
          class="chest-cell filled ${refCls}"
          data-chest-idx="${i}"
          style="border-color:${rar.border};background:linear-gradient(180deg, ${rar.bg}, rgba(10,9,8,0.92))"
          title="${escapeHtml(meta?.name || entry.id)}"
        >
          ${meta?.short ? `<span class="chest-cell-tag">${escapeHtml(meta.short)}</span>` : ''}
          ${meta?.gemObj ? `<span style="position:absolute;top:1px;right:2px;font-size:8px;color:${meta.gemObj.color};text-shadow:0 1px 2px #000;z-index:4;pointer-events:none">♦</span>` : ''}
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
    const unlockedCells = getUnlockedGridCells(state);
    const chk = canPlaceAt(gridArr, gx, gy, payload.w, payload.h, ignoreUid, unlockedCells);
    if (chk.locked) return false;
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

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', abort);
      window.removeEventListener('blur', abort);
    };

    const abort = () => {
      cleanup();
      if (ghostEl) ghostEl.remove();
      payload.el.classList.remove('is-dragging');
      clearHighlights();
    };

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
      cleanup();
      if (ghostEl) ghostEl.remove();
      payload.el.classList.remove('is-dragging');
      clearHighlights();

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
            heroPreview3D?.syncEquipment?.();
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

      const overEq = getEqSlotAtPoint(ev.clientX, ev.clientY);
      if (overEq && payload.source === 'grid' && payload.gridKey === 'bagGrid') {
        const res = equipGridEntry(payload.uid, overEq.dataset.chestEq);
        if (res.ok) {
          audio.playDropMetal();
          saveGame();
          heroPreview3D?.syncEquipment?.();
          bus.emit('state_changed');
        } else {
          audio.playError();
        }
        ui.refreshHUD();
        ui.renderModal();
        return;
      }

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
              heroPreview3D?.syncEquipment?.();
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
    window.addEventListener('pointercancel', abort);
    window.addEventListener('blur', abort);
  };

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

// ============================================================================
// 2. BAÚL ADMIN DE LA ISLA PRIVADA (GRILLA 6×4 · SOLO RETIRO POR CUENTA)
// ============================================================================
export function renderAdminChestModal(ui, titleEl, tabsEl, bodyEl) {
  cleanupOrphanGhosts();
  hideTQTooltip();
  tabsEl.innerHTML = '';

  if (!ui.chestRightTab || !['inventory', 'materials'].includes(ui.chestRightTab)) {
    ui.chestRightTab = 'inventory';
  }

  const acc = getCurrentAccount();
  const slots = getAdminChestSlots(acc.id);
  const usedCount = getAdminChestCount(acc.id);
  const stats = getPlayerStats();

  titleEl.textContent = `Baúl Admin — ${acc.name}`;

  const wrap = document.createElement('div');
  wrap.className = 'chest-two-col';

  const cellsHtml = [];
  for (let i = 0; i < ADMIN_CHEST_SLOTS; i++) {
    const entry = slots[i] || null;
    if (!entry) {
      cellsHtml.push(`<div class="chest-cell empty" data-admin-idx="${i}"></div>`);
    } else {
      const meta = getChestEntryMeta(entry);
      const rar = getRarityInfo(meta?.rarity || 'common');
      const refCls = meta?.visualTier > 0 ? `refine-tier-${meta.visualTier}` : '';
      const tip = `${meta?.name || entry.id}${meta?.sub ? ` · ${meta.sub}` : ''}${meta?.note ? ` — "${meta.note}"` : ''} (Tocá para retirar)`;
      cellsHtml.push(`
        <div
          class="chest-cell filled ${refCls}"
          data-admin-idx="${i}"
          style="border-color:${rar.border};background:linear-gradient(180deg, ${rar.bg}, rgba(10,9,8,0.94));cursor:pointer"
          title="${escapeHtml(tip)}"
        >
          ${meta?.short ? `<span class="chest-cell-tag">${escapeHtml(meta.short)}</span>` : ''}
          ${meta?.gemObj ? `<span style="position:absolute;top:1px;right:2px;font-size:8px;color:${meta.gemObj.color};text-shadow:0 1px 2px #000;z-index:4;pointer-events:none">♦</span>` : ''}
          <div class="chest-cell-art">${iconHTML(meta?.iconKey || 'bag_cargo', 34, 'tq1-art-img')}</div>
          ${entry.kind === 'item' && (entry.qty || 1) > 1 ? `<span class="chest-cell-qty">${entry.qty}</span>` : ''}
        </div>
      `);
    }
  }

  wrap.innerHTML = `
    <section class="chest-col-left" aria-label="Baúl Admin (Solo Retiro)">
      <div class="chest-col-head">
        <span class="chest-col-title">📦 Baúl Admin <small>${usedCount}/${ADMIN_CHEST_SLOTS}</small></span>
        <button type="button" class="tq1-mini-btn active" id="btn-admin-claim-all" ${usedCount === 0 ? 'disabled' : ''}>Retirar Todo</button>
      </div>
      <div class="chest-grid-6" id="admin-chest-grid">${cellsHtml.join('')}</div>
      <div style="font-size:9.5px;color:var(--text-muted);padding:2px 3px;line-height:1.25">
        ${
          usedCount > 0
            ? 'Tocá cualquier entrega para pasarla a tu inventario (solo retiro).'
            : 'No tenés entregas pendientes en este momento.'
        }
      </div>
    </section>

    <section class="chest-col-right" aria-label="Equipo e Inventario">
      <div class="chest-eq-strip" id="admin-eq-strip">
        ${buildCompactEquipRowHTML(stats)}
      </div>

      <div class="chest-bag-box">
        <div class="tq1-bag-switchbar">
          <div class="tq1-seg-tabs">
            <button type="button" class="tq1-seg-btn ${ui.chestRightTab === 'inventory' ? 'active' : ''}" data-chest-tab="inventory">Inventario</button>
            <button type="button" class="tq1-seg-btn ${ui.chestRightTab === 'materials' ? 'active' : ''}" data-chest-tab="materials">Materiales</button>
            <button type="button" class="tq1-seg-btn is-disabled" disabled aria-disabled="true">Estadísticas</button>
          </div>
          <span class="tq1-cap-txt" id="admin-bag-cap"></span>
        </div>
        <div class="chest-grid-host-wrap">
          <div id="admin-bag-grid-host"></div>
        </div>
      </div>
    </section>
  `;

  bodyEl.appendChild(wrap);

  const bagGridHost = wrap.querySelector('#admin-bag-grid-host');
  const bagCapEl = wrap.querySelector('#admin-bag-cap');

  // Retirar una entrega al tocar su casillero
  wrap.querySelectorAll('[data-admin-idx]').forEach((el) => {
    const idx = Number(el.dataset.adminIdx);
    const entry = slots[idx];
    if (!entry) return;
    el.onclick = () => {
      const meta = getChestEntryMeta(entry);
      const res = claimAdminChestSlot(idx, acc.id);
      if (res.ok) {
        audio.playUpgrade();
        ui.toast(`📦 Retirado: ${meta?.name || entry.id}`);
        bus.emit('state_changed');
        ui.refreshHUD();
        ui.renderModal();
      } else {
        audio.playError();
        ui.toast(res.reason || 'Sin espacio en tu inventario.');
      }
    };
  });

  // Retirar todo
  wrap.querySelector('#btn-admin-claim-all')?.addEventListener('click', () => {
    const res = claimAllAdminChest(acc.id);
    if (res.ok) {
      audio.playUpgrade();
      const remTxt = res.remainingCount > 0 ? ` (${res.remainingCount} sin espacio)` : '';
      ui.toast(`📦 Retiraste ${res.claimedCount} envíos${remTxt}`);
      bus.emit('state_changed');
      ui.refreshHUD();
      ui.renderModal();
    } else {
      audio.playError();
      ui.toast('Sin espacio en tu inventario para retirar.');
    }
  });

  const renderBagGrid = () => {
    const activeGridKey = ui.chestRightTab === 'materials' ? 'materialsGrid' : 'bagGrid';
    const used = getGridUsedCells(activeGridKey);
    const total = getGridTotalCells();
    if (bagCapEl) {
      bagCapEl.textContent = `${ui.chestRightTab === 'materials' ? 'Materiales' : 'Inventario'} ${used}/${total}`;
    }
    wrap.querySelectorAll('[data-chest-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.chestTab === ui.chestRightTab);
    });

    renderTetrisGrid(bagGridHost, ui, {
      gridKey: activeGridKey,
      allowDrag: false,
      onItemRightClick: (entry) => {
        if (GEAR_SLOT_META[entry.kind]) {
          const res = equipGridEntry(entry.uid);
          if (res.ok) {
            audio.playDropMetal();
            saveGame();
            heroPreview3D?.syncEquipment?.();
            bus.emit('state_changed');
            ui.refreshHUD();
            ui.renderModal();
          } else {
            audio.playError();
          }
        }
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
