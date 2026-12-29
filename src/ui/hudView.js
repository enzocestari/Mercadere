// ============================================================================
// Mercadere — HUD Principal, Minimapa de Exploración y Barra de Objetivo
// ============================================================================
// - Sin ciclo día/noche ni contador de días.
// - Minimapa de isla completa con Niebla de Exploración (muestra qué falta
//   recorrer + % explorado + Cueva, Jefes, Élites y NPCs).
// ============================================================================

import {
  GameData,
  state,
  getPlayerStats,
  getToolBeltState,
  getIslandConstructions
} from '../core/state.js';
import { getZoneAtPosition } from '../data/islands.js';
import { economy } from '../systems/economy.js';
import { combat } from '../systems/combat.js';
import { building } from '../systems/building.js';
import { getGatherProfile } from '../systems/world.js';
import { iconHTML } from './icons.js';

const FOG_COLS = 28;
const FOG_ROWS = 20;
const exploredFogByMap = new Map();

let lastActionIconKey = '';
let lastSoundState = null;
let minimapBound = false;
let minimapOpen = true;

function getFogGrid(mapId) {
  let grid = exploredFogByMap.get(mapId);
  if (!grid) {
    grid = new Uint8Array(FOG_COLS * FOG_ROWS);
    exploredFogByMap.set(mapId, grid);
  }
  return grid;
}

function revealFogAt(isl, wx, wy) {
  if (!isl || !isl.size) return { grid: null, pct: 0 };
  const grid = getFogGrid(isl.id);
  const w = Math.max(1, isl.size.w);
  const h = Math.max(1, isl.size.h);
  const revealRadius = w > 2400 ? 480 : 340;

  const cellW = w / FOG_COLS;
  const cellH = h / FOG_ROWS;
  const radCols = Math.ceil(revealRadius / cellW);
  const radRows = Math.ceil(revealRadius / cellH);
  const cx = Math.floor((wx / w) * FOG_COLS);
  const cy = Math.floor((wy / h) * FOG_ROWS);

  for (let r = Math.max(0, cy - radRows); r <= Math.min(FOG_ROWS - 1, cy + radRows); r++) {
    for (let c = Math.max(0, cx - radCols); c <= Math.min(FOG_COLS - 1, cx + radCols); c++) {
      const worldCellX = (c + 0.5) * cellW;
      const worldCellY = (r + 0.5) * cellH;
      if (Math.hypot(worldCellX - wx, worldCellY - wy) <= revealRadius) {
        grid[r * FOG_COLS + c] = 1;
      }
    }
  }

  let seen = 0;
  for (let i = 0; i < grid.length; i++) {
    if (grid[i]) seen++;
  }
  return { grid, pct: Math.round((seen / grid.length) * 100) };
}

function isCellExplored(grid, isl, wx, wy) {
  if (!grid || !isl?.size) return true;
  const c = Math.max(0, Math.min(FOG_COLS - 1, Math.floor((wx / Math.max(1, isl.size.w)) * FOG_COLS)));
  const r = Math.max(0, Math.min(FOG_ROWS - 1, Math.floor((wy / Math.max(1, isl.size.h)) * FOG_ROWS)));
  return grid[r * FOG_COLS + c] === 1;
}

function bindMinimapToggle() {
  if (minimapBound) return;
  const btn = document.getElementById('btn-minimap');
  const wrap = document.getElementById('hud-minimap-wrap');
  if (!btn || !wrap) return;
  minimapBound = true;

  // Mostrar minimapa abierto por defecto para ver el avance de exploración
  wrap.classList.toggle('collapsed', !minimapOpen);
  btn.setAttribute('aria-expanded', String(minimapOpen));

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    minimapOpen = !minimapOpen;
    wrap.classList.toggle('collapsed', !minimapOpen);
    btn.setAttribute('aria-expanded', String(minimapOpen));
  });
}

function renderMinimap(world) {
  if (!world || !world.island) return;
  const isl = world.island;
  const px = world.player?.x ?? 0;
  const py = world.player?.y ?? 0;

  // Siempre actualizar la niebla aunque el minimapa esté plegado
  const { grid, pct } = revealFogAt(isl, px, py);

  if (!minimapOpen) return;
  const canvas = document.getElementById('hud-minimap-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const cw = canvas.width;
  const ch = canvas.height;
  const pad = 6;
  const mapW = cw - pad * 2;
  const mapH = ch - pad * 2;
  const iw = Math.max(1, isl.size?.w || 1600);
  const ih = Math.max(1, isl.size?.h || 1180);

  const toX = (wx) => pad + (wx / iw) * mapW;
  const toY = (wy) => pad + (wy / ih) * mapH;

  // 1. Fondo (agua profunda o roca de cueva)
  ctx.clearRect(0, 0, cw, ch);
  ctx.fillStyle = isl.isCave ? '#121018' : '#0a334d';
  ctx.fillRect(0, 0, cw, ch);

  // 2. Silueta completa del terreno de la isla/cueva
  ctx.fillStyle = isl.isCave ? '#38322e' : (isl.palette?.grass || '#5f7e42');
  ctx.beginPath();
  ctx.roundRect(pad + 2, pad + 2, mapW - 4, mapH - 4, isl.isCave ? 6 : 14);
  ctx.fill();

  ctx.strokeStyle = isl.isCave ? 'rgba(56, 189, 248, 0.45)' : 'rgba(226, 198, 138, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 3. Zonas clave y puntos de interés
  const drawDot = (wx, wy, color, radius = 2.2) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(toX(wx), toY(wy), radius, 0, Math.PI * 2);
    ctx.fill();
  };

  // Construcciones y edificios
  for (const b of isl.buildings || []) {
    drawDot(b.x + (b.w || 0) * 0.5, b.y + (b.h || 0) * 0.5, '#f5c85b', 2.4);
  }
  if (!isl.isCave) {
    for (const c of getIslandConstructions(isl.id)) {
      drawDot(c.x, c.y, '#56c286', 2.0);
    }
  }

  // NPCs
  for (const npc of isl.npcs || []) {
    drawDot(npc.x, npc.y, '#7dd3fc', 2.2);
  }

  // Portal de Cueva (siempre visible como referencia de exploración)
  if (!isl.isCave && isl.cave?.entrance) {
    drawDot(isl.cave.entrance.x, isl.cave.entrance.y, '#38bdf8', 3.4);
  } else if (isl.isCave && isl.exit) {
    drawDot(isl.exit.x, isl.exit.y, '#fde047', 3.4);
  }

  // Enemigos ya descubiertos (Jefes en naranja, Élites en dorado, comunes en rojo)
  for (let i = 0; i < combat.enemies.length; i++) {
    const en = combat.enemies[i];
    if (!en || en.dead) continue;
    if (!en.isBoss && !isCellExplored(grid, isl, en.x, en.y)) continue;
    if (en.isBoss) {
      drawDot(en.x, en.y, '#f97316', 3.4);
    } else if (en.isHeroElite) {
      drawDot(en.x, en.y, '#facc15', 2.6);
    } else {
      drawDot(en.x, en.y, 'rgba(239, 83, 71, 0.9)', 1.7);
    }
  }

  // 4. Niebla de guerra sobre las celdas que todavía faltan mirar
  if (grid) {
    const cellW = mapW / FOG_COLS;
    const cellH = mapH / FOG_ROWS;
    ctx.fillStyle = 'rgba(8, 9, 12, 0.72)';
    for (let r = 0; r < FOG_ROWS; r++) {
      for (let c = 0; c < FOG_COLS; c++) {
        if (grid[r * FOG_COLS + c] === 0) {
          ctx.fillRect(
            pad + c * cellW,
            pad + r * cellH,
            Math.ceil(cellW),
            Math.ceil(cellH)
          );
        }
      }
    }
  }

  // 5. Jugador (siempre encima de la niebla)
  const jx = toX(px);
  const jy = toY(py);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(jx, jy, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f5c85b';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 6. Indicador de porcentaje explorado
  ctx.font = '700 9.5px Inter, system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(10, 9, 8, 0.78)';
  ctx.fillRect(cw - 34, 3, 31, 13);
  ctx.fillStyle = '#f5d27a';
  ctx.fillText(`${pct}%`, cw - 5, 12.5);
}

function syncEnemyTargetBar() {
  const barEl = document.getElementById('hud-enemy-target');
  if (!barEl) return;

  const target = combat.getActiveTarget();
  if (!target) {
    barEl.classList.add('hidden');
    return;
  }

  barEl.classList.remove('hidden');
  barEl.classList.toggle('is-elite', Boolean(target.isHeroElite));
  barEl.classList.toggle('is-boss', Boolean(target.isBoss));

  const starEl = document.getElementById('hud-enemy-star');
  const nameEl = document.getElementById('hud-enemy-name');
  const lvEl = document.getElementById('hud-enemy-level');
  const catEl = document.getElementById('hud-enemy-cat');
  const hpTextEl = document.getElementById('hud-enemy-hp-text');
  const hpFillEl = document.getElementById('hud-enemy-hp-fill');

  const isStarred = Boolean(target.isHeroElite || target.isBoss);
  if (starEl) starEl.classList.toggle('hidden', !isStarred);
  if (nameEl) nameEl.textContent = target.name || 'Enemigo';
  if (lvEl) lvEl.textContent = `Nv.${target.level || 1}`;
  if (catEl) {
    const roleTag = target.isBoss
      ? 'Monstruo Final'
      : target.isHeroElite
        ? 'Élite'
        : target.role === 'support'
          ? 'Chamán'
          : target.role === 'ranged'
            ? 'Rango'
            : '';
    catEl.textContent = roleTag
      ? `${target.category || 'Bestia'} · ${roleTag}`
      : (target.category || 'Bestia');
  }
  const curHp = Math.max(0, Math.round(target.hp));
  const maxHp = Math.max(1, Math.round(target.maxHp));
  if (hpTextEl) hpTextEl.textContent = `${curHp}/${maxHp}`;
  if (hpFillEl) {
    hpFillEl.style.width = `${Math.max(0, Math.min(100, Math.round((curHp / maxHp) * 100)))}%`;
  }
}

let lastGatherIconKey = '';

function syncGatherHUD(world) {
  const barEl = document.getElementById('hud-gather-bar');
  const vignetteEl = document.getElementById('hud-danger-vignette');
  const autoBtn = document.getElementById('btn-auto-gather');
  const autoLabel = document.getElementById('auto-gather-label');
  const cancelBtn = document.getElementById('btn-gather-cancel');

  const session = world?.gatherSession?.active ? world.gatherSession : null;
  const activeNode = world?.getActiveOrNearbyNode?.() || null;
  const underAttack = Boolean(session && session.attackedAlertTimer > 0);

  if (vignetteEl) {
    vignetteEl.classList.toggle('active', underAttack);
  }

  if (barEl) {
    if (!session || !session.node) {
      barEl.classList.add('hidden');
      barEl.classList.remove('is-auto', 'is-danger');
    } else {
      const n = session.node;
      const itemObj = GameData.itemMap[n.item];
      const maxC = Math.max(1, n.maxCharges || 10);
      const curC = Math.max(0, n.charges ?? maxC);
      const pct = Math.max(0, Math.min(100, Math.round((session.elapsed / Math.max(0.1, session.duration)) * 100)));
      const remSec = Math.max(0, session.duration - session.elapsed).toFixed(1);

      barEl.classList.remove('hidden');
      barEl.classList.toggle('is-auto', Boolean(session.auto));
      barEl.classList.toggle('is-danger', underAttack);

      const icoEl = document.getElementById('hud-gather-icon');
      const iconKey = itemObj?.iconKey || (session.isTree ? 'roble' : 'piedra');
      if (icoEl && iconKey !== lastGatherIconKey) {
        lastGatherIconKey = iconKey;
        icoEl.innerHTML = iconHTML(iconKey, 24);
      }

      const nameEl = document.getElementById('hud-gather-name');
      if (nameEl) {
        const prefix = session.isTree ? '🪓' : '⛏️';
        nameEl.textContent = `${prefix} ${itemObj?.name || n.item}`;
      }

      const chEl = document.getElementById('hud-gather-charges');
      if (chEl) chEl.textContent = `${curC}/${maxC}`;

      const modeEl = document.getElementById('hud-gather-mode');
      if (modeEl) {
        modeEl.textContent = underAttack
          ? '⚠ ¡BAJO ATAQUE!'
          : session.auto
            ? session.isTree
              ? 'AUTO-TALAR'
              : 'AUTO-MINAR'
            : 'EXTRAYENDO';
      }

      const subEl = document.getElementById('hud-gather-sub');
      if (subEl) {
        const toolTag = session.bareHand
          ? 'Mano limpia'
          : `${session.isTree ? 'Hacha' : 'Pico'} Nv.${session.toolLevel}`;
        const manaTag = session.unitManaCost
          ? ` · -${session.unitManaCost} maná/u${session.auto ? ' (×2)' : ''}`
          : '';
        const penTag = session.penalized ? ' · Nodo duro' : '';
        const riskTag = session.auto && !world?.island?.isSafeZone ? ' · Ruido activo' : '';
        subEl.textContent = underAttack
          ? `¡Recibiste -${session.lastHitDmg || 1} HP! Cancela o defiéndete.`
          : `${toolTag}${manaTag}${penTag}${riskTag} · ${remSec}s`;
      }

      const fillEl = document.getElementById('hud-gather-fill');
      if (fillEl) fillEl.style.width = `${pct}%`;

      if (cancelBtn) {
        cancelBtn.textContent = session.auto
          ? session.isTree
            ? 'Cancelar Auto-tala'
            : 'Cancelar Auto-minado'
          : 'Cancelar';
      }

      const defBtn = document.getElementById('btn-gather-defend');
      if (defBtn) defBtn.classList.toggle('hidden', !underAttack);
    }
  }

  if (autoBtn && autoLabel) {
    const activeAuto = Boolean(session?.auto);
    const showNode = !building.isBuildMode() ? (session?.node || activeNode) : null;
    const canShow = Boolean(showNode);

    if (!canShow) {
      autoBtn.classList.add('hidden');
      autoBtn.classList.remove('is-active', 'is-locked');
    } else {
      const isTree = showNode.kind === 'tree';
      const toolKey = isTree ? 'axe' : 'pickaxe';
      const prof = getGatherProfile(showNode, state.tools?.[toolKey] || 0);
      const locked = !activeAuto && !prof.allowed;

      autoBtn.classList.remove('hidden');
      autoBtn.classList.toggle('is-active', activeAuto);
      autoBtn.classList.toggle('is-locked', locked);
      autoBtn.title = locked
        ? prof.reason || 'Herramienta insuficiente'
        : activeAuto
          ? isTree
            ? 'Cancelar Auto-tala (F)'
            : 'Cancelar Auto-minado (F)'
          : isTree
            ? 'Auto-talar este árbol (F)'
            : 'Auto-minar esta veta (F)';
      autoLabel.textContent = activeAuto
        ? isTree
          ? 'Parar tala'
          : 'Parar mina'
        : isTree
          ? 'Auto-talar'
          : 'Auto-minar';
    }
  }
}

export function refreshHUD(world) {
  bindMinimapToggle();

  const stats = getPlayerStats();
  const activeMap = world?.island || GameData.islandMap[state.currentIslandId];

  const hpVal = Math.round(state.hp);
  const enVal = state.energy < stats.maxEnergy ? Math.floor(state.energy) : Math.round(state.energy);
  const hpPct = Math.max(0, Math.min(100, Math.round((state.hp / stats.maxHp) * 100)));
  const enPct = Math.max(0, Math.min(100, Math.round((state.energy / stats.maxEnergy) * 100)));
  const xpPct = Math.max(0, Math.min(100, Math.round((state.xp / (state.level * 120)) * 100)));

  const lvEl = document.getElementById('hud-level');
  if (lvEl) lvEl.textContent = state.level;
  const dotEl = document.getElementById('hud-attr-dot');
  if (dotEl) dotEl.classList.toggle('hidden', state.attrPoints <= 0);
  const hpBar = document.getElementById('hud-hp-bar');
  if (hpBar) hpBar.style.width = `${hpPct}%`;
  const hpTxt = document.getElementById('hud-hp-text');
  if (hpTxt) hpTxt.textContent = `${hpVal}/${stats.maxHp}`;
  const enBar = document.getElementById('hud-energy-bar');
  if (enBar) enBar.style.width = `${enPct}%`;
  const enTxt = document.getElementById('hud-energy-text');
  if (enTxt) enTxt.textContent = `${enVal}/${stats.maxEnergy}`;
  const xpBar = document.getElementById('hud-xp-bar');
  if (xpBar) xpBar.style.width = `${xpPct}%`;

  const goldEl = document.getElementById('hud-gold');
  if (goldEl) goldEl.textContent = state.gold.toLocaleString('es-AR');

  const islEl = document.getElementById('hud-island');
  if (islEl) {
    islEl.textContent = activeMap ? activeMap.name : 'Mapa';
  }

  const statusEl = document.getElementById('hud-day');
  if (statusEl) {
    const activeTool = getToolBeltState().find((t) => t.isActive);
    let badgeText = '';
    if (activeTool) {
      badgeText = `${activeTool.name} Nv.${activeTool.level}`;
    } else if (world?.isInCave) {
      badgeText = 'Cueva Minera';
    } else if (world?.island && world.player) {
      const zone = getZoneAtPosition(world.island, world.player.x, world.player.y);
      if (zone) badgeText = zone.name;
    }

    if (badgeText) {
      statusEl.textContent = badgeText;
      statusEl.classList.remove('hidden');
    } else {
      statusEl.textContent = '';
      statusEl.classList.add('hidden');
    }
  }

  if (lastSoundState !== state.soundEnabled) {
    lastSoundState = state.soundEnabled;
    const sndBtn = document.getElementById('btn-sound');
    if (sndBtn) sndBtn.innerHTML = iconHTML(state.soundEnabled ? 'sound_on' : 'sound_off', 14);
  }

  const cycleEl = document.getElementById('hud-cycle');
  const eventEl = document.getElementById('hud-event-text');
  if (cycleEl && eventEl) {
    const cycle = economy.getCycle();
    cycleEl.textContent = cycle.name;
    const ep = state.economy?.activeEpisode;
    eventEl.textContent = ep ? `${ep.title}: ${ep.desc}` : cycle.desc;
  }

  const potionQty =
    (state.inventory.pocion_ambrosia || 0) +
    (state.inventory.elixir_vigor || 0) +
    (state.inventory.nectar_olimpo || 0) +
    (state.inventory.pan_dorado || 0);
  const potEl = document.getElementById('hud-potion-count');
  if (potEl) potEl.textContent = potionQty;

  syncEnemyTargetBar();
  syncGatherHUD(world);
  renderMinimap(world);

  const btn = document.getElementById('btn-action');
  const iconEl = document.getElementById('action-icon');
  const labelEl = document.getElementById('action-label');
  if (!btn || !iconEl || !labelEl) return;

  btn.classList.remove('combat-mode', 'idle-mode');

  const activeTool = getToolBeltState().find((t) => t.isActive);
  let desiredIconKey = activeTool
    ? activeTool.iconKey
    : stats.weapon?.id && stats.weapon.id !== 'none'
      ? stats.weapon.iconKey
      : 'hand_craft';

  if (building.isBuildMode()) {
    desiredIconKey = 'build_temple';
    labelEl.textContent = 'Colocar';
  } else if (world?.nearestTarget) {
    const t = world.nearestTarget;
    desiredIconKey = t.iconKey || desiredIconKey;
    labelEl.textContent = t.label || 'Usar';
    if (t.kind === 'enemy') btn.classList.add('combat-mode');
  } else if (world?.selectedNode && !world.selectedNode.depleted) {
    const sn = world.selectedNode;
    desiredIconKey = sn.kind === 'tree' ? 'tool_axe' : 'tool_pickaxe';
    labelEl.textContent = sn.kind === 'tree' ? `Talar ${sn.charges}/${sn.maxCharges}` : `Picar ${sn.charges}/${sn.maxCharges}`;
  } else {
    labelEl.textContent = stats.weapon?.id && stats.weapon.id !== 'none' ? 'Atacar' : 'Golpear';
    btn.classList.add('idle-mode');
  }

  if (desiredIconKey !== lastActionIconKey) {
    lastActionIconKey = desiredIconKey;
    iconEl.innerHTML = iconHTML(desiredIconKey, 28);
  }
}
