import { GameData, state, getPlayerStats } from '../core/state.js';
import { refuge } from './refuge.js';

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
  { id: 'caza_reliquias', title: 'Fiebre de Reliquias', desc: 'Los eruditos pagan primas por trofeos de monstruos.', cat: 'monster', mult: 1.52, duration: 3 },
  { id: 'juegos_olimpicos', title: 'Juegos del Olimpo', desc: 'Peregrinos colman los puertos: suben alimentos y cultivos.', cat: 'crop', mult: 1.38, duration: 3 },
  { id: 'bloqueo_corsario', title: 'Corsarios en el Estrecho', desc: 'Rutas pesqueras en riesgo; el marisco alcanza máximos.', cat: 'fish', mult: 1.44, duration: 2 },
  { id: 'obras_templo', title: 'Obras del Partenón', desc: 'Los arquitectos compran toda la madera y piedra disponible.', cat: 'wood', mult: 1.36, duration: 3 },
  { id: 'flota_mercante', title: 'Caravana de Oriente', desc: 'Llegada masiva de bienes finos abarata el lujo temporalmente.', cat: 'luxury', mult: 0.76, duration: 2 }
];

export class EconomySystem {
  init() {
    if (!state.economy || !state.economy.markets) {
      state.economy = {
        cycleIndex: 0,
        cycleDaysLeft: 4,
        activeEpisode: null,
        pendingRumor: null,
        newsLog: ['Día 1: Comienzas desde cero en tu Isla Privada virgen. Recolecta madera y piedra a mano para fabricar tus primeras herramientas.'],
        markets: {}
      };
    }

    if (state.economy.pendingRumor === undefined) {
      state.economy.pendingRumor = null;
    }

    for (const isl of GameData.islands) {
      if (!state.economy.markets[isl.id]) state.economy.markets[isl.id] = {};
      for (const item of GameData.items) {
        if (!state.economy.markets[isl.id][item.id]) {
          state.economy.markets[isl.id][item.id] = this.createMarketEntry(isl, item);
        }
      }
    }
  }

  createMarketEntry(isl, item) {
    const localMod = isl?.marketModifiers?.[item.category] || 1.0;
    const startPrice = Math.max(2, Math.round(item.basePrice * localMod));
    const initialHist = [
      Math.max(2, Math.round(startPrice * (0.94 + Math.random() * 0.12))),
      Math.max(2, Math.round(startPrice * (0.95 + Math.random() * 0.10))),
      startPrice
    ];
    return {
      price: startPrice,
      prevPrice: initialHist[1],
      stock: item.category === 'seed' ? 40 : item.category === 'luxury' ? 5 : Math.floor(10 + Math.random() * 16),
      history: initialHist
    };
  }

  getCycle() {
    return CYCLES[state.economy?.cycleIndex] || CYCLES[0];
  }

  getRumor() {
    return state.economy?.pendingRumor || null;
  }

  isItemBuyable(itemId) {
    const item = GameData.itemMap[itemId];
    return Boolean(item && item.buyable !== false);
  }

  getMarketEntry(islandId, itemId) {
    if (!state.economy?.markets) this.init();
    if (!state.economy.markets[islandId]) state.economy.markets[islandId] = {};
    if (!state.economy.markets[islandId][itemId]) {
      const isl = GameData.islandMap[islandId];
      const item = GameData.itemMap[itemId] || { basePrice: 10, category: 'wood' };
      state.economy.markets[islandId][itemId] = this.createMarketEntry(isl, item);
    }
    return state.economy.markets[islandId][itemId];
  }

  getSellPrice(islandId, itemId) {
    const entry = this.getMarketEntry(islandId, itemId);
    const { tradeBonus = 1 } = getPlayerStats();
    return Math.max(1, Math.round(entry.price * 0.93 * tradeBonus));
  }

  getBuyPrice(islandId, itemId) {
    const entry = this.getMarketEntry(islandId, itemId);
    const rawBuy = Math.max(2, Math.round(entry.price * 1.10));
    const sellHere = this.getSellPrice(islandId, itemId);
    // Evita arbitraje infinito en el mismo puerto sin penalizar el tradeBonus al vender botín/rutas
    return Math.max(rawBuy, sellHere + 1);
  }

  getPriceDelta(islandId, itemId) {
    const entry = this.getMarketEntry(islandId, itemId);
    const prev = entry.prevPrice || entry.price;
    const diff = entry.price - prev;
    const pct = prev > 0 ? Math.round((diff / prev) * 100) : 0;
    return { diff, pct };
  }

  getBestIslandFor(itemId) {
    let best = null;
    let maxP = -1;
    for (const isl of GameData.islands) {
      if (isl.isRefuge) continue;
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
    if (!item || qty <= 0) return;

    const minP = Math.max(2, Math.round(item.basePrice * 0.40));
    const maxP = Math.max(minP + 4, Math.round(item.basePrice * 2.85));
    const depth = Math.max(12, entry.stock + qty);

    if (isBuying) {
      entry.stock = Math.max(0, entry.stock - qty);
      const impact = 1 + Math.min(0.16, (qty / depth) * 0.22);
      entry.price = Math.min(maxP, Math.max(minP, Math.round(entry.price * impact)));
    } else {
      entry.stock += qty;
      const impact = 1 - Math.min(0.16, (qty / depth) * 0.20);
      entry.price = Math.min(maxP, Math.max(minP, Math.round(entry.price * impact)));
    }
  }

  advanceDay() {
    state.day++;
    const eco = state.economy;

    // 1. Ciclo macroeconómico
    eco.cycleDaysLeft--;
    if (eco.cycleDaysLeft <= 0) {
      eco.cycleIndex = (eco.cycleIndex + 1 + Math.floor(Math.random() * 2)) % CYCLES.length;
      eco.cycleDaysLeft = 3 + Math.floor(Math.random() * 4);
      const c = this.getCycle();
      eco.newsLog.unshift(`Día ${state.day}: Nuevo ciclo económico — ${c.name}.`);
    }

    // 2. Episodios económicos y rumores anticipados
    if (eco.activeEpisode) {
      eco.activeEpisode.daysLeft--;
      if (eco.activeEpisode.daysLeft <= 0) {
        eco.newsLog.unshift(`Día ${state.day}: Concluyó "${eco.activeEpisode.title}".`);
        eco.activeEpisode = null;
      }
    } else if (eco.pendingRumor) {
      const ep = EPISODES.find((e) => e.id === eco.pendingRumor.id) || eco.pendingRumor;
      eco.activeEpisode = { ...ep, daysLeft: ep.duration };
      eco.pendingRumor = null;
      eco.newsLog.unshift(`Día ${state.day}: [Evento] ${ep.title} — ${ep.desc}`);
    } else if (Math.random() < 0.68) {
      const ep = EPISODES[Math.floor(Math.random() * EPISODES.length)];
      if (Math.random() < 0.5) {
        // Anuncia rumor un día antes para recompensar la planificación mercantil
        eco.pendingRumor = { id: ep.id, title: ep.title, cat: ep.cat, mult: ep.mult, duration: ep.duration, desc: ep.desc };
        eco.newsLog.unshift(`Día ${state.day}: [Rumor] Se anticipa "${ep.title}" para mañana.`);
      } else {
        eco.activeEpisode = { ...ep, daysLeft: ep.duration };
        eco.newsLog.unshift(`Día ${state.day}: [Evento] ${ep.title} — ${ep.desc}`);
      }
    }

    // 3. Ingresos pasivos y producción de talleres del jugador (sin desbordar capacidad)
    let passiveGold = 0;
    let producedCount = 0;

    for (const [islId, list] of Object.entries(state.constructions || {})) {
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
          const cap = 10 * lv;
          const totalStored = Object.values(c.storedLoot).reduce((s, v) => s + v, 0);
          let spaceLeft = Math.max(0, cap - totalStored);
          if (spaceLeft <= 0) continue;

          const trees = isl?.resources?.trees || [];
          const rocks = isl?.resources?.rocks || [];
          const treePick = (lv >= 2 && trees.length > 1 && Math.random() < 0.4) ? trees[1].item : (trees[0]?.item || 'roble');
          const rockPick = (lv >= 2 && rocks.length > 1 && Math.random() < 0.4) ? rocks[1].item : (rocks[0]?.item || 'piedra');

          const addTree = Math.min(lv, spaceLeft);
          if (addTree > 0) {
            c.storedLoot[treePick] = (c.storedLoot[treePick] || 0) + addTree;
            spaceLeft -= addTree;
            producedCount += addTree;
          }
          const addRock = Math.min(lv, spaceLeft);
          if (addRock > 0) {
            c.storedLoot[rockPick] = (c.storedLoot[rockPick] || 0) + addRock;
            producedCount += addRock;
          }
        }
      }
    }

    if (passiveGold > 0) {
      state.gold += passiveGold;
      state.stats.earnedGold += passiveGold;
      eco.newsLog.unshift(`Día ${state.day}: Tus bazares generaron +${passiveGold} dracmas de oro.`);
    }

    if (eco.newsLog.length > 26) eco.newsLog.length = 26;

    // 4. Recalcular precios y stock en cada puerto con correlación de cadena productiva
    const cycle = this.getCycle();
    const ep = eco.activeEpisode;

    for (const isl of GameData.islands) {
      for (const item of GameData.items) {
        const entry = this.getMarketEntry(isl.id, item.id);
        entry.prevPrice = entry.price;

        const localMod = isl.marketModifiers[item.category] || 1.0;
        let epMod = 1.0;
        if (ep) {
          if (ep.cat === item.category) {
            epMod = ep.mult;
          } else if (item.category === 'luxury' && (ep.cat === 'ore' || ep.cat === 'wood' || ep.cat === 'crop')) {
            // Efecto cadena productiva: encarecimiento de insumos empuja parcialmente el lujo
            epMod = 1 + (ep.mult - 1) * 0.35;
          }
        }

        const target = item.basePrice * localMod * cycle.mult * epMod;
        const noise = 1 + (Math.random() * 2 - 1) * (item.volatility || 0.15);
        const scarcity = entry.stock < 6 ? 1.12 : entry.stock > 30 ? 0.92 : 1.0;
        const minP = Math.max(2, Math.round(item.basePrice * 0.42));
        const maxP = Math.max(minP + 4, Math.round(item.basePrice * 2.6));
        const nextPrice = entry.price * 0.45 + target * 0.55 * noise * scarcity;

        entry.price = Math.min(maxP, Math.max(minP, Math.round(nextPrice)));
        entry.history.push(entry.price);
        if (entry.history.length > 12) entry.history.shift();

        const baseStock = item.category === 'seed' ? 40 : item.category === 'luxury' ? 6 : 16;
        const epStockMod = (ep && ep.cat === item.category && ep.mult > 1.2) ? 0.72 : 1.0;
        entry.stock = Math.max(
          2,
          Math.round((entry.stock * 0.62 + baseStock * 0.38) * epStockMod + (Math.random() * 5 - 2))
        );
      }
    }

    const smeltedCount = refuge.advanceFurnacesOnDay();
    return { passiveGold, producedCount, smeltedCount };
  }
}

export const economy = new EconomySystem();
