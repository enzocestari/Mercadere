// ============================================================================
// Mercadere — Ventana de Personaje, Cinturón Nv.1-6 e Instancias MU +0..+9 (v4.1)
// ============================================================================
// - Columna izquierda fija: Visor 3D + 7 ranuras (instancia equipada) + Cinturón.
// - Columna derecha: Inventario | Materiales | Estadísticas + Barra Inspectora.
// - Códigos numéricos oficiales estilo MU (<cat>-<idx>-+<plus>-G<gem>) visibles
//   y copiables con 1 toque en Tooltip e Inspector Rápido.
// - Grilla 12×5 montada con DocumentFragment (1 reflow) y limpieza garantizada
//   de listeners globales en arrastres táctiles.
// ============================================================================

import {
  GameData,
  WEAPON_GEMS,
  state,
  getPlayerStats,
  getEquippedGearPlus,
  getEquippedGearGem,
  getGridUsedCells,
  getGridTotalCells,
  getGridMaxCells,
  getRankTitle,
  allocateAttribute,
  useConsumable,
  moveGridEntry,
  equipGridEntry,
  swapHandSlots,
  unequipSlotToGrid,
  removeGridEntry,
  sortBagGrid,
  syncGridState,
  saveGame,
  getToolBeltState,
  useBeltTool,
  hasLearnedRecipe,
  learnRecipeScroll
} from '../core/state.js';
import {
  ARMOR_SETS_CATALOG,
  formatGearInstanceCode,
  getGearNumericMeta
} from '../data/armorSets.js';
import { isRecipeScroll, getRecipeScrolls, getItemVisualMeta } from '../data/items.js';
import { getRecipeById } from '../data/recipes.js';
import { isRefineableGearSlot, getRefineVisualTier } from '../data/upgrades.js';
import {
  GRID_COLS,
  GRID_ROWS,
  GEAR_SLOT_META,
  clampRefinePlus,
  getEquippedItemKind,
  canEquipKindInSlot,
  ensureEquippedGearMeta,
  getRarityInfo,
  getEntryMeta,
  getGearDef,
  getUnlockedGridCells,
  isCellUnlocked,
  canPlaceAt,
  canMergeStackAt
} from '../systems/inventoryGrid.js';
import { worldLoot } from '../systems/loot.js';
import { crafting } from '../systems/crafting.js';
import { building } from '../systems/building.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { iconHTML, toolIconKey } from './icons.js';
import { heroPreview3D } from '../render/heroPreview3d.js';

let pinnedTooltipUid = null;
let dragState = null;
let activeDragCleanup = null;
let escapeDismissBound = false;

const RESIST_LABELS = Object.freeze({
  fire: 'Fuego',
  cold: 'Frío',
  poison: 'Veneno',
  pierce: 'Perf.'
});

const RESIST_FULL_LABELS = Object.freeze({
  fire: 'al Fuego',
  cold: 'al Frío',
  poison: 'al Veneno',
  pierce: 'a Perforación'
});

const EMPTY_SLOT_ICON_MAP = Object.freeze({
  helmet: 'slot_helmet',
  armor: 'slot_armor',
  gauntlets: 'slot_gauntlets',
  legs: 'slot_legs',
  boots: 'slot_boots',
  weapon: 'slot_weapon',
  shield: 'slot_shield'
});

const SHORT_SLOT_LABEL_MAP = Object.freeze({
  helmet: 'Casco',
  armor: 'Pecho',
  gauntlets: 'Manos',
  legs: 'Piernas',
  boots: 'Botas',
  weapon: 'Arma',
  shield: 'Escudo'
});

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getToolVisualTier(lv) {
  const n = Number(lv) || 0;
  if (n >= 6) return 4;
  if (n >= 5) return 3;
  if (n >= 3) return 2;
  if (n >= 2) return 1;
  return 0;
}

/**
 * Resuelve el código numérico oficial del objeto inspeccionado:
 * - Equipo 0..6: "<cat>-<idx>-+<plus>-G<gem>" (ej: "0-002-+8-G1")
 * - Herramientas 8 / Amuletos 7 / Ítems 11: "<cat>-<idx>" (ej: "8-001", "11-056")
 */
function resolveDisplayItemCode(opts) {
  if (!opts) return { code: '', fullCode: '' };
  const { source, slot, entry, itemDef, refinePlus = 0, gemId = null, beltTool } = opts;

  if (slot && GEAR_SLOT_META[slot]) {
    const pieceId = itemDef?.id || entry?.id || null;
    if (pieceId && pieceId !== 'none') {
      const code = formatGearInstanceCode({ slot, id: pieceId, refinePlus, gemId });
      const fullCode = entry?.uid
        ? formatGearInstanceCode(
            { slot, id: pieceId, refinePlus, gemId, uid: entry.uid },
            { includeUid: true }
          )
        : code;
      return { code, fullCode };
    }
  }

  if (source === 'belt' && beltTool?.key) {
    const reg = getGearNumericMeta('tool', beltTool.key);
    const code = reg?.baseCode || '';
    return { code, fullCode: code };
  }

  if (entry?.kind === 'tool' && entry.id) {
    const reg = getGearNumericMeta('tool', entry.id);
    const code = reg?.baseCode || '';
    return { code, fullCode: code };
  }

  if (entry?.kind === 'carried_chest') {
    const reg = getGearNumericMeta('item', 'kit_storage_chest');
    const code = reg?.baseCode || '11-604';
    return { code, fullCode: code };
  }

  if (itemDef?.baseCode) {
    return { code: itemDef.baseCode, fullCode: itemDef.baseCode };
  }

  if (entry?.id) {
    const reg =
      getGearNumericMeta(entry.kind === 'item' ? 'item' : entry.kind, entry.id) ||
      getGearNumericMeta(entry.id);
    const code = reg?.baseCode || '';
    return { code, fullCode: code };
  }

  return { code: '', fullCode: '' };
}

function copyCodeToClipboard(code, ui) {
  if (!code) return;
  const finish = () => {
    audio.playPlant();
    ui?.toast?.(`Código copiado: ${code}`);
  };

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard
      .writeText(code)
      .then(finish)
      .catch(() => {
        fallbackCopyText(code);
        finish();
      });
    return;
  }

  fallbackCopyText(code);
  finish();
}

function fallbackCopyText(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  } catch {
    // Ignorar en entornos sin acceso al portapapeles
  }
}

/**
 * Calcula los atributos efectivos de una pieza según su ranura, +nivel y gema.
 * Mantiene paridad exacta con getPlayerStats() en src/core/state.js.
 */
function computeEffectiveGearStats(slot, def, refinePlus = 0, gemId = null) {
  if (!def) return null;
  const plus = clampRefinePlus(refinePlus);
  const gem = slot === 'weapon' && gemId ? WEAPON_GEMS[gemId] || null : null;

  let atk = (def.atk || 0) + (gem?.atk || 0);
  let defVal = (def.def || 0) + (gem?.def || 0);
  let bonusHp = (def.bonusHp || 0) + (gem?.hp || 0);
  let blockPct = def.blockPct || 0;
  let crit = (def.crit || 0) + (gem?.crit || 0);

  let refAtk = 0;
  let refDef = 0;
  let refHp = 0;
  let refBlock = 0;
  let refCrit = 0;

  if (plus > 0) {
    if (slot === 'weapon') {
      refAtk = plus * 5;
      refCrit = plus * 0.02;
    } else if (slot === 'armor') {
      refDef = plus * 3;
      refHp = plus * 18;
    } else if (slot === 'shield') {
      refDef = plus * 3;
      refBlock = plus * 2;
    } else if (slot === 'helmet') {
      refDef = plus * 2;
      refHp = plus * 10;
    } else if (slot === 'gauntlets') {
      refDef = plus * 2;
      refAtk = plus * 2;
    } else if (slot === 'legs') {
      refDef = plus * 2;
      refHp = plus * 12;
    } else if (slot === 'boots') {
      refDef = plus * 2;
      refHp = plus * 8;
    }
    atk += refAtk;
    defVal += refDef;
    bonusHp += refHp;
    blockPct += refBlock;
    crit += refCrit;
  }

  return {
    atk,
    def: defVal,
    bonusHp,
    blockPct,
    crit,
    attackSpeed: def.attackSpeed || 0,
    resist: def.resist || null,
    gem,
    refineBonus: {
      plus,
      atk: refAtk,
      def: refDef,
      bonusHp: refHp,
      blockPct: refBlock,
      crit: refCrit
    }
  };
}

function ensureBeltAndScrollStyles() {
  const STYLE_ID = 'tq1-belt-inline-style-v41';
  if (document.getElementById(STYLE_ID)) return;
  document.getElementById('tq1-belt-inline-style')?.remove();
  document.getElementById('tq1-belt-inline-style-v40')?.remove();

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .tq1-col-left {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 5px;
      min-height: 0;
    }
    .tq1-tool-belt {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 5px 6px;
      border-radius: 7px;
      background: linear-gradient(180deg, rgba(20, 25, 38, 0.96), rgba(10, 13, 21, 0.98));
      border: 1px solid rgba(206, 158, 74, 0.45);
      box-shadow: inset 0 1px 0 rgba(255, 236, 184, 0.12);
      flex-shrink: 0;
    }
    .tq1-belt-hdr {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-family: var(--font-display, Georgia, serif);
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: #f8dfa0;
      padding: 0 2px;
    }
    .tq1-belt-hdr small {
      font-family: var(--font-ui, sans-serif);
      font-size: 9px;
      font-weight: 600;
      text-transform: none;
      letter-spacing: 0;
      color: #9fa6b8;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .tq1-belt-row {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 5px;
    }
    .tq1-belt-slot {
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      padding: 4px 3px 3px;
      border-radius: 6px;
      background: linear-gradient(180deg, #161c2a 0%, #0b0e16 100%);
      border: 1px solid rgba(206, 158, 74, 0.34);
      min-width: 0;
      transition: border-color 0.14s ease, box-shadow 0.14s ease;
    }
    .tq1-belt-slot.owned {
      border-color: rgba(206, 158, 74, 0.56);
    }
    .tq1-belt-slot.active {
      border-color: #ffd875;
      background:
        radial-gradient(circle at 50% 30%, rgba(245, 166, 35, 0.28), transparent 72%),
        linear-gradient(180deg, #2b2722 0%, #121622 100%);
      box-shadow: 0 0 12px rgba(245, 166, 35, 0.32);
    }
    .tq1-belt-slot.missing {
      opacity: 0.52;
      border-style: dashed;
    }
    .tq1-belt-slot.is-selected,
    .tq1-slot.is-selected {
      outline: 1.5px solid #fff3c4;
      outline-offset: -1px;
      box-shadow: 0 0 12px rgba(248, 202, 84, 0.45), inset 0 0 10px rgba(248, 202, 84, 0.2);
    }
    .tq1-belt-top {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 28px;
      cursor: pointer;
    }
    .tq1-belt-top .tq1-art-img {
      width: 26px;
      height: 26px;
      object-fit: contain;
    }
    .tq1-belt-lv {
      position: absolute;
      bottom: -1px;
      right: 0;
      font-size: 8px;
      font-weight: 800;
      padding: 0 3px;
      border-radius: 3px;
      background: rgba(9, 12, 19, 0.94);
      border: 1px solid rgba(235, 191, 102, 0.62);
      color: #ffe28a;
      line-height: 1.25;
      pointer-events: none;
      z-index: 4;
    }
    .tq1-belt-name {
      font-size: 8.8px;
      font-weight: 700;
      color: #f8f2e4;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
      line-height: 1.1;
    }
    .tq1-belt-btn {
      width: 100%;
      padding: 2px 3px;
      border-radius: 4px;
      border: 1px solid rgba(235, 191, 102, 0.62);
      background: linear-gradient(180deg, #8c5716 0%, #4e2e09 100%);
      color: #fff6d6;
      font-size: 8.5px;
      font-weight: 800;
      letter-spacing: 0.02em;
      cursor: pointer;
      line-height: 1.25;
      position: relative;
      z-index: 4;
    }
    .tq1-belt-btn.active {
      border-color: #5ce67a;
      background: linear-gradient(180deg, #217a46, #124628);
      color: #d9ffec;
    }
    .tq1-belt-btn:disabled {
      border-color: rgba(130, 138, 156, 0.28);
      background: rgba(20, 24, 34, 0.78);
      color: #6b7386;
      cursor: not-allowed;
    }
    .tq1-item.is-scroll {
      box-shadow: inset 0 0 10px rgba(250, 204, 21, 0.25);
    }
    .tq1-item-scroll-badge {
      position: absolute;
      top: 1px;
      left: 2px;
      font-size: 9px;
      line-height: 1;
      color: #fde047;
      text-shadow: 0 1px 2px #000;
      pointer-events: none;
      z-index: 4;
    }
    .tq1-gem-dot {
      position: absolute;
      bottom: 2px;
      left: 3px;
      font-size: 9px;
      line-height: 1;
      text-shadow: 0 0 4px #000, 0 0 6px currentColor;
      pointer-events: none;
      z-index: 4;
    }
    .tq1-code-pill {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 1px 5px;
      border-radius: 4px;
      border: 1px solid rgba(148, 163, 184, 0.42);
      background: rgba(15, 23, 42, 0.88);
      color: #93c5fd;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.03em;
      line-height: 1.3;
      cursor: pointer;
      white-space: nowrap;
      vertical-align: middle;
      transition: border-color 0.14s ease, color 0.14s ease, background 0.14s ease;
    }
    .tq1-code-pill:hover,
    .tq1-code-pill:active {
      border-color: #fde047;
      color: #fef08a;
      background: rgba(30, 41, 59, 0.96);
    }
    .tq-tt-code-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-top: 4px;
      padding-top: 4px;
      border-top: 1px dashed rgba(148, 163, 184, 0.24);
      font-size: 10px;
      color: #94a3b8;
    }
    .tq-tt-btn.learn {
      border-color: #facc15;
      background: linear-gradient(180deg, #b87414, #6e4207);
      color: #fef08a;
    }
    @media (max-height: 440px) {
      .tq1-tool-belt { padding: 3px 5px; gap: 2px; }
      .tq1-belt-hdr { font-size: 8.5px; }
      .tq1-belt-top { height: 22px; }
      .tq1-belt-top .tq1-art-img { width: 21px; height: 21px; }
      .tq1-belt-name { font-size: 8px; }
      .tq1-belt-btn { font-size: 8px; padding: 1px 2px; }
      .tq1-code-pill { font-size: 8.5px; padding: 0 4px; }
    }
  `;
  document.head.appendChild(style);
}

function cleanupOrphanDragGhosts() {
  if (typeof activeDragCleanup === 'function') {
    const fn = activeDragCleanup;
    activeDragCleanup = null;
    fn();
  }
  document.querySelectorAll('.tq1-drag-ghost').forEach((g) => g.remove());
  dragState = null;
}

export function hideTQTooltip() {
  const el = document.getElementById('tq-tooltip');
  if (el) {
    el.classList.add('hidden');
    el.classList.remove('pinned');
    el.innerHTML = '';
  }
  pinnedTooltipUid = null;
}

function ensureTooltipEscapeDismiss() {
  if (escapeDismissBound || typeof window === 'undefined') return;
  escapeDismissBound = true;
  window.addEventListener(
    'keydown',
    (ev) => {
      if (ev.key === 'Escape') {
        const el = document.getElementById('tq-tooltip');
        if (el && !el.classList.contains('hidden')) {
          ev.preventDefault();
          ev.stopPropagation();
          ev.stopImmediatePropagation();
          hideTQTooltip();
        }
      }
    },
    true
  );
}

function positionTooltip(el, clientX, clientY, anchorEl = null) {
  const pad = 8;
  const gap = 10;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const rect = el.getBoundingClientRect();

  let left;
  let top;

  if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
    const ar = anchorEl.getBoundingClientRect();
    const spaceRight = vw - ar.right - pad;
    const spaceLeft = ar.left - pad;

    if (spaceRight >= rect.width + gap) {
      left = ar.right + gap;
    } else if (spaceLeft >= rect.width + gap) {
      left = ar.left - rect.width - gap;
    } else if (spaceRight >= spaceLeft) {
      left = Math.max(pad, vw - rect.width - pad);
    } else {
      left = pad;
    }

    const centeredTop = ar.top + ar.height * 0.5 - rect.height * 0.5;
    top = Math.max(pad, Math.min(vh - rect.height - pad, centeredTop));
  } else {
    left = clientX + 14;
    top = clientY + 12;
    if (left + rect.width + pad > vw) left = Math.max(pad, clientX - rect.width - 14);
    if (top + rect.height + pad > vh) top = Math.max(pad, vh - rect.height - pad);
    top = Math.max(pad, top);
  }

  el.style.left = `${Math.round(left)}px`;
  el.style.top = `${Math.round(top)}px`;
}

function buildComparisonHTML(slot, itemDef, itemPlus = 0, itemGemId = null, compact = false) {
  if (!slot || !itemDef || !GEAR_SLOT_META[slot]) return '';
  const eqId = state.equipment?.[slot];
  if (!eqId || eqId === 'none') return '';
  const eqDef = getGearDef(GameData, slot, eqId);
  if (!eqDef) return '';

  const eqPlus = getEquippedGearPlus(slot);
  const eqGemId = getEquippedGearGem(slot);

  const candEff = computeEffectiveGearStats(slot, itemDef, itemPlus, itemGemId);
  const eqEff = computeEffectiveGearStats(slot, eqDef, eqPlus, eqGemId);
  if (!candEff || !eqEff) return '';

  const diffs = [];
  const pushDiff = (label, a, b, suffix = '') => {
    const d = Math.round((a || 0) - (b || 0));
    if (d === 0) return;
    const cls = d > 0 ? 'tq-cmp-up' : 'tq-cmp-dn';
    diffs.push(`<span class="${cls}">${label} ${d > 0 ? `+${d}` : d}${suffix}${d > 0 ? '▲' : '▼'}</span>`);
  };
  pushDiff('ATK', candEff.atk, eqEff.atk);
  pushDiff('DEF', candEff.def, eqEff.def);
  pushDiff('HP', candEff.bonusHp, eqEff.bonusHp);
  pushDiff('Bloq', candEff.blockPct, eqEff.blockPct, '%');
  pushDiff('Crít', Math.round(candEff.crit * 100), Math.round(eqEff.crit * 100), '%');

  if (diffs.length === 0) return '';
  if (compact) return diffs.slice(0, 3).join(' · ');

  const eqLabel = escapeHtml(`${eqDef.name}${eqPlus > 0 ? ` +${eqPlus}` : ''}`);
  return `<div class="tq-tt-cmp"><span class="tq-tt-muted">vs ${eqLabel}:</span> ${diffs.join(' · ')}</div>`;
}

function handleLearnScroll(ui, itemId) {
  const res = learnRecipeScroll(itemId);
  if (!res.ok) {
    audio.playError();
    if (res.reason === 'already_learned') {
      ui.toast(`Ya conoces la receta: ${res.recipe?.name || 'Receta'}`);
    } else {
      ui.toast('No se pudo aprender este pergamino.');
    }
    return false;
  }
  audio.playUpgrade();
  ui.toast(`¡Receta aprendida: ${res.recipe.name}!`);
  bus.emit('state_changed');
  ui.refreshHUD();
  ui.renderModal();
  return true;
}

function toggleToolFromAnySource(ui, toolKey) {
  const res = useBeltTool(toolKey);
  if (res.ok) {
    audio.playCraft();
    heroPreview3D.syncEquipment();
    bus.emit('state_changed');
    ui.refreshHUD();
    return res;
  }
  const hasWeapon = Boolean(state.equipment?.weapon && state.equipment.weapon !== 'none');
  const nextHand = state.equipment?.activeHand === toolKey ? (hasWeapon ? 'weapon' : 'none') : toolKey;
  if (crafting.setActiveHand(nextHand)) {
    heroPreview3D.syncEquipment();
    bus.emit('state_changed');
    ui.refreshHUD();
    return { ok: true, active: nextHand === toolKey };
  }
  return { ok: false };
}

function bindCopyCodeButtons(rootEl, ui) {
  if (!rootEl) return;
  const btns = rootEl.querySelectorAll('[data-copy-code]');
  for (let i = 0; i < btns.length; i++) {
    btns[i].onclick = (ev) => {
      ev.stopPropagation();
      copyCodeToClipboard(btns[i].dataset.copyCode, ui);
    };
  }
}

function getTooltipPinKey(opts) {
  if (!opts) return null;
  if (opts.entry?.uid) return opts.entry.uid;
  if (opts.source === 'belt' && opts.beltTool?.key) return `belt:${opts.beltTool.key}`;
  if (opts.source === 'equipped' && (opts.equipSlot || opts.slot)) {
    return `eq:${opts.equipSlot || opts.slot}`;
  }
  return opts.name ? `item:${opts.name}` : null;
}

function resolveMuTitleColor({ isScroll, visMeta, rarity, refinePlus, gemId, slot, rar }) {
  if (isScroll) return '#ffd54a';
  if (slot && GEAR_SLOT_META[slot]) {
    if (refinePlus >= 12) return '#ff4d6d';
    if (refinePlus >= 10) return '#ff758f';
    if (refinePlus >= 4 || gemId || rarity === 'rare' || rarity === 'epic' || rarity === 'mythic') {
      return '#34f57b';
    }
    if (refinePlus >= 1 || rarity === 'uncommon') return '#7eb2ff';
    return '#f5f5f5';
  }
  if (visMeta?.color) return visMeta.color;
  return rar?.color || '#f5f5f5';
}

export function showTQTooltip(ui, opts, clientX, clientY, pin = false, anchorEl = null) {
  const el = document.getElementById('tq-tooltip');
  if (!el || !opts) return;

  ensureTooltipEscapeDismiss();

  const {
    source,
    slot,
    equipSlot = null,
    entry,
    itemDef,
    rarity,
    name,
    desc,
    sellPrice,
    w,
    h,
    qty,
    refinePlus = 0,
    gemId = null
  } = opts;
  const rar = getRarityInfo(rarity);
  const isScroll = Boolean(itemDef && isRecipeScroll(itemDef));
  const taughtRecipe = isScroll ? getRecipeById(itemDef.teachesRecipeId) : null;
  const alreadyLearned = taughtRecipe ? hasLearnedRecipe(taughtRecipe.id) : false;
  const isMatItem = Boolean(itemDef && !slot && source !== 'belt');
  const visMeta = isMatItem ? getItemVisualMeta(itemDef) : null;

  const eff = slot && itemDef ? computeEffectiveGearStats(slot, itemDef, refinePlus, gemId) : null;
  const { code: itemCode } = resolveDisplayItemCode(opts);

  const primaryGoldLines = [];
  const metaWhiteLines = [];
  const intrinsicLines = [];
  const highlightGoldLines = [];
  const blueOptionLines = [];

  if (eff) {
    if (slot === 'weapon') {
      if (eff.atk > 0) primaryGoldLines.push(`Ataque: ${eff.atk}`);
    } else {
      if (eff.def > 0) primaryGoldLines.push(`Defensa: ${eff.def}`);
      if (slot === 'shield' && eff.blockPct > 0) primaryGoldLines.push(`Bloqueo: ${eff.blockPct}%`);
    }

    const slotMeta = GEAR_SLOT_META[slot];
    if (slotMeta) {
      const handZone =
        slot === 'weapon' && equipSlot === 'shield'
          ? 'Mano Izq.'
          : slot === 'weapon' && equipSlot === 'weapon'
            ? 'Mano Der.'
            : slot === 'weapon'
              ? 'Ambas Manos'
              : slotMeta.zone || '';
      metaWhiteLines.push(
        `Ranura: ${slotMeta.label}${handZone ? ` (${handZone})` : ''}${w && h ? ` [${w}×${h}]` : ''}`
      );
    }
    if (itemDef?.tier) {
      metaWhiteLines.push(`Tier ${itemDef.tier} · ${rar.label}`);
    } else {
      metaWhiteLines.push(`Calidad: ${rar.label}`);
    }

    const setDef = itemDef?.setId ? ARMOR_SETS_CATALOG[itemDef.setId] || null : null;
    if (setDef) {
      const pStats = getPlayerStats();
      const activeEntry = (pStats.activeSets || []).find((s) => s.id === setDef.id);
      const eqCount = activeEntry ? activeEntry.count : 0;
      const needed = activeEntry ? activeEntry.needed : setDef.armorPieceCount || 6;
      metaWhiteLines.push(`Set: ${setDef.name} [${eqCount}/${needed}]`);
    }

    if (eff.attackSpeed) {
      intrinsicLines.push(`Velocidad de ataque: ${eff.attackSpeed}/s`);
    }

    const rb = eff.refineBonus;
    if (rb && rb.plus > 0) {
      const refParts = [];
      if (rb.atk > 0) refParts.push(`+${rb.atk} ATK`);
      if (rb.def > 0) refParts.push(`+${rb.def} DEF`);
      if (rb.bonusHp > 0) refParts.push(`+${rb.bonusHp} HP`);
      if (rb.blockPct > 0) refParts.push(`+${rb.blockPct}% Bloqueo`);
      if (rb.crit > 0) refParts.push(`+${Math.round(rb.crit * 100)}% Crít`);
      if (refParts.length > 0) {
        highlightGoldLines.push(`Refinado +${rb.plus} (${refParts.join(' · ')})`);
      }
    }

    if (eff.gem) {
      highlightGoldLines.push(`♦ Gema ${eff.gem.name} (${eff.gem.bonusLabel})`);
    }

    if (slot !== 'weapon' && eff.atk > 0) {
      blueOptionLines.push({ text: `Ataque adicional +${eff.atk}` });
    }
    if (eff.crit > 0) {
      blueOptionLines.push({ text: `Probabilidad de Crítico +${Math.round(eff.crit * 100)}%` });
    }
    if (eff.bonusHp > 0) {
      blueOptionLines.push({ text: `Aumenta HP Máximo +${eff.bonusHp}` });
    }
    if (slot === 'shield' && eff.blockPct > 0) {
      blueOptionLines.push({ text: `Tasa de Bloqueo +${eff.blockPct}%` });
    }
    if (itemDef?.resist) {
      for (const [k, v] of Object.entries(itemDef.resist)) {
        if (v > 0) {
          blueOptionLines.push({ text: `Resistencia ${RESIST_FULL_LABELS[k] || RESIST_LABELS[k] || k} +${v}%` });
        }
      }
    }

    if (setDef && Array.isArray(setDef.bonuses) && setDef.bonuses.length > 0) {
      const pStats = getPlayerStats();
      const activeEntry = (pStats.activeSets || []).find((s) => s.id === setDef.id);
      const eqCount = activeEntry ? activeEntry.count : 0;
      for (const b of setDef.bonuses) {
        const unlocked = eqCount >= b.required;
        blueOptionLines.push({
          text: unlocked ? `~Set (${b.required} pzs): ${b.desc}~` : `Set (${b.required} pzs): ${b.desc}`,
          accent: unlocked ? 'set-on' : 'set-off'
        });
      }
    }
  } else if (source === 'belt' && opts.beltTool) {
    const bt = opts.beltTool;
    if (bt.owned && bt.power > 0) primaryGoldLines.push(`Poder de Recolección: ${bt.power}`);
    metaWhiteLines.push(`Nivel: [${bt.owned ? `Nv.${bt.level}` : 'Sin fabricar'} / 6]`);
    metaWhiteLines.push(`Cinturón de Herramientas`);
    intrinsicLines.push(`Función: ${bt.roleLabel}`);
    if (bt.owned) {
      blueOptionLines.push({ text: bt.isActive ? '~Equipada en mano activa~' : 'Disponible para usar desde el cinturón', accent: bt.isActive ? 'set-on' : '' });
    }
  } else if (entry?.kind === 'tool') {
    const lv = entry.level || state.tools?.[entry.id] || 1;
    const tDef = GameData.tools?.[entry.id];
    const tierObj = tDef?.tiers?.[Math.max(0, lv - 1)];
    if (tierObj?.power) primaryGoldLines.push(`Poder de Recolección: ${tierObj.power}`);
    metaWhiteLines.push(`Herramienta · Nivel [${lv}/6]`);
    if (tDef?.role) intrinsicLines.push(`Función: ${tDef.role}`);
    const isActive = state.equipment?.activeHand === entry.id;
    if (isActive) blueOptionLines.push({ text: '~Equipada en mano activa~', accent: 'set-on' });
  } else {
    if (itemDef?.healHp > 0) primaryGoldLines.push(`Restaura Vida: +${itemDef.healHp} HP`);
    if (itemDef?.healEnergy > 0) primaryGoldLines.push(`Restaura Maná: +${itemDef.healEnergy} Maná`);
    if (isScroll && taughtRecipe) {
      primaryGoldLines.push(`Fórmula: ${taughtRecipe.name}`);
      metaWhiteLines.push(`Pergamino de Receta`);
      intrinsicLines.push(alreadyLearned ? 'Estado: Ya conocida' : 'Estado: Sin aprender');
    } else if (entry?.kind === 'carried_chest') {
      metaWhiteLines.push(`Edificio Colocable · Nv.${entry.level || 1}`);
    } else if (visMeta) {
      metaWhiteLines.push(`${visMeta.label}${itemDef?.tier ? ` · Tier ${itemDef.tier}` : ''}`);
    } else {
      metaWhiteLines.push(`${rar.label}${itemDef?.tier ? ` · Tier ${itemDef.tier}` : ''}`);
    }
    if (qty > 1) metaWhiteLines.push(`Cantidad en pila: [${qty}]`);
    if (itemDef?.source) metaWhiteLines.push(`Origen: ${itemDef.source}`);
  }

  if (sellPrice > 0) {
    metaWhiteLines.push(`${source === 'shop' ? 'Precio' : 'Valor'}: ${sellPrice.toLocaleString('es-AR')} Oro`);
  }

  const compareHtml =
    (source === 'grid' || source === 'shop' || source === 'buyback') && slot
      ? buildComparisonHTML(slot, itemDef, refinePlus, gemId, false)
      : '';

  let actionsHtml = '';
  if (pin) {
    const btns = [];
    if (source === 'grid' && entry) {
      if (entry.kind === 'carried_chest' || itemDef?.category === 'building') {
        btns.push(`<button type="button" class="tq-tt-btn primary" data-tt-act="place_building">Colocar</button>`);
      } else if (isScroll) {
        if (!alreadyLearned) {
          btns.push(`<button type="button" class="tq-tt-btn learn" data-tt-act="learn_scroll">Aprender</button>`);
        }
        btns.push(`<button type="button" class="tq-tt-btn danger" data-tt-act="drop">Soltar</button>`);
      } else {
        if (entry.kind === 'weapon') {
          btns.push(`<button type="button" class="tq-tt-btn primary" data-tt-act="equip_right">Mano Der.</button>`);
          btns.push(`<button type="button" class="tq-tt-btn primary" data-tt-act="equip_left">Mano Izq.</button>`);
        } else if (GEAR_SLOT_META[entry.kind]) {
          btns.push(`<button type="button" class="tq-tt-btn primary" data-tt-act="equip">Equipar</button>`);
        } else if (entry.kind === 'tool') {
          const isActive = state.equipment?.activeHand === entry.id;
          btns.push(`<button type="button" class="tq-tt-btn primary" data-tt-act="tool">${isActive ? 'Guardar' : 'Usar'}</button>`);
        } else if (itemDef?.category === 'consumable') {
          btns.push(`<button type="button" class="tq-tt-btn primary" data-tt-act="use">Usar</button>`);
        } else if (itemDef?.category === 'seed') {
          btns.push(`<button type="button" class="tq-tt-btn primary" data-tt-act="seed">Sembrar</button>`);
        }
        if (entry.kind !== 'tool') {
          btns.push(`<button type="button" class="tq-tt-btn danger" data-tt-act="drop">Soltar</button>`);
        }
      }
    } else if (source === 'equipped' && (equipSlot || slot)) {
      const actualEquipSlot = equipSlot || slot;
      btns.push(`<button type="button" class="tq-tt-btn primary" data-tt-act="unequip">Desequipar</button>`);
      if (slot === 'weapon' && (actualEquipSlot === 'weapon' || actualEquipSlot === 'shield')) {
        btns.push(
          `<button type="button" class="tq-tt-btn" data-tt-act="swap_hand">${actualEquipSlot === 'weapon' ? 'Mano Izq.' : 'Mano Der.'}</button>`
        );
      }
      btns.push(`<button type="button" class="tq-tt-btn danger" data-tt-act="drop_eq">Soltar</button>`);
    } else if (source === 'belt' && opts.beltTool?.owned) {
      btns.push(
        `<button type="button" class="tq-tt-btn primary" data-tt-act="belt_use">${opts.beltTool.isActive ? 'Guardar' : 'Usar'}</button>`
      );
    }

    if (btns.length > 0) {
      actionsHtml = `<div class="tq-tt-actions">${btns.join('')}</div>`;
    }
  }

  const titleColor = resolveMuTitleColor({ isScroll, visMeta, rarity, refinePlus, gemId, slot, rar });
  const borderAccent =
    slot && refinePlus >= 12
      ? 'rgba(255, 56, 88, 0.78)'
      : slot && refinePlus >= 10
        ? 'rgba(255, 77, 109, 0.6)'
        : slot && (refinePlus >= 4 || gemId || rarity === 'rare' || rarity === 'epic' || rarity === 'mythic')
          ? 'rgba(52, 245, 123, 0.42)'
          : isScroll
            ? 'rgba(255, 213, 74, 0.5)'
            : 'rgba(126, 178, 255, 0.34)';

  const codeRowHtml = itemCode
    ? `<div class="tq-mu-code"><button type="button" class="tq-mu-code-btn" data-copy-code="${escapeHtml(itemCode)}" title="Tocá para copiar código">${escapeHtml(itemCode)}</button></div>`
    : '';

  const closeBtnHtml = pin
    ? `<button type="button" class="tq-mu-close" data-tt-close aria-label="Cerrar información">✕</button>`
    : '';

  el.innerHTML = `
    ${closeBtnHtml}
    <div class="tq-mu-title" style="color:${titleColor}">${escapeHtml(name)}${qty > 1 ? ` <span class="tq-mu-qty">×${qty}</span>` : ''}</div>
    ${primaryGoldLines.length ? `<div class="tq-mu-block tq-mu-gold">${primaryGoldLines.map((l) => `<div>${escapeHtml(l)}</div>`).join('')}</div>` : ''}
    ${metaWhiteLines.length ? `<div class="tq-mu-block tq-mu-white">${metaWhiteLines.map((l) => `<div>${escapeHtml(l)}</div>`).join('')}</div>` : ''}
    ${intrinsicLines.length ? `<div class="tq-mu-block tq-mu-sky">${intrinsicLines.map((l) => `<div>${escapeHtml(l)}</div>`).join('')}</div>` : ''}
    ${highlightGoldLines.length ? `<div class="tq-mu-block tq-mu-highlight">${highlightGoldLines.map((l) => `<div>${escapeHtml(l)}</div>`).join('')}</div>` : ''}
    ${blueOptionLines.length ? `<div class="tq-mu-block tq-mu-options">${blueOptionLines.map((o) => `<div class="tq-mu-opt ${o.accent ? `is-${o.accent}` : ''}">${escapeHtml(o.text)}</div>`).join('')}</div>` : ''}
    ${compareHtml}
    ${desc ? `<div class="tq-mu-desc">${escapeHtml(desc)}</div>` : ''}
    ${codeRowHtml}
    ${actionsHtml}
  `;

  el.style.borderColor = borderAccent;
  el.classList.remove('hidden');
  el.classList.toggle('pinned', pin);
  positionTooltip(el, clientX, clientY, anchorEl);

  bindCopyCodeButtons(el, ui);

  if (pin) {
    pinnedTooltipUid = getTooltipPinKey(opts);
    const closeBtn = el.querySelector('[data-tt-close]');
    if (closeBtn) {
      closeBtn.onclick = (ev) => {
        ev.stopPropagation();
        hideTQTooltip();
      };
    }
    el.querySelectorAll('[data-tt-act]').forEach((btn) => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        const act = btn.dataset.ttAct;
        hideTQTooltip();
        executeQuickAction(ui, act, opts);
      };
    });
  }
}

function executeQuickAction(ui, act, opts) {
  const { entry, slot, equipSlot, name } = opts || {};
  const targetEqSlot = equipSlot || slot;
  if (act === 'equip' && entry) {
    handleEquipFromGrid(ui, entry.uid);
  } else if (act === 'equip_right' && entry) {
    handleEquipFromGrid(ui, entry.uid, 'weapon');
  } else if (act === 'equip_left' && entry) {
    handleEquipFromGrid(ui, entry.uid, 'shield');
  } else if (act === 'swap_hand' && targetEqSlot) {
    const otherSlot = targetEqSlot === 'weapon' ? 'shield' : 'weapon';
    handleSwapHandSlots(ui, targetEqSlot, otherSlot);
  } else if (act === 'unequip' && targetEqSlot) {
    handleUnequipSlot(ui, targetEqSlot);
  } else if (act === 'tool' && entry) {
    if (toggleToolFromAnySource(ui, entry.id).ok) ui.renderModal();
  } else if (act === 'belt_use' && opts?.beltTool) {
    if (toggleToolFromAnySource(ui, opts.beltTool.key).ok) ui.renderModal();
  } else if (act === 'learn_scroll' && entry) {
    handleLearnScroll(ui, entry.id);
  } else if (act === 'place_building' && entry) {
    const started =
      entry.kind === 'carried_chest'
        ? building.startPlacementFromCarriedChest(ui.world)
        : building.startPlacementFromInventory(entry.id, ui.world);
    if (started) ui.closeModal();
  } else if (act === 'use' && entry) {
    const res = useConsumable(entry.id);
    if (res) {
      audio.playPotion();
      const parts = [];
      if (res.hpGained > 0 || (res.item?.healHp && !res.item?.healEnergy)) parts.push(`+${res.hpGained} HP`);
      if (res.enGained > 0 || (res.item?.healEnergy && !res.item?.healHp)) parts.push(`+${res.enGained} Maná`);
      ui.toast(`${res.item.name}: ${parts.join(' · ') || 'Usado'}`);
      ui.refreshHUD();
      ui.renderModal();
    }
  } else if (act === 'seed' && entry) {
    state.activeSeedId = entry.id;
    audio.playPlant();
    ui.toast(`Semilla activa: ${name}`);
    ui.renderModal();
  } else if (act === 'drop' && entry) {
    dropGridEntryToWorld(ui, entry.uid);
  } else if (act === 'drop_eq' && targetEqSlot) {
    dropEquippedToWorld(ui, targetEqSlot);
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

function handleSwapHandSlots(ui, fromSlot, toSlot) {
  const res = swapHandSlots(fromSlot, toSlot);
  if (!res.ok) {
    audio.playError();
    ui.toast(res.reason || 'No se puede mover a esa mano');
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
    ui.toast(res.reason || 'Espacio ocupado');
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

  const actualKind = getEquippedItemKind(GameData, slot, curId);
  const eqMeta = ensureEquippedGearMeta(state);
  state.equipment[slot] = meta.fallback;
  eqMeta[slot] = { refinePlus: 0, gemId: null };

  const hasAnyW =
    (state.equipment.weapon && state.equipment.weapon !== 'none') ||
    (state.equipment.shield &&
      state.equipment.shield !== 'none' &&
      getEquippedItemKind(GameData, 'shield', state.equipment.shield) === 'weapon');
  if (state.equipment.activeHand === 'weapon' && !hasAnyW) {
    state.equipment.activeHand = 'none';
  }

  const p = ui.world?.player || { x: 800, y: 635 };
  worldLoot.spawnGear(p.x, p.y, actualKind, curId, ui.world?.island, 0.7);
  syncGridState();
  audio.playDropMetal();
  saveGame();
  heroPreview3D.syncEquipment();
  bus.emit('state_changed');
  ui.refreshHUD();
  ui.renderModal();
}

function buildPaperSlotHTML(slotKey, sizeClass, pieceDef, plusLv = 0, gemId = null, actualKind = slotKey) {
  const filled = Boolean(pieceDef && pieceDef.id !== 'none');
  const rar = filled ? getRarityInfo(pieceDef.rarity) : null;
  const visualTier = filled ? getRefineVisualTier(plusLv) : 0;
  const refCls = visualTier > 0 ? `refine-tier-${visualTier}` : '';
  const gemObj = filled && actualKind === 'weapon' && gemId ? WEAPON_GEMS[gemId] || null : null;

  const isOffWeapon = slotKey === 'shield' && filled && actualKind === 'weapon';
  const label = isOffWeapon ? 'Arma (Mano Izq.)' : GEAR_SLOT_META[slotKey]?.label || slotKey;
  const shortLabel = isOffWeapon ? 'ARMA 2' : SHORT_SLOT_LABEL_MAP[slotKey] || label;
  const iconKey = filled ? pieceDef.iconKey : EMPTY_SLOT_ICON_MAP[slotKey];
  const styleAttr = filled
    ? `style="border-color:${rar.border};background:${rar.bg}"`
    : '';

  return `
    <div
      class="tq1-slot ${sizeClass} ${filled ? 'filled' : 'empty'} ${refCls}"
      data-eq-slot="${slotKey}"
      ${styleAttr}
      aria-label="${escapeHtml(label)}: ${filled ? escapeHtml(`${pieceDef.name}${plusLv > 0 ? ` +${plusLv}` : ''}`) : 'Vacío'}"
    >
      <span class="tq1-slot-lbl">${escapeHtml(shortLabel)}</span>
      <div class="tq1-slot-art">${iconHTML(iconKey, 48, 'tq1-art-img')}</div>
      ${gemObj ? `<span class="tq1-gem-dot" style="color:${gemObj.color}" title="${escapeHtml(gemObj.name)}">♦</span>` : ''}
      ${plusLv > 0 ? `<span class="tq1-slot-plus">+${plusLv}</span>` : ''}
    </div>
  `;
}

function buildToolBeltHTML() {
  const belt = getToolBeltState();
  const activeTool = belt.find((t) => t.isActive);
  const statusLabel = activeTool ? `Activa: ${activeTool.name} Nv.${activeTool.level}` : 'Forja: subir Nv.';

  const slotsHtml = belt
    .map((t) => {
      const stateCls = t.isActive ? 'owned active' : t.owned ? 'owned' : 'missing';
      const btnText = !t.owned ? '—' : t.isActive ? 'Guardar' : 'Usar';
      const dynIconKey = toolIconKey(t.key, Math.max(1, t.level || 1));
      const vTier = t.owned ? getToolVisualTier(t.level) : 0;
      const refCls = vTier > 0 ? `refine-tier-${vTier}` : '';
      return `
        <div class="tq1-belt-slot ${stateCls} ${refCls}" data-belt-slot="${t.key}">
          <div class="tq1-belt-top" data-belt-inspect="${t.key}" title="${escapeHtml(`${t.title} · ${t.roleLabel}`)}">
            ${iconHTML(dynIconKey, 28, 'tq1-art-img')}
            <span class="tq1-belt-lv">${t.owned ? `N${t.level}` : '—'}</span>
          </div>
          <div class="tq1-belt-name">${escapeHtml(t.name)}</div>
          <button
            type="button"
            class="tq1-belt-btn ${t.isActive ? 'active' : ''}"
            data-belt-use="${t.key}"
            ${t.owned ? '' : 'disabled'}
          >${btnText}</button>
        </div>
      `;
    })
    .join('');

  return `
    <div class="tq1-belt-hdr">
      <span>Cinturón de Herramientas</span>
      <small>${escapeHtml(statusLabel)}</small>
    </div>
    <div class="tq1-belt-row">${slotsHtml}</div>
  `;
}

/**
 * Grilla reutilizable 12×5 (Inventario, Materiales, Edificios y Mercader).
 * Usa DocumentFragment para montar celdas e ítems en un único reflow DOM.
 */
export function renderTetrisGrid(container, ui, options = {}) {
  const {
    gridKey = 'bagGrid',
    entries = null,
    allowDrag = true,
    onItemClick = null,
    onItemRightClick = null,
    onDragStartItem = null,
    onItemInspect = null,
    getItemTooltipExtra = null
  } = options;

  const list = Array.isArray(entries) ? entries : state[gridKey] || [];

  container.innerHTML = '';
  container.className = 'tq1-grid-12x5';
  container.style.setProperty('--cols', GRID_COLS);
  container.style.setProperty('--rows', GRID_ROWS);

  const frag = document.createDocumentFragment();
  const unlockedCells = getUnlockedGridCells(state);
  const lockSvg =
    '<svg class="tq1-cell-lock-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';

  // 1. Celdas de fondo (60 base + 24 bloqueadas desbloqueables con Recolector)
  const cellNodes = new Array(GRID_COLS * GRID_ROWS);
  let cellIdx = 0;
  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      const cell = document.createElement('div');
      const linearIdx = y * GRID_COLS + x;
      const unlocked = isCellUnlocked(x, y, unlockedCells);
      const isNextUnlock = !unlocked && linearIdx === unlockedCells;
      cell.className = unlocked
        ? 'tq1-cell-bg'
        : isNextUnlock
          ? 'tq1-cell-bg is-locked is-next-unlock'
          : 'tq1-cell-bg is-locked';
      cell.dataset.gx = String(x);
      cell.dataset.gy = String(y);
      if (!unlocked) {
        cell.dataset.locked = '1';
        cell.title = 'Celda bloqueada · Subí el atributo Recolector en Estadísticas (+1 celda por punto)';
        cell.innerHTML = lockSvg;
        cell.addEventListener('click', (ev) => {
          ev.stopPropagation();
          audio.playError();
          const hasPts = (state.attrPoints || 0) > 0;
          ui.toast(
            hasPts
              ? '¡Tenés puntos disponibles! Subí Recolector en Estadísticas (+1 celda).'
              : 'Celda bloqueada · Subí el atributo Recolector en Estadísticas (+1 celda por punto).'
          );
        });
      }
      cell.style.gridColumn = String(x + 1);
      cell.style.gridRow = String(y + 1);
      frag.appendChild(cell);
      cellNodes[cellIdx++] = cell;
    }
  }

  // 2. Ítems ubicados con su huella w × h y datos propios de instancia
  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    const meta = getEntryMeta(GameData, entry);
    if (!meta) continue;
    const isScroll = Boolean(meta.def && isRecipeScroll(meta.def));
    const rar = getRarityInfo(meta.rarity);

    const isSeedActive =
      entry.kind === 'item' && entry.id === state.activeSeedId && meta.def?.category === 'seed';
    const isToolActive = entry.kind === 'tool' && state.equipment?.activeHand === entry.id;

    const isGear = isRefineableGearSlot(entry.kind);
    const plusLv = isGear ? clampRefinePlus(entry.refinePlus) : 0;
    const gemId = entry.kind === 'weapon' && entry.gemId && WEAPON_GEMS[entry.gemId] ? entry.gemId : null;
    const gemObj = gemId ? WEAPON_GEMS[gemId] : null;

    const toolLv = entry.kind === 'tool' ? entry.level || state.tools?.[entry.id] || 1 : 0;
    const chestLv = entry.kind === 'carried_chest' ? Math.max(1, Number(entry.level) || 1) : 0;
    const visualTier = isGear
      ? getRefineVisualTier(plusLv)
      : entry.kind === 'tool'
        ? getToolVisualTier(toolLv)
        : 0;
    const refCls = visualTier > 0 ? ` refine-tier-${visualTier}` : '';

    const el = document.createElement('div');
    el.className = `tq1-item ${GEAR_SLOT_META[entry.kind] ? 'is-gear' : 'is-item'}${isScroll ? ' is-scroll' : ''}${refCls}`;
    el.dataset.uid = entry.uid;
    el.style.gridColumn = `${entry.x + 1} / span ${entry.w}`;
    el.style.gridRow = `${entry.y + 1} / span ${entry.h}`;
    el.style.borderColor = isScroll ? '#facc15' : rar.border;
    el.style.background = `linear-gradient(180deg, ${rar.bg}, rgba(10, 13, 21, 0.94))`;

    const displayIconKey = entry.kind === 'tool' ? toolIconKey(entry.id, toolLv) : meta.iconKey;

    el.innerHTML = `
      <div class="tq1-item-art">${iconHTML(displayIconKey, 48, 'tq1-art-img')}</div>
      ${isScroll ? `<span class="tq1-item-scroll-badge">📜</span>` : ''}
      ${gemObj ? `<span class="tq1-gem-dot" style="color:${gemObj.color}">♦</span>` : ''}
      ${entry.qty > 1 ? `<span class="tq1-item-qty">${entry.qty}</span>` : ''}
      ${plusLv > 0 ? `<span class="tq1-item-plus">+${plusLv}</span>` : ''}
      ${toolLv > 0 ? `<span class="tq1-item-plus">N${toolLv}</span>` : ''}
      ${chestLv > 0 ? `<span class="tq1-item-plus">Nv.${chestLv}</span>` : ''}
      ${isSeedActive || isToolActive ? `<span class="tq1-item-tag">★</span>` : ''}
    `;

    const buildTooltipOpts = () => {
      const extra = getItemTooltipExtra ? getItemTooltipExtra(entry, meta) : {};
      return {
        source: 'grid',
        slot: GEAR_SLOT_META[entry.kind] ? entry.kind : null,
        entry,
        itemDef: meta.def,
        rarity: meta.rarity,
        visualTier,
        refinePlus: plusLv,
        gemId,
        name: plusLv > 0 ? `${meta.name} +${plusLv}` : meta.name,
        desc: extra.desc ?? meta.desc,
        sellPrice: extra.sellPrice ?? meta.sellPrice,
        w: entry.w,
        h: entry.h,
        qty: entry.qty
      };
    };

    el.addEventListener('pointerenter', (e) => {
      if (dragState || e.pointerType === 'touch' || pinnedTooltipUid) return;
      const opts = buildTooltipOpts();
      if (onItemInspect) onItemInspect(opts, el);
      showTQTooltip(ui, opts, e.clientX, e.clientY, false);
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

    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      hideTQTooltip();
      if (onItemRightClick) {
        onItemRightClick(entry, meta, e);
      } else {
        quickActivateGridEntry(ui, entry, meta);
      }
    });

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
        const tooltipOpts = buildTooltipOpts();
        if (onItemInspect) onItemInspect(tooltipOpts, el);
        onDragStartItem(e, {
          source: 'grid',
          gridKey,
          uid: entry.uid,
          kind: entry.kind,
          id: entry.id,
          w: entry.w,
          h: entry.h,
          meta: { ...meta, iconKey: displayIconKey },
          el,
          tooltipOpts
        });
      });
    } else if (onItemClick) {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (onItemInspect) onItemInspect(buildTooltipOpts(), el);
        onItemClick(entry, meta, e);
      });
    }

    frag.appendChild(el);
  }

  container.appendChild(frag);
  return cellNodes;
}

function quickActivateGridEntry(ui, entry, meta) {
  if (!entry) return;
  if (GEAR_SLOT_META[entry.kind]) {
    handleEquipFromGrid(ui, entry.uid);
  } else if (meta?.def && isRecipeScroll(meta.def)) {
    handleLearnScroll(ui, entry.id);
  } else if (entry.kind === 'tool') {
    if (toggleToolFromAnySource(ui, entry.id).ok) {
      ui.renderModal();
    }
  } else if (meta?.def?.category === 'consumable') {
    const res = useConsumable(entry.id);
    if (res) {
      audio.playPotion();
      const parts = [];
      if (res.hpGained > 0 || (res.item?.healHp && !res.item?.healEnergy)) parts.push(`+${res.hpGained} HP`);
      if (res.enGained > 0 || (res.item?.healEnergy && !res.item?.healHp)) parts.push(`+${res.enGained} Maná`);
      ui.toast(`${res.item.name}: ${parts.join(' · ') || 'Usado'}`);
      ui.refreshHUD();
      ui.renderModal();
    }
  } else if (meta?.def?.category === 'seed') {
    state.activeSeedId = entry.id;
    audio.playPlant();
    ui.toast(`Semilla equipada: ${meta.name}`);
    ui.renderModal();
  }
}

function buildStatsHTML(stats) {
  const xpNeeded = state.level * 120;
  const xpPct = Math.max(0, Math.min(100, Math.round((state.xp / xpNeeded) * 100)));
  const hasPts = state.attrPoints > 0;
  const totalScrolls = getRecipeScrolls().length;
  const learnedCount = Array.isArray(state.learnedRecipes) ? state.learnedRecipes.length : 0;

  return `
    <div class="tq1-stats tq1-stats-pane">
      <div class="tq1-stats-head">
        <div>
          <div class="tq1-hero-name">Héroe del Egeo</div>
          <div class="tq1-hero-rank">${escapeHtml(getRankTitle())}</div>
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
        ${stats.weaponGem ? `<div class="tq1-stat-line"><span>Gema Activa</span><strong style="color:${stats.weaponGem.color}">♦ ${escapeHtml(stats.weaponGem.name)}</strong></div>` : ''}
        <div class="tq1-stat-line"><span>Recetas de Jefe</span><strong style="color:#fde047">${learnedCount} / ${totalScrolls}</strong></div>
        <div class="tq1-armor-zones">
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
          <span>Comercio <small class="c-dim">(+EN · Vel)</small></span>
          <span class="tq1-attr-val">${hasPts ? '<button type="button" class="tq1-plus" data-attr="trade">+</button>' : ''}<strong>${state.attributes.trade}</strong></span>
        </div>
        <div class="tq1-stat-line">
          <span>Recolector <small class="c-dim">${stats.unlockedBagCells < stats.maxBagCells ? '(+1 Celda · +2% Farmeo)' : '(+2% Farmeo · Máx. Celdas)'}</small></span>
          <span class="tq1-attr-val">${hasPts ? '<button type="button" class="tq1-plus" data-attr="gather">+</button>' : ''}<strong>${state.attributes.gather || 1}</strong></span>
        </div>
      </div>

      <div class="tq1-resist-strip">
        <span class="tq1-res"><i class="r-fire">●</i>Fue ${stats.resistances.fire}%</span>
        <span class="tq1-res"><i class="r-cold">●</i>Frío ${stats.resistances.cold}%</span>
        <span class="tq1-res"><i class="r-pois">●</i>Ven ${stats.resistances.poison}%</span>
        <span class="tq1-res"><i class="r-pierce">●</i>Perf ${stats.resistances.pierce}%</span>
      </div>
    </div>
  `;
}

export function renderCharacterModal(ui, titleEl, tabsEl, bodyEl) {
  ensureBeltAndScrollStyles();
  cleanupOrphanDragGhosts();
  hideTQTooltip();
  tabsEl.innerHTML = '';

  if (!ui.charRightTab || !['inventory', 'materials', 'stats'].includes(ui.charRightTab)) {
    ui.charRightTab = 'inventory';
  }

  const stats = getPlayerStats();
  titleEl.textContent = `Héroe — Nv.${state.level}`;

  const activeSetPill = (stats.activeSets || [])
    .map(
      (s) =>
        `<span class="tq1-set-pill ${s.active ? 'active' : ''}" title="${escapeHtml(s.bonusDesc)}">${escapeHtml(s.name)} ${s.count}/${s.needed}</span>`
    )
    .join('');

  const slotPlus = (slotKey) => getEquippedGearPlus(slotKey);
  const weaponGemId = getEquippedGearGem('weapon');
  const isOffHandWeapon = Boolean(stats.offHandWeapon && stats.offHandWeapon.id !== 'none');
  const offHandPiece = isOffHandWeapon ? stats.offHandWeapon : stats.shield;
  const offHandGemId = isOffHandWeapon ? getEquippedGearGem('shield') : null;
  const offHandKind = isOffHandWeapon ? 'weapon' : 'shield';

  const wrap = document.createElement('div');
  wrap.className = 'tq1-window tq1-two-col';
  wrap.innerHTML = `
    <!-- COLUMNA IZQUIERDA FIJA: VISOR 3D + 7 RANURAS (INSTANCIA EQUIPADA) + CINTURÓN -->
    <section class="tq1-paperdoll tq1-col-left" aria-label="Equipo del Personaje">
      <div class="tq1-doll-layout">
        <div class="tq1-col-side">
          ${buildPaperSlotHTML('weapon', 'sz-2x4', stats.weapon, slotPlus('weapon'), weaponGemId, 'weapon')}
          ${buildPaperSlotHTML('gauntlets', 'sz-2x2', stats.gauntlets, slotPlus('gauntlets'))}
        </div>

        <div class="tq1-col-center">
          <div class="tq1-head-slot-row">
            ${buildPaperSlotHTML('helmet', 'sz-2x2', stats.helmet, slotPlus('helmet'))}
          </div>
          <div class="tq1-hero-stage">
            <div id="tq-hero-3d-host" class="tq1-hero-3d-host"></div>
            <button type="button" class="tq1-rot-btn left" id="tq-rot-left" aria-label="Girar izquierda">‹</button>
            <button type="button" class="tq1-rot-btn right" id="tq-rot-right" aria-label="Girar derecha">›</button>
          </div>
          <div class="tq1-lower-slots">
            ${buildPaperSlotHTML('legs', 'sz-2x2', stats.legs, slotPlus('legs'))}
            ${buildPaperSlotHTML('boots', 'sz-2x2', stats.boots, slotPlus('boots'))}
          </div>
        </div>

        <div class="tq1-col-side">
          ${buildPaperSlotHTML('shield', 'sz-2x3', offHandPiece, slotPlus('shield'), offHandGemId, offHandKind)}
          ${buildPaperSlotHTML('armor', 'sz-2x3', stats.armor, slotPlus('armor'))}
        </div>
      </div>

      <div id="tq1-tool-belt-host" class="tq1-tool-belt" aria-label="Cinturón de Herramientas"></div>
    </section>

    <!-- COLUMNA DERECHA: INVENTARIO | MATERIALES | ESTADÍSTICAS -->
    <section class="tq1-bag-panel tq1-col-right" aria-label="Panel de Inventario">
      <div class="tq1-bag-switchbar">
        <div class="tq1-seg-tabs" role="tablist" aria-label="Secciones de Inventario">
          <button type="button" role="tab" aria-selected="${ui.charRightTab === 'inventory'}" class="tq1-seg-btn ${ui.charRightTab === 'inventory' ? 'active' : ''}" data-right-tab="inventory">Inventario</button>
          <button type="button" role="tab" aria-selected="${ui.charRightTab === 'materials'}" class="tq1-seg-btn ${ui.charRightTab === 'materials' ? 'active' : ''}" data-right-tab="materials">Materiales</button>
          <button type="button" role="tab" aria-selected="${ui.charRightTab === 'stats'}" class="tq1-seg-btn ${ui.charRightTab === 'stats' ? 'active' : ''}" data-right-tab="stats">Estadísticas</button>
        </div>
        <div class="tq1-bag-right">
          <button
            type="button"
            class="tq1-sort-btn ${ui.charRightTab === 'stats' ? 'is-placeholder-hidden' : ''}"
            id="tq1-btn-sort"
            title="Auto-ordenar"
            ${ui.charRightTab === 'stats' ? 'disabled aria-hidden="true" tabindex="-1"' : ''}
          >⇅</button>
          <div class="tq1-gold-box" title="Oro">
            ${iconHTML('gold_coin', 13)}
            <span>${state.gold.toLocaleString('es-AR')}</span>
          </div>
        </div>
      </div>

      <div id="tq1-right-pane" class="tq1-right-pane" role="tabpanel"></div>
    </section>
  `;

  bodyEl.appendChild(wrap);

  const host3d = wrap.querySelector('#tq-hero-3d-host');
  if (host3d) heroPreview3D.mount(host3d);
  wrap.querySelector('#tq-rot-left')?.addEventListener('click', () => heroPreview3D.rotateBy(-0.55));
  wrap.querySelector('#tq-rot-right')?.addEventListener('click', () => heroPreview3D.rotateBy(0.55));

  const beltHost = wrap.querySelector('#tq1-tool-belt-host');
  const paperSlots = Array.from(wrap.querySelectorAll('[data-eq-slot]'));
  const rightPane = wrap.querySelector('#tq1-right-pane');
  const sortBtn = wrap.querySelector('#tq1-btn-sort');
  let activeGridHost = null;
  let activeGridKey = 'bagGrid';
  let cellNodes = [];

  const clearSelectionMarks = () => {
    wrap.querySelectorAll('.is-selected').forEach((n) => n.classList.remove('is-selected'));
  };

  const selectInspectorItem = (_opts, elToMark = null) => {
    clearSelectionMarks();
    if (elToMark) elToMark.classList.add('is-selected');
  };

  const renderToolBelt = () => {
    if (!beltHost) return;
    beltHost.innerHTML = buildToolBeltHTML();
    const beltItems = getToolBeltState();
    const byKey = Object.fromEntries(beltItems.map((b) => [b.key, b]));

    beltHost.querySelectorAll('[data-belt-use]').forEach((btn) => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        hideTQTooltip();
        const key = btn.dataset.beltUse;
        const res = useBeltTool(key);
        if (!res.ok) {
          audio.playError();
          ui.toast('Fabrica esta herramienta en Nv.1 en Fabricar.');
          return;
        }
        audio.playCraft();
        heroPreview3D.syncEquipment();
        bus.emit('state_changed');
        ui.refreshHUD();
        renderToolBelt();
        if (ui.charRightTab === 'stats') renderRightPane();
      };
    });

    beltHost.querySelectorAll('[data-belt-inspect]').forEach((el) => {
      el.onclick = (ev) => {
        ev.stopPropagation();
        const key = el.dataset.beltInspect;
        const bt = byKey[key];
        if (!bt) return;
        const rarity =
          bt.level >= 6
            ? 'mythic'
            : bt.level >= 5
              ? 'epic'
              : bt.level >= 3
                ? 'rare'
                : bt.level >= 2
                  ? 'uncommon'
                  : 'common';
        const desc = bt.owned
          ? `Herramienta para ${bt.roleLabel.toLowerCase()} (Poder ${bt.power}). Mejórala en Forja y Mejoras.`
          : `Sin fabricar. Créala en Nv.1 en Fabricar para ${bt.roleLabel.toLowerCase()}.`;
        const opts = {
          source: 'belt',
          beltTool: bt,
          rarity,
          visualTier: bt.owned ? getToolVisualTier(bt.level) : 0,
          name: bt.title,
          desc,
          sellPrice: 0,
          qty: 1
        };
        const slotWrap = el.closest('.tq1-belt-slot') || el;
        const pinKey = getTooltipPinKey(opts);
        const alreadyPinned = pinnedTooltipUid && pinnedTooltipUid === pinKey;
        selectInspectorItem(opts, slotWrap);
        if (alreadyPinned) {
          hideTQTooltip();
        } else {
          showTQTooltip(ui, opts, ev.clientX, ev.clientY, true, slotWrap);
        }
      };
    });
  };

  renderToolBelt();

  const clearDragHighlights = () => {
    for (let i = 0; i < cellNodes.length; i++) {
      cellNodes[i]?.classList.remove('hl-ok', 'hl-bad');
    }
    for (let i = 0; i < paperSlots.length; i++) {
      paperSlots[i].classList.remove('hl-ok', 'hl-bad');
    }
  };

  const getGridCoordsFromPoint = (clientX, clientY, w, h) => {
    if (!activeGridHost) return null;
    const rect = activeGridHost.getBoundingClientRect();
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
    for (let i = 0; i < paperSlots.length; i++) {
      const s = paperSlots[i];
      const r = s.getBoundingClientRect();
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
        return s;
      }
    }
    return null;
  };

  const startPointerDrag = (e, payload) => {
    cleanupOrphanDragGhosts();

    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;
    let ghostEl = null;
    const pointerId = e.pointerId;

    const cleanupListeners = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', abort);
      window.removeEventListener('blur', abort);
      if (activeDragCleanup === abort) {
        activeDragCleanup = null;
      }
    };

    const abort = () => {
      cleanupListeners();
      if (ghostEl) {
        ghostEl.remove();
        ghostEl = null;
      }
      payload.el?.classList.remove('is-dragging');
      clearDragHighlights();
      dragState = null;
    };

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
        const refRect = activeGridHost ? activeGridHost.getBoundingClientRect() : null;
        const cw = refRect && refRect.width > 0 ? Math.max(22, refRect.width / GRID_COLS) : 32;
        const ch = refRect && refRect.height > 0 ? Math.max(22, refRect.height / GRID_ROWS) : 32;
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

      if (GEAR_SLOT_META[payload.kind]) {
        for (let i = 0; i < paperSlots.length; i++) {
          const s = paperSlots[i];
          if (canEquipKindInSlot(payload.kind, s.dataset.eqSlot)) {
            s.classList.add('hl-ok');
          }
        }
      }

      const overSlot = getPaperSlotAtPoint(ev.clientX, ev.clientY);
      if (overSlot) {
        const slotKey = overSlot.dataset.eqSlot;
        if (!canEquipKindInSlot(payload.kind, slotKey)) {
          overSlot.classList.remove('hl-ok');
          overSlot.classList.add('hl-bad');
        }
        return;
      }

      const gc = getGridCoordsFromPoint(ev.clientX, ev.clientY, payload.w, payload.h);
      if (gc && activeGridHost) {
        if (payload.source === 'equipped' && activeGridKey !== 'bagGrid') {
          for (let dy = 0; dy < payload.h; dy++) {
            for (let dx = 0; dx < payload.w; dx++) {
              const idx = (gc.gy + dy) * GRID_COLS + (gc.gx + dx);
              if (cellNodes[idx]) cellNodes[idx].classList.add('hl-bad');
            }
          }
          return;
        }

        const gridArr = state[activeGridKey] || [];
        const ignoreUid = payload.source === 'grid' ? payload.uid : null;
        const unlockedCells = getUnlockedGridCells(state);
        const chk = canPlaceAt(gridArr, gc.gx, gc.gy, payload.w, payload.h, ignoreUid, unlockedCells);
        let allowDrop = chk.fits;

        if (!allowDrop && !chk.locked && payload.source === 'grid') {
          const movingEntry = gridArr.find((it) => it.uid === payload.uid);
          if (canMergeStackAt(gridArr, GameData, movingEntry, gc.gx, gc.gy, unlockedCells)) {
            allowDrop = true;
          }
        }

        const cls = allowDrop ? 'hl-ok' : 'hl-bad';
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
      cleanupListeners();

      if (ghostEl) {
        ghostEl.remove();
        ghostEl = null;
      }
      payload.el?.classList.remove('is-dragging');
      clearDragHighlights();
      dragState = null;

      if (!moved) {
        const pinKey = getTooltipPinKey(payload.tooltipOpts);
        const alreadyPinned = pinnedTooltipUid && pinnedTooltipUid === pinKey;
        selectInspectorItem(payload.tooltipOpts, payload.el);
        if (alreadyPinned) {
          hideTQTooltip();
        } else {
          showTQTooltip(ui, payload.tooltipOpts, ev.clientX, ev.clientY, true, payload.el);
        }
        return;
      }

      const overSlot = getPaperSlotAtPoint(ev.clientX, ev.clientY);
      if (overSlot && payload.source === 'grid' && payload.gridKey === 'bagGrid') {
        handleEquipFromGrid(ui, payload.uid, overSlot.dataset.eqSlot);
        return;
      }
      if (overSlot && payload.source === 'equipped' && overSlot.dataset.eqSlot !== payload.slot) {
        handleSwapHandSlots(ui, payload.slot, overSlot.dataset.eqSlot);
        return;
      }

      const gc = getGridCoordsFromPoint(ev.clientX, ev.clientY, payload.w, payload.h);
      if (gc && activeGridHost) {
        if (payload.source === 'grid') {
          const res = moveGridEntry(payload.uid, gc.gx, gc.gy, activeGridKey);
          if (res.ok) {
            audio.playPlant();
            saveGame();
            renderRightPane();
          } else {
            audio.playError();
            if (res.reason) ui.toast(res.reason);
          }
        } else if (payload.source === 'equipped') {
          if (activeGridKey === 'bagGrid') {
            handleUnequipSlot(ui, payload.slot, gc.gx, gc.gy);
          } else {
            audio.playError();
          }
        }
        return;
      }

      const sheetRect = document.getElementById('modal-sheet')?.getBoundingClientRect();
      if (
        sheetRect &&
        payload.kind !== 'tool' &&
        (ev.clientX < sheetRect.left - 18 ||
          ev.clientX > sheetRect.right + 18 ||
          ev.clientY < sheetRect.top - 18 ||
          ev.clientY > sheetRect.bottom + 18)
      ) {
        if (payload.source === 'grid') dropGridEntryToWorld(ui, payload.uid);
        else if (payload.source === 'equipped') dropEquippedToWorld(ui, payload.slot);
      }
    };

    activeDragCleanup = abort;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', abort);
    window.addEventListener('blur', abort);
  };

  const renderRightPane = () => {
    hideTQTooltip();
    clearSelectionMarks();
    const tab = ui.charRightTab;
    wrap.querySelectorAll('[data-right-tab]').forEach((b) => {
      const isAct = b.dataset.rightTab === tab;
      b.classList.toggle('active', isAct);
      b.setAttribute('aria-selected', String(isAct));
    });
    if (sortBtn) {
      const hideSort = tab === 'stats';
      sortBtn.classList.toggle('is-placeholder-hidden', hideSort);
      sortBtn.disabled = hideSort;
      sortBtn.tabIndex = hideSort ? -1 : 0;
      if (hideSort) sortBtn.setAttribute('aria-hidden', 'true');
      else sortBtn.removeAttribute('aria-hidden');
    }

    rightPane.innerHTML = '';
    activeGridHost = null;
    cellNodes = [];

    if (tab === 'stats') {
      rightPane.innerHTML = buildStatsHTML(getPlayerStats());
      rightPane.querySelectorAll('[data-attr]').forEach((btn) => {
        btn.onclick = () => {
          const attr = btn.dataset.attr;
          const prevUnlocked = getGridTotalCells();
          if (allocateAttribute(attr)) {
            audio.playUpgrade();
            if (attr === 'gather') {
              const nextUnlocked = getGridTotalCells();
              const maxCells = getGridMaxCells();
              if (nextUnlocked > prevUnlocked) {
                ui.toast(`Recolector +1 · ¡+1 celda desbloqueada (${nextUnlocked}/${maxCells})!`);
              } else {
                ui.toast('Recolector +1 · +2% velocidad de recolección');
              }
            }
            ui.refreshHUD();
            renderRightPane();
          }
        };
      });
      return;
    }

    activeGridKey = tab === 'materials' ? 'materialsGrid' : 'bagGrid';
    const usedCells = getGridUsedCells(activeGridKey);
    const totalCells = getGridTotalCells();
    const maxCells = getGridMaxCells();
    const lockedRemaining = Math.max(0, maxCells - totalCells);

    const gridWrap = document.createElement('div');
    gridWrap.className = 'tq1-grid-wrap';

    const gridHost = document.createElement('div');
    gridHost.id = 'tq1-grid-host';
    gridWrap.appendChild(gridHost);

    const footer = document.createElement('div');
    footer.className = 'tq1-bag-footer';
    const lockPillHtml =
      lockedRemaining > 0
        ? `<button type="button" class="tq1-lock-pill" data-goto-stats title="Subí el atributo Recolector en Estadísticas para desbloquear +1 celda por punto">🔒 +${lockedRemaining} Recolector</button>`
        : '';
    footer.innerHTML = `
      <div class="tq1-bag-meta">
        <span class="tq1-cap-txt">${tab === 'materials' ? 'Materiales' : 'Celdas'} <b>${usedCells}/${totalCells}</b></span>
        ${lockPillHtml}
        ${tab === 'inventory' ? activeSetPill : ''}
      </div>
    `;
    footer.querySelector('[data-goto-stats]')?.addEventListener('click', () => {
      ui.charRightTab = 'stats';
      renderRightPane();
    });
    gridWrap.appendChild(footer);
    rightPane.appendChild(gridWrap);

    activeGridHost = gridHost;
    cellNodes = renderTetrisGrid(gridHost, ui, {
      gridKey: activeGridKey,
      allowDrag: true,
      onDragStartItem: startPointerDrag,
      onItemInspect: selectInspectorItem
    });
  };

  wrap.querySelectorAll('[data-right-tab]').forEach((btn) => {
    btn.onclick = () => {
      const next = btn.dataset.rightTab;
      if (ui.charRightTab === next) return;
      ui.charRightTab = next;
      renderRightPane();
    };
  });

  sortBtn?.addEventListener('click', () => {
    if (ui.charRightTab === 'stats') return;
    hideTQTooltip();
    const targetKey = ui.charRightTab === 'materials' ? 'materialsGrid' : 'bagGrid';
    if (sortBagGrid(targetKey)) {
      audio.playCraft();
      saveGame();
      renderRightPane();
    }
  });

  renderRightPane();

  // Eventos de las 7 ranuras del Paper-Doll (leyendo instancia equipada; soporta arma en ambas manos)
  for (let i = 0; i < paperSlots.length; i++) {
    const slotEl = paperSlots[i];
    const slotKey = slotEl.dataset.eqSlot;
    const eqId = state.equipment[slotKey];
    const filled = Boolean(eqId && eqId !== 'none');
    if (!filled) continue;
    const actualKind = getEquippedItemKind(GameData, slotKey, eqId);
    const pieceDef = getGearDef(GameData, slotKey, eqId);
    if (!pieceDef) continue;
    const [w, h] = pieceDef.gridSize || GEAR_SLOT_META[actualKind].defaultSize;
    const refPlus = getEquippedGearPlus(slotKey);
    const gemId = getEquippedGearGem(slotKey);
    const visualTier = getRefineVisualTier(refPlus);

    const tooltipOpts = {
      source: 'equipped',
      slot: actualKind,
      equipSlot: slotKey,
      entry: null,
      itemDef: pieceDef,
      rarity: pieceDef.rarity || 'common',
      visualTier,
      refinePlus: refPlus,
      gemId,
      name: refPlus > 0 ? `${pieceDef.name} +${refPlus}` : pieceDef.name,
      desc: pieceDef.desc || '',
      sellPrice: pieceDef.sellPrice || Math.max(10, Math.round((pieceDef.priceGold || 50) * 0.45)),
      w,
      h,
      qty: 1
    };

    slotEl.addEventListener('pointerenter', (e) => {
      if (dragState || e.pointerType === 'touch' || pinnedTooltipUid) return;
      selectInspectorItem(tooltipOpts, slotEl);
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
      selectInspectorItem(tooltipOpts, slotEl);
      startPointerDrag(e, {
        source: 'equipped',
        slot: slotKey,
        kind: actualKind,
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
    if (
      pinnedTooltipUid &&
      !e.target.closest('#tq-tooltip') &&
      !e.target.closest('.tq1-item') &&
      !e.target.closest('[data-eq-slot]') &&
      !e.target.closest('[data-belt-inspect]')
    ) {
      hideTQTooltip();
    }
  });
}
