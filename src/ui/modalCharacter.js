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

export function renderCharacterModal(ui, titleEl, tabsEl, bodyEl) {
  titleEl.textContent = `🛡️ Héroe y Bodega (${getCargoUsed()}/${getMaxCargo()})`;

  const tabs = [
    { id: 'hero', label: `⚔️ Héroe ${state.attrPoints > 0 ? `(+${state.attrPoints})` : ''}` },
    { id: 'cargo', label: `🎒 Inventario (${getCargoUsed()}/${getMaxCargo()})` }
  ];

  for (const t of tabs) {
    const b = document.createElement('button');
    b.className = `tab-btn ${ui.charTab === t.id ? 'active' : ''}`;
    b.textContent = t.label;
    b.onclick = () => {
      ui.charTab = t.id;
      ui.renderModal();
    };
    tabsEl.appendChild(b);
  }

  if (ui.charTab === 'cargo') {
    renderCargoTab(ui, bodyEl);
    return;
  }

  const stats = getPlayerStats();

  // Top hero overview grid
  const grid = document.createElement('div');
  grid.className = 'rpg-grid';
  grid.innerHTML = `
    <div class="stat-panel">
      <div class="section-heading">👑 ${getRankTitle()} · Nv.${state.level}</div>
      <div class="stat-line"><span>❤️ Vida Máxima</span><strong>${Math.round(state.hp)} / ${stats.maxHp}</strong></div>
      <div class="stat-line"><span>⚡ Energía Máxima</span><strong>${Math.round(state.energy)} / ${stats.maxEnergy}</strong></div>
      <div class="stat-line"><span>⚔️ Ataque (ATK)</span><strong>${stats.atk}</strong></div>
      <div class="stat-line"><span>🛡️ Defensa (DEF)</span><strong>${stats.def}</strong></div>
      <div class="stat-line"><span>💥 Prob. Crítico</span><strong>${Math.round(stats.critChance * 100)}%</strong></div>
      <div class="stat-line"><span>⚖️ Bono Venta Mercantil</span><strong>+${Math.round((stats.tradeBonus - 1) * 100)}%</strong></div>
      <div class="stat-line"><span>✨ Experiencia</span><strong>${state.xp} / ${state.level * 120}</strong></div>
    </div>

    <div class="stat-panel">
      <div class="section-heading">📜 Maestrías ${state.attrPoints > 0 ? `<span class="tag tag-up">${state.attrPoints} pts</span>` : ''}</div>
      <div class="stat-line">
        <div>
          <strong>Fuerza (${state.attributes.str})</strong>
          <div class="card-sub">+4 ATK y +1.5% Crítico por punto</div>
        </div>
        <button class="btn btn-gold btn-sm" data-attr="str" ${state.attrPoints > 0 ? '' : 'disabled'}>+1</button>
      </div>
      <div class="stat-line">
        <div>
          <strong>Vitalidad (${state.attributes.vit})</strong>
          <div class="card-sub">+18 HP Máx y +2 DEF por punto</div>
        </div>
        <button class="btn btn-gold btn-sm" data-attr="vit" ${state.attrPoints > 0 ? '' : 'disabled'}>+1</button>
      </div>
      <div class="stat-line">
        <div>
          <strong>Comercio (${state.attributes.trade})</strong>
          <div class="card-sub">+4% precio de venta y +12 Energía</div>
        </div>
        <button class="btn btn-gold btn-sm" data-attr="trade" ${state.attrPoints > 0 ? '' : 'disabled'}>+1</button>
      </div>
      <div class="card-sub" style="margin-top:4px">Gana puntos de maestría subiendo de nivel al cazar monstruos, craftear y construir.</div>
    </div>
  `;
  bodyEl.appendChild(grid);

  grid.querySelectorAll('[data-attr]').forEach((btn) => {
    btn.onclick = () => {
      if (allocateAttribute(btn.dataset.attr)) {
        audio.playUpgrade();
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });

  // Equipment switching (Weapons & Armors)
  const wHead = document.createElement('div');
  wHead.className = 'section-heading';
  wHead.textContent = 'Armas Desbloqueadas (Forja más en ⚒️ Crafteo)';
  bodyEl.appendChild(wHead);

  for (const wId of state.unlockedWeapons) {
    const w = GameData.weapons[wId];
    if (!w) continue;
    const eq = state.equipment.weapon === wId;
    const card = document.createElement('div');
    card.className = `card ${eq ? 'highlight-card' : ''}`;
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${w.icon}</div>
        <div>
          <div class="card-title">${w.name} ${eq ? '<span class="tag tag-up">EQUIPADA</span>' : ''}</div>
          <div class="card-sub">+${w.atk} ATK · ${Math.round(w.crit * 100)}% Crítico · ${w.desc}</div>
        </div>
      </div>
      <div class="card-actions">
        ${eq ? '' : `<button class="btn btn-primary btn-sm" data-eq-w="${wId}">Equipar</button>`}
      </div>
    `;
    bodyEl.appendChild(card);
  }

  const aHead = document.createElement('div');
  aHead.className = 'section-heading';
  aHead.textContent = 'Armaduras Desbloqueadas';
  bodyEl.appendChild(aHead);

  for (const aId of state.unlockedArmors) {
    const a = GameData.armors[aId];
    if (!a) continue;
    const eq = state.equipment.armor === aId;
    const card = document.createElement('div');
    card.className = `card ${eq ? 'highlight-card' : ''}`;
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${a.icon}</div>
        <div>
          <div class="card-title">${a.name} ${eq ? '<span class="tag tag-up">EQUIPADA</span>' : ''}</div>
          <div class="card-sub">+${a.def} DEF · +${a.bonusHp} HP Máx · ${a.desc}</div>
        </div>
      </div>
      <div class="card-actions">
        ${eq ? '' : `<button class="btn btn-primary btn-sm" data-eq-a="${aId}">Equipar</button>`}
      </div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-eq-w]').forEach((b) => {
    b.onclick = () => {
      crafting.equipWeapon(b.dataset.eqW);
      ui.refreshHUD();
      ui.renderModal();
    };
  });

  bodyEl.querySelectorAll('[data-eq-a]').forEach((b) => {
    b.onclick = () => {
      crafting.equipArmor(b.dataset.eqA);
      ui.refreshHUD();
      ui.renderModal();
    };
  });
}

function renderCargoTab(ui, bodyEl) {
  const entries = Object.entries(state.inventory).filter(([, q]) => q > 0);
  if (entries.length === 0) {
    bodyEl.innerHTML = `<div class="card"><div class="card-sub">Tu bodega está vacía. Recolecta madera, caza criaturas o compra bienes en el mercado.</div></div>`;
    return;
  }

  for (const [itemId, qty] of entries) {
    const item = GameData.itemMap[itemId];
    if (!item) continue;
    const here = economy.getSellPrice(state.currentIslandId, itemId);
    const best = economy.getBestIslandFor(itemId);
    const isSeed = item.category === 'seed';
    const isConsumable = item.category === 'consumable';
    const isActiveSeed = state.activeSeedId === itemId;

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${item.icon}</div>
        <div>
          <div class="card-title">${item.name} × ${qty} ${isActiveSeed ? '<span class="tag tag-up">ACTIVA</span>' : ''}</div>
          <div class="card-sub">Aquí: <strong>${here}g</strong> · Mejor puerto: <strong>${best.island.name} (${best.price}g)</strong></div>
        </div>
      </div>
      <div class="card-actions">
        ${isConsumable ? `<button class="btn btn-success btn-sm" data-consume="${itemId}">Usar</button>` : ''}
        ${isSeed && !isActiveSeed ? `<button class="btn btn-primary btn-sm" data-equip-seed="${itemId}">Usar semilla</button>` : ''}
        <span class="tag tag-gold">${here * qty}g</span>
      </div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-consume]').forEach((b) => {
    b.onclick = () => {
      const res = useConsumable(b.dataset.consume);
      if (res) {
        audio.playPotion();
        ui.toast(`${res.item.icon} +${res.hpGained} HP · +${res.enGained} Energía`);
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });

  bodyEl.querySelectorAll('[data-equip-seed]').forEach((b) => {
    b.onclick = () => {
      state.activeSeedId = b.dataset.equipSeed;
      audio.playPlant();
      ui.toast(`🌱 Semilla equipada: ${GameData.itemMap[state.activeSeedId].name}`);
      saveGame();
      ui.renderModal();
    };
  });
}
