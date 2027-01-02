// ============================================================================
// Mercadere — Centro Unificado de Forja y Mejoras (v4.0 — Instancias MU +0..+9)
// ============================================================================

import {
  GameData,
  WEAPON_GEMS,
  state,
  getPlayerStats,
  getEquippedGearPlus,
  getEquippedGearGem,
  getBagEntryRefinePlus
} from '../core/state.js';
import { clampRefinePlus, getGearDef } from '../systems/inventoryGrid.js';
import {
  TOOL_BASE_NAMES,
  TOOL_ROLES,
  UPGRADEABLE_TOOL_IDS,
  REFINEABLE_GEAR_SLOTS,
  GEAR_SLOT_LABELS,
  MAX_TOOL_LEVEL,
  MAX_GEAR_PLUS,
  isRefineableGearSlot,
  getRefineVisualTier,
  getNextAlloyStep,
  getNextGearRefineStep,
  evaluateBlacksmithUpgrade,
  evaluateGearRefine,
  calculateUpgradeGoldFee
} from '../data/upgrades.js';
import { getItemVisualMeta } from '../data/items.js';
import { crafting, BLACKSMITH_INGOT_RECIPES } from '../systems/crafting.js';
import { audio } from '../core/audio.js';
import { iconHTML, toolIconKey } from './icons.js';
import { heroPreview3D } from '../render/heroPreview3d.js';

function getRarityForLevel(lv) {
  if (lv >= 6) return 'mythic';
  if (lv >= 5) return 'epic';
  if (lv >= 3) return 'rare';
  if (lv >= 2) return 'uncommon';
  return 'common';
}

function getRarityLabel(rar) {
  return (
    {
      common: 'Común',
      uncommon: 'Poco Común',
      rare: 'Raro',
      epic: 'Épico',
      mythic: 'Mítico'
    }[rar] || 'Común'
  );
}

function getGearStatPreview(kind, def, plus, gemId = null) {
  const gem = kind === 'weapon' && gemId ? WEAPON_GEMS[gemId] || null : null;

  if (kind === 'weapon') {
    const atk = (def.atk || 0) + plus * 5 + (gem?.atk || 0);
    const crit = Math.round(((def.crit || 0.05) + plus * 0.02 + (gem?.crit || 0)) * 100);
    return {
      subLine: `ATK ${atk} · Crít ${crit}%${gem ? ` · ♦ ${gem.name}` : ''}`,
      rows: [
        { label: 'Daño (ATK)', cur: atk, next: atk + 5 },
        { label: 'Crítico', cur: `${crit}%`, next: `${crit + 2}%` }
      ]
    };
  }
  if (kind === 'shield') {
    const df = (def.def || 0) + plus * 3;
    const blk = (def.blockPct || 0) + plus * 2;
    return {
      subLine: `DEF ${df} · Bloq ${blk}%`,
      rows: [
        { label: 'Defensa (DEF)', cur: df, next: df + 3 },
        { label: 'Bloqueo', cur: `${blk}%`, next: `${blk + 2}%` }
      ]
    };
  }
  if (kind === 'gauntlets') {
    const df = (def.def || 0) + plus * 2;
    const atk = (def.atk || 0) + plus * 2;
    return {
      subLine: `DEF ${df} · ATK +${atk}`,
      rows: [
        { label: 'Defensa (DEF)', cur: df, next: df + 2 },
        { label: 'Ataque (ATK)', cur: `+${atk}`, next: `+${atk + 2}` }
      ]
    };
  }
  const defPerPlus = kind === 'armor' ? 3 : 2;
  const hpPerPlus = kind === 'armor' ? 18 : kind === 'legs' ? 12 : kind === 'helmet' ? 10 : 8;
  const df = (def.def || 0) + plus * defPerPlus;
  const hp = (def.bonusHp || 0) + plus * hpPerPlus;
  return {
    subLine: `DEF ${df} · HP +${hp}`,
    rows: [
      { label: 'Defensa (DEF)', cur: df, next: df + defPerPlus },
      { label: 'Vida Máx. (HP)', cur: `+${hp}`, next: `+${hp + hpPerPlus}` }
    ]
  };
}

/**
 * Construye el catálogo por instancia real:
 * - Cada pieza equipada (uid: 'equipped') con su propio +nivel y gema.
 * - Cada copia en state.bagGrid (uid: entry.uid) con su propio +nivel y gema.
 * - Las 4 herramientas del cinturón (Nv. 1 -> Nv. 6).
 */
function getBlacksmithCatalog() {
  const list = [];

  for (const slot of REFINEABLE_GEAR_SLOTS) {
    // A) Instancia equipada
    const eqId = state.equipment?.[slot];
    if (eqId && eqId !== 'none') {
      const def = getGearDef(GameData, slot, eqId);
      if (def && def.id !== 'none') {
        const isOffWeapon = slot === 'shield' && Boolean(GameData.weapons?.[eqId]);
        const statKind = isOffWeapon ? 'weapon' : slot;
        const plus = getEquippedGearPlus(slot);
        const gemId = statKind === 'weapon' ? getEquippedGearGem(slot) : null;
        const statInfo = getGearStatPreview(statKind, def, plus, gemId);
        const slotRole = isOffWeapon ? 'Arma (Mano Izq.)' : GEAR_SLOT_LABELS[slot] || slot;
        list.push({
          kind: slot,
          statKind,
          group: 'gear',
          source: 'equipped',
          uid: 'equipped',
          id: eqId,
          owned: true,
          isEquipped: true,
          level: plus + 1,
          plus,
          gemId,
          visualTier: getRefineVisualTier(plus),
          role: slotRole,
          name: `${def.name}${plus > 0 ? ` +${plus}` : ''}`,
          baseName: def.name,
          iconKey: def.iconKey || `slot_${statKind}`,
          rarity: def.rarity || 'common',
          def,
          subLine: `★ Equipada · ${slotRole} · ${statInfo.subLine}`
        });
      }
    }

    // B) Copias individuales en la mochila 12×5
    const bagEntries = (state.bagGrid || [])
      .filter((e) => e && e.kind === slot && e.id && e.id !== 'none')
      .sort((a, b) => clampRefinePlus(b.refinePlus) - clampRefinePlus(a.refinePlus));

    for (const entry of bagEntries) {
      const def = getGearDef(GameData, slot, entry.id);
      if (!def || def.id === 'none') continue;
      const plus = getBagEntryRefinePlus(entry.uid);
      const gemId = slot === 'weapon' && entry.gemId && WEAPON_GEMS[entry.gemId] ? entry.gemId : null;
      const statInfo = getGearStatPreview(slot, def, plus, gemId);
      list.push({
        kind: slot,
        statKind: slot,
        group: 'gear',
        source: 'bag',
        uid: entry.uid,
        id: entry.id,
        owned: true,
        isEquipped: false,
        level: plus + 1,
        plus,
        gemId,
        visualTier: getRefineVisualTier(plus),
        role: GEAR_SLOT_LABELS[slot] || slot,
        name: `${def.name}${plus > 0 ? ` +${plus}` : ''}`,
        baseName: def.name,
        iconKey: def.iconKey || `slot_${slot}`,
        rarity: def.rarity || 'common',
        def,
        subLine: `Mochila · ${GEAR_SLOT_LABELS[slot]} · ${statInfo.subLine}`
      });
    }
  }

  // C) Herramientas del Cinturón (Nv. 1 -> Nv. 6)
  for (const toolKey of UPGRADEABLE_TOOL_IDS) {
    const lv = Math.max(0, Number(state.tools?.[toolKey]) || 0);
    const def = GameData.tools[toolKey];
    const tierObj = lv > 0 ? def?.tiers?.[lv - 1] : null;
    const role = TOOL_ROLES[toolKey] || def?.roleLabel || '';
    list.push({
      kind: 'tool',
      group: 'tool',
      source: 'belt',
      uid: `tool_${toolKey}`,
      id: toolKey,
      owned: lv > 0,
      isEquipped: false,
      level: lv,
      plus: 0,
      gemId: null,
      visualTier: lv >= 6 ? 4 : lv >= 5 ? 3 : lv >= 3 ? 2 : lv >= 2 ? 1 : 0,
      role,
      name: lv > 0 ? tierObj?.title || TOOL_BASE_NAMES[toolKey] || toolKey : TOOL_BASE_NAMES[toolKey] || toolKey,
      baseName: TOOL_BASE_NAMES[toolKey] || toolKey,
      iconKey: toolIconKey(toolKey, Math.max(1, lv || 1)),
      rarity: getRarityForLevel(lv),
      power: tierObj?.power || 0,
      subLine: lv > 0 ? `${role} · Poder ${tierObj?.power || lv}` : 'Sin fabricar (Nv. 1 en Fabricar)'
    });
  }

  return list;
}

/**
 * Lista todas las instancias reales de armas (mano derecha, mano izquierda y cada copia en bagGrid).
 */
function getWeaponInstancesForGems() {
  const list = [];

  const eqW = state.equipment?.weapon;
  if (eqW && eqW !== 'none') {
    const w = GameData.weapons?.[eqW];
    if (w && w.id !== 'none') {
      const plus = getEquippedGearPlus('weapon');
      const gemId = getEquippedGearGem('weapon');
      const gem = gemId ? WEAPON_GEMS[gemId] || null : null;
      list.push({
        uid: 'equipped',
        source: 'equipped',
        id: eqW,
        name: `${w.name}${plus > 0 ? ` +${plus}` : ''}`,
        iconKey: w.iconKey || 'slot_weapon',
        rarity: w.rarity || 'common',
        plus,
        visualTier: getRefineVisualTier(plus),
        atk: (w.atk || 0) + plus * 5 + (gem?.atk || 0),
        isEquipped: true,
        currentGem: gem
      });
    }
  }

  const eqOff = state.equipment?.shield;
  if (eqOff && eqOff !== 'none' && GameData.weapons?.[eqOff]) {
    const w = GameData.weapons[eqOff];
    const plus = getEquippedGearPlus('shield');
    const gemId = getEquippedGearGem('shield');
    const gem = gemId ? WEAPON_GEMS[gemId] || null : null;
    list.push({
      uid: 'equipped_offhand',
      source: 'equipped',
      id: eqOff,
      name: `${w.name}${plus > 0 ? ` +${plus}` : ''} (Mano Izq.)`,
      iconKey: w.iconKey || 'slot_weapon',
      rarity: w.rarity || 'common',
      plus,
      visualTier: getRefineVisualTier(plus),
      atk: (w.atk || 0) + plus * 5 + (gem?.atk || 0),
      isEquipped: true,
      currentGem: gem
    });
  }

  const bagWeapons = (state.bagGrid || [])
    .filter((e) => e && e.kind === 'weapon' && e.id && e.id !== 'none')
    .sort((a, b) => clampRefinePlus(b.refinePlus) - clampRefinePlus(a.refinePlus));

  for (const entry of bagWeapons) {
    const w = GameData.weapons?.[entry.id];
    if (!w || w.id === 'none') continue;
    const plus = getBagEntryRefinePlus(entry.uid);
    const gemId = entry.gemId && WEAPON_GEMS[entry.gemId] ? entry.gemId : null;
    const gem = gemId ? WEAPON_GEMS[gemId] || null : null;
    list.push({
      uid: entry.uid,
      source: 'bag',
      id: entry.id,
      name: `${w.name}${plus > 0 ? ` +${plus}` : ''}`,
      iconKey: w.iconKey || 'slot_weapon',
      rarity: w.rarity || 'common',
      plus,
      visualTier: getRefineVisualTier(plus),
      atk: (w.atk || 0) + plus * 5 + (gem?.atk || 0),
      isEquipped: false,
      currentGem: gem
    });
  }

  return list;
}

function pickBestMatchingAlloy(currentLevel) {
  const step = getNextAlloyStep(currentLevel);
  if (!step) return null;
  let bestId = step.acceptedMaterials[0] || null;
  let bestQty = -1;
  for (const matId of step.acceptedMaterials) {
    const q = Math.max(0, Number(state.inventory?.[matId]) || 0);
    if (q > bestQty) {
      bestQty = q;
      bestId = matId;
    }
  }
  return bestId;
}

function getMaxIngotCount(rec, goldCost) {
  if (!rec) return 0;
  let maxByMats = 99;
  for (const inp of rec.inputs || []) {
    const have = Math.max(0, Number(state.inventory?.[inp.id]) || 0);
    maxByMats = Math.min(maxByMats, Math.floor(have / Math.max(1, inp.qty)));
  }
  if (goldCost > 0) {
    maxByMats = Math.min(maxByMats, Math.floor((state.gold || 0) / goldCost));
  }
  return Math.max(0, maxByMats);
}

function saveScrollPositions(ui, bodyEl, keepDetail = true) {
  ui._forgeListScroll = bodyEl.querySelector('.forge-list-scroll')?.scrollTop || 0;
  ui._forgeDetailScroll = keepDetail
    ? bodyEl.querySelector('.forge-detail-scroll')?.scrollTop || 0
    : 0;
}

function restoreScrollPositions(ui, bodyEl) {
  const listEl = bodyEl.querySelector('.forge-list-scroll');
  const detailEl = bodyEl.querySelector('.forge-detail-scroll');
  if (listEl && ui._forgeListScroll > 0) listEl.scrollTop = ui._forgeListScroll;
  if (detailEl && ui._forgeDetailScroll > 0) detailEl.scrollTop = ui._forgeDetailScroll;
}

function renderMaterialRow(itemId, have, need, actionHtml = '') {
  const it = GameData.itemMap[itemId];
  const meta = getItemVisualMeta(it || itemId);
  const ok = have >= need;
  return `
    <div class="forge-mat-row ${ok ? 'is-ok' : 'is-missing'}">
      <div class="forge-mat-left">
        <span class="forge-mat-ico">${iconHTML(it?.iconKey || itemId, 24)}</span>
        <div class="forge-mat-names">
          <span class="forge-mat-name ${meta.cssClass}">${it?.name || itemId}</span>
          <span class="item-role-pill ${meta.cssClass}">${meta.label}</span>
        </div>
      </div>
      <div class="forge-mat-right">
        <span class="forge-mat-qty ${ok ? 'ok' : 'missing'}">${have} / ${need} ${ok ? '✓' : '✕'}</span>
        ${actionHtml}
      </div>
    </div>
  `;
}

function renderRiskBarHTML(successRate, failText, failCls) {
  const failPct = Math.max(0, 100 - successRate);
  return `
    <div class="forge-risk-box">
      <div class="forge-risk-head">
        <span class="forge-risk-ok">Éxito: ${successRate}%</span>
        <span class="${failCls}">${failText}</span>
      </div>
      <div class="forge-risk-track">
        <div class="forge-risk-fill-ok" style="width:${successRate}%"></div>
        <div class="forge-risk-fill-fail" style="width:${failPct}%"></div>
      </div>
    </div>
  `;
}

// ============================================================================
// PESTAÑA 1: SUBIR NIVEL (INSTANCIAS DEL SET +0..+9 Y HERRAMIENTAS NV.1..6)
// ============================================================================
function renderLevelUpTab(ui, bodyEl) {
  const catalog = getBlacksmithCatalog();
  const gearItems = catalog.filter((o) => o.group === 'gear');
  const toolItems = catalog.filter((o) => o.group === 'tool');

  const findSelected = () => {
    if (!ui.bsTarget) return null;
    if (ui.bsTarget.uid) {
      const exact = catalog.find(
        (o) =>
          o.kind === ui.bsTarget.kind &&
          o.id === ui.bsTarget.id &&
          o.uid === ui.bsTarget.uid
      );
      if (exact) return exact;
    }
    return catalog.find((o) => o.kind === ui.bsTarget.kind && o.id === ui.bsTarget.id) || null;
  };

  let activeObj = findSelected();
  if (!activeObj) {
    activeObj = gearItems[0] || toolItems.find((t) => t.owned) || catalog[0] || null;
    ui.bsTarget = activeObj ? { kind: activeObj.kind, id: activeObj.id, uid: activeObj.uid } : null;
    ui.bsAlloyId = null;
  } else {
    ui.bsTarget = { kind: activeObj.kind, id: activeObj.id, uid: activeObj.uid };
  }

  const isGear = Boolean(activeObj && isRefineableGearSlot(activeObj.kind));
  const discPct = getPlayerStats().refugeBonuses?.craftGoldDiscountPct || 0;

  let nextStep = null;
  let fee = 0;
  let evalRes = { status: 'no_obj', canUpgrade: false, hint: '' };

  if (activeObj && activeObj.owned) {
    if (isGear) {
      nextStep = getNextGearRefineStep(activeObj.level);
      if (nextStep) {
        fee = calculateUpgradeGoldFee(nextStep, discPct);
        evalRes = evaluateGearRefine(
          activeObj.kind,
          activeObj.id,
          activeObj.level,
          state.inventory,
          state.gold,
          { goldDiscountPct: discPct }
        );
      }
    } else {
      nextStep = getNextAlloyStep(activeObj.level);
      if (nextStep) {
        if (!ui.bsAlloyId || !nextStep.acceptedMaterials.includes(ui.bsAlloyId)) {
          ui.bsAlloyId = pickBestMatchingAlloy(activeObj.level);
        }
        fee = calculateUpgradeGoldFee(nextStep, discPct);
        const matOwned = Math.max(0, Number(state.inventory?.[ui.bsAlloyId]) || 0);
        evalRes = evaluateBlacksmithUpgrade(
          'tool',
          activeObj.id,
          activeObj.level,
          ui.bsAlloyId,
          matOwned,
          state.gold,
          { goldDiscountPct: discPct, inventory: state.inventory }
        );
      }
    }
  }

  const canForge = Boolean(activeObj && activeObj.owned && nextStep && evalRes.canUpgrade && state.gold >= fee);

  let statsRowsHtml = '';
  let riskHtml = '';
  let reqSectionHtml = '';
  let nextTitleText = '';
  let previewVisualTier = activeObj?.visualTier || 0;

  if (activeObj && !activeObj.owned) {
    statsRowsHtml = `
      <div class="forge-empty-note">
        Todavía no fabricaste <strong>${activeObj.baseName}</strong>. Creala en <strong>Nv. 1</strong> desde <strong>Fabricar</strong> para poder mejorarla acá.
      </div>
    `;
  } else if (activeObj && nextStep) {
    if (isGear) {
      nextTitleText = `${activeObj.baseName} +${nextStep.plus}`;
      previewVisualTier = getRefineVisualTier(nextStep.plus);
      const statInfo = getGearStatPreview(
        activeObj.statKind || activeObj.kind,
        activeObj.def,
        activeObj.plus,
        activeObj.gemId
      );
      const auraLabel =
        nextStep.plus >= 13
          ? 'Divinidad Relámpago Rojo/Blanco (+13)'
          : nextStep.plus >= 12
            ? 'Tormenta Carmesí y Blanco (+12)'
            : nextStep.plus >= 11
              ? 'Rayos Escarlata y Cintas (+11)'
              : nextStep.plus >= 10
                ? 'Chispa Eléctrica Carmesí (+10)'
                : nextStep.plus >= 9
                  ? 'Alma de Mitril Celeste (+9)'
                  : nextStep.plus >= 7
                    ? 'Resplandor Dorado Radiante'
                    : nextStep.plus >= 4
                      ? 'Destello Dorado Pulsante'
                      : 'Brillo Metálico Templado';

      statsRowsHtml = `
        <div class="forge-stat-row">
          <span>Refinado</span>
          <strong>+${activeObj.plus} <em class="forge-arrow-up">→ +${nextStep.plus}</em></strong>
        </div>
        ${statInfo.rows
          .map(
            (r) => `
              <div class="forge-stat-row">
                <span>${r.label}</span>
                <strong>${r.cur} <em class="forge-arrow-up">→ ${r.next}</em></strong>
              </div>
            `
          )
          .join('')}
        <div class="forge-stat-row">
          <span>Efecto Visual</span>
          <strong class="forge-arrow-up">✦ ${auraLabel}</strong>
        </div>
      `;

      const failText =
        nextStep.onFail === 'break'
          ? `Si falla: baja -1 (${nextStep.breakChanceOnFail}% rotura a +0)`
          : nextStep.onFail === 'downgrade'
            ? 'Si falla: baja -1 nivel'
            : 'Si falla: seguro (mantiene nivel)';
      const failCls =
        nextStep.onFail === 'break'
          ? 'forge-risk-danger'
          : nextStep.onFail === 'downgrade'
            ? 'forge-risk-warn'
            : 'forge-risk-ok';
      riskHtml = renderRiskBarHTML(nextStep.successRate, failText, failCls);

      const matRows = nextStep.inputs
        .map((inp) => {
          const have = Math.max(0, Number(state.inventory?.[inp.id]) || 0);
          const matchRec = BLACKSMITH_INGOT_RECIPES.find((r) => r.outputId === inp.id);
          const jump =
            have < inp.qty && matchRec
              ? `<button type="button" class="forge-jump-btn" data-jump-ingot="${matchRec.id}">Fundir →</button>`
              : '';
          return renderMaterialRow(inp.id, have, inp.qty, jump);
        })
        .join('');

      reqSectionHtml = `
        <div class="forge-section-lbl">Gemas y Materiales requeridos</div>
        <div class="forge-mats-stack">${matRows}</div>
        <div class="forge-cost-bar">
          <span>Costo de refinado${discPct > 0 ? ` (-${discPct}%)` : ''}:</span>
          <strong class="${state.gold >= fee ? 'ok' : 'missing'}">${iconHTML('gold_coin', 16)} ${fee.toLocaleString('es-AR')}</strong>
        </div>
      `;
    } else {
      const def = GameData.tools[activeObj.id];
      const nextTier = def?.tiers?.[nextStep.toLevel - 1];
      nextTitleText = nextTier?.title || `${activeObj.baseName} Nv.${nextStep.toLevel}`;
      previewVisualTier = nextStep.toLevel >= 6 ? 4 : nextStep.toLevel >= 5 ? 3 : nextStep.toLevel >= 3 ? 2 : 1;
      const nextPower = nextTier?.power || nextStep.toLevel;

      statsRowsHtml = `
        <div class="forge-stat-row">
          <span>Nivel</span>
          <strong>Nv. ${activeObj.level} <em class="forge-arrow-up">→ Nv. ${nextStep.toLevel}</em></strong>
        </div>
        <div class="forge-stat-row">
          <span>Poder (${activeObj.role})</span>
          <strong>${activeObj.power} <em class="forge-arrow-up">→ ${nextPower}</em></strong>
        </div>
      `;

      const failText =
        nextStep.breakChanceOnFail > 0
          ? `Si falla: ${nextStep.breakChanceOnFail}% rotura (vuelve a Nv.1)`
          : nextStep.successRate < 100
            ? 'Si falla: pierde materiales'
            : '100% Seguro';
      const failCls =
        nextStep.breakChanceOnFail > 0
          ? 'forge-risk-danger'
          : nextStep.successRate < 100
            ? 'forge-risk-warn'
            : 'forge-risk-ok';
      riskHtml = renderRiskBarHTML(nextStep.successRate, failText, failCls);

      const accepted = nextStep.acceptedMaterials || [];
      const reqMatId = ui.bsAlloyId || accepted[0];
      const haveMat = Math.max(0, Number(state.inventory?.[reqMatId]) || 0);
      const matchingIngotRec = BLACKSMITH_INGOT_RECIPES.find((r) => r.outputId === reqMatId);
      const shortcutBtn =
        haveMat < nextStep.qty && matchingIngotRec
          ? `<button type="button" class="forge-jump-btn" data-jump-ingot="${matchingIngotRec.id}">Fundir →</button>`
          : '';

      const altSelectorHtml =
        accepted.length > 1
          ? `<div class="forge-alt-mats">
              <span>Aleación:</span>
              ${accepted
                .map((mId) => {
                  const it = GameData.itemMap[mId];
                  const q = state.inventory?.[mId] || 0;
                  return `<button type="button" class="forge-alt-pill ${reqMatId === mId ? 'active' : ''}" data-pick-alloy="${mId}">${it?.name || mId} (${q})</button>`;
                })
                .join('')}
            </div>`
          : '';

      const extraRows = (nextStep.extraMaterials || [])
        .map((ex) => renderMaterialRow(ex.id, Math.max(0, Number(state.inventory?.[ex.id]) || 0), ex.qty))
        .join('');

      reqSectionHtml = `
        <div class="forge-section-lbl">Materiales necesarios</div>
        ${altSelectorHtml}
        <div class="forge-mats-stack">
          ${renderMaterialRow(reqMatId, haveMat, nextStep.qty, shortcutBtn)}
          ${extraRows}
        </div>
        <div class="forge-cost-bar">
          <span>Costo de mejora${discPct > 0 ? ` (-${discPct}%)` : ''}:</span>
          <strong class="${state.gold >= fee ? 'ok' : 'missing'}">${iconHTML('gold_coin', 16)} ${fee.toLocaleString('es-AR')}</strong>
        </div>
      `;
    }
  } else if (activeObj) {
    statsRowsHtml = `
      <div class="forge-empty-note" style="color:#7df59b">
        ★ Nivel máximo alcanzado (${isGear ? `+${MAX_GEAR_PLUS}` : `Nv. ${MAX_TOOL_LEVEL}`}).
      </div>
    `;
  }

  const ctaLabel = !activeObj
    ? 'Seleccioná un objeto'
    : !activeObj.owned
      ? 'Requiere Nv. 1 (Fabricar)'
      : !nextStep
        ? 'Nivel Máximo'
        : canForge
          ? isGear
            ? `Refinar a +${nextStep.plus} (${nextStep.successRate}%)`
            : `Subir a Nv. ${nextStep.toLevel} (${nextStep.successRate}%)`
          : state.gold < fee
            ? `Falta Oro (${fee.toLocaleString('es-AR')})`
            : 'Faltan Materiales';

  const curRar = activeObj ? activeObj.rarity || getRarityForLevel(activeObj.level) : 'common';

  const renderCard = (o) => {
    const isSel =
      activeObj &&
      activeObj.kind === o.kind &&
      activeObj.id === o.id &&
      activeObj.uid === o.uid;
    const badge = o.group === 'gear' ? `+${o.plus}` : o.owned ? `Nv. ${o.level}` : '—';
    const refCls = o.visualTier > 0 ? `refine-tier-${o.visualTier}` : '';
    return `
      <button
        type="button"
        class="forge-item-card ${isSel ? 'is-selected' : ''} ${o.owned ? '' : 'is-unowned'}"
        data-forge-kind="${o.kind}"
        data-forge-id="${o.id}"
        data-forge-uid="${o.uid}"
      >
        <span class="forge-item-ico rarity-${o.rarity} ${refCls}">
          ${iconHTML(o.iconKey, 28)}
        </span>
        <div class="forge-item-meta">
          <div class="forge-item-title">${o.name}</div>
          <div class="forge-item-sub">${o.subLine}</div>
        </div>
        <span class="forge-lv-badge ${o.owned ? '' : 'locked'} ${o.visualTier >= 3 ? 'is-high' : ''}">
          ${badge}
        </span>
      </button>
    `;
  };

  const heroIconKey =
    activeObj && !isGear && nextStep
      ? toolIconKey(activeObj.id, nextStep.toLevel)
      : activeObj?.iconKey || 'craft_anvil';

  const sourcePill =
    activeObj?.group === 'gear'
      ? activeObj.isEquipped
        ? '· ★ Equipada'
        : '· En Mochila'
      : '';

  bodyEl.innerHTML = `
    <div class="forge-hub">
      <section class="forge-list-col" aria-label="Seleccioná el ítem a mejorar">
        <div class="forge-col-head">
          <span>Equipo y Herramientas</span>
          <small>${gearItems.length} pzas · ${toolItems.filter((t) => t.owned).length}/4 herr.</small>
        </div>
        <div class="forge-list-scroll">
          ${gearItems.length ? `<div class="forge-subhead">Equipo y Set (+0 → +13)</div>${gearItems.map(renderCard).join('')}` : ''}
          <div class="forge-subhead">Herramientas (Nv. 1 → Nv. 6)</div>
          ${toolItems.map(renderCard).join('')}
        </div>
      </section>

      <section class="forge-detail-col" aria-label="Detalle de mejora">
        <div class="forge-detail-scroll">
          ${
            activeObj
              ? `
                <div class="forge-hero-card">
                  <div id="forge-hero-burst" class="forge-hero-burst rarity-${nextStep ? nextStep.rarity : curRar} ${previewVisualTier > 0 ? `refine-tier-${previewVisualTier}` : ''}">
                    ${iconHTML(heroIconKey, 48)}
                  </div>
                  <div class="forge-hero-info">
                    <div class="forge-hero-name">${nextTitleText || activeObj.name}</div>
                    <div class="forge-hero-sub">
                      <span class="rarity-text-${curRar}">${getRarityLabel(curRar)}</span>
                      <span>· ${activeObj.role}</span>
                      ${sourcePill ? `<span>${sourcePill}</span>` : ''}
                      ${activeObj.owned ? `<span>· Actual ${isGear ? `+${activeObj.plus}` : `Nv. ${activeObj.level}`}</span>` : ''}
                    </div>
                  </div>
                </div>

                <div class="forge-stats-card">${statsRowsHtml}</div>
                ${riskHtml}
                ${reqSectionHtml}
              `
              : '<div class="forge-empty-note">No hay objetos disponibles para mejorar.</div>'
          }
        </div>

        <div class="forge-cta-footer">
          <button type="button" id="forge-do-upgrade" class="btn btn-gold btn-lg forge-cta-btn" ${canForge ? '' : 'disabled'}>
            ${iconHTML('craft_anvil', 18)} <span>${ctaLabel}</span>
          </button>
        </div>
      </section>
    </div>
  `;

  restoreScrollPositions(ui, bodyEl);

  // Aplicar animación de resultado post-render si corresponde
  if (ui._forgeFlash && Date.now() - ui._forgeFlash.at < 800) {
    const burst = bodyEl.querySelector('#forge-hero-burst');
    const cls = ui._forgeFlash.ok ? 'is-success-flash' : 'is-fail-shake';
    ui._forgeFlash = null;
    if (burst) {
      burst.classList.add(cls);
      setTimeout(() => burst.classList.remove(cls), 560);
    }
  }

  // Eventos
  bodyEl.querySelectorAll('[data-forge-kind]').forEach((btn) => {
    btn.onclick = () => {
      const kind = btn.dataset.forgeKind;
      const id = btn.dataset.forgeId;
      const uid = btn.dataset.forgeUid;
      saveScrollPositions(ui, bodyEl, false);
      ui.bsTarget = { kind, id, uid };
      const picked = catalog.find((o) => o.kind === kind && o.id === id && o.uid === uid);
      ui.bsAlloyId = picked && picked.group === 'tool' && picked.owned ? pickBestMatchingAlloy(picked.level) : null;
      audio.playPlant();
      ui.renderModal();
    };
  });

  bodyEl.querySelectorAll('[data-pick-alloy]').forEach((btn) => {
    btn.onclick = () => {
      saveScrollPositions(ui, bodyEl, true);
      ui.bsAlloyId = btn.dataset.pickAlloy;
      audio.playPlant();
      ui.renderModal();
    };
  });

  bodyEl.querySelectorAll('[data-jump-ingot]').forEach((btn) => {
    btn.onclick = () => {
      ui._forgeListScroll = 0;
      ui._forgeDetailScroll = 0;
      ui.bsIngotId = btn.dataset.jumpIngot;
      ui.blacksmithTab = 'ingots';
      audio.playPlant();
      ui.renderModal();
    };
  });

  const doBtn = bodyEl.querySelector('#forge-do-upgrade');
  if (doBtn && activeObj && activeObj.owned) {
    doBtn.onclick = () => {
      saveScrollPositions(ui, bodyEl, true);
      const res = crafting.forgeBlacksmithUpgrade(
        activeObj.kind,
        activeObj.id,
        ui.bsAlloyId,
        activeObj.group === 'gear' ? activeObj.uid : null
      );
      heroPreview3D?.syncEquipment?.();
      ui._forgeFlash = { ok: Boolean(res.ok), at: Date.now() };
      if (res.ok) {
        ui.toast(res.message);
        if (activeObj.kind === 'tool') {
          ui.bsAlloyId = pickBestMatchingAlloy(res.newLevel);
        }
      } else {
        ui.toast(res.reason || 'No se pudo completar la mejora.');
        if (activeObj.kind === 'tool' && res.newLevel) {
          ui.bsAlloyId = pickBestMatchingAlloy(res.newLevel);
        }
      }
      ui.refreshHUD();
      ui.renderModal();
    };
  }
}

// ============================================================================
// PESTAÑA 2: ENGARZAR GEMAS (POR INSTANCIA DE ARMA + QUITAR GEMA)
// ============================================================================
function renderGemsTab(ui, bodyEl) {
  const weapons = getWeaponInstancesForGems();
  const gemDefs = Object.values(WEAPON_GEMS);

  if (!ui.upgradeState) ui.upgradeState = { weaponId: null, weaponUid: null, gemId: null };
  const us = ui.upgradeState;

  let activeWeapon =
    weapons.find((w) => w.uid === us.weaponUid && w.id === us.weaponId) ||
    weapons.find((w) => w.id === us.weaponId) ||
    weapons[0] ||
    null;

  us.weaponId = activeWeapon?.id || null;
  us.weaponUid = activeWeapon?.uid || null;

  if (!us.gemId || !WEAPON_GEMS[us.gemId]) {
    const firstOwned = gemDefs.find((g) => (state.inventory?.[g.id] || 0) > 0);
    us.gemId = firstOwned ? firstOwned.id : gemDefs[0]?.id || null;
  }

  const activeGem = us.gemId ? WEAPON_GEMS[us.gemId] || null : null;
  const activeGemOwned = activeGem ? Math.max(0, state.inventory?.[activeGem.id] || 0) : 0;
  const sameGem = Boolean(activeWeapon?.currentGem && activeGem && activeWeapon.currentGem.id === activeGem.id);
  const canApply = Boolean(activeWeapon && activeGem && activeGemOwned >= 1 && !sameGem);
  const canUnsocket = Boolean(activeWeapon?.currentGem);

  bodyEl.innerHTML = `
    <div class="forge-hub">
      <section class="forge-list-col" aria-label="Armas y Gemas">
        <div class="forge-col-head">
          <span>1. Elegí Arma</span>
          <small>${weapons.length}</small>
        </div>
        <div class="forge-list-scroll">
          ${
            weapons.length === 0
              ? '<div class="forge-empty-note">Fabricá o equipá un arma para engarzar gemas.</div>'
              : weapons
                  .map((w) => {
                    const sel = activeWeapon && activeWeapon.uid === w.uid;
                    return `
                      <button
                        type="button"
                        class="forge-item-card ${sel ? 'is-selected' : ''}"
                        data-gem-weapon-id="${w.id}"
                        data-gem-weapon-uid="${w.uid}"
                      >
                        <span class="forge-item-ico rarity-${w.rarity} ${w.visualTier > 0 ? `refine-tier-${w.visualTier}` : ''}">${iconHTML(w.iconKey, 26)}</span>
                        <div class="forge-item-meta">
                          <div class="forge-item-title">${w.name}</div>
                          <div class="forge-item-sub">ATK ${w.atk}${w.currentGem ? ` · ♦ ${w.currentGem.name}` : ' · Sin gema'}</div>
                        </div>
                        <span class="forge-lv-badge">${w.isEquipped ? 'Equip.' : 'Mochila'}</span>
                      </button>
                    `;
                  })
                  .join('')
          }

          <div class="forge-subhead">2. Elegí Gema para Encastrar</div>
          ${gemDefs
            .map((g) => {
              const qty = Math.max(0, state.inventory?.[g.id] || 0);
              const sel = us.gemId === g.id;
              return `
                <button type="button" class="forge-item-card ${sel ? 'is-selected' : ''} ${qty === 0 ? 'is-unowned' : ''}" data-gem-pick="${g.id}">
                  <span class="forge-item-ico" style="border-color:${g.color}">${iconHTML(g.id, 24)}</span>
                  <div class="forge-item-meta">
                    <div class="forge-item-title item-glow-text item-cat-gem">${g.name}</div>
                    <div class="forge-item-sub">${g.bonusLabel} · <span class="item-role-pill item-glow-text item-cat-gem">Gema</span></div>
                  </div>
                  <span class="forge-lv-badge ${qty > 0 ? '' : 'locked'}">×${qty}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </section>

      <section class="forge-detail-col" aria-label="Vista previa de engarce">
        <div class="forge-detail-scroll">
          ${
            activeWeapon
              ? `
                <div class="forge-hero-card">
                  <div class="forge-hero-burst rarity-${activeWeapon.rarity} ${activeWeapon.visualTier > 0 ? `refine-tier-${activeWeapon.visualTier}` : ''}">
                    ${iconHTML(activeWeapon.iconKey, 46)}
                  </div>
                  <div class="forge-hero-info">
                    <div class="forge-hero-name">${activeWeapon.name}</div>
                    <div class="forge-hero-sub">
                      <span>ATK ${activeWeapon.atk}</span>
                      <span>· ${activeWeapon.isEquipped ? '★ Equipada' : 'En Mochila'}</span>
                      <span>· ${activeWeapon.currentGem ? `Actual: ${activeWeapon.currentGem.name}` : 'Ranura libre'}</span>
                    </div>
                  </div>
                </div>

                <div class="forge-stats-card">
                  <div class="forge-stat-row">
                    <span>Bono actual</span>
                    <strong>${activeWeapon.currentGem ? activeWeapon.currentGem.bonusLabel : 'Ninguno'}</strong>
                  </div>
                  <div class="forge-stat-row">
                    <span>Nuevo bono</span>
                    <strong class="forge-arrow-up">${activeGem ? activeGem.bonusLabel : 'Elegí una gema'}</strong>
                  </div>
                  ${
                    activeWeapon.currentGem && activeGem && !sameGem
                      ? '<div class="forge-empty-note" style="margin-top:2px">La gema anterior volverá automáticamente a tu inventario.</div>'
                      : ''
                  }
                </div>

                ${
                  activeGem
                    ? `
                      <div class="forge-section-lbl">Gema requerida</div>
                      <div class="forge-mats-stack">
                        ${renderMaterialRow(activeGem.id, activeGemOwned, 1)}
                      </div>
                    `
                    : ''
                }
              `
              : '<div class="forge-empty-note">Necesitás un arma equipada o en tu mochila para engarzar gemas.</div>'
          }
        </div>

        <div class="forge-cta-footer" style="display:flex;gap:6px">
          ${
            canUnsocket
              ? `<button type="button" id="forge-remove-gem" class="btn btn-ghost btn-lg" style="flex:0 0 auto;padding:8px 12px;font-size:12px">Quitar</button>`
              : ''
          }
          <button type="button" id="forge-apply-gem" class="btn btn-gold btn-lg forge-cta-btn" style="flex:1" ${canApply ? '' : 'disabled'}>
            <span>${sameGem ? 'Gema ya engarzada' : canApply ? 'Engarzar Gema' : 'Falta Gema'}</span>
          </button>
        </div>
      </section>
    </div>
  `;

  restoreScrollPositions(ui, bodyEl);

  bodyEl.querySelectorAll('[data-gem-weapon-uid]').forEach((btn) => {
    btn.onclick = () => {
      saveScrollPositions(ui, bodyEl, false);
      us.weaponId = btn.dataset.gemWeaponId;
      us.weaponUid = btn.dataset.gemWeaponUid;
      audio.playPlant();
      ui.renderModal();
    };
  });

  bodyEl.querySelectorAll('[data-gem-pick]').forEach((btn) => {
    btn.onclick = () => {
      saveScrollPositions(ui, bodyEl, true);
      us.gemId = btn.dataset.gemPick;
      audio.playPlant();
      ui.renderModal();
    };
  });

  bodyEl.querySelector('#forge-apply-gem')?.addEventListener('click', () => {
    if (!canApply || !activeWeapon || !activeGem) return;
    saveScrollPositions(ui, bodyEl, true);
    const res = crafting.socketWeaponGem(activeWeapon.id, activeGem.id, activeWeapon.uid);
    if (!res.ok) {
      ui.toast(res.reason || 'No se pudo engarzar la gema.');
      return;
    }
    heroPreview3D?.syncEquipment?.();
    ui.toast(`${activeGem.name} engarzada en ${activeWeapon.name} (${activeGem.bonusLabel})`);
    ui.refreshHUD();
    ui.renderModal();
  });

  bodyEl.querySelector('#forge-remove-gem')?.addEventListener('click', () => {
    if (!canUnsocket || !activeWeapon) return;
    saveScrollPositions(ui, bodyEl, true);
    const ok = crafting.unsocketWeaponGem(activeWeapon.id, activeWeapon.uid);
    if (!ok) {
      ui.toast('Sin espacio en tu inventario para recuperar la gema.');
      return;
    }
    heroPreview3D?.syncEquipment?.();
    ui.toast(`Gema extraída de ${activeWeapon.name}.`);
    ui.refreshHUD();
    ui.renderModal();
  });
}

// ============================================================================
// PESTAÑA 3: FORJAR LINGOTES (NV. 3)
// ============================================================================
function renderIngotsTab(ui, bodyEl) {
  if (!ui.bsIngotId || !BLACKSMITH_INGOT_RECIPES.some((r) => r.id === ui.bsIngotId)) {
    ui.bsIngotId = BLACKSMITH_INGOT_RECIPES[0]?.id || null;
  }

  const activeRec = BLACKSMITH_INGOT_RECIPES.find((r) => r.id === ui.bsIngotId) || BLACKSMITH_INGOT_RECIPES[0];
  const check = activeRec ? crafting.canForgeBlacksmithIngot(activeRec.id) : { ok: false, goldCost: 0 };
  const outItem = activeRec ? GameData.itemMap[activeRec.outputId] : null;
  const outMeta = getItemVisualMeta(outItem);
  const ownedOut = activeRec ? state.inventory?.[activeRec.outputId] || 0 : 0;
  const maxForgeable = activeRec ? getMaxIngotCount(activeRec, check.goldCost) : 0;

  bodyEl.innerHTML = `
    <div class="forge-hub">
      <section class="forge-list-col" aria-label="Lista de lingotes">
        <div class="forge-col-head">
          <span>Lingotes (Nv. 3)</span>
          <small>Mineral → Horno → Lingote</small>
        </div>
        <div class="forge-list-scroll">
          ${BLACKSMITH_INGOT_RECIPES.map((rec) => {
            const c = crafting.canForgeBlacksmithIngot(rec.id);
            const it = GameData.itemMap[rec.outputId];
            const meta = getItemVisualMeta(it);
            const qty = state.inventory?.[rec.outputId] || 0;
            const sel = activeRec && activeRec.id === rec.id;
            return `
              <button type="button" class="forge-item-card ${sel ? 'is-selected' : ''}" data-pick-ingot="${rec.id}">
                <span class="forge-item-ico rarity-${it?.rarity || 'rare'}">
                  ${iconHTML(it?.iconKey || rec.outputId, 26)}
                </span>
                <div class="forge-item-meta">
                  <div class="forge-item-title ${meta.cssClass}">${it?.name || rec.name}</div>
                  <div class="forge-item-sub">${c.ok ? '<span style="color:#5ce67a">● Listo para forjar</span>' : c.reason || 'Faltan materiales'}</div>
                </div>
                <span class="forge-lv-badge">×${qty}</span>
              </button>
            `;
          }).join('')}
        </div>
      </section>

      <section class="forge-detail-col" aria-label="Detalle del lingote">
        <div class="forge-detail-scroll">
          ${
            activeRec
              ? `
                <div class="forge-hero-card">
                  <div class="forge-hero-burst rarity-${outItem?.rarity || 'rare'}">
                    ${iconHTML(outItem?.iconKey || activeRec.outputId, 46)}
                  </div>
                  <div class="forge-hero-info">
                    <div class="forge-hero-name ${outMeta.cssClass}">${outItem?.name || activeRec.name}</div>
                    <div class="forge-hero-sub">
                      <span class="item-role-pill ${outMeta.cssClass}">${outMeta.label}</span>
                      <span>· Stock: ${ownedOut}</span>
                      <span style="color:#5ce67a">· +${activeRec.xp} XP</span>
                      ${maxForgeable > 1 ? `<span>· Podés forjar ×${maxForgeable}</span>` : ''}
                    </div>
                  </div>
                </div>

                <div class="forge-section-lbl">Materiales necesarios</div>
                <div class="forge-mats-stack">
                  ${activeRec.inputs
                    .map((inp) => renderMaterialRow(inp.id, state.inventory?.[inp.id] || 0, inp.qty))
                    .join('')}
                </div>

                ${
                  check.goldCost > 0
                    ? `
                      <div class="forge-cost-bar">
                        <span>Costo de forja:</span>
                        <strong class="${state.gold >= check.goldCost ? 'ok' : 'missing'}">${iconHTML('gold_coin', 16)} ${check.goldCost.toLocaleString('es-AR')}</strong>
                      </div>
                    `
                    : ''
                }
              `
              : ''
          }
        </div>

        <div class="forge-cta-footer">
          <button type="button" id="forge-do-ingot" class="btn btn-gold btn-lg forge-cta-btn" ${check.ok ? '' : 'disabled'}>
            ${iconHTML('lingote_bronce', 18)} <span>${check.ok ? 'Forjar Lingote' : check.reason || 'Faltan Materiales'}</span>
          </button>
        </div>
      </section>
    </div>
  `;

  restoreScrollPositions(ui, bodyEl);

  bodyEl.querySelectorAll('[data-pick-ingot]').forEach((btn) => {
    btn.onclick = () => {
      saveScrollPositions(ui, bodyEl, false);
      ui.bsIngotId = btn.dataset.pickIngot;
      audio.playPlant();
      ui.renderModal();
    };
  });

  bodyEl.querySelector('#forge-do-ingot')?.addEventListener('click', () => {
    if (!activeRec) return;
    saveScrollPositions(ui, bodyEl, true);
    const res = crafting.forgeBlacksmithIngot(activeRec.id);
    if (res.ok) {
      ui.toast(res.message);
      ui.refreshHUD();
      ui.renderModal();
    } else {
      ui.toast(res.reason || 'No se pudo forjar el lingote.');
    }
  });
}

// ============================================================================
// PESTAÑA 4: ASTILLERO (BARCO)
// ============================================================================
function renderShipTab(ui, bodyEl) {
  const hullList = GameData.shipUpgrades?.hull || [];
  const sailList = GameData.shipUpgrades?.sails || [];
  const hullLv = Math.max(1, Number(state.ship?.hull) || 1);
  const sailLv = Math.max(1, Number(state.ship?.sails) || 1);
  const curHull = hullList[Math.min(hullList.length - 1, hullLv - 1)] || { name: 'Casco Base', cargo: 20 };
  const nextHull = hullList[hullLv] || null;
  const curSail = sailList[Math.min(sailList.length - 1, sailLv - 1)] || { name: 'Vela Base', speed: 1, discount: 1 };
  const nextSail = sailList[sailLv] || null;

  if (!ui.bsShipPart || !['hull', 'sails'].includes(ui.bsShipPart)) ui.bsShipPart = 'hull';

  const isHull = ui.bsShipPart === 'hull';
  const curObj = isHull ? curHull : curSail;
  const nextObj = isHull ? nextHull : nextSail;
  const haveMat = nextObj?.reqItem ? state.inventory?.[nextObj.reqItem] || 0 : 0;
  const canUp =
    Boolean(nextObj) &&
    state.gold >= nextObj.cost &&
    (!nextObj.reqItem || haveMat >= nextObj.reqQty);

  const statsHtml = !nextObj
    ? '<div class="forge-empty-note" style="color:#7df59b">★ Mejora máxima alcanzada.</div>'
    : isHull
      ? `
        <div class="forge-stat-row">
          <span>Capacidad de Carga</span>
          <strong>${curHull.cargo} <em class="forge-arrow-up">→ ${nextHull.cargo}</em></strong>
        </div>
        <div class="forge-stat-row">
          <span>Nivel de Casco</span>
          <strong>Nv. ${hullLv} <em class="forge-arrow-up">→ Nv. ${hullLv + 1}</em></strong>
        </div>
      `
      : `
        <div class="forge-stat-row">
          <span>Velocidad de Viaje</span>
          <strong>${curSail.speed}× <em class="forge-arrow-up">→ ${nextSail.speed}×</em></strong>
        </div>
        <div class="forge-stat-row">
          <span>Costo de Pasaje</span>
          <strong>-${Math.round((1 - (curSail.discount ?? 1)) * 100)}% <em class="forge-arrow-up">→ -${Math.round((1 - (nextSail.discount ?? 1)) * 100)}%</em></strong>
        </div>
      `;

  bodyEl.innerHTML = `
    <div class="forge-hub">
      <section class="forge-list-col" aria-label="Partes del Barco">
        <div class="forge-col-head">
          <span>Mejoras del Barco</span>
          <small>Astillero</small>
        </div>
        <div class="forge-list-scroll">
          <button type="button" class="forge-item-card ${isHull ? 'is-selected' : ''}" data-ship-part="hull">
            <span class="forge-item-ico rarity-${getRarityForLevel(hullLv)}">${iconHTML('sail_ship', 26)}</span>
            <div class="forge-item-meta">
              <div class="forge-item-title">Casco · ${curHull.name}</div>
              <div class="forge-item-sub">Carga máx. ${curHull.cargo}</div>
            </div>
            <span class="forge-lv-badge">Nv. ${hullLv}</span>
          </button>

          <button type="button" class="forge-item-card ${!isHull ? 'is-selected' : ''}" data-ship-part="sails">
            <span class="forge-item-ico rarity-${getRarityForLevel(sailLv)}">${iconHTML('sail_ship', 26)}</span>
            <div class="forge-item-meta">
              <div class="forge-item-title">Velamen · ${curSail.name}</div>
              <div class="forge-item-sub">Velocidad ${curSail.speed}×</div>
            </div>
            <span class="forge-lv-badge">Nv. ${sailLv}</span>
          </button>
        </div>
      </section>

      <section class="forge-detail-col" aria-label="Detalle del Barco">
        <div class="forge-detail-scroll">
          <div class="forge-hero-card">
            <div class="forge-hero-burst rarity-rare">${iconHTML('sail_ship', 48)}</div>
            <div class="forge-hero-info">
              <div class="forge-hero-name">${nextObj ? nextObj.name : curObj.name}</div>
              <div class="forge-hero-sub">${isHull ? 'Casco Mercante' : 'Velamen del Egeo'}</div>
            </div>
          </div>

          <div class="forge-stats-card">${statsHtml}</div>

          ${
            nextObj
              ? `
                ${
                  nextObj.reqItem
                    ? `
                      <div class="forge-section-lbl">Material necesario</div>
                      <div class="forge-mats-stack">
                        ${renderMaterialRow(nextObj.reqItem, haveMat, nextObj.reqQty)}
                      </div>
                    `
                    : ''
                }
                <div class="forge-cost-bar">
                  <span>Costo de mejora:</span>
                  <strong class="${state.gold >= nextObj.cost ? 'ok' : 'missing'}">${iconHTML('gold_coin', 16)} ${nextObj.cost.toLocaleString('es-AR')}</strong>
                </div>
              `
              : ''
          }
        </div>

        <div class="forge-cta-footer">
          <button type="button" id="forge-do-ship" class="btn btn-gold btn-lg forge-cta-btn" ${canUp ? '' : 'disabled'}>
            ${iconHTML('sail_ship', 18)} <span>${!nextObj ? 'Nivel Máximo' : canUp ? 'Mejorar Barco' : 'Faltan Recursos'}</span>
          </button>
        </div>
      </section>
    </div>
  `;

  bodyEl.querySelectorAll('[data-ship-part]').forEach((btn) => {
    btn.onclick = () => {
      ui.bsShipPart = btn.dataset.shipPart;
      audio.playPlant();
      ui.renderModal();
    };
  });

  bodyEl.querySelector('#forge-do-ship')?.addEventListener('click', () => {
    const res = crafting.upgradeShip(ui.bsShipPart);
    if (res.ok) {
      ui.toast(`Barco mejorado: ${res.name}`);
      ui.refreshHUD();
      ui.renderModal();
    } else {
      ui.toast(res.reason || 'Recursos insuficientes');
    }
  });
}

export function renderUnifiedForgeModal(ui, titleEl, tabsEl, bodyEl, defaultTab = 'forge') {
  titleEl.textContent = 'Forja y Mejoras';

  const validTabs = ['forge', 'gems', 'ingots', 'ship'];
  if (!ui.blacksmithTab || !validTabs.includes(ui.blacksmithTab)) {
    ui.blacksmithTab = defaultTab;
  }

  const tabs = [
    { id: 'forge', label: 'Subir Nivel', iconKey: 'craft_anvil' },
    { id: 'gems', label: 'Engarzar Gemas', iconKey: 'rubi' },
    { id: 'ingots', label: 'Forjar Lingotes', iconKey: 'lingote_bronce' },
    { id: 'ship', label: 'Barco', iconKey: 'sail_ship' }
  ];

  tabsEl.innerHTML = '';
  tabsEl.classList.remove('hidden');
  tabsEl.setAttribute('role', 'tablist');
  for (const t of tabs) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(ui.blacksmithTab === t.id));
    b.className = `tab-btn ${ui.blacksmithTab === t.id ? 'active' : ''}`;
    b.innerHTML = `${iconHTML(t.iconKey, 16)} <span>${t.label}</span>`;
    b.onclick = () => {
      ui._forgeListScroll = 0;
      ui._forgeDetailScroll = 0;
      ui.blacksmithTab = t.id;
      audio.playPlant();
      ui.renderModal();
    };
    tabsEl.appendChild(b);
  }

  if (ui.blacksmithTab === 'gems') renderGemsTab(ui, bodyEl);
  else if (ui.blacksmithTab === 'ingots') renderIngotsTab(ui, bodyEl);
  else if (ui.blacksmithTab === 'ship') renderShipTab(ui, bodyEl);
  else renderLevelUpTab(ui, bodyEl);
}

export function renderBlacksmithModal(ui, titleEl, tabsEl, bodyEl) {
  renderUnifiedForgeModal(ui, titleEl, tabsEl, bodyEl, 'forge');
}
