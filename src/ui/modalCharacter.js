// ============================================================================
// Mercadere — Ventana Única de Personaje e Inventario estilo Titan Quest 1
// 3 ZONAS SIEMPRE VISIBLES AL MISMO TIEMPO, CERO PESTAÑAS, CERO FILTROS:
//   1. Arriba-Izquierda: Figura 3D del héroe + 7 slots proporcionales
//   2. Arriba-Derecha: Estadísticas compactas, armadura por zona, atributos, res.
//   3. Abajo (ancho completo): Cuadrícula real 12×5 estilo Tetris + Auto-ordenar + Oro
// ============================================================================

import {
  GameData,
  state,
  getPlayerStats,
  getGearUpgradeLevel,
  getGridUsedCells,
  getGridTotalCells,
  getRankTitle,
  allocateAttribute,
  useConsumable,
  moveGridEntry,
  equipGridEntry,
  unequipSlotToGrid,
  removeGridEntry,
  sortBagGrid,
  saveGame
} from '../core/state.js';
import {
  GRID_COLS,
  GRID_ROWS,
  GEAR_SLOT_META,
  getRarityInfo,
  getEntryMeta,
  getGearDef,
  canPlaceAt
} from '../systems/inventoryGrid.js';
import { worldLoot } from '../systems/loot.js';
import { crafting } from '../systems/crafting.js';
import { building } from '../systems/building.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { iconHTML } from './icons.js';
import { heroPreview3D } from '../render/heroPreview3d.js';

let pinnedTooltipUid = null;
let dragState = null;

export function hideTQTooltip() {
  const el = document.getElementById('tq-tooltip');
  if (el) {
    el.classList.add('hidden');
    el.classList.remove('pinned');
    el.innerHTML = '';
  }
  pinnedTooltipUid = null;
}

function positionTooltip(el, clientX, clientY) {
  const pad = 10;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const rect = el.getBoundingClientRect();
  let left = clientX + 14;
  let top = clientY + 12;
  if (left + rect.width + pad > vw) left = Math.max(pad, clientX - rect.width - 14);
  if (top + rect.height + pad > vh) top = Math.max(pad, vh - rect.height - pad);
  el.style.left = `${Math.round(left)}px`;
  el.style.top = `${Math.round(top)}px`;
}

function buildComparisonHTML(slot, itemDef) {
  if (!slot || !itemDef || !GEAR_SLOT_META[slot]) return '';
  const eqId = state.equipment[slot];
  if (!eqId || eqId === 'none' || eqId === itemDef.id) return '';
  const eqDef = getGearDef(GameData, slot, eqId);
  if (!eqDef) return '';

  const diffs = [];
  const pushDiff = (label, a, b, suffix = '') => {
    const d = (a || 0) - (b || 0);
    if (d === 0) return;
    const cls = d > 0 ? 'tq-cmp-up' : 'tq-cmp-dn';
    diffs.push(`<span class="${cls}">${label} ${d > 0 ? `+${d}` : d}${suffix} ${d > 0 ? '▲' : '▼'}</span>`);
  };
  pushDiff('ATK', itemDef.atk, eqDef.atk);
  pushDiff('DEF', itemDef.def, eqDef.def);
  pushDiff('HP', itemDef.bonusHp, eqDef.bonusHp);
  pushDiff('Bloq', itemDef.blockPct, eqDef.blockPct, '%');
  if (diffs.length === 0) return '';
  return `<div class="tq-tt-cmp"><span class="tq-tt-muted">vs ${eqDef.name}:</span> ${diffs.join(' · ')}</div>`;
}

export function showTQTooltip(ui, opts, clientX, clientY, pin = false) {
  const el = document.getElementById('tq-tooltip');
  if (!el || !opts) return;

  const { source, slot, entry, itemDef, rarity, name, desc, sellPrice, w, h, qty } = opts;
  const rar = getRarityInfo(rarity);
  const lines = [];

  if (itemDef?.atk) lines.push(`<span>Daño</span><strong>+${itemDef.atk} ATK</strong>`);
  if (itemDef?.attackSpeed) lines.push(`<span>Vel. Ataque</span><strong>${itemDef.attackSpeed}/s</strong>`);
  if (itemDef?.crit) lines.push(`<span>Crítico</span><strong>+${Math.round(itemDef.crit * 100)}%</strong>`);
  if (itemDef?.def) lines.push(`<span>Armadura (${GEAR_SLOT_META[slot]?.zone || 'Zona'})</span><strong>+${itemDef.def} DEF</strong>`);
  if (itemDef?.bonusHp) lines.push(`<span>Salud</span><strong>+${itemDef.bonusHp} HP</strong>`);
  if (itemDef?.blockPct) lines.push(`<span>Bloqueo</span><strong>+${itemDef.blockPct}%</strong>`);
  if (itemDef?.healHp) lines.push(`<span>Curación</span><strong>+${itemDef.healHp} HP</strong>`);
  if (itemDef?.healEnergy) lines.push(`<span>Energía</span><strong>+${itemDef.healEnergy} EN</strong>`);
  if (itemDef?.resist) {
    const resStr = Object.entries(itemDef.resist)
      .filter(([, v]) => v > 0)
      .map(([k, v]) => `${k === 'fire' ? 'Fuego' : k === 'cold' ? 'Frío' : k === 'poison' ? 'Veneno' : 'Perf.'} +${v}%`)
      .join(' · ');
    if (resStr) lines.push(`<span>Resistencias</span><strong style="color:#86efac">${resStr}</strong>`);
  }

  const slotLabel = slot && GEAR_SLOT_META[slot]
    ? `${GEAR_SLOT_META[slot].label}${w && h ? ` · ${w}×${h}` : ''}`
    : itemDef?.category === 'consumable'
      ? 'Consumible · 1×1'
      : itemDef?.category === 'forge_part'
        ? 'Pieza Especial de Forja · 1×1'
        : itemDef?.category === 'seed'
          ? 'Semilla · 1×1'
          : itemDef?.category === 'building'
            ? 'Plano de Obra · 1×1'
            : 'Objeto · 1×1';

  const compareHtml = (source === 'grid' || source === 'shop' || source === 'buyback') && slot ? buildComparisonHTML(slot, itemDef) : '';

  let actionsHtml = '';
  if (pin) {
    const btns = [];
    if (source === 'grid' && entry) {
      if (GEAR_SLOT_META[entry.kind]) {
        btns.push(`<button type="button" class="tq-tt-btn primary" data-tt-act="equip">Equipar</button>`);
      } else if (itemDef?.category === 'consumable') {
        btns.push(`<button type="button" class="tq-tt-btn primary" data-tt-act="use">Usar</button>`);
      } else if (itemDef?.category === 'seed') {
        btns.push(`<button type="button" class="tq-tt-btn primary" data-tt-act="seed">Sembrar</button>`);
      } else if (itemDef?.category === 'building') {
        btns.push(`<button type="button" class="tq-tt-btn primary" data-tt-act="place">Colocar</button>`);
      }
      btns.push(`<button type="button" class="tq-tt-btn danger" data-tt-act="drop">Soltar</button>`);
    } else if (source === 'equipped' && slot) {
      btns.push(`<button type="button" class="tq-tt-btn primary" data-tt-act="unequip">Desequipar</button>`);
      btns.push(`<button type="button" class="tq-tt-btn danger" data-tt-act="drop_eq">Soltar</button>`);
    }
    if (btns.length > 0) {
      actionsHtml = `<div class="tq-tt-actions">${btns.join('')}</div>`;
    }
  } else {
    const hint = source === 'grid'
      ? (ui?.currentModal === 'market'
        ? 'Clic o clic derecho para vender'
        : GEAR_SLOT_META[entry?.kind] ? 'Arrastra o doble clic para equipar' : itemDef?.category === 'consumable' ? 'Clic derecho / doble clic para usar' : 'Arrastra para reubicar')
      : source === 'shop'
        ? 'Clic o clic derecho para comprar'
        : source === 'buyback'
          ? 'Clic o clic derecho para recomprar'
          : 'Arrastra a la grilla o clic derecho para quitar';
    actionsHtml = `<div class="tq-tt-hint">${hint}</div>`;
  }

  el.innerHTML = `
    <div class="tq-tt-title" style="color:${rar.color}">${name}${qty > 1 ? ` <span class="tq-tt-qty">×${qty}</span>` : ''}</div>
    <div class="tq-tt-sub">${rar.label} · ${slotLabel}</div>
    ${lines.length ? `<div class="tq-tt-stats">${lines.map((l) => `<div class="tq-tt-stat">${l}</div>`).join('')}</div>` : ''}
    ${compareHtml}
    ${desc ? `<div class="tq-tt-desc">${desc}</div>` : ''}
    ${sellPrice > 0 ? `<div class="tq-tt-val">Valor: <span>${sellPrice} Oro</span></div>` : ''}
    ${actionsHtml}
  `;

  el.style.borderColor = rar.border;
  el.classList.remove('hidden');
  el.classList.toggle('pinned', pin);
  positionTooltip(el, clientX, clientY);

  if (pin) {
    pinnedTooltipUid = entry?.uid || `eq:${slot}`;
    el.querySelectorAll('[data-tt-act]').forEach((btn) => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        const act = btn.dataset.ttAct;
        hideTQTooltip();
        if (act === 'equip' && entry) {
          handleEquipFromGrid(ui, entry.uid);
        } else if (act === 'unequip' && slot) {
          handleUnequipSlot(ui, slot);
        } else if (act === 'use' && entry) {
          const res = useConsumable(entry.id);
          if (res) {
            audio.playPotion();
            ui.toast(`${res.item.name}: +${res.hpGained} HP · +${res.enGained} EN`);
            ui.refreshHUD();
            ui.renderModal();
          }
        } else if (act === 'seed' && entry) {
          state.activeSeedId = entry.id;
          audio.playPlant();
          ui.toast(`Semilla activa: ${name}`);
          ui.renderModal();
        } else if (act === 'place' && entry) {
          ui.closeModal();
          building.startPlacementFromInventory(entry.id, ui.world);
        } else if (act === 'drop' && entry) {
          dropGridEntryToWorld(ui, entry.uid);
        } else if (act === 'drop_eq' && slot) {
          dropEquippedToWorld(ui, slot);
        }
      };
    });
  }
}

function handleEquipFromGrid(ui, uid, forcedSlot = null) {
  const res = equipGridEntry(uid, forcedSlot);
  if (!res.ok) {
    audio.playError();
    ui.toast(res.reason || 'No se pudo equipar');
    return false;
  }
  audio.playDropMetal();
  saveGame();
  heroPreview3D.syncEquipment();
  bus.emit('state_changed');
  ui.refreshHUD();
  ui.renderModal();
  return true;
}

function handleUnequipSlot(ui, slot, targetX = null, targetY = null) {
  const res = unequipSlotToGrid(slot, targetX, targetY);
  if (!res.ok) {
    audio.playError();
    ui.toast(res.reason || 'Sin espacio en la cuadrícula 12×5');
    return false;
  }
  audio.playCraft();
  saveGame();
  heroPreview3D.syncEquipment();
  bus.emit('state_changed');
  ui.refreshHUD();
  ui.renderModal();
  return true;
}

function dropGridEntryToWorld(ui, uid) {
  const removed = removeGridEntry(uid);
  if (!removed) return;
  const p = ui.world?.player || { x: 800, y: 635 };
  if (removed.kind === 'item') {
    worldLoot.spawnItem(p.x, p.y, removed.id, removed.qty || 1, ui.world?.island, 0.7);
  } else if (GEAR_SLOT_META[removed.kind]) {
    worldLoot.spawnGear(p.x, p.y, removed.kind, removed.id, ui.world?.island, 0.7);
  }
  audio.playDropMetal();
  saveGame();
  bus.emit('state_changed');
  ui.refreshHUD();
  ui.renderModal();
}

function dropEquippedToWorld(ui, slot) {
  const curId = state.equipment[slot];
  if (!curId || curId === 'none') return;
  const meta = GEAR_SLOT_META[slot];
  if (!meta) return;
  state.equipment[slot] = meta.fallback;
  if (slot === 'weapon' && state.equipment.activeHand === 'weapon') {
    state.equipment.activeHand = 'none';
  }
  const p = ui.world?.player || { x: 800, y: 635 };
  worldLoot.spawnGear(p.x, p.y, slot, curId, ui.world?.island, 0.7);
  audio.playDropMetal();
  saveGame();
  heroPreview3D.syncEquipment();
  bus.emit('state_changed');
  ui.refreshHUD();
  ui.renderModal();
}

function buildPaperSlotHTML(slotKey, sizeClass, pieceDef, extraBadge = '') {
  const filled = Boolean(pieceDef && pieceDef.id !== 'none');
  const rar = filled ? getRarityInfo(pieceDef.rarity) : null;
  const emptyIconMap = {
    helmet: 'slot_helmet',
    armor: 'slot_armor',
    gauntlets: 'slot_gauntlets',
    legs: 'slot_legs',
    boots: 'slot_boots',
    weapon: 'slot_weapon',
    shield: 'slot_shield'
  };
  const label = GEAR_SLOT_META[slotKey]?.label || slotKey;
  const shortLabelMap = {
    helmet: 'Casco',
    armor: 'Pecho',
    gauntlets: 'Manos',
    legs: 'Piernas',
    boots: 'Botas',
    weapon: 'Arma',
    shield: 'Escudo'
  };
  const shortLabel = shortLabelMap[slotKey] || label;
  const iconKey = filled ? pieceDef.iconKey : emptyIconMap[slotKey];
  const styleAttr = filled
    ? `style="border-color:${rar.border};background:${rar.bg}"`
    : '';

  return `
    <div
      class="tq1-slot ${sizeClass} ${filled ? 'filled' : 'empty'}"
      data-eq-slot="${slotKey}"
      ${styleAttr}
      aria-label="${label}: ${filled ? pieceDef.name : 'Vacío'}"
    >
      <span class="tq1-slot-lbl">${shortLabel}</span>
      <div class="tq1-slot-art">${iconHTML(iconKey, 48, 'tq1-art-img')}</div>
      ${extraBadge ? `<span class="tq1-slot-plus">${extraBadge}</span>` : ''}
    </div>
  `;
}

/**
 * Render reusable 12×5 Tetris Grid (used in both Character Window and Merchant side-by-side)
 */
export function renderTetrisGrid(container, ui, options = {}) {
  const {
    allowDrag = true,
    onItemClick = null,
    onItemRightClick = null,
    onDragStartItem = null,
    getItemTooltipExtra = null
  } = options;

  container.innerHTML = '';
  container.className = 'tq1-grid-12x5';
  container.style.setProperty('--cols', GRID_COLS);
  container.style.setProperty('--rows', GRID_ROWS);

  // 1. Background 60 recessed cells
  const cellNodes = [];
  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      const cell = document.createElement('div');
      cell.className = 'tq1-cell-bg';
      cell.dataset.gx = String(x);
      cell.dataset.gy = String(y);
      cell.style.gridColumn = String(x + 1);
      cell.style.gridRow = String(y + 1);
      container.appendChild(cell);
      cellNodes.push(cell);
    }
  }

  // 2. Placed items spanning their exact w × h footprint
  for (const entry of state.bagGrid || []) {
    const meta = getEntryMeta(GameData, entry);
    if (!meta) continue;
    const rar = getRarityInfo(meta.rarity);
    const el = document.createElement('div');
    el.className = `tq1-item ${GEAR_SLOT_META[entry.kind] ? 'is-gear' : 'is-item'}`;
    el.dataset.uid = entry.uid;
    el.style.gridColumn = `${entry.x + 1} / span ${entry.w}`;
    el.style.gridRow = `${entry.y + 1} / span ${entry.h}`;
    el.style.borderColor = rar.border;
    el.style.background = `linear-gradient(180deg, ${rar.bg}, rgba(10, 9, 8, 0.92))`;

    const isSeedActive = entry.kind === 'item' && entry.id === state.activeSeedId && meta.def?.category === 'seed';
    const plusLv = entry.kind === 'weapon' ? Math.max(0, getGearUpgradeLevel('weapon', entry.id) - 1) : 0;

    el.innerHTML = `
      <div class="tq1-item-art">${iconHTML(meta.iconKey, 48, 'tq1-art-img')}</div>
      ${entry.qty > 1 ? `<span class="tq1-item-qty">${entry.qty}</span>` : ''}
      ${plusLv > 0 ? `<span class="tq1-item-plus">+${plusLv}</span>` : ''}
      ${isSeedActive ? `<span class="tq1-item-tag">★</span>` : ''}
    `;

    const buildTooltipOpts = () => {
      const extra = getItemTooltipExtra ? getItemTooltipExtra(entry, meta) : {};
      return {
        source: 'grid',
        slot: GEAR_SLOT_META[entry.kind] ? entry.kind : null,
        entry,
        itemDef: meta.def,
        rarity: meta.rarity,
        name: meta.name,
        desc: extra.desc ?? meta.desc,
        sellPrice: extra.sellPrice ?? meta.sellPrice,
        w: entry.w,
        h: entry.h,
        qty: entry.qty
      };
    };

    // Hover tooltip (desktop)
    el.addEventListener('pointerenter', (e) => {
      if (dragState || e.pointerType === 'touch' || pinnedTooltipUid) return;
      showTQTooltip(ui, buildTooltipOpts(), e.clientX, e.clientY, false);
    });
    el.addEventListener('pointermove', (e) => {
      if (dragState || e.pointerType === 'touch' || pinnedTooltipUid) return;
      const tt = document.getElementById('tq-tooltip');
      if (tt && !tt.classList.contains('hidden')) positionTooltip(tt, e.clientX, e.clientY);
    });
    el.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'touch' || pinnedTooltipUid) return;
      hideTQTooltip();
    });

    // Right-click instant action
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      hideTQTooltip();
      if (onItemRightClick) {
        onItemRightClick(entry, meta, e);
      } else {
        quickActivateGridEntry(ui, entry, meta);
      }
    });

    // Double-click instant equip/use
    el.addEventListener('dblclick', (e) => {
      e.preventDefault();
      hideTQTooltip();
      if (onItemRightClick) {
        onItemRightClick(entry, meta, e);
      } else {
        quickActivateGridEntry(ui, entry, meta);
      }
    });

    if (allowDrag && onDragStartItem) {
      el.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        onDragStartItem(e, {
          source: 'grid',
          uid: entry.uid,
          kind: entry.kind,
          id: entry.id,
          w: entry.w,
          h: entry.h,
          meta,
          el,
          tooltipOpts: buildTooltipOpts()
        });
      });
    } else if (onItemClick) {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        onItemClick(entry, meta, e);
      });
    }

    container.appendChild(el);
  }

  return cellNodes;
}

function quickActivateGridEntry(ui, entry, meta) {
  if (!entry) return;
  if (GEAR_SLOT_META[entry.kind]) {
    handleEquipFromGrid(ui, entry.uid);
  } else if (meta?.def?.category === 'consumable') {
    const res = useConsumable(entry.id);
    if (res) {
      audio.playPotion();
      ui.toast(`${res.item.name}: +${res.hpGained} HP · +${res.enGained} EN`);
      ui.refreshHUD();
      ui.renderModal();
    }
  } else if (meta?.def?.category === 'seed') {
    state.activeSeedId = entry.id;
    audio.playPlant();
    ui.toast(`Semilla equipada: ${meta.name}`);
    ui.renderModal();
  } else if (meta?.def?.category === 'building') {
    ui.closeModal();
    building.startPlacementFromInventory(entry.id, ui.world);
  }
}

export function renderCharacterModal(ui, titleEl, tabsEl, bodyEl) {
  hideTQTooltip();
  // CERO pestañas superiores en la ventana del Héroe/Inventario
  tabsEl.innerHTML = '';

  if (!ui.bagView || !['grid', 'tools', 'buildings'].includes(ui.bagView)) {
    ui.bagView = 'grid';
  }

  const stats = getPlayerStats();
  const xpNeeded = state.level * 120;
  const xpPct = Math.max(0, Math.min(100, Math.round((state.xp / xpNeeded) * 100)));
  const hasPts = state.attrPoints > 0;
  const usedCells = getGridUsedCells();
  const totalCells = getGridTotalCells();

  titleEl.textContent = `Héroe e Inventario — Nv.${state.level}`;

  const activeSetPill = (stats.activeSets || [])
    .map((s) => `<span class="tq1-set-pill ${s.active ? 'active' : ''}" title="${s.bonusDesc}">${s.name} ${s.count}/${s.needed}</span>`)
    .join('');

  // Contadores de kits portátiles en Herramientas y Edificios
  const toolKitItems = GameData.items.filter((i) => i.category === 'building' && i.invGroup === 'tools');
  const bldKitItems = GameData.items.filter((i) => i.category === 'building' && i.invGroup === 'buildings');
  const ownedToolsCount = Object.values(state.tools || {}).filter((lv) => lv > 0).length +
    toolKitItems.reduce((s, it) => s + (state.inventory[it.id] || 0), 0);
  const ownedBldsCount = bldKitItems.reduce((s, it) => s + (state.inventory[it.id] || 0), 0);

  const wrap = document.createElement('div');
  wrap.className = 'tq1-window';
  wrap.innerHTML = `
    <!-- ZONA SUPERIOR: 2 PANELES SIEMPRE VISIBLES -->
    <div class="tq1-top-row">
      <!-- 1. ARRIBA A LA IZQUIERDA: PERSONAJE + 7 RANURAS PROPORCIONALES -->
      <section class="tq1-paperdoll" aria-label="Equipo del Personaje">
        <div class="tq1-doll-layout">
          <!-- Izquierda: Arma (2×4) + Guantes (2×2) -->
          <div class="tq1-col-side">
            ${buildPaperSlotHTML('weapon', 'sz-2x4', stats.weapon, stats.weaponRefinePlus > 0 ? `+${stats.weaponRefinePlus}` : '')}
            ${buildPaperSlotHTML('gauntlets', 'sz-2x2', stats.gauntlets)}
          </div>

          <!-- Centro: Casco (2×2) + Figura 3D en vivo + Pantalones (2×2) y Botas (2×2) -->
          <div class="tq1-col-center">
            <div class="tq1-head-slot-row">
              ${buildPaperSlotHTML('helmet', 'sz-2x2', stats.helmet)}
            </div>
            <div class="tq1-hero-stage">
              <div id="tq-hero-3d-host" class="tq1-hero-3d-host" title="Arrastra para rotar al héroe"></div>
              <button type="button" class="tq1-rot-btn left" id="tq-rot-left" title="Girar izquierda">‹</button>
              <button type="button" class="tq1-rot-btn right" id="tq-rot-right" title="Girar derecha">›</button>
            </div>
            <div class="tq1-lower-slots">
              ${buildPaperSlotHTML('legs', 'sz-2x2', stats.legs)}
              ${buildPaperSlotHTML('boots', 'sz-2x2', stats.boots)}
            </div>
          </div>

          <!-- Derecha: Escudo (2×3) + Pechera (2×3) -->
          <div class="tq1-col-side">
            ${buildPaperSlotHTML('shield', 'sz-2x3', stats.shield)}
            ${buildPaperSlotHTML('armor', 'sz-2x3', stats.armor)}
          </div>
        </div>
      </section>

      <!-- 2. ARRIBA A LA DERECHA: ESTADÍSTICAS COMPACTAS SIEMPRE VISIBLES -->
      <section class="tq1-stats" aria-label="Estadísticas del Personaje">
        <div class="tq1-stats-head">
          <div>
            <div class="tq1-hero-name">Héroe del Egeo</div>
            <div class="tq1-hero-rank">${getRankTitle()}</div>
          </div>
          <div class="tq1-hero-lv">
            <span>Nv.<strong>${state.level}</strong></span>
            <small>${state.xp}/${xpNeeded} XP</small>
          </div>
        </div>
        <div class="tq1-mini-xp"><div class="tq1-mini-xp-fill" style="width:${xpPct}%"></div></div>

        <div class="tq1-stat-block">
          <div class="tq1-stat-line"><span>Vida</span><strong class="c-hp">${Math.round(state.hp)} / ${stats.maxHp}</strong></div>
          <div class="tq1-stat-line"><span>Energía</span><strong class="c-en">${Math.round(state.energy)} / ${stats.maxEnergy}</strong></div>
          <div class="tq1-stat-line"><span>Daño (ATK / DPS)</span><strong>${stats.atk} <small class="c-dim">(${stats.dps}/s)</small></strong></div>
          <div class="tq1-stat-line"><span>Crítico · Vel. Ataque</span><strong>${Math.round(stats.critChance * 100)}% · ${stats.attackSpeed}/s</strong></div>
          <div class="tq1-stat-line"><span>Armadura Total</span><strong class="c-def">${stats.def}${stats.blockPct > 0 ? ` <small class="c-dim">· ${stats.blockPct}% Bloq</small>` : ''}</strong></div>
          <div class="tq1-armor-zones" title="Defensa localizada por zona de impacto (Torso 40%, Cabeza 20%, Brazos 20%, Piernas 20%)">
            <span>Cab <b>${stats.armorZones.head}</b></span>
            <span>Tor <b>${stats.armorZones.torso}</b></span>
            <span>Bra <b>${stats.armorZones.arms}</b></span>
            <span>Pie <b>${stats.armorZones.legs}</b></span>
          </div>
        </div>

        <div class="tq1-stat-block">
          <div class="tq1-block-hdr">
            <span>Atributos</span>
            ${hasPts ? `<span class="tq1-pts-avail">+${state.attrPoints} disp.</span>` : ''}
          </div>
          <div class="tq1-stat-line">
            <span>Fuerza <small class="c-dim">(+4 ATK)</small></span>
            <span class="tq1-attr-val">${hasPts ? '<button type="button" class="tq1-plus" data-attr="str">+</button>' : ''}<strong>${state.attributes.str}</strong></span>
          </div>
          <div class="tq1-stat-line">
            <span>Vitalidad <small class="c-dim">(+18 HP · +2 DEF)</small></span>
            <span class="tq1-attr-val">${hasPts ? '<button type="button" class="tq1-plus" data-attr="vit">+</button>' : ''}<strong>${state.attributes.vit}</strong></span>
          </div>
          <div class="tq1-stat-line">
            <span>Comercio / Destr. <small class="c-dim">(+EN · Vel)</small></span>
            <span class="tq1-attr-val">${hasPts ? '<button type="button" class="tq1-plus" data-attr="trade">+</button>' : ''}<strong>${state.attributes.trade}</strong></span>
          </div>
        </div>

        <div class="tq1-resist-strip" title="Resistencias elementales y físicas">
          <span class="tq1-res" title="Resistencia al Fuego"><i class="r-fire">●</i>Fue ${stats.resistances.fire}%</span>
          <span class="tq1-res" title="Resistencia al Frío"><i class="r-cold">●</i>Frío ${stats.resistances.cold}%</span>
          <span class="tq1-res" title="Resistencia al Veneno"><i class="r-pois">●</i>Ven ${stats.resistances.poison}%</span>
          <span class="tq1-res" title="Resistencia Perforante"><i class="r-pierce">●</i>Perf ${stats.resistances.pierce}%</span>
        </div>
      </section>
    </div>

    <!-- 3. ABAJO (ANCHO COMPLETO): MOCHILA 12×5 + INVENTARIO DE HERRAMIENTAS + INVENTARIO DE EDIFICIOS -->
    <section class="tq1-bag-panel" aria-label="Inventario">
      <div class="tq1-bag-switchbar">
        <div class="tq1-seg-tabs">
          <button type="button" class="tq1-seg-btn ${ui.bagView === 'grid' ? 'active' : ''}" data-bag-view="grid">Mochila 12×5</button>
          <button type="button" class="tq1-seg-btn ${ui.bagView === 'tools' ? 'active' : ''}" data-bag-view="tools">Herramientas${ownedToolsCount > 0 ? ` (${ownedToolsCount})` : ''}</button>
          <button type="button" class="tq1-seg-btn ${ui.bagView === 'buildings' ? 'active' : ''}" data-bag-view="buildings">Edificios${ownedBldsCount > 0 ? ` (${ownedBldsCount})` : ''}</button>
        </div>
        <div class="tq1-bag-right">
          ${ui.bagView === 'grid' ? '<button type="button" class="tq1-sort-btn" id="tq1-btn-sort" title="Auto-ordenar cuadrícula 12×5">⇅</button>' : ''}
          <div class="tq1-gold-box" title="Oro (no ocupa casillas)">
            ${iconHTML('gold_coin', 13)}
            <span>${state.gold.toLocaleString('es-AR')}</span>
          </div>
        </div>
      </div>

      <div id="tq1-grid-host" class="${ui.bagView === 'grid' ? '' : 'hidden'}"></div>
      <div id="tq1-tools-host" class="tq1-craft-inv-grid ${ui.bagView === 'tools' ? '' : 'hidden'}"></div>
      <div id="tq1-buildings-host" class="tq1-craft-inv-grid ${ui.bagView === 'buildings' ? '' : 'hidden'}"></div>

      <div class="tq1-bag-footer">
        <div class="tq1-bag-meta">
          <span class="tq1-cap-txt">Celdas ${usedCells}/${totalCells}</span>
          ${activeSetPill}
        </div>
        <span class="tq1-cap-txt">
          ${ui.bagView === 'tools'
            ? 'Herramientas de mano y estaciones portátiles (Mesa, Baúl, Horno)'
            : ui.bagView === 'buildings'
              ? 'Edificios crafteables para tu Isla Privada (Casita con Cama: 50 Piedras)'
              : 'Arrastra ítems al cuerpo o clic derecho para equipar/usar'}
        </span>
      </div>
    </section>
  `;

  bodyEl.appendChild(wrap);

  // Switcher de Inventario (Mochila 12×5 / Herramientas / Edificios)
  wrap.querySelectorAll('[data-bag-view]').forEach((btn) => {
    btn.onclick = () => {
      ui.bagView = btn.dataset.bagView;
      hideTQTooltip();
      ui.renderModal();
    };
  });

  // Montar visor 3D en vivo del héroe
  const host3d = wrap.querySelector('#tq-hero-3d-host');
  if (host3d) heroPreview3D.mount(host3d);
  wrap.querySelector('#tq-rot-left')?.addEventListener('click', () => heroPreview3D.rotateBy(-0.55));
  wrap.querySelector('#tq-rot-right')?.addEventListener('click', () => heroPreview3D.rotateBy(0.55));

  // Atributos (+)
  wrap.querySelectorAll('[data-attr]').forEach((btn) => {
    btn.onclick = () => {
      if (allocateAttribute(btn.dataset.attr)) {
        audio.playUpgrade();
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });

  // Auto-ordenar
  wrap.querySelector('#tq1-btn-sort')?.addEventListener('click', () => {
    hideTQTooltip();
    if (sortBagGrid()) {
      audio.playCraft();
      saveGame();
      ui.renderModal();
    }
  });

  // ---- RENDER INVENTARIO DE HERRAMIENTAS (Herramientas + Estaciones Portátiles) ----
  if (ui.bagView === 'tools') {
    const toolsHost = wrap.querySelector('#tq1-tools-host');
    const activeHand = state.equipment?.activeHand || 'none';
    const toolDefs = [
      { key: 'axe', name: 'Hacha de Leñador', iconKey: 'tool_axe', recipeId: 'craft_axe_1', desc: 'Tala árboles más rápido.' },
      { key: 'pickaxe', name: 'Pico de Minero', iconKey: 'tool_pickaxe', recipeId: 'craft_pick_1', desc: 'Pica piedra y minerales.' },
      { key: 'hoe', name: 'Azada Agrícola', iconKey: 'tool_hoe', recipeId: 'craft_hoe_1', desc: 'Siembra y cosecha en parcelas.' },
      { key: 'rod', name: 'Caña de Pescar', iconKey: 'tool_rod', recipeId: 'craft_rod_1', desc: 'Pesca en muelles y costas.' },
      { key: 'hammer', name: 'Martillo de Obra', iconKey: 'tool_hammer', recipeId: 'craft_hammer_1', desc: 'Construye y mejora estructuras.' }
    ];

    // 1) Herramientas de mano
    for (const td of toolDefs) {
      const lv = state.tools?.[td.key] || 0;
      const isActive = activeHand === td.key;
      const rec = GameData.recipes.find((r) => r.id === td.recipeId);
      const canCraft = rec ? crafting.canCraft(rec.id) : { ok: false, reason: 'No disponible' };
      const costStr = rec
        ? rec.inputs.map((inp) => {
            const it = GameData.itemMap[inp.id];
            const have = state.inventory[inp.id] || 0;
            return `<span class="${have >= inp.qty ? 'c-ok' : 'c-miss'}">${it?.name || inp.id} ${have}/${inp.qty}</span>`;
          }).join(' · ')
        : '';

      const card = document.createElement('div');
      card.className = `tq1-ci-card ${isActive ? 'active' : ''}`;
      card.innerHTML = `
        <div class="tq1-ci-ico">${iconHTML(td.iconKey, 26)}</div>
        <div class="tq1-ci-info">
          <div class="tq1-ci-name">${td.name} ${lv > 0 ? `<small class="c-ok">Nv.${lv}</small>` : ''}</div>
          <div class="tq1-ci-sub">${lv > 0 ? td.desc : costStr}</div>
        </div>
        <div class="tq1-ci-act">
          ${lv > 0
            ? `<button type="button" class="tq1-mini-btn ${isActive ? 'active' : ''}" data-equip-tool="${td.key}">${isActive ? 'En mano' : 'Usar'}</button>`
            : `<button type="button" class="tq1-mini-btn" data-craft-rec="${td.recipeId}" ${canCraft.ok ? '' : 'disabled'}>Craftear</button>`}
        </div>
      `;
      toolsHost.appendChild(card);
    }

    // 2) Estaciones portátiles (Mesa de Crafteo, Baúl de Madera, Horno, Mesa de Construcción, Parcela)
    for (const kit of toolKitItems) {
      const owned = state.inventory[kit.id] || 0;
      const rec = GameData.recipes.find((r) => r.output?.id === kit.id);
      const canCraft = rec ? crafting.canCraft(rec.id) : { ok: false };
      const costStr = rec
        ? rec.inputs.map((inp) => {
            const it = GameData.itemMap[inp.id];
            const have = state.inventory[inp.id] || 0;
            return `<span class="${have >= inp.qty ? 'c-ok' : 'c-miss'}">${it?.name || inp.id} ${have}/${inp.qty}</span>`;
          }).join(' · ')
        : '';

      const card = document.createElement('div');
      card.className = 'tq1-ci-card';
      card.innerHTML = `
        <div class="tq1-ci-ico">${iconHTML(kit.iconKey, 26)}</div>
        <div class="tq1-ci-info">
          <div class="tq1-ci-name">${kit.name} ${owned > 0 ? `<small class="c-ok">×${owned}</small>` : ''}</div>
          <div class="tq1-ci-sub">${costStr || kit.desc}</div>
        </div>
        <div class="tq1-ci-act">
          ${owned > 0 ? `<button type="button" class="tq1-mini-btn active" data-place-kit="${kit.id}">Colocar</button>` : ''}
          ${rec ? `<button type="button" class="tq1-mini-btn" data-craft-rec="${rec.id}" ${canCraft.ok ? '' : 'disabled'}>Craftear</button>` : ''}
        </div>
      `;
      toolsHost.appendChild(card);
    }

    toolsHost.querySelectorAll('[data-equip-tool]').forEach((btn) => {
      btn.onclick = () => {
        if (crafting.setActiveHand(btn.dataset.equipTool)) {
          heroPreview3D.syncEquipment();
          ui.refreshHUD();
          ui.renderModal();
        }
      };
    });
    toolsHost.querySelectorAll('[data-craft-rec]').forEach((btn) => {
      btn.onclick = () => {
        const res = crafting.craft(btn.dataset.craftRec);
        ui.toast(res.ok ? res.message : res.reason);
        ui.refreshHUD();
        ui.renderModal();
      };
    });
    toolsHost.querySelectorAll('[data-place-kit]').forEach((btn) => {
      btn.onclick = () => {
        ui.closeModal();
        building.startPlacementFromInventory(btn.dataset.placeKit, ui.world);
      };
    });
  }

  // ---- RENDER INVENTARIO DE EDIFICIOS (CRAFTEABLES PARA TU ISLA PRIVADA) ----
  if (ui.bagView === 'buildings') {
    const bldHost = wrap.querySelector('#tq1-buildings-host');
    // Lista ordenada: Casita de Piedra (50 piedras) primero, luego los demás edificios
    const orderedIds = [
      'stone_cottage',
      'refuge_house',
      'healing_shrine',
      'alchemy_tower',
      'private_shipyard',
      'treasure_vault',
      'hephaestus_anvil',
      'bronze_brazier',
      'market_stall',
      'stone_warehouse',
      'artisan_forge',
      'watchtower'
    ];

    for (const bId of orderedIds) {
      const def = GameData.buildingMap[bId];
      if (!def) continue;
      const kit = GameData.items.find((i) => i.category === 'building' && i.buildingId === bId);
      const owned = kit ? (state.inventory[kit.id] || 0) : 0;
      const alreadyUnique = def.unique && building.hasUniqueBuilt(bId);
      const canAfford = building.canAfford(bId);
      const canPlaceHere = building.canBuildHere(bId, state.currentIslandId);

      const matParts = (def.materials || []).map((m) => {
        const it = GameData.itemMap[m.id];
        const have = state.inventory[m.id] || 0;
        return `<span class="${have >= m.qty ? 'c-ok' : 'c-miss'}">${it?.name || m.id} ${have}/${m.qty}</span>`;
      });
      if ((def.goldCost || 0) > 0) {
        matParts.push(`<span class="${state.gold >= def.goldCost ? 'c-ok' : 'c-miss'}">${def.goldCost} Oro</span>`);
      }

      const card = document.createElement('div');
      card.className = `tq1-ci-card ${bId === 'stone_cottage' ? 'featured' : ''}`;
      card.innerHTML = `
        <div class="tq1-ci-ico">${iconHTML(def.iconKey, 26)}</div>
        <div class="tq1-ci-info">
          <div class="tq1-ci-name">
            ${def.name}
            ${owned > 0 ? `<small class="c-ok">×${owned}</small>` : ''}
            ${def.refugeOnly ? '<small class="c-dim">· Isla Privada</small>' : ''}
          </div>
          <div class="tq1-ci-sub">${matParts.join(' · ')}</div>
        </div>
        <div class="tq1-ci-act">
          ${owned > 0
            ? `<button type="button" class="tq1-mini-btn active" data-place-kit="${kit.id}" ${canPlaceHere.ok ? '' : `title="${canPlaceHere.reason}"`}>Colocar</button>`
            : ''}
          ${alreadyUnique
            ? `<span class="c-ok" style="font-size:9px;font-weight:700">Construido</span>`
            : kit
              ? `<button type="button" class="tq1-mini-btn" data-craft-bld="${bId}" ${canAfford ? '' : 'disabled'}>Craftear</button>`
              : `<button type="button" class="tq1-mini-btn" data-direct-bld="${bId}" ${canAfford && canPlaceHere.ok ? '' : 'disabled'}>Construir</button>`}
        </div>
      `;
      bldHost.appendChild(card);
    }

    bldHost.querySelectorAll('[data-craft-bld]').forEach((btn) => {
      btn.onclick = () => {
        const res = building.craftBuildingKit(btn.dataset.craftBld);
        if (res.ok) {
          ui.toast(`¡Fabricaste ${res.kitItem.name}! Ahora puedes colocarlo en tu isla.`);
        } else {
          ui.toast(res.reason);
        }
        ui.refreshHUD();
        ui.renderModal();
      };
    });
    bldHost.querySelectorAll('[data-place-kit]').forEach((btn) => {
      btn.onclick = () => {
        ui.closeModal();
        building.startPlacementFromInventory(btn.dataset.placeKit, ui.world);
      };
    });
    bldHost.querySelectorAll('[data-direct-bld]').forEach((btn) => {
      btn.onclick = () => {
        ui.closeModal();
        building.startBuildMode(btn.dataset.directBld, ui.world);
      };
    });
  }

  // Render cuadrícula 12×5 con Drag & Drop completo (mouse y touch)
  const gridHost = wrap.querySelector('#tq1-grid-host');
  const paperSlots = Array.from(wrap.querySelectorAll('[data-eq-slot]'));
  let cellNodes = [];

  const clearDragHighlights = () => {
    for (const c of cellNodes) c.classList.remove('hl-ok', 'hl-swap', 'hl-bad');
    for (const s of paperSlots) s.classList.remove('hl-ok', 'hl-bad');
  };

  const getGridCoordsFromPoint = (clientX, clientY, w, h) => {
    const rect = gridHost.getBoundingClientRect();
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

  const getPaperSlotAtPoint = (clientX, clientY) => {
    for (const s of paperSlots) {
      const r = s.getBoundingClientRect();
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
        return s;
      }
    }
    return null;
  };

  const startPointerDrag = (e, payload) => {
    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;
    let ghostEl = null;
    const pointerId = e.pointerId;

    const onMove = (ev) => {
      if (ev.pointerId !== pointerId) return;
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (!moved && dist < 7) return;

      if (!moved) {
        moved = true;
        hideTQTooltip();
        dragState = payload;
        payload.el.classList.add('is-dragging');
        ghostEl = document.createElement('div');
        ghostEl.className = 'tq1-drag-ghost';
        const cellRect = gridHost.getBoundingClientRect();
        const cw = Math.max(24, cellRect.width / GRID_COLS);
        const ch = Math.max(24, cellRect.height / GRID_ROWS);
        ghostEl.style.width = `${Math.round(cw * payload.w)}px`;
        ghostEl.style.height = `${Math.round(ch * payload.h)}px`;
        ghostEl.innerHTML = iconHTML(payload.meta.iconKey, 48, 'tq1-art-img');
        document.body.appendChild(ghostEl);
      }

      if (ghostEl) {
        ghostEl.style.left = `${ev.clientX}px`;
        ghostEl.style.top = `${ev.clientY}px`;
      }

      clearDragHighlights();

      // Resaltar ranura de equipo válida mientras se arrastra una pieza
      if (GEAR_SLOT_META[payload.kind]) {
        const matchSlot = paperSlots.find((s) => s.dataset.eqSlot === payload.kind);
        if (matchSlot) matchSlot.classList.add('hl-ok');
      }

      const overSlot = getPaperSlotAtPoint(ev.clientX, ev.clientY);
      if (overSlot) {
        const slotKey = overSlot.dataset.eqSlot;
        if (slotKey !== payload.kind) overSlot.classList.add('hl-bad');
        return;
      }

      const gc = getGridCoordsFromPoint(ev.clientX, ev.clientY, payload.w, payload.h);
      if (gc) {
        const chk = canPlaceAt(state.bagGrid, gc.gx, gc.gy, payload.w, payload.h, payload.source === 'grid' ? payload.uid : null);
        const cls = chk.fits ? 'hl-ok' : chk.overlappingUids.length === 1 ? 'hl-swap' : 'hl-bad';
        for (let dy = 0; dy < payload.h; dy++) {
          for (let dx = 0; dx < payload.w; dx++) {
            const idx = (gc.gy + dy) * GRID_COLS + (gc.gx + dx);
            if (cellNodes[idx]) cellNodes[idx].classList.add(cls);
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
      clearDragHighlights();
      dragState = null;

      if (!moved) {
        // Un toque/clic limpio abre/ancla tooltip compacto con acciones rápidas
        const key = payload.source === 'grid' ? payload.uid : `eq:${payload.slot}`;
        if (pinnedTooltipUid === key) {
          hideTQTooltip();
        } else {
          showTQTooltip(ui, payload.tooltipOpts, ev.clientX, ev.clientY, true);
        }
        return;
      }

      const overSlot = getPaperSlotAtPoint(ev.clientX, ev.clientY);
      if (overSlot && payload.source === 'grid') {
        handleEquipFromGrid(ui, payload.uid, overSlot.dataset.eqSlot);
        return;
      }

      const gc = getGridCoordsFromPoint(ev.clientX, ev.clientY, payload.w, payload.h);
      if (gc) {
        if (payload.source === 'grid') {
          const res = moveGridEntry(payload.uid, gc.gx, gc.gy);
          if (res.ok) {
            audio.playPlant();
            saveGame();
            ui.renderModal();
          } else {
            audio.playError();
          }
        } else if (payload.source === 'equipped') {
          handleUnequipSlot(ui, payload.slot, gc.gx, gc.gy);
        }
        return;
      }

      // Si se suelta completamente fuera de la ventana modal -> soltar al suelo (worldLoot)
      const sheetRect = document.getElementById('modal-sheet')?.getBoundingClientRect();
      if (
        sheetRect &&
        (ev.clientX < sheetRect.left - 18 ||
          ev.clientX > sheetRect.right + 18 ||
          ev.clientY < sheetRect.top - 18 ||
          ev.clientY > sheetRect.bottom + 18)
      ) {
        if (payload.source === 'grid') dropGridEntryToWorld(ui, payload.uid);
        else if (payload.source === 'equipped') dropEquippedToWorld(ui, payload.slot);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  };

  cellNodes = renderTetrisGrid(gridHost, ui, {
    allowDrag: true,
    onDragStartItem: startPointerDrag
  });

  // Eventos de las 7 ranuras del Paper-Doll (hover, clic derecho, doble clic, arrastrar para quitar)
  for (const slotEl of paperSlots) {
    const slotKey = slotEl.dataset.eqSlot;
    const eqId = state.equipment[slotKey];
    const filled = Boolean(eqId && eqId !== 'none');
    if (!filled) continue;
    const pieceDef = getGearDef(GameData, slotKey, eqId);
    if (!pieceDef) continue;
    const [w, h] = pieceDef.gridSize || GEAR_SLOT_META[slotKey].defaultSize;
    const tooltipOpts = {
      source: 'equipped',
      slot: slotKey,
      entry: null,
      itemDef: pieceDef,
      rarity: pieceDef.rarity || 'common',
      name: pieceDef.name,
      desc: pieceDef.desc || '',
      sellPrice: pieceDef.sellPrice || Math.max(10, Math.round((pieceDef.priceGold || 50) * 0.45)),
      w,
      h,
      qty: 1
    };

    slotEl.addEventListener('pointerenter', (e) => {
      if (dragState || e.pointerType === 'touch' || pinnedTooltipUid) return;
      showTQTooltip(ui, tooltipOpts, e.clientX, e.clientY, false);
    });
    slotEl.addEventListener('pointermove', (e) => {
      if (dragState || e.pointerType === 'touch' || pinnedTooltipUid) return;
      const tt = document.getElementById('tq-tooltip');
      if (tt && !tt.classList.contains('hidden')) positionTooltip(tt, e.clientX, e.clientY);
    });
    slotEl.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'touch' || pinnedTooltipUid) return;
      hideTQTooltip();
    });
    slotEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      hideTQTooltip();
      handleUnequipSlot(ui, slotKey);
    });
    slotEl.addEventListener('dblclick', (e) => {
      e.preventDefault();
      hideTQTooltip();
      handleUnequipSlot(ui, slotKey);
    });
    slotEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      startPointerDrag(e, {
        source: 'equipped',
        slot: slotKey,
        kind: slotKey,
        id: eqId,
        w,
        h,
        meta: { iconKey: pieceDef.iconKey, name: pieceDef.name },
        el: slotEl,
        tooltipOpts
      });
    });
  }

  // Cerrar tooltip anclado al tocar fuera
  wrap.addEventListener('pointerdown', (e) => {
    if (pinnedTooltipUid && !e.target.closest('#tq-tooltip') && !e.target.closest('.tq1-item') && !e.target.closest('[data-eq-slot]')) {
      hideTQTooltip();
    }
  });
}
