import { GameData, state, getPlayerStats, getGearUpgradeLevel } from '../core/state.js';
import { ALLOY_TIERS, TOOL_BASE_NAMES, evaluateBlacksmithUpgrade } from '../data/upgrades.js';
import { crafting } from '../systems/crafting.js';
import { audio } from '../core/audio.js';
import { iconHTML } from './icons.js';

const ALLOY_CANDIDATE_IDS = new Set([
  'cobre', 'hierro', 'plata', 'oro_mineral', 'rubi', 'mitril',
  'lingote_bronce', 'lingote_hierro', 'lingote_acero', 'lingote_oro', 'lingote_oricalco'
]);

function getOwnedUpgradeables() {
  const list = [];
  for (const [toolKey, lv] of Object.entries(state.tools || {})) {
    if (!lv || lv <= 0) continue;
    const def = GameData.tools[toolKey];
    const tierObj = def?.tiers?.[lv - 1];
    list.push({
      kind: 'tool',
      id: toolKey,
      level: lv,
      name: tierObj?.title || TOOL_BASE_NAMES[toolKey] || toolKey,
      iconKey: def?.iconKey || 'tool_pickaxe',
      statLine: `Poder de recolección: ${lv}`
    });
  }
  for (const wId of state.unlockedWeapons || []) {
    const w = GameData.weapons[wId];
    if (!w) continue;
    const lv = getGearUpgradeLevel('weapon', wId);
    list.push({
      kind: 'weapon',
      id: wId,
      level: lv,
      name: `${w.name}${lv > 1 ? ` +${lv}` : ''}`,
      iconKey: w.iconKey,
      statLine: `ATK +${(w.atk || 0) + (lv - 1) * 5}`
    });
  }
  for (const aId of state.unlockedArmors || []) {
    const a = GameData.armors[aId];
    if (!a) continue;
    const lv = getGearUpgradeLevel('armor', aId);
    list.push({
      kind: 'armor',
      id: aId,
      level: lv,
      name: `${a.name}${lv > 1 ? ` +${lv}` : ''}`,
      iconKey: a.iconKey,
      statLine: `DEF +${(a.def || 0) + (lv - 1) * 3} · HP +${(a.bonusHp || 0) + (lv - 1) * 18}`
    });
  }
  return list;
}

function renderShipUpgradesSubtab(ui, bodyEl) {
  const hullList = GameData.shipUpgrades.hull || [];
  const sailList = GameData.shipUpgrades.sails || [];
  const nextHull = hullList[state.ship.hull];
  const nextSail = sailList[state.ship.sails];

  const makeCard = (title, curName, nextObj, partKey) => {
    const reqItem = nextObj?.reqItem ? GameData.itemMap[nextObj.reqItem] : null;
    const haveMat = nextObj?.reqItem ? (state.inventory[nextObj.reqItem] || 0) : 0;
    const canUp = nextObj && state.gold >= nextObj.cost && (!nextObj.reqItem || haveMat >= nextObj.reqQty);

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${iconHTML('sail_ship', 36)}</div>
        <div>
          <div class="card-title">${title}: ${curName}</div>
          <div class="card-sub">${nextObj ? `Siguiente: <strong>${nextObj.name}</strong>` : 'Nivel máximo alcanzado.'}</div>
          ${nextObj ? `
            <div class="mat-list">
              <span class="mat-chip ${state.gold >= nextObj.cost ? 'ok' : 'missing'}">${iconHTML('gold_coin', 14)} ${nextObj.cost}</span>
              ${reqItem ? `<span class="mat-chip ${haveMat >= nextObj.reqQty ? 'ok' : 'missing'}">${iconHTML(reqItem.iconKey, 14)} ${reqItem.name}: ${haveMat}/${nextObj.reqQty}</span>` : ''}
            </div>` : ''}
        </div>
      </div>
      <div class="card-actions">
        ${nextObj ? `<button class="btn btn-gold" data-ship-up="${partKey}" ${canUp ? '' : 'disabled'}>Mejorar Barco</button>` : '<span class="tag tag-up">Máximo</span>'}
      </div>
    `;
    return card;
  };

  bodyEl.appendChild(makeCard('Casco del Barco', hullList[state.ship.hull - 1]?.name || 'Barca', nextHull, 'hull'));
  bodyEl.appendChild(makeCard('Velamen', sailList[state.ship.sails - 1]?.name || 'Velas', nextSail, 'sails'));

  bodyEl.querySelectorAll('[data-ship-up]').forEach((btn) => {
    btn.onclick = () => {
      const res = crafting.upgradeShip(btn.dataset.shipUp);
      if (res.ok) {
        ui.toast(`Barco mejorado: ${res.name}`);
        ui.refreshHUD();
        ui.renderModal();
      } else {
        ui.toast(res.reason || 'Recursos insuficientes');
      }
    };
  });
}

export function renderBlacksmithModal(ui, titleEl, tabsEl, bodyEl) {
  titleEl.textContent = 'Herrero Damón — Forja de Aleaciones';

  if (!ui.blacksmithTab) ui.blacksmithTab = 'chaos';
  const tabs = [
    { id: 'chaos', label: 'Forja por Aleaciones', iconKey: 'craft_anvil' },
    { id: 'ship', label: 'Astillero (Barco)', iconKey: 'sail_ship' }
  ];
  for (const t of tabs) {
    const b = document.createElement('button');
    b.className = `tab-btn ${ui.blacksmithTab === t.id ? 'active' : ''}`;
    b.innerHTML = `${iconHTML(t.iconKey, 16)} <span>${t.label}</span>`;
    b.onclick = () => {
      ui.blacksmithTab = t.id;
      ui.renderModal();
    };
    tabsEl.appendChild(b);
  }

  if (ui.blacksmithTab === 'ship') {
    renderShipUpgradesSubtab(ui, bodyEl);
    return;
  }

  const ownedObjects = getOwnedUpgradeables();
  if (!ui.bsTarget || !ownedObjects.some((o) => o.kind === ui.bsTarget.kind && o.id === ui.bsTarget.id)) {
    ui.bsTarget = ownedObjects[0] ? { kind: ownedObjects[0].kind, id: ownedObjects[0].id } : null;
  }
  const activeObj = ui.bsTarget
    ? ownedObjects.find((o) => o.kind === ui.bsTarget.kind && o.id === ui.bsTarget.id)
    : null;

  const alloyEntries = Object.entries(state.inventory)
    .filter(([id, qty]) => qty > 0 && ALLOY_CANDIDATE_IDS.has(id));

  if (ui.bsAlloyId && !(state.inventory[ui.bsAlloyId] > 0)) {
    ui.bsAlloyId = null;
  }

  const matItem = ui.bsAlloyId ? GameData.itemMap[ui.bsAlloyId] : null;
  const matOwned = ui.bsAlloyId ? (state.inventory[ui.bsAlloyId] || 0) : 0;

  const evalRes = activeObj
    ? evaluateBlacksmithUpgrade(activeObj.kind, activeObj.id, activeObj.level, ui.bsAlloyId, matOwned)
    : { status: 'no_obj', hint: 'Fabrica primero una herramienta en tu Mesa de Crafteo o selecciona un arma/armadura.' };

  const discPct = getPlayerStats().refugeBonuses?.craftGoldDiscountPct || 0;
  const fee = evalRes.step ? Math.max(0, Math.round(evalRes.step.goldFee * (1 - discPct / 100))) : 0;
  const canForge = evalRes.status === 'ready' && state.gold >= fee;

  // ---- BANNER Y MÁQUINA DE CHAOS (2 RANURAS + RESULTADO) ----
  const forgePanel = document.createElement('div');
  forgePanel.className = 'forge-table-panel';
  forgePanel.style.marginBottom = '10px';

  const slot1Html = activeObj
    ? `<button class="rpg-slot rarity-${ALLOY_TIERS[activeObj.level - 2]?.rarity || 'common'} selected" id="bs-clear-obj" title="${activeObj.name} (Nv.${activeObj.level})">
        ${iconHTML(activeObj.iconKey, 38)}
        <span class="slot-qty">Nv.${activeObj.level}</span>
      </button>`
    : `<div class="rpg-slot empty-slot"><span style="font-size:10px;color:var(--text-muted)">Ranura 1<br/>Objeto</span></div>`;

  const slot2Html = matItem
    ? `<button class="rpg-slot rarity-${matItem.rarity || 'common'} selected" id="bs-clear-mat" title="${matItem.name} (Toca para quitar)">
        ${iconHTML(matItem.iconKey, 38)}
        <span class="slot-qty">×${matOwned}</span>
      </button>`
    : `<div class="rpg-slot empty-slot"><span style="font-size:10px;color:var(--text-muted)">Ranura 2<br/>Aleación</span></div>`;

  const previewHtml = evalRes.status === 'ready' && activeObj
    ? `<div class="rpg-slot bench-output-slot rarity-${evalRes.step.rarity} ready-glow">
        ${iconHTML(activeObj.iconKey, 42)}
        <span class="slot-qty" style="color:#7ee2aa">Nv.${evalRes.step.toLevel}</span>
      </div>`
    : `<div class="rpg-slot empty-slot bench-output-slot"><span style="font-size:10px;color:var(--text-muted)">Evolución</span></div>`;

  let detailHtml = `<div class="card-sub">${evalRes.hint}</div>`;
  if (evalRes.status === 'ready' && activeObj) {
    const nextPower = activeObj.kind === 'tool'
      ? `Poder ${evalRes.step.toLevel}`
      : activeObj.kind === 'weapon'
        ? `+5 ATK · +2% Crítico`
        : `+3 DEF · +18 HP Máx.`;
    detailHtml = `
      <div class="card-title">${activeObj.name.replace(/\s+\+\d+$/, '')} → <span style="color:#f5c85b">${evalRes.step.tierName} (Nv.${evalRes.step.toLevel})</span></div>
      <div class="card-sub">Mejora: <strong>${nextPower}</strong> · Consume <strong>${evalRes.step.qty}× ${matItem.name}</strong> · Mano de obra: <span class="inline-price">${iconHTML('gold_coin', 14)} ${fee}</span></div>
    `;
  }

  forgePanel.innerHTML = `
    <div class="section-heading">
      <span>Estación de Templado por Aleaciones (Estilo Chaos)</span>
      <span class="tag tag-gold">Nv.1 → Nv.6</span>
    </div>
    <div class="forge-bench-row">
      <div class="bench-slots-group">
        ${slot1Html}
        <span class="bench-plus">+</span>
        ${slot2Html}
      </div>
      <span class="bench-arrow">⟶</span>
      ${previewHtml}
    </div>
    <div class="bench-result-box">
      <div style="flex:1;min-width:170px">${detailHtml}</div>
      <div>
        <button class="btn btn-gold" id="bs-forge-btn" ${canForge ? '' : 'disabled'}>
          ${canForge ? 'Forjar Mejora' : evalRes.status === 'ready' ? `Falta Oro (${fee})` : 'Forjar Mejora'}
        </button>
      </div>
    </div>
  `;
  bodyEl.appendChild(forgePanel);

  // ---- SELECTORES DE RANURA 1 (TUS OBJETOS) Y RANURA 2 (TUS ALEACIONES) ----
  const split = document.createElement('div');
  split.className = 'workbench-split';

  const leftCol = document.createElement('div');
  leftCol.className = 'forge-table-panel';
  leftCol.innerHTML = `
    <div class="section-heading"><span>1. Elige Objeto a Mejorar</span><span>${ownedObjects.length}</span></div>
    <div style="display:flex;flex-direction:column;gap:6px">
      ${ownedObjects.map((o) => {
        const isSel = activeObj && activeObj.kind === o.kind && activeObj.id === o.id;
        return `
          <button class="recipe-row ${isSel ? 'active-recipe' : ''}" data-bs-obj="${o.kind}:${o.id}">
            <div class="rpg-slot rarity-${o.level >= 6 ? 'mythic' : o.level >= 5 ? 'epic' : o.level >= 3 ? 'rare' : 'common'}" style="width:42px;height:42px;pointer-events:none">
              ${iconHTML(o.iconKey, 28)}
            </div>
            <div style="flex:1;min-width:0;text-align:left">
              <div class="card-title" style="font-size:12.5px">${o.name} <span class="tag tag-gold">Nv.${o.level}</span></div>
              <div class="card-sub">${o.statLine}</div>
            </div>
          </button>
        `;
      }).join('')}
    </div>
  `;

  const rightCol = document.createElement('div');
  rightCol.className = 'recipe-book-panel';
  rightCol.innerHTML = `
    <div class="section-heading"><span>2. Coloca Mineral o Aleación</span><span>${alloyEntries.length}</span></div>
    ${alloyEntries.length === 0
      ? '<div class="card-sub" style="padding:8px">No llevas minerales ni lingotes en tu mochila. Funde aleaciones en el Horno de tu Isla Refugio o mina en otras islas.</div>'
      : `<div class="slot-grid">
          ${alloyEntries.map(([id, qty]) => {
            const it = GameData.itemMap[id];
            if (!it) return '';
            const sel = ui.bsAlloyId === id;
            return `
              <button class="rpg-slot rarity-${it.rarity || 'common'} ${sel ? 'selected' : ''}" data-bs-mat="${id}" title="${it.name}">
                ${iconHTML(it.iconKey, 34)}
                <span class="slot-qty">×${qty}</span>
              </button>
            `;
          }).join('')}
        </div>`}
  `;

  split.appendChild(leftCol);
  split.appendChild(rightCol);
  bodyEl.appendChild(split);

  // Events
  const clearMat = forgePanel.querySelector('#bs-clear-mat');
  if (clearMat) {
    clearMat.onclick = () => {
      ui.bsAlloyId = null;
      audio.playPlant();
      ui.renderModal();
    };
  }

  leftCol.querySelectorAll('[data-bs-obj]').forEach((btn) => {
    btn.onclick = () => {
      const [kind, id] = btn.dataset.bsObj.split(':');
      ui.bsTarget = { kind, id };
      audio.playPlant();
      ui.renderModal();
    };
  });

  rightCol.querySelectorAll('[data-bs-mat]').forEach((btn) => {
    btn.onclick = () => {
      ui.bsAlloyId = btn.dataset.bsMat;
      audio.playPlant();
      ui.renderModal();
    };
  });

  const forgeBtn = forgePanel.querySelector('#bs-forge-btn');
  if (forgeBtn && activeObj && ui.bsAlloyId) {
    forgeBtn.onclick = () => {
      const res = crafting.forgeBlacksmithUpgrade(activeObj.kind, activeObj.id, ui.bsAlloyId);
      if (res.ok) {
        ui.toast(res.message);
        ui.refreshHUD();
        ui.renderModal();
      } else {
        ui.toast(res.reason);
      }
    };
  }
}
