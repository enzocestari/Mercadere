import { state, loadGame } from './core/state.js';
import { InputManager } from './core/input.js';
import { economy } from './systems/economy.js';
import { combat } from './systems/combat.js';
import { building } from './systems/building.js';
import { WorldSystem } from './systems/world.js';
import { GameRenderer } from './render/renderer.js';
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

  const input = new InputManager(canvas, {
    isBlocked: () => ui.isBlockingOverlay(),
    onEscape: () => {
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
      if (type === 'character' && ui.currentModal === 'character') {
        ui.closeModal();
        return;
      }
      if (ui.isBlockingOverlay() && ui.currentModal !== 'character') return;
      building.cancelBuildMode();
      ui.openModal(type);
    },
    onCanvasHover: (sx, sy) => {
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

    const paused = ui.isBlockingOverlay();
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
