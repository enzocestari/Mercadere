// Visual Effects: Titan Quest runic ground rings, slash arcs, arrows, floating numbers & torchlight glows

export function drawMoveRipple(ctx, moveTarget) {
  if (!moveTarget || moveTarget.ripple <= 0) return;
  const p = 1 - moveTarget.ripple;
  const rx = 10 + p * 22;
  const ry = rx * 0.52;
  ctx.save();
  ctx.strokeStyle = `rgba(245, 200, 91, ${moveTarget.ripple * 0.85})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(moveTarget.x, moveTarget.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawTargetRing(ctx, target, timeSec) {
  if (!target) return;
  const isEnemy = target.kind === 'enemy';
  const pulse = 1 + Math.sin(timeSec * 6.5) * 0.08;
  const rx = (isEnemy ? 26 : 30) * pulse;
  const ry = rx * 0.5;

  ctx.save();
  ctx.translate(target.x, target.y + 4);

  // Outer rotating dashed mythic ring
  ctx.strokeStyle = isEnemy ? 'rgba(239, 83, 71, 0.92)' : 'rgba(245, 200, 91, 0.92)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([8, 5]);
  ctx.lineDashOffset = -timeSec * 22;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Inner soft highlight halo
  ctx.setLineDash([]);
  ctx.strokeStyle = isEnemy ? 'rgba(255, 160, 145, 0.45)' : 'rgba(255, 238, 180, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawSlashEffects(ctx, slashEffects) {
  for (const fx of slashEffects) {
    ctx.save();
    ctx.translate(fx.x, fx.y);
    const alpha = Math.max(0, fx.life);

    if (fx.kind === 'whirlwind') {
      // 360-degree golden whirlwind spin ring!
      const expand = 1 - alpha * 0.25;
      ctx.strokeStyle = fx.color;
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = 10 * alpha + 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, fx.radius * expand, fx.radius * 0.65 * expand, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * alpha;
      ctx.beginPath();
      ctx.ellipse(0, 0, fx.radius * 0.78 * expand, fx.radius * 0.5 * expand, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Sweeping melee blade arc
      ctx.rotate(fx.angle);
      ctx.globalAlpha = alpha * 0.88;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 9 * alpha + 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, fx.radius * 0.72, -0.95, 0.95);
      ctx.stroke();

      ctx.strokeStyle = '#fff9e6';
      ctx.lineWidth = 3 * alpha;
      ctx.beginPath();
      ctx.arc(0, 0, fx.radius * 0.78, -0.7, 0.7);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawProjectiles(ctx, projectiles) {
  for (const pr of projectiles) {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(pr.angle);
    // Glowing flame trail
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(0, 0);
    ctx.stroke();
    // Arrow shaft & tip
    ctx.strokeStyle = '#f5ecdc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(8, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawParticles(ctx, particles) {
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawAmbientMotes(ctx, motes, timeSec, isNight) {
  ctx.save();
  for (const m of motes) {
    const glow = 0.25 + Math.abs(Math.sin(timeSec * 2 + m.phase)) * 0.55;
    ctx.globalAlpha = isNight ? glow * 0.9 : glow * 0.42;
    ctx.fillStyle = isNight ? '#fde047' : '#fff4d4';
    ctx.beginPath();
    ctx.arc(m.x, m.y, isNight ? m.size * 1.15 : m.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawFloatingTexts(ctx, texts) {
  ctx.save();
  ctx.font = '800 13px Inter, sans-serif';
  ctx.textAlign = 'center';
  for (const ft of texts) {
    ctx.globalAlpha = Math.max(0, Math.min(1, ft.life));
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(12, 9, 6, 0.9)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.restore();
}

export function drawNightLights(ctx, lights, timeSec, nightStrength) {
  if (nightStrength <= 0.02 || lights.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    const flicker = 0.92 + Math.sin(timeSec * 9 + l.x) * 0.08;
    const r = l.radius * flicker;
    const grad = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, r);
    grad.addColorStop(0, `rgba(255, 196, 102, ${(0.36 * nightStrength).toFixed(3)})`);
    grad.addColorStop(0.5, `rgba(235, 128, 42, ${(0.14 * nightStrength).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(l.x, l.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
