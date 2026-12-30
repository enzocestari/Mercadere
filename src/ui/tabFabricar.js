// ============================================================================
// Mercadere — Pestaña FABRICAR (Cuadrícula 3×3 conectada al inventario real)
// Usa addItem() / removeItem() de state.js (sincronizado con grilla 12×5).
// ============================================================================
import {
  GameData,
  state,
  addItem,
  removeItem,
  addXP,
  saveGame
} from '../core/state.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { iconHTML } from './icons.js';
import {
  FABRICAR_CATEGORIES,
  GRID_RECIPES,
  getRecipeIngredientsMap,
  matchGridRecipe,
  recipeToGrid9
} from '../data/craftingGridRecipes.js';

function getItemDef(itemId) {
  return GameData.itemMap[itemId] || {
    id: itemId,
    name: itemId,
    iconKey: 'roble',
    rarity: 'common',
    desc: ''
  };
}

function getOwned(itemId) {
  return Math.max(0, Math.floor(state.inventory?.[itemId] || 0));
}

function isDiscovered(recipeId) {
  return Array.isArray(state.discoveredRecipes) && state.discoveredRecipes.includes(recipeId);
}

function markDiscovered(recipeId) {
  if (!Array.isArray(state.discoveredRecipes)) state.discoveredRecipes = [];
  if (!state.discoveredRecipes.includes(recipeId)) {
    state.discoveredRecipes.push(recipeId);
  }
}

function hasMaterialsForRecipe(recipe) {
  const reqs = getRecipeIngredientsMap(recipe);
  return Object.entries(reqs).every(([id, need]) => getOwned(id) >= need);
}

function countPlacedInGrid(grid9, itemId) {
  return grid9.reduce((acc, id) => acc + (id === itemId ? 1 : 0), 0);
}

function executeCraftOnRealInventory(recipe, ui) {
  const reqs = getRecipeIngredientsMap(recipe);
  for (const [id, need] of Object.entries(reqs)) {
    if (getOwned(id) < need) {
      return { ok: false, reason: 'Faltan materiales en tu inventario.' };
    }
  }

  // 1. Descontar materiales del inventario real (grilla 12×5 + state.inventory)
  for (const [id, need] of Object.entries(reqs)) {
    const removed = removeItem(id, need);
    if (!removed) {
      return { ok: false, reason: `No se pudo descontar ${getItemDef(id).name}.` };
    }
  }

  // 2. Entregar objeto fabricado al inventario real
  const outId = recipe.output.id;
  const outQty = recipe.output.qty || 1;
  const added = addItem(outId, outQty);

  // Si además desbloquea herramienta del cinturón (ej. Pico de Madera -> Pico Nv.1)
  if (recipe.output.unlockBeltTool) {
    const tk = recipe.output.unlockBeltTool;
    if ((state.tools?.[tk] || 0) < 1) {
      state.tools[tk] = 1;
    }
  }

  // Si no entró en la mochila por falta de espacio, revertimos el consumo
  if (added <= 0) {
    for (const [id, need] of Object.entries(reqs)) {
      addItem(id, need);
    }
    return { ok: false, reason: 'Inventario 12×5 lleno. Liberá espacio para fabricar.' };
  }

  // 3. Registrar receta descubierta, estadísticas y XP
  markDiscovered(recipe.id);
  state.stats.itemsCrafted = (state.stats.itemsCrafted || 0) + 1;
  const leveled = addXP(14);

  saveGame();
  bus.emit('state_changed');
  if (leveled) bus.emit('level_up', { level: state.level });
  ui?.refreshHUD?.();

  return { ok: true, added };
}

function showCraftToast(shellEl, text, iconKey) {
  const toast = document.createElement('div');
  toast.className = 'fab-toast';
  toast.innerHTML = `
    <span class="fab-toast-ico">${iconHTML(iconKey, 18)}</span>
    <span class="fab-toast-txt">${text}</span>
  `;
  shellEl.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  setTimeout(() => {
    toast.classList.remove('is-visible');
    setTimeout(() => toast.remove(), 240);
  }, 2200);
}

export function renderTabFabricar(ui, rootEl) {
  if (!ui.fabricarState) {
    ui.fabricarState = {
      category: 'all',
      search: '',
      selectedRecipeId: GRID_RECIPES[0]?.id || null,
      selectedMaterialId: null,
      grid: Array(9).fill(null)
    };
  }
  const fs = ui.fabricarState;

  const render = () => {
    const query = fs.search.trim().toLowerCase();
    const filteredRecipes = GRID_RECIPES.filter((r) => {
      if (fs.category !== 'all' && r.category !== fs.category) return false;
      if (query && !r.name.toLowerCase().includes(query)) return false;
      return true;
    });

    const selectedRecipe =
      GRID_RECIPES.find((r) => r.id === fs.selectedRecipeId) || filteredRecipes[0] || null;
    const matchedRecipe = matchGridRecipe(fs.grid);
    const activeRecipeForInfo = matchedRecipe || selectedRecipe;
    const canCraftMatched = Boolean(matchedRecipe && hasMaterialsForRecipe(matchedRecipe));

    const inventoryMaterials = Object.entries(state.inventory || {})
      .filter(([id, qty]) => {
        const it = GameData.itemMap[id];
        return qty > 0 && it && it.category !== 'building' && it.category !== 'recipe_scroll';
      })
      .map(([id, qty]) => ({ def: getItemDef(id), id, qty }))
      .sort((a, b) => a.def.name.localeCompare(b.def.name));

    if (fs.selectedMaterialId && getOwned(fs.selectedMaterialId) <= 0) {
      fs.selectedMaterialId = null;
    }

    rootEl.innerHTML = `
      <div class="fab-shell">
        <div class="fab-body">
          <!-- 1. MENÚ DE CATEGORÍAS -->
          <aside class="fab-panel fab-categories" aria-label="Categorías">
            <div class="fab-panel-head">
              <span>CATEGORÍAS</span>
            </div>
            <ul class="fab-cat-list">
              ${FABRICAR_CATEGORIES.map((cat) => `
                <li>
                  <button
                    type="button"
                    class="fab-cat-btn ${fs.category === cat.id ? 'is-active' : ''}"
                    data-cat="${cat.id}"
                  >
                    <span class="fab-cat-ico">${cat.icon}</span>
                    <span class="fab-cat-label">${cat.label}</span>
                  </button>
                </li>
              `).join('')}
            </ul>
          </aside>

          <!-- 2. CATÁLOGO DE OBJETOS + BUSCADOR -->
          <section class="fab-panel fab-catalog" aria-label="Catálogo de recetas">
            <div class="fab-panel-head">
              <span>CATÁLOGO (${filteredRecipes.length})</span>
              <input
                type="search"
                id="fab-search-input"
                class="fab-search"
                placeholder="Buscar..."
                value="${fs.search.replace(/"/g, '&quot;')}"
                autocomplete="off"
              />
            </div>
            <div class="fab-catalog-grid">
              ${filteredRecipes.length === 0
                ? `<div class="fab-empty">No se encontraron recetas.</div>`
                : filteredRecipes.map((r) => {
                    const available = hasMaterialsForRecipe(r);
                    const discovered = isDiscovered(r.id);
                    const isSel = selectedRecipe && selectedRecipe.id === r.id;
                    return `
                      <button
                        type="button"
                        class="fab-recipe-card rar-${r.rarity} ${isSel ? 'is-selected' : ''} ${available ? 'is-available' : 'is-missing'}"
                        data-recipe-id="${r.id}"
                      >
                        <div class="fab-card-badges">
                          <span class="fab-dot ${available ? 'ok' : 'no'}" title="${available ? 'Materiales suficientes' : 'Faltan materiales'}"></span>
                          <span class="fab-disc ${discovered ? 'known' : 'unknown'}" title="${discovered ? 'Receta descubierta' : 'Sin descubrir'}">
                            ${discovered ? '★' : '?'}
                          </span>
                        </div>
                        <div class="fab-card-icon">${iconHTML(r.iconKey, 28)}</div>
                        <div class="fab-card-name">${r.name}</div>
                        ${r.output.qty > 1 ? `<span class="fab-card-qty">×${r.output.qty}</span>` : ''}
                      </button>
                    `;
                  }).join('')}
            </div>
          </section>

          <!-- 3. SISTEMA DE FABRICACIÓN 3×3 -->
          <section class="fab-panel fab-station" aria-label="Mesa de fabricación 3×3">
            <div class="fab-panel-head">
              <span>MESA 3×3</span>
              <button type="button" id="fab-clear-grid" class="fab-mini-btn">Limpiar</button>
            </div>

            <div class="fab-station-scroll">
              <div class="fab-bench-stage">
                <div class="fab-grid-3x3" role="grid">
                  ${fs.grid.map((cellItemId, idx) => {
                    const def = cellItemId ? getItemDef(cellItemId) : null;
                    return `
                      <button
                        type="button"
                        class="fab-slot ${cellItemId ? 'has-item' : ''}"
                        data-slot-idx="${idx}"
                        title="${def ? `${def.name} (tocar para quitar)` : 'Casilla vacía'}"
                      >
                        ${def ? iconHTML(def.iconKey, 24) : ''}
                      </button>
                    `;
                  }).join('')}
                </div>

                <div class="fab-arrow ${matchedRecipe ? 'is-ready' : ''}" aria-hidden="true">
                  <span class="fab-arrow-shaft"></span>
                  <span class="fab-arrow-head">▶</span>
                </div>

                <div class="fab-result-wrap">
                  <div id="fab-result-slot" class="fab-slot fab-result-slot ${matchedRecipe ? `has-item rar-${matchedRecipe.rarity}` : ''}">
                    ${matchedRecipe ? iconHTML(matchedRecipe.iconKey, 34) : '<span class="fab-result-empty">?</span>'}
                    ${matchedRecipe && matchedRecipe.output.qty > 1 ? `<span class="fab-slot-qty">×${matchedRecipe.output.qty}</span>` : ''}
                  </div>
                  <div class="fab-result-name">
                    ${matchedRecipe ? matchedRecipe.name : 'Combinación...'}
                  </div>
                </div>
              </div>

              <div class="fab-reqs">
                <div class="fab-reqs-head">
                  <span>${activeRecipeForInfo ? activeRecipeForInfo.name : 'Seleccioná una receta'}</span>
                  ${selectedRecipe ? `<button type="button" id="fab-autofill" class="fab-mini-btn accent">Colocar patrón</button>` : ''}
                </div>
                <div class="fab-req-list">
                  ${activeRecipeForInfo
                    ? Object.entries(getRecipeIngredientsMap(activeRecipeForInfo)).map(([itemId, need]) => {
                        const def = getItemDef(itemId);
                        const have = getOwned(itemId);
                        const ok = have >= need;
                        return `
                          <div class="fab-req-pill ${ok ? 'is-ok' : 'is-lack'}">
                            <span class="fab-req-ico">${iconHTML(def.iconKey, 14)}</span>
                            <span class="fab-req-name">${def.name}</span>
                            <span class="fab-req-qty">${have}/${need}</span>
                          </div>
                        `;
                      }).join('')
                    : '<div class="fab-empty-sm">Elegí un objeto del catálogo o colocá materiales en la cuadrícula.</div>'}
                </div>
              </div>

              <button
                type="button"
                id="fab-craft-btn"
                class="fab-craft-btn ${canCraftMatched ? 'is-enabled' : ''}"
                ${canCraftMatched ? '' : 'disabled'}
              >
                ${canCraftMatched ? `FABRICAR ${matchedRecipe.name.toUpperCase()}` : 'FABRICAR'}
              </button>

              <div class="fab-mat-tray">
                <div class="fab-mat-head">
                  <span>TUS MATERIALES (tocá un material y luego una casilla 3×3)</span>
                </div>
                <div class="fab-mat-grid">
                  ${inventoryMaterials.length === 0
                    ? '<div class="fab-empty-sm">No tenés materiales en tu inventario.</div>'
                    : inventoryMaterials.map(({ id, def, qty }) => {
                        const placed = countPlacedInGrid(fs.grid, id);
                        const remaining = Math.max(0, qty - placed);
                        const isSel = fs.selectedMaterialId === id;
                        return `
                          <button
                            type="button"
                            class="fab-mat-slot ${isSel ? 'is-selected' : ''} ${remaining === 0 ? 'is-exhausted' : ''}"
                            data-mat-id="${id}"
                            title="${def.name} (${remaining} disponibles)"
                          >
                            ${iconHTML(def.iconKey, 22)}
                            <span class="fab-mat-qty">${remaining}</span>
                          </button>
                        `;
                      }).join('')}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    `;

    // ---- EVENTOS ----
    const searchInput = rootEl.querySelector('#fab-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        fs.search = e.target.value;
        const pos = searchInput.selectionStart;
        render();
        const nextInput = rootEl.querySelector('#fab-search-input');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(pos, pos);
        }
      });
    }

    rootEl.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.onclick = () => {
        fs.category = btn.dataset.cat;
        audio?.playPlant?.();
        render();
      };
    });

    rootEl.querySelectorAll('[data-recipe-id]').forEach((btn) => {
      btn.onclick = () => {
        fs.selectedRecipeId = btn.dataset.recipeId;
        audio?.playPlant?.();
        render();
      };
    });

    rootEl.querySelectorAll('[data-mat-id]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.matId;
        fs.selectedMaterialId = fs.selectedMaterialId === id ? null : id;
        audio?.playPlant?.();
        render();
      };
    });

    rootEl.querySelectorAll('[data-slot-idx]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.slotIdx);
        if (fs.grid[idx]) {
          fs.grid[idx] = null;
          audio?.playPlant?.();
          render();
          return;
        }
        if (!fs.selectedMaterialId) return;
        const owned = getOwned(fs.selectedMaterialId);
        const placed = countPlacedInGrid(fs.grid, fs.selectedMaterialId);
        if (placed >= owned) {
          audio?.playError?.();
          return;
        }
        fs.grid[idx] = fs.selectedMaterialId;
        audio?.playPlant?.();
        render();
      };
    });

    rootEl.querySelector('#fab-clear-grid')?.addEventListener('click', () => {
      fs.grid = Array(9).fill(null);
      audio?.playPlant?.();
      render();
    });

    rootEl.querySelector('#fab-autofill')?.addEventListener('click', () => {
      if (!selectedRecipe) return;
      fs.grid = recipeToGrid9(selectedRecipe);
      audio?.playPlant?.();
      render();
    });

    rootEl.querySelector('#fab-craft-btn')?.addEventListener('click', () => {
      const target = matchGridRecipe(fs.grid);
      if (!target || !hasMaterialsForRecipe(target)) {
        audio?.playError?.();
        return;
      }

      const res = executeCraftOnRealInventory(target, ui);
      if (!res.ok) {
        audio?.playError?.();
        ui?.toast?.(res.reason);
        return;
      }

      audio?.playCraft?.();

      if (!hasMaterialsForRecipe(target)) {
        fs.grid = Array(9).fill(null);
      }

      render();

      const resSlot = rootEl.querySelector('#fab-result-slot');
      if (resSlot) {
        resSlot.classList.add('is-crafted-flash');
        setTimeout(() => resSlot.classList.remove('is-crafted-flash'), 550);
      }
      const nextShell = rootEl.querySelector('.fab-shell');
      if (nextShell) {
        showCraftToast(
          nextShell,
          `Fabricaste ${target.name}${target.output.qty > 1 ? ` ×${target.output.qty}` : ''}`,
          target.iconKey
        );
      }
    });
  };

  render();
}
