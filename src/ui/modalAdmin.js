// ============================================================================
// Mercadere — Panel de Administración Secreto v3.2 (Códigos MU + Baúl Admin)
// Acceso: 5 toques rápidos en la esquina superior izquierda ("Nv. X")
//         o Ctrl+Shift+A en PC + PIN de 4 dígitos (7575)
// ============================================================================
import {
  ADMIN_CHEST_SLOTS,
  GameData,
  WEAPON_GEMS,
  state,
  getPlayerStats,
  getEquippedGearPlus,
  setEquippedGearPlus,
  getEquippedGearGem,
  setEquippedGearGem,
  getCurrentAccount,
  getKnownAccounts,
  registerAccount,
  setCurrentAccount,
  getAdminChestSlots,
  getAdminChestCount,
  sendToAdminChest,
  moveAdminChestSlot,
  removeAdminChestSlot,
  addItem,
  addGearToBag,
  syncGridState,
  addXP,
  saveGame
} from '../core/state.js';
import {
  formatGearInstanceCode,
  getGearNumericMeta,
  parseGearInstanceCode
} from '../data/armorSets.js';
import {
  GEAR_SLOT_META,
  clampRefinePlus,
  ensureEquippedGearMeta,
  getGearDef
} from '../systems/inventoryGrid.js';
import { getRefineVisualTier } from '../data/upgrades.js';
import { GRID_RECIPES } from '../data/craftingGridRecipes.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/eventBus.js';
import { iconHTML, toolIconKey } from './icons.js';
import { heroPreview3D } from '../render/heroPreview3d.js';

// Cambiar a false antes de publicar la versión final para desactivar el panel
export const ENABLE_ADMIN_PANEL = true;

const PIN_HASH_TARGET = 391342;
const SESSION_KEY = 'merc_admin_unlocked_v1';
const ADMIN_STYLE_ID = 'merc-admin-css-v32';

const SET_SLOT_ORDER = Object.freeze([
  { slot: 'weapon', label: 'Arma' },
  { slot: 'shield', label: 'Escudo' },
  { slot: 'helmet', label: 'Casco' },
  { slot: 'armor', label: 'Pechera' },
  { slot: 'gauntlets', label: 'Manos' },
  { slot: 'legs', label: 'Piernas' },
  { slot: 'boots', label: 'Botas' }
]);

const QUICK_CODE_EXAMPLES = Object.freeze([
  '0-002-+13-G1',
  '1-002-+13',
  '3-002-+13',
  '8-002-+6',
  '11-056'
]);

let adminTab = 'hero';
let selectedSetId = null;
let setPanelOpen = true;
let itemSearch = '';
let godModeTimer = null;
let initialized = false;
let activeKeyHandler = null;
let toastTimer = null;

// Borradores locales para configurar piezas antes de equipar/enviar sin tocar copias existentes
const pieceDraftPlus = new Map();
const weaponDraftGem = new Map();

// Estado de la pestaña Baúl Admin
const mailboxUI = {
  accountId: null,
  showNewAccountForm: false,
  quickCode: '',
  quickQty: 1,
  category: 'gear', // 'gear' | 'item' | 'tool' | 'wings' | 'pet'
  gearSlot: 'weapon',
  gearId: '',
  mailSetId: '',
  refinePlus: 0,
  gemId: 'none',
  itemId: '',
  itemQty: 1,
  toolId: 'pickaxe',
  toolLevel: 1,
  cosmeticName: '',
  cosmeticId: '',
  note: '',
  selectedSlotIndex: null
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hashPin(pin) {
  let h = 17;
  for (let i = 0; i < pin.length; i++) {
    h = (h * 31 + pin.charCodeAt(i)) % 999983;
  }
  return h;
}

function isUnlocked() {
  try {
    return sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function setUnlocked(flag = true) {
  try {
    if (flag) sessionStorage.setItem(SESSION_KEY, '1');
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignorar si sessionStorage está restringido
  }
}

function getSlotDict(slot) {
  if (slot === 'amulet') return GameData.amulets;
  const meta = GEAR_SLOT_META[slot];
  return meta ? GameData[meta.dictKey] || null : null;
}

function getTargetPiecePlus(slot, pieceId) {
  if (!pieceId || pieceId === 'none' || !GEAR_SLOT_META[slot]) return 0;
  if (state.equipment?.[slot] === pieceId) {
    return getEquippedGearPlus(slot);
  }
  return clampRefinePlus(pieceDraftPlus.get(`${slot}:${pieceId}`) || 0);
}

function setTargetPiecePlus(slot, pieceId, plus) {
  if (!pieceId || pieceId === 'none' || !GEAR_SLOT_META[slot]) return false;
  const p = clampRefinePlus(plus);
  pieceDraftPlus.set(`${slot}:${pieceId}`, p);

  // Solo modifica la instancia actualmente equipada (nunca replica a copias de la mochila)
  if (state.equipment?.[slot] === pieceId) {
    setEquippedGearPlus(slot, p);
    heroPreview3D?.syncEquipment?.();
  }
  return true;
}

function getTargetWeaponGem(weaponId) {
  if (!weaponId || weaponId === 'none') return null;
  if (state.equipment?.weapon === weaponId) {
    return getEquippedGearGem('weapon');
  }
  const g = weaponDraftGem.get(weaponId);
  return g && WEAPON_GEMS[g] ? g : null;
}

function setTargetWeaponGem(weaponId, gemId) {
  if (!weaponId || weaponId === 'none') return false;
  const valid = gemId && gemId !== 'none' && WEAPON_GEMS[gemId] ? gemId : null;
  if (valid) weaponDraftGem.set(weaponId, valid);
  else weaponDraftGem.delete(weaponId);

  if (state.equipment?.weapon === weaponId) {
    setEquippedGearGem('weapon', valid);
    heroPreview3D?.syncEquipment?.();
  }
  return true;
}

function grantAndEquipPiece(slot, pieceId, forcedPlus = null, forcedGemId = undefined) {
  const dict = getSlotDict(slot);
  const piece = dict?.[pieceId];
  if (!piece || pieceId === 'none') return false;

  if (slot === 'amulet') {
    if (!Array.isArray(state.unlockedAmulets)) state.unlockedAmulets = ['none'];
    if (!state.unlockedAmulets.includes(pieceId)) state.unlockedAmulets.push(pieceId);
    state.equipment.amulet = pieceId;
    const stats = getPlayerStats();
    state.hp = Math.min(stats.maxHp, state.hp);
    audio?.playUpgrade?.();
    return true;
  }

  const plus =
    forcedPlus !== null
      ? clampRefinePlus(forcedPlus)
      : clampRefinePlus(pieceDraftPlus.get(`${slot}:${pieceId}`) || 0);
  const gemId =
    slot === 'weapon'
      ? forcedGemId !== undefined
        ? forcedGemId
        : weaponDraftGem.get(pieceId) || null
      : null;

  const eqMeta = ensureEquippedGearMeta(state);
  state.equipment[slot] = pieceId;
  eqMeta[slot] = {
    refinePlus: plus,
    gemId: slot === 'weapon' && gemId && WEAPON_GEMS[gemId] ? gemId : null
  };
  setEquippedGearPlus(slot, plus);
  if (slot === 'weapon') {
    setEquippedGearGem('weapon', eqMeta.weapon.gemId);
    state.equipment.activeHand = 'weapon';
  }

  syncGridState();
  const stats = getPlayerStats();
  state.hp = Math.min(stats.maxHp, state.hp);
  heroPreview3D?.syncEquipment?.();
  audio?.playUpgrade?.();
  return true;
}

/**
 * Resuelve cualquier código numérico ingresado en el panel admin:
 * - Equipo (0..6): "0-002-+8-G1", "3-002-+9"
 * - Amuletos (7): "7-003"
 * - Herramientas (8): "8-002" o "8-002-+6" (el + indica nivel 1..6)
 * - Ítems/Materiales/Kits (11): "11-056"
 */
function resolveAdminCode(rawCode, fallbackQty = 1) {
  const clean = String(rawCode || '').trim();
  if (!clean) return { empty: true };

  const parsed = parseGearInstanceCode(clean);
  if (!parsed) {
    return {
      ok: false,
      error: 'Formato inválido. Usá <cat>-<idx> o <cat>-<idx>-+<plus>-G<gem> (ej: 0-002-+8-G1).'
    };
  }

  if (!parsed.id) {
    return {
      ok: false,
      error: `El código ${parsed.baseCode} no existe en el catálogo activo.`
    };
  }

  const slot = parsed.slot;
  const qty = Math.max(1, Math.min(999, Math.floor(Number(fallbackQty) || 1)));

  if (GEAR_SLOT_META[slot]) {
    const def = getGearDef(GameData, slot, parsed.id);
    if (!def || def.id === 'none') {
      return { ok: false, error: `Pieza "${parsed.id}" no encontrada en GameData.` };
    }
    const gemObj = slot === 'weapon' && parsed.gemId ? WEAPON_GEMS[parsed.gemId] || null : null;
    return {
      ok: true,
      parsed,
      type: 'gear',
      slot,
      id: parsed.id,
      def,
      name: `${def.name}${parsed.refinePlus > 0 ? ` +${parsed.refinePlus}` : ''}`,
      sub: `${GEAR_SLOT_META[slot].label}${gemObj ? ` · ♦ ${gemObj.name}` : ''}`,
      iconKey: def.iconKey || `slot_${slot}`,
      refinePlus: parsed.refinePlus,
      gemId: slot === 'weapon' ? parsed.gemId : null,
      gemObj,
      visualTier: getRefineVisualTier(parsed.refinePlus),
      displayCode: parsed.instanceCode,
      canMail: true,
      canBag: true,
      canEquip: true
    };
  }

  if (slot === 'amulet') {
    const def = GameData.amulets?.[parsed.id];
    if (!def || def.id === 'none') {
      return { ok: false, error: `Amuleto "${parsed.id}" no encontrado.` };
    }
    return {
      ok: true,
      parsed,
      type: 'amulet',
      slot: 'amulet',
      id: parsed.id,
      def,
      name: def.name,
      sub: 'Reliquia / Amuleto',
      iconKey: def.iconKey || 'sello_mercader',
      refinePlus: 0,
      gemId: null,
      gemObj: null,
      visualTier: 0,
      displayCode: parsed.baseCode,
      canMail: false,
      canBag: false,
      canEquip: true
    };
  }

  if (slot === 'tool') {
    const def = GameData.tools?.[parsed.id];
    if (!def) {
      return { ok: false, error: `Herramienta "${parsed.id}" no encontrada.` };
    }
    const level = parsed.refinePlus > 0 ? Math.min(6, parsed.refinePlus) : Math.min(6, qty);
    const tierObj = def.tiers?.[level - 1];
    return {
      ok: true,
      parsed,
      type: 'tool',
      slot: 'tool',
      id: parsed.id,
      def,
      level,
      name: tierObj?.title || `${def.name} Nv.${level}`,
      sub: `Herramienta · Nv.${level}`,
      iconKey: toolIconKey(parsed.id, level),
      refinePlus: 0,
      gemId: null,
      gemObj: null,
      visualTier: level >= 6 ? 4 : level >= 5 ? 3 : level >= 3 ? 2 : level >= 2 ? 1 : 0,
      displayCode: `${parsed.baseCode} (Nv.${level})`,
      canMail: true,
      canBag: false,
      canEquip: true
    };
  }

  if (slot === 'item') {
    const def = GameData.itemMap?.[parsed.id];
    if (!def) {
      return { ok: false, error: `Ítem "${parsed.id}" no encontrado.` };
    }
    return {
      ok: true,
      parsed,
      type: 'item',
      slot: 'item',
      id: parsed.id,
      def,
      qty,
      name: def.name,
      sub: `Ítem / Material · ×${qty}`,
      iconKey: def.iconKey || parsed.id,
      refinePlus: 0,
      gemId: null,
      gemObj: null,
      visualTier: 0,
      displayCode: parsed.baseCode,
      canMail: true,
      canBag: true,
      canEquip: false
    };
  }

  return {
    ok: false,
    error: `Categoría "${slot || parsed.categoryId}" aún sin fábrica directa.`
  };
}

function buildAvailableSets() {
  const setsById = new Map();

  const registerSet = (id, name, rawPieces = {}, setIndex = 999) => {
    if (!id) return;
    const existing = setsById.get(id) || { id, name: name || id, setIndex, pieces: {} };
    if (name && (!existing.name || existing.name === id)) existing.name = name;
    if (Number.isFinite(setIndex) && setIndex < existing.setIndex) existing.setIndex = setIndex;

    const normMap = {
      weapon: rawPieces.weapon,
      shield: rawPieces.shield,
      helmet: rawPieces.helmet,
      armor: rawPieces.armor || rawPieces.chest,
      gauntlets: rawPieces.gauntlets,
      legs: rawPieces.legs,
      boots: rawPieces.boots
    };
    for (const [slot, pieceId] of Object.entries(normMap)) {
      if (pieceId && pieceId !== 'none' && getSlotDict(slot)?.[pieceId]) {
        existing.pieces[slot] = pieceId;
      }
    }
    setsById.set(id, existing);
  };

  const rawCatalog = GameData.armorSets;
  const catalogList = Array.isArray(rawCatalog)
    ? rawCatalog
    : rawCatalog && typeof rawCatalog === 'object'
      ? Object.entries(rawCatalog).map(([k, v]) => ({ id: v?.id || k, ...v }))
      : [];

  for (const s of catalogList) {
    if (!s) continue;
    registerSet(s.id, s.name || s.label || s.id, s.pieces || s.slots || {}, s.setIndex ?? 999);
  }

  for (const { slot } of SET_SLOT_ORDER) {
    const dict = getSlotDict(slot);
    if (!dict) continue;
    for (const piece of Object.values(dict)) {
      if (!piece || piece.id === 'none') continue;
      const sid = piece.setId || piece.armorSetId;
      if (!sid) continue;
      registerSet(sid, piece.setName || sid, { [slot]: piece.id }, piece.itemIndex ?? 999);
    }
  }

  const list = Array.from(setsById.values())
    .filter((s) => Object.keys(s.pieces).length > 0)
    .sort((a, b) => (a.setIndex ?? 999) - (b.setIndex ?? 999));

  const currentPieces = {};
  for (const { slot } of SET_SLOT_ORDER) {
    const eqId = state.equipment?.[slot];
    if (eqId && eqId !== 'none' && getSlotDict(slot)?.[eqId]) {
      currentPieces[slot] = eqId;
    }
  }
  list.push({
    id: '__equipped__',
    name: 'Equipo Equipado Actual',
    setIndex: 1000,
    isCurrentEquipped: true,
    pieces: currentPieces
  });

  return list;
}

function describeAdminChestEntry(entry) {
  if (!entry) return null;

  if (GEAR_SLOT_META[entry.kind]) {
    const def = getGearDef(GameData, entry.kind, entry.id);
    const plus = clampRefinePlus(entry.refinePlus);
    const gemObj = entry.kind === 'weapon' && entry.gemId ? WEAPON_GEMS[entry.gemId] || null : null;
    const code = formatGearInstanceCode({
      slot: entry.kind,
      id: entry.id,
      refinePlus: plus,
      gemId: entry.gemId
    });
    return {
      name: `${def?.name || entry.id}${plus > 0 ? ` +${plus}` : ''}`,
      sub: `${GEAR_SLOT_META[entry.kind].label}${gemObj ? ` · ♦ ${gemObj.name}` : ''}`,
      code,
      iconKey: def?.iconKey || `slot_${entry.kind}`,
      badge: plus > 0 ? `+${plus}` : '',
      qtyBadge: '',
      gemObj,
      visualTier: getRefineVisualTier(plus),
      note: entry.note || ''
    };
  }

  if (entry.kind === 'item') {
    const it = GameData.itemMap?.[entry.id];
    const code = it?.baseCode || getGearNumericMeta('item', entry.id)?.baseCode || '';
    return {
      name: it?.name || entry.id,
      sub: `Ítem · ×${entry.qty || 1}`,
      code,
      iconKey: it?.iconKey || entry.id,
      badge: '',
      qtyBadge: entry.qty > 1 ? `×${entry.qty}` : '',
      gemObj: null,
      visualTier: 0,
      note: entry.note || ''
    };
  }

  if (entry.kind === 'tool') {
    const def = GameData.tools?.[entry.id];
    const lv = Math.max(1, Math.min(6, Number(entry.level) || 1));
    const tierObj = def?.tiers?.[lv - 1];
    const code = def?.baseCode || getGearNumericMeta('tool', entry.id)?.baseCode || '';
    return {
      name: tierObj?.title || `${def?.name || entry.id} Nv.${lv}`,
      sub: `Herramienta · Nv.${lv}`,
      code,
      iconKey: toolIconKey(entry.id, lv),
      badge: `N${lv}`,
      qtyBadge: '',
      gemObj: null,
      visualTier: lv >= 6 ? 4 : lv >= 5 ? 3 : lv >= 3 ? 2 : lv >= 2 ? 1 : 0,
      note: entry.note || ''
    };
  }

  if (entry.kind === 'wings' || entry.kind === 'pet') {
    const plus = clampRefinePlus(entry.refinePlus);
    const kindLbl = entry.kind === 'wings' ? 'Alas' : 'Mascota';
    return {
      name: `${entry.name || entry.id}${plus > 0 ? ` +${plus}` : ''}`,
      sub: `${kindLbl} (Cosmético)`,
      code: '',
      iconKey: entry.iconKey || 'gold_coin',
      badge: plus > 0 ? `+${plus}` : kindLbl.slice(0, 3).toUpperCase(),
      qtyBadge: '',
      gemObj: null,
      visualTier: getRefineVisualTier(plus),
      note: entry.note || ''
    };
  }

  return {
    name: entry.id || 'Objeto',
    sub: entry.kind || 'Envío',
    code: '',
    iconKey: 'bag_cargo',
    badge: '',
    qtyBadge: '',
    gemObj: null,
    visualTier: 0,
    note: entry.note || ''
  };
}

function showAdminToast(msg, isError = false) {
  const host = document.getElementById('merc-admin-overlay');
  if (!host) return;
  let el = host.querySelector('#adm-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'adm-toast';
    el.className = 'adm-toast';
    host.appendChild(el);
  }
  el.textContent = msg;
  el.classList.toggle('is-error', isError);
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('is-visible');
  }, 2200);
}

function notify(msg, isError = false) {
  showAdminToast(msg, isError);
  bus.emit('toast', `[ADMIN] ${msg}`);
  bus.emit('state_changed');
  saveGame();
}

function ensureAdminStyles() {
  if (document.getElementById(ADMIN_STYLE_ID)) return;
  document.getElementById('merc-admin-css')?.remove();
  document.getElementById('merc-admin-css-v30')?.remove();
  document.getElementById('merc-admin-css-v31')?.remove();

  const style = document.createElement('style');
  style.id = ADMIN_STYLE_ID;
  style.textContent = `
    .adm-backdrop {
      position: fixed;
      inset: 0;
      height: 100dvh;
      z-index: 9800;
      background: radial-gradient(circle at 50% 45%, rgba(9, 12, 20, 0.78), rgba(2, 4, 8, 0.92));
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding:
        max(8px, env(safe-area-inset-top))
        max(8px, env(safe-area-inset-right))
        max(8px, env(safe-area-inset-bottom))
        max(8px, env(safe-area-inset-left));
    }
    .adm-pin-box {
      width: min(300px, 92vw);
      max-height: 94dvh;
      overflow-y: auto;
      touch-action: pan-y;
      background: linear-gradient(180deg, #1b2233 0%, #0d111a 100%);
      border: 1.5px solid #c28e3a;
      border-radius: 11px;
      padding: 13px;
      display: flex;
      flex-direction: column;
      gap: 9px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.9), inset 0 0 0 1px rgba(248, 202, 84, 0.2);
      color: #f8f2e4;
      font-family: var(--font-ui, system-ui, sans-serif);
    }
    .adm-pin-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: var(--font-display, serif);
      font-size: 13px;
      font-weight: 800;
      color: #f8dfa0;
    }
    .adm-pin-dots {
      display: flex;
      justify-content: center;
      gap: 12px;
      padding: 5px 0;
    }
    .adm-pin-dot {
      width: 13px;
      height: 13px;
      border-radius: 50%;
      border: 1.5px solid rgba(206, 158, 74, 0.55);
      background: rgba(8, 11, 18, 0.9);
      transition: all 0.12s ease;
    }
    .adm-pin-dot.filled {
      background: #f8ca54;
      border-color: #fff2be;
      box-shadow: 0 0 10px rgba(248, 202, 84, 0.65);
    }
    .adm-pin-err {
      text-align: center;
      font-size: 11px;
      color: #f87171;
      min-height: 14px;
      font-weight: 700;
    }
    .adm-pad {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
    }
    .adm-pad-btn {
      height: 38px;
      border-radius: 7px;
      border: 1px solid rgba(206, 158, 74, 0.42);
      background: linear-gradient(180deg, #232b3e, #121622);
      color: #fffaf0;
      font-size: 15px;
      font-weight: 800;
      cursor: pointer;
    }
    .adm-pad-btn:active { transform: scale(0.94); border-color: #ffd875; }
    .adm-pad-btn.ok {
      background: linear-gradient(180deg, #f3c44d, #b5650c);
      border-color: #ffe99e;
      font-size: 12px;
    }
    .adm-sheet {
      width: min(920px, 97vw);
      max-height: 94dvh;
      display: flex;
      flex-direction: column;
      background: linear-gradient(180deg, #161c2a 0%, #0b0f17 100%);
      border: 1.5px solid #c28e3a;
      border-radius: 10px;
      overflow: hidden;
      box-shadow: 0 26px 70px rgba(0, 0, 0, 0.92), inset 0 0 0 1px rgba(248, 202, 84, 0.24);
      color: #f8f2e4;
    }
    .adm-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 14px;
      background: linear-gradient(180deg, #232a3d 0%, #131824 100%);
      border-bottom: 1px solid rgba(206, 158, 74, 0.45);
      flex-shrink: 0;
    }
    .adm-head h2 {
      font-family: var(--font-display, serif);
      font-size: 13.5px;
      color: #f8dfa0;
      letter-spacing: 0.05em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .adm-head-right {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }
    .adm-tabs {
      display: flex;
      gap: 6px;
      padding: 7px 12px;
      background: #0c1018;
      border-bottom: 1px solid rgba(206, 158, 74, 0.3);
      overflow-x: auto;
      overscroll-behavior-x: contain;
      -webkit-overflow-scrolling: touch;
      touch-action: pan-x;
      flex-shrink: 0;
    }
    .adm-tab-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 17px;
      height: 17px;
      padding: 0 4px;
      border-radius: 999px;
      background: #e79d24;
      color: #161005;
      font-size: 10px;
      font-weight: 900;
      margin-left: 3px;
    }
    .adm-body {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      -webkit-overflow-scrolling: touch;
      touch-action: pan-y;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .adm-section {
      background: rgba(15, 20, 31, 0.92);
      border: 1px solid rgba(206, 158, 74, 0.34);
      border-radius: 8px;
      padding: 9px 11px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .adm-sec-title {
      font-family: var(--font-display, serif);
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #ebbf66;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .adm-sec-title small {
      font-family: var(--font-ui, sans-serif);
      font-size: 10px;
      color: #9fa6b8;
      text-transform: none;
      letter-spacing: 0;
    }
    .adm-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }
    .adm-grid-2 {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(225px, 1fr));
      gap: 6px;
    }
    .adm-set-bar {
      display: flex;
      align-items: center;
      gap: 7px;
      flex-wrap: wrap;
    }
    .adm-select {
      flex: 1 1 185px;
      min-height: 34px;
      padding: 6px 10px;
      border-radius: 7px;
      border: 1.5px solid rgba(235, 191, 102, 0.62);
      background: linear-gradient(180deg, #1d2538, #101521);
      color: #fff6dc;
      font-family: var(--font-ui, sans-serif);
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      outline: none;
    }
    .adm-select option {
      background: #101521;
      color: #f8f2e4;
    }
    .adm-input {
      flex: 1 1 140px;
      min-height: 34px;
      padding: 6px 10px;
      border-radius: 7px;
      border: 1px solid rgba(206, 158, 74, 0.45);
      background: #090c14;
      color: #f8f2e4;
      font-size: 12px;
      outline: none;
      user-select: text;
      -webkit-user-select: text;
    }
    .adm-input:focus {
      border-color: #ffd875;
    }
    .adm-code-input {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-weight: 800;
      letter-spacing: 0.04em;
      color: #bae6fd;
    }
    .adm-code-tag {
      display: inline-block;
      padding: 1px 5px;
      border-radius: 4px;
      background: rgba(15, 23, 42, 0.92);
      border: 1px solid rgba(148, 163, 184, 0.35);
      color: #93c5fd;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.02em;
      vertical-align: middle;
    }
    .adm-code-preview {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      padding: 7px 9px;
      border-radius: 7px;
      background: rgba(8, 12, 20, 0.92);
      border: 1px solid rgba(147, 197, 253, 0.32);
      min-height: 44px;
    }
    .adm-code-preview.is-error {
      border-color: rgba(248, 113, 113, 0.55);
      color: #fca5a5;
      font-size: 11px;
    }
    .adm-code-chip {
      padding: 2px 7px;
      border-radius: 999px;
      border: 1px solid rgba(147, 197, 253, 0.34);
      background: rgba(15, 23, 42, 0.85);
      color: #93c5fd;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 10px;
      font-weight: 700;
      cursor: pointer;
    }
    .adm-code-chip:hover,
    .adm-code-chip:active {
      border-color: #fde047;
      color: #fef08a;
    }
    .adm-set-drawer {
      display: flex;
      flex-direction: column;
      gap: 7px;
      padding-top: 6px;
      border-top: 1px solid rgba(206, 158, 74, 0.24);
    }
    .adm-set-drawer.is-collapsed {
      display: none;
    }
    .adm-piece-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 6px;
      padding: 6px 8px;
      border-radius: 7px;
      background: rgba(9, 12, 19, 0.88);
      border: 1px solid rgba(206, 158, 74, 0.28);
    }
    .adm-piece-card.is-equipped {
      border-color: rgba(92, 230, 122, 0.5);
    }
    .adm-piece-head {
      display: flex;
      align-items: center;
      gap: 7px;
      min-width: 150px;
      flex: 1 1 160px;
    }
    .adm-piece-ico {
      width: 28px;
      height: 28px;
      border-radius: 5px;
      background: #0b0f18;
      border: 1px solid rgba(206, 158, 74, 0.38);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .adm-piece-meta {
      min-width: 0;
      line-height: 1.25;
    }
    .adm-piece-name {
      font-size: 11.5px;
      font-weight: 800;
      color: #f8f2e4;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .adm-piece-slot {
      font-size: 9.5px;
      color: #9fa6b8;
      display: flex;
      align-items: center;
      gap: 5px;
      flex-wrap: wrap;
    }
    .adm-tool-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 6px;
      padding: 6px 8px;
      border-radius: 7px;
      background: rgba(9, 12, 19, 0.85);
      border: 1px solid rgba(206, 158, 74, 0.25);
    }
    .adm-lv-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 3px;
    }
    .adm-lv-btn {
      min-width: 25px;
      height: 25px;
      padding: 0 5px;
      border-radius: 5px;
      border: 1px solid rgba(206, 158, 74, 0.38);
      background: #171d2c;
      color: #e4d8c2;
      font-size: 10px;
      font-weight: 800;
      cursor: pointer;
    }
    .adm-lv-btn.active {
      background: linear-gradient(180deg, #e79d24, #9c5208);
      border-color: #ffe99e;
      color: #fffdf5;
    }
    .adm-lv-btn:disabled {
      opacity: 0.38;
      cursor: not-allowed;
    }
    .adm-item-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 5px 8px;
      border-radius: 6px;
      background: rgba(9, 12, 19, 0.84);
      border: 1px solid rgba(206, 158, 74, 0.24);
    }
    .adm-item-left {
      display: flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
      font-size: 11.5px;
      font-weight: 700;
    }
    .adm-search {
      width: 100%;
      padding: 7px 10px;
      border-radius: 6px;
      border: 1px solid rgba(206, 158, 74, 0.45);
      background: #090c14;
      color: #f8f2e4;
      font-size: 12px;
      outline: none;
      user-select: text;
      -webkit-user-select: text;
    }
    .adm-search:focus {
      border-color: #ffd875;
    }
    .adm-mail-layout {
      display: grid;
      grid-template-columns: minmax(250px, 1.05fr) minmax(240px, 0.95fr);
      gap: 10px;
      align-items: start;
    }
    .adm-mail-grid {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 5px;
      padding: 7px;
      border-radius: 8px;
      background: #080b13;
      border: 1.5px solid rgba(206, 158, 74, 0.44);
      box-shadow: inset 0 4px 16px rgba(0, 0, 0, 0.82);
    }
    .adm-mail-cell {
      position: relative;
      overflow: hidden;
      aspect-ratio: 1 / 1;
      border-radius: 6px;
      border: 1px solid rgba(196, 148, 68, 0.34);
      background: linear-gradient(180deg, #141926 0%, #0a0d16 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 3px;
      transition: border-color 0.12s ease, transform 0.08s ease;
    }
    .adm-mail-cell.is-filled {
      border-color: rgba(235, 191, 102, 0.56);
    }
    .adm-mail-cell.is-selected {
      border-color: #fff3bf !important;
      box-shadow: 0 0 12px rgba(248, 202, 84, 0.55), inset 0 0 10px rgba(248, 202, 84, 0.24) !important;
      transform: scale(1.03);
      z-index: 2;
    }
    .adm-mail-cell.is-move-target {
      border-style: dashed;
      border-color: rgba(92, 230, 122, 0.65);
    }
    .adm-mail-cell-idx {
      position: absolute;
      bottom: 1px;
      left: 3px;
      font-size: 7.5px;
      color: rgba(159, 166, 184, 0.42);
      pointer-events: none;
    }
    .adm-mail-cell-plus {
      position: absolute;
      top: 1px;
      left: 2px;
      font-size: 8.5px;
      font-weight: 900;
      color: #f8ca54;
      text-shadow: 0 1px 2px #000;
      pointer-events: none;
      z-index: 4;
    }
    .adm-mail-cell-qty {
      position: absolute;
      bottom: 1px;
      right: 2px;
      font-size: 8.5px;
      font-weight: 800;
      color: #fffaf0;
      text-shadow: 0 1px 2px #000;
      pointer-events: none;
      z-index: 4;
    }
    .adm-mail-cell-gem {
      position: absolute;
      top: 1px;
      right: 2px;
      font-size: 8.5px;
      text-shadow: 0 1px 2px #000;
      pointer-events: none;
      z-index: 4;
    }
    .adm-mail-detail {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
      padding: 7px 9px;
      border-radius: 7px;
      background: rgba(9, 12, 19, 0.9);
      border: 1px solid rgba(206, 158, 74, 0.36);
      font-size: 11px;
    }
    .adm-hint {
      font-size: 10px;
      color: #9fa6b8;
      line-height: 1.35;
    }
    .adm-toast {
      position: fixed;
      bottom: max(14px, env(safe-area-inset-bottom));
      left: 50%;
      transform: translate(-50%, 14px);
      z-index: 9900;
      padding: 7px 14px;
      border-radius: 999px;
      background: linear-gradient(180deg, rgba(24, 32, 48, 0.96), rgba(10, 14, 22, 0.98));
      border: 1.5px solid #ffd875;
      color: #fff8de;
      font-size: 11.5px;
      font-weight: 800;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.85);
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.16s ease, transform 0.16s ease;
      white-space: nowrap;
      max-width: 90vw;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .adm-toast.is-error {
      border-color: #f87171;
      color: #fecaca;
    }
    .adm-toast.is-visible {
      opacity: 1;
      transform: translate(-50%, 0);
    }
    @media (max-width: 680px) {
      .adm-mail-layout {
        grid-template-columns: 1fr;
      }
    }
    @media (max-height: 430px) {
      .adm-pin-box { padding: 9px 11px; gap: 6px; }
      .adm-pin-dots { padding: 2px 0; }
      .adm-pad-btn { height: 31px; font-size: 14px; }
      .adm-head { padding: 6px 12px; }
      .adm-tabs { padding: 5px 10px; }
      .adm-body { padding: 8px 10px; gap: 8px; }
    }
  `;
  document.head.appendChild(style);
}

function detachKeyHandler() {
  if (activeKeyHandler) {
    window.removeEventListener('keydown', activeKeyHandler);
    activeKeyHandler = null;
  }
}

function closeAdminOverlay() {
  detachKeyHandler();
  clearTimeout(toastTimer);
  document.getElementById('merc-admin-overlay')?.remove();
}

function createProtectedOverlay() {
  const overlay = document.createElement('div');
  overlay.id = 'merc-admin-overlay';
  overlay.className = 'adm-backdrop';

  const openedAt = performance.now();
  let backdropPointerDown = false;

  overlay.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    backdropPointerDown = e.target === overlay && performance.now() - openedAt > 400;
  });

  overlay.addEventListener('pointerup', (e) => {
    e.stopPropagation();
    if (backdropPointerDown && e.target === overlay) {
      closeAdminOverlay();
    }
    backdropPointerDown = false;
  });

  overlay.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  overlay.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });

  return overlay;
}

function toggleGodMode() {
  if (godModeTimer) {
    clearInterval(godModeTimer);
    godModeTimer = null;
    notify('Modo Dios DESACTIVADO');
    return;
  }
  const applyGod = () => {
    try {
      const stats = getPlayerStats();
      state.hp = stats.maxHp;
      state.energy = stats.maxEnergy;
    } catch {
      // Evitar error si el estado aún está transicionando
    }
  };
  applyGod();
  godModeTimer = setInterval(applyGod, 250);
  notify('Modo Dios ACTIVADO (HP y Energía al 100%)');
}

function renderPinPrompt() {
  ensureAdminStyles();
  closeAdminOverlay();

  let typed = '';
  const overlay = createProtectedOverlay();
  const box = document.createElement('div');
  box.className = 'adm-pin-box';
  overlay.appendChild(box);

  const submitPin = () => {
    if (hashPin(typed) === PIN_HASH_TARGET) {
      setUnlocked(true);
      audio?.playUpgrade?.();
      renderAdminModal();
    } else {
      typed = '';
      audio?.playError?.();
      draw('PIN incorrecto');
    }
  };

  const handleDigit = (d) => {
    if (typed.length >= 4) return;
    typed += d;
    audio?.playPlant?.();
    if (typed.length === 4) submitPin();
    else draw();
  };

  const draw = (errText = '') => {
    box.innerHTML = `
      <div class="adm-pin-head">
        <span>⚙ ACCESO ADMIN</span>
        <button type="button" class="close-btn" id="adm-pin-close" style="width:26px;height:26px;font-size:12px">✕</button>
      </div>
      <div class="adm-pin-dots">
        ${[0, 1, 2, 3].map((i) => `<span class="adm-pin-dot ${i < typed.length ? 'filled' : ''}"></span>`).join('')}
      </div>
      <div class="adm-pin-err">${escapeHtml(errText)}</div>
      <div class="adm-pad">
        ${['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK']
          .map(
            (k) =>
              `<button type="button" class="adm-pad-btn ${k === 'OK' ? 'ok' : ''}" data-adm-key="${k}">${k}</button>`
          )
          .join('')}
      </div>
    `;

    box.querySelector('#adm-pin-close').onclick = closeAdminOverlay;
    box.querySelectorAll('[data-adm-key]').forEach((btn) => {
      btn.onclick = () => {
        const k = btn.dataset.admKey;
        if (k === '⌫') {
          typed = typed.slice(0, -1);
          audio?.playPlant?.();
          draw();
          return;
        }
        if (k === 'OK') {
          submitPin();
          return;
        }
        handleDigit(k);
      };
    });
  };

  activeKeyHandler = (e) => {
    if (e.key === 'Escape') {
      closeAdminOverlay();
    } else if (/^[0-9]$/.test(e.key)) {
      handleDigit(e.key);
    } else if (e.key === 'Backspace') {
      typed = typed.slice(0, -1);
      draw();
    } else if (e.key === 'Enter') {
      submitPin();
    }
  };
  window.addEventListener('keydown', activeKeyHandler);

  document.body.appendChild(overlay);
  draw();
}

function buildFilteredItemsHTML(queryStr) {
  const q = queryStr.trim().toLowerCase();
  const filtered = (GameData.items || []).filter((it) => {
    if (!q) return true;
    const code = (it.baseCode || getGearNumericMeta('item', it.id)?.baseCode || '').toLowerCase();
    return (
      it.name.toLowerCase().includes(q) ||
      it.id.toLowerCase().includes(q) ||
      (code && code.includes(q))
    );
  });
  if (filtered.length === 0) {
    return {
      count: 0,
      html: '<div style="font-size:11px;color:#9fa6b8;padding:8px">No se encontraron ítems.</div>'
    };
  }
  const html = filtered
    .map((it) => {
      const code = it.baseCode || getGearNumericMeta('item', it.id)?.baseCode || '';
      return `
        <div class="adm-item-row">
          <div class="adm-item-left">
            ${iconHTML(it.iconKey || it.id, 22)}
            <div style="min-width:0">
              <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(it.name)} (${state.inventory?.[it.id] || 0})</div>
              ${code ? `<span class="adm-code-tag">${escapeHtml(code)}</span>` : ''}
            </div>
          </div>
          <div class="adm-row" style="flex-wrap:nowrap;gap:4px">
            <button type="button" class="adm-lv-btn" data-give-id="${escapeHtml(it.id)}" data-give-qty="1">+1</button>
            <button type="button" class="adm-lv-btn" data-give-id="${escapeHtml(it.id)}" data-give-qty="10">+10</button>
            <button type="button" class="adm-lv-btn" data-give-id="${escapeHtml(it.id)}" data-give-qty="50">+50</button>
          </div>
        </div>
      `;
    })
    .join('');
  return { count: filtered.length, html };
}

function buildQuickCodePreviewHTML(res) {
  if (!res || res.empty) {
    return `<div class="adm-hint">Escribí o pegá un código numérico (ej. <span class="adm-code-tag">0-002-+8-G1</span> o <span class="adm-code-tag">11-056</span>) para previsualizar y enviarlo al instante.</div>`;
  }
  if (!res.ok) {
    return `<div>⚠ ${escapeHtml(res.error)}</div>`;
  }

  const refCls = res.visualTier > 0 ? `refine-tier-${res.visualTier}` : '';
  return `
    <div class="adm-piece-head" style="min-width:170px">
      <span class="adm-piece-ico ${refCls}">${iconHTML(res.iconKey, 24)}</span>
      <div class="adm-piece-meta">
        <div class="adm-piece-name">${escapeHtml(res.name)} <span class="adm-code-tag">${escapeHtml(res.displayCode)}</span></div>
        <div class="adm-piece-slot">${escapeHtml(res.sub)}</div>
      </div>
    </div>
    <div class="adm-row" style="gap:5px">
      ${res.canMail ? `<button type="button" class="btn btn-gold btn-sm" data-code-act="mail">📦 Al Baúl</button>` : ''}
      ${res.canBag ? `<button type="button" class="btn btn-primary btn-sm" data-code-act="bag">${res.type === 'item' ? `🎒 Dar ×${res.qty}` : '🎒 +Bag'}</button>` : ''}
      ${res.canEquip ? `<button type="button" class="btn btn-success btn-sm" data-code-act="equip">${res.type === 'tool' ? `⚒ Aplicar Nv.${res.level}` : '⚔ Equipar'}</button>` : ''}
    </div>
  `;
}

function buildMailboxTabHTML() {
  const currentAcc = getCurrentAccount();
  const accounts = getKnownAccounts();
  if (!mailboxUI.accountId || !accounts.some((a) => a.id === mailboxUI.accountId)) {
    mailboxUI.accountId = currentAcc.id;
  }
  const targetAcc = accounts.find((a) => a.id === mailboxUI.accountId) || currentAcc;
  const isOwnAccount = targetAcc.id === currentAcc.id;
  const slots = getAdminChestSlots(targetAcc.id);
  const usedCount = getAdminChestCount(targetAcc.id);

  const gearDict = getSlotDict(mailboxUI.gearSlot) || {};
  const gearOptions = Object.values(gearDict).filter((p) => p && p.id !== 'none');
  if (!mailboxUI.gearId || !gearDict[mailboxUI.gearId]) {
    mailboxUI.gearId = gearOptions[0]?.id || '';
  }

  const allItems = GameData.items || [];
  if (!mailboxUI.itemId || !GameData.itemMap?.[mailboxUI.itemId]) {
    mailboxUI.itemId = allItems[0]?.id || '';
  }

  const gemList = Object.values(WEAPON_GEMS || {});
  const sets = buildAvailableSets().filter((s) => !s.isCurrentEquipped);
  if (!mailboxUI.mailSetId || !sets.some((s) => s.id === mailboxUI.mailSetId)) {
    mailboxUI.mailSetId = sets[0]?.id || '';
  }

  const quickRes = resolveAdminCode(mailboxUI.quickCode, mailboxUI.quickQty);
  const composerCode =
    mailboxUI.category === 'gear' && mailboxUI.gearId
      ? formatGearInstanceCode({
          slot: mailboxUI.gearSlot,
          id: mailboxUI.gearId,
          refinePlus: mailboxUI.refinePlus,
          gemId: mailboxUI.gearSlot === 'weapon' && mailboxUI.gemId !== 'none' ? mailboxUI.gemId : null
        })
      : mailboxUI.category === 'item' && mailboxUI.itemId
        ? GameData.itemMap?.[mailboxUI.itemId]?.baseCode || ''
        : mailboxUI.category === 'tool' && mailboxUI.toolId
          ? GameData.tools?.[mailboxUI.toolId]?.baseCode || ''
          : '';

  let composerFieldsHtml;

  if (mailboxUI.category === 'gear') {
    composerFieldsHtml = `
      <div class="adm-set-bar">
        <select id="adm-mail-slot" class="adm-select" style="flex:0 1 130px" aria-label="Ranura">
          ${SET_SLOT_ORDER.map(
            ({ slot, label }) =>
              `<option value="${slot}" ${mailboxUI.gearSlot === slot ? 'selected' : ''}>${label}</option>`
          ).join('')}
        </select>
        <select id="adm-mail-gear" class="adm-select" aria-label="Pieza de equipo">
          ${gearOptions
            .map((p) => {
              const bc = getGearNumericMeta(mailboxUI.gearSlot, p.id)?.baseCode || '';
              return `<option value="${escapeHtml(p.id)}" ${mailboxUI.gearId === p.id ? 'selected' : ''}>${bc ? `[${bc}] ` : ''}${escapeHtml(p.name)}</option>`;
            })
            .join('')}
        </select>
      </div>

      <div class="adm-tool-row">
        <span style="font-size:11px;font-weight:700">Nivel de Refinado:</span>
        <div class="adm-lv-pills">
          ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]
            .map(
              (p) =>
                `<button type="button" class="adm-lv-btn ${mailboxUI.refinePlus === p ? 'active' : ''}" data-mail-plus="${p}">+${p}</button>`
            )
            .join('')}
        </div>
      </div>

      ${
        mailboxUI.gearSlot === 'weapon' && gemList.length
          ? `<div class="adm-tool-row">
              <span style="font-size:11px;font-weight:700">Gema en Arma:</span>
              <div class="adm-lv-pills">
                <button type="button" class="adm-lv-btn ${mailboxUI.gemId === 'none' ? 'active' : ''}" data-mail-gem="none">Sin</button>
                ${gemList
                  .map(
                    (g) =>
                      `<button type="button" class="adm-lv-btn ${mailboxUI.gemId === g.id ? 'active' : ''}" data-mail-gem="${escapeHtml(g.id)}" style="color:${g.color}">${escapeHtml(g.name.replace('Gema de ', '').replace('Gema ', ''))}</button>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }

      ${
        sets.length > 0
          ? `<div class="adm-set-bar" style="padding-top:4px;border-top:1px dashed rgba(206,158,74,0.22)">
              <select id="adm-mail-set-select" class="adm-select" aria-label="Set a enviar">
                ${sets
                  .map((s) => {
                    const idxTag = s.setIndex < 100 ? `#${String(s.setIndex).padStart(3, '0')} ` : '';
                    return `<option value="${escapeHtml(s.id)}" ${mailboxUI.mailSetId === s.id ? 'selected' : ''}>${idxTag}${escapeHtml(s.name)} (${Object.keys(s.pieces).length} pzas)</option>`;
                  })
                  .join('')}
              </select>
              <button type="button" class="btn btn-primary btn-sm" id="adm-mail-send-set-btn" title="Envía todas las piezas del set elegido con este +nivel">
                ⚔ Enviar Set (+${mailboxUI.refinePlus})
              </button>
            </div>`
          : ''
      }
    `;
  } else if (mailboxUI.category === 'item') {
    composerFieldsHtml = `
      <div class="adm-set-bar">
        <select id="adm-mail-item" class="adm-select" aria-label="Ítem">
          ${allItems
            .map((it) => {
              const bc = it.baseCode || '';
              return `<option value="${escapeHtml(it.id)}" ${mailboxUI.itemId === it.id ? 'selected' : ''}>${bc ? `[${bc}] ` : ''}${escapeHtml(it.name)}</option>`;
            })
            .join('')}
        </select>
        <input type="number" id="adm-mail-qty" class="adm-input" style="flex:0 0 76px" min="1" max="999" value="${mailboxUI.itemQty}" />
      </div>
      <div class="adm-row">
        ${[1, 5, 10, 25, 50]
          .map(
            (q) =>
              `<button type="button" class="adm-lv-btn ${mailboxUI.itemQty === q ? 'active' : ''}" data-mail-qty="${q}">×${q}</button>`
          )
          .join('')}
      </div>
    `;
  } else if (mailboxUI.category === 'tool') {
    const toolKeys = ['axe', 'pickaxe', 'hoe', 'rod', 'hammer'];
    composerFieldsHtml = `
      <div class="adm-set-bar">
        <select id="adm-mail-tool" class="adm-select" aria-label="Herramienta">
          ${toolKeys
            .map((tk) => {
              const def = GameData.tools?.[tk];
              const bc = def?.baseCode || '';
              return `<option value="${tk}" ${mailboxUI.toolId === tk ? 'selected' : ''}>${bc ? `[${bc}] ` : ''}${escapeHtml(def?.name || tk)}</option>`;
            })
            .join('')}
        </select>
      </div>
      <div class="adm-tool-row">
        <span style="font-size:11px;font-weight:700">Nivel:</span>
        <div class="adm-lv-pills">
          ${[1, 2, 3, 4, 5, 6]
            .map(
              (lv) =>
                `<button type="button" class="adm-lv-btn ${mailboxUI.toolLevel === lv ? 'active' : ''}" data-mail-tool-lv="${lv}">Nv.${lv}</button>`
            )
            .join('')}
        </div>
      </div>
    `;
  } else {
    const isWings = mailboxUI.category === 'wings';
    composerFieldsHtml = `
      <div class="adm-set-bar">
        <input
          type="text"
          id="adm-mail-cosmetic-name"
          class="adm-input"
          placeholder="${isWings ? 'Ej: Alas del Olimpo' : 'Ej: Lobo de Guerra'}"
          value="${escapeHtml(mailboxUI.cosmeticName)}"
        />
        <input
          type="text"
          id="adm-mail-cosmetic-id"
          class="adm-input"
          style="flex:0 1 130px"
          placeholder="${isWings ? 'ID: wings_olimpo' : 'ID: pet_lobo'}"
          value="${escapeHtml(mailboxUI.cosmeticId)}"
        />
      </div>
      <div class="adm-tool-row">
        <span style="font-size:11px;font-weight:700">Nivel (+0 a +13):</span>
        <div class="adm-lv-pills">
          ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]
            .map(
              (p) =>
                `<button type="button" class="adm-lv-btn ${mailboxUI.refinePlus === p ? 'active' : ''}" data-mail-plus="${p}">+${p}</button>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  const selIdx = mailboxUI.selectedSlotIndex;
  const selEntry = selIdx !== null ? slots[selIdx] : null;
  const selDesc = selEntry ? describeAdminChestEntry(selEntry) : null;

  const gridCellsHtml = slots
    .map((entry, idx) => {
      const info = entry ? describeAdminChestEntry(entry) : null;
      const isSel = selIdx === idx;
      const isMoveTarget = selIdx !== null && selIdx !== idx && Boolean(selEntry);
      const refCls = info?.visualTier > 0 ? `refine-tier-${info.visualTier}` : '';
      return `
        <button
          type="button"
          class="adm-mail-cell ${entry ? 'is-filled' : ''} ${isSel ? 'is-selected' : ''} ${isMoveTarget ? 'is-move-target' : ''} ${refCls}"
          data-mail-cell="${idx}"
          title="${info ? escapeHtml(`${info.name}${info.code ? ` [${info.code}]` : ''} — ${info.sub}`) : `Casillero #${idx + 1} (vacío)`}"
        >
          ${info ? iconHTML(info.iconKey, 28) : ''}
          ${info?.badge ? `<span class="adm-mail-cell-plus">${escapeHtml(info.badge)}</span>` : ''}
          ${info?.qtyBadge ? `<span class="adm-mail-cell-qty">${escapeHtml(info.qtyBadge)}</span>` : ''}
          ${info?.gemObj ? `<span class="adm-mail-cell-gem" style="color:${info.gemObj.color}">♦</span>` : ''}
          <span class="adm-mail-cell-idx">${idx + 1}</span>
        </button>
      `;
    })
    .join('');

  return `
    <!-- 1. SELECTOR DE CUENTA DESTINO -->
    <div class="adm-section">
      <div class="adm-sec-title">
        <span>Cuenta Destino del Baúl Admin</span>
        <small>Activa: ${escapeHtml(currentAcc.name)}</small>
      </div>
      <div class="adm-set-bar">
        <select id="adm-mail-account" class="adm-select" aria-label="Cuenta destino">
          ${accounts
            .map((a) => {
              const cnt = getAdminChestCount(a.id);
              const ownTag = a.id === currentAcc.id ? ' [TU CUENTA]' : '';
              return `<option value="${escapeHtml(a.id)}" ${a.id === targetAcc.id ? 'selected' : ''}>${escapeHtml(a.name)}${ownTag} (${cnt}/${ADMIN_CHEST_SLOTS})</option>`;
            })
            .join('')}
        </select>
        <button type="button" class="btn btn-ghost btn-sm" id="adm-mail-toggle-new-acc">
          ${mailboxUI.showNewAccountForm ? '✕ Cerrar' : '+ Nueva Cuenta'}
        </button>
        ${
          !isOwnAccount
            ? `<button type="button" class="btn btn-primary btn-sm" id="adm-mail-switch-acc" title="Cambiar cuenta activa para probar retiro en la isla">Usar esta cuenta</button>`
            : ''
        }
      </div>

      ${
        mailboxUI.showNewAccountForm
          ? `<div class="adm-set-bar" style="padding-top:4px;border-top:1px solid rgba(206,158,74,0.22)">
              <input type="text" id="adm-new-acc-name" class="adm-input" placeholder="Nombre del jugador (ej: Juan_PVP)" />
              <input type="text" id="adm-new-acc-id" class="adm-input" style="flex:0 1 140px" placeholder="ID opcional (ej: acc_juan)" />
              <button type="button" class="btn btn-success btn-sm" id="adm-new-acc-save">Registrar</button>
            </div>`
          : ''
      }
    </div>

    <!-- 2. ENVÍO RÁPIDO POR CÓDIGO NUMÉRICO (ESTILO MU) -->
    <div class="adm-section">
      <div class="adm-sec-title">
        <span>⚡ Envío Rápido por Código</span>
        <small>cat-idx-+plus-Ggem → ${escapeHtml(targetAcc.name)}</small>
      </div>
      <div class="adm-set-bar">
        <input
          type="text"
          id="adm-code-input"
          class="adm-input adm-code-input"
          placeholder="Ej: 0-002-+13-G1 · 3-002-+13 · 11-056"
          value="${escapeHtml(mailboxUI.quickCode)}"
          autocomplete="off"
        />
        <input
          type="number"
          id="adm-code-qty"
          class="adm-input"
          style="flex:0 0 72px"
          min="1"
          max="999"
          title="Cantidad (para ítems 11-xxx) o Nivel 1..6 (para herramientas 8-xxx)"
          value="${mailboxUI.quickQty}"
        />
      </div>
      <div class="adm-row" style="gap:4px">
        ${QUICK_CODE_EXAMPLES.map(
          (code) =>
            `<button type="button" class="adm-code-chip" data-code-preset="${code}">${code}</button>`
        ).join('')}
      </div>
      <div id="adm-code-preview" class="adm-code-preview ${!quickRes.empty && !quickRes.ok ? 'is-error' : ''}">
        ${buildQuickCodePreviewHTML(quickRes)}
      </div>
    </div>

    <div class="adm-mail-layout">
      <!-- 3. CREADOR MANUAL Y ENVÍO DE ENTREGAS -->
      <div class="adm-section">
        <div class="adm-sec-title">
          <span>Enviar al Baúl Admin</span>
          <small>${composerCode ? `<span class="adm-code-tag">${escapeHtml(composerCode)}</span>` : `→ ${escapeHtml(targetAcc.name)}`}</small>
        </div>

        <div class="adm-row">
          ${[
            ['gear', 'Equipo'],
            ['item', 'Ítem'],
            ['tool', 'Herram.'],
            ['wings', 'Alas'],
            ['pet', 'Mascota']
          ]
            .map(
              ([cat, lbl]) =>
                `<button type="button" class="adm-lv-btn ${mailboxUI.category === cat ? 'active' : ''}" style="padding:0 8px" data-mail-cat="${cat}">${lbl}</button>`
            )
            .join('')}
        </div>

        ${composerFieldsHtml}

        <input
          type="text"
          id="adm-mail-note"
          class="adm-input"
          placeholder="Nota opcional (ej: Compra VIP / Premio Evento)..."
          value="${escapeHtml(mailboxUI.note)}"
        />

        <div class="adm-row">
          <button type="button" class="btn btn-gold btn-sm" id="adm-mail-send-btn" style="flex:1">
            📦 Enviar al Baúl Admin
          </button>
        </div>
      </div>

      <!-- 4. VISTA EN VIVO 6×4 DEL BAÚL ADMIN (SOLO ORGANIZAR Y ELIMINAR) -->
      <div class="adm-section">
        <div class="adm-sec-title">
          <span>Contenido del Baúl (6×4)</span>
          <small>${usedCount}/${ADMIN_CHEST_SLOTS} ocupados</small>
        </div>

        <div class="adm-mail-grid" id="adm-mail-grid">${gridCellsHtml}</div>

        <div class="adm-mail-detail">
          ${
            selDesc
              ? `<div style="min-width:0;flex:1">
                  <div style="font-weight:800;color:#ffe28a">
                    Casillero #${selIdx + 1}: ${escapeHtml(selDesc.name)}
                    ${selDesc.code ? `<span class="adm-code-tag">${escapeHtml(selDesc.code)}</span>` : ''}
                  </div>
                  <div class="adm-hint">${escapeHtml(selDesc.sub)}${selDesc.note ? ` · "${escapeHtml(selDesc.note)}"` : ''}</div>
                  <div class="adm-hint" style="color:#86efac">Tocá otro casillero para mover o intercambiar.</div>
                </div>
                <div class="adm-row" style="gap:4px">
                  <button type="button" class="btn btn-danger btn-sm" id="adm-mail-remove-one">🗑 Eliminar</button>
                </div>`
              : `<div class="adm-hint">
                  Vista del Baúl Admin de <b>${escapeHtml(targetAcc.name)}</b>. Tocá un objeto para acomodarlo o eliminarlo. El jugador lo retira desde el Baúl Admin de su Isla Privada.
                </div>`
          }
        </div>
      </div>
    </div>
  `;
}

function renderAdminModal() {
  ensureAdminStyles();
  closeAdminOverlay();

  const overlay = createProtectedOverlay();
  const sheet = document.createElement('div');
  sheet.className = 'adm-sheet';
  overlay.appendChild(sheet);

  activeKeyHandler = (e) => {
    if (e.key === 'Escape') closeAdminOverlay();
  };
  window.addEventListener('keydown', activeKeyHandler);

  const bindItemGiveButtons = (container) => {
    container.querySelectorAll('[data-give-id]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.giveId;
        const qty = Number(b.dataset.giveQty) || 1;
        const added = Number(addItem(id, qty)) || 0;
        if (added > 0) {
          audio?.playPlant?.();
          notify(`+${added} ${GameData.itemMap?.[id]?.name || id}`);
        } else {
          audio?.playError?.();
          notify('Sin espacio para este ítem', true);
        }
        const gridEl = sheet.querySelector('#adm-items-grid');
        const countEl = sheet.querySelector('#adm-items-count');
        if (gridEl) {
          const res = buildFilteredItemsHTML(itemSearch);
          gridEl.innerHTML = res.html;
          if (countEl) countEl.textContent = `${res.count} ítems`;
          bindItemGiveButtons(gridEl);
        }
      };
    });
  };

  const drawBody = (preserveScroll = true) => {
    const prevBody = sheet.querySelector('.adm-body');
    const savedScroll = preserveScroll && prevBody ? prevBody.scrollTop : 0;

    const stats = getPlayerStats();
    const eqW = state.equipment?.weapon;
    const hasEqW = Boolean(eqW && eqW !== 'none');
    const ownMailboxCount = getAdminChestCount();

    let contentHtml;

    if (adminTab === 'hero') {
      contentHtml = `
        <div class="adm-section">
          <div class="adm-sec-title"><span>Oro y Progreso</span><small>Oro: ${(state.gold || 0).toLocaleString('es-AR')} · Nv. ${state.level}</small></div>
          <div class="adm-row">
            <button type="button" class="btn btn-gold btn-sm" data-adm-gold="1000">+1.000 Oro</button>
            <button type="button" class="btn btn-gold btn-sm" data-adm-gold="10000">+10.000 Oro</button>
            <button type="button" class="btn btn-gold btn-sm" data-adm-gold="100000">+100.000 Oro</button>
            <button type="button" class="btn btn-primary btn-sm" data-adm-lv="1">+1 Nivel</button>
            <button type="button" class="btn btn-primary btn-sm" data-adm-lv="5">+5 Niveles</button>
            <button type="button" class="btn btn-primary btn-sm" data-adm-pts="5">+5 Pts Atrib/Maest.</button>
          </div>
        </div>

        <div class="adm-section">
          <div class="adm-sec-title"><span>Supervivencia y Combate</span><small>HP ${Math.round(state.hp)}/${stats.maxHp} · EN ${Math.round(state.energy)}/${stats.maxEnergy}</small></div>
          <div class="adm-row">
            <button type="button" class="btn btn-success btn-sm" id="adm-heal-full">Curar 100% HP/EN</button>
            <button type="button" class="btn ${godModeTimer ? 'btn-danger' : 'btn-ghost'} btn-sm" id="adm-god-toggle">
              ${godModeTimer ? '🛡 Modo Dios: ACTIVO' : '🛡 Activar Modo Dios'}
            </button>
          </div>
        </div>
      `;
    } else if (adminTab === 'gear') {
      const sets = buildAvailableSets();
      if (!selectedSetId || !sets.some((s) => s.id === selectedSetId)) {
        selectedSetId = sets[0]?.id || '__equipped__';
      }
      const activeSet = sets.find((s) => s.id === selectedSetId) || sets[0];
      const activeEntries = SET_SLOT_ORDER
        .map(({ slot, label }) => {
          const pieceId = activeSet?.pieces?.[slot];
          const piece = pieceId ? getSlotDict(slot)?.[pieceId] : null;
          return piece ? { slot, label, pieceId, piece } : null;
        })
        .filter(Boolean);

      const allSamePlus =
        activeEntries.length > 0 &&
        activeEntries.every(
          (e) =>
            getTargetPiecePlus(e.slot, e.pieceId) ===
            getTargetPiecePlus(activeEntries[0].slot, activeEntries[0].pieceId)
        )
          ? getTargetPiecePlus(activeEntries[0].slot, activeEntries[0].pieceId)
          : -1;

      const targetWeaponId = activeSet?.pieces?.weapon || (hasEqW ? eqW : null);
      const targetWeaponDef = targetWeaponId ? GameData.weapons?.[targetWeaponId] : null;
      const curGemId = targetWeaponId ? getTargetWeaponGem(targetWeaponId) : null;
      const gemList = Object.values(WEAPON_GEMS || {});

      const setPiecesHtml = activeEntries.length
        ? activeEntries
            .map(({ slot, label, pieceId, piece }) => {
              const curPlus = getTargetPiecePlus(slot, pieceId);
              const isEq = state.equipment?.[slot] === pieceId;
              const liveCode = formatGearInstanceCode({
                slot,
                id: pieceId,
                refinePlus: curPlus,
                gemId: slot === 'weapon' ? getTargetWeaponGem(pieceId) : null
              });
              return `
                <div class="adm-piece-card ${isEq ? 'is-equipped' : ''}">
                  <div class="adm-piece-head">
                    <span class="adm-piece-ico">${iconHTML(piece.iconKey || `slot_${slot}`, 22)}</span>
                    <div class="adm-piece-meta">
                      <div class="adm-piece-name">${escapeHtml(piece.name)} ${curPlus > 0 ? `<span style="color:#f8ca54">+${curPlus}</span>` : ''}</div>
                      <div class="adm-piece-slot">
                        <span>${label} ${isEq ? '· ★ Equipada' : '· Borrador'}</span>
                        ${liveCode ? `<span class="adm-code-tag">${escapeHtml(liveCode)}</span>` : ''}
                      </div>
                    </div>
                  </div>
                  <div class="adm-row" style="gap:4px">
                    <div class="adm-lv-pills">
                      ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]
                        .map(
                          (p) =>
                            `<button type="button" class="adm-lv-btn ${curPlus === p ? 'active' : ''}" data-piece-slot="${slot}" data-piece-id="${escapeHtml(pieceId)}" data-piece-plus="${p}">+${p}</button>`
                        )
                        .join('')}
                    </div>
                    <button type="button" class="btn ${isEq ? 'btn-success' : 'btn-gold'} btn-sm" style="min-height:25px;padding:2px 8px;font-size:10px" data-equip-slot="${slot}" data-equip-id="${escapeHtml(pieceId)}">
                      ${isEq ? 'Equip.' : 'Equipar'}
                    </button>
                    <button type="button" class="btn btn-ghost btn-sm" style="min-height:25px;padding:2px 7px;font-size:10px" data-bag-slot="${slot}" data-bag-id="${escapeHtml(pieceId)}" title="Crear copia nueva en mochila con este +nivel">+Bag</button>
                    <button type="button" class="btn btn-primary btn-sm" style="min-height:25px;padding:2px 7px;font-size:10px" data-send-slot="${slot}" data-send-id="${escapeHtml(pieceId)}" title="Enviar al Baúl Admin con este +nivel">📦</button>
                  </div>
                </div>
              `;
            })
            .join('')
        : '<div style="font-size:11px;color:#9fa6b8;padding:4px">No hay piezas en este set o equipadas.</div>';

      const slotCatalogs = [
        ['weapon', 'Armas', GameData.weapons],
        ['shield', 'Escudos', GameData.shields],
        ['helmet', 'Cascos', GameData.helmets],
        ['armor', 'Pecheras', GameData.armors],
        ['gauntlets', 'Guanteletes', GameData.gauntlets],
        ['legs', 'Piernas', GameData.legs],
        ['boots', 'Botas', GameData.boots],
        ['amulet', 'Amuletos', GameData.amulets]
      ];

      const gearCards = [];
      for (const [slot, label, dict] of slotCatalogs) {
        if (!dict) continue;
        for (const piece of Object.values(dict)) {
          if (!piece || piece.id === 'none') continue;
          const isEq = state.equipment?.[slot] === piece.id;
          const plus = slot !== 'amulet' ? getTargetPiecePlus(slot, piece.id) : 0;
          const baseCode = piece.baseCode || getGearNumericMeta(slot, piece.id)?.baseCode || '';
          gearCards.push(`
            <div class="adm-item-row">
              <div class="adm-item-left">
                ${iconHTML(piece.iconKey || 'gl_mace', 24)}
                <div style="min-width:0">
                  <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(piece.name)}${plus > 0 ? ` <span style="color:#f8ca54">+${plus}</span>` : ''}</div>
                  <small style="color:var(--text-muted)">${label} ${baseCode ? `<span class="adm-code-tag">${escapeHtml(baseCode)}</span>` : ''}</small>
                </div>
              </div>
              <div class="adm-row" style="flex-wrap:nowrap">
                <button type="button" class="btn ${isEq ? 'btn-success' : 'btn-gold'} btn-sm" data-equip-slot="${slot}" data-equip-id="${escapeHtml(piece.id)}">
                  ${isEq ? 'Equipado' : 'Equipar'}
                </button>
                ${slot !== 'amulet' ? `<button type="button" class="btn btn-ghost btn-sm" data-bag-slot="${slot}" data-bag-id="${escapeHtml(piece.id)}">+Bag</button>` : ''}
              </div>
            </div>
          `);
        }
      }

      contentHtml = `
        <div class="adm-section">
          <div class="adm-sec-title">
            <span>Configurador de Sets (+0 a +13 por Instancia)</span>
            <small>${activeEntries.length} piezas</small>
          </div>
          <div class="adm-hint">
            Cambiar +0..+13 solo afecta la pieza equipada o la copia nueva que generes con <b>+Bag</b> / <b>📦 Baúl</b> (nunca replica a copias ya guardadas).
          </div>

          <div class="adm-set-bar">
            <select id="adm-set-select" class="adm-select" aria-label="Seleccionar Set">
              ${sets
                .map((s) => {
                  const cnt = Object.keys(s.pieces).length;
                  const idxTag = !s.isCurrentEquipped && s.setIndex < 100 ? `#${String(s.setIndex).padStart(3, '0')} ` : '';
                  return `<option value="${escapeHtml(s.id)}" ${s.id === activeSet?.id ? 'selected' : ''}>${idxTag}${escapeHtml(s.name)} (${cnt} pzas)</option>`;
                })
                .join('')}
            </select>
            <button type="button" class="btn btn-ghost btn-sm" id="adm-toggle-set-drawer">
              ${setPanelOpen ? '▲ Ocultar' : '▼ Abrir Set'}
            </button>
            ${
              !activeSet?.isCurrentEquipped
                ? `<button type="button" class="btn btn-gold btn-sm" id="adm-equip-selected-set">⚔ Equipar Set</button>
                   <button type="button" class="btn btn-ghost btn-sm" id="adm-bag-selected-set">+Bag Set</button>
                   <button type="button" class="btn btn-primary btn-sm" id="adm-mail-selected-set">📦 Al Baúl</button>`
                : ''
            }
          </div>

          <div id="adm-set-drawer" class="adm-set-drawer ${setPanelOpen ? '' : 'is-collapsed'}">
            <div class="adm-tool-row">
              <span style="font-size:11px;font-weight:800;color:#f8dfa0">Nivel de TODO el Set (${activeEntries.length} piezas):</span>
              <div class="adm-lv-pills">
                ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]
                  .map(
                    (p) =>
                      `<button type="button" class="adm-lv-btn ${allSamePlus === p ? 'active' : ''}" data-adm-set-all="${p}" ${activeEntries.length === 0 ? 'disabled' : ''}>+${p}</button>`
                  )
                  .join('')}
              </div>
            </div>

            ${
              gemList.length
                ? `<div class="adm-tool-row">
                    <span style="font-size:11px;font-weight:700">Gema en Arma (${escapeHtml(targetWeaponDef?.name || 'Ninguna')}):</span>
                    <div class="adm-lv-pills">
                      <button type="button" class="adm-lv-btn ${!curGemId ? 'active' : ''}" data-gem-id="none" data-weapon-id="${escapeHtml(targetWeaponId || '')}" ${!targetWeaponId ? 'disabled' : ''}>Sin</button>
                      ${gemList
                        .map(
                          (g) =>
                            `<button type="button" class="adm-lv-btn ${curGemId === g.id ? 'active' : ''}" data-gem-id="${escapeHtml(g.id)}" data-weapon-id="${escapeHtml(targetWeaponId || '')}" ${!targetWeaponId ? 'disabled' : ''} style="color:${g.color}">${escapeHtml(g.name.replace('Gema de ', '').replace('Gema ', ''))}</button>`
                        )
                        .join('')}
                    </div>
                  </div>`
                : ''
            }

            ${setPiecesHtml}
          </div>
        </div>

        <div class="adm-section">
          <div class="adm-sec-title"><span>Catálogo Individual (Todas las Piezas)</span><small>${gearCards.length}</small></div>
          <div class="adm-grid-2">${gearCards.join('')}</div>
        </div>
      `;
    } else if (adminTab === 'mailbox') {
      contentHtml = buildMailboxTabHTML();
    } else if (adminTab === 'items') {
      const toolKeys = ['axe', 'pickaxe', 'hoe', 'rod', 'hammer'];
      const itemsRes = buildFilteredItemsHTML(itemSearch);

      contentHtml = `
        <div class="adm-section">
          <div class="adm-sec-title"><span>Herramientas (Nv. 1 a Nv. 6)</span></div>
          ${toolKeys
            .map((tk) => {
              const cur = state.tools?.[tk] || 0;
              const def = GameData.tools?.[tk];
              const bc = def?.baseCode || getGearNumericMeta('tool', tk)?.baseCode || '';
              return `
                <div class="adm-tool-row">
                  <div class="adm-item-left">
                    ${iconHTML(toolIconKey(tk, Math.max(1, cur)), 24)}
                    <span>${escapeHtml(def?.name || tk)} (Nv.${cur}) ${bc ? `<span class="adm-code-tag">${escapeHtml(bc)}</span>` : ''}</span>
                  </div>
                  <div class="adm-lv-pills">
                    ${[0, 1, 2, 3, 4, 5, 6]
                      .map(
                        (lv) =>
                          `<button type="button" class="adm-lv-btn ${cur === lv ? 'active' : ''}" data-tool-key="${tk}" data-tool-lv="${lv}">${lv === 0 ? '0' : `N${lv}`}</button>`
                      )
                      .join('')}
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>

        <div class="adm-section">
          <div class="adm-sec-title"><span>Packs Rápidos de Pruebas</span></div>
          <div class="adm-row">
            <button type="button" class="btn btn-ghost btn-sm" data-adm-pack="wood">+50 Maderas/Roca</button>
            <button type="button" class="btn btn-ghost btn-sm" data-adm-pack="ores">+30 Minerales</button>
            <button type="button" class="btn btn-ghost btn-sm" data-adm-pack="refined">+30 Refinados</button>
            <button type="button" class="btn btn-gold btn-sm" data-adm-pack="ingots">+20 Lingotes Nv.3</button>
            <button type="button" class="btn btn-success btn-sm" data-adm-pack="gems">+15 Gemas</button>
            <button type="button" class="btn btn-primary btn-sm" data-adm-pack="potions">+10 Pociones</button>
            <button type="button" class="btn btn-ghost btn-sm" data-adm-pack="forge">+10 Piezas Forja</button>
          </div>
        </div>

        <div class="adm-section">
          <div class="adm-sec-title"><span>Dar Cualquier Ítem</span><small id="adm-items-count">${itemsRes.count} ítems</small></div>
          <input type="search" id="adm-item-search" class="adm-search" placeholder="Buscar ítem por nombre, ID o código (ej: 11-056)..." value="${escapeHtml(itemSearch)}" autocomplete="off" />
          <div id="adm-items-grid" class="adm-grid-2">${itemsRes.html}</div>
        </div>
      `;
    } else {
      contentHtml = `
        <div class="adm-section">
          <div class="adm-sec-title"><span>Viaje Instantáneo (Sin Costo)</span></div>
          <div class="adm-row">
            ${(GameData.islands || [])
              .map(
                (isl) =>
                  `<button type="button" class="btn ${state.currentIslandId === isl.id ? 'btn-gold' : 'btn-ghost'} btn-sm" data-adm-tp="${escapeHtml(isl.id)}">${escapeHtml(isl.name)}</button>`
              )
              .join('')}
          </div>
        </div>

        <div class="adm-section">
          <div class="adm-sec-title"><span>Desbloqueos y Utilidades</span></div>
          <div class="adm-row">
            <button type="button" class="btn btn-gold btn-sm" id="adm-unlock-recipes">📜 Desbloquear Todas las Recetas</button>
            <button type="button" class="btn btn-primary btn-sm" id="adm-max-ship">⛵ Barco al Máximo</button>
            <button type="button" class="btn btn-ghost btn-sm" id="adm-force-save">💾 Guardar Partida</button>
            <button type="button" class="btn btn-danger btn-sm" id="adm-clear-inv">🗑 Vaciar Materiales</button>
          </div>
        </div>
      `;
    }

    sheet.innerHTML = `
      <div class="adm-head">
        <h2>⚙ PANEL ADMIN — MERCADERE DEV</h2>
        <div class="adm-head-right">
          <button type="button" class="btn btn-ghost btn-sm" id="adm-lock" title="Bloquear sesión (pedirá PIN)">🔒</button>
          <button type="button" class="close-btn" id="adm-close">✕</button>
        </div>
      </div>
      <div class="adm-tabs">
        <button type="button" class="tab-btn ${adminTab === 'hero' ? 'active' : ''}" data-adm-tab="hero">Héroe & Oro</button>
        <button type="button" class="tab-btn ${adminTab === 'gear' ? 'active' : ''}" data-adm-tab="gear">Sets & Equipo (+13)</button>
        <button type="button" class="tab-btn ${adminTab === 'mailbox' ? 'active' : ''}" data-adm-tab="mailbox">
          📦 Baúl Admin${ownMailboxCount > 0 ? `<span class="adm-tab-badge">${ownMailboxCount}</span>` : ''}
        </button>
        <button type="button" class="tab-btn ${adminTab === 'items' ? 'active' : ''}" data-adm-tab="items">Herramientas & Ítems</button>
        <button type="button" class="tab-btn ${adminTab === 'world' ? 'active' : ''}" data-adm-tab="world">Mundo & Pruebas</button>
      </div>
      <div class="adm-body">${contentHtml}</div>
    `;

    const nextBody = sheet.querySelector('.adm-body');
    if (nextBody && savedScroll > 0) nextBody.scrollTop = savedScroll;

    // ---- EVENTOS GENERALES ----
    sheet.querySelector('#adm-close').onclick = closeAdminOverlay;
    sheet.querySelector('#adm-lock').onclick = () => {
      setUnlocked(false);
      audio?.playPlant?.();
      closeAdminOverlay();
    };

    sheet.querySelectorAll('[data-adm-tab]').forEach((b) => {
      b.onclick = () => {
        adminTab = b.dataset.admTab;
        audio?.playPlant?.();
        drawBody(false);
      };
    });

    // ---- HÉROE & ORO ----
    sheet.querySelectorAll('[data-adm-gold]').forEach((b) => {
      b.onclick = () => {
        const amt = Number(b.dataset.admGold);
        state.gold = (state.gold || 0) + amt;
        audio?.playUpgrade?.();
        notify(`+${amt.toLocaleString('es-AR')} Oro`);
        drawBody();
      };
    });

    sheet.querySelectorAll('[data-adm-lv]').forEach((b) => {
      b.onclick = () => {
        const n = Number(b.dataset.admLv);
        const targetLv = (state.level || 1) + n;
        let guard = 0;
        while ((state.level || 1) < targetLv && guard < 40) {
          const needed = Math.max(120, (state.level || 1) * 120);
          addXP(needed);
          guard++;
        }
        const st = getPlayerStats();
        state.hp = st.maxHp;
        state.energy = st.maxEnergy;
        audio?.playUpgrade?.();
        bus.emit('level_up', { level: state.level });
        notify(`Nivel actual: ${state.level}`);
        drawBody();
      };
    });

    sheet.querySelectorAll('[data-adm-pts]').forEach((b) => {
      b.onclick = () => {
        const pts = Number(b.dataset.admPts);
        state.attrPoints = (state.attrPoints || 0) + pts;
        state.skillPoints = (state.skillPoints || 0) + pts;
        audio?.playUpgrade?.();
        notify(`+${pts} puntos de Atributo y Maestría`);
        drawBody();
      };
    });

    sheet.querySelector('#adm-heal-full')?.addEventListener('click', () => {
      const st = getPlayerStats();
      state.hp = st.maxHp;
      state.energy = st.maxEnergy;
      audio?.playUpgrade?.();
      notify('HP y Energía restaurados al 100%');
      drawBody();
    });

    sheet.querySelector('#adm-god-toggle')?.addEventListener('click', () => {
      toggleGodMode();
      drawBody();
    });

    // ---- SETS & EQUIPO (INSTANCIAS INDEPENDIENTES) ----
    sheet.querySelector('#adm-set-select')?.addEventListener('change', (e) => {
      selectedSetId = e.target.value;
      setPanelOpen = true;
      audio?.playPlant?.();
      drawBody();
    });

    sheet.querySelector('#adm-toggle-set-drawer')?.addEventListener('click', () => {
      setPanelOpen = !setPanelOpen;
      audio?.playPlant?.();
      drawBody();
    });

    sheet.querySelector('#adm-equip-selected-set')?.addEventListener('click', () => {
      const sets = buildAvailableSets();
      const activeSet = sets.find((s) => s.id === selectedSetId);
      if (!activeSet) return;
      let count = 0;
      for (const { slot } of SET_SLOT_ORDER) {
        const id = activeSet.pieces[slot];
        if (!id) continue;
        const plus = getTargetPiecePlus(slot, id);
        const gemId = slot === 'weapon' ? getTargetWeaponGem(id) : null;
        if (grantAndEquipPiece(slot, id, plus, gemId)) count++;
      }
      notify(`${activeSet.name} (${count} piezas) equipado`);
      drawBody();
    });

    sheet.querySelector('#adm-bag-selected-set')?.addEventListener('click', () => {
      const sets = buildAvailableSets();
      const activeSet = sets.find((s) => s.id === selectedSetId);
      if (!activeSet) return;
      let added = 0;
      for (const { slot } of SET_SLOT_ORDER) {
        const id = activeSet.pieces[slot];
        if (!id) continue;
        const plus = getTargetPiecePlus(slot, id);
        const gemId = slot === 'weapon' ? getTargetWeaponGem(id) : null;
        if (addGearToBag(slot, id, null, { refinePlus: plus, gemId })) added++;
      }
      if (added > 0) {
        audio?.playCraft?.();
        notify(`+${added} piezas de ${activeSet.name} a la mochila`);
      } else {
        audio?.playError?.();
        notify('Mochila 12×5 llena: liberá espacio', true);
      }
      drawBody();
    });

    sheet.querySelector('#adm-mail-selected-set')?.addEventListener('click', () => {
      const sets = buildAvailableSets();
      const activeSet = sets.find((s) => s.id === selectedSetId);
      if (!activeSet) return;
      const targetAccId = mailboxUI.accountId || getCurrentAccount().id;
      let sent = 0;
      for (const { slot } of SET_SLOT_ORDER) {
        const id = activeSet.pieces[slot];
        if (!id) continue;
        const plus = getTargetPiecePlus(slot, id);
        const gemId = slot === 'weapon' ? getTargetWeaponGem(id) : null;
        const res = sendToAdminChest(targetAccId, {
          kind: slot,
          id,
          refinePlus: plus,
          gemId,
          note: activeSet.name
        });
        if (res.ok) sent++;
      }
      if (sent > 0) {
        audio?.playUpgrade?.();
        notify(`📦 ${sent} piezas de ${activeSet.name} enviadas al Baúl Admin`);
      } else {
        audio?.playError?.();
        notify('El Baúl Admin destino está lleno', true);
      }
      drawBody();
    });

    sheet.querySelectorAll('[data-adm-set-all]').forEach((b) => {
      b.onclick = () => {
        const sets = buildAvailableSets();
        const activeSet = sets.find((s) => s.id === selectedSetId);
        if (!activeSet) return;
        const plus = Number(b.dataset.admSetAll);
        let count = 0;
        for (const { slot } of SET_SLOT_ORDER) {
          const id = activeSet.pieces[slot];
          if (id && setTargetPiecePlus(slot, id, plus)) count++;
        }
        audio?.playUpgrade?.();
        notify(`${activeSet.name} (${count} piezas) → +${plus}`);
        drawBody();
      };
    });

    sheet.querySelectorAll('[data-piece-plus]').forEach((b) => {
      b.onclick = () => {
        const slot = b.dataset.pieceSlot;
        const pieceId = b.dataset.pieceId;
        const plus = Number(b.dataset.piecePlus);
        if (setTargetPiecePlus(slot, pieceId, plus)) {
          const piece = getSlotDict(slot)?.[pieceId];
          audio?.playUpgrade?.();
          notify(`${piece?.name || pieceId} → +${plus}`);
          drawBody();
        }
      };
    });

    sheet.querySelectorAll('[data-equip-slot]').forEach((b) => {
      b.onclick = () => {
        const slot = b.dataset.equipSlot;
        const id = b.dataset.equipId;
        const piece = getSlotDict(slot)?.[id];
        const plus = slot !== 'amulet' ? getTargetPiecePlus(slot, id) : 0;
        const gemId = slot === 'weapon' ? getTargetWeaponGem(id) : null;
        if (grantAndEquipPiece(slot, id, plus, gemId)) {
          notify(`Equipado: ${piece?.name || id}${plus > 0 ? ` +${plus}` : ''}`);
        } else {
          notify('Pieza no encontrada en GameData', true);
        }
        drawBody();
      };
    });

    sheet.querySelectorAll('[data-bag-slot]').forEach((b) => {
      b.onclick = () => {
        const slot = b.dataset.bagSlot;
        const id = b.dataset.bagId;
        const piece = getSlotDict(slot)?.[id];
        const plus = getTargetPiecePlus(slot, id);
        const gemId = slot === 'weapon' ? getTargetWeaponGem(id) : null;
        const placed = addGearToBag(slot, id, null, { refinePlus: plus, gemId });
        if (placed) {
          audio?.playCraft?.();
          notify(`Añadido a mochila: ${piece?.name || id}${plus > 0 ? ` +${plus}` : ''}`);
        } else {
          audio?.playError?.();
          notify('Mochila 12×5 llena: liberá espacio', true);
        }
        drawBody();
      };
    });

    sheet.querySelectorAll('[data-send-slot]').forEach((b) => {
      b.onclick = () => {
        const slot = b.dataset.sendSlot;
        const id = b.dataset.sendId;
        const piece = getSlotDict(slot)?.[id];
        const plus = getTargetPiecePlus(slot, id);
        const gemId = slot === 'weapon' ? getTargetWeaponGem(id) : null;
        const targetAccId = mailboxUI.accountId || getCurrentAccount().id;
        const res = sendToAdminChest(targetAccId, {
          kind: slot,
          id,
          refinePlus: plus,
          gemId
        });
        if (res.ok) {
          audio?.playUpgrade?.();
          notify(`📦 Enviado al Baúl Admin: ${piece?.name || id}${plus > 0 ? ` +${plus}` : ''}`);
        } else {
          audio?.playError?.();
          notify(res.reason || 'No se pudo enviar al Baúl Admin', true);
        }
        drawBody();
      };
    });

    sheet.querySelectorAll('[data-gem-id]').forEach((b) => {
      b.onclick = () => {
        const gId = b.dataset.gemId;
        const wId = b.dataset.weaponId;
        if (!wId) return;
        setTargetWeaponGem(wId, gId);
        if (gId === 'none') {
          audio?.playPlant?.();
          notify('Gema quitada del arma');
        } else {
          audio?.playUpgrade?.();
          notify(`Gema engarzada: ${WEAPON_GEMS?.[gId]?.name || gId}`);
        }
        drawBody();
      };
    });

    // ---- BAÚL ADMIN (ENVÍO POR CÓDIGO + CUENTAS + ORGANIZADOR 6×4) ----
    if (adminTab === 'mailbox') {
      const targetAccId = mailboxUI.accountId || getCurrentAccount().id;

      const bindQuickCodeActions = (previewEl) => {
        if (!previewEl) return;
        previewEl.querySelectorAll('[data-code-act]').forEach((btn) => {
          btn.onclick = () => {
            const act = btn.dataset.codeAct;
            const resolved = resolveAdminCode(mailboxUI.quickCode, mailboxUI.quickQty);
            if (!resolved.ok) {
              audio?.playError?.();
              notify(resolved.error || 'Código inválido', true);
              return;
            }

            if (act === 'mail') {
              let payload = null;
              if (resolved.type === 'gear') {
                payload = {
                  kind: resolved.slot,
                  id: resolved.id,
                  refinePlus: resolved.refinePlus,
                  gemId: resolved.gemId,
                  note: mailboxUI.note.trim() || resolved.displayCode
                };
              } else if (resolved.type === 'item') {
                payload = {
                  kind: 'item',
                  id: resolved.id,
                  qty: resolved.qty,
                  note: mailboxUI.note.trim() || resolved.displayCode
                };
              } else if (resolved.type === 'tool') {
                payload = {
                  kind: 'tool',
                  id: resolved.id,
                  level: resolved.level,
                  note: mailboxUI.note.trim() || resolved.displayCode
                };
              }
              if (!payload) return;
              const res = sendToAdminChest(targetAccId, payload);
              if (res.ok) {
                mailboxUI.selectedSlotIndex = res.slotIndex;
                audio?.playUpgrade?.();
                notify(`📦 ${resolved.name} [${resolved.displayCode}] → Baúl #${res.slotIndex + 1}`);
                drawBody();
              } else {
                audio?.playError?.();
                notify(res.reason || 'Baúl Admin lleno', true);
              }
            } else if (act === 'bag') {
              if (resolved.type === 'gear') {
                const ok = addGearToBag(resolved.slot, resolved.id, null, {
                  refinePlus: resolved.refinePlus,
                  gemId: resolved.gemId
                });
                if (ok) {
                  audio?.playCraft?.();
                  notify(`🎒 ${resolved.name} [${resolved.displayCode}] a la mochila`);
                } else {
                  audio?.playError?.();
                  notify('Mochila 12×5 llena', true);
                }
              } else if (resolved.type === 'item') {
                const added = Number(addItem(resolved.id, resolved.qty)) || 0;
                if (added > 0) {
                  audio?.playCraft?.();
                  notify(`+${added} ${resolved.name} [${resolved.displayCode}]`);
                } else {
                  audio?.playError?.();
                  notify('Sin espacio para este ítem', true);
                }
              }
            } else if (act === 'equip') {
              if (resolved.type === 'gear' || resolved.type === 'amulet') {
                if (grantAndEquipPiece(resolved.slot, resolved.id, resolved.refinePlus, resolved.gemId)) {
                  notify(`⚔ Equipado: ${resolved.name} [${resolved.displayCode}]`);
                  drawBody();
                }
              } else if (resolved.type === 'tool') {
                if (!state.tools) state.tools = {};
                state.tools[resolved.id] = resolved.level;
                syncGridState();
                heroPreview3D?.syncEquipment?.();
                audio?.playUpgrade?.();
                notify(`⚒ ${resolved.name} aplicada`);
                drawBody();
              }
            }
          };
        });
      };

      const refreshQuickCodePreview = () => {
        const previewEl = sheet.querySelector('#adm-code-preview');
        if (!previewEl) return;
        const resolved = resolveAdminCode(mailboxUI.quickCode, mailboxUI.quickQty);
        previewEl.classList.toggle('is-error', !resolved.empty && !resolved.ok);
        previewEl.innerHTML = buildQuickCodePreviewHTML(resolved);
        bindQuickCodeActions(previewEl);
      };

      bindQuickCodeActions(sheet.querySelector('#adm-code-preview'));

      sheet.querySelector('#adm-code-input')?.addEventListener('input', (e) => {
        mailboxUI.quickCode = e.target.value;
        refreshQuickCodePreview();
      });

      sheet.querySelector('#adm-code-qty')?.addEventListener('input', (e) => {
        mailboxUI.quickQty = Math.max(1, Math.min(999, Math.floor(Number(e.target.value) || 1)));
        refreshQuickCodePreview();
      });

      sheet.querySelectorAll('[data-code-preset]').forEach((chip) => {
        chip.onclick = () => {
          mailboxUI.quickCode = chip.dataset.codePreset;
          const inp = sheet.querySelector('#adm-code-input');
          if (inp) inp.value = mailboxUI.quickCode;
          audio?.playPlant?.();
          refreshQuickCodePreview();
        };
      });

      sheet.querySelector('#adm-mail-account')?.addEventListener('change', (e) => {
        mailboxUI.accountId = e.target.value;
        mailboxUI.selectedSlotIndex = null;
        audio?.playPlant?.();
        drawBody();
      });

      sheet.querySelector('#adm-mail-toggle-new-acc')?.addEventListener('click', () => {
        mailboxUI.showNewAccountForm = !mailboxUI.showNewAccountForm;
        audio?.playPlant?.();
        drawBody();
      });

      sheet.querySelector('#adm-mail-switch-acc')?.addEventListener('click', () => {
        if (setCurrentAccount(targetAccId)) {
          audio?.playUpgrade?.();
          notify(`Cuenta activa cambiada a ${getCurrentAccount().name}`);
          drawBody();
        }
      });

      sheet.querySelector('#adm-new-acc-save')?.addEventListener('click', () => {
        const nameVal = sheet.querySelector('#adm-new-acc-name')?.value?.trim() || '';
        const rawId = sheet.querySelector('#adm-new-acc-id')?.value?.trim() || '';
        if (!nameVal) {
          audio?.playError?.();
          notify('Escribí un nombre para la cuenta', true);
          return;
        }
        const autoId =
          rawId ||
          `acc_${nameVal
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_|_$/g, '') || Date.now().toString(36)}`;
        const res = registerAccount(autoId, nameVal, 'JUGADOR');
        if (res.ok) {
          mailboxUI.accountId = res.account.id;
          mailboxUI.showNewAccountForm = false;
          mailboxUI.selectedSlotIndex = null;
          audio?.playUpgrade?.();
          notify(`Cuenta registrada: ${res.account.name}`);
          drawBody();
        } else {
          audio?.playError?.();
          notify(res.reason || 'No se pudo registrar la cuenta', true);
        }
      });

      sheet.querySelectorAll('[data-mail-cat]').forEach((b) => {
        b.onclick = () => {
          mailboxUI.category = b.dataset.mailCat;
          audio?.playPlant?.();
          drawBody();
        };
      });

      sheet.querySelector('#adm-mail-slot')?.addEventListener('change', (e) => {
        mailboxUI.gearSlot = e.target.value;
        mailboxUI.gearId = '';
        if (mailboxUI.gearSlot !== 'weapon') mailboxUI.gemId = 'none';
        audio?.playPlant?.();
        drawBody();
      });

      sheet.querySelector('#adm-mail-gear')?.addEventListener('change', (e) => {
        mailboxUI.gearId = e.target.value;
        drawBody();
      });

      sheet.querySelector('#adm-mail-set-select')?.addEventListener('change', (e) => {
        mailboxUI.mailSetId = e.target.value;
      });

      sheet.querySelectorAll('[data-mail-plus]').forEach((b) => {
        b.onclick = () => {
          mailboxUI.refinePlus = Number(b.dataset.mailPlus);
          audio?.playPlant?.();
          drawBody();
        };
      });

      sheet.querySelectorAll('[data-mail-gem]').forEach((b) => {
        b.onclick = () => {
          mailboxUI.gemId = b.dataset.mailGem;
          audio?.playPlant?.();
          drawBody();
        };
      });

      sheet.querySelector('#adm-mail-item')?.addEventListener('change', (e) => {
        mailboxUI.itemId = e.target.value;
        drawBody();
      });

      sheet.querySelector('#adm-mail-qty')?.addEventListener('input', (e) => {
        mailboxUI.itemQty = Math.max(1, Math.min(999, Math.floor(Number(e.target.value) || 1)));
      });

      sheet.querySelectorAll('[data-mail-qty]').forEach((b) => {
        b.onclick = () => {
          mailboxUI.itemQty = Number(b.dataset.mailQty) || 1;
          audio?.playPlant?.();
          drawBody();
        };
      });

      sheet.querySelector('#adm-mail-tool')?.addEventListener('change', (e) => {
        mailboxUI.toolId = e.target.value;
        drawBody();
      });

      sheet.querySelectorAll('[data-mail-tool-lv]').forEach((b) => {
        b.onclick = () => {
          mailboxUI.toolLevel = Number(b.dataset.mailToolLv) || 1;
          audio?.playPlant?.();
          drawBody();
        };
      });

      sheet.querySelector('#adm-mail-cosmetic-name')?.addEventListener('input', (e) => {
        mailboxUI.cosmeticName = e.target.value;
      });

      sheet.querySelector('#adm-mail-cosmetic-id')?.addEventListener('input', (e) => {
        mailboxUI.cosmeticId = e.target.value;
      });

      sheet.querySelector('#adm-mail-note')?.addEventListener('input', (e) => {
        mailboxUI.note = e.target.value;
      });

      sheet.querySelector('#adm-mail-send-btn')?.addEventListener('click', () => {
        let payload;
        if (mailboxUI.category === 'gear') {
          payload = {
            kind: mailboxUI.gearSlot,
            id: mailboxUI.gearId,
            refinePlus: mailboxUI.refinePlus,
            gemId: mailboxUI.gearSlot === 'weapon' && mailboxUI.gemId !== 'none' ? mailboxUI.gemId : null,
            note: mailboxUI.note.trim()
          };
        } else if (mailboxUI.category === 'item') {
          payload = {
            kind: 'item',
            id: mailboxUI.itemId,
            qty: mailboxUI.itemQty,
            note: mailboxUI.note.trim()
          };
        } else if (mailboxUI.category === 'tool') {
          payload = {
            kind: 'tool',
            id: mailboxUI.toolId,
            level: mailboxUI.toolLevel,
            note: mailboxUI.note.trim()
          };
        } else {
          const isWings = mailboxUI.category === 'wings';
          const cName = mailboxUI.cosmeticName.trim() || (isWings ? 'Alas del Olimpo' : 'Mascota Guardiana');
          const cId =
            mailboxUI.cosmeticId.trim() ||
            `${mailboxUI.category}_${cName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
          payload = {
            kind: mailboxUI.category,
            id: cId,
            name: cName,
            iconKey: isWings ? 'sail_ship' : 'gold_coin',
            rarity: 'mythic',
            refinePlus: mailboxUI.refinePlus,
            note: mailboxUI.note.trim()
          };
        }

        const res = sendToAdminChest(targetAccId, payload);
        if (res.ok) {
          mailboxUI.selectedSlotIndex = res.slotIndex;
          audio?.playUpgrade?.();
          notify(`📦 Enviado al Baúl Admin (casillero #${res.slotIndex + 1})`);
          drawBody();
        } else {
          audio?.playError?.();
          notify(res.reason || 'No se pudo enviar al Baúl Admin', true);
        }
      });

      sheet.querySelector('#adm-mail-send-set-btn')?.addEventListener('click', () => {
        const sets = buildAvailableSets().filter((s) => !s.isCurrentEquipped);
        const setToSend = sets.find((s) => s.id === mailboxUI.mailSetId) || sets[0];
        if (!setToSend) return;
        let sent = 0;
        for (const { slot } of SET_SLOT_ORDER) {
          const id = setToSend.pieces[slot];
          if (!id) continue;
          const res = sendToAdminChest(targetAccId, {
            kind: slot,
            id,
            refinePlus: mailboxUI.refinePlus,
            gemId: slot === 'weapon' && mailboxUI.gemId !== 'none' ? mailboxUI.gemId : null,
            note: mailboxUI.note.trim() || setToSend.name
          });
          if (res.ok) sent++;
        }
        if (sent > 0) {
          audio?.playUpgrade?.();
          notify(`📦 Set ${setToSend.name} (+${mailboxUI.refinePlus}) enviado (${sent} pzas)`);
        } else {
          audio?.playError?.();
          notify('El Baúl Admin está lleno', true);
        }
        drawBody();
      });

      sheet.querySelectorAll('[data-mail-cell]').forEach((cellBtn) => {
        cellBtn.onclick = () => {
          const idx = Number(cellBtn.dataset.mailCell);
          const slots = getAdminChestSlots(targetAccId);
          const prevIdx = mailboxUI.selectedSlotIndex;

          if (prevIdx !== null && prevIdx !== idx && slots[prevIdx]) {
            const mv = moveAdminChestSlot(targetAccId, prevIdx, idx);
            if (mv.ok) {
              mailboxUI.selectedSlotIndex = idx;
              audio?.playPlant?.();
              notify(`Casillero #${prevIdx + 1} → #${idx + 1}`);
              drawBody();
              return;
            }
          }

          if (prevIdx === idx) {
            mailboxUI.selectedSlotIndex = null;
          } else if (slots[idx]) {
            mailboxUI.selectedSlotIndex = idx;
          } else {
            mailboxUI.selectedSlotIndex = null;
          }
          audio?.playPlant?.();
          drawBody();
        };
      });

      sheet.querySelector('#adm-mail-remove-one')?.addEventListener('click', () => {
        if (mailboxUI.selectedSlotIndex === null) return;
        const res = removeAdminChestSlot(targetAccId, mailboxUI.selectedSlotIndex);
        if (res.ok) {
          mailboxUI.selectedSlotIndex = null;
          audio?.playError?.();
          notify('Objeto eliminado del Baúl Admin');
          drawBody();
        }
      });
    }

    // ---- HERRAMIENTAS E ÍTEMS ----
    sheet.querySelectorAll('[data-tool-key]').forEach((b) => {
      b.onclick = () => {
        const tk = b.dataset.toolKey;
        const lv = Number(b.dataset.toolLv);
        if (!state.tools) state.tools = {};
        state.tools[tk] = lv;
        if (lv === 0 && state.equipment?.activeHand === tk) {
          state.equipment.activeHand = hasEqW ? 'weapon' : 'none';
        }
        syncGridState();
        heroPreview3D?.syncEquipment?.();
        audio?.playUpgrade?.();
        notify(`${GameData.tools?.[tk]?.name || tk} → Nv.${lv}`);
        drawBody();
      };
    });

    sheet.querySelectorAll('[data-adm-pack]').forEach((b) => {
      b.onclick = () => {
        const uniqueGems = Array.from(
          new Set([...Object.keys(WEAPON_GEMS || {}), 'resina_ambar', 'rubi', 'perla'])
        );
        const packs = {
          wood: [['roble', 50], ['pino', 50], ['tablon_noble', 50], ['caoba', 50], ['ebano', 50], ['piedra', 50], ['bloque_marmol', 50]],
          ores: [['carbon', 30], ['cobre', 30], ['hierro', 30], ['plata', 30], ['oro_mineral', 30], ['mitril', 30]],
          refined: [['cobre_refinado', 30], ['hierro_refinado', 30], ['plata_refinada', 30], ['oro_refinado', 30], ['oricalco_refinado', 30]],
          ingots: [['lingote_bronce', 20], ['lingote_hierro', 20], ['lingote_plata', 20], ['lingote_acero', 20], ['lingote_oro', 20], ['lingote_oricalco', 20]],
          gems: uniqueGems.map((id) => [id, 15]),
          potions: [['pan_dorado', 10], ['pocion_ambrosia', 10], ['elixir_vigor', 10], ['nectar_olimpo', 10]],
          forge: [['pieza_filo_bronce', 10], ['pieza_asta_hierro', 10], ['pieza_empunadura_espartana', 10], ['pieza_nucleo_forja', 10], ['cuero_curtido', 10]]
        };
        const list = packs[b.dataset.admPack] || [];
        let totalAdded = 0;
        for (const [id, qty] of list) {
          totalAdded += Number(addItem(id, qty)) || 0;
        }
        if (totalAdded > 0) {
          audio?.playCraft?.();
          notify(`Pack entregado (+${totalAdded} ítems)`);
        } else {
          audio?.playError?.();
          notify('Sin espacio en Inventario/Materiales', true);
        }
        drawBody();
      };
    });

    const itemsGrid = sheet.querySelector('#adm-items-grid');
    if (itemsGrid) bindItemGiveButtons(itemsGrid);

    const searchEl = sheet.querySelector('#adm-item-search');
    if (searchEl) {
      searchEl.oninput = (e) => {
        itemSearch = e.target.value;
        const gridEl = sheet.querySelector('#adm-items-grid');
        const countEl = sheet.querySelector('#adm-items-count');
        if (!gridEl) return;
        const res = buildFilteredItemsHTML(itemSearch);
        gridEl.innerHTML = res.html;
        if (countEl) countEl.textContent = `${res.count} ítems`;
        bindItemGiveButtons(gridEl);
      };
    }

    // ---- MUNDO & PRUEBAS ----
    sheet.querySelectorAll('[data-adm-tp]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.admTp;
        closeAdminOverlay();
        bus.emit('travel_instant', id);
      };
    });

    sheet.querySelector('#adm-unlock-recipes')?.addEventListener('click', () => {
      if (!Array.isArray(state.discoveredRecipes)) state.discoveredRecipes = [];
      if (!Array.isArray(state.learnedRecipes)) state.learnedRecipes = [];
      for (const r of GRID_RECIPES || []) {
        if (!state.discoveredRecipes.includes(r.id)) state.discoveredRecipes.push(r.id);
      }
      for (const r of GameData.recipes || []) {
        if (!state.discoveredRecipes.includes(r.id)) state.discoveredRecipes.push(r.id);
        if (!state.learnedRecipes.includes(r.id)) state.learnedRecipes.push(r.id);
      }
      audio?.playUpgrade?.();
      notify('Todas las recetas desbloqueadas');
    });

    sheet.querySelector('#adm-max-ship')?.addEventListener('click', () => {
      if (!state.ship) state.ship = { hull: 1, sails: 1 };
      state.ship.hull = GameData.shipUpgrades?.hull?.length || 4;
      state.ship.sails = GameData.shipUpgrades?.sails?.length || 4;
      audio?.playUpgrade?.();
      notify('Barco mejorado al nivel máximo');
    });

    sheet.querySelector('#adm-force-save')?.addEventListener('click', () => {
      saveGame();
      audio?.playPlant?.();
      notify('Partida guardada');
    });

    sheet.querySelector('#adm-clear-inv')?.addEventListener('click', () => {
      state.inventory = {};
      if (Array.isArray(state.materialsGrid)) state.materialsGrid = [];
      syncGridState();
      audio?.playError?.();
      notify('Materiales vaciados');
      drawBody();
    });
  };

  document.body.appendChild(overlay);
  drawBody(false);
}

export function openAdminPanel() {
  if (!ENABLE_ADMIN_PANEL) return;
  if (isUnlocked()) {
    renderAdminModal();
  } else {
    renderPinPrompt();
  }
}

export function initAdminPanel() {
  if (!ENABLE_ADMIN_PANEL || initialized || typeof document === 'undefined') return;
  initialized = true;

  window.openAdmin = openAdminPanel;

  let tapCount = 0;
  let lastTapAt = 0;

  document.addEventListener(
    'pointerdown',
    (e) => {
      if (document.getElementById('merc-admin-overlay')) return;
      if (e.target?.closest?.('.modal-sheet')) return;
      const bootEl = document.getElementById('boot-screen');
      if (bootEl && !bootEl.classList.contains('hidden')) return;

      const inTopLeft = e.clientX <= 210 && e.clientY <= 76;
      const txt = e.target?.textContent?.trim() || '';
      const hitNv = txt.startsWith('Nv') || Boolean(e.target?.closest?.('.hud-chip-stat'));
      if (!inTopLeft && !hitNv) return;

      const now = Date.now();
      if (now - lastTapAt > 2200) tapCount = 0;
      tapCount++;
      lastTapAt = now;
      if (tapCount >= 5) {
        tapCount = 0;
        openAdminPanel();
      }
    },
    true
  );

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      openAdminPanel();
    }
  });
}
