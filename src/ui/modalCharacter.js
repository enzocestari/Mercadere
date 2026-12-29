// ============================================================================
// Mercadere — Ventana de Personaje, Cinturón de Herramientas e Inventario
// ============================================================================
// - Columna izquierda fija: Visor 3D + 7 ranuras de armadura/arma + Cinturón
//   de 4 Herramientas (Hacha, Pico, Pala, Caña) con botón "Usar".
// - Columna derecha: Inventario | Materiales | Estadísticas.
// - Pergaminos de Recetas (Monstruos Finales): botón "Aprender" integrado.
// - Movimiento estricto en cuadrícula 12×5 sin intercambio (no-swap).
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
  saveGame,
  getToolBeltState,
  useBeltTool,
  hasLearnedRecipe,
  learnRecipeScroll
} from '../core/state.js';
import { isRecipeScroll, getRecipeScrolls } from '../data/items.js';
import { getRecipeById } from '../data/recipes.js';
import {
  GRID_COLS,
  GRID_ROWS,
  GEAR_SLOT_META,
  getRarityInfo,
  getEntryMeta,
  getGearDef,
  canPlaceAt,
  canMergeStackAt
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

function ensureBeltAndScrollStyles() {
  if (document.getElementById('tq1-belt-inline-style')) return;
  const style = document.createElement('style');
  style.id = 'tq1-belt-inline-style';
  style.textContent = `
    .tq1-col-left {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 6px;
      min-height: 0;
    }
    .tq1-tool-belt {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 5px 6px;
      border-radius: 8px;
      background: linear-gradient(180deg, rgba(22, 18, 14, 0.92), rgba(13, 10, 8, 0.96));
      border: 1px solid rgba(201, 154, 78, 0.42);
      box-shadow: inset 0 1px 0 rgba(255, 226, 168, 0.12);
      flex-shrink: 0;
    }
    .tq1-belt-hdr {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: #d8bc88;
      padding: 0 2px;
    }
    .tq1-belt-hdr small {
      font-size: 9px;
      font-weight: 600;
      text-transform: none;
      letter-spacing: 0;
      color: #9b8c74;
    }
    .tq1-belt-row {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 5px;
    }
    .tq1-belt-slot {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      padding: 4px 3px 3px;
      border-radius: 6px;
      background: rgba(10, 9, 8, 0.85);
      border: 1px solid rgba(138, 114, 74, 0.45);
      min-width: 0;
      transition: border-color 0.14s ease, box-shadow 0.14s ease;
    }
    .tq1-belt-slot.owned {
      border-color: rgba(212, 167, 88, 0.62);
    }
    .tq1-belt-slot.active {
      border-color: #f5c85b;
      background: linear-gradient(180deg, rgba(64, 46, 18, 0.88), rgba(20, 15, 9, 0.94));
      box-shadow: 0 0 10px rgba(245, 200, 91, 0.28);
    }
    .tq1-belt-slot.missing {
      opacity: 0.62;
      border-style: dashed;
    }
    .tq1-belt-top {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 26px;
      cursor: pointer;
    }
    .tq1-belt-top .tq1-art-img {
      width: 24px;
      height: 24px;
      object-fit: contain;
    }
    .tq1-belt-lv {
      position: absolute;
      top: -2px;
      right: 1px;
      font-size: 8.5px;
      font-weight: 800;
      padding: 0 3px;
      border-radius: 3px;
      background: rgba(15, 12, 9, 0.92);
      border: 1px solid rgba(212, 167, 88, 0.55);
      color: #f5d27a;
      line-height: 1.3;
    }
    .tq1-belt-name {
      font-size: 9px;
      font-weight: 700;
      color: #efe2c8;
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
      border: 1px solid rgba(212, 167, 88, 0.65);
      background: linear-gradient(180deg, #5a3f1d, #3a2610);
      color: #fce8b2;
      font-size: 9px;
      font-weight: 800;
      letter-spacing: 0.02em;
      cursor: pointer;
      line-height: 1.25;
    }
    .tq1-belt-btn.active {
      border-color: #56c286;
      background: linear-gradient(180deg, #256444, #17402b);
      color: #d8fbe6;
    }
    .tq1-belt-btn:disabled {
      border-color: rgba(110, 98, 82, 0.35);
      background: rgba(34, 30, 26, 0.7);
      color: #847a6b;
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
    }
    .tq-tt-btn.learn {
      border-color: #facc15;
      background: linear-gradient(180deg, #8a5e14, #593a09);
      color: #fef08a;
    }
    @media (max-height: 430px) {
      .tq1-tool-belt { padding: 4px 5px; gap: 2px; }
      .tq1-belt-top { height: 22px; }
      .tq1-belt-top .tq1-art-img { width: 20px; height: 20px; }
      .tq1-belt-name { font-size: 8.5px; }
      .tq1-belt-btn { font-size: 8.5px; padding: 1.5px 2px; }
    }
  `;
  document.head.appendChild(style);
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
  // Fallback para herramientas heredadas fuera del cinturón (ej. martillo)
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

export function showTQTooltip(ui, opts, clientX, clientY, pin = false) {
  const el = document.getElementById('tq-tooltip');
  if (!el || !opts) return;

  const { source, slot, entry, itemDef, rarity, name, desc, sellPrice, w, h, qty } = opts;
  const rar = getRarityInfo(rarity);
  const lines = [];
  const isScroll = Boolean(itemDef && isRecipeScroll(itemDef));
  const taughtRecipe = isScroll ? getRecipeById(itemDef.teachesRecipeId) : null;
  const alreadyLearned = taughtRecipe ? hasLearnedRecipe(taughtRecipe.id) : false;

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
  if (isScroll && taughtRecipe) {
    lines.push(`<span>Enseña fórmula</span><strong style="color:#fde047">${taughtRecipe.name}</strong>`);
    lines.push(
      `<span>Estado</span><strong style="color:${alreadyLearned ? '#86efac' : '#f5c85b'}">${alreadyLearned ? 'Ya conocida (no se consume)' : 'Sin registrar'}</strong>`
    );
  }
  if (source === 'belt' && opts.beltTool) {
    const bt = opts.beltTool;
    lines.push(`<span>Función</span><strong>${bt.roleLabel}</strong>`);
    if (bt.owned) {
      lines.push(`<span>Nivel</span><strong>Nv.${bt.level} / 6</strong>`);
      if (bt.power > 0) lines.push(`<span>Potencia</span><strong>${bt.power}</strong>`);
    }
  }

  const slotLabel =
    slot && GEAR_SLOT_META[slot]
      ? `${GEAR_SLOT_META[slot].label}${w && h ? ` · ${w}×${h}` : ''}`
      : source === 'belt'
        ? `Cinturón · ${opts.beltTool?.owned ? `Nv.${opts.beltTool.level}` : 'Sin fabricar'}`
        : isScroll
          ? 'Pergamino de Receta'
          : entry?.kind === 'carried_chest'
            ? `Edificio · Nv.${entry.level || 1}`
            : entry?.kind === 'tool'
              ? `Herramienta · Nv.${entry.level || 1}`
              : itemDef?.category === 'consumable'
                ? 'Consumible'
                : itemDef?.category === 'forge_part'
                  ? 'Pieza de Forja'
                  : itemDef?.category === 'seed'
                    ? 'Semilla'
                    : itemDef?.category === 'building'
                      ? 'Edificio'
                      : 'Material';

  const compareHtml =
    (source === 'grid' || source === 'shop' || source === 'buyback') && slot
      ? buildComparisonHTML(slot, itemDef)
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
        if (GEAR_SLOT_META[entry.kind]) {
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
    } else if (source === 'equipped' && slot) {
      btns.push(`<button type="button" class="tq-tt-btn primary" data-tt-act="unequip">Desequipar</button>`);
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

  el.innerHTML = `
    <div class="tq-tt-title" style="color:${isScroll ? '#fde047' : rar.color}">${name}${qty > 1 ? ` <span class="tq-tt-qty">×${qty}</span>` : ''}</div>
    <div class="tq-tt-sub">${rar.label} · ${slotLabel}</div>
    ${lines.length ? `<div class="tq-tt-stats">${lines.map((l) => `<div class="tq-tt-stat">${l}</div>`).join('')}</div>` : ''}
    ${compareHtml}
    ${desc ? `<div class="tq-tt-desc">${desc}</div>` : ''}
    ${sellPrice > 0 ? `<div class="tq-tt-val">Valor: <span>${sellPrice} Oro</span></div>` : ''}
    ${actionsHtml}
  `;

  el.style.borderColor = isScroll ? '#facc15' : rar.border;
  el.classList.remove('hidden');
  el.classList.toggle('pinned', pin);
  positionTooltip(el, clientX, clientY);

  if (pin) {
    pinnedTooltipUid = entry?.uid || (source === 'belt' ? `belt:${opts.beltTool?.key}` : `eq:${slot}`);
    el.querySelectorAll('[data-tt-act]').forEach((btn) => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        const act = btn.dataset.ttAct;
        hideTQTooltip();
        if (act === 'equip' && entry) {
          handleEquipFromGrid(ui, entry.uid);
        } else if (act === 'unequip' && slot) {
          handleUnequipSlot(ui, slot);
        } else if (act === 'tool' && entry) {
          if (toggleToolFromAnySource(ui, entry.id).ok) {
            ui.renderModal();
          }
        } else if (act === 'belt_use' && opts.beltTool) {
          if (toggleToolFromAnySource(ui, opts.beltTool.key).ok) {
            ui.renderModal();
          }
        } else if (act === 'learn_scroll' && entry) {
          handleLearnScroll(ui, entry.id);
        } else if (act === 'place_building' && entry) {
          const started =
            entry.kind === 'carried_chest'
              ? building.startPlacementFromCarriedChest(ui.world)
              : building.startPlacementFromInventory(entry.id, ui.world);
          if (started) {
            ui.closeModal();
          }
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

function buildToolBeltHTML() {
  const belt = getToolBeltState();
  const activeTool = belt.find((t) => t.isActive);
  const statusLabel = activeTool ? `Activa: ${activeTool.name} Nv.${activeTool.level}` : 'Herrero: mejoras';

  const slotsHtml = belt
    .map((t) => {
      const stateCls = t.isActive ? 'owned active' : t.owned ? 'owned' : 'missing';
      const btnText = !t.owned ? '—' : t.isActive ? 'Guardar' : 'Usar';
      return `
        <div class="tq1-belt-slot ${stateCls}" data-belt-slot="${t.key}">
          <div class="tq1-belt-top" data-belt-inspect="${t.key}" title="${t.title} · ${t.roleLabel}">
            ${iconHTML(t.iconKey, 28, 'tq1-art-img')}
            <span class="tq1-belt-lv">${t.owned ? `N${t.level}` : '—'}</span>
          </div>
          <div class="tq1-belt-name">${t.name}</div>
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
      <small>${statusLabel}</small>
    </div>
    <div class="tq1-belt-row">${slotsHtml}</div>
  `;
}

/**
 * Render reusable 12×5 Grid (used in Inventory, Materials, Buildings, and Merchant)
 */
export function renderTetrisGrid(container, ui, options = {}) {
  const {
    gridKey = 'bagGrid',
    entries = null,
    allowDrag = true,
    onItemClick = null,
    onItemRightClick = null,
    onDragStartItem = null,
    getItemTooltipExtra = null
  } = options;

  const list = Array.isArray(entries) ? entries : state[gridKey] || [];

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
  for (const entry of list) {
    const meta = getEntryMeta(GameData, entry);
    if (!meta) continue;
    const isScroll = Boolean(meta.def && isRecipeScroll(meta.def));
    const rar = getRarityInfo(meta.rarity);
    const el = document.createElement('div');
    el.className = `tq1-item ${GEAR_SLOT_META[entry.kind] ? 'is-gear' : 'is-item'}${isScroll ? ' is-scroll' : ''}`;
    el.dataset.uid = entry.uid;
    el.style.gridColumn = `${entry.x + 1} / span ${entry.w}`;
    el.style.gridRow = `${entry.y + 1} / span ${entry.h}`;
    el.style.borderColor = isScroll ? '#facc15' : rar.border;
    el.style.background = `linear-gradient(180deg, ${rar.bg}, rgba(10, 9, 8, 0.92))`;

    const isSeedActive =
      entry.kind === 'item' && entry.id === state.activeSeedId && meta.def?.category === 'seed';
    const isToolActive = entry.kind === 'tool' && state.equipment?.activeHand === entry.id;
    const plusLv = entry.kind === 'weapon' ? Math.max(0, getGearUpgradeLevel('weapon', entry.id) - 1) : 0;
    const toolLv = entry.kind === 'tool' ? entry.level || state.tools?.[entry.id] || 1 : 0;
    const chestLv = entry.kind === 'carried_chest' ? Math.max(1, Number(entry.level) || 1) : 0;

    el.innerHTML = `
      <div class="tq1-item-art">${iconHTML(meta.iconKey, 48, 'tq1-art-img')}</div>
      ${isScroll ? `<span class="tq1-item-scroll-badge">📜</span>` : ''}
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
        name: meta.name,
        desc: extra.desc ?? meta.desc,
        sellPrice: extra.sellPrice ?? meta.sellPrice,
        w: entry.w,
        h: entry.h,
        qty: entry.qty
      };
    };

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
        onDragStartItem(e, {
          source: 'grid',
          gridKey,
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
      ui.toast(`${res.item.name}: +${res.hpGained} HP · +${res.enGained} EN`);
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
        `<span class="tq1-set-pill ${s.active ? 'active' : ''}" title="${s.bonusDesc}">${s.name} ${s.count}/${s.needed}</span>`
    )
    .join('');

  const wrap = document.createElement('div');
  wrap.className = 'tq1-window tq1-two-col';
  wrap.innerHTML = `
    <!-- COLUMNA IZQUIERDA FIJA: VISOR 3D + 7 RANURAS + CINTURÓN DE HERRAMIENTAS -->
    <section class="tq1-paperdoll tq1-col-left" aria-label="Equipo del Personaje">
      <div class="tq1-doll-layout">
        <div class="tq1-col-side">
          ${buildPaperSlotHTML('weapon', 'sz-2x4', stats.weapon, stats.weaponRefinePlus > 0 ? `+${stats.weaponRefinePlus}` : '')}
          ${buildPaperSlotHTML('gauntlets', 'sz-2x2', stats.gauntlets)}
        </div>

        <div class="tq1-col-center">
          <div class="tq1-head-slot-row">
            ${buildPaperSlotHTML('helmet', 'sz-2x2', stats.helmet)}
          </div>
          <div class="tq1-hero-stage">
            <div id="tq-hero-3d-host" class="tq1-hero-3d-host"></div>
            <button type="button" class="tq1-rot-btn left" id="tq-rot-left" aria-label="Girar izquierda">‹</button>
            <button type="button" class="tq1-rot-btn right" id="tq-rot-right" aria-label="Girar derecha">›</button>
          </div>
          <div class="tq1-lower-slots">
            ${buildPaperSlotHTML('legs', 'sz-2x2', stats.legs)}
            ${buildPaperSlotHTML('boots', 'sz-2x2', stats.boots)}
          </div>
        </div>

        <div class="tq1-col-side">
          ${buildPaperSlotHTML('shield', 'sz-2x3', stats.shield)}
          ${buildPaperSlotHTML('armor', 'sz-2x3', stats.armor)}
        </div>
      </div>

      <div id="tq1-tool-belt-host" class="tq1-tool-belt" aria-label="Cinturón de Herramientas"></div>
    </section>

    <!-- COLUMNA DERECHA: 3 PESTAÑAS LIMPIAS (INVENTARIO | MATERIALES | ESTADÍSTICAS) -->
    <section class="tq1-bag-panel tq1-col-right" aria-label="Panel de Inventario">
      <div class="tq1-bag-switchbar">
        <div class="tq1-seg-tabs">
          <button type="button" class="tq1-seg-btn ${ui.charRightTab === 'inventory' ? 'active' : ''}" data-right-tab="inventory">Inventario</button>
          <button type="button" class="tq1-seg-btn ${ui.charRightTab === 'materials' ? 'active' : ''}" data-right-tab="materials">Materiales</button>
          <button type="button" class="tq1-seg-btn ${ui.charRightTab === 'stats' ? 'active' : ''}" data-right-tab="stats">Estadísticas</button>
        </div>
        <div class="tq1-bag-right">
          <button type="button" class="tq1-sort-btn ${ui.charRightTab === 'stats' ? 'hidden' : ''}" id="tq1-btn-sort" title="Auto-ordenar">⇅</button>
          <div class="tq1-gold-box" title="Oro">
            ${iconHTML('gold_coin', 13)}
            <span>${state.gold.toLocaleString('es-AR')}</span>
          </div>
        </div>
      </div>

      <div id="tq1-right-pane" class="tq1-right-pane"></div>
    </section>
  `;

  bodyEl.appendChild(wrap);

  // Montar visor 3D en vivo del héroe una sola vez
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
          ui.toast('Fabrica esta herramienta en Nv.1 en la Mesa de Crafteo.');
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
        const pinKey = `belt:${key}`;
        if (pinnedTooltipUid === pinKey) {
          hideTQTooltip();
          return;
        }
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
          ? `Herramienta de cinturón para ${bt.roleLabel.toLowerCase()}. Llévala al Herrero para subirla de nivel con materiales y oro.`
          : `Sin fabricar. Créala en Nv.1 en la Mesa de Crafteo para ${bt.roleLabel.toLowerCase()}.`;
        showTQTooltip(
          ui,
          {
            source: 'belt',
            beltTool: bt,
            rarity,
            name: bt.title,
            desc,
            sellPrice: 0,
            qty: 1
          },
          ev.clientX,
          ev.clientY,
          true
        );
      };
    });
  };

  renderToolBelt();

  const clearDragHighlights = () => {
    for (const c of cellNodes) c.classList.remove('hl-ok', 'hl-bad');
    for (const s of paperSlots) s.classList.remove('hl-ok', 'hl-bad');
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
        const chk = canPlaceAt(gridArr, gc.gx, gc.gy, payload.w, payload.h, ignoreUid);
        let allowDrop = chk.fits;

        if (!allowDrop && payload.source === 'grid') {
          const movingEntry = gridArr.find((it) => it.uid === payload.uid);
          if (canMergeStackAt(gridArr, GameData, movingEntry, gc.gx, gc.gy)) {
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
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);

      if (ghostEl) ghostEl.remove();
      payload.el.classList.remove('is-dragging');
      clearDragHighlights();
      dragState = null;

      if (!moved) {
        const key = payload.source === 'grid' ? payload.uid : `eq:${payload.slot}`;
        if (pinnedTooltipUid === key) {
          hideTQTooltip();
        } else {
          showTQTooltip(ui, payload.tooltipOpts, ev.clientX, ev.clientY, true);
        }
        return;
      }

      const overSlot = getPaperSlotAtPoint(ev.clientX, ev.clientY);
      if (overSlot && payload.source === 'grid' && payload.gridKey === 'bagGrid') {
        handleEquipFromGrid(ui, payload.uid, overSlot.dataset.eqSlot);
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

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  };

  const renderRightPane = () => {
    hideTQTooltip();
    const tab = ui.charRightTab;
    wrap.querySelectorAll('[data-right-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.rightTab === tab);
    });
    if (sortBtn) sortBtn.classList.toggle('hidden', tab === 'stats');

    rightPane.innerHTML = '';
    activeGridHost = null;
    cellNodes = [];

    if (tab === 'stats') {
      rightPane.innerHTML = buildStatsHTML(getPlayerStats());
      rightPane.querySelectorAll('[data-attr]').forEach((btn) => {
        btn.onclick = () => {
          if (allocateAttribute(btn.dataset.attr)) {
            audio.playUpgrade();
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

    const gridWrap = document.createElement('div');
    gridWrap.className = 'tq1-grid-wrap';

    const gridHost = document.createElement('div');
    gridHost.id = 'tq1-grid-host';
    gridWrap.appendChild(gridHost);

    const footer = document.createElement('div');
    footer.className = 'tq1-bag-footer';
    footer.innerHTML = `
      <div class="tq1-bag-meta">
        <span class="tq1-cap-txt">${tab === 'materials' ? 'Materiales' : 'Celdas'} ${usedCells}/${totalCells}</span>
        ${tab === 'inventory' ? activeSetPill : ''}
      </div>
    `;
    gridWrap.appendChild(footer);
    rightPane.appendChild(gridWrap);

    activeGridHost = gridHost;
    cellNodes = renderTetrisGrid(gridHost, ui, {
      gridKey: activeGridKey,
      allowDrag: true,
      onDragStartItem: startPointerDrag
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

  // Eventos de las 7 ranuras del Paper-Doll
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
