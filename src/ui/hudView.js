import { GameData, state, getPlayerStats } from '../core/state.js';
import { economy } from '../systems/economy.js';
import { combat } from '../systems/combat.js';
import { building } from '../systems/building.js';
import { iconHTML } from './icons.js';

let lastActionIconKey = '';
let lastProximityKey = '';
let lastSoundState = null;
let minimapBound = false;
let minimapOpen = false;

function bindMinimapToggle() {
  if (minimapBound) return;
  const btn = document.getElementById('btn-minimap');
  const wrap = document.getElementById('hud-minimap-wrap');
  if (!btn || !wrap) return;
  minimapBound = true;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    minimapOpen = !minimapOpen;
    wrap.classList.toggle('collapsed', !minimapOpen);
    btn.setAttribute('aria-expanded', String(minimapOpen));
  });
}

function renderMinimap(world) {
  if (!minimapOpen || !world || !world.island) return;
  const canvas = document.getElementById('hud-minimap-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const scale = 0.08;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(12, 11, 10, 0.92)';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(182, 148, 86, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.4, 0, Math.PI * 2);
  ctx.stroke();

  const px = world.player?.x ?? 0;
  const py = world.player?.y ?? 0;

  const drawDots = (list, color, radius = 2) => {
    if (!Array.isArray(list)) return;
    ctx.fillStyle = color;
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (!it || it.dead || it.depleted) continue;
      const ix = it.x ?? 0;
      const iy = it.y ?? 0;
      const dx = cx + (ix - px) * scale;
      const dy = cy + (iy - py) * scale;
      if (dx < 3 || dx > w - 3 || dy < 3 || dy > h - 3) continue;
      ctx.beginPath();
      ctx.arc(dx, dy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawDots(world.nodes, 'rgba(116, 178, 118, 0.65)', 1.5);
  drawDots(world.island.npcs, 'rgba(125, 198, 245, 0.92)', 2.2);
  drawDots(combat.enemies, 'rgba(225, 76, 68, 0.92)', 2.2);

  ctx.fillStyle = '#f5e6c4';
  ctx.beginPath();
  ctx.arc(cx, cy, 2.8, 0, Math.PI * 2);
  ctx.fill();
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
    const roleTag = target.isBoss ? 'Jefe' : target.isHeroElite ? 'Héroe' : target.role === 'support' ? 'Chamán' : target.role === 'ranged' ? 'Rango' : '';
    catEl.textContent = roleTag ? `${target.category || 'Bestia'} · ${roleTag}` : (target.category || 'Bestia');
  }
  const curHp = Math.max(0, Math.round(target.hp));
  const maxHp = Math.max(1, Math.round(target.maxHp));
  if (hpTextEl) hpTextEl.textContent = `${curHp}/${maxHp}`;
  if (hpFillEl) hpFillEl.style.width = `${Math.max(0, Math.min(100, Math.round((curHp / maxHp) * 100)))}%`;
}

function syncProximityLabels(world) {
  const tagEl = document.getElementById('hud-proximity-tag');
  const iconEl = document.getElementById('hud-proximity-icon');
  const nameEl = document.getElementById('hud-proximity-name');

  const target = !building.isBuildMode() ? world?.nearestTarget : null;

  if (tagEl && iconEl && nameEl) {
    if (target && target.kind !== 'enemy' && target.label) {
      tagEl.classList.remove('hidden');
      nameEl.textContent = target.label;
      const key = target.iconKey || 'quest_scroll';
      if (key !== lastProximityKey) {
        lastProximityKey = key;
        iconEl.innerHTML = iconHTML(key, 13);
      }
    } else {
      tagEl.classList.add('hidden');
    }
  }
}

export function refreshHUD(world) {
  bindMinimapToggle();

  const stats = getPlayerStats();
  const isl = GameData.islandMap[state.currentIslandId];

  const hpVal = Math.round(state.hp);
  const enVal = Math.round(state.energy);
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
  if (islEl) islEl.textContent = isl ? isl.name : 'Mapa';

  const phaseShort = state.timeOfDay < 0.48 ? '☀' : state.timeOfDay < 0.74 ? '◐' : '☾';
  const dayEl = document.getElementById('hud-day');
  if (dayEl) dayEl.textContent = `Día ${state.day} ${phaseShort}`;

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
    eventEl.textContent = ep ? `${ep.title} (${ep.daysLeft}d): ${ep.desc}` : cycle.desc;
  }

  const potionQty =
    (state.inventory.pocion_ambrosia || 0) +
    (state.inventory.elixir_vigor || 0) +
    (state.inventory.nectar_olimpo || 0) +
    (state.inventory.pan_dorado || 0);
  const potEl = document.getElementById('hud-potion-count');
  if (potEl) potEl.textContent = potionQty;

  const whirlEl = document.getElementById('hud-whirl-cd');
  if (whirlEl) {
    if (combat.whirlwindCd > 0.05) {
      whirlEl.classList.remove('hidden');
      whirlEl.textContent = combat.whirlwindCd.toFixed(1);
    } else {
      whirlEl.classList.add('hidden');
    }
  }

  syncEnemyTargetBar();
  syncProximityLabels(world);
  renderMinimap(world);

  const btn = document.getElementById('btn-action');
  const iconEl = document.getElementById('action-icon');
  const labelEl = document.getElementById('action-label');
  if (!btn || !iconEl || !labelEl) return;

  btn.classList.remove('combat-mode', 'idle-mode');

  let desiredIconKey = stats.weapon.iconKey || 'espada_bronce';
  if (building.isBuildMode()) {
    desiredIconKey = 'build_temple';
    labelEl.textContent = 'Colocar';
  } else if (world?.nearestTarget) {
    const t = world.nearestTarget;
    desiredIconKey = t.iconKey || 'espada_bronce';
    labelEl.textContent = t.label.length > 8 ? `${t.label.slice(0, 7)}…` : t.label;
    if (t.kind === 'enemy') btn.classList.add('combat-mode');
  } else {
    labelEl.textContent = 'Atacar';
    btn.classList.add('idle-mode');
  }

  if (desiredIconKey !== lastActionIconKey) {
    lastActionIconKey = desiredIconKey;
    iconEl.innerHTML = iconHTML(desiredIconKey, 22);
  }
}
