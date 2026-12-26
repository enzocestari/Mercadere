import { GameData, state, getPlayerStats, getCargoUsed, getMaxCargo } from '../core/state.js';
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
  if (!minimapOpen || !world) return;
  const canvas = document.getElementById('hud-minimap-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const scale = 0.085;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(14, 18, 22, 0.85)';
  ctx.fillRect(0, 0, w, h);

  // Subtle radar ring
  ctx.strokeStyle = 'rgba(210, 168, 96, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.38, 0, Math.PI * 2);
  ctx.stroke();

  const px = world.playerPos?.x ?? world.player?.x ?? 0;
  const pz = world.playerPos?.z ?? world.player?.z ?? 0;

  const drawDots = (list, color, radius = 2.2) => {
    if (!Array.isArray(list)) return;
    ctx.fillStyle = color;
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (!it || it.dead || it.hp <= 0 && it.maxHp) continue;
      const ix = it.x ?? it.pos?.x ?? it.mesh?.position?.x;
      const iz = it.z ?? it.pos?.z ?? it.mesh?.position?.z;
      if (typeof ix !== 'number' || typeof iz !== 'number') continue;
      const dx = cx + (ix - px) * scale;
      const dy = cy + (iz - pz) * scale;
      if (dx < 4 || dx > w - 4 || dy < 4 || dy > h - 4) continue;
      ctx.beginPath();
      ctx.arc(dx, dy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawDots(world.resources || world.nodes, 'rgba(134, 204, 138, 0.75)', 1.8);
  drawDots(world.buildings || world.stations, 'rgba(226, 185, 110, 0.9)', 2.3);
  drawDots(world.npcs, 'rgba(125, 198, 245, 0.95)', 2.5);
  drawDots(world.enemies, 'rgba(235, 92, 82, 0.9)', 2.2);

  // Hero center marker
  ctx.fillStyle = '#fff3d1';
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
}

function syncProximityLabels(world) {
  const tagEl = document.getElementById('hud-proximity-tag');
  const iconEl = document.getElementById('hud-proximity-icon');
  const nameEl = document.getElementById('hud-proximity-name');

  const target = !building.isBuildMode() ? world?.nearestTarget : null;

  // Toggle floating HUD proximity pill only when player is in interaction range of NPC / station / node
  if (tagEl && iconEl && nameEl) {
    if (target && target.kind !== 'enemy' && target.label) {
      tagEl.classList.remove('hidden');
      nameEl.textContent = target.label;
      const key = target.iconKey || 'quest_scroll';
      if (key !== lastProximityKey) {
        lastProximityKey = key;
        iconEl.innerHTML = iconHTML(key, 15);
      }
    } else {
      tagEl.classList.add('hidden');
    }
  }

  // Ensure any 3D/DOM world labels for NPCs or stations only appear when within interaction range
  const candidates = [world?.npcs, world?.stations, world?.buildings, world?.interactables];
  for (let c = 0; c < candidates.length; c++) {
    const list = candidates[c];
    if (!Array.isArray(list)) continue;
    for (let i = 0; i < list.length; i++) {
      const ent = list[i];
      if (!ent) continue;
      const isNear = Boolean(
        target &&
        (target === ent ||
          (target.id && ent.id === target.id) ||
          (target.ref && target.ref === ent) ||
          (target.label && (ent.name === target.label || ent.label === target.label)))
      );
      if (ent.labelEl) {
        ent.labelEl.classList.toggle('in-range', isNear);
        ent.labelEl.style.display = isNear ? '' : 'none';
      }
      if (ent.labelSprite) {
        ent.labelSprite.visible = isNear;
      }
      if (ent.nameTag) {
        ent.nameTag.visible = isNear;
      }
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

  document.getElementById('hud-level').textContent = state.level;
  document.getElementById('hud-attr-dot').classList.toggle('hidden', state.attrPoints <= 0);
  document.getElementById('hud-hp-bar').style.width = `${hpPct}%`;
  document.getElementById('hud-hp-text').textContent = `${hpVal}/${stats.maxHp}`;
  document.getElementById('hud-energy-bar').style.width = `${enPct}%`;
  document.getElementById('hud-energy-text').textContent = `${enVal}/${stats.maxEnergy}`;
  document.getElementById('hud-xp-bar').style.width = `${xpPct}%`;

  document.getElementById('hud-gold').textContent = state.gold;
  document.getElementById('hud-island').textContent = isl ? isl.name : 'Mapa';

  const phaseShort = state.timeOfDay < 0.48 ? '☀' : state.timeOfDay < 0.74 ? '◐' : '☾';
  document.getElementById('hud-day').textContent = `Día ${state.day} ${phaseShort}`;
  document.getElementById('hud-cargo').textContent = `${getCargoUsed()}/${getMaxCargo()}`;

  if (lastSoundState !== state.soundEnabled) {
    lastSoundState = state.soundEnabled;
    document.getElementById('btn-sound').innerHTML = iconHTML(state.soundEnabled ? 'sound_on' : 'sound_off', 17);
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
  document.getElementById('hud-potion-count').textContent = potionQty;

  const whirlEl = document.getElementById('hud-whirl-cd');
  if (combat.whirlwindCd > 0.05) {
    whirlEl.classList.remove('hidden');
    whirlEl.textContent = combat.whirlwindCd.toFixed(1);
  } else {
    whirlEl.classList.add('hidden');
  }

  syncProximityLabels(world);
  renderMinimap(world);

  // Primary Context Action Button
  const btn = document.getElementById('btn-action');
  const iconEl = document.getElementById('action-icon');
  const labelEl = document.getElementById('action-label');

  btn.classList.remove('combat-mode', 'idle-mode');

  let desiredIconKey = stats.weapon.iconKey || 'espada_bronce';
  if (building.isBuildMode()) {
    desiredIconKey = 'build_temple';
    labelEl.textContent = 'Colocar';
  } else if (world?.nearestTarget) {
    const t = world.nearestTarget;
    desiredIconKey = t.iconKey || 'espada_bronce';
    labelEl.textContent = t.label.length > 9 ? `${t.label.slice(0, 8)}…` : t.label;
    if (t.kind === 'enemy') btn.classList.add('combat-mode');
  } else {
    labelEl.textContent = 'Atacar';
    btn.classList.add('idle-mode');
  }

  if (desiredIconKey !== lastActionIconKey) {
    lastActionIconKey = desiredIconKey;
    iconEl.innerHTML = iconHTML(desiredIconKey, 25);
  }
}
