import { state, loadGame } from './core/state.js';
import { audio } from './core/audio.js';
import { InputManager } from './core/input.js';
import { economy } from './systems/economy.js';
import { combat } from './systems/combat.js';
import { building } from './systems/building.js';
import { WorldSystem } from './systems/world.js';
import { GameRenderer } from './render/renderer.js';
import { modelLoader, MODEL_MANIFEST } from './render/modelLoader.js';
import { UIController } from './ui/uiManager.js';
import { mountStaticIcons } from './ui/icons.js';

// Limpieza preventiva de Service Workers viejos durante desarrollo
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations()
    .then((regs) => regs.forEach((r) => r.unregister()))
    .catch(() => {});
}
if ('caches' in window) {
  caches.keys()
    .then((keys) => keys.forEach((k) => caches.delete(k)))
    .catch(() => {});
}

function boot() {
  mountStaticIcons();
  loadGame();
  economy.init();

  const canvas = document.getElementById('gameCanvas');
  const renderer = new GameRenderer(canvas);
  const world = new WorldSystem(renderer);
  const ui = new UIController(world);

  let gameStarted = false;

  const scheduleResize = () => {
    renderer.resize();
    requestAnimationFrame(() => renderer.resize());
    setTimeout(() => renderer.resize(), 180);
    setTimeout(() => renderer.resize(), 420);
  };

  window.addEventListener('orientationchange', scheduleResize);
  document.addEventListener('fullscreenchange', scheduleResize);

  const bootScreen = document.getElementById('boot-screen');
  const bootBar = document.getElementById('boot-progress-bar');
  const bootPct = document.getElementById('boot-progress-pct');
  const bootStatus = document.getElementById('boot-status-text');
  const startBtn = document.getElementById('btn-start-game');

  if (!bootScreen || !startBtn) {
    gameStarted = true;
  } else {
    const enabledKeys = Object.entries(MODEL_MANIFEST)
      .filter(([, cfg]) => cfg && cfg.enabled)
      .map(([key]) => key);

    const setProgress = (pct, label) => {
      const clamped = Math.max(0, Math.min(100, Math.round(pct)));
      if (bootBar) bootBar.style.width = `${clamped}%`;
      if (bootPct) bootPct.textContent = `${clamped}%`;
      if (bootStatus && label) bootStatus.textContent = label;
    };

    const enableStart = () => {
      setProgress(100, 'Listo');
      startBtn.disabled = false;
    };

    const total = enabledKeys.length;
    if (total === 0) {
      enableStart();
    } else {
      let loaded = 0;
      setProgress(5, 'Cargando personaje...');
      const tasks = enabledKeys.map((key) =>
        modelLoader
          .load(key)
          .catch(() => null)
          .finally(() => {
            loaded += 1;
            const pct = Math.round((loaded / total) * 100);
            const heroDone = !enabledKeys.includes('hero') || modelLoader.hasReadyModel('hero');
            setProgress(pct, heroDone && loaded < total ? 'Cargando equipo...' : 'Cargando personaje...');
          })
      );
      Promise.all(tasks).finally(() => {
        enableStart();
      });
    }

    startBtn.addEventListener('click', async () => {
      if (startBtn.disabled || gameStarted) return;
      audio.unlock();

      try {
        const rootEl = document.documentElement;
        const reqFs = rootEl.requestFullscreen || rootEl.webkitRequestFullscreen;
        if (typeof reqFs === 'function') {
          await Promise.resolve(reqFs.call(rootEl)).catch(() => {});
        }
      } catch {}

      try {
        if (screen.orientation && typeof screen.orientation.lock === 'function') {
          await Promise.resolve(screen.orientation.lock('landscape')).catch(() => {});
        }
      } catch {}

      bootScreen.classList.add('hidden');
      gameStarted = true;
      scheduleResize();
      ui.refreshHUD();
    });
  }

  const input = new InputManager(canvas, {
    isBlocked: () => !gameStarted || ui.isBlockingOverlay(),
    onEscape: () => {
      if (!gameStarted) return;
      if (building.isBuildMode()) {
        building.cancelBuildMode();
      } else if (ui.currentModal) {
        ui.closeModal();
      }
    },
    onPrimaryAction: () => {
      world.performAction();
      ui.refreshHUD();
    },
    onUsePotion: () => ui.quickDrinkPotion(),
    onWhirlwind: () => {
      combat.performWhirlwind(world);
      ui.refreshHUD();
    },
    onOpenModal: (type) => {
      if (!gameStarted) return;
      if (type === 'character' && ui.currentModal === 'character') {
        ui.closeModal();
        return;
      }
      if (ui.isBlockingOverlay() && ui.currentModal !== 'character') return;
      building.cancelBuildMode();
      ui.openModal(type);
    },
    onCanvasHover: (sx, sy) => {
      if (!gameStarted) return;
      const pt = renderer.screenToWorld(sx, sy);
      if (building.isBuildMode()) {
        building.updateGhost(world, pt.x, pt.y);
        return;
      }
      const hoveredLoot = renderer.hitTestLootLabel?.(sx, sy);
      if (hoveredLoot) {
        canvas.style.cursor = 'pointer';
        return;
      }
      const hoveredEnemy = combat.findNearestEnemy(pt.x, pt.y, 44);
      if (hoveredEnemy) {
        combat.setActiveTarget(hoveredEnemy);
        canvas.style.cursor = 'crosshair';
      } else {
        canvas.style.cursor = 'default';
      }
    },
    onCanvasTap: (sx, sy) => {
      if (!building.isBuildMode()) {
        const labelLoot = renderer.hitTestLootLabel?.(sx, sy);
        if (labelLoot) {
          world.setLootTarget(labelLoot);
          return;
        }
      }
      const pt = renderer.screenToWorld(sx, sy);
      if (building.isBuildMode()) {
        building.updateGhost(world, pt.x, pt.y);
        if (building.ghost.valid) {
          building.confirmPlacement(world);
          ui.refreshHUD();
        }
        return;
      }
      world.setMoveTarget(pt.x, pt.y);
    }
  });

  world.loadIsland(state.currentIslandId);
  ui.refreshHUD();

  let last = performance.now();
  let hudTick = 0;

  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    const paused = !gameStarted || ui.isBlockingOverlay();
    const moveVec = paused ? { x: 0, y: 0, magnitude: 0, manual: false } : input.getMoveVector();

    world.update(dt, moveVec, paused);
    renderer.render(world, now / 1000);

    hudTick += dt;
    if (hudTick >= 0.14) {
      hudTick = 0;
      ui.refreshHUD();
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

boot();
