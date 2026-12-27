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
  useConsumable,
  saveGame
} from '../core/state.js';
import { economy } from '../systems/economy.js';
import { crafting } from '../systems/crafting.js';
import { building } from '../systems/building.js';
import { audio } from '../core/audio.js';
import { iconHTML } from './icons.js';

const RARITY_LABELS = {
  common: 'Común',
  uncommon: 'Poco Común',
  rare: 'Raro',
  epic: 'Épico',
  mythic: 'Mítico'
};

function buildHeroSilhouetteSVG(stats) {
  const armor = stats.armor || {};
  const weapon = stats.weapon || {};
  const tier = armor.tier || 1;
  const cloak = armor.cloakColor || '#9e2a2b';
  const tunic = armor.tunicColor || '#2c5d78';
  const metal = tier >= 4 ? '#38bdf8' : tier >= 3 ? '#e5be75' : tier >= 2 ? '#c99342' : '#a8773b';
  const blade = weapon.bladeColor || '#d49a4a';
  const plume = tier >= 4 ? '#facc15' : '#cc2929';

  return `
    <svg class="mu-hero-svg" viewBox="0 0 120 156" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="muAura" cx="50%" cy="45%" r="50%">
          <stop offset="0%" stop-color="${tier >= 4 ? '#38bdf8' : '#f5c85b'}" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="muMetal" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#fff0c2"/>
          <stop offset="38%" stop-color="${metal}"/>
          <stop offset="100%" stop-color="#5c3a14"/>
        </linearGradient>
      </defs>
      <circle cx="60" cy="74" r="52" fill="url(#muAura)"/>
      <!-- Capa Hoplita -->
      <path d="M38 56 L82 56 L92 126 Q60 135 28 126 Z" fill="${cloak}" stroke="#17120d" stroke-width="2"/>
      <path d="M31 122 Q60 130 89 122" fill="none" stroke="#f0cc7f" stroke-width="2" opacity="0.75"/>
      <!-- Piernas y Grebas -->
      <rect x="44" y="102" width="12" height="36" rx="4" fill="#d9a87e" stroke="#17120d" stroke-width="2"/>
      <rect x="64" y="102" width="12" height="36" rx="4" fill="#d9a87e" stroke="#17120d" stroke-width="2"/>
      <rect x="43" y="118" width="14" height="22" rx="3" fill="url(#muMetal)" stroke="#17120d" stroke-width="2"/>
      <rect x="63" y="118" width="14" height="22" rx="3" fill="url(#muMetal)" stroke="#17120d" stroke-width="2"/>
      <!-- Falda de cuero -->
      <rect x="40" y="92" width="40" height="16" rx="4" fill="#5c391e" stroke="#17120d" stroke-width="2"/>
      <!-- Coraza -->
      <rect x="38" y="54" width="44" height="42" rx="9" fill="${tunic}" stroke="#17120d" stroke-width="2"/>
      <rect x="42" y="57" width="36" height="30" rx="6" fill="url(#muMetal)" stroke="#17120d" stroke-width="1.6"/>
      <rect x="39" y="86" width="42" height="7" fill="#6b4418" stroke="#17120d" stroke-width="1.5"/>
      <rect x="55" y="86" width="10" height="7" fill="#f7cc5e"/>
      <!-- Hombreras -->
      <ellipse cx="36" cy="60" rx="10" ry="8" fill="url(#muMetal)" stroke="#17120d" stroke-width="2"/>
      <ellipse cx="84" cy="60" rx="10" ry="8" fill="url(#muMetal)" stroke="#17120d" stroke-width="2"/>
      <!-- Escudo Aspis -->
      <ellipse cx="26" cy="84" rx="14" ry="22" fill="#8f5f24" stroke="#17120d" stroke-width="2"/>
      <ellipse cx="25" cy="84" rx="10" ry="17" fill="none" stroke="#f5d282" stroke-width="2.2"/>
      <circle cx="25" cy="84" r="4.2" fill="#fde047"/>
      <!-- Arma equipada -->
      <g transform="translate(94, 78) rotate(12)">
        <rect x="-2.5" y="4" width="5" height="14" rx="2" fill="#5c3616" stroke="#17120d" stroke-width="1.4"/>
        <rect x="-9" y="0" width="18" height="5" rx="2" fill="#f0cc7f" stroke="#17120d" stroke-width="1.4"/>
        <path d="M-4 0 L-5 -28 L0 -46 L5 -28 L4 0 Z" fill="${blade}" stroke="#17120d" stroke-width="1.6"/>
        <line x1="0" y1="-4" x2="0" y2="-40" stroke="#fffef0" stroke-width="1.6" opacity="0.78"/>
      </g>
      <!-- Penacho y Casco Corintio -->
      <path d="M60 12 Q84 10 88 38 Q74 26 60 24 Q46 26 32 38 Q36 10 60 12 Z" fill="${plume}" stroke="#17120d" stroke-width="2"/>
      <circle cx="60" cy="39" r="15" fill="#f2c69b" stroke="#17120d" stroke-width="2"/>
      <path d="M44 37 A16 16 0 0 1 76 37 L74 49 L65 48 L62 39 L60 45 L58 39 L55 48 L46 49 Z" fill="url(#muMetal)" stroke="#17120d" stroke-width="2"/>
      <rect x="52" y="38" width="4" height="3" fill="#17120d"/>
      <rect x="64" y="38" width="4" height="3" fill="#17120d"/>
    </svg>
  `;
}

export function renderCharacterModal(ui, titleEl, tabsEl, bodyEl) {
  titleEl.textContent = `Héroe e Inventario (${getCargoUsed()}/${getMaxCargo()})`;

  const tabs = [
    { id: 'hero', label: `Equipo y Mochila ${state.attrPoints > 0 ? `(+${state.attrPoints})` : ''}`, iconKey: 'hero_shield' },
    { id: 'armory', label: 'Armería Completa', iconKey: 'hoja_acero' }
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
  const bagFilter = ui.bagFilter || 'gear';
  const allEntries = Object.entries(state.inventory).filter(([, q]) => q > 0);
  const ownedTools = Object.entries(state.tools || {}).filter(([, lv]) => lv > 0);
  const gemIds = new Set(Object.keys(WEAPON_GEMS));
  const questItemIds = new Set(
    (GameData.quests || []).flatMap((q) => [q.targetItem, q.itemId, q.reqItem]).filter(Boolean)
  );
  const filteredEntries = allEntries.filter(([id]) => {
    if (bagFilter === 'all') return true;
    if (bagFilter === 'gear') return false;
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

  if (!ui.selectedBagItemId || !state.inventory[ui.selectedBagItemId]) {
    ui.selectedBagItemId = filteredEntries[0]?.[0] || allEntries[0]?.[0] || null;
  }

  const layout = document.createElement('div');
  layout.className = 'mu-layout';

  // =========================================================================
  // COLUMNA IZQUIERDA: PERSONAJE ESTILO MU ONLINE + RANURAS + ATRIBUTOS
  // =========================================================================
  const leftCol = document.createElement('div');
  leftCol.className = 'mu-panel';

  const activeSlot = ui.activeEquipSlot || null;
  const powerScore = Math.round(stats.atk * 2.2 + stats.def * 2.5 + stats.maxHp * 0.35 + stats.critChance * 120);

  let quickEquipHtml = '';
  if (activeSlot) {
    const slotCfg = {
      weapon: { title: 'Armas y Engarce de Gemas', list: state.unlockedWeapons || [], map: GameData.weapons, cur: state.equipment.weapon },
      armor: { title: 'Cambiar Coraza', list: state.unlockedArmors || [], map: GameData.armors, cur: state.equipment.armor },
      helmet: { title: 'Cambiar Casco', list: ['none', ...(state.unlockedHelmets || [])], map: GameData.helmets, cur: state.equipment.helmet },
      gauntlets: { title: 'Cambiar Guanteletes', list: ['none', ...(state.unlockedGauntlets || [])], map: GameData.gauntlets, cur: state.equipment.gauntlets },
      legs: { title: 'Cambiar Piernas / Quijotes', list: ['none', ...(state.unlockedLegs || [])], map: GameData.legs, cur: state.equipment.legs },
      boots: { title: 'Cambiar Botas', list: ['none', ...(state.unlockedBoots || [])], map: GameData.boots, cur: state.equipment.boots },
      shield: { title: 'Cambiar Escudo', list: ['none', ...(state.unlockedShields || [])], map: GameData.shields, cur: state.equipment.shield },
      amulet: { title: 'Cambiar Reliquia', list: state.unlockedAmulets || [], map: GameData.amulets, cur: state.equipment.amulet }
    }[activeSlot];

    if (slotCfg) {
      const chips = slotCfg.list
        .map((id) => {
          const item = slotCfg.map[id];
          if (!item) return '';
          const eq = slotCfg.cur === id && (activeSlot !== 'weapon' || state.equipment.activeHand !== 'none');
          const plusLv = activeSlot === 'weapon' ? Math.max(0, getGearUpgradeLevel('weapon', id) - 1) : 0;
          const plusTag = plusLv > 0 ? ` +${plusLv}` : '';
          return `
            <button class="mu-quick-chip rarity-${item.rarity || 'common'} ${eq ? 'equipped' : ''}" data-quick-eq="${activeSlot}:${id}">
              ${iconHTML(item.iconKey, 20)}
              <span>${item.name}${plusTag}${eq ? ' ✓' : ''}</span>
            </button>
          `;
        })
        .join('');

      const emptyHandBtn =
        activeSlot === 'weapon'
          ? `<button class="mu-quick-chip ${state.equipment.activeHand === 'none' ? 'equipped' : ''}" data-set-hand="none"><span>Mano vacía${state.equipment.activeHand === 'none' ? ' ✓' : ''}</span></button>`
          : '';

      let gemSectionHtml = '';
      if (activeSlot === 'weapon' && stats.weapon && stats.weapon.id !== 'none') {
        const curGem = stats.weaponGem;
        const gemButtons = Object.values(WEAPON_GEMS)
          .map((g) => {
            const qty = state.inventory[g.id] || 0;
            const isCur = curGem?.id === g.id;
            return `
              <button class="mu-quick-chip ${isCur ? 'equipped' : ''}" data-socket-gem="${g.id}" ${qty <= 0 && !isCur ? 'disabled style="opacity:0.45"' : ''} title="${g.bonusLabel}">
                <span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${g.color};box-shadow:0 0 6px ${g.color}"></span>
                <span>${g.name} (${qty})</span>
              </button>
            `;
          })
          .join('');
        gemSectionHtml = `
          <div style="margin-top:8px;padding-top:7px;border-top:1px solid rgba(210,168,96,0.2)">
            <div class="section-heading" style="margin-bottom:5px">
              <span style="font-size:11px">Gema en ${stats.weapon.name}: ${curGem ? `<strong style="color:${curGem.color}">${curGem.name} (${curGem.bonusLabel})</strong>` : 'Vacía'}</span>
              ${curGem ? '<button class="btn btn-ghost btn-sm" id="btn-unsocket-gem" style="padding:2px 6px;font-size:10px">Quitar</button>' : ''}
            </div>
            <div class="mu-quick-equip-row">${gemButtons}</div>
          </div>
        `;
      }

      quickEquipHtml = `
        <div class="mu-quick-equip">
          <div class="section-heading">
            <span>${slotCfg.title}</span>
            <button class="btn btn-ghost btn-sm" id="btn-close-quick-eq" style="padding:2px 7px">Cerrar</button>
          </div>
          <div class="mu-quick-equip-row">${chips}${emptyHandBtn || ''}${!chips ? '<span class="card-sub">Forja nuevo equipo en la Mesa de Crafteo.</span>' : ''}</div>
          ${gemSectionHtml}
        </div>
      `;
    }
  }

  const activeHand = state.equipment?.activeHand || 'weapon';
  const toolsSummary = [
    { key: 'axe', label: 'Hacha', icon: 'tool_axe', lv: state.tools.axe },
    { key: 'pickaxe', label: 'Pico', icon: 'tool_pickaxe', lv: state.tools.pickaxe },
    { key: 'hoe', label: 'Pala', icon: 'tool_hoe', lv: state.tools.hoe },
    { key: 'hammer', label: 'Martillo', icon: 'workbench', lv: state.tools.hammer }
  ];

  const weaponPlusLabel = stats.weaponRefinePlus > 0 ? ` +${stats.weaponRefinePlus}` : '';
  const weaponGemDot = stats.weaponGem
    ? `<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${stats.weaponGem.color};box-shadow:0 0 6px ${stats.weaponGem.color};margin-left:3px;vertical-align:middle"></span>`
    : '';

  const setBonusHtml = (stats.activeSets || []).length > 0
    ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin:4px 0 6px">${stats.activeSets
        .map(
          (s) =>
            `<span class="tag ${s.active ? 'tag-up' : 'tag-gold'}" style="font-size:10px" title="${s.bonusDesc}">Set ${s.name}: ${s.count}/${s.needed}${s.active ? ` · ${s.bonusDesc}` : ''}</span>`
        )
        .join('')}</div>`
    : '';

  leftCol.innerHTML = `
    <div class="section-heading">
      <span>${getRankTitle()} · Nv.${state.level}</span>
      <span class="tag tag-gold">XP ${state.xp}/${state.level * 120}</span>
    </div>

    <div class="mu-paperdoll-stage">
      <div class="mu-paperdoll-col">
        <button class="mu-equip-slot rarity-${stats.weapon.rarity || 'common'} ${activeSlot === 'weapon' ? 'active-slot' : ''}" data-open-slot="weapon" title="${stats.weapon.name}${weaponPlusLabel}">
          <span class="mu-slot-label">Arma</span>
          ${iconHTML(stats.weapon.iconKey, 34)}
          <span class="mu-slot-tier">${stats.weaponRefinePlus > 0 ? `+${stats.weaponRefinePlus}` : stats.weapon.tier > 0 ? `T${stats.weapon.tier}` : '—'}</span>
        </button>
        <button class="mu-equip-slot rarity-${stats.gauntlets.rarity || 'common'} ${activeSlot === 'gauntlets' ? 'active-slot' : ''}" data-open-slot="gauntlets" title="${stats.gauntlets.name}">
          <span class="mu-slot-label">Manos</span>
          ${iconHTML(stats.gauntlets.iconKey, 32)}
          <span class="mu-slot-tier">${stats.gauntlets.tier > 0 ? `T${stats.gauntlets.tier}` : '—'}</span>
        </button>
        <button class="mu-equip-slot rarity-${stats.legs.rarity || 'common'} ${activeSlot === 'legs' ? 'active-slot' : ''}" data-open-slot="legs" title="${stats.legs.name}">
          <span class="mu-slot-label">Piernas</span>
          ${iconHTML(stats.legs.iconKey, 32)}
          <span class="mu-slot-tier">${stats.legs.tier > 0 ? `T${stats.legs.tier}` : '—'}</span>
        </button>
        ${stats.hasWeaponEquipped ? '<button type="button" class="btn btn-ghost btn-sm" data-quick-eq="weapon:none" style="padding:2px 6px;font-size:9px;margin-top:2px">Desequipar</button>' : ''}
      </div>

      <div class="mu-hero-figure">
        <button class="mu-equip-slot rarity-${stats.helmet.rarity || 'common'} ${activeSlot === 'helmet' ? 'active-slot' : ''}" data-open-slot="helmet" title="${stats.helmet.name}" style="width:52px;height:52px;margin-bottom:4px">
          <span class="mu-slot-label">Casco</span>
          ${iconHTML(stats.helmet.iconKey, 30)}
        </button>
        <div class="mu-hero-pedestal-ring"></div>
        ${buildHeroSilhouetteSVG(stats)}
        <div class="mu-hero-power-pill">PODER ${powerScore}</div>
      </div>

      <div class="mu-paperdoll-col">
        <button class="mu-equip-slot rarity-${stats.shield.rarity || 'common'} ${activeSlot === 'shield' ? 'active-slot' : ''}" data-open-slot="shield" title="${stats.shield.name}">
          <span class="mu-slot-label">Escudo</span>
          ${iconHTML(stats.shield.iconKey, 32)}
          <span class="mu-slot-tier">${stats.shield.tier > 0 ? `T${stats.shield.tier}` : '—'}</span>
        </button>
        <button class="mu-equip-slot rarity-${stats.armor.rarity || 'common'} ${activeSlot === 'armor' ? 'active-slot' : ''}" data-open-slot="armor" title="${stats.armor.name}">
          <span class="mu-slot-label">Coraza</span>
          ${iconHTML(stats.armor.iconKey, 34)}
          <span class="mu-slot-tier">T${stats.armor.tier || 1}</span>
        </button>
        <button class="mu-equip-slot rarity-${stats.boots.rarity || 'common'} ${activeSlot === 'boots' ? 'active-slot' : ''}" data-open-slot="boots" title="${stats.boots.name}">
          <span class="mu-slot-label">Botas</span>
          ${iconHTML(stats.boots.iconKey, 32)}
          <span class="mu-slot-tier">${stats.boots.tier > 0 ? `T${stats.boots.tier}` : '—'}</span>
        </button>
        <button class="mu-equip-slot rarity-${stats.amulet.rarity || 'common'} ${activeSlot === 'amulet' ? 'active-slot' : ''}" data-open-slot="amulet" title="${stats.amulet.name}">
          <span class="mu-slot-label">Reliquia</span>
          ${iconHTML(stats.amulet.iconKey, 30)}
          <span class="mu-slot-tier">${stats.amulet.tier > 0 ? `T${stats.amulet.tier}` : '—'}</span>
        </button>
      </div>
    </div>

    ${setBonusHtml}
    ${quickEquipHtml}

    <div class="mu-tool-belt">
      ${toolsSummary
        .map(
          (t) => `
          <button type="button" class="mu-tool-cell" data-set-hand="${activeHand === t.key ? 'weapon' : t.key}" ${t.lv <= 0 ? 'disabled style="opacity:0.45"' : ''} style="${activeHand === t.key ? 'border-color:#f5c85b;box-shadow:0 0 8px rgba(245,200,91,0.35)' : ''}" title="${t.label} Nv.${t.lv} (toca para empuñar)">
            ${iconHTML(t.icon, 22)}
            <small>${t.label} Nv.${t.lv}</small>
          </button>
        `
        )
        .join('')}
    </div>

    <div class="mu-stats-grid">
      <div class="mu-stat-box"><span>Vida</span><strong>${Math.round(state.hp)} / ${stats.maxHp}</strong></div>
      <div class="mu-stat-box"><span>Energía</span><strong>${Math.round(state.energy)} / ${stats.maxEnergy}</strong></div>
      <div class="mu-stat-box"><span>Ataque</span><strong>${stats.atk} (${Math.round(stats.critChance * 100)}% Crít)</strong></div>
      <div class="mu-stat-box"><span>Defensa</span><strong>${stats.def}</strong></div>
      <div class="mu-stat-box"><span>Comercio</span><strong>+${Math.round((stats.tradeBonus - 1) * 100)}%</strong></div>
      <div class="mu-stat-box"><span>Bodega</span><strong>${getCargoUsed()} / ${getMaxCargo()}</strong></div>
    </div>

    <div class="section-heading" style="margin-top:2px">
      <span>Maestrías del Héroe</span>
      ${state.attrPoints > 0 ? `<span class="tag tag-up">+${state.attrPoints} pts</span>` : '<span class="card-sub">Sube de nivel para sumar</span>'}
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
      <div><strong>Comercio (${state.attributes.trade})</strong><div class="card-sub">+4% venta · +12 Energía</div></div>
      <button class="btn btn-gold btn-sm" data-attr="trade" ${state.attrPoints > 0 ? '' : 'disabled'}>+1</button>
    </div>
  `;

  // =========================================================================
  // COLUMNA DERECHA: INVENTARIO EN CUADRÍCULA MU ONLINE + TOOLTIP OSCURO
  // =========================================================================
  const rightCol = document.createElement('div');
  rightCol.className = 'mu-panel';

  const ownedWeaponsList = (state.unlockedWeapons || []).filter((id) => id !== 'none' && GameData.weapons[id]);
  const ownedArmorsList = (state.unlockedArmors || []).filter((id) => GameData.armors[id]);
  const ownedHelmetsList = (state.unlockedHelmets || []).filter((id) => id !== 'none' && GameData.helmets[id]);
  const ownedGauntletsList = (state.unlockedGauntlets || []).filter((id) => id !== 'none' && GameData.gauntlets[id]);
  const ownedLegsList = (state.unlockedLegs || []).filter((id) => id !== 'none' && GameData.legs[id]);
  const ownedBootsList = (state.unlockedBoots || []).filter((id) => id !== 'none' && GameData.boots[id]);
  const ownedShieldsList = (state.unlockedShields || []).filter((id) => id !== 'none' && GameData.shields[id]);
  const ownedAmuletsList = (state.unlockedAmulets || []).filter((id) => id !== 'none' && GameData.amulets[id]);
  const totalGearCount =
    ownedWeaponsList.length +
    ownedTools.length +
    ownedArmorsList.length +
    ownedHelmetsList.length +
    ownedGauntletsList.length +
    ownedLegsList.length +
    ownedBootsList.length +
    ownedShieldsList.length +
    ownedAmuletsList.length;

  const filters = [
    { id: 'gear', label: `Equipo (${totalGearCount})` },
    { id: 'consumable_upg', label: 'Pociones y Mejoras' },
    { id: 'quest', label: 'Misiones' },
    { id: 'material', label: 'Recursos' },
    { id: 'all', label: `Todo (${allEntries.length})` }
  ];

  let cellsHtml = [];
  let tooltipHtml = '<div class="card-sub">Toca una casilla del inventario para inspeccionar, equipar o usar el objeto.</div>';
  const selItem = ui.selectedBagItemId ? GameData.itemMap[ui.selectedBagItemId] : null;

  if (bagFilter === 'gear') {
    const gearItems = [];
    for (const id of ownedWeaponsList) {
      const w = GameData.weapons[id];
      const plus = Math.max(0, getGearUpgradeLevel('weapon', id) - 1);
      const isEq = state.equipment.weapon === id && state.equipment.activeHand === 'weapon';
      gearItems.push({
        kind: 'weapon',
        id,
        name: w.name,
        iconKey: w.iconKey,
        rarity: w.rarity || 'common',
        topBadge: plus > 0 ? `+${plus}` : `T${w.tier || 1}`,
        bottomLabel: isEq ? 'EN MANO' : 'Arma',
        equipped: isEq
      });
    }
    for (const [toolKey, lv] of ownedTools) {
      const tDef = GameData.tools[toolKey];
      const isEq = state.equipment.activeHand === toolKey;
      const rarity = lv >= 6 ? 'mythic' : lv >= 5 ? 'epic' : lv >= 3 ? 'rare' : lv >= 2 ? 'uncommon' : 'common';
      gearItems.push({
        kind: 'tool',
        id: toolKey,
        name: tDef?.name || toolKey,
        iconKey: tDef?.iconKey || 'tool_pickaxe',
        rarity,
        topBadge: `Nv.${lv}`,
        bottomLabel: isEq ? 'EN MANO' : (tDef?.name || toolKey).split(' ')[0],
        equipped: isEq
      });
    }
    const pushExtraSlots = (list, dict, kind, label) => {
      for (const id of list) {
        const piece = dict[id];
        if (!piece) continue;
        const isEq = state.equipment[kind] === id;
        gearItems.push({
          kind,
          id,
          name: piece.name,
          iconKey: piece.iconKey,
          rarity: piece.rarity || 'common',
          topBadge: `T${piece.tier || 1}`,
          bottomLabel: isEq ? 'PUESTO' : label,
          equipped: isEq
        });
      }
    };
    pushExtraSlots(ownedHelmetsList, GameData.helmets, 'helmet', 'Casco');
    for (const id of ownedArmorsList) {
      const a = GameData.armors[id];
      const isEq = state.equipment.armor === id;
      gearItems.push({
        kind: 'armor',
        id,
        name: a.name,
        iconKey: a.iconKey,
        rarity: a.rarity || 'common',
        topBadge: `T${a.tier || 1}`,
        bottomLabel: isEq ? 'PUESTA' : 'Coraza',
        equipped: isEq
      });
    }
    pushExtraSlots(ownedGauntletsList, GameData.gauntlets, 'gauntlets', 'Manos');
    pushExtraSlots(ownedLegsList, GameData.legs, 'legs', 'Piernas');
    pushExtraSlots(ownedBootsList, GameData.boots, 'boots', 'Botas');
    pushExtraSlots(ownedShieldsList, GameData.shields, 'shield', 'Escudo');
    for (const id of ownedAmuletsList) {
      const am = GameData.amulets[id];
      const isEq = state.equipment.amulet === id;
      gearItems.push({
        kind: 'amulet',
        id,
        name: am.name,
        iconKey: am.iconKey,
        rarity: am.rarity || 'common',
        topBadge: `T${am.tier || 1}`,
        bottomLabel: isEq ? 'ACTIVA' : 'Reliquia',
        equipped: isEq
      });
    }

    tooltipHtml =
      gearItems.length === 0
        ? '<div class="card-sub">Aún no tenés armas ni armaduras. Usá <strong>Manos (H)</strong> o tu <strong>Mesa de Crafteo</strong> para forjar tu Set Guardia de la Llanura o herramientas.</div>'
        : '<div class="card-sub">Toca cualquier <strong>arma, herramienta o pieza de armadura</strong> para equiparla o quitártela. Completa las 6 piezas del <strong>Set Guardia de la Llanura</strong> para activar su bono (+5 DEF y +10% resistencia).</div>';

    const unequipableKinds = new Set(['weapon', 'helmet', 'gauntlets', 'legs', 'boots', 'shield']);
    const totalCells = Math.max(18, Math.ceil(gearItems.length / 6) * 6);
    for (let i = 0; i < totalCells; i++) {
      const g = gearItems[i];
      if (!g) {
        cellsHtml.push('<div class="mu-cell" aria-hidden="true"></div>');
        continue;
      }
      const actionAttr =
        g.kind === 'tool'
          ? `data-bag-hand="${g.equipped ? 'none' : g.id}"`
          : `data-bag-eq="${g.kind}:${g.equipped && unequipableKinds.has(g.kind) ? 'none' : g.id}"`;
      cellsHtml.push(`
        <button type="button" class="mu-cell has-item rarity-${g.rarity} ${g.equipped ? 'selected' : ''}" ${actionAttr} title="${g.name} (toca para ${g.equipped ? 'desequipar' : 'equipar'})">
          <span class="slot-badge-top" style="color:${g.equipped ? '#7ee2aa' : '#f5c85b'}">${g.topBadge}</span>
          ${iconHTML(g.iconKey, 34)}
          <span class="slot-qty" style="font-size:8.5px">${g.bottomLabel}</span>
        </button>
      `);
    }
  } else {
    const totalCells = Math.max(30, Math.ceil(filteredEntries.length / 6) * 6);
    for (let i = 0; i < totalCells; i++) {
      const entry = filteredEntries[i];
      if (!entry) {
        cellsHtml.push('<div class="mu-cell" aria-hidden="true"></div>');
        continue;
      }
      const [id, qty] = entry;
      const item = GameData.itemMap[id];
      if (!item) {
        cellsHtml.push('<div class="mu-cell" aria-hidden="true"></div>');
        continue;
      }
      const sel = ui.selectedBagItemId === id;
      const activeSeed = state.activeSeedId === id;
      const isCons = item.category === 'consumable';
      const isBld = item.category === 'building';
      const badge = activeSeed
        ? '<span class="slot-badge-top" style="color:#7ee2aa">ACT</span>'
        : isBld
          ? '<span class="slot-badge-top" style="color:#f5c85b">OBRA</span>'
          : isCons
            ? '<span class="slot-badge-top" style="color:#fda4af">USO</span>'
            : '';

      cellsHtml.push(`
        <button class="mu-cell has-item rarity-${item.rarity || 'common'} ${sel ? 'selected' : ''}" data-sel-bag="${id}" title="${item.name}">
          ${badge}
          ${iconHTML(item.iconKey, 34)}
          <span class="slot-qty">×${qty}</span>
        </button>
      `);
    }

    if (selItem && (state.inventory[selItem.id] || 0) > 0) {
      const qty = state.inventory[selItem.id];
      const here = economy.getSellPrice(state.currentIslandId, selItem.id);
      const best = economy.getBestIslandFor(selItem.id);
      const profitDiff = best ? best.price - here : 0;
      const isConsumable = selItem.category === 'consumable';
      const isSeed = selItem.category === 'seed';
      const isBuilding = selItem.category === 'building';
      const isActiveSeed = state.activeSeedId === selItem.id;
      const rarity = selItem.rarity || 'common';
      const bRule = isBuilding ? building.canBuildHere(selItem.buildingId, state.currentIslandId) : null;

      tooltipHtml = `
        <div class="inspector-hero">
          <div class="inspector-icon-pedestal rarity-${rarity}">${iconHTML(selItem.iconKey, 42)}</div>
          <div style="flex:1;min-width:0">
            <div class="card-title rarity-text-${rarity}">
              ${selItem.name}
              <span class="tag tag-gold">×${qty}</span>
            </div>
            <div class="card-sub" style="color:var(--bronze-light)">${RARITY_LABELS[rarity] || 'Común'} · Tier ${selItem.tier || 1}</div>
            <div class="card-sub">${selItem.desc || 'Mercancía comercial del Archipiélago.'}</div>
          </div>
        </div>

        ${isBuilding ? '' : `
          <div class="mu-stats-grid">
            <div class="mu-stat-box"><span>Venta aquí</span><strong>${here} oro</strong></div>
            <div class="mu-stat-box">
              <span>Mejor puerto</span>
              <strong>${best ? `${best.island.name} (${best.price})` : `${here}`}</strong>
            </div>
          </div>
        `}

        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;padding-top:2px">
          ${isBuilding
            ? `<span class="card-sub">${bRule?.ok ? 'Listo para colocar físicamente en esta isla.' : bRule?.reason || 'Solo en Isla Refugio'}</span>`
            : `<span class="inline-price">
                 Lote: ${iconHTML('gold_coin', 15)} ${here * qty}
                 ${profitDiff > 0 ? `<span class="tag tag-up">+${profitDiff * qty} en ${best.island.name}</span>` : ''}
               </span>`}
          <div style="display:flex;gap:6px">
            ${isBuilding ? `<button class="btn btn-gold btn-sm" id="btn-bag-place" ${bRule?.ok ? '' : 'disabled'}>Colocar en el mapa</button>` : ''}
            ${isConsumable ? '<button class="btn btn-success btn-sm" id="btn-bag-use">Consumir</button>' : ''}
            ${isSeed && !isActiveSeed ? '<button class="btn btn-primary btn-sm" id="btn-bag-seed">Equipar semilla</button>' : ''}
            ${isSeed && isActiveSeed ? '<span class="tag tag-up">Semilla Activa</span>' : ''}
          </div>
        </div>
      `;
    }
  }

  rightCol.innerHTML = `
    <div class="section-heading">
      <span>Inventario · Casillas MU</span>
      <span class="tag tag-aegean">${getCargoUsed()}/${getMaxCargo()} carga</span>
    </div>

    <div class="mu-filter-bar">
      ${filters
        .map((f) => `<button class="mu-filter-pill ${bagFilter === f.id ? 'active' : ''}" data-bag-filter="${f.id}">${f.label}</button>`)
        .join('')}
    </div>

    <div class="mu-grid">${cellsHtml.join('')}</div>

    <div class="mu-tooltip">${tooltipHtml}</div>
  `;

  layout.appendChild(leftCol);
  layout.appendChild(rightCol);
  bodyEl.appendChild(layout);

  // ---- EVENTOS DE EQUIPO, ATRIBUTOS E INVENTARIO ----
  leftCol.querySelectorAll('[data-open-slot]').forEach((btn) => {
    btn.onclick = () => {
      const slot = btn.dataset.openSlot;
      ui.activeEquipSlot = ui.activeEquipSlot === slot ? null : slot;
      ui.renderModal();
    };
  });

  const closeQuick = leftCol.querySelector('#btn-close-quick-eq');
  if (closeQuick) {
    closeQuick.onclick = () => {
      ui.activeEquipSlot = null;
      ui.renderModal();
    };
  }

  const applyEquipClick = (slot, id) => {
    if (slot === 'weapon') crafting.equipWeapon(id);
    else if (slot === 'armor') crafting.equipArmor(id);
    else if (slot === 'amulet') crafting.equipAmulet(id);
    else crafting.equipSlot(slot, id);
    ui.refreshHUD();
    ui.renderModal();
  };

  leftCol.querySelectorAll('[data-quick-eq]').forEach((btn) => {
    btn.onclick = () => {
      const [slot, id] = btn.dataset.quickEq.split(':');
      applyEquipClick(slot, id);
    };
  });

  leftCol.querySelectorAll('[data-set-hand]').forEach((btn) => {
    btn.onclick = () => {
      if (crafting.setActiveHand(btn.dataset.setHand)) {
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });

  leftCol.querySelectorAll('[data-socket-gem]').forEach((btn) => {
    btn.onclick = () => {
      const gemId = btn.dataset.socketGem;
      const res = crafting.socketWeaponGem(state.equipment.weapon, gemId);
      if (res.ok) {
        const g = WEAPON_GEMS[gemId];
        ui.toast(`Gema engarzada: ${g?.name || gemId} (${g?.bonusLabel || ''})`);
        ui.refreshHUD();
        ui.renderModal();
      } else if (res.reason) {
        ui.toast(res.reason);
      }
    };
  });

  const unsocketBtn = leftCol.querySelector('#btn-unsocket-gem');
  if (unsocketBtn) {
    unsocketBtn.onclick = () => {
      if (crafting.unsocketWeaponGem(state.equipment.weapon)) {
        ui.toast('Gema retirada y devuelta a tu mochila.');
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  }

  leftCol.querySelectorAll('[data-attr]').forEach((btn) => {
    btn.onclick = () => {
      if (allocateAttribute(btn.dataset.attr)) {
        audio.playUpgrade();
        ui.refreshHUD();
        ui.renderModal();
      }
    };
  });

  rightCol.querySelectorAll('[data-bag-filter]').forEach((btn) => {
    btn.onclick = () => {
      ui.bagFilter = btn.dataset.bagFilter;
      ui.renderModal();
    };
  });

  rightCol.querySelectorAll('[data-bag-eq]').forEach((btn) => {
    btn.onclick = () => {
      const [slot, id] = btn.dataset.bagEq.split(':');
      applyEquipClick(slot, id);
    };
  });

  rightCol.querySelectorAll('[data-bag-hand]').forEach((btn) => {
    btn.onclick = () => {
      if (crafting.setActiveHand(btn.dataset.bagHand)) {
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

  const placeBtn = rightCol.querySelector('#btn-bag-place');
  if (placeBtn && selItem && selItem.category === 'building') {
    placeBtn.onclick = () => {
      ui.closeModal();
      building.startPlacementFromInventory(selItem.id, ui.world);
    };
  }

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
      list: state.unlockedWeapons || [],
      map: GameData.weapons,
      eqKey: 'weapon',
      attr: 'data-eq-w',
      statLine: (x) => `+${x.atk} ATK · ${Math.round(x.crit * 100)}% Crítico · ${x.desc}`
    },
    {
      heading: 'Armaduras Desbloqueadas',
      list: state.unlockedArmors || [],
      map: GameData.armors,
      eqKey: 'armor',
      attr: 'data-eq-a',
      statLine: (x) => `+${x.def} DEF · +${x.bonusHp} HP Máx · ${x.desc}`
    },
    {
      heading: 'Reliquias y Amuletos Desbloqueados',
      list: state.unlockedAmulets || [],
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
            <div class="card-title rarity-text-${item.rarity || 'common'}">${item.name} ${eq ? '<span class="tag tag-up">EQUIPADO</span>' : ''}</div>
            <div class="card-sub">${sec.statLine(item)}</div>
          </div>
        </div>
        <div class="card-actions">
          ${eq ? '' : `<button class="btn btn-gold btn-sm" ${sec.attr}="${id}">Equipar</button>`}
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
