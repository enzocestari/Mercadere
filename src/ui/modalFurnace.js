import { GameData, state, getIslandConstructions } from '../core/state.js';
import { refuge, SMELT_RECIPES, FURNACE_FUELS } from '../systems/refuge.js';
import { iconHTML } from './icons.js';
import { renderPhysicalUpgradeCard } from './modalStation.js';

export function renderFurnaceModal(ui, titleEl, tabsEl, bodyEl) {
  const ctx = ui.modalContext || {};
  const islandId = ctx.islandId || state.currentIslandId;
  const placed = getIslandConstructions(islandId);
  const c = placed.find((x) => x.uid === ctx.uid);

  if (!c) {
    titleEl.textContent = 'Horno de Fundición';
    bodyEl.innerHTML = `<div class="card"><div class="card-sub">Este horno ya no está disponible.</div></div>`;
    return;
  }

  const def = GameData.buildingMap.furnace;
  const lv = c.level || 1;
  const lvName = def.levelNames?.[lv - 1] || def.name;
  titleEl.textContent = `${lvName} (Nv.${lv})`;

  const f = refuge.getFurnaceState(c.uid);
  const rec = refuge.getSmeltRecipe(f.recipeId);
  const lit = refuge.isFurnaceLit(c.uid);
  const pct = lit ? Math.min(100, Math.round((f.progress / rec.seconds) * 100)) : 0;
  const oreItem = GameData.itemMap[rec.oreId];
  const outItem = GameData.itemMap[rec.outputId];
  const outEntries = Object.entries(f.outputs || {}).filter(([, q]) => q > 0);
  const totalOut = outEntries.reduce((s, [, q]) => s + q, 0);
  const prob = refuge.getSmeltSuccessInfo();
  const stats = f.stats || { success: 0, failed: 0 };

  // Flujo visual de 3 niveles de metal + Estado y Probabilidad en vivo (Punto 2)
  const statusCard = document.createElement('div');
  statusCard.className = 'card highlight-card furnace-status-card';
  statusCard.innerHTML = `
    <div class="furnace-status-body">
      <div class="metal-flow-strip" aria-label="Progresión de metales en 3 niveles">
        <span class="metal-stage-pill">1. Mineral Bruto</span>
        <span class="metal-stage-arrow">→</span>
        <span class="metal-stage-pill active">2. Metal Refinado (Horno)</span>
        <span class="metal-stage-arrow">→</span>
        <span class="metal-stage-pill">3. Lingote (Herrero)</span>
      </div>

      <div class="card-title furnace-head-row">
        <span class="furnace-title-left">${iconHTML('furnace', 20)} ${lvName}</span>
        <span class="tag ${lit ? 'tag-gold' : 'tag-aegean'}">${lit ? '🔥 FUNDIENDO' : 'APAGADO'}</span>
        ${lv >= 2 ? '<span class="tag tag-up">+45% Velocidad</span>' : ''}
      </div>

      <div class="card-sub">
        Proceso: <strong>${rec.oreQty}× ${oreItem?.name || rec.oreId} + Madera → ${rec.outputQty}× ${outItem?.name || rec.outputId}</strong> (${rec.seconds}s por ciclo)
      </div>

      <div class="furnace-prob-box">
        <div class="furnace-prob-head">
          <span class="furnace-prob-ok">Éxito: <strong>${prob.successPct}%</strong></span>
          <span class="furnace-prob-formula">50% base + ${prob.levelBonusPct}% (Nv.${prob.playerLevel} jugador)</span>
          <span class="furnace-prob-fail">Pérdida: <strong>${prob.lossPct}%</strong></span>
        </div>
        <div class="furnace-prob-track" role="img" aria-label="Probabilidad de éxito ${prob.successPct} por ciento">
          <div class="furnace-prob-fill-ok" style="width:${prob.successPct}%"></div>
          <div class="furnace-prob-fill-fail" style="width:${prob.lossPct}%"></div>
        </div>
      </div>

      <div class="furnace-progress-wrap">
        <div class="furnace-progress-track">
          <div class="furnace-progress-fill ${lit ? 'is-lit' : ''}" style="width:${pct}%"></div>
        </div>
        <div class="furnace-meta-row">
          <span>Mineral: <strong>${f.oreCount}</strong></span>
          <span>Fuego (Madera): <strong>${f.fuelCharges} cargas</strong></span>
          <span>Ciclo: <strong>${pct}%</strong></span>
          ${
            stats.success + stats.failed > 0
              ? `<span class="furnace-history">✓ ${stats.success} · ✕ ${stats.failed}</span>`
              : ''
          }
        </div>
        ${
          f.lastResult
            ? `<div class="furnace-last-result ${f.lastResult.ok ? 'ok' : 'fail'}">
                ${
                  f.lastResult.ok
                    ? `✓ Último ciclo exitoso (${f.lastResult.successPct ?? f.lastResult.chancePct ?? prob.successPct}%): +1 ${GameData.itemMap[f.lastResult.outputId]?.name || f.lastResult.outputId}`
                    : `✕ Último ciclo fallido (${f.lastResult.successPct ?? f.lastResult.chancePct ?? prob.successPct}%): el mineral se perdió en escoria.`
                }
              </div>`
            : ''
        }
      </div>
    </div>
  `;
  bodyEl.appendChild(statusCard);

  // 1. Selector de Metal Refinado (Nivel 2)
  const recCard = document.createElement('div');
  recCard.className = 'card card-col';
  recCard.innerHTML = `
    <div class="section-heading">
      <span>1. Elige el Metal Refinado (Nv.2)</span>
      <span>Refinado para equipo inicial y Herrero</span>
    </div>
    <div class="furnace-recipe-grid">
      ${SMELT_RECIPES.map((r) => {
        const locked = lv < r.minLevel;
        const active = f.recipeId === r.id;
        const haveOre = state.inventory[r.oreId] || 0;
        const oreObj = GameData.itemMap[r.oreId];
        return `
          <button
            type="button"
            class="furnace-rec-btn ${active ? 'active' : ''}"
            data-smelt-rec="${r.id}"
            ${locked ? 'disabled' : ''}
          >
            <span class="rpg-slot rarity-${GameData.itemMap[r.outputId]?.rarity || 'uncommon'}" style="width:40px;height:40px;pointer-events:none">
              ${iconHTML(r.outputId, 26)}
            </span>
            <span class="furnace-rec-meta">
              <strong>${r.name}</strong>
              <small>${locked ? `Requiere Horno Nv.${r.minLevel}` : `${oreObj?.name || r.oreId}: ${haveOre}/${r.oreQty}`}</small>
            </span>
          </button>
        `;
      }).join('')}
    </div>
  `;
  bodyEl.appendChild(recCard);

  // 2. Cargar Mineral Bruto y Madera (Combustible obligatorio)
  const loadCard = document.createElement('div');
  loadCard.className = 'card card-col';
  const haveOre = state.inventory[rec.oreId] || 0;
  const batchOre = rec.oreQty || 10;
  loadCard.innerHTML = `
    <div class="section-heading">
      <span>2. Cargar Mineral Bruto y Madera</span>
      <span>Solo Madera como combustible</span>
    </div>
    <div class="furnace-load-row">
      <div class="furnace-ore-info">
        <span class="rpg-slot rarity-${oreItem?.rarity || 'common'}" style="width:44px;height:44px;pointer-events:none">
          ${iconHTML(oreItem?.iconKey || 'cobre', 28)}
          <span class="slot-qty">×${haveOre}</span>
        </span>
        <div>
          <div class="card-title" style="font-size:13px">${oreItem?.name || rec.oreId}</div>
          <div class="card-sub">En mochila: <strong>${haveOre}</strong> · En horno: <strong>${f.oreCount}/${batchOre}</strong></div>
        </div>
      </div>
      <div class="furnace-load-btns">
        <button type="button" class="btn btn-primary btn-sm" id="fn-load-ore-batch" ${haveOre <= 0 ? 'disabled' : ''}>
          Cargar ×${Math.min(batchOre, haveOre || batchOre)}
        </button>
        <button type="button" class="btn btn-ghost btn-sm" id="fn-load-ore-all" ${haveOre <= 0 ? 'disabled' : ''}>
          Cargar Todo
        </button>
      </div>
    </div>
    <div class="furnace-fuel-row">
      ${FURNACE_FUELS.map((fl) => {
        const haveF = state.inventory[fl.id] || 0;
        return `
          <button
            type="button"
            class="btn btn-ghost btn-sm furnace-fuel-btn"
            data-load-fuel="${fl.id}"
            ${haveF <= 0 ? 'disabled' : ''}
          >
            ${iconHTML(fl.id, 18)}
            <span>${fl.label}</span>
            <span class="tag tag-gold">+${fl.charges} 🔥 (${haveF})</span>
          </button>
        `;
      }).join('')}
    </div>
  `;
  bodyEl.appendChild(loadCard);

  // 3. Bandeja de Metales Refinados listos para retirar
  const outCard = document.createElement('div');
  outCard.className = 'card';
  outCard.innerHTML = `
    <div class="card-info">
      <div class="card-ico">${iconHTML(outItem?.iconKey || 'cobre_refinado', 34)}</div>
      <div>
        <div class="card-title">Bandeja de Metales Refinados (Nv.2)</div>
        <div class="card-sub">
          ${
            outEntries.length === 0
              ? 'Carga mineral bruto + madera para refinar. Úsalos para el set Guardia de la Llanura o llévalos al Herrero para forjar Lingotes (Nv.3).'
              : outEntries.map(([id, q]) => `<strong>×${q} ${GameData.itemMap[id]?.name || id}</strong>`).join(' · ')
          }
        </div>
      </div>
    </div>
    <div class="card-actions">
      <button type="button" class="btn btn-success" id="fn-collect" ${totalOut <= 0 ? 'disabled' : ''}>Retirar (${totalOut})</button>
    </div>
  `;
  bodyEl.appendChild(outCard);

  // Gestión: Mejora física por depósito de materiales / Recoger
  renderPhysicalUpgradeCard(ui, islandId, c, bodyEl, true);

  // Wire events
  recCard.querySelectorAll('[data-smelt-rec]').forEach((btn) => {
    btn.onclick = () => {
      const res = refuge.selectFurnaceRecipe(c.uid, btn.dataset.smeltRec, lv);
      if (!res.ok) ui.toast(res.reason);
      ui.renderModal();
    };
  });

  loadCard.querySelector('#fn-load-ore-batch').onclick = () => {
    refuge.loadOre(c.uid, batchOre, lv);
    ui.refreshHUD();
    ui.renderModal();
  };
  loadCard.querySelector('#fn-load-ore-all').onclick = () => {
    refuge.loadOre(c.uid, haveOre, lv);
    ui.refreshHUD();
    ui.renderModal();
  };
  loadCard.querySelectorAll('[data-load-fuel]').forEach((btn) => {
    btn.onclick = () => {
      const res = refuge.loadFuel(c.uid, btn.dataset.loadFuel, 1);
      if (!res.ok && res.reason) ui.toast(res.reason);
      ui.refreshHUD();
      ui.renderModal();
    };
  });

  outCard.querySelector('#fn-collect').onclick = () => {
    const got = refuge.collectFurnaceOutputs(c.uid);
    if (got > 0) ui.toast(`Retiraste ×${got} metales refinados (Nv.2).`);
    else ui.toast('Tu bodega está llena o no hay metales refinados.');
    ui.refreshHUD();
    ui.renderModal();
  };
}
