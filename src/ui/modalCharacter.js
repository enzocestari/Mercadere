import {
  GameData,
  WEAPON_GEMS,
  state,
  getPlayerStats,
  getGearUpgradeLevel,
  getCargoUsed,
  getMaxCargo,
  getRankTitle,
  allocateAttribute,
  useConsumable
} from '../core/state.js';
import { crafting } from '../systems/crafting.js';
import { building } from '../systems/building.js';
import { audio } from '../core/audio.js';
import { iconHTML } from './icons.js';
import { heroPreview3D } from '../render/heroPreview3d.js';

const RARITY_LABELS = {
  common: 'Común',
  uncommon: 'Poco Común',
  rare: 'Raro',
  epic: 'Épico',
  mythic: 'Mítico'
};

const SLOT_LABELS = {
  weapon: 'Arma',
  helmet: 'Casco',
  armor: 'Coraza',
  gauntlets: 'Guanteletes',
  legs: 'Piernas',
  boots: 'Botas',
  shield: 'Escudo',
  amulet: 'Reliquia',
  tool: 'Herramienta'
};

function getGearObject(kind, id) {
  const map = {
    weapon: GameData.weapons,
    armor: GameData.armors,
    helmet: GameData.helmets,
    gauntlets: GameData.gauntlets,
    legs: GameData.legs,
    boots: GameData.boots,
    shield: GameData.shields,
    amulet: GameData.amulets
  }[kind];
  return map ? map[id] : null;
}

function getAllOwnedGearEntries() {
  const out = [];
  const pushList = (kind, list, dict) => {
    for (const id of list || []) {
      if (!id || id === 'none' || !dict[id]) continue;
      out.push({ kind, id, item: dict[id] });
    }
  };
  pushList('weapon', state.unlockedWeapons, GameData.weapons);
  pushList('helmet', state.unlockedHelmets, GameData.helmets);
  pushList('armor', state.unlockedArmors, GameData.armors);
  pushList('gauntlets', state.unlockedGauntlets, GameData.gauntlets);
  pushList('legs', state.unlockedLegs, GameData.legs);
  pushList('boots', state.unlockedBoots, GameData.boots);
  pushList('shield', state.unlockedShields, GameData.shields);
  pushList('amulet', state.unlockedAmulets, GameData.amulets);
  return out;
}

function isGearEquipped(kind, id) {
  if (kind === 'weapon') return state.equipment.weapon === id && state.equipment.activeHand === 'weapon';
  return state.equipment[kind] === id;
}

function buildStatsPanelHTML(stats, statSubTab) {
  const activeHand = state.equipment?.activeHand || 'none';
  const atkSpeedPct = Math.round(100 + (state.attributes.str - 1) * 4 + (stats.weaponRefinePlus || 0) * 5);
  const dps = Math.round(stats.atk * (atkSpeedPct / 100) * (1 + stats.critChance * 0.65));
  const dmgBlocked = stats.blockPct > 0 ? Math.round(stats.def * 1.4 + (stats.shield?.def || 0) * 4) : 0;

  const setBonusChips = (stats.activeSets || [])
    .map(
      (s) =>
        `<div style="padding:6px 8px;border-radius:4px;border:1px solid ${s.active ? '#4ade80' : '#8a6e3e'};background:rgba(20,16,12,0.88);font-size:10.5px">
          <strong style="color:${s.active ? '#86efac' : '#f5d27a'}">Set ${s.name} (${s.count}/${s.needed})</strong>
          <div style="color:#d6c4a0;margin-top:2px">${s.bonusDesc}</div>
        </div>`
    )
    .join('');

  const bodyHtml =
    statSubTab === 'secondary'
      ? `
        <div class="tq-stat-section-title"><span>Bonos de Set Activos</span></div>
        ${setBonusChips || '<div class="card-sub">Equipa piezas de un mismo set (ej. Guardia de la Llanura desde el Baúl MU) para activar su bono.</div>'}
        <div class="tq-stat-section-title" style="margin-top:6px"><span>Cinturón de Herramientas</span></div>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:5px">
          ${[
            { key: 'axe', label: 'Hacha', icon: 'tool_axe', lv: state.tools.axe },
            { key: 'pickaxe', label: 'Pico', icon: 'tool_pickaxe', lv: state.tools.pickaxe },
            { key: 'hoe', label: 'Pala', icon: 'tool_hoe', lv: state.tools.hoe },
            { key: 'hammer', label: 'Martillo', icon: 'workbench', lv: state.tools.hammer }
          ]
            .map(
              (t) => `
              <button type="button" class="tq-pouch-btn ${activeHand === t.key ? 'active' : ''}" data-set-hand="${activeHand === t.key ? 'none' : t.key}" ${t.lv <= 0 ? 'disabled style="opacity:0.4"' : ''} style="justify-content:center;padding:6px">
                ${iconHTML(t.icon, 16)} <span>${t.label} Nv.${t.lv}</span>
              </button>
            `
            )
            .join('')}
        </div>
        <div class="tq-stat-section-title" style="margin-top:6px"><span>Comercio y Economía</span></div>
        <div class="tq-stat-row"><span>Bono de Venta</span><span class="tq-val-num">+${Math.round((stats.tradeBonus - 1) * 100)}%</span></div>
        <div class="tq-stat-row"><span>Prob. Crítico</span><span class="tq-val-num">${Math.round(stats.critChance * 100)}%</span></div>
        <div class="tq-stat-row"><span>Capacidad Bodega</span><span class="tq-val-num">${getCargoUsed()} / ${getMaxCargo()}</span></div>
        <div class="tq-stat-row"><span>Velocidad</span><span class="tq-val-num">${stats.speed}</span></div>
      `
      : `
        <div class="tq-char-header">
          <div>
            <div class="tq-char-name">Héroe del Egeo</div>
            <div class="tq-char-class">${getRankTitle()}</div>
          </div>
          <div style="text-align:right;font-size:10.5px;line-height:1.25">
            <div>Nivel : <strong style="color:#fff4d4">${state.level}</strong></div>
            <div style="color:#c4b292">XP : ${state.xp} / ${state.level * 120}</div>
          </div>
        </div>

        <div class="tq-stat-section-title">
          <span>Atributos</span>
          <span style="color:${state.attrPoints > 0 ? '#4ade80' : '#9c8b70'};font-size:10px">${state.attrPoints} Puntos Disp.</span>
        </div>

        <div class="tq-stat-row">
          <span><button type="button" class="tq-plus-btn" data-attr="vit" ${state.attrPoints > 0 ? '' : 'disabled'}>+</button>Salud</span>
          <span class="tq-val-hp">${Math.round(state.hp)} / ${stats.maxHp}</span>
        </div>
        <div class="tq-stat-row">
          <span><button type="button" class="tq-plus-btn" data-attr="trade" ${state.attrPoints > 0 ? '' : 'disabled'}>+</button>Energía</span>
          <span class="tq-val-en">${Math.round(state.energy)} / ${stats.maxEnergy}</span>
        </div>
        <div class="tq-stat-row">
          <span><button type="button" class="tq-plus-btn" data-attr="str" ${state.attrPoints > 0 ? '' : 'disabled'}>+</button>Fuerza</span>
          <span class="tq-val-num">${state.attributes.str}</span>
        </div>
        <div class="tq-stat-row">
          <span><button type="button" class="tq-plus-btn" data-attr="vit" ${state.attrPoints > 0 ? '' : 'disabled'}>+</button>Vitalidad</span>
          <span class="tq-val-num">${state.attributes.vit}</span>
        </div>
        <div class="tq-stat-row">
          <span><button type="button" class="tq-plus-btn" data-attr="trade" ${state.attrPoints > 0 ? '' : 'disabled'}>+</button>Comercio</span>
          <span class="tq-val-num">${state.attributes.trade}</span>
        </div>

        <div class="tq-stat-section-title"><span>Resistencias</span></div>
        <div class="tq-resist-row">
          <div class="tq-resist-cell"><div class="tq-resist-orb" style="background:radial-gradient(#f97316,#7c2d12)">🔥</div><span class="tq-resist-val">${Math.min(80, stats.wearResistPct)}%</span></div>
          <div class="tq-resist-cell"><div class="tq-resist-orb" style="background:radial-gradient(#38bdf8,#0c4a6e)">❄️</div><span class="tq-resist-val">0%</span></div>
          <div class="tq-resist-cell"><div class="tq-resist-orb" style="background:radial-gradient(#c084fc,#581c87)">⚡</div><span class="tq-resist-val">0%</span></div>
          <div class="tq-resist-cell"><div class="tq-resist-orb" style="background:radial-gradient(#4ade80,#14532d)">💧</div><span class="tq-resist-val">${stats.wearResistPct}%</span></div>
          <div class="tq-resist-cell"><div class="tq-resist-orb" style="background:radial-gradient(#ef4444,#7f1d1d)">🛡</div><span class="tq-resist-val">${stats.blockPct || 0}%</span></div>
        </div>

        <div class="tq-stat-section-title"><span>Ofensa</span></div>
        <div class="tq-stat-row"><span>Daño Promedio</span><span class="tq-val-num">${stats.atk}</span></div>
        <div class="tq-stat-row"><span>Vel. de Ataque</span><span class="tq-val-num">${atkSpeedPct}%</span></div>
        <div class="tq-stat-row"><span>Daño por Segundo (DPS)</span><span class="tq-val-num">${dps}</span></div>

        <div class="tq-stat-section-title"><span>Defensa</span></div>
        <div class="tq-stat-row"><span>Armadura Combinada</span><span class="tq-val-num">${stats.def}</span></div>
        <div class="tq-stat-row"><span>Prob. de Bloqueo</span><span class="tq-val-num">${stats.blockPct || 0}%</span></div>
        <div class="tq-stat-row"><span>Daño Bloqueado</span><span class="tq-val-num">${dmgBlocked}</span></div>
      `;

  return `
    <div class="tq-stat-tabs">
      <button type="button" class="tq-stat-tab ${statSubTab === 'primary' ? 'active' : ''}" data-tq-stat-tab="primary">Primarias</button>
      <button type="button" class="tq-stat-tab ${statSubTab === 'secondary' ? 'active' : ''}" data-tq-stat-tab="secondary">Secundarias</button>
    </div>
    <div class="tq-stats-body">${bodyHtml}</div>
  `;
}

export function renderCharacterModal(ui, titleEl, tabsEl, bodyEl) {
  const vaultCount = (state.armoryVault || []).length;
  const titles = {
    hero: `Personaje (${getCargoUsed()}/${getMaxCargo()})`,
    stats: `Estadísticas · Nv.${state.level}`,
    vault: `Baúl MU (${vaultCount}/64)`,
    armory: 'Catálogo de 8 Sets'
  };
  titleEl.textContent = titles[ui.charTab] || titles.hero;

  const tabs = [
    { id: 'hero', label: 'Equipo', iconKey: 'hero_shield' },
    { id: 'stats', label: `Stats${state.attrPoints > 0 ? ` +${state.attrPoints}` : ''}`, iconKey: 'quest_scroll' },
    { id: 'vault', label: `Baúl MU (${vaultCount})`, iconKey: 'storage_chest' },
    { id: 'armory', label: '8 Sets', iconKey: 'gl_chest' }
  ];

  for (const t of tabs) {
    const b = document.createElement('button');
    b.className = `tab-btn ${ui.charTab === t.id ? 'active' : ''}`;
    b.innerHTML = `${iconHTML(t.iconKey, 15)} <span>${t.label}</span>`;
    b.onclick = () => {
      ui.charTab = t.id;
      ui.renderModal();
    };
    tabsEl.appendChild(b);
  }

  if (ui.charTab === 'stats') {
    renderStatsOnlyTab(ui, bodyEl);
    return;
  }
  if (ui.charTab === 'vault') {
    renderMuVaultTab(ui, bodyEl);
    return;
  }
  if (ui.charTab === 'armory') {
    renderArmorySetsTab(ui, bodyEl);
    return;
  }

  renderTitanQuestCharacterTab(ui, bodyEl);
}

// ============================================================================
// TAB 1: PERSONAJE E INVENTARIO ESTILO TITAN QUEST
// ============================================================================
function renderTitanQuestCharacterTab(ui, bodyEl) {
  const stats = getPlayerStats();
  const statSubTab = ui.tqStatTab || 'primary';
  const bagFilter = ui.bagFilter || 'gear';
  const activeSlot = ui.activeEquipSlot || null;
  const activeHand = state.equipment?.activeHand || 'none';

  const ownedTools = Object.entries(state.tools || {}).filter(([, lv]) => lv > 0);
  const ownedGear = getAllOwnedGearEntries();
  const allEntries = Object.entries(state.inventory).filter(([, q]) => q > 0);
  const gemIds = new Set(Object.keys(WEAPON_GEMS));
  const questItemIds = new Set(
    (GameData.quests || []).flatMap((q) => [q.targetItem, q.itemId, q.reqItem]).filter(Boolean)
  );

  // Quick equip / gem drawer when tapping a slot
  let quickEquipHtml = '';
  if (activeSlot) {
    const slotCfg = {
      weapon: { title: 'Armas y Gemas', list: state.unlockedWeapons || [], map: GameData.weapons, cur: state.equipment.weapon },
      armor: { title: 'Corazas', list: state.unlockedArmors || [], map: GameData.armors, cur: state.equipment.armor },
      helmet: { title: 'Cascos', list: ['none', ...(state.unlockedHelmets || [])], map: GameData.helmets, cur: state.equipment.helmet },
      gauntlets: { title: 'Guanteletes', list: ['none', ...(state.unlockedGauntlets || [])], map: GameData.gauntlets, cur: state.equipment.gauntlets },
      legs: { title: 'Piernas / Quijotes', list: ['none', ...(state.unlockedLegs || [])], map: GameData.legs, cur: state.equipment.legs },
      boots: { title: 'Botas', list: ['none', ...(state.unlockedBoots || [])], map: GameData.boots, cur: state.equipment.boots },
      shield: { title: 'Escudos', list: ['none', ...(state.unlockedShields || [])], map: GameData.shields, cur: state.equipment.shield },
      amulet: { title: 'Reliquias', list: state.unlockedAmulets || [], map: GameData.amulets, cur: state.equipment.amulet },
      gem: { title: 'Engarzar Gema en Arma', list: [], map: {}, cur: '' }
    }[activeSlot];

    if (slotCfg) {
      const chips = slotCfg.list
        .map((id) => {
          const item = slotCfg.map[id];
          if (!item) return '';
          const eq = slotCfg.cur === id && (activeSlot !== 'weapon' || activeHand !== 'none');
          const plusLv = activeSlot === 'weapon' ? Math.max(0, getGearUpgradeLevel('weapon', id) - 1) : 0;
          return `
            <button type="button" class="mu-quick-chip rarity-${item.rarity || 'common'} ${eq ? 'equipped' : ''}" data-quick-eq="${activeSlot}:${id}">
              ${iconHTML(item.iconKey, 20)}
              <span>${item.name}${plusLv > 0 ? ` +${plusLv}` : ''}${eq ? ' ✓' : ''}</span>
            </button>
          `;
        })
        .join('');

      const emptyHandBtn =
        activeSlot === 'weapon'
          ? `<button type="button" class="mu-quick-chip ${activeHand === 'none' ? 'equipped' : ''}" data-set-hand="none"><span>Mano vacía${activeHand === 'none' ? ' ✓' : ''}</span></button>`
          : '';

      let gemHtml = '';
      if ((activeSlot === 'weapon' || activeSlot === 'gem') && stats.weapon && stats.weapon.id !== 'none') {
        const curGem = stats.weaponGem;
        const gemBtns = Object.values(WEAPON_GEMS)
          .map((g) => {
            const qty = state.inventory[g.id] || 0;
            const isCur = curGem?.id === g.id;
            return `
              <button type="button" class="mu-quick-chip ${isCur ? 'equipped' : ''}" data-socket-gem="${g.id}" ${qty <= 0 && !isCur ? 'disabled style="opacity:0.42"' : ''} title="${g.bonusLabel}">
                <span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${g.color};box-shadow:0 0 6px ${g.color}"></span>
                <span>${g.name} (${qty})</span>
              </button>
            `;
          })
          .join('');
        gemHtml = `
          <div style="${activeSlot === 'weapon' ? 'margin-top:6px;padding-top:6px;border-top:1px solid rgba(198,159,89,0.22)' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;font-size:10.5px;color:#e4cfa4">
              <span>Gema en ${stats.weapon.name}: ${curGem ? `<strong style="color:${curGem.color}">${curGem.name} (${curGem.bonusLabel})</strong>` : 'Vacía'}</span>
              ${curGem ? '<button type="button" class="btn btn-ghost btn-sm" id="btn-unsocket-gem" style="padding:2px 6px;font-size:10px">Quitar</button>' : ''}
            </div>
            <div class="mu-quick-equip-row">${gemBtns}</div>
          </div>
        `;
      } else if (activeSlot === 'gem') {
        gemHtml = '<div class="card-sub">Equipa primero un arma para poder engarzar gemas.</div>';
      }

      quickEquipHtml = `
        <div class="mu-quick-equip" style="margin-top:6px;background:rgba(12,10,8,0.94);border:1px solid #b58d46;border-radius:5px;padding:7px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;font-size:11px;font-weight:700;color:#f5d27a">
            <span>${slotCfg.title}</span>
            <div style="display:flex;gap:4px">
              <button type="button" class="btn btn-primary btn-sm" id="btn-jump-vault" style="padding:2px 7px;font-size:10px">Baúl MU</button>
              <button type="button" class="btn btn-ghost btn-sm" id="btn-close-quick-eq" style="padding:2px 7px;font-size:10px">✕</button>
            </div>
          </div>
          ${activeSlot !== 'gem' ? `<div class="mu-quick-equip-row">${chips}${emptyHandBtn || ''}${!chips ? '<span class="card-sub">Saca equipo del Baúl MU o forjalo en tu mesa.</span>' : ''}</div>` : ''}
          ${gemHtml}
        </div>
      `;
    }
  }

  // Build bottom grid cells for active pouch
  const cellsHtml = [];
  let inspectorHtml = '<span class="card-sub">Toca una casilla para equipar, desequipar, usar o guardar en el Baúl MU.</span>';

  if (bagFilter === 'gear') {
    const combinedGear = [];
    for (const entry of ownedGear) {
      const plus = entry.kind === 'weapon' ? Math.max(0, getGearUpgradeLevel('weapon', entry.id) - 1) : 0;
      combinedGear.push({
        selKey: `gear:${entry.kind}:${entry.id}`,
        kind: entry.kind,
        id: entry.id,
        name: entry.item.name,
        desc: entry.item.desc || '',
        iconKey: entry.item.iconKey,
        rarity: entry.item.rarity || 'common',
        badge: plus > 0 ? `+${plus}` : `T${entry.item.tier || 1}`,
        qtyLabel: isGearEquipped(entry.kind, entry.id) ? 'ON' : SLOT_LABELS[entry.kind]?.slice(0, 4) || '',
        equipped: isGearEquipped(entry.kind, entry.id),
        item: entry.item
      });
    }
    for (const [toolKey, lv] of ownedTools) {
      const tDef = GameData.tools[toolKey];
      const eq = activeHand === toolKey;
      combinedGear.push({
        selKey: `tool:${toolKey}`,
        kind: 'tool',
        id: toolKey,
        name: `${tDef?.name || toolKey} (Nv.${lv})`,
        desc: 'Herramienta de recolección. Empuñala en la mano derecha.',
        iconKey: tDef?.iconKey || 'tool_pickaxe',
        rarity: lv >= 5 ? 'epic' : lv >= 3 ? 'rare' : lv >= 2 ? 'uncommon' : 'common',
        badge: `N${lv}`,
        qtyLabel: eq ? 'ON' : 'HERR',
        equipped: eq
      });
    }

    if (!ui.tqSelectedKey || !combinedGear.some((g) => g.selKey === ui.tqSelectedKey)) {
      ui.tqSelectedKey = combinedGear[0]?.selKey || null;
    }
    const selGear = combinedGear.find((g) => g.selKey === ui.tqSelectedKey) || null;

    const slotsCount = Math.max(18, Math.ceil(combinedGear.length / 6) * 6);
    for (let i = 0; i < slotsCount; i++) {
      const g = combinedGear[i];
      if (!g) {
        cellsHtml.push('<div class="tq-cell" aria-hidden="true"></div>');
        continue;
      }
      cellsHtml.push(`
        <button type="button" class="tq-cell has-item ${g.equipped ? 'is-equipped' : ''} ${ui.tqSelectedKey === g.selKey ? 'selected' : ''}" data-tq-sel="${g.selKey}" title="${g.name}">
          <span class="tq-cell-badge">${g.badge}</span>
          ${iconHTML(g.iconKey, 30)}
          <span class="tq-cell-qty">${g.qtyLabel}</span>
        </button>
      `);
    }

    if (selGear) {
      const canDeposit = selGear.kind !== 'tool' && selGear.kind !== 'amulet' && selGear.id !== 'tunica_viajero';
      const statSummary = selGear.item
        ? [
            selGear.item.atk ? `+${selGear.item.atk} ATK` : '',
            selGear.item.def ? `+${selGear.item.def} DEF` : '',
            selGear.item.bonusHp ? `+${selGear.item.bonusHp} HP` : '',
            selGear.item.blockPct ? `+${selGear.item.blockPct}% Bloq` : ''
          ]
            .filter(Boolean)
            .join(' · ')
        : '';

      const eqBtnLabel = selGear.equipped ? 'Desequipar' : 'Equipar';
      const eqBtnAction =
        selGear.kind === 'tool'
          ? `data-set-hand="${selGear.equipped ? 'none' : selGear.id}"`
          : `data-quick-eq="${selGear.kind}:${selGear.equipped && selGear.kind !== 'armor' ? 'none' : selGear.id}"`;

      inspectorHtml = `
        <div class="tq-inspector-head">
          ${iconHTML(selGear.iconKey, 34)}
          <div class="tq-inspector-info">
            <div style="font-weight:800;font-size:12px;color:#fff4d4">${selGear.name}</div>
            ${statSummary ? `<div style="font-size:10.5px;color:#86efac;font-weight:700">${statSummary}</div>` : ''}
            <div class="card-sub" style="font-size:10px">${selGear.desc}</div>
          </div>
        </div>
        <div class="tq-inspector-actions">
          <button type="button" class="btn ${selGear.equipped ? 'btn-ghost' : 'btn-gold'} btn-sm" ${eqBtnAction}>${eqBtnLabel}</button>
          ${canDeposit ? `<button type="button" class="btn btn-primary btn-sm" data-deposit-vault="${selGear.kind}:${selGear.id}">Guardar en Baúl MU</button>` : ''}
        </div>
      `;
    } else {
      inspectorHtml = `
        <div class="card-sub">No tenés equipo en tu bolsa. Abrí el <strong>Baúl MU</strong> para sacar el Set Guardia de la Llanura o armas para probar.</div>
        <div class="tq-inspector-actions">
          <button type="button" class="btn btn-primary btn-sm" id="btn-empty-open-vault">Abrir Baúl MU</button>
        </div>
      `;
    }
  } else {
    const filtered = allEntries.filter(([id]) => {
      const it = GameData.itemMap[id];
      if (!it) return false;
      if (bagFilter === 'consumable_upg') {
        return it.category === 'consumable' || gemIds.has(id) || it.category === 'ingot' || it.category === 'refined';
      }
      if (bagFilter === 'quest') {
        return it.category === 'quest' || it.category === 'monster' || questItemIds.has(id);
      }
      if (bagFilter === 'material') {
        return it.category !== 'consumable' && !gemIds.has(id) && it.category !== 'quest';
      }
      return true;
    });

    if (!ui.selectedBagItemId || !filtered.some(([id]) => id === ui.selectedBagItemId)) {
      ui.selectedBagItemId = filtered[0]?.[0] || null;
    }
    const selItem = ui.selectedBagItemId ? GameData.itemMap[ui.selectedBagItemId] : null;
    const selQty = selItem ? state.inventory[selItem.id] || 0 : 0;

    const slotsCount = Math.max(18, Math.ceil(filtered.length / 6) * 6);
    for (let i = 0; i < slotsCount; i++) {
      const entry = filtered[i];
      if (!entry) {
        cellsHtml.push('<div class="tq-cell" aria-hidden="true"></div>');
        continue;
      }
      const [id, qty] = entry;
      const item = GameData.itemMap[id];
      if (!item) {
        cellsHtml.push('<div class="tq-cell" aria-hidden="true"></div>');
        continue;
      }
      const badge = gemIds.has(id) ? 'GEMA' : item.category === 'building' ? 'OBRA' : '';
      cellsHtml.push(`
        <button type="button" class="tq-cell has-item ${ui.selectedBagItemId === id ? 'selected' : ''}" data-sel-bag="${id}" title="${item.name}">
          ${badge ? `<span class="tq-cell-badge">${badge}</span>` : ''}
          ${iconHTML(item.iconKey, 30)}
          <span class="tq-cell-qty">${qty}</span>
        </button>
      `);
    }

    if (selItem && selQty > 0) {
      let actionBtn = '';
      if (selItem.category === 'consumable') {
        actionBtn = '<button type="button" class="btn btn-success btn-sm" id="btn-bag-use">Usar ahora</button>';
      } else if (selItem.category === 'building') {
        actionBtn = '<button type="button" class="btn btn-gold btn-sm" id="btn-bag-place">Colocar en Isla</button>';
      } else if (selItem.category === 'seed') {
        actionBtn = '<button type="button" class="btn btn-gold btn-sm" id="btn-bag-seed">Equipar Semilla</button>';
      } else if (gemIds.has(selItem.id) && stats.weapon && stats.weapon.id !== 'none') {
        actionBtn = `<button type="button" class="btn btn-gold btn-sm" data-socket-gem="${selItem.id}">Engarzar en ${stats.weapon.name}</button>`;
      }
      inspectorHtml = `
        <div class="tq-inspector-head">
          ${iconHTML(selItem.iconKey, 34)}
          <div class="tq-inspector-info">
            <div style="font-weight:800;font-size:12px;color:#fff4d4">${selItem.name} ×${selQty} <span style="font-size:10px;color:#d6c096">(${RARITY_LABELS[selItem.rarity] || 'Común'})</span></div>
            <div class="card-sub" style="font-size:10px">${selItem.desc || ''}</div>
          </div>
        </div>
        ${actionBtn ? `<div class="tq-inspector-actions">${actionBtn}</div>` : ''}
      `;
    }
  }

  const gemDotColor = stats.weaponGem?.color || null;

  const wrap = document.createElement('div');
  wrap.className = 'tq-frame';
  wrap.innerHTML = `
    <div class="tq-meander"></div>
    <div class="tq-top-grid">
      <!-- IZQUIERDA: PAPERDOLL 3D TITAN QUEST (SIMÉTRICO SIN SOLAPAMIENTOS) -->
      <div class="tq-paperdoll-panel">
        <div class="tq-doll-grid">
          <!-- Columna Izquierda: Arma + Manos + Piernas + Reliquia -->
          <div class="tq-slot-col">
            <div class="tq-set-toggle" title="Cambiar entre Arma (I) y Mano Vacía (II)">
              <button type="button" class="tq-set-orb ${activeHand === 'weapon' ? 'active' : ''}" data-set-hand="weapon">I</button>
              <button type="button" class="tq-set-orb ${activeHand === 'none' ? 'active' : ''}" data-set-hand="none">II</button>
            </div>
            <button type="button" class="tq-slot tall ${stats.hasWeaponEquipped ? 'filled' : ''} ${activeSlot === 'weapon' ? 'active-slot' : ''}" data-open-slot="weapon" title="${stats.weapon.name}">
              <span class="tq-slot-tag">Arma</span>
              ${iconHTML(stats.weapon.iconKey, 38)}
              ${stats.weaponRefinePlus > 0 ? `<span class="tq-slot-plus">+${stats.weaponRefinePlus}</span>` : ''}
            </button>
            <button type="button" class="tq-slot ${stats.gauntlets.id !== 'none' ? 'filled' : ''} ${activeSlot === 'gauntlets' ? 'active-slot' : ''}" data-open-slot="gauntlets" title="${stats.gauntlets.name}">
              <span class="tq-slot-tag">Manos</span>
              ${iconHTML(stats.gauntlets.iconKey, 34)}
            </button>
            <button type="button" class="tq-slot ${stats.legs.id !== 'none' ? 'filled' : ''} ${activeSlot === 'legs' ? 'active-slot' : ''}" data-open-slot="legs" title="${stats.legs.name}">
              <span class="tq-slot-tag">Piern</span>
              ${iconHTML(stats.legs.iconKey, 34)}
            </button>
            <button type="button" class="tq-slot ${stats.amulet.id !== 'none' ? 'filled' : ''} ${activeSlot === 'amulet' ? 'active-slot' : ''}" data-open-slot="amulet" title="${stats.amulet.name}">
              <span class="tq-slot-tag">Reliq</span>
              ${iconHTML(stats.amulet.iconKey, 30)}
            </button>
          </div>

          <!-- Centro: Casco + Visor 3D Rotatorio del Héroe -->
          <div class="tq-center-col">
            <div class="tq-head-row">
              <button type="button" class="tq-slot ${stats.helmet.id !== 'none' ? 'filled' : ''} ${activeSlot === 'helmet' ? 'active-slot' : ''}" data-open-slot="helmet" title="${stats.helmet.name}">
                <span class="tq-slot-tag">Casco</span>
                ${iconHTML(stats.helmet.iconKey, 36)}
              </button>
            </div>
            <div class="tq-3d-stage">
              <div id="tq-hero-3d-host" class="tq-hero-3d-host" title="Arrastra para rotar al héroe"></div>
              <button type="button" class="tq-rot-btn left" id="tq-rot-left" title="Girar izquierda">⟲</button>
              <button type="button" class="tq-rot-btn right" id="tq-rot-right" title="Girar derecha">⟳</button>
            </div>
          </div>

          <!-- Columna Derecha: Escudo + Coraza + Botas + Gema -->
          <div class="tq-slot-col">
            <div class="tq-set-toggle">
              <button type="button" class="tq-set-orb ${stats.shield.id !== 'none' ? 'active' : ''}" data-open-slot="shield" title="Escudo">🛡</button>
            </div>
            <button type="button" class="tq-slot tall ${stats.shield.id !== 'none' ? 'filled' : ''} ${activeSlot === 'shield' ? 'active-slot' : ''}" data-open-slot="shield" title="${stats.shield.name}">
              <span class="tq-slot-tag">Escudo</span>
              ${iconHTML(stats.shield.iconKey, 38)}
            </button>
            <button type="button" class="tq-slot ${stats.armor.id !== 'tunica_viajero' ? 'filled' : ''} ${activeSlot === 'armor' ? 'active-slot' : ''}" data-open-slot="armor" title="${stats.armor.name}">
              <span class="tq-slot-tag">Coraza</span>
              ${iconHTML(stats.armor.iconKey, 34)}
            </button>
            <button type="button" class="tq-slot ${stats.boots.id !== 'none' ? 'filled' : ''} ${activeSlot === 'boots' ? 'active-slot' : ''}" data-open-slot="boots" title="${stats.boots.name}">
              <span class="tq-slot-tag">Botas</span>
              ${iconHTML(stats.boots.iconKey, 34)}
            </button>
            <button type="button" class="tq-slot ${gemDotColor ? 'filled' : ''} ${activeSlot === 'gem' ? 'active-slot' : ''}" data-open-slot="gem" title="${stats.weaponGem ? `Gema: ${stats.weaponGem.name}` : 'Engarzar Gema'}">
              <span class="tq-slot-tag">Gema</span>
              ${
                gemDotColor
                  ? `<span style="width:18px;height:18px;border-radius:50%;background:${gemDotColor};box-shadow:0 0 10px ${gemDotColor};border:1.5px solid #fff"></span>`
                  : `<span style="font-size:15px;opacity:0.45">💎</span>`
              }
            </button>
          </div>
        </div>

        ${quickEquipHtml}

        <!-- Barra de Oro y Bolsas estilo Titan Quest -->
        <div class="tq-gold-bar">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <div class="tq-gold-readout">${iconHTML('gold_coin', 14)} <span>${state.gold.toLocaleString('es-AR')}</span></div>
            <div style="font-size:10px;color:#d7c39c">ATK <strong style="color:#fff">${stats.atk}</strong> · DEF <strong style="color:#86efac">${stats.def}</strong></div>
          </div>
          <div class="tq-pouches">
            <button type="button" class="tq-pouch-btn ${bagFilter === 'gear' ? 'active' : ''}" data-bag-filter="gear">Equipo</button>
            <button type="button" class="tq-pouch-btn ${bagFilter === 'consumable_upg' ? 'active' : ''}" data-bag-filter="consumable_upg">Pociones</button>
            <button type="button" class="tq-pouch-btn ${bagFilter === 'quest' ? 'active' : ''}" data-bag-filter="quest">Misiones</button>
            <button type="button" class="tq-pouch-btn ${bagFilter === 'material' ? 'active' : ''}" data-bag-filter="material">Recursos</button>
          </div>
        </div>
      </div>

      <!-- DERECHA (SOLO EN PANTALLA ANCHA; EN MÓVIL ESTÁ EN LA PESTAÑA STATS) -->
      <div class="tq-stats-panel tq-desktop-stats">
        ${buildStatsPanelHTML(stats, statSubTab)}
      </div>
    </div>

    <!-- ABAJO: GRILLA DE INVENTARIO TITAN QUEST -->
    <div class="tq-bag-section">
      <div class="tq-grid">${cellsHtml.join('')}</div>
      <div class="tq-inspector">${inspectorHtml}</div>
    </div>
  `;

  bodyEl.appendChild(wrap);

  // Montar visor 3D en vivo del héroe
  const hostEl = wrap.querySelector('#tq-hero-3d-host');
  if (hostEl) heroPreview3D.mount(hostEl);

  wrap.querySelector('#tq-rot-left')?.addEventListener('click', () => heroPreview3D.rotateBy(-0.55));
  wrap.querySelector('#tq-rot-right')?.addEventListener('click', () => heroPreview3D.rotateBy(0.55));

  const applyEquipClick = (slot, id) => {
    if (slot === 'weapon') crafting.equipWeapon(id);
    else if (slot === 'armor') crafting.equipArmor(id);
    else if (slot === 'amulet') crafting.equipAmulet(id);
    else crafting.equipSlot(slot, id);
    heroPreview3D.syncEquipment();
    ui.refreshHUD();
    ui.renderModal();
  };

  wrap.querySelectorAll('[data-open-slot]').forEach((btn) => {
    btn.onclick = () => {
      const slot = btn.dataset.openSlot;
      ui.activeEquipSlot = ui.activeEquipSlot === slot ? null : slot;
      ui.renderModal();
    };
  });

  wrap.querySelector('#btn-close-quick-eq')?.addEventListener('click', () => {
    ui.activeEquipSlot = null;
    ui.renderModal();
  });

  wrap.querySelector('#btn-jump-vault')?.addEventListener('click', () => {
    ui.charTab = 'vault';
    ui.renderModal();
  });

  wrap.querySelector('#btn-empty-open-vault')?.addEventListener('click', () => {
    ui.charTab = 'vault';
    ui.renderModal();
  });

  wrap.querySelectorAll('[data-tq-stat-tab]').forEach((btn) => {
    btn.onclick = () => {
      ui.tqStatTab = btn.dataset.tqStatTab;
      ui.renderModal();
    };
  });

  wrap.querySelectorAll('[data-quick-eq]').forEach((btn) => {
    btn.onclick = () => {
      const [slot, id] = btn.dataset.quickEq.split(':');
      applyEquipClick(slot, id);
    };
  });

  wrap.querySelectorAll('[data-set-hand]').forEach((btn) => {
    btn.onclick = () => {
      if (crafting.setActiveHand(btn.dataset.setHand)) {
        heroPreview3D.syncEquipment();
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });

  wrap.querySelectorAll('[data-deposit-vault]').forEach((btn) => {
    btn.onclick = () => {
      const [kind, id] = btn.dataset.depositVault.split(':');
      if (crafting.depositToVault(kind, id)) {
        ui.toast('Guardado en el Baúl MU.');
        heroPreview3D.syncEquipment();
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });

  wrap.querySelectorAll('[data-socket-gem]').forEach((btn) => {
    btn.onclick = () => {
      const gemId = btn.dataset.socketGem;
      const res = crafting.socketWeaponGem(state.equipment.weapon, gemId);
      if (res.ok) {
        const g = WEAPON_GEMS[gemId];
        ui.toast(`Gema engarzada: ${g?.name || gemId} (${g?.bonusLabel || ''})`);
        heroPreview3D.syncEquipment();
        ui.refreshHUD();
        ui.renderModal();
      } else if (res.reason) {
        ui.toast(res.reason);
      }
    };
  });

  wrap.querySelector('#btn-unsocket-gem')?.addEventListener('click', () => {
    if (crafting.unsocketWeaponGem(state.equipment.weapon)) {
      ui.toast('Gema retirada y devuelta a tu mochila.');
      heroPreview3D.syncEquipment();
      ui.refreshHUD();
      ui.renderModal();
    }
  });

  wrap.querySelectorAll('[data-attr]').forEach((btn) => {
    btn.onclick = () => {
      if (allocateAttribute(btn.dataset.attr)) {
        audio.playUpgrade();
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });

  wrap.querySelectorAll('[data-bag-filter]').forEach((btn) => {
    btn.onclick = () => {
      ui.bagFilter = btn.dataset.bagFilter;
      ui.renderModal();
    };
  });

  wrap.querySelectorAll('[data-tq-sel]').forEach((btn) => {
    btn.onclick = () => {
      ui.tqSelectedKey = btn.dataset.tqSel;
      ui.renderModal();
    };
  });

  wrap.querySelectorAll('[data-sel-bag]').forEach((btn) => {
    btn.onclick = () => {
      ui.selectedBagItemId = btn.dataset.selBag;
      ui.renderModal();
    };
  });

  const selItem = ui.selectedBagItemId ? GameData.itemMap[ui.selectedBagItemId] : null;
  wrap.querySelector('#btn-bag-use')?.addEventListener('click', () => {
    if (!selItem) return;
    const res = useConsumable(selItem.id);
    if (res) {
      audio.playPotion();
      ui.toast(`${res.item.name}: +${res.hpGained} HP · +${res.enGained} Energía`);
      ui.refreshHUD();
      ui.renderModal();
    }
  });

  wrap.querySelector('#btn-bag-place')?.addEventListener('click', () => {
    if (!selItem) return;
    ui.closeModal();
    building.startPlacementFromInventory(selItem.id, ui.world);
  });

  wrap.querySelector('#btn-bag-seed')?.addEventListener('click', () => {
    if (!selItem) return;
    state.activeSeedId = selItem.id;
    audio.playPlant();
    ui.toast(`Semilla equipada: ${selItem.name}`);
    ui.renderModal();
  });
}

// ============================================================================
// TAB 2: ESTADÍSTICAS COMPLETAS ESTILO TITAN QUEST (DEDICADO Y LEGIBLE)
// ============================================================================
function renderStatsOnlyTab(ui, bodyEl) {
  const stats = getPlayerStats();
  const statSubTab = ui.tqStatTab || 'primary';

  const wrap = document.createElement('div');
  wrap.className = 'tq-frame';
  wrap.innerHTML = `
    <div class="tq-meander"></div>
    <div class="tq-stats-panel">
      ${buildStatsPanelHTML(stats, statSubTab)}
    </div>
  `;
  bodyEl.appendChild(wrap);

  wrap.querySelectorAll('[data-tq-stat-tab]').forEach((btn) => {
    btn.onclick = () => {
      ui.tqStatTab = btn.dataset.tqStatTab;
      ui.renderModal();
    };
  });

  wrap.querySelectorAll('[data-attr]').forEach((btn) => {
    btn.onclick = () => {
      if (allocateAttribute(btn.dataset.attr)) {
        audio.playUpgrade();
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });

  wrap.querySelectorAll('[data-set-hand]').forEach((btn) => {
    btn.onclick = () => {
      if (crafting.setActiveHand(btn.dataset.setHand)) {
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });
}

// ============================================================================
// TAB 3: BAÚL DE ARMERÍA DE PRUEBAS ESTILO MU ONLINE (GRILLA 8×N COMPACTA)
// ============================================================================
function renderMuVaultTab(ui, bodyEl) {
  const vault = state.armoryVault || [];
  if (ui.muVaultSelIdx === undefined || !vault[ui.muVaultSelIdx]) {
    ui.muVaultSelIdx = vault.length > 0 ? 0 : -1;
  }
  const selEntry = ui.muVaultSelIdx >= 0 ? vault[ui.muVaultSelIdx] : null;
  const selObj = selEntry ? getGearObject(selEntry.kind, selEntry.id) : null;

  // Compacto en celular (32 casillas = 8x4), se expande automáticamente hasta 64 al sumar más sets
  const vaultSlotCount = Math.min(64, Math.max(32, Math.ceil(vault.length / 8) * 8));
  const vaultCells = [];
  for (let i = 0; i < vaultSlotCount; i++) {
    const entry = vault[i];
    if (!entry) {
      vaultCells.push('<div class="mu-vcell" aria-hidden="true"></div>');
      continue;
    }
    const obj = getGearObject(entry.kind, entry.id);
    if (!obj) {
      vaultCells.push('<div class="mu-vcell" aria-hidden="true"></div>');
      continue;
    }
    const sel = ui.muVaultSelIdx === i;
    vaultCells.push(`
      <button type="button" class="mu-vcell has-item ${sel ? 'selected' : ''}" data-vault-idx="${i}" title="${obj.name}">
        <span class="tq-cell-badge">${SLOT_LABELS[entry.kind]?.slice(0, 3).toUpperCase() || ''}</span>
        ${iconHTML(obj.iconKey, 28)}
      </button>
    `);
  }

  // Panel derecho / inferior: equipo actual del héroe listo para guardar al Baúl MU
  const ownedGear = getAllOwnedGearEntries().filter((e) => e.id !== 'tunica_viajero' && e.kind !== 'amulet');
  const ownedTotal = Math.max(12, Math.ceil(ownedGear.length / 6) * 6);
  const ownedCells = [];
  for (let i = 0; i < ownedTotal; i++) {
    const e = ownedGear[i];
    if (!e) {
      ownedCells.push('<div class="mu-vcell" aria-hidden="true"></div>');
      continue;
    }
    const eq = isGearEquipped(e.kind, e.id);
    ownedCells.push(`
      <button type="button" class="mu-vcell has-item ${eq ? 'selected' : ''}" data-mu-deposit="${e.kind}:${e.id}" title="${e.item.name} — Toca para guardar en Baúl MU">
        <span class="tq-cell-badge" style="color:${eq ? '#4ade80' : '#facc15'}">${eq ? 'ON' : 'BAG'}</span>
        ${iconHTML(e.item.iconKey, 28)}
      </button>
    `);
  }

  let vaultTooltip = '<div class="card-sub">Toca cualquier pieza del Baúl MU para sacarla y probarla en tu héroe 3D.</div>';
  if (selEntry && selObj) {
    const statLine = [
      selObj.atk ? `+${selObj.atk} ATK` : '',
      selObj.def ? `+${selObj.def} DEF` : '',
      selObj.bonusHp ? `+${selObj.bonusHp} HP` : '',
      selObj.blockPct ? `+${selObj.blockPct}% Bloqueo` : ''
    ]
      .filter(Boolean)
      .join(' · ');

    vaultTooltip = `
      <div class="tq-inspector-head">
        ${iconHTML(selObj.iconKey, 38)}
        <div class="tq-inspector-info">
          <div style="font-weight:800;font-size:12.5px;color:#e0f2fe">${selObj.name}</div>
          <div style="font-size:10.5px;color:#86efac;font-weight:700">${SLOT_LABELS[selEntry.kind] || ''}${statLine ? ` · ${statLine}` : ''}</div>
          <div class="card-sub" style="font-size:10.5px;margin-top:2px">${selObj.desc || ''}</div>
        </div>
      </div>
      <div class="tq-inspector-actions">
        <button type="button" class="btn btn-gold btn-sm" id="btn-vault-equip">Sacar y Equipar</button>
        <button type="button" class="btn btn-primary btn-sm" id="btn-vault-take">Solo Sacar</button>
      </div>
    `;
  }

  const wrap = document.createElement('div');
  wrap.className = 'mu-vault-wrap';
  wrap.innerHTML = `
    <!-- BAÚL ESTILO MU ONLINE -->
    <div class="mu-vault-box">
      <div class="mu-vault-header">
        <div class="mu-vault-title">${iconHTML('storage_chest', 18)} <span>Baúl MU (${vault.length}/64)</span></div>
        <div style="display:flex;gap:5px;flex-wrap:wrap">
          <button type="button" class="btn btn-gold btn-sm" id="btn-vault-set-gl">Probar Set Guardia (7/7)</button>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-vault-open-tq">Ver en 3D</button>
        </div>
      </div>
      <div class="mu-vault-grid">${vaultCells.join('')}</div>
      <div class="tq-inspector" style="margin-top:7px;background:rgba(8,12,20,0.95);border-color:#4b678c">
        ${vaultTooltip}
      </div>
      <div class="mu-zen-bar">
        <span>Zen / Dracmas</span>
        <strong style="color:#facc15;font-family:var(--font-display)">${state.gold.toLocaleString('es-AR')}</strong>
      </div>
    </div>

    <!-- PANEL TU EQUIPO: DEVOLVER PIEZAS AL BAÚL -->
    <div class="mu-vault-box">
      <div class="mu-vault-header">
        <div class="mu-vault-title">${iconHTML('hero_shield', 18)} <span>Tu Equipo (${ownedGear.length})</span></div>
        <button type="button" class="btn btn-danger btn-sm" id="btn-vault-store-all" ${ownedGear.length === 0 ? 'disabled' : ''}>Guardar Todo</button>
      </div>
      <div class="card-sub" style="margin-bottom:6px;font-size:10.5px">Toca cualquier pieza equipada o en tu bolsa para devolverla al Baúl MU.</div>
      <div class="mu-vault-grid" style="grid-template-columns:repeat(6, minmax(0, 1fr))">${ownedCells.join('')}</div>
      <div class="mu-zen-bar" style="margin-top:7px">
        <span>Sets cargados</span>
        <strong style="color:#93c5fd">1 / 8 · Guardia de la Llanura</strong>
      </div>
    </div>
  `;

  bodyEl.appendChild(wrap);

  wrap.querySelectorAll('[data-vault-idx]').forEach((btn) => {
    btn.onclick = () => {
      ui.muVaultSelIdx = Number(btn.dataset.vaultIdx);
      ui.renderModal();
    };
  });

  wrap.querySelector('#btn-vault-equip')?.addEventListener('click', () => {
    if (!selEntry) return;
    if (crafting.withdrawFromVault(selEntry.kind, selEntry.id, true)) {
      ui.toast(`Equipado: ${selObj?.name || selEntry.id}`);
      ui.refreshHUD();
      ui.renderModal();
    }
  });

  wrap.querySelector('#btn-vault-take')?.addEventListener('click', () => {
    if (!selEntry) return;
    if (crafting.withdrawFromVault(selEntry.kind, selEntry.id, false)) {
      ui.toast(`Enviado a tu Inventario: ${selObj?.name || selEntry.id}`);
      ui.refreshHUD();
      ui.renderModal();
    }
  });

  wrap.querySelector('#btn-vault-set-gl')?.addEventListener('click', () => {
    crafting.equipFullSetFromVault('set_guardia_llanura');
    ui.toast('¡Set Guardia de la Llanura (7/7) equipado! Míralo en 3D.');
    ui.charTab = 'hero';
    ui.refreshHUD();
    ui.renderModal();
  });

  wrap.querySelector('#btn-vault-open-tq')?.addEventListener('click', () => {
    ui.charTab = 'hero';
    ui.renderModal();
  });

  wrap.querySelectorAll('[data-mu-deposit]').forEach((btn) => {
    btn.onclick = () => {
      const [kind, id] = btn.dataset.muDeposit.split(':');
      if (crafting.depositToVault(kind, id)) {
        ui.toast('Guardado en el Baúl MU.');
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });

  wrap.querySelector('#btn-vault-store-all')?.addEventListener('click', () => {
    crafting.depositAllTestGearToVault();
    ui.toast('Todas las armaduras y armas volvieron al Baúl MU (Manos vacías).');
    ui.refreshHUD();
    ui.renderModal();
  });
}

// ============================================================================
// TAB 4: CATÁLOGO DE LOS 8 SETS DE ARMADURA
// ============================================================================
function renderArmorySetsTab(ui, bodyEl) {
  const wrap = document.createElement('div');
  wrap.className = 'card-list';
  wrap.innerHTML = Object.values(GameData.armorSets)
    .map(
      (s, idx) => `
      <div class="game-card rarity-${s.rarity}" style="opacity:${s.enabled ? 1 : 0.72}">
        <div class="card-head">
          <div style="display:flex;align-items:center;gap:8px">
            ${s.enabled ? iconHTML('gl_chest', 32) : iconHTML('hero_shield', 28)}
            <div>
              <div class="card-title">Set ${idx + 1}: ${s.name}</div>
              <div class="card-sub">Tier ${s.tier} · ${s.origin}</div>
            </div>
          </div>
          <span class="tag ${s.enabled ? 'tag-up' : 'tag-gold'}">${s.enabled ? 'ACTIVO (3D)' : 'Próximamente'}</span>
        </div>
        <div class="card-sub" style="margin-top:4px">${s.visualDesc}</div>
        <div style="margin-top:5px;font-size:11px;color:#f5d27a">
          DEF Total: <strong>${s.totalDef}</strong> · HP Total: <strong>+${s.totalHp}</strong> · Arma: <strong>${s.weaponAtk} ATK</strong>
        </div>
        <div class="card-sub" style="color:#86efac;margin-top:2px">Bono 6/6: ${s.bonusDesc}</div>
      </div>
    `
    )
    .join('');

  bodyEl.appendChild(wrap);
}
