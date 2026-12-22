import {
  GameData, state, getCargoUsed, getMaxCargo,
  addItem, removeItem, recordGathered, addXP, getRankTitle,
  saveGame, resetGame, exportSaveJSON, importSaveJSON
} from '../engine/state.js';
import { economy } from '../engine/economy.js';
import { audio } from '../engine/audio.js';

export class UIController {
  constructor(world) {
    this.world = world;
    this.currentModal = null;
    this.marketFilter = 'all';
    this.fishingAnim = null;
    this.isSailing = false;
    this.bindEvents();
  }

  isBlockingOverlay() {
    return Boolean(this.currentModal || this.fishingAnim || this.isSailing);
  }

  bindEvents() {
    document.querySelectorAll('.dock-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this.isSailing) this.openModal(btn.dataset.open);
      });
    });

    document.getElementById('modal-close').addEventListener('click', () => this.closeModal());
    document.getElementById('game-modal').addEventListener('click', (e) => {
      if (e.target.id === 'game-modal') this.closeModal();
    });

    document.getElementById('btn-news').addEventListener('click', () => {
      if (!this.isSailing) this.openModal('news');
    });
    document.getElementById('btn-sound').addEventListener('click', () => {
      state.soundEnabled = !state.soundEnabled;
      document.getElementById('btn-sound').textContent = state.soundEnabled ? '🔊' : '🔇';
      saveGame();
    });

    document.getElementById('btn-sleep').addEventListener('click', () => {
      if (!this.isBlockingOverlay()) this.advanceDay();
    });
    document.getElementById('btn-fish-pull').addEventListener('click', () => this.pullFish());
    document.getElementById('btn-fish-cancel').addEventListener('click', () => this.stopFishing());
  }

  toast(msg) {
    const box = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 3100);
  }

  refreshHUD() {
    const isl = GameData.islandMap[state.currentIslandId];
    document.getElementById('hud-gold').textContent = state.gold;
    document.getElementById('hud-island').textContent = isl ? isl.name : '';

    const phase = state.timeOfDay < 0.45 ? 'Mañana' : state.timeOfDay < 0.72 ? 'Tarde' : 'Noche';
    document.getElementById('hud-day').textContent = `Día ${state.day} · ${phase}`;

    const pct = Math.round((state.energy / state.maxEnergy) * 100);
    document.getElementById('hud-energy-bar').style.width = `${pct}%`;
    document.getElementById('hud-energy-text').textContent = `${state.energy}`;
    document.getElementById('hud-cargo').textContent = `${getCargoUsed()}/${getMaxCargo()}`;
    document.getElementById('btn-sound').textContent = state.soundEnabled ? '🔊' : '🔇';

    const cycle = economy.getCycle();
    document.getElementById('hud-cycle').textContent = cycle.name;
    const ep = state.economy.activeEpisode;
    document.getElementById('hud-event-text').textContent = ep
      ? `📢 ${ep.title} (${ep.daysLeft}d): ${ep.desc}`
      : cycle.desc;

    const btn = document.getElementById('btn-action');
    const t = this.world.nearestTarget;
    if (t) {
      btn.classList.remove('disabled');
      document.getElementById('action-icon').textContent = t.icon;
      document.getElementById('action-label').textContent = t.label;
    } else {
      btn.classList.add('disabled');
      document.getElementById('action-icon').textContent = '🧭';
      document.getElementById('action-label').textContent = 'Explorar';
    }
  }

  advanceDay() {
    economy.advanceDay();
    state.energy = state.maxEnergy;
    state.timeOfDay = 0.22;
    audio.playUpgrade();
    this.toast(`☀️ Amanece el Día ${state.day}. Energía restaurada y precios actualizados.`);
    saveGame();
    this.refreshHUD();
    if (this.currentModal) this.renderModal();
  }

  openModal(type) {
    this.currentModal = type;
    document.getElementById('game-modal').classList.remove('hidden');
    this.renderModal();
  }

  closeModal() {
    this.currentModal = null;
    document.getElementById('game-modal').classList.add('hidden');
  }

  renderModal() {
    const titleEl = document.getElementById('modal-title');
    const tabsEl = document.getElementById('modal-tabs');
    const bodyEl = document.getElementById('modal-body');
    tabsEl.innerHTML = '';
    bodyEl.innerHTML = '';

    if (this.currentModal === 'market') this.renderMarket(titleEl, tabsEl, bodyEl);
    else if (this.currentModal === 'inventory') this.renderInventory(titleEl, bodyEl);
    else if (this.currentModal === 'forge') this.renderForge(titleEl, bodyEl);
    else if (this.currentModal === 'map') this.renderMap(titleEl, bodyEl);
    else if (this.currentModal === 'quests') this.renderQuests(titleEl, bodyEl);
    else if (this.currentModal === 'news') this.renderNewsAndProfile(titleEl, bodyEl);
  }

  renderMarket(titleEl, tabsEl, bodyEl) {
    const isl = GameData.islandMap[state.currentIslandId];
    titleEl.textContent = `🏪 Mercado — ${isl.name}`;

    const cats = [
      { id: 'all', label: 'Todos' },
      { id: 'wood', label: '🪵 Madera' },
      { id: 'ore', label: '⛏️ Minería' },
      { id: 'fish', label: '🐟 Pesca' },
      { id: 'crop', label: '🌾 Cultivos' },
      { id: 'seed', label: '🌱 Semillas' }
    ];

    for (const c of cats) {
      const b = document.createElement('button');
      b.className = `tab-btn ${this.marketFilter === c.id ? 'active' : ''}`;
      b.textContent = c.label;
      b.onclick = () => { this.marketFilter = c.id; this.renderModal(); };
      tabsEl.appendChild(b);
    }

    const banner = document.createElement('div');
    banner.className = 'card';
    banner.innerHTML = `
      <div>
        <div class="card-title">📊 Economía Local</div>
        <div class="card-sub">Barato aquí: <strong>${isl.specialty}</strong> · Paga más por: <strong>${isl.demand}</strong></div>
      </div>
      <div class="tag tag-gold">Oro: ${state.gold} 🪙</div>
    `;
    bodyEl.appendChild(banner);

    const list = GameData.items.filter((i) => this.marketFilter === 'all' || i.category === this.marketFilter);
    for (const item of list) {
      const entry = economy.getMarketEntry(isl.id, item.id);
      const buyP = economy.getBuyPrice(isl.id, item.id);
      const sellP = economy.getSellPrice(isl.id, item.id);
      const owned = state.inventory[item.id] || 0;
      const diff = entry.price - entry.prevPrice;
      const trendHtml = diff > 0
        ? `<span class="tag tag-up">▲ +${diff}</span>`
        : diff < 0 ? `<span class="tag tag-down">▼ ${diff}</span>` : '';

      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="card-info">
          <div class="card-ico">${item.icon}</div>
          <div>
            <div class="card-title">${item.name} ${trendHtml}</div>
            <div class="card-sub">Stock: ${entry.stock} · Tienes: <strong>${owned}</strong> · Compra: ${buyP}g · Venta: ${sellP}g</div>
          </div>
        </div>
        <div class="card-actions">
          <button class="btn btn-primary" data-buy="${item.id}" ${state.gold < buyP || entry.stock <= 0 || getCargoUsed() >= getMaxCargo() ? 'disabled' : ''}>Comprar (${buyP}g)</button>
          <button class="btn btn-success" data-sell="${item.id}" ${owned <= 0 ? 'disabled' : ''}>Vender (${sellP}g)</button>
          ${owned > 1 ? `<button class="btn btn-gold" data-sellall="${item.id}">Todo</button>` : ''}
        </div>
      `;
      bodyEl.appendChild(card);
    }

    bodyEl.querySelectorAll('[data-buy]').forEach((b) => {
      b.onclick = () => this.buyItem(b.dataset.buy, 1);
    });
    bodyEl.querySelectorAll('[data-sell]').forEach((b) => {
      b.onclick = () => this.sellItem(b.dataset.sell, 1);
    });
    bodyEl.querySelectorAll('[data-sellall]').forEach((b) => {
      b.onclick = () => this.sellItem(b.dataset.sellall, state.inventory[b.dataset.sellall] || 0);
    });
  }

  buyItem(itemId, qty) {
    const islId = state.currentIslandId;
    const price = economy.getBuyPrice(islId, itemId) * qty;
    const entry = economy.getMarketEntry(islId, itemId);
    if (state.gold < price || entry.stock < qty || getCargoUsed() + qty > getMaxCargo()) {
      audio.playError();
      return;
    }
    state.gold -= price;
    addItem(itemId, qty);
    economy.recordTrade(islId, itemId, qty, true);
    audio.playCoin();
    saveGame();
    this.refreshHUD();
    this.renderModal();
  }

  sellItem(itemId, qty) {
    if (qty <= 0) return;
    const islId = state.currentIslandId;
    const unitPrice = economy.getSellPrice(islId, itemId);
    if (!removeItem(itemId, qty)) return;
    const total = unitPrice * qty;
    state.gold += total;
    state.stats.earnedGold += total;
    economy.recordTrade(islId, itemId, qty, false);
    audio.playCoin();
    this.toast(`🪙 Vendiste ×${qty} por ${total} de oro`);
    saveGame();
    this.refreshHUD();
    this.renderModal();
  }

  renderInventory(titleEl, bodyEl) {
    titleEl.textContent = `🎒 Bodega y Carga (${getCargoUsed()}/${getMaxCargo()})`;
    const entries = Object.entries(state.inventory).filter(([, q]) => q > 0);

    if (entries.length === 0) {
      bodyEl.innerHTML = `<div class="card"><div class="card-sub">Tu bodega está vacía. Tala, pica, pesca o compra mercancía para comerciar entre islas.</div></div>`;
      return;
    }

    for (const [itemId, qty] of entries) {
      const item = GameData.itemMap[itemId];
      if (!item) continue;
      const here = economy.getSellPrice(state.currentIslandId, itemId);
      const best = economy.getBestIslandFor(itemId);
      const isSeed = item.category === 'seed';
      const isActiveSeed = state.activeSeedId === itemId;

      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="card-info">
          <div class="card-ico">${item.icon}</div>
          <div>
            <div class="card-title">${item.name} × ${qty} ${isActiveSeed ? '<span class="tag tag-up">ACTIVA</span>' : ''}</div>
            <div class="card-sub">Aquí: <strong>${here}g</strong> · Mejor puerto: <strong>${best.island.name} (${best.price}g)</strong></div>
          </div>
        </div>
        <div class="card-actions">
          ${isSeed && !isActiveSeed ? `<button class="btn btn-primary" data-equip-seed="${itemId}">Usar semilla</button>` : ''}
          <span class="tag tag-gold">Valor: ${here * qty}g</span>
        </div>
      `;
      bodyEl.appendChild(card);
    }

    bodyEl.querySelectorAll('[data-equip-seed]').forEach((b) => {
      b.onclick = () => {
        state.activeSeedId = b.dataset.equipSeed;
        audio.playPlant();
        this.toast(`🌱 Semilla equipada: ${GameData.itemMap[state.activeSeedId].name}`);
        saveGame();
        this.renderModal();
      };
    });
  }

  renderForge(titleEl, bodyEl) {
    titleEl.textContent = '⚒️ Herrería y Astillero';

    for (const [key, toolDef] of Object.entries(GameData.tools)) {
      const curLv = state.tools[key];
      const curTier = toolDef.tiers[curLv - 1];
      const nextTier = toolDef.tiers[curLv];
      const card = document.createElement('div');

      let actionHtml = `<span class="tag tag-up">MÁXIMO</span>`;
      if (nextTier) {
        const reqItem = GameData.itemMap[nextTier.reqItem];
        const haveMat = state.inventory[nextTier.reqItem] || 0;
        const canAfford = state.gold >= nextTier.cost && haveMat >= nextTier.reqQty;
        actionHtml = `
          <div style="text-align:right">
            <div class="card-sub">${nextTier.cost}g + ${nextTier.reqQty} ${reqItem.icon} ${reqItem.name} (tienes ${haveMat})</div>
            <button class="btn btn-gold" data-up-tool="${key}" ${canAfford ? '' : 'disabled'}>Mejorar a Nv.${nextTier.level}</button>
          </div>
        `;
      }

      card.className = 'card';
      card.innerHTML = `
        <div class="card-info">
          <div class="card-ico">${toolDef.icon}</div>
          <div>
            <div class="card-title">${curTier.title} (Nv.${curLv})</div>
            <div class="card-sub">${toolDef.name} · Poder: ${curTier.power}</div>
          </div>
        </div>
        <div class="card-actions">${actionHtml}</div>
      `;
      bodyEl.appendChild(card);
    }

    const shipSections = [
      { key: 'hull', icon: '🚢', label: 'Casco del Barco (Capacidad de Carga)' },
      { key: 'sails', icon: '⛵', label: 'Velamen (Velocidad y Menor Costo)' }
    ];

    for (const sec of shipSections) {
      const tiers = GameData.shipUpgrades[sec.key];
      const curLv = state.ship[sec.key];
      const cur = tiers[curLv - 1];
      const next = tiers[curLv];
      let actionHtml = `<span class="tag tag-up">MÁXIMO</span>`;
      if (next) {
        const reqItem = GameData.itemMap[next.reqItem];
        const haveMat = state.inventory[next.reqItem] || 0;
        const canAfford = state.gold >= next.cost && haveMat >= next.reqQty;
        actionHtml = `
          <div style="text-align:right">
            <div class="card-sub">${next.cost}g + ${next.reqQty} ${reqItem.icon} ${reqItem.name} (tienes ${haveMat})</div>
            <button class="btn btn-primary" data-up-ship="${sec.key}" ${canAfford ? '' : 'disabled'}>Mejorar a ${next.name}</button>
          </div>
        `;
      }
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="card-info">
          <div class="card-ico">${sec.icon}</div>
          <div>
            <div class="card-title">${cur.name} (Nv.${curLv})</div>
            <div class="card-sub">${sec.label}</div>
          </div>
        </div>
        <div class="card-actions">${actionHtml}</div>
      `;
      bodyEl.appendChild(card);
    }

    bodyEl.querySelectorAll('[data-up-tool]').forEach((b) => {
      b.onclick = () => {
        const key = b.dataset.upTool;
        const next = GameData.tools[key].tiers[state.tools[key]];
        if (!next) return;
        state.gold -= next.cost;
        removeItem(next.reqItem, next.reqQty);
        state.tools[key] = next.level;
        audio.playUpgrade();
        this.toast(`⚒️ ¡Mejoraste a ${next.title}!`);
        saveGame();
        this.refreshHUD();
        this.renderModal();
      };
    });

    bodyEl.querySelectorAll('[data-up-ship]').forEach((b) => {
      b.onclick = () => {
        const key = b.dataset.upShip;
        const next = GameData.shipUpgrades[key][state.ship[key]];
        if (!next) return;
        state.gold -= next.cost;
        removeItem(next.reqItem, next.reqQty);
        state.ship[key] = next.level;
        audio.playUpgrade();
        this.toast(`⛵ ¡Barco mejorado: ${next.name}!`);
        saveGame();
        this.refreshHUD();
        this.renderModal();
      };
    });
  }

  renderMap(titleEl, bodyEl) {
    titleEl.textContent = '⛵ Carta Náutica del Archipiélago';
    const cur = GameData.islandMap[state.currentIslandId];
    const sailTier = GameData.shipUpgrades.sails[state.ship.sails - 1];

    const mapDiv = document.createElement('div');
    mapDiv.className = 'sea-map';
    for (const isl of GameData.islands) {
      const node = document.createElement('div');
      node.className = `map-node ${isl.id === cur.id ? 'current' : ''}`;
      node.style.left = `${isl.mapX}%`;
      node.style.top = `${isl.mapY}%`;
      node.innerHTML = `<strong>${isl.id === cur.id ? '⛵ ' : '🏝️ '}${isl.name}</strong>`;
      mapDiv.appendChild(node);
    }
    bodyEl.appendChild(mapDiv);

    for (const isl of GameData.islands) {
      const dist = Math.hypot(isl.mapX - cur.mapX, isl.mapY - cur.mapY);
      const cost = isl.id === cur.id ? 0 : Math.max(8, Math.round(dist * 0.45 * sailTier.discount));
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="card-info">
          <div class="card-ico">🏝️</div>
          <div>
            <div class="card-title">${isl.name} ${isl.id === cur.id ? '<span class="tag tag-gold">ACTUAL</span>' : ''}</div>
            <div class="card-sub">${isl.subtitle} · <strong>${isl.specialty}</strong></div>
            <div class="card-sub">Demanda alta: ${isl.demand}</div>
          </div>
        </div>
        <div class="card-actions">
          ${isl.id === cur.id
            ? ''
            : `<button class="btn btn-primary" data-sail="${isl.id}" data-cost="${cost}" ${state.gold < cost ? 'disabled' : ''}>Zarpar (${cost}g)</button>`}
        </div>
      `;
      bodyEl.appendChild(card);
    }

    bodyEl.querySelectorAll('[data-sail]').forEach((b) => {
      b.onclick = () => this.startSailing(b.dataset.sail, Number(b.dataset.cost));
    });
  }

  startSailing(destId, cost) {
    if (state.gold < cost || this.isSailing) return;
    state.gold -= cost;
    this.closeModal();
    this.isSailing = true;

    const dest = GameData.islandMap[destId];
    const sailTier = GameData.shipUpgrades.sails[state.ship.sails - 1];
    const modal = document.getElementById('sailing-modal');
    const bar = document.getElementById('sailing-bar');
    const shipEl = document.getElementById('sailing-ship');
    const logEl = document.getElementById('sailing-log');
    document.getElementById('sailing-title').textContent = `Rumbo a ${dest.name}...`;
    bar.style.width = '0%';
    shipEl.style.left = '5%';
    logEl.textContent = 'Vientos favorables en alta mar...';
    modal.classList.remove('hidden');

    let progress = 0;
    let eventTriggered = false;
    const stepMs = Math.max(45, Math.round(90 / sailTier.speed));

    const timer = setInterval(() => {
      progress += 6;
      bar.style.width = `${Math.min(100, progress)}%`;
      shipEl.style.left = `${5 + Math.min(82, progress * 0.82)}%`;

      if (!eventTriggered && progress >= 48) {
        eventTriggered = true;
        const r = Math.random();
        if (r < 0.35) {
          const bonus = 15 + Math.floor(Math.random() * 25);
          state.gold += bonus;
          logEl.textContent = `💰 ¡Hallaste un cofre flotante! +${bonus} de oro.`;
          audio.playCoin();
        } else if (r < 0.65 && addItem('atun', 1) > 0) {
          recordGathered('atun', 1);
          logEl.textContent = '🐟 ¡Pesca al vuelo en alta mar! +1 Atún de Altura.';
          audio.playSplash();
        } else {
          logEl.textContent = '🌬️ Viento en popa: travesía rápida y segura.';
        }
      }

      if (progress >= 100) {
        clearInterval(timer);
        this.isSailing = false;
        modal.classList.add('hidden');
        state.stats.trips++;
        economy.advanceDay();
        state.energy = Math.min(state.maxEnergy, state.energy + 25);
        this.world.loadIsland(destId);
        audio.playUpgrade();
        this.toast(`⚓ Arribaste a ${dest.name} (Día ${state.day})`);
        this.refreshHUD();
      }
    }, stepMs);
  }

  getQuestProgress(q) {
    if (q.type === 'gather_item') return state.stats.gatheredByItem[q.item] || 0;
    if (q.type === 'gather_any') {
      return q.items.reduce((sum, id) => sum + (state.stats.gatheredByItem[id] || 0), 0);
    }
    if (q.type === 'gather_cat') return state.stats.gatheredByCat[q.category] || 0;
    if (q.type === 'visit') return state.visitedIslands.includes(q.island) ? 1 : 0;
    if (q.type === 'tool_level') return Math.max(...Object.values(state.tools));
    if (q.type === 'earned_gold') return state.stats.earnedGold;
    return 0;
  }

  renderQuests(titleEl, bodyEl) {
    titleEl.textContent = '📜 Gremio de Misiones y Contratos';

    for (const q of GameData.quests) {
      const claimed = state.questsClaimed.includes(q.id);
      const prog = Math.min(q.target, this.getQuestProgress(q));
      const ready = !claimed && prog >= q.target;

      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="card-info">
          <div class="card-ico">${claimed ? '✅' : ready ? '🌟' : '📜'}</div>
          <div>
            <div class="card-title">${q.title}</div>
            <div class="card-sub">${q.desc}</div>
            <div class="card-sub">Progreso: <strong>${prog}/${q.target}</strong> · Recompensa: ${q.rewardGold}g + ${q.rewardXP} XP</div>
          </div>
        </div>
        <div class="card-actions">
          ${claimed
            ? '<span class="tag tag-up">Completada</span>'
            : `<button class="btn btn-gold" data-claim="${q.id}" ${ready ? '' : 'disabled'}>Reclamar</button>`}
        </div>
      `;
      bodyEl.appendChild(card);
    }

    bodyEl.querySelectorAll('[data-claim]').forEach((b) => {
      b.onclick = () => {
        const q = GameData.quests.find((x) => x.id === b.dataset.claim);
        if (!q || state.questsClaimed.includes(q.id)) return;
        state.questsClaimed.push(q.id);
        state.gold += q.rewardGold;
        if (addXP(q.rewardXP)) this.toast(`🎉 ¡Subiste a Nivel ${state.level}!`);
        audio.playUpgrade();
        this.toast(`🏆 Misión "${q.title}" completada: +${q.rewardGold}g`);
        saveGame();
        this.refreshHUD();
        this.renderModal();
      };
    });
  }

  renderNewsAndProfile(titleEl, bodyEl) {
    titleEl.textContent = '📰 Diario Económico y Perfil';

    const profile = document.createElement('div');
    profile.className = 'card';
    profile.innerHTML = `
      <div class="card-info">
        <div class="card-ico">👑</div>
        <div>
          <div class="card-title">${getRankTitle()} · Nivel ${state.level}</div>
          <div class="card-sub">XP: ${state.xp}/${state.level * 120} · Ventas: ${state.stats.earnedGold}g · Viajes: ${state.stats.trips}</div>
        </div>
      </div>
      <div class="card-actions">
        <button class="btn btn-primary" id="btn-export">Exportar JSON</button>
        <button class="btn btn-ghost" id="btn-import">Importar</button>
        <button class="btn btn-danger" id="btn-reset">Reiniciar</button>
      </div>
    `;
    bodyEl.appendChild(profile);

    for (const line of state.economy.newsLog) {
      const row = document.createElement('div');
      row.className = 'card';
      row.innerHTML = `<div class="card-sub" style="color:#e2e8f0">${line}</div>`;
      bodyEl.appendChild(row);
    }

    document.getElementById('btn-export').onclick = () => {
      const data = exportSaveJSON();
      navigator.clipboard?.writeText(data);
      this.toast('📋 Partida copiada al portapapeles (JSON)');
    };
    document.getElementById('btn-import').onclick = () => {
      const raw = prompt('Pega aquí el JSON de tu partida:');
      if (!raw) return;
      try {
        importSaveJSON(raw);
        economy.init();
        this.world.loadIsland(state.currentIslandId);
        this.refreshHUD();
        this.closeModal();
        this.toast('✅ Partida importada con éxito');
      } catch {
        this.toast('❌ JSON inválido');
      }
    };
    document.getElementById('btn-reset').onclick = () => {
      if (!confirm('¿Reiniciar toda la partida desde 100 de oro?')) return;
      resetGame();
      economy.init();
      this.world.loadIsland('isla_verde');
      this.refreshHUD();
      this.closeModal();
      this.toast('🔄 Nueva partida iniciada');
    };
  }

  startFishing(spot) {
    this.activeFishSpot = spot;
    const rodLv = state.tools.rod;
    const zoneWidth = 18 + rodLv * 6;
    const zoneStart = 20 + Math.random() * (60 - zoneWidth);
    this.fishingState = { pos: 0, dir: 1, speed: 1.55 - rodLv * 0.12, zoneStart, zoneEnd: zoneStart + zoneWidth };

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
        this.world.addFloatingText(this.world.player.x, this.world.player.y - 45, `+1 ${item.icon} ${item.name}`, '#38bdf8');
        if (addXP(16)) this.toast(`🎉 ¡Nivel ${state.level} alcanzado!`);
      } else {
        this.toast('🎒 ¡Carga llena! Vende pescado en el mercado.');
      }
    } else {
      audio.playError();
      this.world.addFloatingText(this.world.player.x, this.world.player.y - 45, '¡Se escapó el pez!', '#f87171');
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
