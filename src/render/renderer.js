import { CONFIG } from '../config/constants.js';
import { GameData, state, getIslandConstructions } from '../core/state.js';
import { combat } from '../systems/combat.js';
import { building } from '../systems/building.js';
import { bakeIslandTerrain } from './textures.js';
import {
  drawPlayerSprite,
  drawEnemySprite,
  drawNpcSprite,
  drawRuinProp,
  drawResourceNode
} from './sprites.js';
import {
  drawTownBuilding,
  drawPlayerConstruction,
  drawBuildGhost
} from './structures.js';
import {
  drawMoveRipple,
  drawTargetRing,
  drawSlashEffects,
  drawProjectiles,
  drawParticles,
  drawAmbientMotes,
  drawFloatingTexts,
  drawNightLights
} from './effects.js';

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camera = { x: 0, y: 0, shake: 0 };
    this.terrainCache = new Map();
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  prepareIsland(island) {
    if (!this.terrainCache.has(island.id)) {
      this.terrainCache.set(island.id, bakeIslandTerrain(island));
    }
  }

  snapCameraTo(wx, wy) {
    this.camera.x = wx - this.w / 2;
    this.camera.y = wy - this.h / 2;
  }

  screenToWorld(sx, sy) {
    return {
      x: sx + this.camera.x,
      y: sy + this.camera.y
    };
  }

  triggerShake(amount = 5) {
    this.camera.shake = Math.max(this.camera.shake, amount);
  }

  render(world, timeSec) {
    const ctx = this.ctx;
    const isl = world.island;
    if (!isl) return;

    // Smooth camera tracking
    const targetX = world.player.x - this.w / 2;
    const targetY = world.player.y - this.h / 2;
    this.camera.x += (targetX - this.camera.x) * CONFIG.CAMERA.LERP;
    this.camera.y += (targetY - this.camera.y) * CONFIG.CAMERA.LERP;

    let sx = 0;
    let sy = 0;
    if (this.camera.shake > 0.2) {
      sx = (Math.random() - 0.5) * this.camera.shake * 2;
      sy = (Math.random() - 0.5) * this.camera.shake * 2;
      this.camera.shake *= CONFIG.CAMERA.SHAKE_DECAY;
    }

    ctx.save();

    // 1. Deep Aegean Ocean Backdrop
    ctx.fillStyle = isl.palette.waterDeep;
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.translate(-Math.round(this.camera.x + sx), -Math.round(this.camera.y + sy));

    // 2. Animated ocean waves & shimmering sun sparkles
    this.drawOceanWaves(ctx, isl, timeSec);

    // 3. Pre-baked Mediterranean Island Terrain Canvas
    const terrainCanvas = this.terrainCache.get(isl.id);
    if (terrainCanvas) {
      ctx.drawImage(terrainCanvas, 0, 0);
    }

    // 4. Ground-layer interactables: Farm plots, fishing spots, move ripple, target ring
    this.drawFarmPlots(ctx, world, timeSec);
    this.drawFishingSpots(ctx, isl, timeSec);
    drawMoveRipple(ctx, world.moveTarget);
    if (world.nearestTarget && !building.isBuildMode()) {
      drawTargetRing(ctx, world.nearestTarget, timeSec);
    }

    // 5. Y-Sorted 2.5D Painter's Algorithm Queue
    const drawList = [];

    for (const b of isl.buildings) {
      drawList.push({ y: b.y + b.h, draw: () => drawTownBuilding(ctx, b, timeSec) });
    }

    for (const r of isl.ruins || []) {
      drawList.push({ y: r.y, draw: () => drawRuinProp(ctx, r) });
    }

    for (const c of getIslandConstructions(isl.id)) {
      const def = GameData.buildingMap[c.type];
      if (!def || def.isFarmPlot) continue;
      drawList.push({ y: c.y + def.h / 2, draw: () => drawPlayerConstruction(ctx, c, timeSec) });
    }

    for (const n of world.nodes) {
      drawList.push({ y: n.y, draw: () => drawResourceNode(ctx, n, timeSec) });
    }

    for (const npc of isl.npcs || []) {
      drawList.push({ y: npc.y, draw: () => drawNpcSprite(ctx, npc, timeSec) });
    }

    for (const en of combat.enemies) {
      if (en.dead) continue;
      drawList.push({ y: en.y, draw: () => drawEnemySprite(ctx, en, timeSec) });
    }

    drawList.push({
      y: world.player.y,
      draw: () => drawPlayerSprite(ctx, world.player, timeSec)
    });

    drawList.sort((a, b) => a.y - b.y);
    for (const entry of drawList) entry.draw();

    // 6. Combat slashes, arrows, particles, ambient motes, build ghost & floating text
    drawSlashEffects(ctx, world.slashEffects);
    drawProjectiles(ctx, combat.projectiles);
    drawParticles(ctx, world.particles);

    const nightStrength = this.getNightStrength();
    drawAmbientMotes(ctx, world.ambientMotes, timeSec, nightStrength > 0.35);
    drawBuildGhost(ctx, building, timeSec);

    // 7. World-space warm torchlight pools at dusk/night
    if (nightStrength > 0.05) {
      const lights = this.collectLightSources(isl, world);
      drawNightLights(ctx, lights, timeSec, nightStrength);
    }

    drawFloatingTexts(ctx, world.floatingTexts);
    ctx.restore();

    // 8. Atmospheric Sunlight / Twilight Color Grading & Soft Vignette
    this.drawAtmosphere(ctx, nightStrength);

    // 9. Titan Quest style Bronze Tactical Minimap (top-right)
    this.drawMinimap(ctx, world);
  }

  getNightStrength() {
    const tod = state.timeOfDay;
    if (tod >= 0.72 && tod <= 0.85) return (tod - 0.72) / 0.13;
    if (tod > 0.85 || tod < 0.14) return 1.0;
    if (tod >= 0.14 && tod < 0.24) return 1 - (tod - 0.14) / 0.1;
    return 0;
  }

  collectLightSources(isl, world) {
    const lights = [
      { x: world.player.x, y: world.player.y - 16, radius: 135 }
    ];
    for (const b of isl.buildings) {
      if (b.type === 'craft' || b.type === 'market') {
        lights.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, radius: 185 });
      }
    }
    for (const c of getIslandConstructions(isl.id)) {
      const def = GameData.buildingMap[c.type];
      if (def?.lightRadius) {
        lights.push({ x: c.x, y: c.y - 16, radius: def.lightRadius });
      }
    }
    return lights;
  }

  drawOceanWaves(ctx, isl, t) {
    ctx.save();
    ctx.strokeStyle = 'rgba(220, 245, 255, 0.13)';
    ctx.lineWidth = 2;
    const minX = Math.max(-180, Math.floor(this.camera.x / 130) * 130 - 130);
    const maxX = Math.min(isl.size.w + 220, this.camera.x + this.w + 150);
    const minY = Math.max(-160, Math.floor(this.camera.y / 85) * 85 - 85);
    const maxY = Math.min(isl.size.h + 220, this.camera.y + this.h + 120);

    for (let y = minY; y < maxY; y += 85) {
      for (let x = minX; x < maxX; x += 130) {
        const waveX = x + Math.sin(t * 1.3 + y * 0.025) * 20;
        ctx.beginPath();
        ctx.moveTo(waveX, y);
        ctx.quadraticCurveTo(waveX + 22, y - 6, waveX + 44, y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawFarmPlots(ctx, world, t) {
    const farmState = state.farms[world.island.id] || {};
    const now = Date.now();

    for (const plot of world.getAllFarmPlots()) {
      // Stone-bordered Mediterranean soil bed
      ctx.fillStyle = '#5c4b37';
      ctx.beginPath();
      ctx.roundRect(plot.x - 25, plot.y - 19, 50, 38, 6);
      ctx.fill();
      ctx.fillStyle = '#4e311a';
      ctx.beginPath();
      ctx.roundRect(plot.x - 22, plot.y - 16, 44, 32, 4);
      ctx.fill();

      // Furrows
      ctx.fillStyle = '#6c4424';
      for (let r = -10; r <= 10; r += 8) {
        ctx.fillRect(plot.x - 17, plot.y + r, 34, 3.5);
      }

      const crop = farmState[plot.key];
      if (!crop) continue;

      const elapsed = (now - crop.plantedAt) / 1000;
      const pct = Math.min(1, elapsed / crop.growSeconds);
      const sway = Math.sin(t * 3 + plot.x) * 2;

      if (pct < 0.4) {
        ctx.fillStyle = '#84cc16';
        for (const ox of [-10, 0, 10]) {
          ctx.beginPath();
          ctx.arc(plot.x + ox, plot.y + 1, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pct < 1) {
        ctx.fillStyle = '#4d9a38';
        for (const ox of [-11, -2, 7]) {
          ctx.fillRect(plot.x + ox + sway * 0.4, plot.y - 13, 4.5, 16);
        }
      } else {
        // Lush golden harvest aura + painted swaying stalks
        ctx.fillStyle = 'rgba(245, 200, 91, 0.25)';
        ctx.beginPath();
        ctx.ellipse(plot.x, plot.y - 4, 21, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        const cType = crop.growsInto;
        for (const ox of [-12, -4, 4, 12]) {
          ctx.strokeStyle = cType === 'trigo' ? '#d49a2a' : '#3a6b2c';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(plot.x + ox, plot.y + 5);
          ctx.quadraticCurveTo(plot.x + ox + sway, plot.y - 8, plot.x + ox + sway * 1.4, plot.y - 16);
          ctx.stroke();

          ctx.fillStyle =
            cType === 'cafe' ? '#9333ea' :
            cType === 'especias' ? '#e11d48' :
            cType === 'algodon' ? '#65a30d' : '#f5c84c';
          ctx.beginPath();
          ctx.ellipse(plot.x + ox + sway * 1.4, plot.y - 16, 3.2, 5, 0.15, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  drawFishingSpots(ctx, isl, t) {
    for (const spot of isl.resources.fish) {
      const r1 = 10 + ((t * 14) % 20);
      const r2 = 10 + (((t * 14) + 10) % 20);
      ctx.strokeStyle = 'rgba(225, 250, 255, 0.52)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(spot.x, spot.y, r1, r1 * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(spot.x, spot.y, r2, r2 * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Darting fish silhouette
      const fx = spot.x + Math.cos(t * 2.4 + spot.x) * 8;
      const fy = spot.y + Math.sin(t * 2.4 + spot.x) * 4;
      ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.beginPath();
      ctx.ellipse(fx, fy, 7, 3, Math.atan2(Math.cos(t * 2.4), -Math.sin(t * 2.4)), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawAtmosphere(ctx, nightStrength) {
    const tod = state.timeOfDay;
    // Warm golden Mediterranean sunlight wash during afternoon
    if (tod > 0.56 && tod <= 0.76) {
      const warmth = Math.sin(((tod - 0.56) / 0.2) * Math.PI) * 0.16;
      ctx.fillStyle = `rgba(217, 130, 38, ${warmth.toFixed(3)})`;
      ctx.fillRect(0, 0, this.w, this.h);
    }

    // Crisp Aegean twilight/night grading
    if (nightStrength > 0.01) {
      ctx.fillStyle = `rgba(10, 18, 36, ${(nightStrength * 0.42).toFixed(3)})`;
      ctx.fillRect(0, 0, this.w, this.h);
    }

    // Subtle ARPG perimeter vignette focusing attention on hero & terrain
    const vig = ctx.createRadialGradient(
      this.w / 2,
      this.h / 2,
      Math.min(this.w, this.h) * 0.34,
      this.w / 2,
      this.h / 2,
      Math.max(this.w, this.h) * 0.75
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(8, 6, 4, 0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.w, this.h);
  }

  drawMinimap(ctx, world) {
    const isNarrow = this.w < 780;
    const mw = isNarrow ? 90 : 124;
    const mh = isNarrow ? 66 : 90;
    const mx = this.w - mw - 14;
    const my = isNarrow ? 124 : 96;
    const isl = world.island;

    ctx.save();
    // Ornate obsidian & bronze minimap plate
    ctx.fillStyle = 'rgba(15, 12, 9, 0.84)';
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(205, 158, 86, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Island silhouette
    ctx.fillStyle = isl.palette.grass;
    ctx.beginPath();
    ctx.roundRect(mx + 10, my + 8, mw - 20, mh - 16, 12);
    ctx.fill();

    const mapX = (wx) => mx + (wx / isl.size.w) * mw;
    const mapY = (wy) => my + (wy / isl.size.h) * mh;

    // Town buildings (gold squares)
    ctx.fillStyle = '#f5c85b';
    for (const b of isl.buildings) {
      ctx.fillRect(mapX(b.x + b.w / 2) - 2.5, mapY(b.y + b.h / 2) - 2.5, 5, 5);
    }

    // Player constructions (emerald squares)
    ctx.fillStyle = '#56c286';
    for (const c of getIslandConstructions(isl.id)) {
      ctx.fillRect(mapX(c.x) - 2, mapY(c.y) - 2, 4, 4);
    }

    // Active Enemies (crimson dots)
    ctx.fillStyle = '#ef5347';
    for (const en of combat.enemies) {
      if (en.dead) continue;
      ctx.beginPath();
      ctx.arc(mapX(en.x), mapY(en.y), 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hero beacon
    const px = mapX(world.player.x);
    const py = mapY(world.player.y);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5c85b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();
  }
}
