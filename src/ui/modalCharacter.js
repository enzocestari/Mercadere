import {
  GameData,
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
  gauntlets: 'Guantes',
  legs: 'Piernas',
  boots: 'Botas',
  shield: 'Escudo',
  tool: 'Herramienta'
};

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
  return out;
}

function isGearEquipped(kind, id) {
  if (kind === 'weapon') return state.equipment.weapon === id && state.equipment.activeHand === 'weapon';
  return state.equipment[kind] === id;
}

export function renderCharacterModal(ui, titleEl, tabsEl, bodyEl) {
  if (ui.charTab !== 'hero' && ui.charTab !== 'stats') {
    ui.charTab = 'hero';
  }

  titleEl.textContent =
    ui.charTab === 'stats'
      ? `Héroe · Nivel ${state.level}`
      : `Héroe (${getCargoUsed()}/${getMaxCargo()})`;

  const tabs = [
    { id: 'hero', label: 'Equipo', iconKey: 'hero_shield' },
    { id: 'stats', label: `Stats${state.attrPoints > 0 ? ` +${state.attrPoints}` : ''}`, iconKey: 'quest_scroll' }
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
    renderStatsTab(ui, bodyEl);
    return;
  }

  renderEquipmentTab(ui, bodyEl);
}

// ============================================================================
// PESTAÑA 1: EQUIPO (7 SLOTS REALES + VISOR 3D + MOCHILA)
// ============================================================================
function renderEquipmentTab(ui, bodyEl) {
  const stats = getPlayerStats();
  const bagFilter = ui.bagFilter || 'gear';
  const activeSlot = ui.activeEquipSlot || null;
  const activeHand = state.equipment?.activeHand || 'none';

  const ownedTools = Object.entries(state.tools || {}).filter(([, lv]) => lv > 0);
  const ownedGear = getAllOwnedGearEntries();
  const allEntries = Object.entries(state.inventory).filter(([, q]) => q > 0);
  const questItemIds = new Set(
    (GameData.quests || []).flatMap((q) => [q.targetItem, q.itemId, q.reqItem]).filter(Boolean)
  );

  // Selector rápido al tocar cualquiera de los 7 slots de equipamiento
  let quickEquipHtml = '';
  if (activeSlot) {
    const slotCfg = {
      weapon: { title: 'Armas', list: state.unlockedWeapons || [], map: GameData.weapons, cur: state.equipment.weapon },
      armor: { title: 'Corazas', list: state.unlockedArmors || [], map: GameData.armors, cur: state.equipment.armor },
      helmet: { title: 'Cascos', list: ['none', ...(state.unlockedHelmets || [])], map: GameData.helmets, cur: state.equipment.helmet },
      gauntlets: { title: 'Guantes', list: ['none', ...(state.unlockedGauntlets || [])], map: GameData.gauntlets, cur: state.equipment.gauntlets },
      legs: { title: 'Piernas', list: ['none', ...(state.unlockedLegs || [])], map: GameData.legs, cur: state.equipment.legs },
      boots: { title: 'Botas', list: ['none', ...(state.unlockedBoots || [])], map: GameData.boots, cur: state.equipment.boots },
      shield: { title: 'Escudos', list: ['none', ...(state.unlockedShields || [])], map: GameData.shields, cur: state.equipment.shield }
    }[activeSlot];

    if (slotCfg) {
      const chips = slotCfg.list
        .map((id) => {
          const item = slotCfg.map[id];
          if (!item) return '';
          const eq = slotCfg.cur === id && (activeSlot !== 'weapon' || activeHand === 'weapon');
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

      quickEquipHtml = `
        <div class="mu-quick-equip" style="margin-top:6px;background:rgba(12,10,8,0.94);border:1px solid #b58d46;border-radius:5px;padding:7px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;font-size:11px;font-weight:700;color:#f5d27a">
            <span>${slotCfg.title}</span>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-close-quick-eq" style="padding:2px 7px;font-size:10px">✕</button>
          </div>
          <div class="mu-quick-equip-row">
            ${chips}${emptyHandBtn}${!chips && !emptyHandBtn ? '<span class="card-sub">Forja piezas en tu Mesa de Crafteo.</span>' : ''}
          </div>
        </div>
      `;
    }
  }

  // Grilla de mochila
  const cellsHtml = [];
  let inspectorHtml = '<span class="card-sub">Toca una casilla para equipar, usar o inspeccionar.</span>';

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
        desc: 'Herramienta de recolección. Empúñala en la mano derecha.',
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
      const canUnequip = selGear.kind !== 'armor' || selGear.id !== 'tunica_viajero';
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
        ${canUnequip || !selGear.equipped ? `<div class="tq-inspector-actions"><button type="button" class="btn ${selGear.equipped ? 'btn-ghost' : 'btn-gold'} btn-sm" ${eqBtnAction}>${eqBtnLabel}</button></div>` : ''}
      `;
    } else {
      inspectorHtml = '<div class="card-sub">Forja armas, armaduras y herramientas acercándote a la Mesa de Crafteo.</div>';
    }
  } else {
    const filtered = allEntries.filter(([id]) => {
      const it = GameData.itemMap[id];
      if (!it) return false;
      if (bagFilter === 'consumable_upg') {
        return it.category === 'consumable' || it.category === 'refined';
      }
      if (bagFilter === 'quest') {
        return it.category === 'quest' || it.category === 'monster' || questItemIds.has(id);
      }
      if (bagFilter === 'material') {
        return it.category !== 'consumable' && it.category !== 'quest';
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
      const badge = item.category === 'building' ? 'OBRA' : '';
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

  const wrap = document.createElement('div');
  wrap.className = 'tq-frame';
  wrap.innerHTML = `
    <div class="tq-meander"></div>
    <div class="tq-top-grid">
      <!-- PANEL DE EQUIPO (7 SLOTS REALES + VISOR 3D) -->
      <div class="tq-paperdoll-panel">
        <div class="tq-doll-grid">
          <!-- Columna Izquierda: Arma + Guantes + Piernas -->
          <div class="tq-slot-col">
            <div class="tq-set-toggle" title="Cambiar entre Arma (I) y Mano Vacía (II)">
              <button type="button" class="tq-set-orb ${activeHand === 'weapon' ? 'active' : ''}" data-set-hand="weapon">I</button>
              <button type="button" class="tq-set-orb ${activeHand === 'none' ? 'active' : ''}" data-set-hand="none">II</button>
            </div>
            <button type="button" class="tq-slot tall ${stats.hasWeaponEquipped ? 'filled' : ''} ${activeSlot === 'weapon' ? 'active-slot' : ''}" data-open-slot="weapon" title="${stats.weapon.name}">
              <span class="tq-slot-tag">Arma</span>
              ${iconHTML(stats.weapon.iconKey, 36)}
              ${stats.weaponRefinePlus > 0 ? `<span class="tq-slot-plus">+${stats.weaponRefinePlus}</span>` : ''}
            </button>
            <button type="button" class="tq-slot ${stats.gauntlets.id !== 'none' ? 'filled' : ''} ${activeSlot === 'gauntlets' ? 'active-slot' : ''}" data-open-slot="gauntlets" title="${stats.gauntlets.name}">
              <span class="tq-slot-tag">Manos</span>
              ${iconHTML(stats.gauntlets.iconKey, 32)}
            </button>
            <button type="button" class="tq-slot ${stats.legs.id !== 'none' ? 'filled' : ''} ${activeSlot === 'legs' ? 'active-slot' : ''}" data-open-slot="legs" title="${stats.legs.name}">
              <span class="tq-slot-tag">Piernas</span>
              ${iconHTML(stats.legs.iconKey, 32)}
            </button>
          </div>

          <!-- Centro: Casco + Visor 3D del Héroe -->
          <div class="tq-center-col">
            <div class="tq-head-row">
              <button type="button" class="tq-slot ${stats.helmet.id !== 'none' ? 'filled' : ''} ${activeSlot === 'helmet' ? 'active-slot' : ''}" data-open-slot="helmet" title="${stats.helmet.name}">
                <span class="tq-slot-tag">Casco</span>
                ${iconHTML(stats.helmet.iconKey, 34)}
              </button>
            </div>
            <div class="tq-3d-stage">
              <div id="tq-hero-3d-host" class="tq-hero-3d-host" title="Arrastra para rotar al héroe"></div>
              <button type="button" class="tq-rot-btn left" id="tq-rot-left" title="Girar izquierda">⟲</button>
              <button type="button" class="tq-rot-btn right" id="tq-rot-right" title="Girar derecha">⟳</button>
            </div>
          </div>

          <!-- Columna Derecha: Escudo + Coraza + Botas -->
          <div class="tq-slot-col">
            <div class="tq-set-toggle">
              <button type="button" class="tq-set-orb ${stats.shield.id !== 'none' ? 'active' : ''}" data-open-slot="shield" title="Escudo">🛡</button>
            </div>
            <button type="button" class="tq-slot tall ${stats.shield.id !== 'none' ? 'filled' : ''} ${activeSlot === 'shield' ? 'active-slot' : ''}" data-open-slot="shield" title="${stats.shield.name}">
              <span class="tq-slot-tag">Escudo</span>
              ${iconHTML(stats.shield.iconKey, 36)}
            </button>
            <button type="button" class="tq-slot ${stats.armor.id !== 'tunica_viajero' ? 'filled' : ''} ${activeSlot === 'armor' ? 'active-slot' : ''}" data-open-slot="armor" title="${stats.armor.name}">
              <span class="tq-slot-tag">Coraza</span>
              ${iconHTML(stats.armor.iconKey, 32)}
            </button>
            <button type="button" class="tq-slot ${stats.boots.id !== 'none' ? 'filled' : ''} ${activeSlot === 'boots' ? 'active-slot' : ''}" data-open-slot="boots" title="${stats.boots.name}">
              <span class="tq-slot-tag">Botas</span>
              ${iconHTML(stats.boots.iconKey, 32)}
            </button>
          </div>
        </div>

        ${quickEquipHtml}

        <!-- Resumen rápido y filtros de mochila -->
        <div class="tq-gold-bar">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <div class="tq-gold-readout">${iconHTML('gold_coin', 14)} <span>${state.gold.toLocaleString('es-AR')}</span></div>
            <div style="font-size:10.5px;color:#d7c39c">ATK <strong style="color:#fff">${stats.atk}</strong> · DEF <strong style="color:#86efac">${stats.def}</strong></div>
          </div>
          <div class="tq-pouches">
            <button type="button" class="tq-pouch-btn ${bagFilter === 'gear' ? 'active' : ''}" data-bag-filter="gear">Equipo</button>
            <button type="button" class="tq-pouch-btn ${bagFilter === 'consumable_upg' ? 'active' : ''}" data-bag-filter="consumable_upg">Pociones</button>
            <button type="button" class="tq-pouch-btn ${bagFilter === 'quest' ? 'active' : ''}" data-bag-filter="quest">Misiones</button>
            <button type="button" class="tq-pouch-btn ${bagFilter === 'material' ? 'active' : ''}" data-bag-filter="material">Recursos</button>
          </div>
        </div>
      </div>

      <!-- MOCHILA DEL PERSONAJE -->
      <div class="tq-bag-section tq-bag-side">
        <div class="tq-grid">${cellsHtml.join('')}</div>
        <div class="tq-inspector">${inspectorHtml}</div>
      </div>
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
// PESTAÑA 2: STATS SIMPLIFICADO (SOLO ESTADÍSTICAS REALES DE JUEGO)
// ============================================================================
function renderStatsTab(ui, bodyEl) {
  const stats = getPlayerStats();
  const xpNeeded = state.level * 120;
  const xpPct = Math.max(0, Math.min(100, Math.round((state.xp / xpNeeded) * 100)));
  const hasPts = state.attrPoints > 0;

  const activeSetHtml = (stats.activeSets || [])
    .map(
      (s) => `
        <div class="tq-stat-row" style="margin-top:2px">
          <span style="color:${s.active ? '#86efac' : '#f5d27a'}">Set ${s.name} (${s.count}/${s.needed})</span>
          <span style="font-size:10.5px;color:#d6c4a0">${s.active ? s.bonusDesc : 'Incompleto'}</span>
        </div>
      `
    )
    .join('');

  const wrap = document.createElement('div');
  wrap.className = 'tq-frame';
  wrap.innerHTML = `
    <div class="tq-meander"></div>
    <div class="tq-stats-panel">
      <div class="tq-stats-body">
        <div class="tq-char-header">
          <div>
            <div class="tq-char-name">Héroe del Egeo</div>
            <div class="tq-char-class">${getRankTitle()}</div>
          </div>
          <div style="text-align:right;font-size:11px;line-height:1.3">
            <div>Nivel <strong style="color:#fff4d4">${state.level}</strong></div>
            <div style="color:#c4b292">XP: ${state.xp} / ${xpNeeded}</div>
          </div>
        </div>

        <div class="xp-track" style="height:5px;margin-bottom:2px" title="Experiencia ${xpPct}%">
          <div class="xp-fill" style="width:${xpPct}%"></div>
        </div>

        <div class="tq-stat-section-title"><span>Estadísticas de Combate</span></div>
        <div class="tq-stat-row">
          <span>Salud (HP)</span>
          <span class="tq-val-hp">${Math.round(state.hp)} / ${stats.maxHp}</span>
        </div>
        <div class="tq-stat-row">
          <span>Energía</span>
          <span class="tq-val-en">${Math.round(state.energy)} / ${stats.maxEnergy}</span>
        </div>
        <div class="tq-stat-row">
          <span>Ataque (ATK)</span>
          <span class="tq-val-num">${stats.atk}</span>
        </div>
        <div class="tq-stat-row">
          <span>Defensa (DEF)</span>
          <span class="tq-val-num">${stats.def}</span>
        </div>
        ${stats.blockPct > 0 ? `<div class="tq-stat-row"><span>Bloqueo (Escudo)</span><span class="tq-val-num">${stats.blockPct}%</span></div>` : ''}
        ${activeSetHtml}

        <div class="tq-stat-section-title" style="margin-top:4px">
          <span>Atributos</span>
          <span style="color:${hasPts ? '#4ade80' : '#9c8b70'};font-size:10.5px">${hasPts ? `${state.attrPoints} puntos disponibles` : '0 puntos disp.'}</span>
        </div>

        <div class="tq-stat-row">
          <span>
            ${hasPts ? '<button type="button" class="tq-plus-btn" data-attr="str">+</button>' : ''}
            Fuerza <small style="color:#a8987c">(+4 ATK)</small>
          </span>
          <span class="tq-val-num">${state.attributes.str}</span>
        </div>
        <div class="tq-stat-row">
          <span>
            ${hasPts ? '<button type="button" class="tq-plus-btn" data-attr="vit">+</button>' : ''}
            Vitalidad <small style="color:#a8987c">(+18 HP · +2 DEF)</small>
          </span>
          <span class="tq-val-num">${state.attributes.vit}</span>
        </div>
        <div class="tq-stat-row">
          <span>
            ${hasPts ? '<button type="button" class="tq-plus-btn" data-attr="trade">+</button>' : ''}
            Comercio <small style="color:#a8987c">(+12 Energía · +4% venta)</small>
          </span>
          <span class="tq-val-num">${state.attributes.trade}</span>
        </div>
      </div>
    </div>
  `;
  bodyEl.appendChild(wrap);

  wrap.querySelectorAll('[data-attr]').forEach((btn) => {
    btn.onclick = () => {
      if (allocateAttribute(btn.dataset.attr)) {
        audio.playUpgrade();
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });
}
