import { ITEMS_DATA } from '../data/items.js';
import { ISLANDS_DATA } from '../data/islands.js';
import { QUESTS_DATA } from '../data/quests.js';
import { GameData, state, loadGame } from './engine/state.js';
import { economy } from './engine/economy.js';
import { Renderer25D } from './engine/renderer25d.js';
import { WorldSystem } from './systems/world.js';
import { UIController } from './systems/ui.js';
import { audio } from './engine/audio.js';

// Limpieza preventiva de Service Workers y cachés viejas durante desarrollo en Spck
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((r) => r.unregister());
  }).catch(() => {});
}
if ('caches' in window) {
  caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
}

function boot() {
  GameData.items = ITEMS_DATA.items;
  GameData.itemMap = Object.fromEntries(ITEMS_DATA.items.map((i) => [i.id, i]));
  GameData.tools = ITEMS_DATA.tools;
  GameData.shipUpgrades = ITEMS_DATA.shipUpgrades;
  GameData.islands = ISLANDS_DATA;
  GameData.islandMap = Object.fromEntries(ISLANDS_DATA.map((i) => [i.id, i]));
  GameData.quests = QUESTS_DATA;

  loadGame();
  economy.init();

  const canvas = document.getElementById('gameCanvas');
  const renderer = new Renderer25D(canvas);

  let ui;
  const world = new WorldSystem(renderer, (event, payload) => {
    if (event === 'open_modal') ui.openModal(payload);
    else if (event === 'start_fishing') ui.startFishing(payload);
    else if (event === 'hud_refresh') ui.refreshHUD();
    else if (event === 'day_rollover') ui.advanceDay();
    else if (event === 'level_up') {
      audio.playUpgrade();
      ui.toast(`🎉 ¡Subiste a Nivel ${state.level}! Energía máxima aumentada.`);
    }
  });

  ui = new UIController(world);
  world.loadIsland(state.currentIslandId);
  ui.refreshHUD();

  document.getElementById('btn-action').addEventListener('click', () => {
    if (ui.isBlockingOverlay()) return;
    audio.unlock();
    world.performAction();
    ui.refreshHUD();
  });

  // Joystick Multitouch por Touch Identifier
  const joyZone = document.getElementById('joystick-zone');
  const joyKnob = document.getElementById('joystick-knob');
  const joyVec = { x: 0, y: 0 };
  let joyTouchId = null;
  let mouseJoyActive = false;
  let joyCenter = { x: 0, y: 0 };
  const maxR = 34;

  const updateCenter = () => {
    const rect = joyZone.getBoundingClientRect();
    joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  };

  const moveJoy = (clientX, clientY) => {
    const dx = clientX - joyCenter.x;
    const dy = clientY - joyCenter.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    joyKnob.style.transform = `translate(${kx}px, ${ky}px)`;
    joyVec.x = kx / maxR;
    joyVec.y = ky / maxR;
  };

  const endJoy = () => {
    joyTouchId = null;
    mouseJoyActive = false;
    joyVec.x = 0;
    joyVec.y = 0;
    joyKnob.style.transform = 'translate(0px, 0px)';
  };

  joyZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    audio.unlock();
    if (joyTouchId !== null) return;
    const t = e.changedTouches[0];
    joyTouchId = t.identifier;
    updateCenter();
    moveJoy(t.clientX, t.clientY);
  }, { passive: false });

  joyZone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        moveJoy(t.clientX, t.clientY);
        break;
      }
    }
  }, { passive: false });

  const handleTouchEnd = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        endJoy();
        break;
      }
    }
  };
  joyZone.addEventListener('touchend', handleTouchEnd);
  joyZone.addEventListener('touchcancel', handleTouchEnd);

  joyZone.addEventListener('mousedown', (e) => {
    audio.unlock();
    mouseJoyActive = true;
    updateCenter();
    moveJoy(e.clientX, e.clientY);
  });
  window.addEventListener('mousemove', (e) => { if (mouseJoyActive) moveJoy(e.clientX, e.clientY); });
  window.addEventListener('mouseup', () => { if (mouseJoyActive) endJoy(); });

  // Teclado para pruebas
  const keys = {};
  window.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if (e.code === 'Space' || e.key.toLowerCase() === 'e') {
      if (!ui.isBlockingOverlay()) {
        e.preventDefault();
        world.performAction();
        ui.refreshHUD();
      }
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  let last = performance.now();
  let hudTick = 0;

  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    const paused = ui.isBlockingOverlay();
    const kbX = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
    const kbY = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0);
    const joyOn = joyTouchId !== null || mouseJoyActive;
    const input = paused ? { x: 0, y: 0 } : { x: joyOn ? joyVec.x : kbX, y: joyOn ? joyVec.y : kbY };

    world.update(dt, input, paused);
    renderer.render(world, now / 1000);

    hudTick += dt;
    if (hudTick >= 0.15) {
      hudTick = 0;
      ui.refreshHUD();
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

boot();
