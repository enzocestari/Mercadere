// Visual Effects: Telegraphs, shockwaves, multi-layer slashes, debris/coins, pop numbers & cached torch glows

let cachedTorchGlow = null;

function getTorchGlowSprite() {
  if (cachedTorchGlow) return cachedTorchGlow;
  const size = 128;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const half = size / 2;
  const grad = octx.createRadialGradient(half, half, 3, half, half, half);
  grad.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
  grad.addColorStop(0.35, 'rgba(245, 152, 56, 0.45)');
  grad.addColorStop(0.72, 'rgba(215, 95, 28, 0.14)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  octx.fillStyle = grad;
  octx.fillRect(0, 0, size, size);
  cachedTorchGlow = off;
  return off;
}

export function drawMoveRipple(ctx, moveTarget) {
  if (!moveTarget || moveTarget.ripple <= 0) return;
  const p = 1 - moveTarget.ripple;
  const rx = 10 + p * 22;
  const ry = rx * 0.52;
  ctx.save();
  ctx.strokeStyle = `rgba(245, 200, 91, ${(moveTarget.ripple * 0.85).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(moveTarget.x, moveTarget.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawEnemyTelegraphs(ctx, enemies, timeSec, bounds) {
  for (let i = 0; i < enemies.length; i++) {
    const en = enemies[i];
    if (en.dead || en.windupTimer <= 0 || en.windupDuration <= 0) continue;
    const x = en.telegraphX;
    const y = en.telegraphY;
    const r = en.telegraphRadius || 32;
    if (bounds && (x + r < bounds.minX || x - r > bounds.maxX || y + r < bounds.minY || y - r > bounds.maxY)) {
      continue;
    }

    const progress = Math.max(0, Math.min(1, 1 - en.windupTimer / en.windupDuration));
    const isSlam = en.telegraphKind === 'slam';
    const ry = r * 0.56;

    ctx.save();
    ctx.translate(x, y + 3);

    // Base translúcida de peligro
    ctx.fillStyle = isSlam ? 'rgba(234, 88, 12, 0.16)' : 'rgba(220, 38, 38, 0.15)';
    ctx.beginPath();
    ctx.ellipse(0, 0, r, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Relleno interno que se expande hasta cerrar justo al momento del impacto
    ctx.fillStyle = isSlam
      ? `rgba(249, 115, 22, ${(0.18 + progress * 0.34).toFixed(3)})`
      : `rgba(239, 68, 68, ${(0.18 + progress * 0.32).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * progress, ry * progress, 0, 0, Math.PI * 2);
    ctx.fill();

    // Borde exterior de advertencia
    ctx.strokeStyle = isSlam ? '#fb923c' : '#f87171';
    ctx.lineWidth = isSlam ? 2.6 : 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Anillo pulsante de impacto inminente en el último 30%
    if (progress > 0.7) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.lineDashOffset = -timeSec * 36;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * progress, ry * progress, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }
}

export function drawTargetRing(ctx, target, timeSec) {
  if (!target) return;
  const isEnemy = target.kind === 'enemy';
  const pulse = 1 + Math.sin(timeSec * 6.5) * 0.07;
  const rx = (isEnemy ? 27 : 30) * pulse;
  const ry = rx * 0.5;

  ctx.save();
  ctx.translate(target.x, target.y + 4);

  ctx.fillStyle = isEnemy ? 'rgba(239, 68, 68, 0.14)' : 'rgba(245, 200, 91, 0.13)';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isEnemy ? 'rgba(239, 83, 71, 0.94)' : 'rgba(245, 200, 91, 0.94)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([8, 5]);
  ctx.lineDashOffset = -timeSec * 24;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.strokeStyle = isEnemy ? 'rgba(255, 175, 160, 0.55)' : 'rgba(255, 240, 185, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (isEnemy) {
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(-rx - 2, -1.2, 5, 2.4);
    ctx.fillRect(rx - 3, -1.2, 5, 2.4);
  }

  ctx.restore();
}

export function drawSlashEffects(ctx, slashEffects) {
  for (let i = 0; i < slashEffects.length; i++) {
    const fx = slashEffects[i];
    const alpha = Math.max(0, Math.min(1, fx.life));
    if (alpha <= 0.01) continue;

    ctx.save();
    ctx.translate(fx.x, fx.y);

    if (fx.kind === 'shockwave') {
      const expand = 0.28 + (1 - alpha) * 0.85;
      const rx = fx.radius * expand;
      const ry = rx * 0.56;

      ctx.globalAlpha = alpha * 0.45;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 14 * alpha + 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.95;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3.5 * alpha + 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (fx.kind === 'whirlwind') {
      const expand = 1.06 - alpha * 0.24;
      const rx = fx.radius * expand;
      const ry = fx.radius * 0.64 * expand;

      ctx.globalAlpha = alpha * 0.38;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 18 * alpha + 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.92;
      ctx.lineWidth = 8 * alpha + 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.94, ry * 0.94, 0, 0, Math.PI * 2);
      ctx.stroke();

      const spin = (1 - alpha) * Math.PI * 2.6;
      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 3.2 * alpha + 0.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.82, ry * 0.82, 0, spin, spin + 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.82, ry * 0.82, 0, spin + Math.PI, spin + Math.PI + 1.9);
      ctx.stroke();
    } else {
      const isEnemyArc = fx.kind === 'enemy_arc';
      ctx.rotate(fx.angle);
      const r = fx.radius * (0.7 + (1 - alpha) * 0.14);

      ctx.globalAlpha = alpha * 0.34;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = (isEnemyArc ? 12 : 17) * alpha + 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r, -0.95, 0.95);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = (isEnemyArc ? 6 : 8.5) * alpha + 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.02, -0.88, 0.88);
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = isEnemyArc ? '#fecaca' : '#fffef2';
      ctx.lineWidth = 2.8 * alpha + 0.8;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.06, -0.64, 0.64);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function drawProjectiles(ctx, projectiles) {
  for (let i = 0; i < projectiles.length; i++) {
    const pr = projectiles[i];
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(pr.angle);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.strokeStyle = '#f5ecdc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(5, -3.2);
    ctx.lineTo(5, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export function drawParticles(ctx, particles, bounds) {
  for (let i = 0; i < particles.length; i++) {
    const pt = particles[i];
    if (bounds && (pt.x < bounds.minX || pt.x > bounds.maxX || pt.y < bounds.minY || pt.y > bounds.maxY)) {
      continue;
    }
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
    if (pt.shape === 'coin') {
      ctx.fillStyle = '#ca8a04';
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, 4.2, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.ellipse(pt.x - 0.6, pt.y - 0.5, 2.6, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.shape === 'shard') {
      const s = pt.size * 0.9;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - s * 0.5, pt.y - s * 0.5, s, s * 0.75);
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * 0.58, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawAmbientMotes(ctx, motes, timeSec, isNight, bounds) {
  ctx.fillStyle = isNight ? '#fde047' : '#fff4d4';
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    if (bounds && (m.x < bounds.minX || m.x > bounds.maxX || m.y < bounds.minY || m.y > bounds.maxY)) {
      continue;
    }
    const glow = 0.25 + Math.abs(Math.sin(timeSec * 2 + m.phase)) * 0.55;
    ctx.globalAlpha = isNight ? glow * 0.88 : glow * 0.38;
    ctx.beginPath();
    ctx.arc(m.x, m.y, isNight ? m.size * 1.15 : m.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawFloatingTexts(ctx, texts) {
  if (!texts.length) return;
  ctx.save();
  ctx.textAlign = 'center';
  for (let i = 0; i < texts.length; i++) {
    const ft = texts[i];
    const life = Math.max(0, Math.min(1, ft.life));
    const isHitNum = typeof ft.text === 'string' && ft.text.startsWith('-');
    const pop = life > 0.82 ? 1 + (life - 0.82) * 1.6 : 1;
    const size = Math.round((isHitNum ? 14 : 13) * pop);

    ctx.globalAlpha = life;
    ctx.font = `800 ${size}px Inter, system-ui, sans-serif`;
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = 'rgba(12, 9, 6, 0.92)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.restore();
}

export function drawNightLights(ctx, lights, timeSec, nightStrength, bounds) {
  if (nightStrength <= 0.02 || lights.length === 0) return;
  const sprite = getTorchGlowSprite();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const baseAlpha = 0.44 * nightStrength;
  for (let i = 0; i < lights.length; i++) {
    const l = lights[i];
    const r = l.radius * (0.93 + Math.sin(timeSec * 8.5 + l.x * 0.1) * 0.07);
    if (bounds && (l.x + r < bounds.minX || l.x - r > bounds.maxX || l.y + r < bounds.minY || l.y - r > bounds.maxY)) {
      continue;
    }
    ctx.globalAlpha = baseAlpha;
    ctx.drawImage(sprite, l.x - r, l.y - r, r * 2, r * 2);
  }
  ctx.restore();
}
