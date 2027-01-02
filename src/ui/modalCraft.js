// ============================================================================
// Mercadere — FABRICAR 3×3, Mesa de Crafteo, Colección de Recetas y Alquimia
// ============================================================================
// - Pestaña FABRICAR: cuadrícula 3×3 posicional conectada al inventario real.
// - Pestaña Recetas: colección visual completa (conocidas a color / faltantes en gris).
// - Pestaña Combinar: mesa libre por descubrimiento (cuando hay Mesa Nv.1+).
// - Sin pestaña "A Mano".
// ============================================================================

import {
  GameData,
  state,
  getPlayerStats,
  getIslandConstructions,
  hasKnownRecipe
} from '../core/state.js';
import { isRecipeScroll } from '../data/items.js';
import {
  GRID_RECIPES,
  getRecipeIngredientsMap,
  recipeToGrid9
} from '../data/craftingGridRecipes.js';
import { crafting } from '../systems/crafting.js';
import { building } from '../systems/building.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { iconHTML } from './icons.js';
import { renderPhysicalUpgradeCard } from './modalStation.js';
import { renderTabFabricar } from './tabFabricar.js';

const CARRIED_CHEST_SLOT_ID = '__carried_chest__';
const WOOD_IDS = new Set(['roble', 'pino', 'caoba', 'ebano']);

function initWorkbenchState(ui) {
  if (!ui.workbenchSlots) ui.workbenchSlots = [null, null, null];
  if (!state.carriedChest) {
    ui.workbenchSlots = ui.workbenchSlots.map((s) =>
      s && s.id === CARRIED_CHEST_SLOT_ID ? null : s
    );
  }
}

function getPlacedQty(slots, itemId) {
  return slots.reduce((s, slot) => s + (slot && slot.id === itemId ? slot.qty : 0), 0);
}

function isToolRecipeAlreadyOwned(recipe) {
  if (!recipe || recipe.output?.type !== 'tool') return false;
  const toolId = recipe.output.id;
  const reqLv = Math.max(1, Number(recipe.output.level) || 1);
  return (state.tools?.[toolId] || 0) >= reqLv;
}

function addItemToBench(ui, itemId) {
  if (itemId === CARRIED_CHEST_SLOT_ID) {
    if (!state.carriedChest) return;
    if (ui.workbenchSlots.some((s) => s && s.id === CARRIED_CHEST_SLOT_ID)) return;
    const emptyIdx = ui.workbenchSlots.findIndex((s) => !s);
    if (emptyIdx !== -1) {
      ui.workbenchSlots[emptyIdx] = { id: CARRIED_CHEST_SLOT_ID, qty: 1 };
      audio.playPlant();
    } else {
      audio.playError();
    }
    return;
  }

  const owned = state.inventory[itemId] || 0;
  const already = getPlacedQty(ui.workbenchSlots, itemId);
  if (already >= owned) {
    audio.playError();
    return;
  }
  const existing = ui.workbenchSlots.find((s) => s && s.id === itemId);
  if (existing) {
    existing.qty++;
    audio.playPlant();
    return;
  }
  const emptyIdx = ui.workbenchSlots.findIndex((s) => !s);
  if (emptyIdx !== -1) {
    ui.workbenchSlots[emptyIdx] = { id: itemId, qty: 1 };
    audio.playPlant();
  } else {
    audio.playError();
  }
}

function changeBenchSlotQty(ui, slotIdx, delta) {
  const s = ui.workbenchSlots[slotIdx];
  if (!s) return;
  if (s.id === CARRIED_CHEST_SLOT_ID) {
    if (delta < 0) ui.workbenchSlots[slotIdx] = null;
    audio.playPlant();
    return;
  }
  if (delta > 0) {
    const owned = state.inventory[s.id] || 0;
    if (getPlacedQty(ui.workbenchSlots, s.id) >= owned) {
      audio.playError();
      return;
    }
    s.qty += 1;
  } else {
    s.qty -= 1;
    if (s.qty <= 0) ui.workbenchSlots[slotIdx] = null;
  }
  audio.playPlant();
}

function loadRecipeIntoBench(ui, recipe) {
  if (!recipe) {
    audio.playError();
    return false;
  }
  ui.workbenchSlots = [null, null, null];
  recipe.inputs.slice(0, 3).forEach((inp, idx) => {
    ui.workbenchSlots[idx] = { id: inp.id, qty: inp.qty };
  });
  ui.selectedMatchRecipeId = recipe.id;
  ui.craftTab = 'workbench';
  audio.playPlant();
  return true;
}

function getAllCollectionEntries() {
  const discovered = Array.isArray(state.discoveredRecipes) ? state.discoveredRecipes : [];

  const gridEntries = GRID_RECIPES.map((r) => ({
    uid: `grid:${r.id}`,
    kind: 'grid',
    id: r.id,
    name: r.name,
    iconKey: r.iconKey,
    desc: r.desc,
    known: discovered.includes(r.id),
    recipe: r
  }));

  const benchEntries = GameData.recipes.map((r) => ({
    uid: `bench:${r.id}`,
    kind: 'bench',
    id: r.id,
    name: r.name,
    iconKey: r.iconKey,
    desc: r.desc,
    known: hasKnownRecipe(r.id),
    recipe: r
  }));

  return [...gridEntries, ...benchEntries];
}

// ============================================================================
// 1. ALQUIMIA DEDICADA (Alquimista Circe en Safety / Torre Alquímica)
// ============================================================================
export function renderAlchemyModal(ui, titleEl, tabsEl, bodyEl) {
  titleEl.textContent = 'Alquimista Circe — Pociones y Elíxires';
  const { refugeBonuses } = getPlayerStats();
  const extraPct = Math.round((refugeBonuses?.alchemyExtraChance || 0) * 100);
  const recipes = GameData.recipes.filter((r) => r.category === 'consumable');

  const banner = document.createElement('div');
  banner.className = 'card highlight-card';
  banner.innerHTML = `
    <div>
      <div class="card-title">${iconHTML('pocion_ambrosia', 20)} Boticario y Alquimia</div>
      <div class="card-sub">
        Prepara pociones y elíxires libremente si tienes los ingredientes. Al preparar una fórmula por primera vez queda registrada en tu Colección de Recetas.
        ${
          extraPct > 0
            ? `<strong style="color:#7ee2aa"> · Torre Alquímica activa: -${extraPct}% costo en oro y +${extraPct}% XP al destilar.</strong>`
            : ' Construye la Torre Alquímica en tu Isla Privada para reducir costo y ganar más XP.'
        }
      </div>
    </div>
  `;
  bodyEl.appendChild(banner);

  for (const r of recipes) {
    const known = hasKnownRecipe(r.id);
    const check = crafting.canCraft(r.id);
    const goldCost = crafting.getEffectiveGoldCost(r);
    const matsHtml = r.inputs
      .map((inp) => {
        const it = GameData.itemMap[inp.id];
        const have = state.inventory[inp.id] || 0;
        return `<span class="mat-chip ${have >= inp.qty ? 'ok' : 'missing'}">${iconHTML(it?.iconKey || 'trigo', 14)} ${it?.name || inp.id}: ${have}/${inp.qty}</span>`;
      })
      .join('');
    const goldChip =
      goldCost > 0
        ? `<span class="mat-chip ${state.gold >= goldCost ? 'ok' : 'missing'}">${iconHTML('gold_coin', 14)} ${goldCost}</span>`
        : '';

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${iconHTML(r.iconKey, 36)}</div>
        <div>
          <div class="card-title">
            ${r.name}
            <span class="tag tag-tier">×${r.output.qty || 1}</span>
            <span class="tag tag-up">+${r.xp} XP</span>
            ${known ? '<span class="craft-tag-known">📜 Conocida</span>' : '<span class="craft-tag-discover">✨ Nueva</span>'}
          </div>
          <div class="card-sub">${r.desc}</div>
          <div class="mat-list">${matsHtml}${goldChip}</div>
        </div>
      </div>
      <div class="card-actions">
        <button type="button" class="btn btn-success" data-alch-craft="${r.id}" ${check.ok ? '' : 'disabled'}>
          ${check.ok ? 'Alquimizar' : check.reason}
        </button>
      </div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-alch-craft]').forEach((btn) => {
    btn.onclick = () => {
      const recId = btn.dataset.alchCraft;
      const res = crafting.craft(recId);
      if (res.ok) {
        ui.toast(res.newlyDiscovered ? `¡Receta registrada! ${res.message}` : res.message);
        bus.emit('state_changed');
        ui.refreshHUD();
        ui.renderModal();
      } else {
        audio.playError();
        ui.toast(res.reason);
      }
    };
  });
}

// ============================================================================
// 2. MODAL PRINCIPAL DE FABRICACIÓN (FABRICAR 3×3 + Recetas + Combinar)
// ============================================================================
export function renderCraftModal(ui, titleEl, tabsEl, bodyEl) {
  initWorkbenchState(ui);

  const ctx = ui.modalContext || {};
  const islandId = ctx.islandId || state.currentIslandId;
  const placedBench = ctx.uid
    ? getIslandConstructions(islandId).find((x) => x.uid === ctx.uid)
    : null;
  const benchLv = placedBench ? placedBench.level || 1 : crafting.getEffectiveWorkbenchLevel();

  const allCollection = getAllCollectionEntries();
  const knownCount = allCollection.filter((e) => e.known).length;

  titleEl.textContent =
    ui.craftTab === 'fabricar'
      ? 'Fabricar — Taller de Mercadere'
      : ui.craftTab === 'discovered'
        ? `Colección de Recetas (${knownCount}/${allCollection.length})`
        : benchLv > 0
          ? `Mesa de Crafteo Nv.${benchLv}`
          : 'Fabricar — Taller de Mercadere';

  const tabs = [
    { id: 'fabricar', label: 'FABRICAR', iconKey: 'workbench' },
    { id: 'discovered', label: `Recetas (${knownCount}/${allCollection.length})`, iconKey: 'quest_scroll' }
  ];
  if (benchLv > 0) {
    tabs.push({ id: 'workbench', label: 'Combinar', iconKey: 'workbench' });
  }
  if (placedBench) {
    tabs.push({ id: 'upgrade', label: 'Mejorar Mesa', iconKey: 'build_temple' });
  }

  if (!tabs.some((t) => t.id === ui.craftTab)) {
    ui.craftTab = 'fabricar';
  }

  tabsEl.setAttribute('role', 'tablist');
  for (const t of tabs) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(ui.craftTab === t.id));
    b.className = `tab-btn ${ui.craftTab === t.id ? 'active' : ''}`;
    b.innerHTML = `${iconHTML(t.iconKey, 15)} <span>${t.label}</span>`;
    b.onclick = () => {
      ui.craftTab = t.id;
      ui.renderModal();
    };
    tabsEl.appendChild(b);
  }

  if (ui.craftTab === 'fabricar') {
    renderTabFabricar(ui, bodyEl);
    return;
  }

  if (ui.craftTab === 'discovered') {
    renderRecipesCollectionTab(ui, allCollection, benchLv, bodyEl);
    return;
  }

  if (ui.craftTab === 'upgrade' && placedBench) {
    renderPhysicalUpgradeCard(ui, islandId, placedBench, bodyEl, !placedBench.fixed);
    return;
  }

  // ---- TAB COMBINAR (MESA FÍSICA POR DESCUBRIMIENTO) ----
  const regularSlots = ui.workbenchSlots.filter((s) => s && s.id !== CARRIED_CHEST_SLOT_ID);
  const hasChestInSlot = ui.workbenchSlots.some((s) => s && s.id === CARRIED_CHEST_SLOT_ID);
  const woodSlot = ui.workbenchSlots.find((s) => s && WOOD_IDS.has(s.id));
  const preferredWoodId = woodSlot ? woodSlot.id : null;

  const rawMatches = hasChestInSlot ? [] : crafting.matchWorkbenchAll(regularSlots);
  const matches = rawMatches
    .map((m) => {
      const known = hasKnownRecipe(m.recipe.id);
      const toolOwned = isToolRecipeAlreadyOwned(m.recipe);
      return {
        ...m,
        known,
        alreadyOwned: Boolean(m.alreadyOwned || toolOwned),
        toolOwned
      };
    })
    .sort((a, b) => Number(a.alreadyOwned) - Number(b.alreadyOwned) || Number(b.enoughQty) - Number(a.enoughQty));

  if (!ui.selectedMatchRecipeId || !matches.some((m) => m.recipe.id === ui.selectedMatchRecipeId)) {
    ui.selectedMatchRecipeId =
      matches.find((m) => !m.alreadyOwned && m.enoughQty)?.recipe?.id ||
      matches.find((m) => !m.alreadyOwned)?.recipe?.id ||
      matches[0]?.recipe?.id ||
      null;
  }

  const activeMatch = matches.find((m) => m.recipe.id === ui.selectedMatchRecipeId) || null;
  const activeRecipe = activeMatch ? activeMatch.recipe : null;
  const craftCheck = activeRecipe ? crafting.canCraft(activeRecipe.id) : { ok: false, reason: 'Sin receta' };
  const chestUpgradeCheck = state.carriedChest
    ? crafting.canUpgradeCarriedChest(preferredWoodId)
    : null;

  const split = document.createElement('div');
  split.className = 'craft-two-col';

  const leftCol = document.createElement('div');
  leftCol.className = 'craft-col-left';

  const slotsHtml = ui.workbenchSlots
    .map((slot, idx) => {
      const plus = idx > 0 ? '<span class="bench-plus">+</span>' : '';
      if (!slot) {
        return `${plus}<div class="craft-slot empty-slot"><span>${idx + 1}</span></div>`;
      }
      if (slot.id === CARRIED_CHEST_SLOT_ID && state.carriedChest) {
        const clv = state.carriedChest.level || 1;
        return `${plus}<div class="craft-slot-wrap">
          <button type="button" class="craft-slot rarity-uncommon" data-bench-dec="${idx}" title="Baúl Nv.${clv}">
            ${iconHTML('storage_chest', 28)}
            <span class="slot-qty">Nv.${clv}</span>
          </button>
          <div class="craft-slot-step">
            <button type="button" class="craft-step-btn" data-bench-dec="${idx}">×</button>
          </div>
        </div>`;
      }
      const item = GameData.itemMap[slot.id];
      const owned = state.inventory[slot.id] || 0;
      const lacks = owned < slot.qty;
      return `${plus}<div class="craft-slot-wrap">
        <button type="button" class="craft-slot rarity-${item?.rarity || 'common'}" data-bench-dec="${idx}" title="${item?.name || slot.id}">
          ${iconHTML(item?.iconKey || 'roble', 28)}
          <span class="slot-qty ${lacks ? 'missing-qty' : ''}">${lacks ? `${owned}/${slot.qty}` : `×${slot.qty}`}</span>
        </button>
        <div class="craft-slot-step">
          <button type="button" class="craft-step-btn" data-bench-dec="${idx}">−</button>
          <button type="button" class="craft-step-btn" data-bench-inc="${idx}">+</button>
        </div>
      </div>`;
    })
    .join('');

  let resultHtml;
  if (state.carriedChest && (hasChestInSlot || matches.length === 0)) {
    const ch = chestUpgradeCheck;
    const canUp = Boolean(ch && ch.ok);
    resultHtml = `
      <div class="craft-result-panel">
        <div class="craft-panel-head">
          <span>Mejora de Baúl</span>
          <span class="tag tag-gold">+6 ranuras</span>
        </div>
        <div class="craft-chest-upgrade-row">
          <div class="craft-slot rarity-uncommon" style="pointer-events:none">
            ${iconHTML('storage_chest', 28)}
            <span class="slot-qty">Nv.${ch.nextLevel}</span>
          </div>
          <div class="craft-upgrade-meta">
            <div class="craft-upgrade-title">Baúl Nv.${ch.curLevel} → Nv.${ch.nextLevel}</div>
            <div class="craft-upgrade-sub">${ch.curCapacity} → ${ch.nextCapacity} ranuras · Madera ${ch.woodHave}/${ch.woodNeeded}</div>
          </div>
          <div class="craft-upgrade-btns">
            <button type="button" class="btn btn-gold btn-sm" id="btn-chest-upgrade" ${canUp ? '' : 'disabled'}>Mejorar</button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-chest-place">Colocar</button>
          </div>
        </div>
      </div>
    `;
  } else if (matches.length > 0) {
    const optionsHtml = matches
      .map((m) => {
        const r = m.recipe;
        const sel = activeRecipe && activeRecipe.id === r.id;
        const check = crafting.canCraft(r.id);
        const effGold = crafting.getEffectiveGoldCost(r);
        let badge;
        if (m.toolOwned) {
          badge = '<span class="craft-tag-belt">En cinturón</span>';
        } else if (m.alreadyOwned) {
          badge = '<span class="tag tag-up">Poseído</span>';
        } else if (!m.known) {
          badge = '<span class="craft-tag-discover">✨ Descubrir</span>';
        } else if (!m.enoughQty) {
          badge = '<span class="tag tag-down">Cant.</span>';
        } else {
          badge = '<span class="craft-tag-known">📜</span>';
        }

        return `
          <button
            type="button"
            class="craft-match-row ${sel ? 'active-recipe' : ''} ${check.ok && m.enoughQty && !m.alreadyOwned ? 'craftable-row' : ''}"
            data-pick-match="${r.id}"
          >
            <span class="craft-match-ico">${iconHTML(r.iconKey, 22)}</span>
            <span class="craft-match-name">${r.name}</span>
            ${effGold > 0 ? `<span class="craft-match-gold">${effGold}g</span>` : ''}
            ${badge}
          </button>
        `;
      })
      .join('');

    const canCreateNow = Boolean(
      activeRecipe &&
        activeMatch.enoughQty &&
        !activeMatch.alreadyOwned &&
        craftCheck.ok
    );

    const execLabel = !activeRecipe
      ? 'Crear'
      : activeMatch.toolOwned
        ? 'En cinturón'
        : !activeMatch.enoughQty
          ? 'Ajusta cant.'
          : !craftCheck.ok
            ? craftCheck.reason
            : !activeMatch.known
              ? '✨ Descubrir y Crear'
              : 'Crear';

    resultHtml = `
      <div class="craft-result-panel">
        <div class="craft-panel-head">
          <span>Resultado (${matches.length})</span>
          <button type="button" class="btn btn-gold btn-sm" id="btn-forge-execute" ${canCreateNow ? '' : 'disabled'}>${execLabel}</button>
        </div>
        <div class="craft-matches-list">${optionsHtml}</div>
      </div>
    `;
  } else {
    resultHtml = `
      <div class="craft-result-panel">
        <div class="craft-panel-head">
          <span>Descubrimiento Libre</span>
          <span class="tq1-cap-txt">0</span>
        </div>
        <div class="craft-empty-result">Combina materiales de tu mochila para descubrir y fabricar recetas libremente.</div>
      </div>
    `;
  }

  leftCol.innerHTML = `
    <div class="craft-panel-head">
      <span>Tablero de Combinación</span>
      <button type="button" class="tq1-mini-btn" id="btn-bench-clear">Limpiar</button>
    </div>
    <div class="craft-bench-row">${slotsHtml}</div>
    ${resultHtml}
  `;

  const rightCol = document.createElement('div');
  rightCol.className = 'craft-col-right';

  const invEntries = Object.entries(state.inventory || {}).filter(([id, q]) => {
    const it = GameData.itemMap[id];
    return q > 0 && it && it.category !== 'building' && !isRecipeScroll(it);
  });

  const bagTiles = [];
  if (state.carriedChest) {
    const clv = state.carriedChest.level || 1;
    bagTiles.push(`
      <button type="button" class="craft-bag-tile rarity-uncommon ${hasChestInSlot ? 'selected' : ''}" data-bag-item="${CARRIED_CHEST_SLOT_ID}" title="Baúl Nv.${clv} (En mano)">
        ${iconHTML('storage_chest', 26)}
        <span class="slot-qty">Nv.${clv}</span>
      </button>
    `);
  }

  for (const [id, qty] of invEntries) {
    const item = GameData.itemMap[id];
    const placed = getPlacedQty(ui.workbenchSlots, id);
    bagTiles.push(`
      <button type="button" class="craft-bag-tile rarity-${item.rarity || 'common'} ${placed > 0 ? 'selected' : ''}" data-bag-item="${id}" title="${item.name}">
        ${iconHTML(item.iconKey, 26)}
        <span class="slot-qty">×${qty}</span>
        ${placed > 0 ? `<span class="slot-badge-top">+${placed}</span>` : ''}
      </button>
    `);
  }

  rightCol.innerHTML = `
    <div class="craft-panel-head">
      <span>Tu Mochila / Materiales</span>
      <span class="tq1-cap-txt">${invEntries.length}</span>
    </div>
    <div class="craft-bag-grid">
      ${bagTiles.length ? bagTiles.join('') : '<div class="tq1-empty-msg">Sin materiales</div>'}
    </div>
  `;

  split.appendChild(leftCol);
  split.appendChild(rightCol);
  bodyEl.appendChild(split);

  // ---- EVENTOS DE COMBINAR ----
  leftCol.querySelector('#btn-bench-clear')?.addEventListener('click', () => {
    ui.workbenchSlots = [null, null, null];
    ui.selectedMatchRecipeId = null;
    audio.playPlant();
    ui.renderModal();
  });

  rightCol.querySelectorAll('[data-bag-item]').forEach((btn) => {
    btn.onclick = () => {
      addItemToBench(ui, btn.dataset.bagItem);
      ui.renderModal();
    };
  });

  leftCol.querySelectorAll('[data-bench-dec]').forEach((btn) => {
    btn.onclick = () => {
      changeBenchSlotQty(ui, Number(btn.dataset.benchDec), -1);
      ui.renderModal();
    };
  });

  leftCol.querySelectorAll('[data-bench-inc]').forEach((btn) => {
    btn.onclick = () => {
      changeBenchSlotQty(ui, Number(btn.dataset.benchInc), 1);
      ui.renderModal();
    };
  });

  leftCol.querySelectorAll('[data-pick-match]').forEach((btn) => {
    btn.onclick = () => {
      ui.selectedMatchRecipeId = btn.dataset.pickMatch;
      audio.playPlant();
      ui.renderModal();
    };
  });

  leftCol.querySelector('#btn-chest-upgrade')?.addEventListener('click', () => {
    const res = crafting.upgradeCarriedChest(preferredWoodId);
    if (res.ok) {
      ui.toast(res.message);
      ui.workbenchSlots = ui.workbenchSlots.map((s) => {
        if (!s || s.id === CARRIED_CHEST_SLOT_ID) return s;
        const left = state.inventory[s.id] || 0;
        if (left <= 0) return null;
        return { id: s.id, qty: Math.min(s.qty, left) };
      });
      bus.emit('state_changed');
      ui.refreshHUD();
      ui.renderModal();
    } else {
      audio.playError();
      ui.toast(res.reason || 'No se pudo mejorar el baúl');
    }
  });

  leftCol.querySelector('#btn-chest-place')?.addEventListener('click', () => {
    if (building.startPlacementFromCarriedChest(ui.world)) {
      ui.closeModal();
    }
  });

  const execBtn = leftCol.querySelector('#btn-forge-execute');
  if (execBtn && activeRecipe) {
    execBtn.onclick = () => {
      if (isToolRecipeAlreadyOwned(activeRecipe)) {
        audio.playError();
        ui.toast('Ya tienes esta herramienta en tu cinturón. Mejórala en el Herrero.');
        return;
      }
      const res = crafting.craft(activeRecipe.id);
      if (res.ok) {
        const isTool = activeRecipe.output?.type === 'tool';
        ui.toast(
          isTool
            ? `${res.message} · Equípala desde tu Cinturón y mejórala en el Herrero.`
            : res.newlyDiscovered
              ? `¡Receta descubierta y guardada! ${res.message}`
              : res.message
        );
        ui.workbenchSlots = ui.workbenchSlots.map((s) => {
          if (!s || s.id === CARRIED_CHEST_SLOT_ID) return s;
          const left = state.inventory[s.id] || 0;
          if (left <= 0) return null;
          return { id: s.id, qty: Math.min(s.qty, left) };
        });
        bus.emit('state_changed');
        ui.refreshHUD();
        ui.renderModal();
      } else {
        audio.playError();
        ui.toast(res.reason);
      }
    };
  }
}

// ============================================================================
// 3. COLECCIÓN DE RECETAS (Conocidas a color / Faltantes en escala de grises)
// ============================================================================
function renderRecipesCollectionTab(ui, allEntries, benchLv, bodyEl) {
  if (!ui.recipeCollectionState) {
    ui.recipeCollectionState = {
      filter: 'all',
      selectedUid: allEntries[0]?.uid || null
    };
  }
  const rs = ui.recipeCollectionState;

  const filtered = allEntries.filter((e) => {
    if (rs.filter === 'known') return e.known;
    if (rs.filter === 'locked') return !e.known;
    return true;
  });

  if (!filtered.some((e) => e.uid === rs.selectedUid)) {
    rs.selectedUid = filtered[0]?.uid || allEntries[0]?.uid || null;
  }

  const selected = allEntries.find((e) => e.uid === rs.selectedUid) || null;
  const knownTotal = allEntries.filter((e) => e.known).length;

  let detailHtml = '<div class="fab-empty">Seleccioná una receta de la colección.</div>';
  if (selected) {
    const isGrid = selected.kind === 'grid';
    const reqEntries = isGrid
      ? Object.entries(getRecipeIngredientsMap(selected.recipe)).map(([id, qty]) => ({ id, qty }))
      : (selected.recipe.inputs || []);

    const matsHtml = reqEntries
      .map(({ id, qty }) => {
        const it = GameData.itemMap[id];
        const have = Math.max(0, state.inventory?.[id] || 0);
        const ok = have >= qty;
        return `
          <div class="fab-req-pill ${ok ? 'is-ok' : 'is-lack'}">
            <span class="fab-req-ico">${iconHTML(it?.iconKey || 'roble', 14)}</span>
            <span class="fab-req-name">${it?.name || id}</span>
            <span class="fab-req-qty">${have}/${qty}</span>
          </div>
        `;
      })
      .join('');

    let actionsHtml;
    if (isGrid) {
      actionsHtml = `
        <button type="button" id="rec-load-grid" class="fab-craft-btn is-enabled">
          ${selected.known ? 'CARGAR EN FABRICAR 3×3' : 'PROBAR EN FABRICAR 3×3'}
        </button>
      `;
    } else if (selected.known) {
      const ownedTool = isToolRecipeAlreadyOwned(selected.recipe);
      const check = ownedTool ? { ok: false, reason: 'En cinturón' } : crafting.canCraft(selected.recipe.id);
      actionsHtml = ownedTool
        ? `<div class="fab-empty-sm">Ya tenés esta herramienta en tu cinturón. Mejórala en el Herrero.</div>`
        : `
          ${benchLv > 0 ? `<button type="button" id="rec-load-bench" class="fab-mini-btn">Cargar en Mesa</button>` : ''}
          <button type="button" id="rec-quick-craft" class="fab-craft-btn ${check.ok ? 'is-enabled' : ''}" ${check.ok ? '' : 'disabled'}>
            ${check.ok ? 'CREAR AHORA' : check.reason}
          </button>
        `;
    } else {
      actionsHtml = `
        <button type="button" class="fab-craft-btn" disabled>
          RECETA SIN DESCUBRIR
        </button>
      `;
    }

    detailHtml = `
      <div class="rec-detail-hero ${selected.known ? '' : 'is-locked'}">
        <div class="fab-slot fab-result-slot has-item">
          ${iconHTML(selected.iconKey, 36)}
        </div>
        <div>
          <div class="rec-detail-title">${selected.name}</div>
          <div class="rec-detail-desc">
            ${selected.known
              ? `<span style="color:#67e69b;font-weight:700">★ Descubierta</span> · ${selected.desc}`
              : `<span style="color:#9e9689">🔒 Faltante</span> · Fabricá esta receta o aprendé su pergamino para desbloquearla a color.`}
          </div>
        </div>
      </div>

      <div class="fab-reqs">
        <div class="fab-reqs-head">
          <span>${selected.known ? 'MATERIALES REQUERIDOS' : 'PISTA DE MATERIALES'}</span>
          <span class="fab-count">${isGrid ? 'Mesa 3×3' : 'Mesa de Crafteo'}</span>
        </div>
        <div class="fab-req-list">
          ${selected.known || isGrid
            ? matsHtml
            : '<div class="fab-empty-sm">Combiná materiales en la Mesa o derrotá Élites y Jefes para obtener su pergamino.</div>'}
        </div>
      </div>

      <div class="rec-actions-row">
        ${actionsHtml}
      </div>
    `;
  }

  bodyEl.innerHTML = `
    <div class="fab-shell">
      <div class="rec-body">
        <section class="fab-panel">
          <div class="fab-panel-head">
            <span>COLECCIÓN (${knownTotal}/${allEntries.length})</span>
            <div class="rec-filters">
              <button type="button" class="rec-filter-btn ${rs.filter === 'all' ? 'is-active' : ''}" data-rec-filter="all">Todas</button>
              <button type="button" class="rec-filter-btn ${rs.filter === 'known' ? 'is-active' : ''}" data-rec-filter="known">Conocidas</button>
              <button type="button" class="rec-filter-btn ${rs.filter === 'locked' ? 'is-active' : ''}" data-rec-filter="locked">Faltantes</button>
            </div>
          </div>
          <div class="rec-grid">
            ${filtered.length === 0
              ? '<div class="fab-empty">No hay recetas en este filtro.</div>'
              : filtered.map((e) => `
                <button
                  type="button"
                  class="rec-card ${e.known ? 'is-known' : 'is-locked'} ${selected && selected.uid === e.uid ? 'is-selected' : ''}"
                  data-rec-uid="${e.uid}"
                >
                  <span class="rec-badge">${e.known ? '★' : '🔒'}</span>
                  <div class="fab-card-icon">${iconHTML(e.iconKey, 28)}</div>
                  <div class="fab-card-name">${e.name}</div>
                </button>
              `).join('')}
          </div>
        </section>

        <section class="fab-panel">
          <div class="fab-panel-head">
            <span>DETALLE DE RECETA</span>
          </div>
          <div class="rec-detail-wrap">
            ${detailHtml}
          </div>
        </section>
      </div>
    </div>
  `;

  bodyEl.querySelectorAll('[data-rec-filter]').forEach((btn) => {
    btn.onclick = () => {
      rs.filter = btn.dataset.recFilter;
      audio.playPlant();
      ui.renderModal();
    };
  });

  bodyEl.querySelectorAll('[data-rec-uid]').forEach((btn) => {
    btn.onclick = () => {
      rs.selectedUid = btn.dataset.recUid;
      audio.playPlant();
      ui.renderModal();
    };
  });

  bodyEl.querySelector('#rec-load-grid')?.addEventListener('click', () => {
    if (!selected || selected.kind !== 'grid') return;
    if (!ui.fabricarState) {
      ui.fabricarState = {
        category: 'all',
        search: '',
        selectedRecipeId: selected.id,
        selectedMaterialId: null,
        grid: recipeToGrid9(selected.recipe)
      };
    } else {
      ui.fabricarState.selectedRecipeId = selected.id;
      ui.fabricarState.grid = recipeToGrid9(selected.recipe);
    }
    ui.craftTab = 'fabricar';
    audio.playPlant();
    ui.renderModal();
  });

  bodyEl.querySelector('#rec-load-bench')?.addEventListener('click', () => {
    if (selected && selected.kind === 'bench' && loadRecipeIntoBench(ui, selected.recipe)) {
      ui.renderModal();
    }
  });

  bodyEl.querySelector('#rec-quick-craft')?.addEventListener('click', () => {
    if (!selected || selected.kind !== 'bench') return;
    const res = crafting.craft(selected.recipe.id);
    if (res.ok) {
      ui.toast(res.message);
      bus.emit('state_changed');
      ui.refreshHUD();
      ui.renderModal();
    } else {
      audio.playError();
      ui.toast(res.reason || 'Faltan materiales o nivel de mesa.');
    }
  });
}
