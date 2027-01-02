// ============================================================================
// Mercadere — Controlador Central de Interfaz y Modales (v4.0 + Baúl Admin)
// ============================================================================

import {
  FIXED_DAYLIGHT_TIME,
  GameData,
  state,
  getPlayerStats,
  addItem,
  recordGathered,
  addXP,
  useConsumable,
  saveGame
} from '../core/state.js';
import { bus } from '../core/eventBus.js';
import { audio } from '../core/audio.js';
import { economy } from '../systems/economy.js';
import { building } from '../systems/building.js';
import { castSkillSlot, renderHudSkillsBar } from '../systems/skills.js';
import { iconHTML } from './icons.js';
import { refreshHUD as renderHUD } from './hudView.js';
import { renderMarketModal } from './modalMarket.js';
import { renderCraftModal, renderAlchemyModal } from './modalCraft.js';
import { renderUpgradeModal } from './modalUpgrade.js';
import { renderBuildModal } from './modalBuild.js';
import { renderBuildingsInventoryModal } from './modalBuildings.js';
import { renderCharacterModal, hideTQTooltip } from './modalCharacter.js';
import { heroPreview3D } from '../render/heroPreview3d.js';
import { renderMapModal } from './modalMap.js';
import { renderQuestsModal, renderNewsModal, renderDiaryModal } from './modalQuests.js';
import { renderFurnaceModal } from './modalFurnace.js';
import { renderChestModal, renderAdminChestModal } from './modalChest.js';
import { renderStationModal } from './modalStation.js';
import { renderBlacksmithModal } from './modalBlacksmith.js';
import { openMasteriesModal, closeMasteriesModal } from './modalMasteries.js';

const BLOCKED_LEGACY_MODALS = new Set(['vault', 'handcraft']);

const SHEET_VARIANT_CLASSES = Object.freeze([
  'tq1-sheet',
  'tq1-buildings-sheet',
  'tq1-market-sheet',
  'tq1-chest-sheet',
  'tq1-craft-sheet'
]);

const MODAL_REGISTRY = Object.freeze({
  market: {
    icon: 'market_scales',
    sheetClass: 'tq1-market-sheet',
    hideGold: true,
    render: (ui, titleEl, tabsEl, bodyEl) => renderMarketModal(ui, titleEl, tabsEl, bodyEl)
  },
  craft: {
    icon: 'workbench',
    sheetClass: 'tq1-craft-sheet',
    hideGold: false,
    render: (ui, titleEl, tabsEl, bodyEl) => renderCraftModal(ui, titleEl, tabsEl, bodyEl)
  },
  upgrade: {
    icon: 'rubi',
    sheetClass: 'tq1-craft-sheet',
    hideGold: false,
    render: (ui, titleEl, tabsEl, bodyEl) => renderUpgradeModal(ui, titleEl, tabsEl, bodyEl)
  },
  blacksmith: {
    icon: 'craft_anvil',
    sheetClass: '',
    hideGold: false,
    render: (ui, titleEl, tabsEl, bodyEl) => renderBlacksmithModal(ui, titleEl, tabsEl, bodyEl)
  },
  alchemy: {
    icon: 'pocion_ambrosia',
    sheetClass: '',
    hideGold: false,
    render: (ui, titleEl, tabsEl, bodyEl) => renderAlchemyModal(ui, titleEl, tabsEl, bodyEl)
  },
  build: {
    icon: 'build_temple',
    sheetClass: '',
    hideGold: false,
    render: (ui, titleEl, tabsEl, bodyEl) => renderBuildModal(ui, titleEl, tabsEl, bodyEl)
  },
  buildings: {
    icon: 'build_temple',
    sheetClass: 'tq1-buildings-sheet',
    hideGold: true,
    render: (ui, titleEl, tabsEl, bodyEl) => renderBuildingsInventoryModal(ui, titleEl, tabsEl, bodyEl)
  },
  character: {
    icon: 'hero_shield',
    sheetClass: 'tq1-sheet',
    hideGold: true,
    render: (ui, titleEl, tabsEl, bodyEl) => renderCharacterModal(ui, titleEl, tabsEl, bodyEl)
  },
  map: {
    icon: 'sail_ship',
    sheetClass: '',
    hideGold: false,
    render: (ui, titleEl, _tabsEl, bodyEl) => renderMapModal(ui, titleEl, bodyEl)
  },
  quests: {
    icon: 'quest_scroll',
    sheetClass: '',
    hideGold: false,
    render: (ui, titleEl, _tabsEl, bodyEl) => renderQuestsModal(ui, titleEl, bodyEl)
  },
  diary: {
    icon: 'quest_scroll',
    sheetClass: '',
    hideGold: false,
    render: (ui, titleEl, tabsEl, bodyEl) => renderDiaryModal(ui, titleEl, tabsEl, bodyEl)
  },
  news: {
    icon: 'chronicle',
    sheetClass: '',
    hideGold: false,
    render: (ui, titleEl, _tabsEl, bodyEl) => renderNewsModal(ui, titleEl, bodyEl)
  },
  furnace: {
    icon: 'furnace',
    sheetClass: '',
    hideGold: false,
    render: (ui, titleEl, tabsEl, bodyEl) => renderFurnaceModal(ui, titleEl, tabsEl, bodyEl)
  },
  chest: {
    icon: 'storage_chest',
    sheetClass: 'tq1-chest-sheet',
    hideGold: true,
    render: (ui, titleEl, tabsEl, bodyEl) => renderChestModal(ui, titleEl, tabsEl, bodyEl)
  },
  admin_chest: {
    icon: 'storage_chest',
    sheetClass: 'tq1-chest-sheet',
    hideGold: true,
    render: (ui, titleEl, tabsEl, bodyEl) => renderAdminChestModal(ui, titleEl, tabsEl, bodyEl)
  },
  station: {
    icon: 'workbench',
    sheetClass: '',
    hideGold: false,
    render: (ui, titleEl, tabsEl, bodyEl) => renderStationModal(ui, titleEl, tabsEl, bodyEl)
  }
});

export class UIController {
  constructor(world) {
    this.world = world;
    this.currentModal = null;
    this.modalContext = null;
    this.lastRenderKey = '';
    this.marketFilter = 'all';
    this.marketTab = 'shop';
    this.marketShopGroup = 'all';
    this.craftTab = 'fabricar';
    this.buildTab = 'station';
    this.fishingAnim = null;
    this.isSailing = false;
    this._sailingTimer = null;
    this._lastFurnaceTick = 0;

    this._onKeyDown = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (document.getElementById('merc-admin-overlay')) return;
      const openTip = document.getElementById('tq-tooltip');
      if (openTip && !openTip.classList.contains('hidden')) return;
      if (this.fishingAnim) {
        this.stopFishing();
      } else if (this.isMasteriesOpen()) {
        closeMasteriesModal();
      } else if (this.currentModal && !this.isSailing) {
        this.closeModal();
      }
    };

    this.bindDOM();
    this.bindBus();

    renderHudSkillsBar();
    this._skillHudTimer = setInterval(() => {
      renderHudSkillsBar();
    }, 200);
  }

  destroy() {
    if (this._skillHudTimer) {
      clearInterval(this._skillHudTimer);
      this._skillHudTimer = null;
    }
    if (this._sailingTimer) {
      clearInterval(this._sailingTimer);
      this._sailingTimer = null;
    }
    this.stopFishing();
    window.removeEventListener('keydown', this._onKeyDown);
  }

  isMasteriesOpen() {
    const el = document.getElementById('masteries-modal-overlay');
    if (!el || el.classList.contains('hidden')) return false;
    return window.getComputedStyle(el).display !== 'none';
  }

  isBlockingOverlay() {
    return Boolean(
      this.currentModal ||
      this.fishingAnim ||
      this.isSailing ||
      this.isMasteriesOpen() ||
      document.getElementById('merc-admin-overlay')
    );
  }

  bindDOM() {
    window.addEventListener('keydown', this._onKeyDown);

    const toggleHudModal = (id, modalType, openPayload = modalType) => {
      document.getElementById(id)?.addEventListener('click', () => {
        if (this.isSailing) return;
        audio.unlock();
        building.cancelBuildMode();
        if (this.currentModal === modalType) this.closeModal();
        else this.openModal(openPayload);
      });
    };

    toggleHudModal('btn-hud-inventory', 'character', { type: 'character', tab: 'inventory' });
    toggleHudModal('btn-hud-craft', 'craft', { type: 'craft', tab: 'fabricar' });
    toggleHudModal('btn-hud-upgrade', 'upgrade');
    toggleHudModal('btn-hud-blacksmith', 'blacksmith');
    toggleHudModal('btn-hud-buildings', 'buildings');

    document.getElementById('btn-hud-masteries')?.addEventListener('click', () => {
      if (this.isSailing) return;
      audio.unlock();
      building.cancelBuildMode();
      if (this.isMasteriesOpen()) {
        closeMasteriesModal();
      } else {
        this.closeModal();
        openMasteriesModal(() => {
          this.refreshHUD();
          if (this.currentModal) this.renderModal();
        });
      }
    });

    for (let slot = 0; slot < 4; slot++) {
      document.getElementById(`btn-skill-${slot}`)?.addEventListener('click', () => {
        if (this.isBlockingOverlay()) return;
        audio.unlock();
        castSkillSlot(slot, this.world, this);
        this.refreshHUD();
      });
    }

    document.getElementById('modal-close')?.addEventListener('click', () => this.closeModal());
    document.getElementById('game-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'game-modal') this.closeModal();
    });

    document.getElementById('btn-news')?.addEventListener('click', () => {
      if (!this.isSailing) this.openModal('news');
    });

    document.getElementById('btn-sound')?.addEventListener('click', () => {
      state.soundEnabled = !state.soundEnabled;
      saveGame();
      this.refreshHUD();
    });

    document.getElementById('btn-sleep')?.addEventListener('click', () => {
      if (!this.isBlockingOverlay()) this.advanceDay();
    });

    document.getElementById('btn-action')?.addEventListener('click', () => {
      if (this.isBlockingOverlay()) return;
      audio.unlock();
      this.world.performAction();
      this.refreshHUD();
    });

    document.getElementById('btn-auto-gather')?.addEventListener('click', () => {
      if (this.isBlockingOverlay()) return;
      audio.unlock();
      this.world.toggleAutoGather?.();
      this.refreshHUD();
    });

    document.getElementById('btn-gather-cancel')?.addEventListener('click', () => {
      this.world.cancelGather?.('user');
      this.refreshHUD();
    });

    document.getElementById('btn-gather-defend')?.addEventListener('click', () => {
      audio.unlock();
      this.world.defendFromGather?.();
      this.refreshHUD();
    });

    document.getElementById('btn-potion')?.addEventListener('click', () => {
      if (!this.isBlockingOverlay()) this.quickDrinkPotion();
    });

    document.getElementById('btn-build-cancel')?.addEventListener('click', () => {
      building.cancelBuildMode();
      this.refreshHUD();
    });

    document.getElementById('btn-fish-pull')?.addEventListener('click', () => this.pullFish());
    document.getElementById('btn-fish-cancel')?.addEventListener('click', () => this.stopFishing());
  }

  bindBus() {
    bus.on('state_changed', () => this.refreshHUD());
    bus.on('toast', (msg) => this.toast(msg));
    bus.on('open_modal', (payload) => this.openModal(payload));
    bus.on('travel_instant', (destId) => this.travelInstant(destId));
    bus.on('start_fishing', (spot) => this.startFishing(spot));
    bus.on('day_rollover', () => this.advanceDay());
    bus.on('level_up', ({ level }) => {
      audio.playUpgrade();
      this.toast(`¡Subiste a Nivel ${level}! +1 punto de habilidad en Maestrías y +2 atributos en Héroe.`);
      this.refreshHUD();
    });
    bus.on('player_damaged', () => {
      const vig = document.getElementById('hud-danger-vignette');
      if (vig && !vig.classList.contains('active')) {
        vig.classList.add('active');
        if (this._dmgVigTimer) clearTimeout(this._dmgVigTimer);
        this._dmgVigTimer = setTimeout(() => {
          if (!this.world?.gatherSession?.attackedAlertTimer) {
            vig.classList.remove('active');
          }
        }, 420);
      }
    });
    bus.on('player_died', () => {
      if (this.fishingAnim) this.stopFishing();
      if (this.isMasteriesOpen()) closeMasteriesModal();
      if (this.currentModal) this.closeModal();
      this.refreshHUD();
    });
    bus.on('furnace_cycle_done', ({ uid, ok, outputId, successPct }) => {
      if (this.currentModal === 'furnace' && this.modalContext?.uid === uid) {
        const outName = GameData.itemMap[outputId]?.name || outputId;
        this.toast(
          ok
            ? `🔥 Horno (${successPct}%): +1 ${outName}`
            : `💨 Horno (${successPct}%): mineral perdido en escoria.`
        );
        this.renderModal();
      }
    });
    bus.on('gather_under_attack', ({ enemyName, dmg }) => {
      this.toast(`⚠ ¡Te atacan mientras recolectas! ${enemyName || 'Enemigo'} (-${dmg} HP)`);
      this.refreshHUD();
    });
    bus.on('build_mode_changed', ({ active, def }) => {
      const bar = document.getElementById('build-mode-bar');
      const nameEl = document.getElementById('build-mode-name');
      if (bar) {
        if (active && def) {
          if (nameEl) nameEl.textContent = def.name;
          bar.classList.remove('hidden');
        } else {
          bar.classList.add('hidden');
        }
      }
      this.refreshHUD();
    });
  }

  quickDrinkPotion() {
    // Botón rápido de Poción de Vida: prioriza pociones de HP (no consume Elíxir de Maná)
    const order = ['nectar_olimpo', 'pocion_ambrosia', 'pan_dorado'];
    const found = order.find((id) => (state.inventory[id] || 0) > 0);
    if (!found) {
      audio.playError();
      this.toast('No tienes pociones de vida. Prepara Ambrosía o Pan en Alquimia.');
      return;
    }
    const res = useConsumable(found);
    if (res) {
      audio.playPotion();
      this.world.spawnParticles(this.world.player.x, this.world.player.y - 14, '#56c286', 12);
      const parts = [];
      if (res.hpGained > 0 || (res.item?.healHp && res.enGained <= 0)) parts.push(`+${res.hpGained} HP`);
      if (res.enGained > 0) parts.push(`+${res.enGained} Maná`);
      this.world.addFloatingText(
        this.world.player.x,
        this.world.player.y - 46,
        parts.join('  ') || `+${res.hpGained} HP`,
        '#7ee2aa'
      );
      this.refreshHUD();
    }
  }

  toast(msg) {
    const text = String(msg ?? '').trim();
    if (!text) return;
    const box = document.getElementById('toast-container');
    if (!box) return;
    const existing = Array.from(box.children).find((node) => node.dataset.toastText === text);
    if (existing) {
      if (existing._toastTimer) clearTimeout(existing._toastTimer);
      existing._toastTimer = setTimeout(() => existing.remove(), 3400);
      return;
    }
    const el = document.createElement('div');
    el.className = 'toast';
    el.dataset.toastText = text;
    el.textContent = text;
    box.appendChild(el);
    el._toastTimer = setTimeout(() => el.remove(), 3400);
  }

  refreshHUD() {
    renderHUD(this.world);
    renderHudSkillsBar();

    const skillDot = document.getElementById('hud-skill-dot');
    if (skillDot) {
      skillDot.classList.toggle('hidden', (state.skillPoints || 0) <= 0);
    }

    if (this.currentModal === 'furnace' && this.modalContext?.uid) {
      const now = performance.now();
      if (now - this._lastFurnaceTick >= 420) {
        this._lastFurnaceTick = now;
        this.renderModal();
      }
    }
  }

  advanceDay(fullHeal = false) {
    const summary = economy.advanceDay();
    const stats = getPlayerStats();
    state.energy = stats.maxEnergy;
    state.hp = fullHeal ? stats.maxHp : Math.min(stats.maxHp, state.hp + Math.round(stats.maxHp * 0.45));
    state.timeOfDay = FIXED_DAYLIGHT_TIME;
    audio.playUpgrade();

    const extras = [];
    if (summary.passiveGold > 0) extras.push(`+${summary.passiveGold} oro de tus bazares`);
    if (summary.producedCount > 0) extras.push(`+${summary.producedCount} recursos en talleres`);
    if (summary.smeltedCount > 0) extras.push(`+${summary.smeltedCount} metales refinados en hornos`);
    const extraText = extras.length ? ` · ${extras.join(' · ')}` : '';
    this.toast(`Amanece el Día ${state.day}. ${fullHeal ? 'HP y Energía al 100%' : 'Energía restaurada'}${extraText}.`);

    saveGame();
    this.refreshHUD();
    if (this.currentModal) this.renderModal();
  }

  restAtRefuge() {
    this.advanceDay(true);
  }

  travelInstant(destId) {
    const dest = GameData.islandMap[destId];
    if (!dest || this.isSailing) return;
    building.cancelBuildMode();
    this.closeModal();
    this.world.loadIsland(destId);
    audio.playSplash();
    this.toast(`Barquero: llegaste gratis a ${dest.name}.`);
    this.refreshHUD();
  }

  openModal(payload) {
    const modalType = typeof payload === 'object' && payload !== null ? payload.type : payload;
    if (!modalType || BLOCKED_LEGACY_MODALS.has(modalType) || !MODAL_REGISTRY[modalType]) return;

    closeMasteriesModal();

    if (typeof payload === 'object' && payload !== null) {
      this.currentModal = payload.type;
      this.modalContext = payload;
      if (payload.type === 'craft' && payload.tab) this.craftTab = payload.tab;
      if (payload.type === 'build' && payload.tab) this.buildTab = payload.tab;
      if (payload.type === 'character' && payload.tab) this.charRightTab = payload.tab;
    } else {
      this.currentModal = modalType;
      this.modalContext = null;
    }

    document.getElementById('game-modal')?.classList.remove('hidden');
    this.renderModal();
  }

  closeModal() {
    this.currentModal = null;
    this.modalContext = null;
    this.lastRenderKey = '';
    hideTQTooltip();
    heroPreview3D.pause();
    document.getElementById('game-modal')?.classList.add('hidden');
  }

  getActiveSubTabKey() {
    if (this.currentModal === 'market') {
      return `${this.marketTab}:${this.marketShopGroup}:${this.marketBagKey || 'bagGrid'}`;
    }
    if (this.currentModal === 'craft') return this.craftTab;
    if (this.currentModal === 'build') return this.buildTab;
    if (this.currentModal === 'character') return this.charRightTab || 'inventory';
    if (this.currentModal === 'diary') return this.diaryTab || 'quests';
    if (this.currentModal === 'blacksmith') return this.blacksmithTab || 'forge';
    if (this.currentModal === 'admin_chest') return this.chestRightTab || 'inventory';
    if (this.currentModal === 'furnace' || this.currentModal === 'chest' || this.currentModal === 'station') {
      return this.modalContext?.uid || '';
    }
    return '';
  }

  renderModal() {
    const spec = MODAL_REGISTRY[this.currentModal];
    if (!spec) return;

    const sheetEl = document.getElementById('modal-sheet');
    const titleEl = document.getElementById('modal-title');
    const titleIconEl = document.getElementById('modal-title-icon');
    const goldBadgeEl = document.getElementById('modal-gold-display');
    const tabsEl = document.getElementById('modal-tabs');
    const bodyEl = document.getElementById('modal-body');
    if (!titleEl || !tabsEl || !bodyEl) return;

    hideTQTooltip();

    if (this.currentModal !== 'character') {
      heroPreview3D.pause();
    }

    if (sheetEl) {
      for (const cls of SHEET_VARIANT_CLASSES) {
        sheetEl.classList.toggle(cls, cls === spec.sheetClass);
      }
    }

    const renderKey = `${this.currentModal}:${this.getActiveSubTabKey()}`;
    const keepScroll = renderKey === this.lastRenderKey;
    const prevScrollTop = keepScroll ? bodyEl.scrollTop : 0;
    this.lastRenderKey = renderKey;

    tabsEl.innerHTML = '';
    bodyEl.innerHTML = '';

    if (titleIconEl) titleIconEl.innerHTML = iconHTML(spec.icon || 'gold_coin', 18);
    if (goldBadgeEl) {
      if (spec.hideGold) {
        goldBadgeEl.classList.add('hidden');
      } else {
        goldBadgeEl.classList.remove('hidden');
        goldBadgeEl.innerHTML = `${iconHTML('gold_coin', 14)} <span>${(state.gold || 0).toLocaleString('es-AR')}</span>`;
      }
    }

    spec.render(this, titleEl, tabsEl, bodyEl);

    const hasTabs = tabsEl.children.length > 0;
    tabsEl.classList.toggle('hidden', !hasTabs);
    if (hasTabs) {
      tabsEl.setAttribute('role', 'tablist');
      tabsEl.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', String(btn.classList.contains('active')));
      });
    }

    bodyEl.scrollTop = keepScroll ? prevScrollTop : 0;
  }

  startSailing(destId, cost) {
    const dest = GameData.islandMap[destId];
    if (!dest || state.gold < cost || this.isSailing) return;
    state.gold = Math.max(0, state.gold - cost);
    this.closeModal();
    this.isSailing = true;

    const sailList = GameData.shipUpgrades?.sails || [];
    const sailIdx = Math.max(0, Math.min(sailList.length - 1, (state.ship?.sails || 1) - 1));
    const sailSpeed = Math.max(0.5, Number(sailList[sailIdx]?.speed) || 1);
    const shipyardPct = getPlayerStats().refugeBonuses?.sailDiscountPct || 0;
    const shipyardTimeMult = Math.max(0.25, 1 - shipyardPct / 100);

    const modal = document.getElementById('sailing-modal');
    const bar = document.getElementById('sailing-bar');
    const shipEl = document.getElementById('sailing-ship');
    const logEl = document.getElementById('sailing-log');
    const titleEl = document.getElementById('sailing-title');
    if (titleEl) titleEl.textContent = `Rumbo a ${dest.name}...`;
    if (bar) bar.style.width = '0%';
    if (shipEl) shipEl.style.left = '5%';
    if (logEl) logEl.textContent = 'Vientos del Egeo impulsan tu nave...';
    modal?.classList.remove('hidden');

    let progress = 0;
    let eventTriggered = false;
    const stepMs = Math.max(28, Math.round((85 / sailSpeed) * shipyardTimeMult));

    if (this._sailingTimer) clearInterval(this._sailingTimer);
    this._sailingTimer = setInterval(() => {
      progress += 6;
      if (bar) bar.style.width = `${Math.min(100, progress)}%`;
      if (shipEl) shipEl.style.left = `${5 + Math.min(82, progress * 0.82)}%`;

      if (!eventTriggered && progress >= 48) {
        eventTriggered = true;
        const r = Math.random();
        if (r < 0.36) {
          const bonus = 18 + Math.floor(Math.random() * 28);
          state.gold += bonus;
          if (logEl) logEl.textContent = `¡Rescataste un ánfora con monedas! +${bonus} de oro.`;
          audio.playCoin();
        } else if (r < 0.68 && addItem('atun', 1) > 0) {
          recordGathered('atun', 1);
          if (logEl) logEl.textContent = '¡Pesca en alta mar! +1 Atún Plateado.';
          audio.playSplash();
        } else if (logEl) {
          logEl.textContent = 'Brisa de Céfiro: travesía veloz y despejada.';
        }
      }

      if (progress >= 100) {
        clearInterval(this._sailingTimer);
        this._sailingTimer = null;
        this.isSailing = false;
        modal?.classList.add('hidden');
        state.stats.trips = (state.stats.trips || 0) + 1;
        economy.advanceDay();
        const stats = getPlayerStats();
        state.energy = Math.min(stats.maxEnergy, state.energy + 30);
        state.hp = Math.min(stats.maxHp, state.hp + 25);
        saveGame();
        this.world.loadIsland(destId);
        audio.playUpgrade();
        this.toast(`Arribaste a ${dest.name} (Día ${state.day})`);
        this.refreshHUD();
      }
    }, stepMs);
  }

  startFishing(spot) {
    if (!spot || !Array.isArray(spot.pool) || spot.pool.length === 0) return;
    this.activeFishSpot = spot;
    const rodLv = Math.max(1, Number(state.tools?.rod) || 1);
    const zoneWidth = Math.min(48, 18 + rodLv * 6);
    const zoneStart = 20 + Math.random() * Math.max(4, 60 - zoneWidth);
    this.fishingState = {
      pos: 0,
      dir: 1,
      speed: Math.max(0.65, 1.5 - rodLv * 0.12),
      zoneStart,
      zoneEnd: zoneStart + zoneWidth
    };

    const zoneEl = document.getElementById('fishing-zone');
    if (zoneEl) {
      zoneEl.style.left = `${zoneStart}%`;
      zoneEl.style.width = `${zoneWidth}%`;
    }
    document.getElementById('fishing-modal')?.classList.remove('hidden');

    const tick = () => {
      const fs = this.fishingState;
      if (!fs) return;
      fs.pos += fs.dir * fs.speed;
      if (fs.pos >= 97) {
        fs.pos = 97;
        fs.dir = -1;
      }
      if (fs.pos <= 0) {
        fs.pos = 0;
        fs.dir = 1;
      }
      const cursorEl = document.getElementById('fishing-cursor');
      if (cursorEl) cursorEl.style.left = `${fs.pos}%`;
      this.fishingAnim = requestAnimationFrame(tick);
    };
    this.fishingAnim = requestAnimationFrame(tick);
  }

  pullFish() {
    const fs = this.fishingState;
    const spot = this.activeFishSpot;
    this.stopFishing();
    state.energy = Math.max(0, state.energy - 6);

    const pool = Array.isArray(spot?.pool) ? spot.pool : [];
    if (fs && pool.length > 0 && fs.pos >= fs.zoneStart - 2 && fs.pos <= fs.zoneEnd + 2) {
      const rodLv = Math.max(1, Number(state.tools?.rod) || 1);
      const maxIndex = Math.min(pool.length - 1, rodLv - 1);
      const fishId = pool[Math.floor(Math.random() * (maxIndex + 1))];
      const added = addItem(fishId, 1);
      const item = GameData.itemMap[fishId];
      if (added > 0 && item) {
        recordGathered(fishId, added);
        audio.playCoin();
        this.world.addFloatingText(this.world.player.x, this.world.player.y - 45, `+1 ${item.name}`, '#67bfe0');
        if (addXP(16)) this.toast(`¡Nivel ${state.level} alcanzado!`);
      } else {
        this.toast('¡Bodega llena! Vende mercancía o construye un Almacén.');
      }
    } else {
      audio.playError();
      this.world.addFloatingText(this.world.player.x, this.world.player.y - 45, '¡Se escapó el pez!', '#ff7b72');
    }
    saveGame();
    this.refreshHUD();
  }

  stopFishing() {
    if (this.fishingAnim) cancelAnimationFrame(this.fishingAnim);
    this.fishingAnim = null;
    this.fishingState = null;
    document.getElementById('fishing-modal')?.classList.add('hidden');
  }
}
