import { GameData, state, getPlayerStats, getIslandConstructions } from '../core/state.js';
import { crafting } from '../systems/crafting.js';
import { audio } from '../core/audio.js';
import { iconHTML } from './icons.js';
import { renderPhysicalUpgradeCard } from './modalStation.js';

const HAND_CRAFT_RECIPE_IDS = [
  'craft_kit_workbench',
  'craft_pickaxe_prim',
  'craft_axe_prim',
  'craft_hoe_prim',
  'craft_pan_dorado'
];

function initWorkbenchState(ui) {
  if (!ui.workbenchSlots) ui.workbenchSlots = [null, null, null];
}

function getPlacedQty(slots, itemId) {
  return slots.reduce((s, slot) => s + (slot && slot.id === itemId ? slot.qty : 0), 0);
}

function addItemToBench(ui, itemId) {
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
// 1. CRAFTEO PRIMITIVO A MANO (Único crafteo disponible desde el dock "Manos")
// ============================================================================
export function renderHandCraftModal(ui, titleEl, tabsEl, bodyEl) {
  titleEl.textContent = 'Manos — Crafteo Primitivo';

  const banner = document.createElement('div');
  banner.className = 'card highlight-card';
  banner.innerHTML = `
    <div>
      <div class="card-title">${iconHTML('hand_craft', 20)} Supervivencia Básica a Mano</div>
      <div class="card-sub">Solo permite fabricar lo indispensable con madera y piedra. Fabrica tu <strong>Mesa de Crafteo</strong>, colócala en tu <strong>Isla Refugio</strong> desde <em>Inventario → Edificios</em> y experimenta combinaciones allí.</div>
    </div>
  `;
  bodyEl.appendChild(banner);

  for (const rId of HAND_CRAFT_RECIPE_IDS) {
    const r = GameData.recipeMap[rId];
    if (!r) continue;
    const check = crafting.canCraft(r.id);
    const owned = crafting.isRecipeOwnedGear(r);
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
          <div class="card-title">${r.name} ${owned ? '<span class="tag tag-up">Ya fabricado</span>' : ''}</div>
          <div class="card-sub">${r.desc}</div>
          <div class="mat-list">${matsHtml}</div>
        </div>
      </div>
      <div class="card-actions">
        <button class="btn btn-gold" data-hand-craft="${r.id}" ${check.ok ? '' : 'disabled'}>
          ${owned ? 'Listo' : check.ok ? 'Fabricar' : check.reason}
        </button>
      </div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-hand-craft]').forEach((btn) => {
    btn.onclick = () => {
      const res = crafting.craft(btn.dataset.handCraft);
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
// 3. MESA DE CRAFTEO FÍSICA (Experimentación libre sin spoilers + Descubiertas)
// ============================================================================
export function renderCraftModal(ui, titleEl, tabsEl, bodyEl) {
  initWorkbenchState(ui);
  const ctx = ui.modalContext || {};
  const islandId = ctx.islandId || state.currentIslandId;
  const placedBench = ctx.uid ? getIslandConstructions(islandId).find((x) => x.uid === ctx.uid) : null;
  const benchLv = placedBench ? (placedBench.level || 1) : crafting.getEffectiveWorkbenchLevel();
  const discoveredIds = Array.isArray(state.discoveredRecipes) ? state.discoveredRecipes : [];

  titleEl.textContent = `Mesa de Crafteo (Nv.${benchLv})`;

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
    b.innerHTML = `${iconHTML(t.iconKey, 16)} <span>${t.label}</span>`;
    b.onclick = () => {
      ui.craftTab = t.id;
      ui.renderModal();
    };
    tabsEl.appendChild(b);
  }

  if (ui.craftTab === 'upgrade' && placedBench) {
    renderPhysicalUpgradeCard(ui, islandId, placedBench, bodyEl, true);
    return;
  }

  if (ui.craftTab === 'discovered') {
    renderDiscoveredTab(ui, discoveredIds, bodyEl);
    return;
  }

  // ---- TAB 1: TABLERO DE COMBINACIÓN LIBRE (CERO SPOILERS) ----
  const matches = crafting.matchWorkbenchAll(ui.workbenchSlots);
  if (!ui.selectedMatchRecipeId || !matches.some((m) => m.recipe.id === ui.selectedMatchRecipeId)) {
    ui.selectedMatchRecipeId = matches[0]?.recipe?.id || null;
  }
  const activeMatch = matches.find((m) => m.recipe.id === ui.selectedMatchRecipeId) || null;
  const activeRecipe = activeMatch ? activeMatch.recipe : null;
  const craftCheck = activeRecipe ? crafting.canCraft(activeRecipe.id) : { ok: false, reason: 'Experimenta combinando materiales' };
  const { craftBonusPct } = getPlayerStats();

  const split = document.createElement('div');
  split.className = 'workbench-split';

  // ---- COLUMNA IZQUIERDA: RANURAS DE EXPERIMENTACIÓN + MOCHILA ----
  const leftCol = document.createElement('div');
  leftCol.className = 'forge-table-panel';

  const slotsHtml = ui.workbenchSlots
    .map((slot, idx) => {
      const plus = idx > 0 ? '<span class="bench-plus">+</span>' : '';
      if (!slot) {
        return `${plus}<div class="rpg-slot empty-slot"><span style="font-size:10px;color:var(--text-muted)">Ranura ${idx + 1}</span></div>`;
      }
      const item = GameData.itemMap[slot.id];
      const owned = state.inventory[slot.id] || 0;
      const lacks = owned < slot.qty;
      return `${plus}<div style="display:flex;flex-direction:column;align-items:center;gap:3px">
        <button class="rpg-slot rarity-${item?.rarity || 'common'}" data-bench-dec="${idx}" title="${item?.name || slot.id} (toca para restar 1)">
          ${iconHTML(item?.iconKey || 'roble', 34)}
          <span class="slot-qty ${lacks ? 'missing-qty' : ''}">${lacks ? `${owned}/${slot.qty}` : `×${slot.qty}`}</span>
        </button>
        <div style="display:flex;gap:3px">
          <button class="btn btn-ghost btn-sm" style="padding:1px 6px;font-size:11px" data-bench-dec="${idx}">-</button>
          <button class="btn btn-ghost btn-sm" style="padding:1px 6px;font-size:11px" data-bench-inc="${idx}">+</button>
        </div>
      </div>`;
    })
    .join('');

  const invEntries = Object.entries(state.inventory).filter(([id, q]) => {
    const it = GameData.itemMap[id];
    return q > 0 && it && it.category !== 'building';
  });

  const bagSlotsHtml = invEntries.length === 0
    ? '<div class="card-sub" style="grid-column:1/-1;padding:6px">Tu mochila no tiene materiales. Tala, pica o recolecta recursos.</div>'
    : invEntries
        .map(([id, qty]) => {
          const item = GameData.itemMap[id];
          const placed = getPlacedQty(ui.workbenchSlots, id);
          return `
            <button class="rpg-slot rarity-${item.rarity || 'common'} ${placed > 0 ? 'selected' : ''}" data-bag-item="${id}" title="${item.name} — Toca para colocar">
              ${iconHTML(item.iconKey, 34)}
              <span class="slot-qty">×${qty}</span>
              ${placed > 0 ? `<span class="slot-badge-top" style="color:#7ee2aa">+${placed}</span>` : ''}
            </button>
          `;
        })
        .join('');

  leftCol.innerHTML = `
    <div class="section-heading">
      <span>Tablero de Combinación ${craftBonusPct > 0 ? `(+${craftBonusPct}% XP)` : ''}</span>
      <button class="btn btn-ghost btn-sm" id="btn-bench-clear">Limpiar</button>
    </div>
    <div class="forge-bench-row" style="justify-content:center">
      <div class="bench-slots-group">${slotsHtml}</div>
    </div>
    <div class="section-heading">
      <span>Tu Mochila · Toca materiales para combinar</span>
      <span style="font-size:10px;color:var(--text-muted)">${invEntries.length} tipos</span>
    </div>
    <div class="slot-grid">${bagSlotsHtml}</div>
  `;

  // ---- COLUMNA DERECHA: OPCIONES RESULTANTES DE LA COMBINACIÓN (MÚLTIPLES OPCIONES) ----
  const rightCol = document.createElement('div');
  rightCol.className = 'recipe-book-panel';

  if (matches.length === 0) {
    const hasAnyPlaced = ui.workbenchSlots.some(Boolean);
    rightCol.innerHTML = `
      <div class="section-heading"><span>Resultados Posibles</span><span>0</span></div>
      <div class="card" style="flex-direction:column;align-items:flex-start;gap:6px">
        <div class="card-title">${hasAnyPlaced ? 'Combinación sin resultado conocido' : 'Coloca materiales para experimentar'}</div>
        <div class="card-sub">
          ${hasAnyPlaced
            ? 'Prueba ajustar las cantidades o cambiar los materiales en las ranuras. Algunas combinaciones ofrecen varias creaciones a elegir.'
            : 'Toca materiales de tu mochila (por ejemplo, madera + piedra o madera + lingotes de hierro) para descubrir qué puedes fabricar.'}
        </div>
      </div>
    `;
  } else {
    const optionsHtml = matches.map((m) => {
      const r = m.recipe;
      const sel = activeRecipe && activeRecipe.id === r.id;
      const check = crafting.canCraft(r.id);
      const effGold = crafting.getEffectiveGoldCost(r);
      return `
        <button class="recipe-row ${sel ? 'active-recipe' : ''} ${check.ok && m.enoughQty ? 'craftable-row' : ''}" data-pick-match="${r.id}">
          <div class="rpg-slot rarity-${r.rarity || 'common'}" style="width:44px;height:44px;pointer-events:none">
            ${iconHTML(r.iconKey, 30)}
          </div>
          <div style="flex:1;min-width:0;text-align:left">
            <div class="card-title" style="font-size:12.5px">
              ${r.name}
              ${m.alreadyOwned ? '<span class="tag tag-up">Poseído</span>' : !m.enoughQty ? '<span class="tag tag-down">Falta cant.</span>' : check.ok ? '<span class="tag tag-gold">Elegible</span>' : ''}
            </div>
            <div class="card-sub">${r.desc}</div>
            ${effGold > 0 ? `<div class="card-sub">Oro: <strong>${effGold}</strong></div>` : ''}
          </div>
        </button>
      `;
    }).join('');

    const canCreateNow = activeRecipe && activeMatch.enoughQty && !activeMatch.alreadyOwned && craftCheck.ok;
    rightCol.innerHTML = `
      <div class="section-heading">
        <span>Opciones Elegibles (${matches.length})</span>
        <span class="tag tag-gold">Elige 1</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px">${optionsHtml}</div>
      <div class="bench-result-box" style="margin-top:8px">
        <div style="flex:1;min-width:140px">
          <div class="card-title">${activeRecipe?.name || ''}</div>
          <div class="card-sub">${activeMatch?.alreadyOwned ? 'Ya posees este nivel.' : !activeMatch?.enoughQty ? 'Aumenta la cantidad en las ranuras.' : craftCheck.ok ? 'Listo para fabricar.' : craftCheck.reason}</div>
        </div>
        <button class="btn btn-gold" id="btn-forge-execute" ${canCreateNow ? '' : 'disabled'}>Crear</button>
      </div>
    `;
  }

  split.appendChild(leftCol);
  split.appendChild(rightCol);
  bodyEl.appendChild(split);

  // Wire events
  leftCol.querySelector('#btn-bench-clear').onclick = () => {
    ui.workbenchSlots = [null, null, null];
    ui.selectedMatchRecipeId = null;
    audio.playPlant();
    ui.renderModal();
  };

  leftCol.querySelectorAll('[data-bag-item]').forEach((btn) => {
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

  rightCol.querySelectorAll('[data-pick-match]').forEach((btn) => {
    btn.onclick = () => {
      ui.selectedMatchRecipeId = btn.dataset.pickMatch;
      audio.playPlant();
      ui.renderModal();
    };
  });

  const execBtn = rightCol.querySelector('#btn-forge-execute');
  if (execBtn && activeRecipe) {
    execBtn.onclick = () => {
      const res = crafting.craft(activeRecipe.id);
      if (res.ok) {
        ui.toast(res.newlyDiscovered ? `¡Nueva receta descubierta! ${res.message}` : res.message);
        // Ajustar ranuras al stock restante
        ui.workbenchSlots = ui.workbenchSlots.map((s) => {
          if (!s) return null;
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
