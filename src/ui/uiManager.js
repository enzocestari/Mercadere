import {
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
import { combat } from '../systems/combat.js';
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
import { renderChestModal } from './modalChest.js';
import { renderStationModal } from './modalStation.js';
import { renderBlacksmithModal } from './modalBlacksmith.js';
import { openMasteriesModal, closeMasteriesModal } from './modalMasteries.js';

const MODAL_HEADER_ICONS = {
  market: 'market_scales',
  craft: 'workbench',
  upgrade: 'rubi',
  blacksmith: 'craft_anvil',
  alchemy: 'pocion_ambrosia',
  build: 'build_temple',
  buildings: 'build_temple',
  character: 'hero_shield',
  map: 'sail_ship',
  quests: 'quest_scroll',
  diary: 'quest_scroll',
  news: 'chronicle',
  furnace: 'furnace',
  chest: 'storage_chest',
  station: 'workbench'
};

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

    this.bindDOM();
    this.bindBus();

    // Actualiza la cuenta regresiva de enfriamiento y energía en los 4 botones de habilidades
    renderHudSkillsBar();
    this._skillHudTimer = setInterval(() => {
      renderHudSkillsBar();
    }, 200);
  }

  isMasteriesOpen() {
    const el = document.getElementById('masteries-modal-overlay');
    if (!el || el.classList.contains('hidden')) return false;
    return window.getComputedStyle(el).display !== 'none';
  }

  isBlockingOverlay() {
    return Boolean(this.currentModal || this.fishingAnim || this.isSailing || this.isMasteriesOpen());
  }

  bindDOM() {
    document.getElementById('btn-hud-inventory')?.addEventListener('click', () => {
      if (this.isSailing) return;
      audio.unlock();
      building.cancelBuildMode();
      if (this.currentModal === 'character') {
        this.closeModal();
      } else {
        this.openModal({ type: 'character', tab: 'inventory' });
      }
    });

    document.getElementById('btn-hud-craft')?.addEventListener('click', () => {
      if (this.isSailing) return;
      audio.unlock();
      building.cancelBuildMode();
      if (this.currentModal === 'craft') this.closeModal();
      else this.openModal({ type: 'craft', tab: 'fabricar' });
    });

    document.getElementById('btn-hud-upgrade')?.addEventListener('click', () => {
      if (this.isSailing) return;
      audio.unlock();
      building.cancelBuildMode();
      if (this.currentModal === 'upgrade') this.closeModal();
      else this.openModal('upgrade');
    });

    document.getElementById('btn-hud-blacksmith')?.addEventListener('click', () => {
      if (this.isSailing) return;
      audio.unlock();
      building.cancelBuildMode();
      if (this.currentModal === 'blacksmith') this.closeModal();
      else this.openModal('blacksmith');
    });

    document.getElementById('btn-hud-buildings')?.addEventListener('click', () => {
      if (this.isSailing) return;
      audio.unlock();
      building.cancelBuildMode();
      if (this.currentModal === 'buildings') {
        this.closeModal();
      } else {
        this.openModal('buildings');
      }
    });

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

    // Botones táctiles de habilidades activas (Ranuras 1 a 4 en el HUD)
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
      if (active && def) {
        document.getElementById('build-mode-name').textContent = def.name;
        bar.classList.remove('hidden');
      } else {
        bar.classList.add('hidden');
      }
      this.refreshHUD();
    });
  }

  quickDrinkPotion() {
    const order = ['nectar_olimpo', 'elixir_vigor', 'pocion_ambrosia', 'pan_dorado'];
    const found = order.find((id) => (state.inventory[id] || 0) > 0);
    if (!found) {
      audio.playError();
      this.toast('No tienes pociones. Prepara Ambrosía o Pan en Alquimia.');
      return;
    }
    const res = useConsumable(found);
    if (res) {
      audio.playPotion();
      this.world.spawnParticles(this.world.player.x, this.world.player.y - 14, '#56c286', 12);
      this.world.addFloatingText(this.world.player.x, this.world.player.y - 46, `+${res.hpGained} HP  +${res.enGained} EN`, '#7ee2aa');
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

    // Actualizar barra de progreso del Horno en vivo si está abierto
    if (this.currentModal === 'furnace' && this.modalContext?.uid) {
      const now = performance.now();
      if (!this._lastFurnaceTick || now - this._lastFurnaceTick >= 420) {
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
    state.timeOfDay = 0.24;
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
    if (payload === 'vault' || payload === 'handcraft') return;
    closeMasteriesModal();
    if (typeof payload === 'object' && payload !== null) {
      if (payload.type === 'vault' || payload.type === 'handcraft') return;
      this.currentModal = payload.type;
      this.modalContext = payload;
      if (payload.type === 'craft' && payload.tab) this.craftTab = payload.tab;
      if (payload.type === 'build' && payload.tab) this.buildTab = payload.tab;
      if (payload.type === 'character' && payload.tab) this.charRightTab = payload.tab;
    } else {
      this.currentModal = payload;
      this.modalContext = null;
    }
    document.getElementById('game-modal').classList.remove('hidden');
    this.renderModal();
  }

  closeModal() {
    this.currentModal = null;
    this.modalContext = null;
    this.lastRenderKey = '';
    hideTQTooltip();
    heroPreview3D.pause();
    document.getElementById('game-modal').classList.add('hidden');
  }

  getActiveSubTabKey() {
    if (this.currentModal === 'market') return `${this.marketTab}:${this.marketShopGroup}:${this.marketBagKey || 'bagGrid'}`;
    if (this.currentModal === 'craft') return this.craftTab;
    if (this.currentModal === 'build') return this.buildTab;
    if (this.currentModal === 'character') return this.charRightTab || 'inventory';
    if (this.currentModal === 'diary') return this.diaryTab || 'quests';
    if (this.currentModal === 'blacksmith') return this.blacksmithTab || 'forge';
    if (this.currentModal === 'furnace' || this.currentModal === 'chest' || this.currentModal === 'station') {
      return this.modalContext?.uid || '';
    }
    return '';
  }

  renderModal() {
    const sheetEl = document.getElementById('modal-sheet');
    const titleEl = document.getElementById('modal-title');
    const titleIconEl = document.getElementById('modal-title-icon');
    const goldBadgeEl = document.getElementById('modal-gold-display');
    const tabsEl = document.getElementById('modal-tabs');
    const bodyEl = document.getElementById('modal-body');

    hideTQTooltip();

    if (this.currentModal !== 'character') {
      heroPreview3D.pause();
    }

    if (sheetEl) {
      sheetEl.classList.toggle('tq1-sheet', this.currentModal === 'character');
      sheetEl.classList.toggle('tq1-buildings-sheet', this.currentModal === 'buildings');
      sheetEl.classList.toggle('tq1-market-sheet', this.currentModal === 'market');
      sheetEl.classList.toggle('tq1-chest-sheet', this.currentModal === 'chest');
      sheetEl.classList.toggle(
        'tq1-craft-sheet',
        this.currentModal === 'craft' || this.currentModal === 'upgrade'
      );
    }

    const renderKey = `${this.currentModal}:${this.getActiveSubTabKey()}`;
    const keepScroll = renderKey === this.lastRenderKey;
    const prevScrollTop = keepScroll ? bodyEl.scrollTop : 0;
    this.lastRenderKey = renderKey;

    tabsEl.innerHTML = '';
    bodyEl.innerHTML = '';

    const hdrIconKey = MODAL_HEADER_ICONS[this.currentModal] || 'gold_coin';
    if (titleIconEl) titleIconEl.innerHTML = iconHTML(hdrIconKey, 18);
    if (goldBadgeEl) {
      if (
        this.currentModal === 'character' ||
        this.currentModal === 'market' ||
        this.currentModal === 'buildings' ||
        this.currentModal === 'chest'
      ) {
        goldBadgeEl.classList.add('hidden');
      } else {
        goldBadgeEl.classList.remove('hidden');
        goldBadgeEl.innerHTML = `${iconHTML('gold_coin', 14)} <span>${state.gold}</span>`;
      }
    }

    if (this.currentModal === 'market') renderMarketModal(this, titleEl, tabsEl, bodyEl);
    else if (this.currentModal === 'craft') renderCraftModal(this, titleEl, tabsEl, bodyEl);
    else if (this.currentModal === 'upgrade') renderUpgradeModal(this, titleEl, tabsEl, bodyEl);
    else if (this.currentModal === 'blacksmith') renderBlacksmithModal(this, titleEl, tabsEl, bodyEl);
    else if (this.currentModal === 'alchemy') renderAlchemyModal(this, titleEl, tabsEl, bodyEl);
    else if (this.currentModal === 'build') renderBuildModal(this, titleEl, tabsEl, bodyEl);
    else if (this.currentModal === 'buildings') renderBuildingsInventoryModal(this, titleEl, tabsEl, bodyEl);
    else if (this.currentModal === 'character') renderCharacterModal(this, titleEl, tabsEl, bodyEl);
    else if (this.currentModal === 'map') renderMapModal(this, titleEl, bodyEl);
    else if (this.currentModal === 'quests') renderQuestsModal(this, titleEl, bodyEl);
    else if (this.currentModal === 'diary') renderDiaryModal(this, titleEl, tabsEl, bodyEl);
    else if (this.currentModal === 'news') renderNewsModal(this, titleEl, bodyEl);
    else if (this.currentModal === 'furnace') renderFurnaceModal(this, titleEl, tabsEl, bodyEl);
    else if (this.currentModal === 'chest') renderChestModal(this, titleEl, tabsEl, bodyEl);
    else if (this.currentModal === 'station') renderStationModal(this, titleEl, tabsEl, bodyEl);

    // Normalizar accesibilidad ARIA en todas las pestañas de modales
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
    if (state.gold < cost || this.isSailing) return;
    state.gold -= cost;
    this.closeModal();
    this.isSailing = true;

    const dest = GameData.islandMap[destId];
    const sailTier = GameData.shipUpgrades.sails[state.ship.sails - 1];
    const shipyardPct = getPlayerStats().refugeBonuses?.sailDiscountPct || 0;
    const shipyardTimeMult = 1 - shipyardPct / 100;

    const modal = document.getElementById('sailing-modal');
    const bar = document.getElementById('sailing-bar');
    const shipEl = document.getElementById('sailing-ship');
    const logEl = document.getElementById('sailing-log');
    document.getElementById('sailing-title').textContent = `Rumbo a ${dest.name}...`;
    bar.style.width = '0%';
    shipEl.style.left = '5%';
    logEl.textContent = 'Vientos del Egeo impulsan tu nave...';
    modal.classList.remove('hidden');

    let progress = 0;
    let eventTriggered = false;
    const stepMs = Math.max(28, Math.round((85 / sailTier.speed) * shipyardTimeMult));

    const timer = setInterval(() => {
      progress += 6;
      bar.style.width = `${Math.min(100, progress)}%`;
      shipEl.style.left = `${5 + Math.min(82, progress * 0.82)}%`;

      if (!eventTriggered && progress >= 48) {
        eventTriggered = true;
        const r = Math.random();
        if (r < 0.36) {
          const bonus = 18 + Math.floor(Math.random() * 28);
          state.gold += bonus;
          logEl.textContent = `¡Rescataste un ánfora con monedas! +${bonus} de oro.`;
          audio.playCoin();
        } else if (r < 0.68 && addItem('atun', 1) > 0) {
          recordGathered('atun', 1);
          logEl.textContent = '¡Pesca en alta mar! +1 Atún Plateado.';
          audio.playSplash();
        } else {
          logEl.textContent = 'Brisa de Céfiro: travesía veloz y despejada.';
        }
      }

      if (progress >= 100) {
        clearInterval(timer);
        this.isSailing = false;
        modal.classList.add('hidden');
        state.stats.trips++;
        economy.advanceDay();
        const stats = getPlayerStats();
        state.energy = Math.min(stats.maxEnergy, state.energy + 30);
        state.hp = Math.min(stats.maxHp, state.hp + 25);
        this.world.loadIsland(destId);
        audio.playUpgrade();
        this.toast(`Arribaste a ${dest.name} (Día ${state.day})`);
        this.refreshHUD();
      }
    }, stepMs);
  }

  startFishing(spot) {
    this.activeFishSpot = spot;
    const rodLv = state.tools.rod;
    const zoneWidth = 18 + rodLv * 6;
    const zoneStart = 20 + Math.random() * (60 - zoneWidth);
    this.fishingState = { pos: 0, dir: 1, speed: 1.5 - rodLv * 0.12, zoneStart, zoneEnd: zoneStart + zoneWidth };

    const zoneEl = document.getElementById('fishing-zone');
    zoneEl.style.left = `${zoneStart}%`;
    zoneEl.style.width = `${zoneWidth}%`;
    document.getElementById('fishing-modal').classList.remove('hidden');

    const tick = () => {
      const fs = this.fishingState;
      fs.pos += fs.dir * fs.speed;
      if (fs.pos >= 97) { fs.pos = 97; fs.dir = -1; }
      if (fs.pos <= 0) { fs.pos = 0; fs.dir = 1; }
      document.getElementById('fishing-cursor').style.left = `${fs.pos}%`;
      this.fishingAnim = requestAnimationFrame(tick);
    };
    this.fishingAnim = requestAnimationFrame(tick);
  }

  pullFish() {
    const fs = this.fishingState;
    this.stopFishing();
    state.energy = Math.max(0, state.energy - 6);

    if (fs && fs.pos >= fs.zoneStart - 2 && fs.pos <= fs.zoneEnd + 2) {
      const pool = this.activeFishSpot.pool;
      const maxIndex = Math.min(pool.length - 1, state.tools.rod - 1);
      const fishId = pool[Math.floor(Math.random() * (maxIndex + 1))];
      const added = addItem(fishId, 1);
      const item = GameData.itemMap[fishId];
      if (added > 0) {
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
    document.getElementById('fishing-modal').classList.add('hidden');
  }
}
