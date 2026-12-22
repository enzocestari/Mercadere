import { GameData, state } from './state.js';

const CYCLES = [
  { id: 'estabilidad', name: 'Estabilidad', mult: 1.0, desc: 'Flujo comercial equilibrado.' },
  { id: 'auge', name: 'Auge Comercial', mult: 1.18, desc: 'Alta demanda en todos los puertos.' },
  { id: 'recesion', name: 'Recesión', mult: 0.84, desc: 'Bajan precios; momento ideal para comprar.' },
  { id: 'fiebre', name: 'Fiebre de Recursos', mult: 1.12, desc: 'Fuerte volatilidad en materias primas.' }
];

const EPISODES = [
  { id: 'tormenta_mar', title: 'Tormenta en el Estrecho', desc: 'Escasea el pescado; su precio se dispara.', cat: 'fish', mult: 1.48, duration: 3 },
  { id: 'fiebre_hierro', title: 'Fiebre de Astilleros', desc: 'Gran demanda de madera en el archipiélago.', cat: 'wood', mult: 1.42, duration: 3 },
  { id: 'bonanza_cosecha', title: 'Cosecha Récord', desc: 'Excedente agrícola abarata los cultivos.', cat: 'crop', mult: 0.72, duration: 2 },
  { id: 'plaga_cultivos', title: 'Plaga de Langostas', desc: 'Caen las cosechas; suben granos y especias.', cat: 'crop', mult: 1.52, duration: 3 },
  { id: 'veta_real', title: 'Hallazgo Minero', desc: 'Abundancia de minerales reduce temporalmente su costo.', cat: 'ore', mult: 0.75, duration: 2 },
  { id: 'festin_real', title: 'Festín en Ciudadela', desc: 'La nobleza paga fortunas por pescado fresco.', cat: 'fish', mult: 1.38, duration: 3 },
  { id: 'demanda_armas', title: 'Rearme de la Flota', desc: 'Los herreros compran mineral a precios récord.', cat: 'ore', mult: 1.46, duration: 3 },
  { id: 'cardumen', title: 'Cardumen Gigante', desc: 'Abundancia marina abarata el pescado fresco.', cat: 'fish', mult: 0.70, duration: 2 }
];

export class EconomyEngine {
  init() {
    if (!state.economy || !state.economy.markets) {
      state.economy = {
        cycleIndex: 0,
        cycleDaysLeft: 4,
        activeEpisode: null,
        newsLog: ['Día 1: Comienza tu travesía comercial con 100 de oro.'],
        markets: {}
      };
    }

    // Reconcilia islas o ítems nuevos agregados en futuras actualizaciones
    for (const isl of GameData.islands) {
      if (!state.economy.markets[isl.id]) state.economy.markets[isl.id] = {};
      for (const item of GameData.items) {
        if (!state.economy.markets[isl.id][item.id]) {
          const localMod = isl.marketModifiers[item.category] || 1.0;
          const startPrice = Math.max(2, Math.round(item.basePrice * localMod));
          state.economy.markets[isl.id][item.id] = {
            price: startPrice,
            prevPrice: startPrice,
            stock: item.category === 'seed' ? 40 : Math.floor(10 + Math.random() * 18),
            history: [startPrice]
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
    return Math.max(1, Math.round(entry.price * 0.94));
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
        eco.newsLog.unshift(`Día ${state.day}: Finalizó "${eco.activeEpisode.title}".`);
        eco.activeEpisode = null;
      }
    } else if (Math.random() < 0.65) {
      const ep = EPISODES[Math.floor(Math.random() * EPISODES.length)];
      eco.activeEpisode = { ...ep, daysLeft: ep.duration };
      eco.newsLog.unshift(`Día ${state.day}: 📢 ${ep.title} — ${ep.desc}`);
    }

    if (eco.newsLog.length > 20) eco.newsLog.length = 20;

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
        if (entry.history.length > 10) entry.history.shift();

        const baseStock = item.category === 'seed' ? 40 : 16;
        entry.stock = Math.max(2, Math.round(entry.stock * 0.65 + baseStock * 0.35 + (Math.random() * 6 - 2)));
      }
    }
  }
}

export const economy = new EconomyEngine();
