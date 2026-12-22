import { GameData, state, getPlayerStats } from '../core/state.js';
import { crafting } from '../systems/crafting.js';

const CRAFT_TABS = [
  { id: 'refined', label: '🧱 Refinado' },
  { id: 'gear', label: '⚔️ Armas y Armaduras' },
  { id: 'consumable', label: '🧪 Alquimia' },
  { id: 'luxury', label: '🏺 Lujo Mercantil' },
  { id: 'upgrades', label: '⛵ Herramientas y Barco' }
];

function renderMatChips(inputs, goldCost = 0) {
  const chips = [];
  if (goldCost > 0) {
    const ok = state.gold >= goldCost;
    chips.push(`<span class="mat-chip ${ok ? 'ok' : 'missing'}">🪙 ${goldCost}g</span>`);
  }
  for (const inp of inputs) {
    const item = GameData.itemMap[inp.id];
    const have = state.inventory[inp.id] || 0;
    const ok = have >= inp.qty;
    chips.push(`<span class="mat-chip ${ok ? 'ok' : 'missing'}">${item?.icon || ''} ${item?.name || inp.id}: ${have}/${inp.qty}</span>`);
  }
  return `<div class="mat-list">${chips.join('')}</div>`;
}

export function renderCraftModal(ui, titleEl, tabsEl, bodyEl) {
  titleEl.textContent = '⚒️ Mesa de Crafteo y Forja';

  for (const t of CRAFT_TABS) {
    const b = document.createElement('button');
    b.className = `tab-btn ${ui.craftTab === t.id ? 'active' : ''}`;
    b.textContent = t.label;
    b.onclick = () => {
      ui.craftTab = t.id;
      ui.renderModal();
    };
    tabsEl.appendChild(b);
  }

  const { craftBonusPct } = getPlayerStats();
  const intro = document.createElement('div');
  intro.className = 'card highlight-card';
  intro.innerHTML = `
    <div>
      <div class="card-title">🔥 Taller del Artesano</div>
      <div class="card-sub">Refina materiales, forja equipo hoplita o crea mercancías de lujo para multiplicar tus ganancias.${craftBonusPct > 0 ? ` <strong>(+${craftBonusPct}% XP por tus Forjas construidas)</strong>` : ''}</div>
    </div>
    <span class="tag tag-gold">🪙 ${state.gold}</span>
  `;
  bodyEl.appendChild(intro);

  if (ui.craftTab === 'upgrades') {
    renderUpgradesTab(ui, bodyEl);
    return;
  }

  const list = GameData.recipes.filter((r) => r.category === ui.craftTab);
  for (const r of list) {
    const ownedGear = crafting.isRecipeOwnedGear(r);
    const check = crafting.canCraft(r.id);

    let actionHtml = '';
    if (ownedGear) {
      actionHtml = `<span class="tag tag-up">✓ Forjado</span>`;
    } else {
      actionHtml = `<button class="btn btn-gold" data-craft="${r.id}" ${check.ok ? '' : 'disabled'}>${check.ok ? '⚒️ Craftear' : check.reason}</button>`;
    }

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${r.icon}</div>
        <div>
          <div class="card-title">${r.name} <span class="tag tag-tier">+${r.xp} XP</span></div>
          <div class="card-sub">${r.desc}</div>
          ${renderMatChips(r.inputs, r.goldCost)}
        </div>
      </div>
      <div class="card-actions">${actionHtml}</div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-craft]').forEach((b) => {
    b.onclick = () => {
      const res = crafting.craft(b.dataset.craft);
      if (res.ok) {
        ui.toast(res.message);
        ui.refreshHUD();
        ui.renderModal();
      } else {
        ui.toast(`❌ ${res.reason}`);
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
      const canAfford = state.gold >= nextTier.cost && (state.inventory[nextTier.reqItem] || 0) >= nextTier.reqQty;
      matsHtml = renderMatChips([{ id: nextTier.reqItem, qty: nextTier.reqQty }], nextTier.cost);
      actionHtml = `<button class="btn btn-gold" data-up-tool="${key}" ${canAfford ? '' : 'disabled'}>Mejorar Nv.${nextTier.level}</button>`;
    }

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${toolDef.icon}</div>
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
    { key: 'hull', icon: '🚢', label: 'Casco de la Nave (Capacidad de Carga)' },
    { key: 'sails', icon: '⛵', label: 'Velamen (Velocidad y Menor Costo de Viaje)' }
  ];

  for (const sec of shipSections) {
    const tiers = GameData.shipUpgrades[sec.key];
    const curLv = state.ship[sec.key];
    const cur = tiers[curLv - 1];
    const next = tiers[curLv];

    let matsHtml = '';
    let actionHtml = '<span class="tag tag-up">MÁXIMO</span>';
    if (next) {
      const canAfford = state.gold >= next.cost && (state.inventory[next.reqItem] || 0) >= next.reqQty;
      matsHtml = renderMatChips([{ id: next.reqItem, qty: next.reqQty }], next.cost);
      actionHtml = `<button class="btn btn-primary" data-up-ship="${sec.key}" ${canAfford ? '' : 'disabled'}>Mejorar a ${next.name}</button>`;
    }

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${sec.icon}</div>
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
        ui.toast(`⚒️ ¡Mejoraste a ${res.title}!`);
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });

  bodyEl.querySelectorAll('[data-up-ship]').forEach((b) => {
    b.onclick = () => {
      const res = crafting.upgradeShip(b.dataset.upShip);
      if (res.ok) {
        ui.toast(`⛵ ¡Barco mejorado: ${res.name}!`);
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });
}
