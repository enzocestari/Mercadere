import { GameData, state, getPlayerStats, getCargoUsed, getMaxCargo } from '../core/state.js';
import { economy } from '../systems/economy.js';
import { combat } from '../systems/combat.js';
import { building } from '../systems/building.js';
import { iconHTML } from './icons.js';

let lastActionIconKey = '';
let lastSoundState = null;

export function refreshHUD(world) {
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
  document.getElementById('hud-island').textContent = isl ? isl.name : '';

  const phase = state.timeOfDay < 0.48 ? 'Mañana' : state.timeOfDay < 0.74 ? 'Atardecer' : 'Noche';
  document.getElementById('hud-day').textContent = `Día ${state.day} · ${phase}`;
  document.getElementById('hud-cargo').textContent = `${getCargoUsed()}/${getMaxCargo()}`;

  if (lastSoundState !== state.soundEnabled) {
    lastSoundState = state.soundEnabled;
    document.getElementById('btn-sound').innerHTML = iconHTML(state.soundEnabled ? 'sound_on' : 'sound_off', 20);
  }

  const cycle = economy.getCycle();
  document.getElementById('hud-cycle').textContent = cycle.name;
  const ep = state.economy?.activeEpisode;
  document.getElementById('hud-event-text').textContent = ep
    ? `${ep.title} (${ep.daysLeft}d): ${ep.desc}`
    : cycle.desc;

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

  // Primary Context Action Button with real illustrated game icon
  const btn = document.getElementById('btn-action');
  const iconEl = document.getElementById('action-icon');
  const labelEl = document.getElementById('action-label');

  btn.classList.remove('combat-mode', 'idle-mode');

  let desiredIconKey = stats.weapon.iconKey || 'espada_bronce';
  if (building.isBuildMode()) {
    desiredIconKey = 'build_temple';
    labelEl.textContent = 'Colocar';
  } else if (world.nearestTarget) {
    const t = world.nearestTarget;
    desiredIconKey = t.iconKey || 'espada_bronce';
    labelEl.textContent = t.label.length > 10 ? `${t.label.slice(0, 9)}…` : t.label;
    if (t.kind === 'enemy') btn.classList.add('combat-mode');
  } else {
    labelEl.textContent = 'Atacar';
    btn.classList.add('idle-mode');
  }

  if (desiredIconKey !== lastActionIconKey) {
    lastActionIconKey = desiredIconKey;
    iconEl.innerHTML = iconHTML(desiredIconKey, 30);
  }
}
