import { GameData, state, getIslandConstructions, hasMaterials } from '../core/state.js';
import { refuge, SMELT_RECIPES, FURNACE_FUELS } from '../systems/refuge.js';
import { building } from '../systems/building.js';
import { iconHTML } from './icons.js';

function renderCostChips(materials, gold) {
  const chips = [
    `<span class="mat-chip ${state.gold >= gold ? 'ok' : 'missing'}">${iconHTML('gold_coin', 14)} ${gold}</span>`
  ];
  for (const m of materials) {
    const item = GameData.itemMap[m.id];
    const have = state.inventory[m.id] || 0;
    chips.push(
      `<span class="mat-chip ${have >= m.qty ? 'ok' : 'missing'}">${iconHTML(item?.iconKey || 'roble', 14)} ${item?.name || m.id}: ${have}/${m.qty}</span>`
    );
  }
  return `<div class="mat-list">${chips.join('')}</div>`;
}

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

  // Estado del fuego y progreso
  const statusCard = document.createElement('div');
  statusCard.className = 'card highlight-card';
  statusCard.innerHTML = `
    <div style="flex:1">
      <div class="card-title">
        ${iconHTML('furnace', 20)} ${lvName}
        <span class="tag ${lit ? 'tag-gold' : 'tag-aegean'}">${lit ? '🔥 FUNDICIÓN ACTIVA' : 'APAGADO'}</span>
        ${lv >= 2 ? '<span class="tag tag-up">+45% Velocidad</span>' : ''}
      </div>
      <div class="card-sub">
        Receta activa: <strong>${rec.oreQty}× ${oreItem?.name || rec.oreId} → ${rec.outputQty}× ${outItem?.name || rec.outputId}</strong> (${rec.seconds}s o al avanzar día)
      </div>
      <div style="margin-top:8px;height:10px;background:rgba(0,0,0,0.45);border-radius:6px;overflow:hidden;border:1px solid rgba(215,168,92,0.35)">
        <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#ea580c,#facc15);transition:width 0.2s"></div>
      </div>
      <div style="display:flex;gap:14px;margin-top:6px;font-size:11.5px;color:var(--text-parchment)">
        <span>Mineral cargado: <strong>${f.oreCount}</strong></span>
        <span>Combustible: <strong>${f.fuelCharges} cargas</strong></span>
        <span>Progreso: <strong>${pct}%</strong></span>
      </div>
    </div>
  `;
  bodyEl.appendChild(statusCard);

  // Selector de Lingote a fundir
  const recCard = document.createElement('div');
  recCard.className = 'card';
  recCard.style.flexDirection = 'column';
  recCard.style.alignItems = 'stretch';
  recCard.innerHTML = `
    <div class="section-heading"><span>1. Selecciona el Lingote a Fundir</span></div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:6px">
      ${SMELT_RECIPES.map((r) => {
        const locked = lv < r.minLevel;
        const active = f.recipeId === r.id;
        const haveOre = state.inventory[r.oreId] || 0;
        return `
          <button class="btn ${active ? 'btn-gold' : 'btn-ghost'} btn-sm" data-smelt-rec="${r.id}" ${locked ? 'disabled' : ''} style="justify-content:flex-start;gap:6px;padding:7px 8px">
            ${iconHTML(r.outputId, 20)}
            <span style="text-align:left;line-height:1.15">
              <strong>${r.name.replace('Lingote de ', '')}</strong><br/>
              <small style="opacity:0.8">${locked ? `Requiere Nv.${r.minLevel}` : `Tienes ${haveOre} min.`}</small>
            </span>
          </button>
        `;
      }).join('')}
    </div>
  `;
  bodyEl.appendChild(recCard);

  // Cargar Mineral y Combustible
  const loadCard = document.createElement('div');
  loadCard.className = 'card';
  loadCard.style.flexDirection = 'column';
  loadCard.style.alignItems = 'stretch';
  const haveOre = state.inventory[rec.oreId] || 0;
  loadCard.innerHTML = `
    <div class="section-heading"><span>2. Cargar Mineral y Combustible</span></div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">
      <div style="display:flex;align-items:center;gap:8px">
        ${iconHTML(oreItem?.iconKey || 'cobre', 28)}
        <div>
          <div class="card-title" style="font-size:13px">${oreItem?.name || rec.oreId}</div>
          <div class="card-sub">En mochila: <strong>${haveOre}</strong> · Cargados: <strong>${f.oreCount}</strong></div>
        </div>
      </div>
      <div style="display:flex;gap:6px">
        <button class="btn btn-primary btn-sm" id="fn-load-ore-2" ${haveOre <= 0 ? 'disabled' : ''}>Cargar ×${Math.min(2, haveOre || 2)}</button>
        <button class="btn btn-ghost btn-sm" id="fn-load-ore-all" ${haveOre <= 0 ? 'disabled' : ''}>Cargar Todo</button>
      </div>
    </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">
      ${FURNACE_FUELS.map((fl) => {
        const haveF = state.inventory[fl.id] || 0;
        return `
          <button class="btn btn-ghost btn-sm" data-load-fuel="${fl.id}" ${haveF <= 0 ? 'disabled' : ''} style="gap:5px">
            ${iconHTML(fl.id, 18)} +${fl.charges} fuego (${haveF})
          </button>
        `;
      }).join('')}
    </div>
  `;
  bodyEl.appendChild(loadCard);

  // Lingotes listos para retirar
  const outCard = document.createElement('div');
  outCard.className = 'card';
  outCard.innerHTML = `
    <div class="card-info">
      <div class="card-ico">${iconHTML(outItem?.iconKey || 'lingote_bronce', 34)}</div>
      <div>
        <div class="card-title">Bandeja de Lingotes Refinados</div>
        <div class="card-sub">
          ${
            outEntries.length === 0
              ? 'Aún no hay lingotes listos. Carga mineral + combustible para encender el horno.'
              : outEntries.map(([id, q]) => `<strong>×${q} ${GameData.itemMap[id]?.name || id}</strong>`).join(' · ')
          }
        </div>
      </div>
    </div>
    <div class="card-actions">
      <button class="btn btn-success" id="fn-collect" ${totalOut <= 0 ? 'disabled' : ''}>Retirar (${totalOut})</button>
    </div>
  `;
  bodyEl.appendChild(outCard);

  // Gestión: Mejorar / Recoger
  const canUpgrade = lv < (def.maxLevel || 1);
  const upCost = canUpgrade ? building.getUpgradeCost(c) : null;
  const canAffordUp = upCost && state.gold >= upCost.gold && hasMaterials(upCost.materials);

  const mgmtCard = document.createElement('div');
  mgmtCard.className = 'card';
  mgmtCard.innerHTML = `
    <div class="card-info">
      <div>
        <div class="card-title">Gestión del Horno <span class="tag tag-gold">${'★'.repeat(lv)} Nv.${lv}/${def.maxLevel}</span></div>
        <div class="card-sub">${canUpgrade ? 'Mejorar a Alto Horno (+45% velocidad, desbloquea Acero y Oricalco):' : 'Nivel máximo alcanzado.'}</div>
        ${upCost ? renderCostChips(upCost.materials, upCost.gold) : ''}
      </div>
    </div>
    <div class="card-actions">
      ${canUpgrade ? `<button class="btn btn-gold btn-sm" id="fn-upgrade" ${canAffordUp ? '' : 'disabled'}>Mejorar</button>` : ''}
      <button class="btn btn-danger btn-sm" id="fn-demolish">Recoger</button>
    </div>
  `;
  bodyEl.appendChild(mgmtCard);

  // Wire events
  recCard.querySelectorAll('[data-smelt-rec]').forEach((btn) => {
    btn.onclick = () => {
      const res = refuge.selectFurnaceRecipe(c.uid, btn.dataset.smeltRec, lv);
      if (!res.ok) ui.toast(res.reason);
      ui.renderModal();
    };
  });

  loadCard.querySelector('#fn-load-ore-2').onclick = () => {
    refuge.loadOre(c.uid, 2, lv);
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
      refuge.loadFuel(c.uid, btn.dataset.loadFuel, 1);
      ui.refreshHUD();
      ui.renderModal();
    };
  });

  outCard.querySelector('#fn-collect').onclick = () => {
    const got = refuge.collectFurnaceOutputs(c.uid);
    if (got > 0) ui.toast(`Retiraste ×${got} lingotes refinados.`);
    else ui.toast('Tu bodega está llena o no hay lingotes.');
    ui.refreshHUD();
    ui.renderModal();
  };

  const upBtn = mgmtCard.querySelector('#fn-upgrade');
  if (upBtn) {
    upBtn.onclick = () => {
      const res = building.upgradeConstruction(islandId, c.uid);
      if (res.ok) {
        ui.toast(`Horno mejorado a Alto Horno (Nv.${res.level}).`);
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  }

  mgmtCard.querySelector('#fn-demolish').onclick = () => {
    if (!confirm('¿Recoger/demoler este horno y recuperar 50% de recursos?')) return;
    building.demolishConstruction(islandId, c.uid);
    ui.closeModal();
    ui.toast('Horno recogido (50% de recursos reembolsados).');
    ui.refreshHUD();
  };
}
