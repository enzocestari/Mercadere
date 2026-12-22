import { GameData, state } from './state.js';

export class Renderer25D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camera = { x: 0, y: 0, shake: 0 };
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

  triggerShake(amount = 6) {
    this.camera.shake = Math.max(this.camera.shake, amount);
  }

  render(world, timeSec) {
    const ctx = this.ctx;
    const isl = world.island;
    if (!isl) return;

    // Cámara suave siguiendo al jugador
    const targetX = world.player.x - this.w / 2;
    const targetY = world.player.y - this.h / 2;
    this.camera.x += (targetX - this.camera.x) * 0.14;
    this.camera.y += (targetY - this.camera.y) * 0.14;

    let sx = 0;
    let sy = 0;
    if (this.camera.shake > 0.2) {
      sx = (Math.random() - 0.5) * this.camera.shake * 2;
      sy = (Math.random() - 0.5) * this.camera.shake * 2;
      this.camera.shake *= 0.84;
    }

    ctx.save();
    // 1. Océano animado
    ctx.fillStyle = isl.palette.water;
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.translate(-Math.round(this.camera.x + sx), -Math.round(this.camera.y + sy));

    this.drawOceanWaves(ctx, isl, timeSec);
    this.drawIslandTerrain(ctx, isl, timeSec);
    this.drawFarmPlots(ctx, world, timeSec);
    this.drawFishingSpots(ctx, world, timeSec);

    // 2. Cola de renderizado 2.5D ordenada por eje Y (Painter's Algorithm)
    const drawList = [];

    for (const b of isl.buildings) {
      drawList.push({ y: b.y + b.h, draw: () => this.drawBuilding25D(ctx, b, timeSec) });
    }

    for (const n of world.nodes) {
      if (n.depleted) continue;
      drawList.push({ y: n.y, draw: () => this.drawResourceNode25D(ctx, n, timeSec) });
    }

    drawList.push({
      y: world.player.y,
      draw: () => this.drawPlayer25D(ctx, world.player)
    });

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    // 3. Partículas y textos flotantes
    this.drawParticles(ctx, world.particles);
    this.drawFloatingTexts(ctx, world.floatingTexts);

    // Indicador de interacción sobre objetivo cercano
    if (world.nearestTarget) {
      this.drawTargetRing(ctx, world.nearestTarget, timeSec);
    }

    ctx.restore();

    // 4. Iluminación atmosférica Día/Noche
    this.drawDayNightOverlay(ctx);

    // 5. Minimapa táctico adaptable
    this.drawMinimap(ctx, world);
  }

  drawOceanWaves(ctx, isl, t) {
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    const step = 90;
    for (let y = -100; y < isl.size.h + 150; y += step) {
      for (let x = -100; x < isl.size.w + 150; x += 140) {
        const waveX = x + Math.sin(t * 1.4 + y * 0.02) * 18;
        ctx.beginPath();
        ctx.moveTo(waveX, y);
        ctx.quadraticCurveTo(waveX + 20, y - 6, waveX + 40, y);
        ctx.stroke();
      }
    }
  }

  drawIslandTerrain(ctx, isl, t) {
    const pad = 110;
    const w = isl.size.w - pad * 2;
    const h = isl.size.h - pad * 2;

    // Espuma de orilla
    const foamPulse = Math.sin(t * 2.2) * 5;
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    this.roundRect(ctx, pad - 14 - foamPulse, pad - 14 - foamPulse, w + 28 + foamPulse * 2, h + 28 + foamPulse * 2, 115);
    ctx.fill();

    // Borde 2.5D de profundidad de isla
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    this.roundRect(ctx, pad, pad + 16, w, h, 100);
    ctx.fill();

    // Playa de arena
    ctx.fillStyle = isl.palette.sand;
    this.roundRect(ctx, pad, pad, w, h, 100);
    ctx.fill();

    // Pasto interior con relieve 2.5D
    ctx.fillStyle = isl.palette.grassDark;
    this.roundRect(ctx, pad + 42, pad + 48, w - 84, h - 84, 78);
    ctx.fill();

    ctx.fillStyle = isl.palette.grass;
    this.roundRect(ctx, pad + 42, pad + 38, w - 84, h - 84, 78);
    ctx.fill();

    // Caminos de adoquín hacia plaza y muelle
    ctx.fillStyle = isl.palette.path;
    this.roundRect(ctx, 590, 400, 60, 355, 16);
    ctx.fill();
    this.roundRect(ctx, 360, 420, 480, 46, 16);
    ctx.fill();

    // Pasarela del muelle sobre el agua
    const dock = isl.buildings.find((b) => b.type === 'dock');
    if (dock) {
      ctx.fillStyle = '#5c2d0c';
      ctx.fillRect(dock.x + 25, dock.y + 40, dock.w - 50, 95);
      ctx.fillStyle = '#92400e';
      for (let py = dock.y + 42; py < dock.y + 130; py += 12) {
        ctx.fillRect(dock.x + 28, py, dock.w - 56, 8);
      }
    }
  }

  drawFarmPlots(ctx, world, t) {
    const farmState = state.farms[world.island.id] || {};
    const now = Date.now();

    world.island.farmPlots.forEach((plot, idx) => {
      // Base de tierra arada 2.5D
      ctx.fillStyle = '#5c3a21';
      this.roundRect(ctx, plot.x - 22, plot.y - 16, 44, 34, 6);
      ctx.fill();
      ctx.fillStyle = '#784c2a';
      for (let r = -10; r <= 10; r += 8) {
        ctx.fillRect(plot.x - 17, plot.y + r, 34, 4);
      }

      const crop = farmState[idx];
      if (!crop) return;

      const elapsed = (now - crop.plantedAt) / 1000;
      const pct = Math.min(1, elapsed / crop.growSeconds);
      const sway = Math.sin(t * 3 + idx) * 2;

      if (pct < 0.4) {
        ctx.fillStyle = '#84cc16';
        ctx.beginPath();
        ctx.arc(plot.x - 8, plot.y, 4, 0, Math.PI * 2);
        ctx.arc(plot.x + 8, plot.y + 3, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (pct < 1) {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(plot.x - 10 + sway * 0.4, plot.y - 12, 6, 16);
        ctx.fillRect(plot.x + 4 + sway * 0.4, plot.y - 14, 6, 18);
      } else {
        const outItem = GameData.itemMap[crop.growsInto];
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(plot.x + sway, plot.y - 10, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(outItem ? outItem.icon : '🌾', plot.x + sway, plot.y - 4);
      }
    });
  }

  drawFishingSpots(ctx, world, t) {
    for (const spot of world.island.resources.fish) {
      const r1 = 10 + ((t * 14) % 18);
      const r2 = 10 + (((t * 14) + 9) % 18);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, r1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, r2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🐟', spot.x, spot.y + Math.sin(t * 3) * 3);
    }
  }

  drawBuilding25D(ctx, b, t) {
    // Sombra proyectada
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    this.roundRect(ctx, b.x + 10, b.y + 18, b.w, b.h, 10);
    ctx.fill();

    // Pared frontal 2.5D
    ctx.fillStyle = '#e2e8f0';
    this.roundRect(ctx, b.x, b.y + 18, b.w, b.h - 10, 8);
    ctx.fill();

    // Puerta
    ctx.fillStyle = '#451a03';
    this.roundRect(ctx, b.x + b.w / 2 - 12, b.y + b.h - 24, 24, 30, 4);
    ctx.fill();

    // Techo extruido 2.5D
    ctx.fillStyle = b.color;
    this.roundRect(ctx, b.x - 6, b.y - 16, b.w + 12, 48, 10);
    ctx.fill();

    // Franjas de toldo si es mercado
    if (b.type === 'market') {
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      for (let sx = b.x; sx < b.x + b.w; sx += 24) {
        ctx.fillRect(sx, b.y - 14, 12, 44);
      }
    }

    // Letrero flotante
    const bob = Math.sin(t * 2.5 + b.x) * 2.5;
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    this.roundRect(ctx, b.x + b.w / 2 - 48, b.y - 44 + bob, 96, 22, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${b.icon} ${b.label}`, b.x + b.w / 2, b.y - 29 + bob);
  }

  drawResourceNode25D(ctx, n, t) {
    const shakeX = n.hitFlash > 0 ? Math.sin(t * 60) * 4 : 0;
    const x = n.x + shakeX;
    const y = n.y;

    // Sombra
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    if (n.kind === 'tree') {
      const sway = Math.sin(t * 2 + n.x) * 2.5;
      ctx.fillStyle = n.item === 'ebano' ? '#292524' : '#78350f';
      ctx.fillRect(x - 6, y - 24, 12, 28);

      const colors = {
        roble: ['#15803d', '#22c55e'],
        pino: ['#065f46', '#10b981'],
        caoba: ['#166534', '#4ade80'],
        ebano: ['#3b0764', '#6b21a8']
      }[n.item] || ['#15803d', '#22c55e'];

      ctx.fillStyle = colors[0];
      ctx.beginPath();
      ctx.arc(x + sway, y - 34, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = colors[1];
      ctx.beginPath();
      ctx.arc(x - 4 + sway, y - 40, 18, 0, Math.PI * 2);
      ctx.fill();
    } else if (n.kind === 'rock') {
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(x - 22, y + 4);
      ctx.lineTo(x - 16, y - 20);
      ctx.lineTo(x + 4, y - 26);
      ctx.lineTo(x + 22, y - 10);
      ctx.lineTo(x + 18, y + 6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(x - 16, y - 20);
      ctx.lineTo(x + 4, y - 26);
      ctx.lineTo(x + 10, y - 6);
      ctx.lineTo(x - 10, y - 2);
      ctx.closePath();
      ctx.fill();

      const veinColor = {
        piedra: '#cbd5e1',
        cobre: '#f97316',
        hierro: '#94a3b8',
        oro_mineral: '#facc15',
        mitril: '#38bdf8'
      }[n.item] || '#fff';

      ctx.fillStyle = veinColor;
      ctx.fillRect(x - 8, y - 16, 6, 6);
      ctx.fillRect(x + 4, y - 10, 7, 5);
    }

    if (n.hp < n.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x - 18, y - 58, 36, 5);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x - 18, y - 58, 36 * (n.hp / n.maxHp), 5);
    }
  }

  drawPlayer25D(ctx, p) {
    const bob = p.moving ? Math.abs(Math.sin(p.walkCycle * 10)) * 4 : 0;

    // Sombra
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 6, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Piernas animadas
    const step = p.moving ? Math.sin(p.walkCycle * 10) * 5 : 0;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(p.x - 7, p.y - 8 + step * 0.4, 5, 12);
    ctx.fillRect(p.x + 2, p.y - 8 - step * 0.4, 5, 12);

    // Mochila mercante
    ctx.fillStyle = '#92400e';
    this.roundRect(ctx, p.x - 12, p.y - 26 - bob, 24, 16, 5);
    ctx.fill();

    // Túnica
    ctx.fillStyle = '#0284c7';
    this.roundRect(ctx, p.x - 9, p.y - 25 - bob, 18, 19, 6);
    ctx.fill();

    // Cabeza
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 32 - bob, 9, 0, Math.PI * 2);
    ctx.fill();

    // Sombrero de capitán
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 38 - bob, 14, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d97706';
    this.roundRect(ctx, p.x - 8, p.y - 45 - bob, 16, 8, 4);
    ctx.fill();

    // Animación de herramienta
    if (p.swingTimer > 0) {
      ctx.save();
      ctx.translate(p.x + p.facing * 12, p.y - 20 - bob);
      ctx.rotate(p.facing * (0.8 - p.swingTimer * 4));
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.swingIcon || '🪓', 0, -6);
      ctx.restore();
    }
  }

  drawTargetRing(ctx, target, t) {
    const pulse = 1 + Math.sin(t * 6) * 0.1;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(target.x, target.y + 4, 26 * pulse, 13 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawParticles(ctx, particles) {
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  drawFloatingTexts(ctx, texts) {
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    for (const ft of texts) {
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.fillStyle = '#0f172a';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  drawDayNightOverlay(ctx) {
    const tod = state.timeOfDay;
    let alpha = 0;
    let color = '15, 23, 42';
    if (tod > 0.65 && tod <= 0.8) {
      alpha = ((tod - 0.65) / 0.15) * 0.25;
      color = '180, 83, 9';
    } else if (tod > 0.8 || tod < 0.15) {
      alpha = 0.36;
      color = '10, 18, 42';
    }
    if (alpha > 0.01) {
      ctx.fillStyle = `rgba(${color}, ${alpha.toFixed(2)})`;
      ctx.fillRect(0, 0, this.w, this.h);
    }
  }

  drawMinimap(ctx, world) {
    const isNarrow = this.w < 680;
    const mw = isNarrow ? 84 : 100;
    const mh = isNarrow ? 62 : 72;
    const mx = 12;
    const my = isNarrow ? 132 : 104;
    const isl = world.island;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    this.roundRect(ctx, mx, my, mw, mh, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = isl.palette.grass;
    this.roundRect(ctx, mx + 9, my + 7, mw - 18, mh - 14, 10);
    ctx.fill();

    ctx.fillStyle = '#facc15';
    for (const b of isl.buildings) {
      const bx = mx + (b.x / isl.size.w) * mw;
      const by = my + (b.y / isl.size.h) * mh;
      ctx.fillRect(bx, by, 4, 4);
    }

    const px = mx + (world.player.x / isl.size.w) * mw;
    const py = my + (world.player.y / isl.size.h) * mh;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(px, py, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
