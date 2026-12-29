import {
  GameData,
  state,
  addXP,
  getRankTitle,
  saveGame,
  resetGame,
  exportSaveJSON,
  importSaveJSON
} from '../core/state.js';
import { economy } from '../systems/economy.js';
import { audio } from '../core/audio.js';
import { iconHTML } from './icons.js';

function getQuestProgress(q) {
  if (q.type === 'gather_item') return state.stats.gatheredByItem[q.item] || 0;
  if (q.type === 'gather_any') {
    return q.items.reduce((sum, id) => sum + (state.stats.gatheredByItem[id] || 0), 0);
  }
  if (q.type === 'gather_cat') return state.stats.gatheredByCat[q.category] || 0;
  if (q.type === 'visit') return state.visitedIslands.includes(q.island) ? 1 : 0;
  if (q.type === 'tool_level') return Math.max(...Object.values(state.tools));
  if (q.type === 'earned_gold') return state.stats.earnedGold || 0;
  if (q.type === 'kills') return state.stats.kills || 0;
  if (q.type === 'items_crafted') return state.stats.itemsCrafted || 0;
  if (q.type === 'buildings_built') return state.stats.buildingsBuilt || 0;
  return 0;
}

export function renderQuestsModal(ui, titleEl, bodyEl) {
  titleEl.textContent = 'Gremio de Misiones del Egeo';

  for (const q of GameData.quests) {
    const claimed = state.questsClaimed.includes(q.id);
    const prog = Math.min(q.target, getQuestProgress(q));
    const ready = !claimed && prog >= q.target;

    const card = document.createElement('div');
    card.className = `card ${ready ? 'highlight-card' : ''}`;
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${iconHTML(claimed ? 'sello_mercader' : ready ? 'gold_coin' : 'quest_scroll', 32)}</div>
        <div>
          <div class="card-title">${q.title}</div>
          <div class="card-sub">${q.desc}</div>
          <div class="card-sub">
            Progreso: <strong>${prog}/${q.target}</strong> · Recompensa:
            <span class="inline-price">${iconHTML('gold_coin', 14)} ${q.rewardGold}</span> + <strong>${q.rewardXP} XP</strong>
          </div>
        </div>
      </div>
      <div class="card-actions">
        ${
          claimed
            ? '<span class="tag tag-up">Completada</span>'
            : `<button class="btn btn-gold" data-claim="${q.id}" ${ready ? '' : 'disabled'}>Reclamar</button>`
        }
      </div>
    `;
    bodyEl.appendChild(card);
  }

  bodyEl.querySelectorAll('[data-claim]').forEach((b) => {
    b.onclick = () => {
      const q = GameData.quests.find((x) => x.id === b.dataset.claim);
      if (!q || state.questsClaimed.includes(q.id)) return;
      if (getQuestProgress(q) < q.target) return;
      state.questsClaimed.push(q.id);
      state.gold += q.rewardGold;
      if (addXP(q.rewardXP)) ui.toast(`¡Subiste a Nivel ${state.level}! +2 puntos de maestría.`);
      audio.playUpgrade();
      ui.toast(`Misión "${q.title}" completada: +${q.rewardGold} oro`);
      saveGame();
      ui.refreshHUD();
      ui.renderModal();
    };
  });
}

export function renderNewsModal(ui, titleEl, bodyEl) {
  titleEl.textContent = 'Crónica Económica y Guardado';

  const profile = document.createElement('div');
  profile.className = 'card highlight-card';
  profile.innerHTML = `
    <div class="card-info">
      <div class="card-ico">${iconHTML('hero_shield', 34)}</div>
      <div>
        <div class="card-title">${getRankTitle()} · Nivel ${state.level}</div>
        <div class="card-sub">Monstruos derrotados: <strong>${state.stats.kills || 0}</strong> · Obras construidas: <strong>${state.stats.buildingsBuilt || 0}</strong> · Crafteos: <strong>${state.stats.itemsCrafted || 0}</strong> · Ventas: <strong>${state.stats.earnedGold || 0}</strong></div>
      </div>
    </div>
    <div class="card-actions">
      <button class="btn btn-primary btn-sm" id="btn-export">Exportar JSON</button>
      <button class="btn btn-ghost btn-sm" id="btn-import">Importar</button>
      <button class="btn btn-danger btn-sm" id="btn-reset">Reiniciar</button>
    </div>
  `;
  bodyEl.appendChild(profile);

  const controlsHint = document.createElement('div');
  controlsHint.className = 'card';
  controlsHint.innerHTML = `
    <div class="card-sub">
      <strong>Controles físicos:</strong> Clic/toque para mover o interactuar · <strong>WASD / Joystick</strong> mover · <strong>Espacio / E</strong> atacar o interactuar · <strong>1</strong> Curar · <strong>2</strong> Torbellino · <strong>C</strong> Héroe · <strong>J</strong> Diario.
    </div>
  `;
  bodyEl.appendChild(controlsHint);

  for (const line of state.economy.newsLog) {
    const row = document.createElement('div');
    row.className = 'card';
    row.innerHTML = `<div class="card-sub" style="color:var(--text-warm)">${line}</div>`;
    bodyEl.appendChild(row);
  }

  document.getElementById('btn-export').onclick = () => {
    const data = exportSaveJSON();
    navigator.clipboard?.writeText(data);
    ui.toast('Partida copiada al portapapeles (JSON)');
  };

  document.getElementById('btn-import').onclick = () => {
    const raw = prompt('Pega aquí el JSON de tu partida:');
    if (!raw) return;
    try {
      importSaveJSON(raw);
      economy.init();
      ui.world.loadIsland(state.currentIslandId);
      ui.refreshHUD();
      ui.closeModal();
      ui.toast('Partida importada con éxito');
    } catch {
      ui.toast('JSON inválido');
    }
  };

  document.getElementById('btn-reset').onclick = () => {
    if (!confirm('¿Reiniciar toda la aventura desde cero en tu Isla Privada virgen?')) return;
    resetGame();
    economy.init();
    ui.world.loadIsland(state.currentIslandId);
    ui.refreshHUD();
    ui.closeModal();
    ui.toast('Nueva aventura iniciada desde cero en tu Isla Privada.');
  };
}

// Diario personal (solo lectura: misiones activas sin reclamar a distancia + crónica + guardado)
export function renderDiaryModal(ui, titleEl, tabsEl, bodyEl) {
  titleEl.textContent = 'Diario de Viaje y Crónica';

  if (!ui.diaryTab) ui.diaryTab = 'quests';
  const tabs = [
    { id: 'quests', label: 'Misiones Activas', iconKey: 'quest_scroll' },
    { id: 'news', label: 'Crónica y Guardado', iconKey: 'chronicle' }
  ];
  for (const t of tabs) {
    const b = document.createElement('button');
    b.className = `tab-btn ${ui.diaryTab === t.id ? 'active' : ''}`;
    b.innerHTML = `${iconHTML(t.iconKey, 16)} <span>${t.label}</span>`;
    b.onclick = () => {
      ui.diaryTab = t.id;
      ui.renderModal();
    };
    tabsEl.appendChild(b);
  }

  if (ui.diaryTab === 'news') {
    renderNewsModal(ui, titleEl, bodyEl);
    return;
  }

  const hint = document.createElement('div');
  hint.className = 'card highlight-card';
  hint.innerHTML = `
    <div>
      <div class="card-title">Registro de Contratos (Solo lectura)</div>
      <div class="card-sub">Para cobrar tus recompensas completadas, acércate físicamente a <strong>Escriba Helena</strong> en el Templo del Gremio de Ciudad Safety.</div>
    </div>
  `;
  bodyEl.appendChild(hint);

  for (const q of GameData.quests) {
    const claimed = state.questsClaimed.includes(q.id);
    const prog = Math.min(q.target, getQuestProgress(q));
    const ready = !claimed && prog >= q.target;

    const card = document.createElement('div');
    card.className = `card ${ready ? 'highlight-card' : ''}`;
    card.innerHTML = `
      <div class="card-info">
        <div class="card-ico">${iconHTML(claimed ? 'sello_mercader' : ready ? 'gold_coin' : 'quest_scroll', 32)}</div>
        <div>
          <div class="card-title">${q.title}</div>
          <div class="card-sub">${q.desc}</div>
          <div class="card-sub">Progreso: <strong>${prog}/${q.target}</strong> · Recompensa: <span class="inline-price">${iconHTML('gold_coin', 14)} ${q.rewardGold}</span> + <strong>${q.rewardXP} XP</strong></div>
        </div>
      </div>
      <div class="card-actions">
        ${claimed
          ? '<span class="tag tag-up">Completada</span>'
          : ready
            ? '<span class="tag tag-gold">Cobrar en Safety</span>'
            : '<span class="tag tag-aegean">En curso</span>'}
      </div>
    `;
    bodyEl.appendChild(card);
  }
}
