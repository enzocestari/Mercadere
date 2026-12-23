import { GameData, state, getPlayerStats, getAllConstructions } from '../core/state.js';

const CYCLES = [
  { id: 'estabilidad', name: 'Estabilidad', mult: 1.0, desc: 'Flujo comercial equilibrado en el Egeo.' },
  { id: 'auge', name: 'Auge Helénico', mult: 1.20, desc: 'Alta demanda en todos los puertos del archipiélago.' },
  { id: 'recesion', name: 'Calma Mercantil', mult: 0.84, desc: 'Precios bajos: momento ideal para comprar materias primas.' },
  { id: 'fiebre', name: 'Fiebre de Gremios', mult: 1.14, desc: 'Fuerte volatilidad en metales y mercancías de lujo.' }
];

const EPISODES = [
  { id: 'tormenta_mar', title: 'Tormenta en el Egeo', desc: 'Escasea el pescado; su precio se dispara.', cat: 'fish', mult: 1.48, duration: 3 },
  { id: 'fiebre_astillero', title: 'Fiebre de Astilleros', desc: 'Gran demanda de maderas y tablones.', cat: 'wood', mult: 1.42, duration: 3 },
  { id: 'bonanza_cosecha', title: 'Cosecha de Deméter', desc: 'Excedente agrícola abarata los cultivos.', cat: 'crop', mult: 0.72, duration: 2 },
  { id: 'plaga_cultivos', title: 'Sequía del Sur', desc: 'Caen las cosechas; suben trigo, uvas y azafrán.', cat: 'crop', mult: 1.50, duration: 3 },
  { id: 'veta_real', title: 'Veta de Hefesto', desc: 'Abundancia mineral reduce el precio del metal.', cat: 'ore', mult: 0.75, duration: 2 },
  { id: 'festin_imperial', title: 'Banquete en la Acrópolis', desc: 'La nobleza paga fortunas por bienes de lujo.', cat: 'luxury', mult: 1.46, duration: 3 },
  { id: 'demanda_armas', title: 'Rearme Hoplita', desc: 'Los herreros compran mineral a precios récord.', cat: 'ore', mult: 1.46, duration: 3 },
  { id: 'caza_reliquias', title: 'Fiebre de Reliquias', desc: 'Los eruditos pagan primas por trofeos de monstruos.', cat: 'monster', mult: 1.52, duration: 3 }
];

export class EconomySystem {
  init() {
    if (!state.economy || !state.economy.markets) {
      state.economy = {
        cycleIndex: 0,
        cycleDaysLeft: 4,
        activeEpisode: null,
        newsLog: ['Día 1: Desembarcas en Ágora de Olivos con 160 dracmas de oro.'],
        markets: {}
      };
    }

    for (const isl of GameData.islands) {
      if (!state.economy.markets[isl.id]) state.economy.markets[isl.id] = {};
      for (const item of GameData.items) {
        if (!state.economy.markets[isl.id][item.id]) {
          const localMod = isl.marketModifiers[item.category] || 1.0;
          const startPrice = Math.max(2, Math.round(item.basePrice * localMod));
          const initialHist = [
            Math.max(2, Math.round(startPrice * (0.94 + Math.random() * 0.12))),
            Math.max(2, Math.round(startPrice * (0.95 + Math.random() * 0.10))),
            startPrice
          ];
          state.economy.markets[isl.id][item.id] = {
            price: startPrice,
            prevPrice: initialHist[1],
            stock: item.category === 'seed' ? 40 : item.category === 'luxury' ? 5 : Math.floor(10 + Math.random() * 16),
            history: initialHist
          };
        }
      }
    }
  }

  getCycle() {
    return CYCLES[state.economy.cycleIndex] || CYCLES[0];
  }

  getMarketEntry(islandId, itemId) {
    return state.economy.markets[islandId][itemId];
  }

  getBuyPrice(islandId, itemId) {
    const entry = this.getMarketEntry(islandId, itemId);
    return Math.max(2, Math.round(entry.price * 1.08));
  }

  getSellPrice(islandId, itemId) {
    const entry = this.getMarketEntry(islandId, itemId);
    const { tradeBonus } = getPlayerStats();
    return Math.max(1, Math.round(entry.price * 0.94 * tradeBonus));
  }

  getBestIslandFor(itemId) {
    let best = null;
    let maxP = -1;
    for (const isl of GameData.islands) {
      const p = this.getSellPrice(isl.id, itemId);
      if (p > maxP) {
        maxP = p;
        best = { island: isl, price: p };
      }
    }
    return best;
  }

  recordTrade(islandId, itemId, qty, isBuying) {
    const entry = this.getMarketEntry(islandId, itemId);
    const item = GameData.itemMap[itemId];
    if (isBuying) {
      entry.stock = Math.max(0, entry.stock - qty);
      const impact = 1 + Math.min(0.18, qty * 0.015);
      entry.price = Math.max(2, Math.round(entry.price * impact));
    } else {
      entry.stock += qty;
      const impact = 1 - Math.min(0.18, qty * 0.014);
      entry.price = Math.max(Math.round(item.basePrice * 0.35), Math.round(entry.price * impact));
    }
  }

  advanceDay() {
    state.day++;
    const eco = state.economy;

    eco.cycleDaysLeft--;
    if (eco.cycleDaysLeft <= 0) {
      eco.cycleIndex = (eco.cycleIndex + 1 + Math.floor(Math.random() * 2)) % CYCLES.length;
      eco.cycleDaysLeft = 3 + Math.floor(Math.random() * 4);
      const c = this.getCycle();
      eco.newsLog.unshift(`Día ${state.day}: Nuevo ciclo económico — ${c.name}.`);
    }

    if (eco.activeEpisode) {
      eco.activeEpisode.daysLeft--;
      if (eco.activeEpisode.daysLeft <= 0) {
        eco.newsLog.unshift(`Día ${state.day}: Concluyó "${eco.activeEpisode.title}".`);
        eco.activeEpisode = null;
      }
    } else if (Math.random() < 0.65) {
      const ep = EPISODES[Math.floor(Math.random() * EPISODES.length)];
      eco.activeEpisode = { ...ep, daysLeft: ep.duration };
      eco.newsLog.unshift(`Día ${state.day}: [Evento] ${ep.title} — ${ep.desc}`);
    }

    // Ingresos pasivos y producción de construcciones del jugador
    let passiveGold = 0;
    let producedCount = 0;

    for (const [islId, list] of Object.entries(state.constructions)) {
      const isl = GameData.islandMap[islId];
      for (const c of list || []) {
        const def = GameData.buildingMap[c.type];
        if (!def) continue;
        const lv = c.level || 1;
        if (def.dailyGold) {
          passiveGold += def.dailyGold * lv;
        }
        if (def.dailyYield) {
          if (!c.storedLoot) c.storedLoot = {};
          const treeItem = isl?.resources?.trees?.[0]?.item || 'roble';
          const rockItem = isl?.resources?.rocks?.[0]?.item || 'piedra';
          const cap = 10 * lv;
          const totalStored = Object.values(c.storedLoot).reduce((s, v) => s + v, 0);
          if (totalStored < cap) {
            c.storedLoot[treeItem] = (c.storedLoot[treeItem] || 0) + lv;
            c.storedLoot[rockItem] = (c.storedLoot[rockItem] || 0) + lv;
            producedCount += lv * 2;
          }
        }
      }
    }

    if (passiveGold > 0) {
      state.gold += passiveGold;
      state.stats.earnedGold += passiveGold;
      eco.newsLog.unshift(`Día ${state.day}: Tus bazares generaron +${passiveGold} dracmas de oro.`);
    }

    if (eco.newsLog.length > 24) eco.newsLog.length = 24;

    const cycle = this.getCycle();
    const ep = eco.activeEpisode;

    for (const isl of GameData.islands) {
      for (const item of GameData.items) {
        const entry = eco.markets[isl.id][item.id];
        entry.prevPrice = entry.price;

        const localMod = isl.marketModifiers[item.category] || 1.0;
        const epMod = (ep && ep.cat === item.category) ? ep.mult : 1.0;
        const target = item.basePrice * localMod * cycle.mult * epMod;

        const noise = 1 + (Math.random() * 2 - 1) * item.volatility;
        const scarcity = entry.stock < 6 ? 1.12 : entry.stock > 30 ? 0.92 : 1.0;
        const nextPrice = entry.price * 0.45 + target * 0.55 * noise * scarcity;

        entry.price = Math.max(2, Math.round(nextPrice));
        entry.history.push(entry.price);
        if (entry.history.length > 12) entry.history.shift();

        const baseStock = item.category === 'seed' ? 40 : item.category === 'luxury' ? 6 : 16;
        entry.stock = Math.max(2, Math.round(entry.stock * 0.65 + baseStock * 0.35 + (Math.random() * 6 - 2)));
      }
    }

    return { passiveGold, producedCount };
  }
}

export const economy = new EconomySystem();
