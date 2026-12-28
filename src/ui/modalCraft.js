import { GameData, state, getPlayerStats, getIslandConstructions } from '../core/state.js';
import { crafting } from '../systems/crafting.js';
import { building } from '../systems/building.js';
import { audio } from '../core/audio.js';
import { iconHTML } from './icons.js';
import { renderPhysicalUpgradeCard } from './modalStation.js';

const CARRIED_CHEST_SLOT_ID = '__carried_chest__';
const WOOD_IDS = new Set(['roble', 'pino', 'caoba', 'ebano']);

function initWorkbenchState(ui) {
  if (!ui.workbenchSlots) ui.workbenchSlots = [null, null, null];
  // Limpiar ranura de baúl si ya no se lleva en la mano
  if (!state.carriedChest) {
    ui.workbenchSlots = ui.workbenchSlots.map((s) => (s && s.id === CARRIED_CHEST_SLOT_ID ? null : s));
  }
}

function getPlacedQty(slots, itemId) {
  return slots.reduce((s, slot) => s + (slot && slot.id === itemId ? slot.qty : 0), 0);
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
  ui.workbenchSlots = [null, null, null];
  recipe.inputs.slice(0, 3).forEach((inp, idx) => {
    ui.workbenchSlots[idx] = { id: inp.id, qty: inp.qty };
  });
  ui.selectedMatchRecipeId = recipe.id;
  ui.craftTab = 'workbench';
  audio.playPlant();
}

// ============================================================================
// 2. ALQUIMIA DEDICADA (Alquimista Circe en Safety / Torre Alquímica)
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
        Prepara pociones, elíxires y provisiones con tus cultivos y hierbas medicinales.
        ${extraPct > 0 ? `<strong style="color:#7ee2aa"> · Torre Alquímica activa: ${extraPct}% de +1 poción gratis!</strong>` : ' Construye la Torre Alquímica en Isla Refugio para pociones extra gratis.'}
      </div>
    </div>
  `;
  bodyEl.appendChild(banner);

  for (const r of recipes) {
    const check = crafting.canCraft(r.id);
    const goldCost = crafting.getEffectiveGoldCost(r);
    const matsHtml = r.inputs.map((inp) => {
      const it = GameData.itemMap[inp.id];
      const have = state.inventory[inp.id] || 0;
      return `<span class="mat-chip ${have >= inp.qty ? 'ok' : 'missing'}">${iconHTML(it?.iconKey || 'trigo', 14)} ${it?.name || inp.id}: ${have}/${inp.qty}</span>`;
    }).join('');
    const goldChip = goldCost > 0
      ? `<span class="mat-chip ${state.gold >= goldCost ? 'ok' : 'missing'}">${iconHTML('gold_coin', 14)} ${goldCost}</span>`
      : '';

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${iconHTML(r.iconKey, 36)}</div>
        <div>
          <div class="card-title">${r.name} <span class="tag tag-tier">×${r.output.qty || 1}</span> <span class="tag tag-up">+${r.xp} XP</span></div>
          <div class="card-sub">${r.desc}</div>
          <div class="mat-list">${matsHtml}${goldChip}</div>
        </div>
      </div>
      <div class="card-actions">
        <button class="btn btn-success" data-alch-craft="${r.id}" ${check.ok ? '' : 'disabled'}>${check.ok ? 'Alquimizar' : check.reason}</button>
      </div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-alch-craft]').forEach((btn) => {
    btn.onclick = () => {
      const res = crafting.craft(btn.dataset.alchCraft);
      if (res.ok) {
        ui.toast(res.message);
        ui.refreshHUD();
        ui.renderModal();
      } else {
        ui.toast(res.reason);
      }
    };
  });
}

// ============================================================================
// 3. MESA DE CRAFTEO FÍSICA (2 Columnas Compactas en Horizontal + Mejora Baúl)
// ============================================================================
export function renderCraftModal(ui, titleEl, tabsEl, bodyEl) {
  initWorkbenchState(ui);
  const ctx = ui.modalContext || {};
  const islandId = ctx.islandId || state.currentIslandId;
  const placedBench = ctx.uid ? getIslandConstructions(islandId).find((x) => x.uid === ctx.uid) : null;
  const benchLv = placedBench ? (placedBench.level || 1) : crafting.getEffectiveWorkbenchLevel();
  const discoveredIds = Array.isArray(state.discoveredRecipes) ? state.discoveredRecipes : [];

  titleEl.textContent = `Mesa de Crafteo Nv.${benchLv}`;

  const tabs = [
    { id: 'workbench', label: 'Combinar', iconKey: 'workbench' },
    { id: 'discovered', label: `Descubiertas (${discoveredIds.length})`, iconKey: 'quest_scroll' }
  ];
  if (placedBench) {
    tabs.push({ id: 'upgrade', label: 'Mejorar Mesa', iconKey: 'build_temple' });
  }
  if (!tabs.some((t) => t.id === ui.craftTab)) ui.craftTab = 'workbench';

  for (const t of tabs) {
    const b = document.createElement('button');
    b.className = `tab-btn ${ui.craftTab === t.id ? 'active' : ''}`;
    b.innerHTML = `${iconHTML(t.iconKey, 14)} <span>${t.label}</span>`;
    b.onclick = () => {
      ui.craftTab = t.id;
      ui.renderModal();
    };
    tabsEl.appendChild(b);
  }

  if (ui.craftTab === 'upgrade' && placedBench) {
    renderPhysicalUpgradeCard(ui, islandId, placedBench, bodyEl, !placedBench.fixed);
    return;
  }

  if (ui.craftTab === 'discovered') {
    renderDiscoveredTab(ui, discoveredIds, bodyEl);
    return;
  }

  // ---- TAB 1: LAYOUT HORIZONTAL COMPACTO 2 COLUMNAS ----
  const regularSlots = ui.workbenchSlots.filter((s) => s && s.id !== CARRIED_CHEST_SLOT_ID);
  const hasChestInSlot = ui.workbenchSlots.some((s) => s && s.id === CARRIED_CHEST_SLOT_ID);
  const woodSlot = ui.workbenchSlots.find((s) => s && WOOD_IDS.has(s.id));
  const preferredWoodId = woodSlot ? woodSlot.id : null;

  const matches = hasChestInSlot ? [] : crafting.matchWorkbenchAll(regularSlots);
  if (!ui.selectedMatchRecipeId || !matches.some((m) => m.recipe.id === ui.selectedMatchRecipeId)) {
    ui.selectedMatchRecipeId = matches[0]?.recipe?.id || null;
  }
  const activeMatch = matches.find((m) => m.recipe.id === ui.selectedMatchRecipeId) || null;
  const activeRecipe = activeMatch ? activeMatch.recipe : null;
  const craftCheck = activeRecipe ? crafting.canCraft(activeRecipe.id) : { ok: false, reason: 'Sin receta' };
  const chestUpgradeCheck = state.carriedChest ? crafting.canUpgradeCarriedChest(preferredWoodId) : null;

  const split = document.createElement('div');
  split.className = 'craft-two-col';

  // ---- COLUMNA IZQUIERDA: TABLERO DE COMBINACIÓN + RESULTADO / MEJORA ----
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
          <button type="button" class="craft-step-btn" data-bench-dec="${idx}">-</button>
          <button type="button" class="craft-step-btn" data-bench-inc="${idx}">+</button>
        </div>
      </div>`;
    })
    .join('');

  // Bloque Resultado / Mejora (compacto, sin textos largos)
  let resultHtml = '';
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
        return `
          <button type="button" class="craft-match-row ${sel ? 'active-recipe' : ''} ${check.ok && m.enoughQty ? 'craftable-row' : ''}" data-pick-match="${r.id}">
            <span class="craft-match-ico">${iconHTML(r.iconKey, 22)}</span>
            <span class="craft-match-name">${r.name}</span>
            ${effGold > 0 ? `<span class="craft-match-gold">${effGold}g</span>` : ''}
            ${m.alreadyOwned ? '<span class="tag tag-up">OK</span>' : !m.enoughQty ? '<span class="tag tag-down">Cant.</span>' : ''}
          </button>
        `;
      })
      .join('');
    const canCreateNow = activeRecipe && activeMatch.enoughQty && !activeMatch.alreadyOwned && craftCheck.ok;
    resultHtml = `
      <div class="craft-result-panel">
        <div class="craft-panel-head">
          <span>Resultado (${matches.length})</span>
          <button type="button" class="btn btn-gold btn-sm" id="btn-forge-execute" ${canCreateNow ? '' : 'disabled'}>Crear</button>
        </div>
        <div class="craft-matches-list">${optionsHtml}</div>
      </div>
    `;
  } else {
    resultHtml = `
      <div class="craft-result-panel">
        <div class="craft-panel-head">
          <span>Resultado</span>
          <span class="tq1-cap-txt">0</span>
        </div>
        <div class="craft-empty-result">—</div>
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

  // ---- COLUMNA DERECHA: GRILLA COMPACTA DE MOCHILA / MATERIALES ----
  const rightCol = document.createElement('div');
  rightCol.className = 'craft-col-right';

  const invEntries = Object.entries(state.inventory).filter(([id, q]) => {
    const it = GameData.itemMap[id];
    return q > 0 && it && it.category !== 'building';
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
        ${placed > 0 ? `<span class="slot-badge-top" style="color:#7ee2aa">+${placed}</span>` : ''}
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

  // Wire events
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
      ui.refreshHUD();
      ui.renderModal();
    } else {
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
      const res = crafting.craft(activeRecipe.id);
      if (res.ok) {
        ui.toast(res.newlyDiscovered ? `¡Nueva receta! ${res.message}` : res.message);
        ui.workbenchSlots = ui.workbenchSlots.map((s) => {
          if (!s || s.id === CARRIED_CHEST_SLOT_ID) return s;
          const left = state.inventory[s.id] || 0;
          if (left <= 0) return null;
          return { id: s.id, qty: Math.min(s.qty, left) };
        });
        ui.refreshHUD();
        ui.renderModal();
      } else {
        ui.toast(res.reason);
      }
    };
  }
}

function renderDiscoveredTab(ui, discoveredIds, bodyEl) {
  if (discoveredIds.length === 0) {
    bodyEl.innerHTML = `
      <div class="card">
        <div class="card-sub">
          Aún no has descubierto ninguna receta. Ve a la pestaña <strong>Combinar</strong> y experimenta poniendo materiales en las ranuras: cada receta que logres fabricar quedará anotada aquí automáticamente.
        </div>
      </div>
    `;
    return;
  }

  for (const rId of discoveredIds) {
    const r = GameData.recipeMap[rId];
    if (!r) continue;
    const matsHtml = r.inputs.map((inp) => {
      const it = GameData.itemMap[inp.id];
      const have = state.inventory[inp.id] || 0;
      return `<span class="mat-chip ${have >= inp.qty ? 'ok' : 'missing'}">${iconHTML(it?.iconKey || 'roble', 14)} ${it?.name || inp.id}: ${have}/${inp.qty}</span>`;
    }).join('');

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${iconHTML(r.iconKey, 36)}</div>
        <div>
          <div class="card-title">${r.name}</div>
          <div class="card-sub">${r.desc}</div>
          <div class="mat-list">${matsHtml}</div>
        </div>
      </div>
      <div class="card-actions">
        <button class="btn btn-primary btn-sm" data-load-disc="${r.id}">Cargar en Mesa</button>
      </div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-load-disc]').forEach((btn) => {
    btn.onclick = () => {
      const r = GameData.recipeMap[btn.dataset.loadDisc];
      if (r) {
        loadRecipeIntoBench(ui, r);
        ui.renderModal();
      }
    };
  });
}
