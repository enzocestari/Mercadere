import {
  GameData,
  state,
  getPlayerStats,
  getCargoUsed,
  getMaxCargo,
  getRankTitle,
  allocateAttribute,
  useConsumable,
  saveGame
} from '../core/state.js';
import { economy } from '../systems/economy.js';
import { crafting } from '../systems/crafting.js';
import { audio } from '../core/audio.js';
import { iconHTML } from './icons.js';

export function renderCharacterModal(ui, titleEl, tabsEl, bodyEl) {
  titleEl.textContent = `Héroe y Mochila (${getCargoUsed()}/${getMaxCargo()})`;

  const tabs = [
    { id: 'hero', label: `Héroe y Equipo ${state.attrPoints > 0 ? `(+${state.attrPoints})` : ''}`, iconKey: 'hero_shield' },
    { id: 'armory', label: 'Armería', iconKey: 'hoja_acero' }
  ];

  for (const t of tabs) {
    const b = document.createElement('button');
    b.className = `tab-btn ${ui.charTab === t.id ? 'active' : ''}`;
    b.innerHTML = `${iconHTML(t.iconKey, 16)} <span>${t.label}</span>`;
    b.onclick = () => {
      ui.charTab = t.id;
      ui.renderModal();
    };
    tabsEl.appendChild(b);
  }

  if (ui.charTab === 'armory') {
    renderArmoryTab(ui, bodyEl);
    return;
  }

  const stats = getPlayerStats();
  const invEntries = Object.entries(state.inventory).filter(([, q]) => q > 0);
  if (!ui.selectedBagItemId || !state.inventory[ui.selectedBagItemId]) {
    ui.selectedBagItemId = invEntries[0]?.[0] || null;
  }

  const split = document.createElement('div');
  split.className = 'paperdoll-split';

  // ---- LEFT COLUMN: HERO PAPER-DOLL EQUIPMENT & ATTRIBUTES ----
  const leftCol = document.createElement('div');
  leftCol.style.display = 'flex';
  leftCol.style.flexDirection = 'column';
  leftCol.style.gap = '10px';

  leftCol.innerHTML = `
    <div class="stat-panel">
      <div class="section-heading">
        <span>${getRankTitle()} · Nv.${state.level}</span>
        <span class="tag tag-gold">XP ${state.xp}/${state.level * 120}</span>
      </div>
      <div class="equip-pedestal">
        <div class="equip-slot-card rarity-${stats.weapon.rarity || 'common'}">
          <small>Arma</small>
          ${iconHTML(stats.weapon.iconKey, 36)}
          <strong>${stats.weapon.name}</strong>
        </div>
        <div class="equip-slot-card rarity-${stats.armor.rarity || 'common'}">
          <small>Armadura</small>
          ${iconHTML(stats.armor.iconKey, 36)}
          <strong>${stats.armor.name}</strong>
        </div>
        <div class="equip-slot-card rarity-${stats.amulet.rarity || 'common'}">
          <small>Reliquia</small>
          ${iconHTML(stats.amulet.iconKey, 36)}
          <strong>${stats.amulet.name}</strong>
        </div>
      </div>

      <div class="stat-line"><span>Vida Máxima</span><strong>${Math.round(state.hp)} / ${stats.maxHp}</strong></div>
      <div class="stat-line"><span>Energía Máxima</span><strong>${Math.round(state.energy)} / ${stats.maxEnergy}</strong></div>
      <div class="stat-line"><span>Ataque (ATK) · Crítico</span><strong>${stats.atk} · ${Math.round(stats.critChance * 100)}%</strong></div>
      <div class="stat-line"><span>Defensa (DEF)</span><strong>${stats.def}</strong></div>
      <div class="stat-line"><span>Bono de Comercio</span><strong>+${Math.round((stats.tradeBonus - 1) * 100)}%</strong></div>
    </div>

    <div class="stat-panel">
      <div class="section-heading">
        <span>Maestrías del Héroe</span>
        ${state.attrPoints > 0 ? `<span class="tag tag-up">${state.attrPoints} pts disponibles</span>` : ''}
      </div>
      <div class="stat-line">
        <div><strong>Fuerza (${state.attributes.str})</strong><div class="card-sub">+4 ATK · +1.5% Crítico</div></div>
        <button class="btn btn-gold btn-sm" data-attr="str" ${state.attrPoints > 0 ? '' : 'disabled'}>+1</button>
      </div>
      <div class="stat-line">
        <div><strong>Vitalidad (${state.attributes.vit})</strong><div class="card-sub">+18 HP Máx · +2 DEF</div></div>
        <button class="btn btn-gold btn-sm" data-attr="vit" ${state.attrPoints > 0 ? '' : 'disabled'}>+1</button>
      </div>
      <div class="stat-line">
        <div><strong>Comercio (${state.attributes.trade})</strong><div class="card-sub">+4% precio venta · +12 Energía</div></div>
        <button class="btn btn-gold btn-sm" data-attr="trade" ${state.attrPoints > 0 ? '' : 'disabled'}>+1</button>
      </div>
    </div>
  `;

  // ---- RIGHT COLUMN: RECESSED RPG GRID BACKPACK + ITEM INSPECTOR ----
  const rightCol = document.createElement('div');
  rightCol.className = 'stat-panel';

  const bagGridHtml = invEntries.length === 0
    ? '<div class="card-sub" style="grid-column:1/-1;padding:6px">Tu bodega está vacía.</div>'
    : invEntries
        .map(([id, qty]) => {
          const item = GameData.itemMap[id];
          if (!item) return '';
          const sel = ui.selectedBagItemId === id;
          const activeSeed = state.activeSeedId === id;
          return `
            <button class="rpg-slot rarity-${item.rarity || 'common'} ${sel ? 'selected' : ''}" data-sel-bag="${id}" title="${item.name}">
              ${activeSeed ? '<span class="slot-badge-top" style="color:#7ee2aa">ACT</span>' : ''}
              ${iconHTML(item.iconKey, 36)}
              <span class="slot-qty">×${qty}</span>
            </button>
          `;
        })
        .join('');

  let inspectorHtml = '<div class="card-sub">Selecciona un objeto de tu mochila para ver detalles, usarlo o consultar su mejor puerto de venta.</div>';
  const selItem = ui.selectedBagItemId ? GameData.itemMap[ui.selectedBagItemId] : null;
  if (selItem) {
    const qty = state.inventory[selItem.id] || 0;
    const here = economy.getSellPrice(state.currentIslandId, selItem.id);
    const best = economy.getBestIslandFor(selItem.id);
    const isConsumable = selItem.category === 'consumable';
    const isSeed = selItem.category === 'seed';
    const isActiveSeed = state.activeSeedId === selItem.id;

    inspectorHtml = `
      <div class="inspector-hero">
        <div class="inspector-icon-pedestal rarity-${selItem.rarity || 'common'}">${iconHTML(selItem.iconKey, 42)}</div>
        <div style="flex:1;min-width:0">
          <div class="card-title">${selItem.name} <span class="tag tag-gold">×${qty}</span></div>
          <div class="card-sub">${selItem.desc || ''}</div>
          <div class="card-sub">Valor aquí: <strong>${here}</strong> · Mejor puerto: <strong>${best.island.name} (${best.price})</strong></div>
        </div>
      </div>
      <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;align-items:center;justify-content:space-between">
        <span class="inline-price">Valor lote: ${iconHTML('gold_coin', 15)} ${here * qty}</span>
        <div style="display:flex;gap:6px">
          ${isConsumable ? `<button class="btn btn-success btn-sm" id="btn-bag-use">Consumir ahora</button>` : ''}
          ${isSeed && !isActiveSeed ? `<button class="btn btn-primary btn-sm" id="btn-bag-seed">Equipar semilla</button>` : ''}
        </div>
      </div>
    `;
  }

  rightCol.innerHTML = `
    <div class="section-heading">
      <span>Mochila y Bodega</span>
      <span class="tag tag-aegean">${getCargoUsed()}/${getMaxCargo()}</span>
    </div>
    <div class="slot-grid">${bagGridHtml}</div>
    <div class="inspector-panel" style="padding:11px">${inspectorHtml}</div>
  `;

  split.appendChild(leftCol);
  split.appendChild(rightCol);
  bodyEl.appendChild(split);

  leftCol.querySelectorAll('[data-attr]').forEach((btn) => {
    btn.onclick = () => {
      if (allocateAttribute(btn.dataset.attr)) {
        audio.playUpgrade();
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });

  rightCol.querySelectorAll('[data-sel-bag]').forEach((btn) => {
    btn.onclick = () => {
      ui.selectedBagItemId = btn.dataset.selBag;
      ui.renderModal();
    };
  });

  const useBtn = rightCol.querySelector('#btn-bag-use');
  if (useBtn && selItem) {
    useBtn.onclick = () => {
      const res = useConsumable(selItem.id);
      if (res) {
        audio.playPotion();
        ui.toast(`${res.item.name}: +${res.hpGained} HP · +${res.enGained} Energía`);
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  }

  const seedBtn = rightCol.querySelector('#btn-bag-seed');
  if (seedBtn && selItem) {
    seedBtn.onclick = () => {
      state.activeSeedId = selItem.id;
      audio.playPlant();
      ui.toast(`Semilla equipada: ${selItem.name}`);
      saveGame();
      ui.renderModal();
    };
  }
}

function renderArmoryTab(ui, bodyEl) {
  const sections = [
    {
      heading: 'Armas Desbloqueadas (forja nuevas en Mesa de Crafteo)',
      list: state.unlockedWeapons,
      map: GameData.weapons,
      eqKey: 'weapon',
      attr: 'data-eq-w',
      statLine: (x) => `+${x.atk} ATK · ${Math.round(x.crit * 100)}% Crítico · ${x.desc}`
    },
    {
      heading: 'Armaduras Desbloqueadas',
      list: state.unlockedArmors,
      map: GameData.armors,
      eqKey: 'armor',
      attr: 'data-eq-a',
      statLine: (x) => `+${x.def} DEF · +${x.bonusHp} HP Máx · ${x.desc}`
    },
    {
      heading: 'Reliquias y Amuletos Desbloqueados',
      list: state.unlockedAmulets,
      map: GameData.amulets,
      eqKey: 'amulet',
      attr: 'data-eq-am',
      statLine: (x) => x.desc
    }
  ];

  for (const sec of sections) {
    const h = document.createElement('div');
    h.className = 'section-heading';
    h.textContent = sec.heading;
    bodyEl.appendChild(h);

    for (const id of sec.list) {
      const item = sec.map[id];
      if (!item) continue;
      const eq = state.equipment[sec.eqKey] === id;
      const card = document.createElement('div');
      card.className = `card ${eq ? 'highlight-card' : ''}`;
      card.innerHTML = `
        <div class="card-info">
          <div class="card-ico rarity-${item.rarity || 'common'}">${iconHTML(item.iconKey, 34)}</div>
          <div>
            <div class="card-title">${item.name} ${eq ? '<span class="tag tag-up">EQUIPADO</span>' : ''}</div>
            <div class="card-sub">${sec.statLine(item)}</div>
          </div>
        </div>
        <div class="card-actions">
          ${eq ? '' : `<button class="btn btn-primary btn-sm" ${sec.attr}="${id}">Equipar</button>`}
        </div>
      `;
      bodyEl.appendChild(card);
    }
  }

  bodyEl.querySelectorAll('[data-eq-w]').forEach((b) => {
    b.onclick = () => { crafting.equipWeapon(b.dataset.eqW); ui.refreshHUD(); ui.renderModal(); };
  });
  bodyEl.querySelectorAll('[data-eq-a]').forEach((b) => {
    b.onclick = () => { crafting.equipArmor(b.dataset.eqA); ui.refreshHUD(); ui.renderModal(); };
  });
  bodyEl.querySelectorAll('[data-eq-am]').forEach((b) => {
    b.onclick = () => { crafting.equipAmulet(b.dataset.eqAm); ui.refreshHUD(); ui.renderModal(); };
  });
}
