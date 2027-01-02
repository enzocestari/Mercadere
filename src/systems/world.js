// ============================================================================
// Mercadere — Motor de Mundo, Recolección, Cuevas y Baúl Admin (v4.0)
// ============================================================================
import { CONFIG } from '../config/constants.js';
import {
  GameData,
  state,
  FIXED_DAYLIGHT_TIME,
  getPlayerStats,
  getIslandConstructions,
  getAdminChestCount,
  addItem,
  removeItem,
  recordGathered,
  addXP,
  saveGame,
  enterIslandCave,
  exitIslandCave
} from '../core/state.js';
import {
  isPlantingAllowedOnIsland,
  getZoneAtPosition,
  getIslandAdminChest
} from '../data/islands.js';
import { bus } from '../core/eventBus.js';
import { audio } from '../core/audio.js';
import { combat } from './combat.js';
import { building } from './building.js';
import { refuge } from './refuge.js';
import { worldLoot } from './loot.js';
import { getActiveSkillBuffs } from './skills.js';
import { HERO_ANIM_CONFIG } from '../render/modelLoader.js';
import { isPointInsideIsland } from '../render/textures.js';

const MAX_PARTICLES = 160;
const LOCO_DEADZONE = 0.06;
const LOCO_WALK_THRESHOLD = 0.52;
const BARE_HAND_ITEMS = new Set(['roble', 'piedra']);

const NODE_CHARGES_BY_TIER = Object.freeze({
  1: Object.freeze({ charges: 10, scale: 1.0, treeR: 18, rockR: 19 }),
  2: Object.freeze({ charges: 15, scale: 1.15, treeR: 20, rockR: 22 }),
  3: Object.freeze({ charges: 20, scale: 1.29, treeR: 22, rockR: 25 }),
  4: Object.freeze({ charges: 25, scale: 1.42, treeR: 24, rockR: 26 })
});

const GATHER_DURATION_TABLE = Object.freeze({
  1: Object.freeze({ 1: 11.5, 2: 21.5 }),
  2: Object.freeze({ 1: 8.5, 2: 12.0, 3: 21.0 }),
  3: Object.freeze({ 1: 5.5, 2: 8.0, 3: 11.5, 4: 20.0 }),
  4: Object.freeze({ 1: 3.5, 2: 5.5, 3: 8.0, 4: 11.5 }),
  5: Object.freeze({ 1: 3.2, 2: 5.2, 3: 7.5, 4: 10.8 }),
  6: Object.freeze({ 1: 3.0, 2: 4.8, 3: 7.0, 4: 10.0 })
});

const NPC_ICON_MAP = Object.freeze({
  market: 'market_scales',
  craft: 'craft_anvil',
  alchemy: 'pocion_ambrosia',
  quests: 'quest_scroll',
  refuge: 'refuge_house',
  safety: 'sail_ship',
  map: 'sail_ship'
});

const NPC_LABEL_MAP = Object.freeze({
  market: 'Mercado',
  craft: 'Herrero',
  alchemy: 'Alquimia',
  quests: 'Gremio',
  refuge: 'Refugio',
  safety: 'Safety',
  map: 'Viajar'
});

const BUILDING_ICON_MAP = Object.freeze({
  market: 'market_scales',
  craft: 'craft_anvil',
  alchemy: 'pocion_ambrosia',
  guild: 'quest_scroll',
  dock: 'sail_ship',
  admin_chest: 'storage_chest'
});

const BUILDING_MODAL_MAP = Object.freeze({
  market: 'market',
  craft: 'blacksmith',
  alchemy: 'alchemy',
  guild: 'quests',
  dock: 'map',
  admin_chest: 'admin_chest'
});

const STATION_SHORT_LABELS = Object.freeze({
  campfire: 'Hoguera',
  stone_cottage: 'Casa',
  refuge_house: 'Refugio',
  healing_shrine: 'Templo',
  alchemy_tower: 'Torre',
  private_shipyard: 'Muelle',
  treasure_vault: 'Bóveda',
  hephaestus_anvil: 'Yunque',
  bronze_brazier: 'Brasero',
  market_stall: 'Puesto',
  stone_warehouse: 'Almacén',
  artisan_forge: 'Forja',
  watchtower: 'Torre'
});

const ZONE_COLORS = Object.freeze({
  boss: '#f87171',
  elite: '#f5c85b',
  mining_cave: '#7dd3fc',
  logging: '#86efac',
  fishing: '#67e8f9',
  farming: '#fdba74',
  planting: '#a3e635',
  admin_chest: '#f8ca54'
});

/**
 * Calcula elegibilidad, tiempo continuo por unidad y costo energético
 * según el nivel del nodo y el nivel de herramienta poseída.
 */
export function getGatherProfile(node, ownedToolLevel = 0) {
  if (!node) {
    return {
      allowed: false,
      bareHand: false,
      penalized: false,
      duration: 0,
      energyCost: 0,
      toolLevel: 0,
      reason: ''
    };
  }
  const isTree = node.kind === 'tree';
  const toolName = isTree ? 'Hacha' : 'Pico';
  const tier = Math.max(1, Math.min(4, Number(node.tier) || 1));
  const toolLv = Math.max(0, Math.floor(Number(ownedToolLevel) || 0));

  if (toolLv <= 0) {
    if (!BARE_HAND_ITEMS.has(node.item)) {
      return {
        allowed: false,
        bareHand: true,
        penalized: false,
        duration: 0,
        energyCost: CONFIG.PLAYER.GATHER_ENERGY_HAND,
        toolLevel: 0,
        reason: isTree ? 'Requiere Hacha Primitiva (Nv.1)' : 'Requiere Pico Primitivo (Nv.1)'
      };
    }
    return {
      allowed: true,
      bareHand: true,
      penalized: false,
      duration: 16.0,
      energyCost: CONFIG.PLAYER.GATHER_ENERGY_HAND,
      toolLevel: 0,
      reason: ''
    };
  }

  const diff = tier - toolLv;
  if (diff >= 2) {
    return {
      allowed: false,
      bareHand: false,
      penalized: false,
      duration: 0,
      energyCost: CONFIG.PLAYER.GATHER_ENERGY_TOOL,
      toolLevel: toolLv,
      reason: `Requiere ${toolName} Nv.${tier - 1}+ (Herrero)`
    };
  }

  const row = GATHER_DURATION_TABLE[Math.min(6, toolLv)] || GATHER_DURATION_TABLE[4];
  const duration = row[tier] || 12.0;

  return {
    allowed: true,
    bareHand: false,
    penalized: diff === 1,
    duration,
    energyCost: CONFIG.PLAYER.GATHER_ENERGY_TOOL,
    toolLevel: toolLv,
    reason: ''
  };
}

function emitBus(event, payload) {
  const b = bus || globalThis.bus;
  if (b && typeof b.emit === 'function') {
    b.emit(event, payload);
  }
}

function buildCaveMapDescriptor(surfaceIsland) {
  const cave = surfaceIsland?.cave;
  if (!cave || !cave.interior) return null;

  const interior = cave.interior;
  const pal = interior.palette || {};

  return {
    id: cave.id,
    parentIslandId: surfaceIsland.id,
    isCave: true,
    isSafeZone: false,
    isRefuge: false,
    canBuild: false,
    canPlant: false,
    name: cave.name,
    subtitle: `Cueva de Minería · ${surfaceIsland.name}`,
    tier: surfaceIsland.tier || 1,
    biome: 'cave',
    size: { w: interior.size.w, h: interior.size.h },
    townCenter: { x: interior.spawn.x, y: interior.spawn.y },
    spawn: { x: interior.spawn.x, y: interior.spawn.y },
    exit: { ...interior.exit },
    cave: null,
    adminChest: null,
    zones: [],
    buildings: [],
    ruins: [],
    npcs: [],
    farmPlots: [],
    palette: {
      waterDeep: '#0c0b10',
      waterShallow: '#16141c',
      sand: pal.floorAlt || '#36302c',
      sandWet: '#24201e',
      cliff: pal.wall || '#191716',
      grass: pal.floor || '#2c2725',
      grassLight: pal.floorAlt || '#3b3531',
      grassDark: '#1e1b1a',
      dirt: '#443b34',
      cobble: '#4e4741',
      cobbleDark: '#332e2a',
      crystal: pal.crystal || '#38bdf8',
      ambient: pal.ambient || '#475569',
      torch: pal.torch || '#ff9436'
    },
    resources: {
      trees: [],
      rocks: (interior.rocks || []).map((r) => ({ ...r })),
      fish: []
    },
    enemySpawns: (interior.enemySpawns || []).map((e) => ({ ...e }))
  };
}

function getBuildingAnchor(b) {
  const cx = b.x + b.w * 0.5;
  if (b.type === 'admin_chest') return { cx, cy: b.y + b.h * 0.5 };
  if (b.type === 'dock') return { cx, cy: b.y + 52 };
  return { cx, cy: b.y + b.h };
}

export class WorldSystem {
  constructor(renderer) {
    this.renderer = renderer;
    this.island = null;
    this.surfaceIsland = null;
    this.isInCave = false;
    this.currentZoneId = null;
    this.nodes = [];
    this.particles = [];
    this.ambientMotes = [];
    this.floatingTexts = [];
    this.slashEffects = [];
    this.nearestTarget = null;
    this.nearestNode = null;
    this.selectedNode = null;
    this.moveTarget = null;
    this.hitStopTimer = 0;
    this.gatherSession = null;
    this._gatherSeq = 0;
    this._lastToolWarnAt = 0;

    this.player = {
      x: 800,
      y: 635,
      vx: 0,
      vy: 0,
      moveVx: 0,
      moveVy: 0,
      currentSpeed: 0,
      moveMagnitude: 0,
      locoMode: 'idle',
      angle: Math.PI / 2,
      facing: 1,
      moving: false,
      walkCycle: 0,
      swingTimer: 0,
      swingDuration: CONFIG.PLAYER.MELEE_SWING_DURATION,
      swingSeq: 0,
      swingType: 'mace',
      swingKind: null,
      swingAnim: null,
      swingIcon: '⚔️',
      comboStep: 0,
      skillAnimName: null,
      skillAnimTimer: 0,
      skillAnimSeq: 0,
      blockAnimTimer: 0,
      blockAnimSeq: 0,
      hitFlash: 0,
      invulnTimer: 0
    };
  }

  triggerHitStop(seconds = 0.028) {
    this.hitStopTimer = Math.max(this.hitStopTimer, seconds);
  }

  resetTransientState(spawnX, spawnY) {
    this.player.x = spawnX;
    this.player.y = spawnY;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.moveVx = 0;
    this.player.moveVy = 0;
    this.player.currentSpeed = 0;
    this.player.moveMagnitude = 0;
    this.player.locoMode = 'idle';
    this.player.moving = false;
    this.player.swingTimer = 0;
    this.player.swingKind = null;
    this.player.swingAnim = null;
    this.player.comboStep = 0;
    this.player.skillAnimTimer = 0;
    this.player.skillAnimName = null;
    this.player.blockAnimTimer = 0;
    this.player.invulnTimer = 0;
    this.gatherSession = null;
    this.nearestNode = null;
    this.selectedNode = null;
    this.currentZoneId = null;
    this.clearMoveTarget();
    this.particles.length = 0;
    this.floatingTexts.length = 0;
    this.slashEffects.length = 0;
    worldLoot.clear();
  }

  loadIsland(islandId, options = {}) {
    const isl = GameData.islandMap[islandId] || GameData.islands[0];
    this.surfaceIsland = isl;
    state.currentIslandId = isl.id;
    state.timeOfDay = FIXED_DAYLIGHT_TIME;

    if (!state.visitedIslands.includes(isl.id)) {
      state.visitedIslands.push(isl.id);
    }

    if (options.forceSurface || (state.inCave && state.caveIslandId !== isl.id)) {
      state.inCave = false;
      state.caveIslandId = null;
      state.caveReturnPos = null;
    }

    if (!options.forceSurface && state.inCave && state.caveIslandId === isl.id && isl.cave) {
      this.activateCaveMap(isl);
      return;
    }

    this.isInCave = false;
    this.island = isl;

    const spawnX = options.spawnPos?.x ?? isl.spawn.x;
    const spawnY = options.spawnPos?.y ?? isl.spawn.y;
    this.resetTransientState(spawnX, spawnY);

    this.generateNodes(isl);
    this.generateAmbientMotes(isl);
    combat.spawnIslandEnemies(isl);
    this.renderer.prepareIsland(isl);
    this.renderer.snapCameraTo(this.player.x, this.player.y);
    saveGame();
    emitBus('state_changed');
  }

  activateCaveMap(surfaceIsl) {
    const caveMap = buildCaveMapDescriptor(surfaceIsl);
    if (!caveMap) return false;

    if (building.isBuildMode() && typeof building.cancelBuildMode === 'function') {
      building.cancelBuildMode();
    }

    this.surfaceIsland = surfaceIsl;
    this.island = caveMap;
    this.isInCave = true;

    this.resetTransientState(caveMap.spawn.x, caveMap.spawn.y);
    this.generateNodes(caveMap);
    this.generateAmbientMotes(caveMap);
    combat.spawnIslandEnemies(caveMap);
    this.renderer.prepareIsland(caveMap);
    this.renderer.snapCameraTo(this.player.x, this.player.y);
    this.addFloatingText(this.player.x, this.player.y - 46, caveMap.name, '#7dd3fc');
    emitBus('state_changed');
    return true;
  }

  enterCave() {
    if (this.isInCave || !this.surfaceIsland?.cave) return false;
    const entrance = this.surfaceIsland.cave.entrance;
    const returnPos = {
      x: entrance.x,
      y: Math.min(this.surfaceIsland.size.h - 210, entrance.y + 104)
    };
    const entered = enterIslandCave(returnPos, this.surfaceIsland.id);
    if (!entered) return false;

    audio.playPlant();
    return this.activateCaveMap(this.surfaceIsland);
  }

  exitCave() {
    if (!this.isInCave || !this.surfaceIsland) return false;
    const returnPos = exitIslandCave();
    audio.playPlant();
    this.loadIsland(this.surfaceIsland.id, {
      forceSurface: true,
      spawnPos: returnPos || this.surfaceIsland.spawn
    });
    return true;
  }

  generateAmbientMotes(isl) {
    this.ambientMotes = [];
    const areaFactor = (isl.size.w * isl.size.h) / (1600 * 1180);
    const count = Math.max(26, Math.min(72, Math.round(30 * Math.sqrt(areaFactor))));
    for (let i = 0; i < count; i++) {
      this.ambientMotes.push({
        x: 160 + Math.random() * Math.max(200, isl.size.w - 320),
        y: 160 + Math.random() * Math.max(200, isl.size.h - 320),
        phase: Math.random() * Math.PI * 2,
        speed: 8 + Math.random() * 14,
        size: 1.5 + Math.random() * 2.2
      });
    }
  }

  generateNodes(isl) {
    this.nodes = [];
    let seed = isl.id.split('').reduce((a, c) => a + c.charCodeAt(0) * 13, 17);
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const zoneMap = new Map();
    for (const z of isl.zones || []) {
      zoneMap.set(z.id, z);
    }

    const placeNode = (kind, itemId, zoneId = null) => {
      const item = GameData.itemMap[itemId];
      const zone = zoneId ? zoneMap.get(zoneId) : null;
      const nodeTier = Math.max(1, Math.min(4, item ? item.tier : 1));
      const spec = NODE_CHARGES_BY_TIER[nodeTier] || NODE_CHARGES_BY_TIER[1];
      const isRichVein = nodeTier >= 4 && rand() < 0.28;
      const maxCharges = isRichVein ? 30 : spec.charges;
      const visualScale = isRichVein ? 1.54 : spec.scale;
      const baseRadius = kind === 'tree' ? spec.treeR : spec.rockR;

      for (let tries = 0; tries < 75; tries++) {
        let x;
        let y;

        if (zone && tries < 55) {
          const angle = rand() * Math.PI * 2;
          const dist = Math.sqrt(rand()) * Math.max(90, zone.radius - 28);
          x = zone.x + Math.cos(angle) * dist;
          y = zone.y + Math.sin(angle) * dist;
        } else if (isl.isCave) {
          x = 170 + rand() * Math.max(200, isl.size.w - 340);
          y = 170 + rand() * Math.max(200, isl.size.h - 390);
        } else {
          x = 220 + rand() * Math.max(200, isl.size.w - 440);
          y = 220 + rand() * Math.max(200, isl.size.h - 440);
        }

        if (this.isBlockedForSpawn(x, y, isl)) continue;

        this.nodes.push({
          kind,
          item: itemId,
          tier: nodeTier,
          x,
          y,
          radius: isRichVein ? baseRadius + 2 : baseRadius,
          visualScale,
          isRichVein,
          variant: Math.floor(rand() * 3),
          charges: maxCharges,
          maxCharges,
          hp: maxCharges,
          maxHp: maxCharges,
          hitFlash: 0,
          depleted: false,
          respawnTimer: 0
        });
        return;
      }
    };

    for (const t of isl.resources?.trees || []) {
      for (let i = 0; i < t.count; i++) placeNode('tree', t.item, t.zoneId || null);
    }
    for (const r of isl.resources?.rocks || []) {
      for (let i = 0; i < r.count; i++) placeNode('rock', r.item, r.zoneId || null);
    }
  }

  isBlockedForSpawn(x, y, isl) {
    if (isl.isCave) {
      const margin = 135;
      if (x < margin || x > isl.size.w - margin || y < margin || y > isl.size.h - margin) return true;
      if (isl.spawn && Math.hypot(x - isl.spawn.x, y - isl.spawn.y) < 130) return true;
      if (isl.exit && Math.hypot(x - isl.exit.x, y - isl.exit.y) < 145) return true;
    } else {
      if (!isPointInsideIsland(x, y, isl, 185)) return true;

      if (isl.isSafeZone) {
        const tc = isl.townCenter || { x: isl.size.w / 2, y: isl.size.h / 2 };
        if (Math.hypot(x - tc.x, y - tc.y) < 300) return true;
      }

      if (isl.spawn && Math.hypot(x - isl.spawn.x, y - isl.spawn.y) < 160) return true;

      const adminChest = getIslandAdminChest(isl);
      if (adminChest && Math.hypot(x - adminChest.x, y - adminChest.y) < 115) return true;

      for (const b of isl.buildings || []) {
        const cx = b.x + b.w * 0.5;
        const cy = b.y + b.h * 0.5;
        const clearance = Math.max(b.w, b.h) * 0.65 + 48;
        if (Math.hypot(x - cx, y - cy) < clearance) return true;
      }

      if (isl.cave?.entrance) {
        if (Math.hypot(x - isl.cave.entrance.x, y - isl.cave.entrance.y) < 125) return true;
      }

      for (const z of isl.zones || []) {
        if (
          (z.type === 'boss' || z.type === 'elite') &&
          Math.hypot(x - z.x, y - z.y) < Math.min(220, z.radius * 0.72)
        ) {
          return true;
        }
      }
    }

    for (const npc of isl.npcs || []) {
      if (Math.hypot(x - npc.x, y - npc.y) < 92) return true;
    }
    for (const fp of isl.farmPlots || []) {
      if (Math.hypot(x - fp.x, y - fp.y) < 80) return true;
    }
    for (const r of isl.ruins || []) {
      if (Math.hypot(x - r.x, y - r.y) < 98) return true;
    }
    for (const sp of isl.resources?.fish || []) {
      if (Math.hypot(x - sp.x, y - sp.y) < 95) return true;
    }
    for (const c of getIslandConstructions(isl.id)) {
      if (Math.hypot(x - c.x, y - c.y) < 88) return true;
    }
    for (const n of this.nodes) {
      if (Math.hypot(n.x - x, n.y - y) < 76) return true;
    }
    return false;
  }

  setLootTarget(lootEnt) {
    if (!lootEnt) return;
    const dist = Math.hypot(lootEnt.x - this.player.x, lootEnt.y - this.player.y);
    if (dist <= 68) {
      worldLoot.pickupByUid(lootEnt.uid, this);
      this.clearMoveTarget();
      return;
    }
    this.moveTarget = {
      x: lootEnt.x,
      y: lootEnt.y,
      ripple: 0.85,
      enemyRef: null,
      npcRef: null,
      buildingRef: null,
      constructionRef: null,
      cavePortal: null,
      lootRef: lootEnt
    };
  }

  getNodeInteractRange(node) {
    return CONFIG.PLAYER.INTERACT_NODE_RANGE + (node?.radius || 18);
  }

  findNodeAtPoint(worldX, worldY, pad = 26) {
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.depleted || (n.charges || 0) <= 0) continue;
      const hitR = (n.radius || 20) + pad;
      const d = Math.hypot(worldX - n.x, worldY - n.y);
      if (d <= hitR && d < bestDist) {
        bestDist = d;
        best = n;
      }
    }
    return best;
  }

  getActiveOrNearbyNode() {
    if (this.gatherSession?.active && this.gatherSession.node && !this.gatherSession.node.depleted) {
      return this.gatherSession.node;
    }
    if (this.nearestNode && !this.nearestNode.depleted) return this.nearestNode;
    if (this.selectedNode && !this.selectedNode.depleted) return this.selectedNode;
    return null;
  }

  setMoveTarget(worldX, worldY) {
    if (!this.island) return;

    const tappedLoot = worldLoot.findNearestLoot(worldX, worldY, 64);
    if (tappedLoot) {
      this.selectedNode = null;
      this.setLootTarget(tappedLoot);
      return;
    }

    const tappedEnemy = combat.findNearestEnemy(worldX, worldY, 48);
    if (tappedEnemy) {
      this.selectedNode = null;
      combat.setActiveTarget(tappedEnemy);
      const dist = Math.hypot(tappedEnemy.x - this.player.x, tappedEnemy.y - this.player.y);
      if (dist <= CONFIG.PLAYER.MELEE_RANGE + tappedEnemy.radius) {
        combat.performMeleeAttack(this, tappedEnemy);
        this.clearMoveTarget();
        return;
      }
      this.moveTarget = {
        x: tappedEnemy.x,
        y: tappedEnemy.y,
        ripple: 1.0,
        enemyRef: tappedEnemy
      };
      return;
    }

    if (!this.isInCave && this.island.cave?.entrance) {
      const ent = this.island.cave.entrance;
      if (Math.hypot(worldX - ent.x, worldY - ent.y) <= (ent.radius || 80)) {
        this.selectedNode = null;
        if (Math.hypot(ent.x - this.player.x, ent.y - this.player.y) <= (ent.radius || 80) + 28) {
          this.enterCave();
          this.clearMoveTarget();
          return;
        }
        this.moveTarget = { x: ent.x, y: ent.y, ripple: 1.0, cavePortal: 'enter' };
        return;
      }
    } else if (this.isInCave && this.island.exit) {
      const ex = this.island.exit;
      if (Math.hypot(worldX - ex.x, worldY - ex.y) <= (ex.radius || 74)) {
        this.selectedNode = null;
        if (Math.hypot(ex.x - this.player.x, ex.y - this.player.y) <= (ex.radius || 74) + 28) {
          this.exitCave();
          this.clearMoveTarget();
          return;
        }
        this.moveTarget = { x: ex.x, y: ex.y, ripple: 1.0, cavePortal: 'exit' };
        return;
      }
    }

    for (const npc of this.island.npcs || []) {
      if (Math.hypot(worldX - npc.x, worldY - npc.y) <= 44) {
        this.selectedNode = null;
        if (Math.hypot(npc.x - this.player.x, npc.y - this.player.y) <= 84) {
          this.interactWithNpc(npc);
          this.clearMoveTarget();
          return;
        }
        this.moveTarget = { x: npc.x, y: npc.y, ripple: 1.0, npcRef: npc };
        return;
      }
    }

    // Toque directo en edificios fijos de la isla (incluido el Baúl Admin)
    if (!this.isInCave) {
      for (const b of this.island.buildings || []) {
        const hitPad = b.type === 'admin_chest' ? 18 : 10;
        const inBox =
          worldX >= b.x - hitPad &&
          worldX <= b.x + b.w + hitPad &&
          worldY >= b.y - hitPad &&
          worldY <= b.y + b.h + hitPad;
        if (!inBox) continue;

        this.selectedNode = null;
        const { cx, cy } = getBuildingAnchor(b);
        const interactR = b.type === 'admin_chest' ? 96 : CONFIG.PLAYER.INTERACT_BUILDING_RANGE;
        if (Math.hypot(cx - this.player.x, cy - this.player.y) <= interactR) {
          this.interactWithBuilding(b);
          this.clearMoveTarget();
          return;
        }
        this.moveTarget = { x: cx, y: cy, ripple: 1.0, buildingRef: b };
        return;
      }

      for (const c of getIslandConstructions(this.island.id)) {
        const def = GameData.buildingMap[c.type];
        if (!def || def.isFarmPlot) continue;
        const hitR = Math.max(36, Math.max(def.w, def.h) * 0.55);
        if (Math.hypot(worldX - c.x, worldY - c.y) <= hitR) {
          this.selectedNode = null;
          const interactR = Math.max(82, Math.max(def.w, def.h) * 0.65 + 48);
          if (Math.hypot(c.x - this.player.x, c.y - this.player.y) <= interactR) {
            this.interactWithConstruction(c);
            this.clearMoveTarget();
            return;
          }
          this.moveTarget = { x: c.x, y: c.y, ripple: 1.0, constructionRef: c };
          return;
        }
      }
    }

    const tappedNode = this.findNodeAtPoint(worldX, worldY, 26);
    if (tappedNode) {
      this.selectedNode = tappedNode;
      const dist = Math.hypot(tappedNode.x - this.player.x, tappedNode.y - this.player.y);
      if (dist <= this.getNodeInteractRange(tappedNode)) {
        this.clearMoveTarget();
        this.startGather(tappedNode, false);
        emitBus('state_changed');
        return;
      }
      this.moveTarget = {
        x: tappedNode.x,
        y: tappedNode.y,
        ripple: 1.0,
        nodeRef: tappedNode,
        autoGather: false
      };
      emitBus('state_changed');
      return;
    }

    this.selectedNode = null;
    const pad = this.isInCave ? 120 : 155;
    this.moveTarget = {
      x: Math.max(pad, Math.min(this.island.size.w - pad, worldX)),
      y: Math.max(pad, Math.min(this.island.size.h - pad, worldY)),
      ripple: 1.0,
      enemyRef: null,
      npcRef: null,
      buildingRef: null,
      constructionRef: null,
      nodeRef: null,
      cavePortal: null,
      lootRef: null
    };
  }

  clearMoveTarget() {
    this.moveTarget = null;
  }

  interactWithBuilding(b) {
    if (!b) return;
    audio.playPlant();
    if (b.action === 'safety') {
      emitBus('travel_instant', 'isla_verde');
      return;
    }
    if (b.action === 'admin_chest' || b.type === 'admin_chest') {
      emitBus('open_modal', 'admin_chest');
      return;
    }
    emitBus('open_modal', BUILDING_MODAL_MAP[b.type] || 'market');
  }

  interactWithConstruction(c) {
    if (!c || !this.island || this.isInCave) return;
    const def = GameData.buildingMap[c.type];
    if (!def) return;
    audio.playPlant();
    if (c.type === 'furnace') {
      emitBus('open_modal', { type: 'furnace', uid: c.uid, islandId: this.island.id });
    } else if (c.type === 'storage_chest') {
      emitBus('open_modal', { type: 'chest', uid: c.uid, islandId: this.island.id });
    } else if (c.type === 'workbench') {
      emitBus('open_modal', { type: 'craft', uid: c.uid, islandId: this.island.id });
    } else if (c.type === 'build_table') {
      emitBus('open_modal', { type: 'build', uid: c.uid, islandId: this.island.id });
    } else if (def.dailyYield) {
      building.collectProduction(this, c);
    } else {
      emitBus('open_modal', { type: 'station', uid: c.uid, islandId: this.island.id });
    }
  }

  interactWithNpc(npc) {
    if (!npc) return;
    audio.playPlant();
    if (npc.role === 'refuge') {
      emitBus('travel_instant', 'isla_refugio');
    } else if (npc.role === 'safety') {
      emitBus('travel_instant', 'isla_verde');
    } else if (npc.role === 'alchemy') {
      emitBus('open_modal', 'alchemy');
    } else if (npc.role === 'map') {
      emitBus('open_modal', 'map');
    } else if (npc.role === 'quests') {
      emitBus('open_modal', 'quests');
    } else if (npc.role === 'craft') {
      emitBus('open_modal', 'blacksmith');
    } else {
      emitBus('open_modal', 'market');
    }
  }

  updateZoneIndicator() {
    if (!this.island || this.isInCave || !Array.isArray(this.island.zones) || this.island.zones.length === 0) {
      return;
    }
    const zone = getZoneAtPosition(this.island, this.player.x, this.player.y);
    const nextId = zone ? zone.id : null;
    if (nextId !== this.currentZoneId) {
      this.currentZoneId = nextId;
      emitBus('zone_changed', { islandId: this.island.id, zone });
      if (zone && zone.type !== 'safe_shore') {
        const label =
          zone.type === 'admin_chest'
            ? (() => {
                const pending = getAdminChestCount();
                return pending > 0 ? `Baúl Admin (${pending})` : zone.name;
              })()
            : zone.name;
        this.addFloatingText(this.player.x, this.player.y - 54, label, ZONE_COLORS[zone.type] || '#f8fafc');
      }
    }
  }

  update(rawDt, input, paused = false) {
    const dt = Math.min(0.1, Math.max(0, Number(rawDt) || 0));
    state.timeOfDay = FIXED_DAYLIGHT_TIME;

    if (!paused && this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    const p = this.player;
    const stats = getPlayerStats();

    if (p.swingTimer > 0) p.swingTimer = Math.max(0, p.swingTimer - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);

    if (!paused && this.island) {
      if (this.gatherSession?.active) {
        p.vx = 0;
        p.vy = 0;
      } else if (Math.abs(p.vx) > 4 || Math.abs(p.vy) > 4) {
        const kx = p.x + p.vx * dt;
        const ky = p.y + p.vy * dt;
        if (!this.collidesPoint(kx, p.y)) p.x = kx;
        if (!this.collidesPoint(p.x, ky)) p.y = ky;
        const fric = Math.exp(-12 * dt);
        p.vx *= fric;
        p.vy *= fric;
      } else {
        p.vx = 0;
        p.vy = 0;
      }

      let dirX = 0;
      let dirY = 0;
      let desiredMag = 0;

      if (input.manual) {
        this.clearMoveTarget();
        const rawMag =
          input.magnitude !== undefined ? input.magnitude : Math.min(1, Math.hypot(input.x, input.y));
        if (rawMag >= LOCO_DEADZONE) {
          if (this.gatherSession?.active) this.cancelGather('moved');
          const len = Math.hypot(input.x, input.y) || 1;
          dirX = input.x / len;
          dirY = input.y / len;
          desiredMag = Math.min(1, rawMag);
        }
      } else if (this.moveTarget) {
        if (this.gatherSession?.active) this.cancelGather('moved');
        if (this.moveTarget.enemyRef) {
          if (this.moveTarget.enemyRef.dead) {
            this.clearMoveTarget();
          } else {
            this.moveTarget.x = this.moveTarget.enemyRef.x;
            this.moveTarget.y = this.moveTarget.enemyRef.y;
          }
        } else if (this.moveTarget.lootRef) {
          const liveLoot = worldLoot.items.find((l) => l.uid === this.moveTarget.lootRef.uid);
          if (!liveLoot) {
            this.clearMoveTarget();
          } else {
            this.moveTarget.x = liveLoot.x;
            this.moveTarget.y = liveLoot.y;
          }
        } else if (this.moveTarget.nodeRef) {
          if (this.moveTarget.nodeRef.depleted || (this.moveTarget.nodeRef.charges || 0) <= 0) {
            this.clearMoveTarget();
          }
        }

        if (this.moveTarget) {
          const dx = this.moveTarget.x - p.x;
          const dy = this.moveTarget.y - p.y;
          const dist = Math.hypot(dx, dy);
          let stopDist = 12;

          if (this.moveTarget.enemyRef) {
            stopDist = CONFIG.PLAYER.MELEE_RANGE - 10;
          } else if (this.moveTarget.lootRef) {
            stopDist = 64;
          } else if (this.moveTarget.cavePortal) {
            stopDist = 72;
          } else if (this.moveTarget.npcRef) {
            stopDist = 68;
          } else if (this.moveTarget.buildingRef) {
            stopDist =
              this.moveTarget.buildingRef.type === 'admin_chest'
                ? 76
                : Math.max(76, CONFIG.PLAYER.INTERACT_BUILDING_RANGE - 18);
          } else if (this.moveTarget.constructionRef) {
            const cDef = GameData.buildingMap[this.moveTarget.constructionRef.type];
            stopDist = Math.max(66, cDef ? Math.max(cDef.w, cDef.h) * 0.55 + 32 : 70);
          } else if (this.moveTarget.nodeRef) {
            stopDist = Math.max(54, (this.moveTarget.nodeRef.radius || 20) + 34);
          }

          if (dist <= stopDist) {
            const target = this.moveTarget;
            this.clearMoveTarget();
            if (target.enemyRef) {
              combat.performMeleeAttack(this, target.enemyRef);
            } else if (target.lootRef) {
              worldLoot.pickupByUid(target.lootRef.uid, this);
            } else if (target.cavePortal === 'enter') {
              this.enterCave();
              return;
            } else if (target.cavePortal === 'exit') {
              this.exitCave();
              return;
            } else if (target.npcRef) {
              this.interactWithNpc(target.npcRef);
            } else if (target.buildingRef) {
              this.interactWithBuilding(target.buildingRef);
            } else if (target.constructionRef) {
              this.interactWithConstruction(target.constructionRef);
            } else if (target.nodeRef) {
              this.startGather(target.nodeRef, Boolean(target.autoGather));
            }
          } else {
            dirX = dx / dist;
            dirY = dy / dist;
            const rem = dist - stopDist;
            desiredMag = rem < 64 ? 0.28 + (rem / 64) * 0.72 : 1.0;
          }
        }
      }

      if (this.moveTarget && this.moveTarget.ripple > 0) {
        this.moveTarget.ripple = Math.max(0, this.moveTarget.ripple - dt * 1.4);
      }

      const skillBuffs = getActiveSkillBuffs();
      const speedBuffMult = 1 + (skillBuffs.moveSpeedPct || 0) / 100;
      const walkMax = (stats.walkSpeed || CONFIG.PLAYER.WALK_SPEED) * speedBuffMult;
      const runMax = (stats.speed || CONFIG.PLAYER.BASE_SPEED) * speedBuffMult;
      const minWalkSpeed = 18;
      let targetSpeed = 0;

      if (desiredMag >= LOCO_DEADZONE) {
        if (desiredMag <= LOCO_WALK_THRESHOLD) {
          const t = (desiredMag - LOCO_DEADZONE) / (LOCO_WALK_THRESHOLD - LOCO_DEADZONE);
          targetSpeed = minWalkSpeed + t * (walkMax - minWalkSpeed);
        } else {
          const t = (desiredMag - LOCO_WALK_THRESHOLD) / (1.0 - LOCO_WALK_THRESHOLD);
          targetSpeed = walkMax + t * (runMax - walkMax);
        }
      }

      if (p.swingTimer > 0 && p.swingType !== 'whirlwind') {
        targetSpeed *= 0.32;
      }

      const targetVx = dirX * targetSpeed;
      const targetVy = dirY * targetSpeed;
      const smoothingRate = targetSpeed > 1 ? 10.5 : 13.5;
      const blend = 1 - Math.exp(-smoothingRate * dt);
      p.moveVx += (targetVx - p.moveVx) * blend;
      p.moveVy += (targetVy - p.moveVy) * blend;

      if (targetSpeed === 0 && Math.hypot(p.moveVx, p.moveVy) < 2.4) {
        p.moveVx = 0;
        p.moveVy = 0;
      }

      const prevX = p.x;
      const prevY = p.y;
      const curVelMag = Math.hypot(p.moveVx, p.moveVy);

      if (curVelMag > 0.5) {
        const nextX = p.x + p.moveVx * dt;
        const nextY = p.y + p.moveVy * dt;

        if (!this.collidesPoint(nextX, p.y)) p.x = nextX;
        else p.moveVx *= 0.25;
        if (!this.collidesPoint(p.x, nextY)) p.y = nextY;
        else p.moveVy *= 0.25;

        if (desiredMag >= LOCO_DEADZONE && p.swingTimer <= 0) {
          p.angle = Math.atan2(dirY, dirX);
          if (Math.abs(dirX) > 0.1) p.facing = dirX > 0 ? 1 : -1;
        }
      }

      const actualSpeed = dt > 0.0001 ? Math.hypot(p.x - prevX, p.y - prevY) / dt : 0;
      p.currentSpeed = actualSpeed;

      let effectiveMag = 0;
      if (actualSpeed >= 4) {
        if (actualSpeed <= walkMax) {
          const t = Math.max(0, Math.min(1, (actualSpeed - minWalkSpeed) / Math.max(1, walkMax - minWalkSpeed)));
          effectiveMag = LOCO_DEADZONE + t * (LOCO_WALK_THRESHOLD - LOCO_DEADZONE);
        } else {
          const t = Math.max(0, Math.min(1, (actualSpeed - walkMax) / Math.max(1, runMax - walkMax)));
          effectiveMag = LOCO_WALK_THRESHOLD + t * (1.0 - LOCO_WALK_THRESHOLD);
        }
      }

      const magBlend = 1 - Math.exp(-14 * dt);
      p.moveMagnitude += (effectiveMag - p.moveMagnitude) * magBlend;
      if (effectiveMag === 0 && p.moveMagnitude < 0.025) p.moveMagnitude = 0;

      p.moving = p.moveMagnitude >= LOCO_DEADZONE;
      if (p.moving) {
        p.walkCycle += dt * (actualSpeed / Math.max(1, walkMax));
        const isSpeedBuffed = (skillBuffs.moveSpeedPct || 0) > 0;
        const dustChance = isSpeedBuffed ? dt * 10.0 : dt * 5.0;
        if (actualSpeed > walkMax * 0.72 && Math.random() < dustChance && this.particles.length < MAX_PARTICLES) {
          const stepDist = Math.max(0.001, Math.hypot(p.x - prevX, p.y - prevY));
          const ndx = (p.x - prevX) / stepDist;
          this.particles.push({
            x: p.x + (Math.random() - 0.5) * 10,
            y: p.y + 4,
            vx: -ndx * 14 + (Math.random() - 0.5) * 12,
            vy: -8 - Math.random() * 12,
            size: isSpeedBuffed ? 3.0 + Math.random() * 1.8 : 2.2 + Math.random() * 1.8,
            color: isSpeedBuffed
              ? 'rgba(52, 211, 153, 0.75)'
              : this.isInCave
                ? 'rgba(148, 163, 184, 0.55)'
                : 'rgba(215, 195, 155, 0.65)',
            shape: 'circle',
            life: 0.4,
            gravity: 25
          });
        }
      }

      if (building.isBuildMode() && input.manual) {
        building.updateGhost(
          this,
          p.x + Math.cos(p.angle) * 92,
          p.y + Math.sin(p.angle) * 92
        );
      }

      this.updateGatherSession(dt);
      this.updatePassiveHealing(dt, stats);
      this.updateZoneIndicator();
    } else {
      p.moveVx = 0;
      p.moveVy = 0;
      p.currentSpeed = 0;
      p.moveMagnitude = 0;
      p.moving = false;
    }

    combat.update(dt, this, paused);
    worldLoot.update(dt, this, paused);
    refuge.updateFurnaces(dt);

    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.hitFlash > 0) n.hitFlash = Math.max(0, n.hitFlash - dt);
      if (n.depleted) {
        n.respawnTimer -= dt;
        if (n.respawnTimer <= 0) {
          n.depleted = false;
          n.charges = n.maxCharges;
          n.hp = n.maxCharges;
        }
      }
    }

    for (let i = 0; i < this.ambientMotes.length; i++) {
      const m = this.ambientMotes[i];
      m.phase += dt * 1.4;
      m.x += Math.cos(m.phase * 0.7) * m.speed * dt;
      m.y += Math.sin(m.phase) * m.speed * 0.55 * dt;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += (pt.gravity ?? 210) * dt;
      if (pt.floorY !== undefined && pt.y > pt.floorY && pt.vy > 0) {
        pt.y = pt.floorY;
        pt.vy *= -0.45;
        pt.vx *= 0.65;
      }
      pt.life -= dt * (pt.decay ?? 1.75);
      if (pt.life <= 0) {
        this.particles[i] = this.particles[this.particles.length - 1];
        this.particles.pop();
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 34 * dt;
      ft.life -= dt * 0.85;
      if (ft.life <= 0) {
        this.floatingTexts[i] = this.floatingTexts[this.floatingTexts.length - 1];
        this.floatingTexts.pop();
      }
    }

    for (let i = this.slashEffects.length - 1; i >= 0; i--) {
      const fx = this.slashEffects[i];
      const rate = fx.kind === 'whirlwind' ? 2.6 : fx.kind === 'shockwave' ? 2.8 : 4.6;
      fx.life -= dt * rate;
      if (fx.life <= 0) {
        this.slashEffects[i] = this.slashEffects[this.slashEffects.length - 1];
        this.slashEffects.pop();
      }
    }

    this.findNearestTarget();
  }

  updatePassiveHealing(dt, stats) {
    const p = this.player;
    let hpRate = stats.masteryBonuses?.hpRegenPerSec || 0;
    let enRate = 0;

    if (this.island.isSafeZone) {
      hpRate += 6.0;
      enRate += 4.0;
    } else if (!this.isInCave) {
      const shore = this.island.spawn || this.island.townCenter;
      if (shore && Math.hypot(p.x - shore.x, p.y - shore.y) < CONFIG.WORLD.TOWN_SAFE_RADIUS) {
        hpRate += 2.5;
        enRate += 1.6;
      }
    }

    if (this.island.isRefuge && stats.refugeBonuses?.asclepiusLevel > 0) {
      hpRate += 5 * stats.refugeBonuses.asclepiusLevel;
      enRate += 3 * stats.refugeBonuses.asclepiusLevel;
    }

    if (!this.isInCave) {
      for (const c of getIslandConstructions(this.island.id)) {
        if (c.type !== 'healing_shrine') continue;
        if (Math.hypot(p.x - c.x, p.y - c.y) < CONFIG.PLAYER.SHRINE_HEAL_RADIUS) {
          const def = GameData.buildingMap.healing_shrine;
          hpRate += (def.healRate || 9) * (c.level || 1);
          enRate += 5 * (c.level || 1);
          if (
            Math.random() < dt * 6 &&
            this.particles.length < MAX_PARTICLES &&
            (state.hp < stats.maxHp || state.energy < stats.maxEnergy)
          ) {
            this.particles.push({
              x: p.x + (Math.random() - 0.5) * 24,
              y: p.y,
              vx: 0,
              vy: -42,
              size: 3,
              color: '#56c286',
              shape: 'circle',
              life: 0.7,
              gravity: -15
            });
          }
        }
      }
    }

    if (enRate > 0) {
      enRate *= 1 + (stats.masteryBonuses?.energyRegenPct || 0) / 100;
    }

    if (hpRate > 0 && state.hp < stats.maxHp) {
      state.hp = Math.min(stats.maxHp, state.hp + hpRate * dt);
    }
    if (enRate > 0 && !this.gatherSession?.active && state.energy < stats.maxEnergy) {
      state.energy = Math.min(stats.maxEnergy, state.energy + enRate * dt);
    }
  }

  collidesPoint(x, y, isEnemy = false) {
    const isl = this.island;
    if (!isl) return true;

    if (isl.isCave) {
      const wallPad = isEnemy ? 124 : 108;
      if (x < wallPad || x > isl.size.w - wallPad || y < wallPad || y > isl.size.h - wallPad) {
        return true;
      }
      for (const n of this.nodes) {
        if (n.depleted) continue;
        if (Math.hypot(x - n.x, y - n.y) < n.radius + 7) return true;
      }
      return false;
    }

    const dock = (isl.buildings || []).find((b) => b.type === 'dock');
    const onPier =
      !isEnemy &&
      dock &&
      x > dock.x + 22 &&
      x < dock.x + dock.w - 22 &&
      y >= dock.y &&
      y <= dock.y + 130;
    if (onPier) return false;

    if (!isPointInsideIsland(x, y, isl, isEnemy ? 168 : 154)) return true;

    for (const b of isl.buildings || []) {
      if (b.type === 'dock') continue;
      if (b.type === 'admin_chest') {
        if (x > b.x + 4 && x < b.x + b.w - 4 && y > b.y + 6 && y < b.y + b.h - 4) return true;
        continue;
      }
      if (x > b.x - 10 && x < b.x + b.w + 10 && y > b.y + 12 && y < b.y + b.h + 10) return true;
    }

    for (const c of getIslandConstructions(isl.id)) {
      const def = GameData.buildingMap[c.type];
      if (!def || def.isFarmPlot) continue;
      const hw = def.w / 2;
      const hh = def.h / 2;
      const topPad = c.type === 'storage_chest' || c.type === 'workbench' ? -4 : 8;
      if (x > c.x - hw - 6 && x < c.x + hw + 6 && y > c.y - hh + topPad && y < c.y + hh + 6) return true;
    }

    for (const n of this.nodes) {
      if (n.depleted) continue;
      if (Math.hypot(x - n.x, y - n.y) < n.radius + 7) return true;
    }

    return false;
  }

  getAllFarmPlots() {
    const plots = [];
    if (!this.island || this.isInCave || !isPlantingAllowedOnIsland(this.island)) return plots;
    (this.island.farmPlots || []).forEach((fp, idx) => {
      plots.push({ key: String(idx), x: fp.x, y: fp.y, isCustom: false });
    });
    for (const c of getIslandConstructions(this.island.id)) {
      if (c.type === 'farm_terrace') {
        plots.push({ key: `c_${c.uid}`, x: c.x, y: c.y, isCustom: true });
      }
    }
    return plots;
  }

  findNearestTarget() {
    if (!this.island) {
      this.nearestTarget = null;
      return;
    }

    const p = this.player;
    const candidates = [];

    const nearEnemy = combat.findNearestEnemy(p.x, p.y, CONFIG.PLAYER.MELEE_RANGE + 34);
    if (nearEnemy) {
      candidates.push({
        priority: 1,
        d: Math.hypot(nearEnemy.x - p.x, nearEnemy.y - p.y),
        kind: 'enemy',
        ref: nearEnemy,
        x: nearEnemy.x,
        y: nearEnemy.y,
        iconKey: 'gl_mace',
        label: 'Atacar'
      });
    }

    const nearLoot = worldLoot.findNearestLoot(p.x, p.y, 66);
    if (nearLoot && nearLoot.settled) {
      candidates.push({
        priority: 1.25,
        d: Math.hypot(nearLoot.x - p.x, nearLoot.y - p.y),
        kind: 'loot',
        ref: nearLoot,
        x: nearLoot.x,
        y: nearLoot.y,
        iconKey: nearLoot.kind === 'gold' ? 'gold_coin' : 'bag_cargo',
        label: 'Recoger'
      });
    }

    if (!this.isInCave && this.island.cave?.entrance) {
      const ent = this.island.cave.entrance;
      const d = Math.hypot(ent.x - p.x, ent.y - p.y);
      if (d < (ent.radius || 80) + 28) {
        candidates.push({
          priority: 1.4,
          d,
          kind: 'cave_enter',
          ref: this.island.cave,
          x: ent.x,
          y: ent.y,
          iconKey: 'tool_pickaxe',
          label: 'Cueva'
        });
      }
    } else if (this.isInCave && this.island.exit) {
      const ex = this.island.exit;
      const d = Math.hypot(ex.x - p.x, ex.y - p.y);
      if (d < (ex.radius || 74) + 28) {
        candidates.push({
          priority: 1.4,
          d,
          kind: 'cave_exit',
          ref: ex,
          x: ex.x,
          y: ex.y,
          iconKey: 'sail_ship',
          label: 'Salir'
        });
      }
    }

    for (const npc of this.island.npcs || []) {
      const d = Math.hypot(npc.x - p.x, npc.y - p.y);
      if (d < 86) {
        candidates.push({
          priority: 1.5,
          d,
          kind: 'npc',
          ref: npc,
          x: npc.x,
          y: npc.y,
          iconKey: NPC_ICON_MAP[npc.role] || 'hero_shield',
          label: NPC_LABEL_MAP[npc.role] || npc.name
        });
      }
    }

    for (const b of this.island.buildings || []) {
      const isAdminChest = b.type === 'admin_chest' || b.action === 'admin_chest';
      const { cx, cy } = getBuildingAnchor(b);
      const d = Math.hypot(cx - p.x, cy - p.y);
      const range = isAdminChest ? 96 : CONFIG.PLAYER.INTERACT_BUILDING_RANGE;
      if (d < range) {
        let shortLabel;
        if (isAdminChest) {
          const pending = getAdminChestCount();
          shortLabel = pending > 0 ? `Baúl Admin (${pending})` : 'Baúl Admin';
        } else if (b.action === 'safety') {
          shortLabel = 'Safety';
        } else if (b.type === 'dock') {
          shortLabel = 'Zarpar';
        } else if (b.type === 'market') {
          shortLabel = 'Mercado';
        } else if (b.type === 'craft') {
          shortLabel = 'Herrero';
        } else if (b.type === 'alchemy') {
          shortLabel = 'Alquimia';
        } else {
          shortLabel = 'Gremio';
        }

        candidates.push({
          priority: isAdminChest ? 1.6 : 2,
          d,
          kind: 'building',
          ref: b,
          x: cx,
          y: cy,
          iconKey: BUILDING_ICON_MAP[b.type] || 'build_temple',
          label: shortLabel
        });
      }
    }

    if (!this.isInCave) {
      for (const c of getIslandConstructions(this.island.id)) {
        const def = GameData.buildingMap[c.type];
        if (!def || def.isFarmPlot) continue;
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        const interactR = Math.max(82, Math.max(def.w, def.h) * 0.65 + 48);
        if (d < interactR) {
          const storedQty = Object.values(c.storedLoot || {}).reduce((s, v) => s + v, 0);
          if (c.type === 'furnace') {
            candidates.push({
              priority: 2,
              d,
              kind: 'construction_open',
              ref: c,
              action: { type: 'furnace', uid: c.uid, islandId: this.island.id },
              x: c.x,
              y: c.y,
              iconKey: 'furnace',
              label: 'Horno'
            });
          } else if (c.type === 'storage_chest') {
            candidates.push({
              priority: 2,
              d,
              kind: 'construction_open',
              ref: c,
              action: { type: 'chest', uid: c.uid, islandId: this.island.id },
              x: c.x,
              y: c.y,
              iconKey: 'storage_chest',
              label: 'Baúl'
            });
          } else if (c.type === 'workbench') {
            candidates.push({
              priority: 2,
              d,
              kind: 'construction_open',
              ref: c,
              action: { type: 'craft', uid: c.uid, islandId: this.island.id },
              x: c.x,
              y: c.y,
              iconKey: 'workbench',
              label: 'Crafteo'
            });
          } else if (c.type === 'build_table') {
            candidates.push({
              priority: 2,
              d,
              kind: 'construction_open',
              ref: c,
              action: { type: 'build', uid: c.uid, islandId: this.island.id },
              x: c.x,
              y: c.y,
              iconKey: 'build_temple',
              label: 'Obra'
            });
          } else if (def.dailyYield) {
            candidates.push({
              priority: 2,
              d,
              kind: 'construction_collect',
              ref: c,
              x: c.x,
              y: c.y,
              iconKey: storedQty > 0 ? 'bag_cargo' : def.iconKey,
              label: storedQty > 0 ? 'Recoger' : 'Taller'
            });
          } else {
            candidates.push({
              priority: 2,
              d,
              kind: 'construction_open',
              ref: c,
              action: { type: 'station', uid: c.uid, islandId: this.island.id },
              x: c.x,
              y: c.y,
              iconKey: def.iconKey,
              label: STATION_SHORT_LABELS[c.type] || 'Usar'
            });
          }
        }
      }
    }

    if (isPlantingAllowedOnIsland(this.island)) {
      const farmState = state.farms[this.island.id] || {};
      for (const plot of this.getAllFarmPlots()) {
        const d = Math.hypot(plot.x - p.x, plot.y - p.y);
        if (d < CONFIG.PLAYER.INTERACT_FARM_RANGE) {
          const crop = farmState[plot.key];
          let label = 'Plantar';
          let iconKey = 'tool_hoe';
          if (crop) {
            const ready = (Date.now() - crop.plantedAt) / 1000 >= crop.growSeconds;
            label = ready ? 'Cosechar' : 'Cultivo';
            iconKey = ready ? 'trigo' : 'farm_terrace';
          }
          candidates.push({
            priority: 2,
            d,
            kind: 'farm',
            plotKey: plot.key,
            x: plot.x,
            y: plot.y,
            iconKey,
            label
          });
        }
      }
    }

    for (const spot of this.island.resources?.fish || []) {
      const d = Math.hypot(spot.x - p.x, spot.y - p.y);
      if (d < CONFIG.PLAYER.INTERACT_FISH_RANGE) {
        candidates.push({
          priority: 2,
          d,
          kind: 'fish',
          ref: spot,
          x: spot.x,
          y: spot.y,
          iconKey: 'tool_rod',
          label: 'Pescar'
        });
      }
    }

    let closestNode = null;
    let closestNodeDist = Infinity;
    for (const n of this.nodes) {
      if (n.depleted || (n.charges || 0) <= 0) continue;
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      const nodeRange = this.getNodeInteractRange(n);
      if (d < nodeRange + 22 && d < closestNodeDist) {
        closestNodeDist = d;
        closestNode = n;
      }
      if (d < nodeRange) {
        candidates.push({
          priority: 2,
          d,
          kind: n.kind,
          ref: n,
          x: n.x,
          y: n.y,
          charges: n.charges,
          maxCharges: n.maxCharges,
          iconKey: n.kind === 'tree' ? 'tool_axe' : 'tool_pickaxe',
          label: n.kind === 'tree' ? `Talar ${n.charges}/${n.maxCharges}` : `Picar ${n.charges}/${n.maxCharges}`
        });
      }
    }

    this.nearestNode = closestNode;
    if (this.selectedNode) {
      const selDist = Math.hypot(this.selectedNode.x - p.x, this.selectedNode.y - p.y);
      if (this.selectedNode.depleted || (this.selectedNode.charges || 0) <= 0 || selDist > 460) {
        this.selectedNode = null;
      }
    }

    candidates.sort((a, b) => a.priority - b.priority || a.d - b.d);
    this.nearestTarget = candidates[0] || null;
  }

  performAction() {
    if (building.isBuildMode()) {
      building.confirmPlacement(this);
      return;
    }

    const t = this.nearestTarget;
    if (!t) {
      if (this.selectedNode && !this.selectedNode.depleted) {
        this.startGather(this.selectedNode, false);
        return;
      }
      if (!this.island?.isSafeZone) {
        combat.performMeleeAttack(this, null);
      }
      return;
    }

    if (t.kind === 'enemy') {
      combat.performMeleeAttack(this, t.ref);
      return;
    }

    if (t.kind === 'loot') {
      worldLoot.pickupByUid(t.ref.uid, this);
      return;
    }

    if (t.kind === 'cave_enter') {
      this.enterCave();
      return;
    }

    if (t.kind === 'cave_exit') {
      this.exitCave();
      return;
    }

    if (t.kind === 'npc') {
      this.interactWithNpc(t.ref);
      return;
    }

    if (t.kind === 'building') {
      this.interactWithBuilding(t.ref);
      return;
    }

    if (t.kind === 'construction_open') {
      emitBus('open_modal', t.action);
      return;
    }

    if (t.kind === 'construction_collect') {
      building.collectProduction(this, t.ref);
      return;
    }

    if (t.kind === 'fish') {
      if ((state.tools.rod || 0) <= 0) {
        audio.playError();
        this.addFloatingText(this.player.x, this.player.y - 44, 'Fabrica una Caña (Nv.1) en Crafteo', '#f5c85b');
        return;
      }
      if (state.equipment?.activeHand === 'weapon' && state.equipment?.weapon !== 'none') {
        audio.playError();
        this.addFloatingText(this.player.x, this.player.y - 44, 'Equipa la Caña desde el cinturón', '#f5c85b');
        return;
      }
      if (state.energy < CONFIG.PLAYER.FISH_ENERGY) return this.noEnergy();
      audio.playSplash();
      emitBus('start_fishing', t.ref);
      return;
    }

    if (t.kind === 'farm') {
      this.handleFarm(t.plotKey, t.x, t.y);
      return;
    }

    if (t.kind === 'tree' || t.kind === 'rock') {
      this.handleGather(t.ref, false);
    }
  }

  isAutoGathering() {
    return Boolean(this.gatherSession?.active && this.gatherSession.auto);
  }

  handleGather(node, auto = false) {
    return this.startGather(node, auto);
  }

  hitResource(node, { powerMult = 1.5, bonusDropPct = 0 } = {}) {
    if (!node || node.depleted || (node.charges || 0) <= 0) return false;
    const isTree = node.kind === 'tree';
    const stats = getPlayerStats();
    const masteryDoublePct =
      (stats.masteryBonuses?.doubleGatherPct || 0) + (stats.masteryBonuses?.doubleDropPct || 0);
    const extraRoll = Math.random() * 100 < bonusDropPct + masteryDoublePct ? 1 : 0;
    const qty = Math.min(node.charges, 1 + extraRoll);

    const added = addItem(node.item, qty);
    if (added <= 0) {
      audio.playError();
      this.addFloatingText(this.player.x, this.player.y - 46, '¡Mochila llena!', '#f5c85b');
      return false;
    }

    node.charges = Math.max(0, (node.charges || 1) - 1);
    node.hp = node.charges;
    node.hitFlash = 0.25;

    recordGathered(node.item, added);
    const itemObj = GameData.itemMap[node.item];
    this.renderer.triggerShake(Math.min(5, 2.5 * powerMult));
    this.addFloatingText(
      node.x,
      node.y - 44,
      `+${added} ${itemObj?.name || node.item}`,
      extraRoll > 0 ? '#fde047' : '#56c286'
    );

    const xpGain = Math.max(4, Math.round(5 * (node.tier || 1)));
    if (addXP(xpGain)) emitBus('level_up', { level: state.level });

    if (node.charges <= 0) {
      node.depleted = true;
      node.respawnTimer = this.isInCave ? 28 : 34;
      this.spawnParticles(node.x, node.y - 16, isTree ? '#b77935' : '#cbd5e1', 12, 'shard');
      this.addFloatingText(node.x, node.y - 60, isTree ? 'Árbol agotado' : 'Veta agotada', '#e2e8f0');
      if (this.gatherSession?.node === node) this.cancelGather('depleted');
    }

    saveGame();
    emitBus('state_changed');
    return true;
  }

  startGather(node, auto = false) {
    if (!node || node.depleted || (node.charges || 0) <= 0) return false;
    this.selectedNode = node;

    const isTree = node.kind === 'tree';
    const matchingToolKey = isTree ? 'axe' : 'pickaxe';
    const ownedMatchLevel = Math.max(0, Number(state.tools?.[matchingToolKey]) || 0);
    const profile = getGatherProfile(node, ownedMatchLevel);

    if (!profile.allowed) {
      audio.playError();
      const reason = profile.reason || 'Herramienta insuficiente';
      const now = Date.now();
      if (now - this._lastToolWarnAt >= 2500) {
        this._lastToolWarnAt = now;
        this.addFloatingText(node.x, node.y - 38, reason, '#ff7b72');
        emitBus('toast', reason);
      }
      return false;
    }

    const dist = Math.hypot(node.x - this.player.x, node.y - this.player.y);
    if (dist > this.getNodeInteractRange(node) + 16) {
      this.moveTarget = {
        x: node.x,
        y: node.y,
        ripple: 0.9,
        nodeRef: node,
        autoGather: Boolean(auto)
      };
      emitBus('state_changed');
      return true;
    }

    const minStartMana = auto ? 1 : Math.min(2, profile.energyCost);
    if (state.energy < minStartMana) {
      this.noEnergy();
      return false;
    }

    if (ownedMatchLevel > 0) {
      state.equipment.activeHand = matchingToolKey;
    } else if (state.equipment.activeHand === 'weapon') {
      state.equipment.activeHand = 'none';
    }

    const stats = getPlayerStats();
    const gatherSpeedPct =
      (stats.masteryBonuses?.gatherSpeedPct || 0) + (stats.gatherAttrSpeedPct || 0);
    const gatherManaReducePct = Math.min(75, stats.masteryBonuses?.gatherManaReducePct || 0);
    const effectiveDuration = Math.max(1.8, profile.duration / (1 + gatherSpeedPct / 100));

    const computeGatherMana = (isAuto, energyCost, duration) => {
      const mult = isAuto ? CONFIG.PLAYER.AUTO_GATHER_MANA_MULT : 1;
      const reducedBase = energyCost * (1 - gatherManaReducePct / 100);
      const unitManaCost = Math.max(1, +(reducedBase * mult).toFixed(1));
      return {
        unitManaCost,
        manaPerSec: unitManaCost / Math.max(1, duration)
      };
    };

    if (this.gatherSession?.active && this.gatherSession.node === node) {
      if (auto && !this.gatherSession.auto) {
        this.gatherSession.auto = true;
        const manaCfg = computeGatherMana(
          true,
          this.gatherSession.energyCost,
          this.gatherSession.duration
        );
        this.gatherSession.unitManaCost = manaCfg.unitManaCost;
        this.gatherSession.manaPerSec = manaCfg.manaPerSec;
        audio.playPlant();
        this.addFloatingText(
          this.player.x,
          this.player.y - 52,
          isTree ? 'Auto-talar activado' : 'Auto-minar activado',
          '#f5c85b'
        );
        emitBus('state_changed');
      }
      return true;
    }

    this.clearMoveTarget();
    this.player.angle = Math.atan2(node.y - this.player.y, node.x - this.player.x);
    this.player.facing = node.x >= this.player.x ? 1 : -1;

    const animKey = isTree ? 'chop' : 'mine';
    const rawClipDur = this.renderer?.heroRig?.getClipDuration?.(animKey) || (isTree ? 1.5 : 2.8);
    const animScale = isTree
      ? HERO_ANIM_CONFIG.CHOP_TIMESCALE || 1.5
      : HERO_ANIM_CONFIG.MINE_TIMESCALE || 2.15;
    const cycleSec = Math.max(0.65, rawClipDur / Math.max(0.5, animScale));
    const impactRatio = isTree ? 0.44 : 0.42;

    const initialManaCfg = computeGatherMana(Boolean(auto), profile.energyCost, effectiveDuration);

    this.gatherSession = {
      active: true,
      sessionId: ++this._gatherSeq,
      node,
      isTree,
      auto: Boolean(auto),
      elapsed: 0,
      duration: effectiveDuration,
      energyCost: profile.energyCost,
      unitManaCost: initialManaCfg.unitManaCost,
      manaPerSec: initialManaCfg.manaPerSec,
      toolLevel: profile.toolLevel,
      bareHand: profile.bareHand,
      penalized: profile.penalized,
      cycleSec,
      swingPulse: cycleSec * impactRatio,
      ambushTimer: 12.5 + Math.random() * 5.0,
      attackedAlertTimer: 0,
      lastAttacker: null,
      lastHitDmg: 0,
      extractedCount: 0
    };

    if (profile.penalized) {
      this.addFloatingText(node.x, node.y - 46, 'Nodo duro · Extracción lenta', '#f5c85b');
    } else if (auto) {
      this.addFloatingText(
        this.player.x,
        this.player.y - 52,
        isTree ? 'Auto-talar activado' : 'Auto-minar activado',
        '#f5c85b'
      );
    }

    emitBus('state_changed');
    return true;
  }

  toggleAutoGather() {
    if (this.gatherSession?.active) {
      if (this.gatherSession.auto) {
        this.cancelGather('user');
        return false;
      }
      this.gatherSession.auto = true;
      const stats = getPlayerStats();
      const reducePct = Math.min(75, stats.masteryBonuses?.gatherManaReducePct || 0);
      const reducedBase = this.gatherSession.energyCost * (1 - reducePct / 100);
      const unitManaCost = Math.max(1, +(reducedBase * CONFIG.PLAYER.AUTO_GATHER_MANA_MULT).toFixed(1));
      this.gatherSession.unitManaCost = unitManaCost;
      this.gatherSession.manaPerSec = unitManaCost / Math.max(1, this.gatherSession.duration);
      audio.playPlant();
      this.addFloatingText(
        this.player.x,
        this.player.y - 52,
        this.gatherSession.isTree ? 'Auto-talar activado' : 'Auto-minar activado',
        '#f5c85b'
      );
      emitBus('state_changed');
      return true;
    }
    const targetNode = this.getActiveOrNearbyNode();
    if (targetNode) {
      return this.startGather(targetNode, true);
    }
    return false;
  }

  cancelGather(reason = 'user') {
    if (!this.gatherSession) return;
    this.gatherSession = null;
    if (reason === 'user') {
      audio.playPlant();
    }
    emitBus('state_changed');
  }

  defendFromGather() {
    const attacker =
      (this.gatherSession?.lastAttacker && !this.gatherSession.lastAttacker.dead
        ? this.gatherSession.lastAttacker
        : null) || combat.findNearestEnemy(this.player.x, this.player.y, 240);
    this.cancelGather('defend');
    if (state.equipment?.weapon && state.equipment.weapon !== 'none') {
      state.equipment.activeHand = 'weapon';
    }
    if (attacker && !attacker.dead) {
      combat.setActiveTarget(attacker);
      const dist = Math.hypot(attacker.x - this.player.x, attacker.y - this.player.y);
      if (dist <= CONFIG.PLAYER.MELEE_RANGE + attacker.radius + 10) {
        combat.performMeleeAttack(this, attacker);
      } else {
        this.moveTarget = {
          x: attacker.x,
          y: attacker.y,
          ripple: 0.9,
          enemyRef: attacker
        };
      }
    }
    emitBus('state_changed');
  }

  notifyPlayerDamaged(attacker, dmg) {
    if (!this.gatherSession?.active) return;
    this.gatherSession.attackedAlertTimer = 4.2;
    this.gatherSession.lastAttacker = attacker || null;
    this.gatherSession.lastHitDmg = dmg || 1;
    audio.playDangerAlert();
    emitBus('gather_under_attack', {
      enemyName: attacker?.name || 'Enemigo',
      dmg: dmg || 1
    });
  }

  updateGatherSession(dt) {
    const s = this.gatherSession;
    if (!s || !s.active) return;
    const node = s.node;

    if (!node || node.depleted || (node.charges || 0) <= 0) {
      this.cancelGather('depleted');
      return;
    }

    const dist = Math.hypot(node.x - this.player.x, node.y - this.player.y);
    if (dist > this.getNodeInteractRange(node) + 28) {
      this.cancelGather('range');
      return;
    }

    const manaDrain = (s.manaPerSec || 1.2) * dt;
    state.energy = Math.max(0, state.energy - manaDrain);
    if (state.energy <= 0.05) {
      state.energy = 0;
      this.noEnergy();
      emitBus('toast', s.isTree ? 'Sin maná · Tala detenida.' : 'Sin maná · Minería detenida.');
      this.cancelGather('energy');
      saveGame();
      return;
    }

    if (s.attackedAlertTimer > 0) {
      s.attackedAlertTimer = Math.max(0, s.attackedAlertTimer - dt);
    }

    this.player.angle = Math.atan2(node.y - this.player.y, node.x - this.player.x);
    this.player.facing = node.x >= this.player.x ? 1 : -1;

    s.swingPulse -= dt;
    if (s.swingPulse <= 0) {
      const cycle = Math.max(0.65, s.cycleSec || 1.0);
      s.swingPulse += cycle;
      if (s.swingPulse <= 0) s.swingPulse = cycle;

      const swingDur = s.bareHand ? CONFIG.PLAYER.GATHER_SWING_HAND : CONFIG.PLAYER.GATHER_SWING_TOOL;
      this.player.swingDuration = swingDur;
      this.player.swingTimer = swingDur;
      this.player.swingSeq = (this.player.swingSeq || 0) + 1;
      this.player.swingType = s.isTree ? 'axe' : 'pick';
      this.player.swingKind = s.isTree ? 'tree' : 'rock';
      this.player.swingAnim = s.isTree ? 'chop' : 'mine';
      node.hitFlash = 0.18;

      if (s.isTree) audio.playChop();
      else audio.playMine();

      // Crítico de herramienta (Maestría Maestro Forjador: Brazos de Hefesto + Ojo del Artesano)
      const gStats = getPlayerStats();
      const toolCritPct = !s.bareHand ? (gStats.masteryBonuses?.toolCritPct || 0) : 0;
      const toolCritDmgPct = gStats.masteryBonuses?.toolCritDmgPct || 0;
      const isToolCrit = toolCritPct > 0 && Math.random() * 100 < toolCritPct;
      if (isToolCrit) {
        const bonusProg = s.duration * (0.20 * (1 + toolCritDmgPct / 100));
        s.elapsed += bonusProg;
        this.addFloatingText(node.x, node.y - 34, '⚡ ¡Crítico!', '#fde047');
        this.spawnParticles(node.x, node.y - 16, '#fde047', 10, 'shard');
        this.renderer.triggerShake(3.2);
      } else {
        this.renderer.triggerShake(s.isTree ? 1.5 : 2.1);
      }

      const sparkColor =
        node.item === 'oro_mineral'
          ? '#f5c84c'
          : node.item === 'mitril'
            ? '#38bdf8'
            : node.item === 'rubi'
              ? '#fb7185'
              : s.isTree
                ? '#c4863b'
                : '#cbd5e1';
      this.spawnParticles(node.x, node.y - 16, sparkColor, s.isTree ? 5 : 6, 'shard');
    }

    if (s.auto && !this.island?.isSafeZone && (node.maxCharges || 10) >= 15) {
      s.ambushTimer -= dt;
      if (s.ambushTimer <= 0) {
        s.ambushTimer = 13.0 + Math.random() * 6.0;
        const chance = node.maxCharges >= 25 ? 0.36 : node.maxCharges >= 20 ? 0.28 : 0.20;
        if (Math.random() < chance) {
          combat.spawnMiningAmbush(this, node);
        }
      }
    }

    s.elapsed += dt;
    if (s.elapsed >= s.duration) {
      this.completeGatherUnit(s);
    }
  }

  completeGatherUnit(s) {
    const node = s.node;
    if (!node || node.depleted) {
      this.cancelGather('depleted');
      return;
    }

    const stats = getPlayerStats();
    const doubleChance =
      (stats.masteryBonuses?.doubleGatherPct || 0) + (stats.masteryBonuses?.doubleDropPct || 0);
    const isDouble = doubleChance > 0 && Math.random() * 100 < doubleChance;
    const qty = isDouble ? 2 : 1;

    const added = addItem(node.item, qty);
    if (added <= 0) {
      audio.playError();
      this.addFloatingText(this.player.x, this.player.y - 46, '¡Mochila llena!', '#f5c85b');
      emitBus('toast', 'Mochila llena · Extracción detenida.');
      this.cancelGather('bag_full');
      return;
    }

    node.charges = Math.max(0, (node.charges || 1) - 1);
    node.hp = node.charges;
    node.hitFlash = 0.25;
    s.extractedCount += 1;

    recordGathered(node.item, added);
    const itemObj = GameData.itemMap[node.item];
    this.renderer.triggerShake(3.0);
    this.addFloatingText(
      node.x,
      node.y - 44,
      `${isDouble ? '✨ ' : ''}+${added} ${itemObj?.name || node.item} (${node.charges}/${node.maxCharges})`,
      isDouble ? '#fde047' : '#56c286'
    );

    if (s.isTree && Math.random() < 0.08 && addItem('resina_ambar', 1) > 0) {
      this.addFloatingText(node.x, node.y - 62, '+1 Ámbar del Olivo', '#f5c85b');
    } else if (!s.isTree && node.tier >= 2 && Math.random() < 0.07) {
      const gem = node.tier >= 3 ? 'rubi' : 'plata';
      if (addItem(gem, 1) > 0) {
        this.addFloatingText(node.x, node.y - 62, `+1 ${GameData.itemMap[gem]?.name || gem}`, '#fda4af');
      }
    }

    const xpGain = Math.max(4, Math.round(5 * node.tier));
    if (addXP(xpGain)) emitBus('level_up', { level: state.level });

    if (node.charges <= 0) {
      node.depleted = true;
      node.respawnTimer = this.isInCave ? 28 : 34;
      this.spawnParticles(node.x, node.y - 16, s.isTree ? '#b77935' : '#cbd5e1', 12, 'shard');
      this.addFloatingText(node.x, node.y - 60, s.isTree ? 'Árbol agotado' : 'Veta agotada', '#e2e8f0');
      this.cancelGather('depleted');
    } else if (s.auto) {
      if (state.energy < 1) {
        this.noEnergy();
        this.cancelGather('energy');
      } else {
        s.elapsed = 0;
      }
    } else {
      this.cancelGather('single_done');
    }

    saveGame();
    emitBus('state_changed');
  }

  handleFarm(plotKey, x, y) {
    if (!isPlantingAllowedOnIsland(this.island)) {
      audio.playError();
      this.addFloatingText(x, y - 28, 'Solo se puede plantar en tu Isla Privada', '#ff7b72');
      return;
    }

    const hoeLv = state.tools.hoe || 0;
    if (hoeLv <= 0) {
      audio.playError();
      this.addFloatingText(x, y - 28, 'Fabrica una Pala (Nv.1) en Crafteo', '#f5c85b');
      return;
    }

    if (state.equipment?.activeHand === 'weapon' && state.equipment?.weapon !== 'none') {
      audio.playError();
      this.addFloatingText(x, y - 28, 'Equipa la Pala desde el cinturón', '#f5c85b');
      return;
    }

    if (!state.farms[this.island.id]) state.farms[this.island.id] = {};
    const farmMap = state.farms[this.island.id];
    const existing = farmMap[plotKey];

    if (existing) {
      const ready = (Date.now() - existing.plantedAt) / 1000 >= existing.growSeconds;
      if (!ready) {
        const rem = Math.ceil(existing.growSeconds - (Date.now() - existing.plantedAt) / 1000);
        this.addFloatingText(x, y - 24, `Faltan ${rem}s`, '#67bfe0');
        return;
      }
      const bonus = hoeLv >= 3 ? 1 : 0;
      const added = addItem(existing.growsInto, (existing.yield || 1) + bonus);
      if (added <= 0) {
        this.addFloatingText(x, y - 24, '¡Inventario lleno!', '#f5c85b');
        return;
      }
      delete farmMap[plotKey];
      recordGathered(existing.growsInto, added);
      audio.playPlant();
      this.spawnParticles(x, y - 8, '#f5c85b', 10, 'circle');
      const out = GameData.itemMap[existing.growsInto];
      this.addFloatingText(x, y - 30, `+${added} ${out?.name || existing.growsInto}`, '#fae096');
      if (Math.random() < 0.35 && addItem('hierba_olimpo', 1) > 0) {
        this.addFloatingText(x, y - 48, '+1 Hierba de Asclepio', '#7ee2aa');
      }
      if (addXP(18)) emitBus('level_up', { level: state.level });
      saveGame();
      emitBus('state_changed');
      return;
    }

    const ownedSeeds = GameData.items.filter(
      (i) => i.category === 'seed' && (state.inventory[i.id] || 0) > 0
    );
    if (ownedSeeds.length === 0) {
      audio.playError();
      this.addFloatingText(x, y - 26, 'Compra semillas en Mercado', '#f5c85b');
      return;
    }

    const seed = ownedSeeds.find((s) => s.id === state.activeSeedId) || ownedSeeds[0];
    state.activeSeedId = seed.id;

    if (state.energy < CONFIG.PLAYER.FARM_ENERGY) return this.noEnergy();
    removeItem(seed.id, 1);
    state.energy = Math.max(0, state.energy - CONFIG.PLAYER.FARM_ENERGY);

    this.player.angle = Math.atan2(y - this.player.y, x - this.player.x);
    this.player.swingDuration = CONFIG.PLAYER.GATHER_SWING_TOOL;
    this.player.swingTimer = CONFIG.PLAYER.GATHER_SWING_TOOL;
    this.player.swingSeq = (this.player.swingSeq || 0) + 1;
    this.player.swingType = 'hoe';
    this.player.swingKind = 'rock';
    this.player.swingAnim = 'mine';

    const speedFactor = Math.max(0.35, 1 - (hoeLv - 1) * 0.13);
    farmMap[plotKey] = {
      seedId: seed.id,
      growsInto: seed.growsInto,
      yield: seed.yield,
      plantedAt: Date.now(),
      growSeconds: Math.max(8, Math.round(seed.growSeconds * speedFactor))
    };
    audio.playPlant();
    this.spawnParticles(x, y, '#84cc16', 8, 'circle');
    this.addFloatingText(x, y - 26, `Plantado: ${seed.name}`, '#a3e635');
    saveGame();
    emitBus('state_changed');
  }

  noEnergy() {
    audio.playError();
    this.addFloatingText(this.player.x, this.player.y - 48, 'Sin maná · Come Pan o descansa', '#ff7b72');
  }

  addSlashEffect(x, y, angle, radius, color, kind = 'arc') {
    this.slashEffects.push({ x, y, angle, radius, color, kind, life: 1.0 });
  }

  spawnDeathBurst(en) {
    if (
      en.isBoss ||
      en.type === 'boss_obsidian_titan' ||
      en.type === 'boss_cyclops' ||
      en.type === 'boss_minotaur'
    ) {
      this.addSlashEffect(en.x, en.y, 0, 88, '#facc15', 'shockwave');
      this.spawnParticles(en.x, en.y - 26, '#f97316', 18, 'circle');
      this.spawnParticles(en.x, en.y - 22, '#f5c85b', 14, 'shard', en.y + 4);
      this.renderer.triggerShake(8.5);
    } else if (en.type === 'obsidian_golem') {
      this.addSlashEffect(en.x, en.y, 0, 62, '#f97316', 'shockwave');
      this.spawnParticles(en.x, en.y - 22, '#242029', 14, 'shard', en.y + 4);
      this.spawnParticles(en.x, en.y - 22, '#f97316', 12, 'circle');
    } else if (en.type && en.type.startsWith('skeleton')) {
      this.spawnParticles(en.x, en.y - 18, '#eae2ce', 12, 'shard', en.y + 4);
      this.spawnParticles(en.x, en.y - 22, '#38bdf8', 9, 'circle');
    } else {
      this.spawnParticles(en.x, en.y - 14, '#d6c3a5', 10, 'circle');
      this.spawnParticles(en.x, en.y - 16, '#9e2a2b', 6, 'shard', en.y + 4);
    }
  }

  spawnParticles(x, y, color, count, shape = 'circle', floorY = undefined) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) break;
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 175,
        vy: -55 - Math.random() * 120,
        size: 3 + Math.random() * 3.8,
        color,
        shape,
        floorY,
        life: 1,
        decay: shape === 'shard' ? 1.45 : 1.75,
        gravity: shape === 'shard' ? 290 : 215
      });
    }
  }

  addFloatingText(x, y, text, color = '#fff') {
    if (this.floatingTexts.length > 28) {
      this.floatingTexts.shift();
    }
    this.floatingTexts.push({ x, y, text, color, life: 1.25 });
  }
}
