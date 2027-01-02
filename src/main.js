// ============================================================================
// Mercadere — Punto de Entrada Principal (Boot, Loop, Input y Ciclo de Vida)
// ============================================================================
import { initAdminPanel } from './ui/modalAdmin.js';
import { state, FIXED_DAYLIGHT_TIME, loadGame, saveGame } from './core/state.js';
import { bus } from './core/eventBus.js';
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

// Exponer el bus globalmente para sistemas que emiten eventos desacoplados
globalThis.bus = bus;

// Limpieza preventiva de Service Workers y cachés viejos durante desarrollo
if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => regs.forEach((r) => r.unregister()))
    .catch(() => {});
}
if ('caches' in window) {
  caches
    .keys()
    .then((keys) => keys.forEach((k) => caches.delete(k)))
    .catch(() => {});
}

function isHoveringCavePortal(world, wx, wy) {
  if (!world?.island) return false;
  if (!world.isInCave && world.island.cave?.entrance) {
    const ent = world.island.cave.entrance;
    return Math.hypot(wx - ent.x, wy - ent.y) <= (ent.radius || 80);
  }
  if (world.isInCave && world.island.exit) {
    const ex = world.island.exit;
    return Math.hypot(wx - ex.x, wy - ex.y) <= (ex.radius || 74);
  }
  return false;
}

function boot() {
  mountStaticIcons();
  loadGame();
  state.timeOfDay = FIXED_DAYLIGHT_TIME;
  economy.init();

  const canvas = document.getElementById('gameCanvas');
  const renderer = new GameRenderer(canvas);
  const world = new WorldSystem(renderer);
  const ui = new UIController(world);

  // Panel Admin secreto (5 toques en "Nv. X" o Ctrl+Shift+A + PIN)
  initAdminPanel();

  bus.on('travel_instant', (islandId) => {
    world.loadIsland(islandId);
    ui.refreshHUD();
  });

  let gameStarted = false;
  let isTabHidden = document.hidden;

  const scheduleResize = () => {
    renderer.resize();
    requestAnimationFrame(() => renderer.resize());
    setTimeout(() => renderer.resize(), 180);
    setTimeout(() => renderer.resize(), 420);
  };

  window.addEventListener('orientationchange', scheduleResize);
  document.addEventListener('fullscreenchange', scheduleResize);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => renderer.resize());
  }

  // Auto-guardado seguro al cambiar de pestaña o minimizar en celular
  document.addEventListener('visibilitychange', () => {
    isTabHidden = document.hidden;
    if (isTabHidden && gameStarted) {
      saveGame();
    }
  });
  window.addEventListener('pagehide', () => {
    if (gameStarted) saveGame();
  });

  // Mantener HUD actualizado al cambiar de zona o entrar/salir de cuevas
  bus.on('zone_changed', () => {
    if (gameStarted) ui.refreshHUD();
  });

  // ==========================================================================
  // PANTALLA DE CARGA Y PRECARGA DE MODELOS .GLB
  // ==========================================================================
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

    let startEnabled = false;

    const setProgress = (pct, label) => {
      const clamped = Math.max(0, Math.min(100, Math.round(pct)));
      if (bootBar) bootBar.style.width = `${clamped}%`;
      if (bootPct) bootPct.textContent = `${clamped}%`;
      if (bootStatus && label) bootStatus.textContent = label;
    };

    const enableStart = () => {
      if (startEnabled) return;
      startEnabled = true;
      setProgress(100, 'Listo');
      startBtn.disabled = false;
    };

    const total = enabledKeys.length;
    if (total === 0) {
      enableStart();
    } else {
      let loaded = 0;
      setProgress(5, 'Cargando personaje...');

      // Failsafe: si algún recurso tarda demasiado en red móvil, habilitar inicio igualmente
      const failsafeTimer = setTimeout(enableStart, 12000);

      const tasks = enabledKeys.map((key) =>
        modelLoader
          .load(key)
          .catch(() => null)
          .finally(() => {
            loaded += 1;
            const pct = Math.round((loaded / total) * 100);
            const heroDone = !enabledKeys.includes('hero') || modelLoader.hasReadyModel('hero');
            const label =
              key.startsWith('boss_')
                ? 'Cargando jefes...'
                : heroDone && loaded < total
                  ? 'Cargando armadura y equipo...'
                  : 'Cargando personaje...';
            setProgress(pct, label);
          })
      );

      Promise.all(tasks).finally(() => {
        clearTimeout(failsafeTimer);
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

  // ==========================================================================
  // CONTROLES TÁCTILES / TECLADO / RATÓN
  // ==========================================================================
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
    onAutoGather: () => {
      world.toggleAutoGather?.();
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
      if (hoveredLoot || isHoveringCavePortal(world, pt.x, pt.y)) {
        canvas.style.cursor = 'pointer';
        return;
      }
      const hoveredEnemy = combat.findNearestEnemy(pt.x, pt.y, 44);
      if (hoveredEnemy) {
        combat.setActiveTarget(hoveredEnemy);
        canvas.style.cursor = 'crosshair';
      } else if (world.findNodeAtPoint?.(pt.x, pt.y, 20)) {
        canvas.style.cursor = 'pointer';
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

  // Cargar isla inicial (o reanudar cueva si se guardó adentro)
  world.loadIsland(state.currentIslandId);
  ui.refreshHUD();

  // ==========================================================================
  // BUCLE PRINCIPAL (60 FPS CON PROTECCIÓN DE DT)
  // ==========================================================================
  let last = performance.now();
  let hudTick = 0;

  function loop(now) {
    const dt = isTabHidden ? 0 : Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;

    if (!isTabHidden) {
      const inputBlocked = !gameStarted || ui.isBlockingOverlay();
      const simPaused = !gameStarted || ui.isSailing;
      const moveVec = inputBlocked
        ? { x: 0, y: 0, magnitude: 0, manual: false }
        : input.getMoveVector();

      world.update(dt, moveVec, simPaused);
      renderer.render(world, now / 1000);

      hudTick += dt;
      if (hudTick >= 0.14) {
        hudTick = 0;
        ui.refreshHUD();
      }
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

boot();
