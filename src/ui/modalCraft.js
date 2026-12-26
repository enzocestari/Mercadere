import { GameData, state, getPlayerStats } from '../core/state.js';
import { crafting } from '../systems/crafting.js';
import { audio } from '../core/audio.js';
import { iconHTML } from './icons.js';

const CRAFT_TABS = [
  { id: 'workbench', label: 'Mesa de Forja', iconKey: 'craft_anvil' },
  { id: 'alchemy', label: 'Alquimia', iconKey: 'pocion_ambrosia' },
  { id: 'upgrades', label: 'Herramientas y Barco', iconKey: 'sail_ship' }
];

const RECIPE_FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'refined', label: 'Refinado' },
  { id: 'gear', label: 'Equipo RPG' },
  { id: 'consumable', label: 'Alquimia' },
  { id: 'luxury', label: 'Lujo' }
];

function initWorkbenchState(ui) {
  if (!ui.workbenchSlots) ui.workbenchSlots = [null, null, null];
  if (!ui.recipeFilter) ui.recipeFilter = 'all';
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

function removeFromBenchSlot(ui, slotIdx) {
  const s = ui.workbenchSlots[slotIdx];
  if (!s) return;
  s.qty--;
  if (s.qty <= 0) ui.workbenchSlots[slotIdx] = null;
  audio.playPlant();
}

function loadRecipeIntoBench(ui, recipe) {
  ui.workbenchSlots = [null, null, null];
  recipe.inputs.slice(0, 3).forEach((inp, idx) => {
    ui.workbenchSlots[idx] = { id: inp.id, qty: inp.qty, required: inp.qty };
  });
  ui.selectedRecipeId = recipe.id;
  audio.playPlant();
}

function renderAlchemyTab(ui, bodyEl) {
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

export function renderCraftModal(ui, titleEl, tabsEl, bodyEl) {
  initWorkbenchState(ui);
  titleEl.textContent = ui.craftTab === 'alchemy' ? 'Alquimia y Pociones' : 'Mesa de Crafteo y Forja';

  for (const t of CRAFT_TABS) {
    const b = document.createElement('button');
    b.className = `tab-btn ${ui.craftTab === t.id ? 'active' : ''}`;
    b.innerHTML = `${iconHTML(t.iconKey, 16)} <span>${t.label}</span>`;
    b.onclick = () => {
      ui.craftTab = t.id;
      ui.renderModal();
    };
    tabsEl.appendChild(b);
  }

  if (ui.craftTab === 'alchemy') {
    renderAlchemyTab(ui, bodyEl);
    return;
  }

  if (ui.craftTab === 'upgrades') {
    renderUpgradesTab(ui, bodyEl);
    return;
  }

  // Evaluate what the current 3 Workbench slots match!
  const matched = crafting.matchWorkbenchSlots(ui.workbenchSlots);
  const activeRecipe = matched ? matched.recipe : null;
  const craftCheck = activeRecipe ? crafting.canCraft(activeRecipe.id) : { ok: false, reason: 'Coloca ingredientes' };
  const ownedGear = activeRecipe ? crafting.isRecipeOwnedGear(activeRecipe) : false;
  const { craftBonusPct } = getPlayerStats();

  const split = document.createElement('div');
  split.className = 'workbench-split';

  // ---- LEFT COLUMN: INTERACTIVE ANVIL WORKBENCH + PLAYER BACKPACK GRID ----
  const leftCol = document.createElement('div');
  leftCol.className = 'forge-table-panel';

  const slotsHtml = ui.workbenchSlots
    .map((slot, idx) => {
      const plus = idx > 0 ? '<span class="bench-plus">+</span>' : '';
      if (!slot) {
        return `${plus}<button class="rpg-slot empty-slot" data-bench-slot="${idx}" title="Slot vacío: toca un material de tu mochila"><span style="font-size:11px;color:var(--text-muted)">Slot ${idx + 1}</span></button>`;
      }
      const item = GameData.itemMap[slot.id];
      const owned = state.inventory[slot.id] || 0;
      const lacks = owned < slot.qty;
      return `${plus}<button class="rpg-slot rarity-${item?.rarity || 'common'}" data-bench-slot="${idx}" title="${item?.name || slot.id} (toca para quitar)">
        ${iconHTML(item?.iconKey || 'roble', 36)}
        <span class="slot-qty ${lacks ? 'missing-qty' : ''}">${lacks ? `${owned}/${slot.qty}` : `×${slot.qty}`}</span>
      </button>`;
    })
    .join('');

  let outputSlotHtml = `<div class="rpg-slot empty-slot bench-output-slot"><span style="font-size:11px;color:var(--text-muted)">Resultado</span></div>`;
  let resultInfoHtml = `<div class="card-sub">Toca materiales de tu mochila para experimentar en los 3 huecos, o elige una receta del Libro para cargarla al instante.</div>`;
  let forgeBtnHtml = `<button class="btn btn-gold" disabled>Forjar</button>`;

  if (activeRecipe) {
    const canForgeNow = craftCheck.ok && matched.enoughQty && !ownedGear;
    outputSlotHtml = `
      <div class="rpg-slot bench-output-slot rarity-${activeRecipe.rarity || 'common'} ${canForgeNow ? 'ready-glow' : ''}">
        ${iconHTML(activeRecipe.iconKey, 44)}
        ${activeRecipe.output.qty > 1 ? `<span class="slot-qty">×${activeRecipe.output.qty}</span>` : ''}
      </div>
    `;
    const effGold = crafting.getEffectiveGoldCost(activeRecipe);
    const goldTag = effGold > 0
      ? `<span class="inline-price">${iconHTML('gold_coin', 14)} ${effGold}</span>`
      : '<span class="tag tag-up">Sin costo en oro</span>';

    resultInfoHtml = `
      <div>
        <div class="card-title">${activeRecipe.name} <span class="tag tag-tier">+${activeRecipe.xp} XP</span> ${goldTag}</div>
        <div class="card-sub">${activeRecipe.desc}</div>
      </div>
    `;

    if (ownedGear) {
      forgeBtnHtml = `<span class="tag tag-up">Ya forjado</span>`;
    } else if (!matched.enoughQty) {
      forgeBtnHtml = `<button class="btn btn-gold" disabled>Falta cantidad</button>`;
    } else {
      forgeBtnHtml = `<button class="btn btn-gold" id="btn-forge-execute" ${canForgeNow ? '' : 'disabled'}>${canForgeNow ? 'Forjar ahora' : craftCheck.reason}</button>`;
    }
  }

  // Player inventory slots for tapping ingredients straight into the Workbench!
  const invEntries = Object.entries(state.inventory).filter(([, q]) => q > 0);
  const bagSlotsHtml = invEntries.length === 0
    ? '<div class="card-sub" style="grid-column:1/-1;padding:6px">Tu mochila está vacía. Tala, pica o caza para reunir materiales.</div>'
    : invEntries
        .map(([id, qty]) => {
          const item = GameData.itemMap[id];
          if (!item) return '';
          const placed = getPlacedQty(ui.workbenchSlots, id);
          return `
            <button class="rpg-slot rarity-${item.rarity || 'common'} ${placed > 0 ? 'selected' : ''}" data-bag-item="${id}" title="${item.name} — Toca para poner en la mesa">
              ${iconHTML(item.iconKey, 34)}
              <span class="slot-qty">×${qty}</span>
              ${placed > 0 ? `<span class="slot-badge-top" style="color:#7ee2aa">+${placed}</span>` : ''}
            </button>
          `;
        })
        .join('');

  leftCol.innerHTML = `
    <div class="section-heading">
      <span>Yunque Interactivo ${craftBonusPct > 0 ? `(+${craftBonusPct}% XP)` : ''} · Mesa Nv.${crafting.getEffectiveWorkbenchLevel()}</span>
      <button class="btn btn-ghost btn-sm" id="btn-bench-clear">Limpiar Mesa</button>
    </div>
    <div class="forge-bench-row">
      <div class="bench-slots-group">${slotsHtml}</div>
      <span class="bench-arrow">⟶</span>
      ${outputSlotHtml}
    </div>
    <div class="bench-result-box">
      <div style="flex:1;min-width:160px">${resultInfoHtml}</div>
      <div style="display:flex;gap:6px;align-items:center">${forgeBtnHtml}</div>
    </div>
    <div class="section-heading">
      <span>Tu Mochila · Toca para añadir</span>
      <span style="font-size:10px;color:var(--text-muted)">${invEntries.length} tipos</span>
    </div>
    <div class="slot-grid">${bagSlotsHtml}</div>
  `;

  // ---- RIGHT COLUMN: MINECRAFT-STYLE RECIPE BOOK ----
  const rightCol = document.createElement('div');
  rightCol.className = 'recipe-book-panel';

  const filterHtml = RECIPE_FILTERS.map(
    (f) => `<button class="tab-btn ${ui.recipeFilter === f.id ? 'active' : ''}" style="padding:4px 8px;font-size:11px" data-rfilter="${f.id}">${f.label}</button>`
  ).join('');

  const curBenchLv = crafting.getEffectiveWorkbenchLevel();
  const filteredRecipes = GameData.recipes.filter((r) => ui.recipeFilter === 'all' || r.category === ui.recipeFilter);
  const recipesHtml = filteredRecipes
    .map((r) => {
      const check = crafting.canCraft(r.id);
      const isOwned = crafting.isRecipeOwnedGear(r);
      const active = activeRecipe && activeRecipe.id === r.id;
      const effGold = crafting.getEffectiveGoldCost(r);
      const needsBench = r.reqWorkbench && curBenchLv < r.reqWorkbench;
      const matsMini = r.inputs
        .map((inp) => {
          const it = GameData.itemMap[inp.id];
          const ok = (state.inventory[inp.id] || 0) >= inp.qty;
          return `<span class="mat-chip ${ok ? 'ok' : 'missing'}" style="padding:1px 5px;font-size:10px">${iconHTML(it?.iconKey || 'roble', 13)} ${inp.qty}</span>`;
        })
        .join('');
      const goldMini = effGold > 0
        ? `<span class="mat-chip ${state.gold >= effGold ? 'ok' : 'missing'}" style="padding:1px 5px;font-size:10px">${iconHTML('gold_coin', 13)} ${effGold}</span>`
        : '';

      return `
        <button class="recipe-row ${active ? 'active-recipe' : ''} ${check.ok ? 'craftable-row' : ''}" data-load-recipe="${r.id}">
          <div class="rpg-slot rarity-${r.rarity || 'common'}" style="width:44px;height:44px;pointer-events:none">
            ${iconHTML(r.iconKey, 30)}
          </div>
          <div style="flex:1;min-width:0">
            <div class="card-title" style="font-size:12.5px">
              ${r.name}
              ${isOwned ? '<span class="tag tag-up">Forjado</span>' : needsBench ? `<span class="tag tag-down">Mesa Nv.${r.reqWorkbench}</span>` : check.ok ? '<span class="tag tag-gold">Listo</span>' : ''}
            </div>
            <div class="mat-list" style="margin-top:3px">${matsMini}${goldMini}</div>
          </div>
        </button>
      `;
    })
    .join('');

  rightCol.innerHTML = `
    <div class="section-heading"><span>Libro de Recetas</span><span>${filteredRecipes.length}</span></div>
    <div style="display:flex;gap:4px;flex-wrap:wrap">${filterHtml}</div>
    <div style="display:flex;flex-direction:column;gap:6px">${recipesHtml}</div>
  `;

  split.appendChild(leftCol);
  split.appendChild(rightCol);
  bodyEl.appendChild(split);

  // Wire events
  leftCol.querySelector('#btn-bench-clear').onclick = () => {
    ui.workbenchSlots = [null, null, null];
    ui.selectedRecipeId = null;
    ui.renderModal();
  };

  leftCol.querySelectorAll('[data-bag-item]').forEach((btn) => {
    btn.onclick = () => {
      addItemToBench(ui, btn.dataset.bagItem);
      ui.renderModal();
    };
  });

  leftCol.querySelectorAll('[data-bench-slot]').forEach((btn) => {
    btn.onclick = () => {
      removeFromBenchSlot(ui, Number(btn.dataset.benchSlot));
      ui.renderModal();
    };
  });

  const forgeExec = leftCol.querySelector('#btn-forge-execute');
  if (forgeExec && activeRecipe) {
    forgeExec.onclick = () => {
      const res = crafting.craft(activeRecipe.id);
      if (res.ok) {
        ui.toast(res.message);
        // Keep recipe loaded if player can craft another; otherwise clear empty slots
        if (!crafting.canCraft(activeRecipe.id).ok) {
          ui.workbenchSlots = [null, null, null];
        }
        ui.refreshHUD();
        ui.renderModal();
      } else {
        ui.toast(res.reason);
      }
    };
  }

  rightCol.querySelectorAll('[data-rfilter]').forEach((btn) => {
    btn.onclick = () => {
      ui.recipeFilter = btn.dataset.rfilter;
      ui.renderModal();
    };
  });

  rightCol.querySelectorAll('[data-load-recipe]').forEach((btn) => {
    btn.onclick = () => {
      const r = GameData.recipeMap[btn.dataset.loadRecipe];
      if (r) {
        loadRecipeIntoBench(ui, r);
        ui.renderModal();
      }
    };
  });
}

function renderUpgradesTab(ui, bodyEl) {
  const sec1 = document.createElement('div');
  sec1.className = 'section-heading';
  sec1.textContent = 'Herramientas de Recolección';
  bodyEl.appendChild(sec1);

  for (const [key, toolDef] of Object.entries(GameData.tools)) {
    const curLv = state.tools[key];
    const curTier = toolDef.tiers[curLv - 1];
    const nextTier = toolDef.tiers[curLv];

    let matsHtml = '';
    let actionHtml = '<span class="tag tag-up">MÁXIMO</span>';
    if (nextTier) {
      const reqItem = GameData.itemMap[nextTier.reqItem];
      const have = state.inventory[nextTier.reqItem] || 0;
      const canAfford = state.gold >= nextTier.cost && have >= nextTier.reqQty;
      matsHtml = `<div class="mat-list">
        <span class="mat-chip ${state.gold >= nextTier.cost ? 'ok' : 'missing'}">${iconHTML('gold_coin', 14)} ${nextTier.cost}</span>
        <span class="mat-chip ${have >= nextTier.reqQty ? 'ok' : 'missing'}">${iconHTML(reqItem?.iconKey || 'roble', 14)} ${reqItem?.name}: ${have}/${nextTier.reqQty}</span>
      </div>`;
      actionHtml = `<button class="btn btn-gold" data-up-tool="${key}" ${canAfford ? '' : 'disabled'}>Mejorar Nv.${nextTier.level}</button>`;
    }

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${iconHTML(toolDef.iconKey, 34)}</div>
        <div>
          <div class="card-title">${curTier.title} <span class="tag tag-tier">Nv.${curLv}</span></div>
          <div class="card-sub">${toolDef.name} · Poder de extracción: <strong>${curTier.power}</strong></div>
          ${matsHtml}
        </div>
      </div>
      <div class="card-actions">${actionHtml}</div>
    `;
    bodyEl.appendChild(card);
  }

  const sec2 = document.createElement('div');
  sec2.className = 'section-heading';
  sec2.textContent = 'Astillero Naval';
  bodyEl.appendChild(sec2);

  const shipSections = [
    { key: 'hull', iconKey: 'sail_ship', label: 'Casco de la Nave (Capacidad de Bodega)' },
    { key: 'sails', iconKey: 'sail_ship', label: 'Velamen (Velocidad y Menor Costo de Viaje)' }
  ];

  for (const sec of shipSections) {
    const tiers = GameData.shipUpgrades[sec.key];
    const curLv = state.ship[sec.key];
    const cur = tiers[curLv - 1];
    const next = tiers[curLv];

    let matsHtml = '';
    let actionHtml = '<span class="tag tag-up">MÁXIMO</span>';
    if (next) {
      const reqItem = GameData.itemMap[next.reqItem];
      const have = state.inventory[next.reqItem] || 0;
      const canAfford = state.gold >= next.cost && have >= next.reqQty;
      matsHtml = `<div class="mat-list">
        <span class="mat-chip ${state.gold >= next.cost ? 'ok' : 'missing'}">${iconHTML('gold_coin', 14)} ${next.cost}</span>
        <span class="mat-chip ${have >= next.reqQty ? 'ok' : 'missing'}">${iconHTML(reqItem?.iconKey || 'roble', 14)} ${reqItem?.name}: ${have}/${next.reqQty}</span>
      </div>`;
      actionHtml = `<button class="btn btn-primary" data-up-ship="${sec.key}" ${canAfford ? '' : 'disabled'}>Mejorar a ${next.name}</button>`;
    }

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${iconHTML(sec.iconKey, 34)}</div>
        <div>
          <div class="card-title">${cur.name} <span class="tag tag-tier">Nv.${curLv}</span></div>
          <div class="card-sub">${sec.label}</div>
          ${matsHtml}
        </div>
      </div>
      <div class="card-actions">${actionHtml}</div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-up-tool]').forEach((b) => {
    b.onclick = () => {
      const res = crafting.upgradeTool(b.dataset.upTool);
      if (res.ok) {
        ui.toast(`Herramienta mejorada: ${res.title}`);
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });

  bodyEl.querySelectorAll('[data-up-ship]').forEach((b) => {
    b.onclick = () => {
      const res = crafting.upgradeShip(b.dataset.upShip);
      if (res.ok) {
        ui.toast(`Barco mejorado: ${res.name}`);
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });
}
