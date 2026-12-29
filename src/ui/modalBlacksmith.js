// ============================================================================
// Mercadere — Ventana del Herrero (Lingotes Nv.3 + Mejora de Herramientas + Astillero)
// ============================================================================
// - Pestaña 1: Forjar Lingotes Nivel 3 a partir de Metales Refinados del Horno.
// - Pestaña 2: Evolucionar Hacha, Pico, Pala, Caña y equipo 3D con Lingotes Nv.3.
// - Pestaña 3: Astillero (mejoras de casco y velas del barco).
// ============================================================================

import {
  GameData,
  state,
  getPlayerStats,
  getGearUpgradeLevel,
  upgradeToolWithBlacksmith,
  saveGame
} from '../core/state.js';
import {
  TOOL_BASE_NAMES,
  TOOL_ROLES,
  UPGRADEABLE_TOOL_IDS,
  MAX_TOOL_LEVEL,
  getNextAlloyStep,
  evaluateBlacksmithUpgrade,
  getToolUpgradePlan,
  calculateUpgradeGoldFee
} from '../data/upgrades.js';
import { crafting, BLACKSMITH_INGOT_RECIPES } from '../systems/crafting.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { iconHTML } from './icons.js';
import { heroPreview3D } from '../render/heroPreview3d.js';

const ALLOY_CANDIDATE_IDS = new Set([
  'lingote_bronce',
  'lingote_hierro',
  'lingote_plata',
  'lingote_acero',
  'lingote_oro',
  'lingote_oricalco',
  'cobre_refinado',
  'hierro_refinado',
  'plata_refinada',
  'oro_refinado',
  'oricalco_refinado'
]);

function getRarityForLevel(lv) {
  if (lv >= 6) return 'mythic';
  if (lv >= 5) return 'epic';
  if (lv >= 3) return 'rare';
  if (lv >= 2) return 'uncommon';
  return 'common';
}

function getBlacksmithCatalog() {
  const list = [];

  for (const toolKey of UPGRADEABLE_TOOL_IDS) {
    const lv = Math.max(0, Number(state.tools?.[toolKey]) || 0);
    const def = GameData.tools[toolKey];
    const tierObj = lv > 0 ? def?.tiers?.[lv - 1] : null;
    const role = TOOL_ROLES[toolKey] || def?.roleLabel || '';
    list.push({
      kind: 'tool',
      id: toolKey,
      owned: lv > 0,
      level: lv,
      role,
      name:
        lv > 0
          ? tierObj?.title || TOOL_BASE_NAMES[toolKey] || toolKey
          : `${TOOL_BASE_NAMES[toolKey] || toolKey} (Sin fabricar)`,
      baseName: TOOL_BASE_NAMES[toolKey] || toolKey,
      iconKey: def?.iconKey || `tool_${toolKey}`,
      statLine:
        lv > 0
          ? `Poder ${tierObj?.power || lv} · ${role}`
          : 'Fabrícala en Nv.1 a mano o en la Mesa de Crafteo'
    });
  }

  for (const wId of state.unlockedWeapons || []) {
    const w = GameData.weapons[wId];
    if (!w || w.id === 'none') continue;
    const lv = getGearUpgradeLevel('weapon', wId);
    list.push({
      kind: 'weapon',
      id: wId,
      owned: true,
      level: lv,
      role: 'Arma',
      name: `${w.name}${lv > 1 ? ` +${lv - 1}` : ''}`,
      baseName: w.name,
      iconKey: w.iconKey,
      statLine: `ATK +${(w.atk || 0) + (lv - 1) * 5}`
    });
  }

  for (const aId of state.unlockedArmors || []) {
    const a = GameData.armors[aId];
    if (!a || a.id === 'none') continue;
    const lv = getGearUpgradeLevel('armor', aId);
    list.push({
      kind: 'armor',
      id: aId,
      owned: true,
      level: lv,
      role: 'Armadura',
      name: `${a.name}${lv > 1 ? ` +${lv - 1}` : ''}`,
      baseName: a.name,
      iconKey: a.iconKey,
      statLine: `DEF +${(a.def || 0) + (lv - 1) * 3} · HP +${(a.bonusHp || 0) + (lv - 1) * 18}`
    });
  }

  return list;
}

function pickBestMatchingAlloy(currentLevel) {
  const step = getNextAlloyStep(currentLevel);
  if (!step) return null;
  let bestId = null;
  let bestQty = 0;
  for (const matId of step.acceptedMaterials) {
    const q = Math.max(0, Number(state.inventory?.[matId]) || 0);
    if (q > bestQty) {
      bestQty = q;
      bestId = matId;
    }
  }
  return bestId;
}

function renderIngotsForgeSubtab(ui, bodyEl) {
  const banner = document.createElement('div');
  banner.className = 'card highlight-card';
  banner.innerHTML = `
    <div style="flex:1">
      <div class="metal-flow-strip" aria-label="Progresión de metales en 3 niveles">
        <span class="metal-stage-pill">1. Mineral Bruto</span>
        <span class="metal-stage-arrow">→</span>
        <span class="metal-stage-pill">2. Metal Refinado (Horno)</span>
        <span class="metal-stage-arrow">→</span>
        <span class="metal-stage-pill active">3. Lingote (Herrero)</span>
      </div>
      <div class="card-title">${iconHTML('lingote_bronce', 20)} Forja de Lingotes (Nivel 3)</div>
      <div class="card-sub">
        Trae <strong>Metales Refinados</strong> de tu Horno y Carbón para templar Lingotes de Nivel 3, indispensables para herramientas Nv.2–6, joyas y reliquias avanzadas.
      </div>
    </div>
  `;
  bodyEl.appendChild(banner);

  for (const rec of BLACKSMITH_INGOT_RECIPES) {
    const check = crafting.canForgeBlacksmithIngot(rec.id);
    const outItem = GameData.itemMap[rec.outputId];
    const ownedOut = state.inventory[rec.outputId] || 0;

    const chipsHtml = rec.inputs
      .map((inp) => {
        const it = GameData.itemMap[inp.id];
        const have = state.inventory[inp.id] || 0;
        return `<span class="mat-chip ${have >= inp.qty ? 'ok' : 'missing'}">${iconHTML(it?.iconKey || 'cobre_refinado', 14)} ${it?.name || inp.id}: ${have}/${inp.qty}</span>`;
      })
      .join('');

    const goldChip =
      check.goldCost > 0
        ? `<span class="mat-chip ${state.gold >= check.goldCost ? 'ok' : 'missing'}">${iconHTML('gold_coin', 14)} ${check.goldCost}</span>`
        : '';

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="rpg-slot rarity-${outItem?.rarity || 'rare'}" style="width:48px;height:48px;pointer-events:none;flex-shrink:0">
          ${iconHTML(outItem?.iconKey || rec.outputId, 32)}
          <span class="slot-qty">×${ownedOut}</span>
        </div>
        <div>
          <div class="card-title">
            ${rec.name}
            <span class="tag tag-gold">Nivel 3</span>
            <span class="tag tag-up">+${rec.xp} XP</span>
          </div>
          <div class="card-sub">${rec.desc}</div>
          <div class="mat-list">${chipsHtml}${goldChip}</div>
        </div>
      </div>
      <div class="card-actions">
        <button type="button" class="btn btn-gold btn-sm" data-bs-ingot="${rec.id}" ${check.ok ? '' : 'disabled'}>
          ${check.ok ? 'Forjar Lingote' : 'Faltan mats'}
        </button>
      </div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-bs-ingot]').forEach((btn) => {
    btn.onclick = () => {
      const res = crafting.forgeBlacksmithIngot(btn.dataset.bsIngot);
      if (res.ok) {
        ui.toast(res.message);
        ui.refreshHUD();
        ui.renderModal();
      } else {
        ui.toast(res.reason || 'No se pudo forjar el lingote.');
      }
    };
  });
}

function renderShipUpgradesSubtab(ui, bodyEl) {
  const hullList = GameData.shipUpgrades.hull || [];
  const sailList = GameData.shipUpgrades.sails || [];
  const nextHull = hullList[state.ship.hull];
  const nextSail = sailList[state.ship.sails];

  const makeCard = (title, curName, nextObj, partKey) => {
    const reqItem = nextObj?.reqItem ? GameData.itemMap[nextObj.reqItem] : null;
    const haveMat = nextObj?.reqItem ? state.inventory[nextObj.reqItem] || 0 : 0;
    const canUp =
      Boolean(nextObj) &&
      state.gold >= nextObj.cost &&
      (!nextObj.reqItem || haveMat >= nextObj.reqQty);

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${iconHTML('sail_ship', 36)}</div>
        <div>
          <div class="card-title">${title}: ${curName}</div>
          <div class="card-sub">${nextObj ? `Siguiente: <strong>${nextObj.name}</strong>` : 'Nivel máximo alcanzado.'}</div>
          ${
            nextObj
              ? `
            <div class="mat-list">
              <span class="mat-chip ${state.gold >= nextObj.cost ? 'ok' : 'missing'}">${iconHTML('gold_coin', 14)} ${nextObj.cost}</span>
              ${reqItem ? `<span class="mat-chip ${haveMat >= nextObj.reqQty ? 'ok' : 'missing'}">${iconHTML(reqItem.iconKey, 14)} ${reqItem.name}: ${haveMat}/${nextObj.reqQty}</span>` : ''}
            </div>`
              : ''
          }
        </div>
      </div>
      <div class="card-actions">
        ${nextObj ? `<button type="button" class="btn btn-gold" data-ship-up="${partKey}" ${canUp ? '' : 'disabled'}>Mejorar Barco</button>` : '<span class="tag tag-up">Máximo</span>'}
      </div>
    `;
    return card;
  };

  bodyEl.appendChild(
    makeCard('Casco del Barco', hullList[state.ship.hull - 1]?.name || 'Barca', nextHull, 'hull')
  );
  bodyEl.appendChild(
    makeCard('Velamen', sailList[state.ship.sails - 1]?.name || 'Velas', nextSail, 'sails')
  );

  bodyEl.querySelectorAll('[data-ship-up]').forEach((btn) => {
    btn.onclick = () => {
      const res = crafting.upgradeShip(btn.dataset.shipUp);
      if (res.ok) {
        audio.playUpgrade();
        ui.toast(`Barco mejorado: ${res.name}`);
        ui.refreshHUD();
        ui.renderModal();
      } else {
        audio.playError();
        ui.toast(res.reason || 'Recursos insuficientes');
      }
    };
  });
}

export function renderBlacksmithModal(ui, titleEl, tabsEl, bodyEl) {
  titleEl.textContent = 'Herrero Damón — Forja de Lingotes y Mejoras';

  if (!ui.blacksmithTab || !['ingots', 'forge', 'ship'].includes(ui.blacksmithTab)) {
    ui.blacksmithTab = 'ingots';
  }
  const tabs = [
    { id: 'ingots', label: 'Forjar Lingotes (Nv.3)', iconKey: 'lingote_bronce' },
    { id: 'forge', label: 'Mejorar Herramientas', iconKey: 'craft_anvil' },
    { id: 'ship', label: 'Astillero (Barco)', iconKey: 'sail_ship' }
  ];

  tabsEl.setAttribute('role', 'tablist');
  for (const t of tabs) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(ui.blacksmithTab === t.id));
    b.className = `tab-btn ${ui.blacksmithTab === t.id ? 'active' : ''}`;
    b.innerHTML = `${iconHTML(t.iconKey, 16)} <span>${t.label}</span>`;
    b.onclick = () => {
      ui.blacksmithTab = t.id;
      ui.renderModal();
    };
    tabsEl.appendChild(b);
  }

  if (ui.blacksmithTab === 'ingots') {
    renderIngotsForgeSubtab(ui, bodyEl);
    return;
  }

  if (ui.blacksmithTab === 'ship') {
    renderShipUpgradesSubtab(ui, bodyEl);
    return;
  }

  const catalog = getBlacksmithCatalog();
  const ownedObjects = catalog.filter((o) => o.owned);

  if (
    !ui.bsTarget ||
    !ownedObjects.some((o) => o.kind === ui.bsTarget.kind && o.id === ui.bsTarget.id)
  ) {
    ui.bsTarget = ownedObjects[0] ? { kind: ownedObjects[0].kind, id: ownedObjects[0].id } : null;
    ui.bsAlloyId = null;
  }

  const activeObj = ui.bsTarget
    ? ownedObjects.find((o) => o.kind === ui.bsTarget.kind && o.id === ui.bsTarget.id)
    : null;

  const alloyEntries = Object.entries(state.inventory || {}).filter(
    ([id, qty]) => qty > 0 && ALLOY_CANDIDATE_IDS.has(id)
  );

  if (ui.bsAlloyId && !(state.inventory[ui.bsAlloyId] > 0)) {
    ui.bsAlloyId = null;
  }
  if (activeObj && !ui.bsAlloyId) {
    ui.bsAlloyId = pickBestMatchingAlloy(activeObj.level);
  }

  const matItem = ui.bsAlloyId ? GameData.itemMap[ui.bsAlloyId] : null;
  const matOwned = ui.bsAlloyId ? Math.max(0, Number(state.inventory[ui.bsAlloyId]) || 0) : 0;
  const discPct = getPlayerStats().refugeBonuses?.craftGoldDiscountPct || 0;

  let evalRes;
  let nextStep = null;
  let fee = 0;

  if (activeObj) {
    nextStep = getNextAlloyStep(activeObj.level);
    fee = nextStep ? calculateUpgradeGoldFee(nextStep, discPct) : 0;
    evalRes = evaluateBlacksmithUpgrade(
      activeObj.kind,
      activeObj.id,
      activeObj.level,
      ui.bsAlloyId,
      matOwned,
      state.gold,
      { goldDiscountPct: discPct }
    );
  } else {
    evalRes = {
      status: 'no_obj',
      canUpgrade: false,
      step: null,
      goldCost: 0,
      hint: 'Primero fabrica una herramienta primitiva Nv.1 a mano o en tu Mesa de Crafteo.'
    };
  }

  const canForge = Boolean(activeObj && evalRes.canUpgrade && state.gold >= fee);

  // ---- ESTACIÓN DE MEJORA (2 RANURAS + REQUISITOS + BOTÓN FORJAR) ----
  const forgePanel = document.createElement('div');
  forgePanel.className = 'forge-table-panel';
  forgePanel.style.marginBottom = '10px';

  const slot1Html = activeObj
    ? `<button type="button" class="rpg-slot rarity-${getRarityForLevel(activeObj.level)} selected" id="bs-slot-obj" title="${activeObj.name} (Nv.${activeObj.level})">
        ${iconHTML(activeObj.iconKey, 36)}
        <span class="slot-qty">Nv.${activeObj.level}</span>
      </button>`
    : `<div class="rpg-slot empty-slot"><span style="font-size:10px;color:var(--text-muted)">Ranura 1<br/>Equipo</span></div>`;

  const slot2Html = matItem
    ? `<button type="button" class="rpg-slot rarity-${matItem.rarity || 'common'} selected" id="bs-clear-mat" title="${matItem.name} (Toca para quitar)">
        ${iconHTML(matItem.iconKey, 36)}
        <span class="slot-qty">×${matOwned}</span>
      </button>`
    : `<div class="rpg-slot empty-slot"><span style="font-size:10px;color:var(--text-muted)">Ranura 2<br/>Lingote Nv.3</span></div>`;

  const previewHtml =
    activeObj && nextStep
      ? `<div class="rpg-slot bench-output-slot rarity-${nextStep.rarity} ${canForge ? 'ready-glow' : ''}">
          ${iconHTML(activeObj.iconKey, 40)}
          <span class="slot-qty" style="color:${canForge ? '#7ee2aa' : '#f5d27a'}">Nv.${nextStep.toLevel}</span>
        </div>`
      : `<div class="rpg-slot empty-slot bench-output-slot"><span style="font-size:10px;color:var(--text-muted)">${activeObj ? `Máx Nv.${MAX_TOOL_LEVEL}` : 'Resultado'}</span></div>`;

  let reqChipsHtml = '';
  if (activeObj && nextStep) {
    const plan =
      activeObj.kind === 'tool'
        ? getToolUpgradePlan(activeObj.id, activeObj.level, state.inventory, state.gold, {
            goldDiscountPct: discPct
          })
        : null;

    const reqMatId =
      ui.bsAlloyId && nextStep.acceptedMaterials.includes(ui.bsAlloyId)
        ? ui.bsAlloyId
        : plan?.selectedMaterialId || nextStep.acceptedMaterials[0];
    const reqMatObj = GameData.itemMap[reqMatId];
    const reqMatOwned = Math.max(0, Number(state.inventory?.[reqMatId]) || 0);
    const hasEnoughMat = reqMatOwned >= nextStep.qty;
    const hasEnoughGold = state.gold >= fee;

    reqChipsHtml = `
      <div class="bs-req-chips">
        <span class="bs-req-chip ${hasEnoughMat ? 'ok' : 'missing'}">
          ${reqMatObj ? iconHTML(reqMatObj.iconKey, 13) : ''}
          ${nextStep.preferredLabel}: ${reqMatOwned}/${nextStep.qty}
        </span>
        <span class="bs-req-chip ${hasEnoughGold ? 'ok' : 'missing'}">
          ${iconHTML('gold_coin', 13)} ${fee} Oro${discPct > 0 ? ` (-${discPct}%)` : ''}
        </span>
      </div>
    `;
  }

  let detailHtml = `<div class="card-sub">${evalRes.hint}</div>`;
  if (activeObj && nextStep) {
    const nextPowerText =
      activeObj.kind === 'tool'
        ? `Poder ${GameData.tools[activeObj.id]?.tiers?.[nextStep.toLevel - 1]?.power || nextStep.toLevel}`
        : activeObj.kind === 'weapon'
          ? '+5 ATK · +2% Crítico'
          : '+3 DEF · +18 HP Máx.';
    detailHtml = `
      <div class="card-title">${activeObj.baseName} Nv.${activeObj.level} → <span style="color:#f5c85b">${nextStep.tierName} (Nv.${nextStep.toLevel})</span></div>
      <div class="card-sub">${nextPowerText}${evalRes.status !== 'ready' ? ` · <span style="color:#fca5a5">${evalRes.hint}</span>` : ''}</div>
      ${reqChipsHtml}
    `;
  }

  const forgeBtnLabel = !activeObj
    ? 'Subir Nivel'
    : !nextStep
      ? 'Nivel Máximo'
      : canForge
        ? `Subir a Nv.${nextStep.toLevel}`
        : state.gold < fee
          ? `Falta Oro (${fee})`
          : 'Falta Lingote Nv.3';

  forgePanel.innerHTML = `
    <div class="bs-top-bar">
      <div class="section-heading" style="margin:0;flex:1">
        <span>Yunque de Mejoras</span>
        <span class="tag tag-gold">Lingotes Nv.3 · Nv.1 → Nv.${MAX_TOOL_LEVEL}</span>
      </div>
      <div class="bs-gold-pill" title="Tu Oro">${iconHTML('gold_coin', 14)} <span>${state.gold.toLocaleString('es-AR')}</span></div>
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
        <button type="button" class="btn btn-gold" id="bs-forge-btn" ${canForge ? '' : 'disabled'}>
          ${forgeBtnLabel}
        </button>
      </div>
    </div>
  `;
  bodyEl.appendChild(forgePanel);

  // ---- SELECTORES EN 2 COLUMNAS: 1) HERRAMIENTAS/EQUIPO  2) LINGOTES ----
  const split = document.createElement('div');
  split.className = 'workbench-split';

  const leftCol = document.createElement('div');
  leftCol.className = 'forge-table-panel';
  leftCol.innerHTML = `
    <div class="section-heading"><span>1. Herramientas y Equipo</span><span>${ownedObjects.length}/${catalog.length}</span></div>
    <div style="display:flex;flex-direction:column;gap:6px">
      ${catalog
        .map((o) => {
          const isSel = activeObj && activeObj.kind === o.kind && activeObj.id === o.id;
          const rar = o.owned ? getRarityForLevel(o.level) : 'common';
          return `
            <button
              type="button"
              class="recipe-row bs-obj-row ${isSel ? 'active-recipe' : ''} ${o.owned ? '' : 'unowned'}"
              data-bs-obj="${o.kind}:${o.id}"
              ${o.owned ? '' : 'disabled'}
            >
              <div class="rpg-slot rarity-${rar}" style="width:40px;height:40px;pointer-events:none">
                ${iconHTML(o.iconKey, 26)}
              </div>
              <div style="flex:1;min-width:0;text-align:left">
                <div class="card-title" style="font-size:12px">
                  ${o.name}
                  ${o.owned ? `<span class="tag tag-gold">Nv.${o.level}</span>` : ''}
                  ${o.role ? `<span class="bs-role-badge">${o.role}</span>` : ''}
                </div>
                <div class="card-sub">${o.statLine}</div>
              </div>
            </button>
          `;
        })
        .join('')}
    </div>
  `;

  const acceptedSet = new Set(nextStep?.acceptedMaterials || []);
  const rightCol = document.createElement('div');
  rightCol.className = 'recipe-book-panel';
  rightCol.innerHTML = `
    <div class="section-heading"><span>2. Lingotes Nv.3 Disponibles</span><span>${alloyEntries.length}</span></div>
    ${
      alloyEntries.length === 0
        ? '<div class="card-sub" style="padding:8px">No llevas Lingotes Nv.3. Refina mineral en tu Horno y usa la pestaña <strong>Forjar Lingotes (Nv.3)</strong> aquí mismo.</div>'
        : `<div class="slot-grid">
          ${alloyEntries
            .map(([id, qty]) => {
              const it = GameData.itemMap[id];
              if (!it) return '';
              const sel = ui.bsAlloyId === id;
              const isAccepted = acceptedSet.has(id);
              return `
                <button
                  type="button"
                  class="rpg-slot rarity-${it.rarity || 'common'} ${sel ? 'selected' : ''} ${isAccepted ? 'bs-mat-accepted' : ''}"
                  data-bs-mat="${id}"
                  title="${it.name}${isAccepted ? ' (Compatible con el siguiente nivel)' : ' (Forja Lingotes Nv.3 en la pestaña 1)'}"
                >
                  ${iconHTML(it.iconKey, 34)}
                  <span class="slot-qty">×${qty}</span>
                </button>
              `;
            })
            .join('')}
        </div>`
    }
  `;

  split.appendChild(leftCol);
  split.appendChild(rightCol);
  bodyEl.appendChild(split);

  // ---- EVENTOS ----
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
      if (btn.disabled) return;
      const [kind, id] = btn.dataset.bsObj.split(':');
      ui.bsTarget = { kind, id };
      const picked = ownedObjects.find((o) => o.kind === kind && o.id === id);
      ui.bsAlloyId = picked ? pickBestMatchingAlloy(picked.level) : null;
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
      if (activeObj.kind === 'tool') {
        const res = upgradeToolWithBlacksmith(activeObj.id, ui.bsAlloyId);
        if (res.ok) {
          for (const entry of state.bagGrid || []) {
            if (entry.kind === 'tool' && entry.id === activeObj.id) {
              entry.level = res.newLevel;
            }
          }
          saveGame();
          audio.playUpgrade();
          heroPreview3D.syncEquipment();
          bus.emit('state_changed');
          ui.toast(
            `${TOOL_BASE_NAMES[activeObj.id] || activeObj.baseName} mejorado a ${res.tierName} (Nv.${res.newLevel})`
          );
          ui.bsAlloyId = pickBestMatchingAlloy(res.newLevel);
          ui.refreshHUD();
          ui.renderModal();
        } else {
          audio.playError();
          ui.toast(res.hint || 'No se pudo completar la mejora.');
        }
        return;
      }

      const res = crafting.forgeBlacksmithUpgrade(activeObj.kind, activeObj.id, ui.bsAlloyId);
      if (res.ok) {
        audio.playUpgrade();
        heroPreview3D.syncEquipment();
        bus.emit('state_changed');
        ui.toast(res.message);
        ui.bsAlloyId = pickBestMatchingAlloy(getGearUpgradeLevel(activeObj.kind, activeObj.id));
        ui.refreshHUD();
        ui.renderModal();
      } else {
        audio.playError();
        ui.toast(res.reason || 'No se pudo forjar la mejora.');
      }
    };
  }
}
