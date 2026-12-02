import { ARENA_BOUNDS, PALETTE, SCREEN_HEIGHT, SCREEN_WIDTH } from './config.js';
import { findNearestThreat } from './combat.js';
import {
  renderBottomCornerHud,
  renderGameOverOverlay,
  renderPauseOverlay,
  renderTitleScreen,
  renderTopArcadeHud,
  renderWaveBanner,
} from './hud.js';

function traceArenaOctagon(ctx) {
  const { left, right, top, bottom, cornerCut } = ARENA_BOUNDS;
  ctx.beginPath();
  ctx.moveTo(left + cornerCut, top);
  ctx.lineTo(right - cornerCut, top);
  ctx.lineTo(right, top + cornerCut);
  ctx.lineTo(right, bottom - cornerCut);
  ctx.lineTo(right - cornerCut, bottom);
  ctx.lineTo(left + cornerCut, bottom);
  ctx.lineTo(left, bottom - cornerCut);
  ctx.lineTo(left, top + cornerCut);
  ctx.closePath();
}

function renderArenaBackdrop(ctx, world, effects, pulseTime) {
  ctx.fillStyle = PALETTE.bgDeep;
  ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

  ctx.save();
  traceArenaOctagon(ctx);
  const grad = ctx.createRadialGradient(
    ARENA_BOUNDS.centerX,
    ARENA_BOUNDS.centerY,
    30,
    ARENA_BOUNDS.centerX,
    ARENA_BOUNDS.centerY,
    620,
  );
  grad.addColorStop(0, '#0c1730');
  grad.addColorStop(0.65, '#070d1d');
  grad.addColorStop(1, '#040813');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.clip();

  // Blueprint grid lines
  ctx.strokeStyle = PALETTE.gridLine;
  ctx.lineWidth = 1;
  for (let x = ARENA_BOUNDS.left; x <= ARENA_BOUNDS.right; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, ARENA_BOUNDS.top);
    ctx.lineTo(x, ARENA_BOUNDS.bottom);
    ctx.stroke();
  }
  for (let y = ARENA_BOUNDS.top; y <= ARENA_BOUNDS.bottom; y += 64) {
    ctx.beginPath();
    ctx.moveTo(ARENA_BOUNDS.left, y);
    ctx.lineTo(ARENA_BOUNDS.right, y);
    ctx.stroke();
  }

  // Concentric capacitor rings
  for (const r of [110, 235, 365]) {
    ctx.beginPath();
    ctx.arc(ARENA_BOUNDS.centerX, ARENA_BOUNDS.centerY, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.085)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Central Reactor Wave Progress Ring & Blueprint Emblem
  const remaining = world.enemies.length + world.spawnQueue.length;
  const totalWave = Math.max(1, world.waveTotalHostiles || 8);
  const progress = Math.max(0.06, Math.min(1, 1 - remaining / totalWave));
  ctx.beginPath();
  ctx.arc(
    ARENA_BOUNDS.centerX,
    ARENA_BOUNDS.centerY,
    110,
    -Math.PI * 0.5,
    -Math.PI * 0.5 + Math.PI * 2 * progress,
  );
  ctx.strokeStyle = world.isBossWave ? 'rgba(255, 46, 85, 0.28)' : 'rgba(0, 240, 255, 0.26)';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(137, 180, 232, 0.12)';
  ctx.font = '900 32px Consolas, monospace';
  ctx.fillText(`SECTOR ${String(world.wave).padStart(2, '0')}`, ARENA_BOUNDS.centerX, ARENA_BOUNDS.centerY + 10);

  // Ambient charge motes
  for (const node of effects.ambientNodes) {
    const glow = 0.24 + 0.18 * Math.sin(node.phase + pulseTime);
    ctx.fillStyle = `rgba(94, 246, 255, ${glow.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(node.x, node.y, node.size, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Arena chamfered border + high-voltage induction pylons
  const overdrive = world.riskMultiplier >= 4;
  ctx.save();
  ctx.shadowColor = overdrive ? 'rgba(255, 200, 59, 0.42)' : 'rgba(0, 240, 255, 0.34)';
  ctx.shadowBlur = 14;
  traceArenaOctagon(ctx);
  ctx.strokeStyle = overdrive ? '#d9a438' : '#2d74be';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  const pylons = [
    { x: ARENA_BOUNDS.left + ARENA_BOUNDS.cornerCut, y: ARENA_BOUNDS.top },
    { x: ARENA_BOUNDS.right - ARENA_BOUNDS.cornerCut, y: ARENA_BOUNDS.top },
    { x: ARENA_BOUNDS.left + ARENA_BOUNDS.cornerCut, y: ARENA_BOUNDS.bottom },
    { x: ARENA_BOUNDS.right - ARENA_BOUNDS.cornerCut, y: ARENA_BOUNDS.bottom },
    { x: ARENA_BOUNDS.centerX, y: ARENA_BOUNDS.top },
    { x: ARENA_BOUNDS.centerX, y: ARENA_BOUNDS.bottom },
    { x: ARENA_BOUNDS.left, y: ARENA_BOUNDS.centerY },
    { x: ARENA_BOUNDS.right, y: ARENA_BOUNDS.centerY },
  ];
  for (const p of pylons) {
    ctx.fillStyle = overdrive ? '#ffc83b' : '#00f0ff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function renderArcCoils(ctx, arcCoils, pulseTime) {
  for (const coil of arcCoils) {
    const fade = Math.max(0, coil.life / coil.maxLife);
    ctx.save();
    ctx.strokeStyle = `rgba(0, 240, 255, ${(0.28 * fade).toFixed(3)})`;
    ctx.lineWidth = coil.width * 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(coil.x1, coil.y1);
    ctx.lineTo(coil.x2, coil.y2);
    ctx.stroke();

    // Jagged electric core
    const segments = 9;
    const dx = coil.x2 - coil.x1;
    const dy = coil.y2 - coil.y1;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    ctx.beginPath();
    ctx.moveTo(coil.x1, coil.y1);
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const wave = Math.sin(pulseTime * 38 + i * 2.3 + coil.id) * 8 * fade;
      ctx.lineTo(coil.x1 + dx * t + nx * wave, coil.y1 + dy * t + ny * wave);
    }
    ctx.lineTo(coil.x2, coil.y2);
    ctx.strokeStyle = '#dffeff';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Anchor pylons
    for (const pt of [
      { x: coil.x1, y: coil.y1 },
      { x: coil.x2, y: coil.y2 },
    ]) {
      ctx.fillStyle = '#ffc83b';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5.5 * fade + 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function renderPickups(ctx, surgeCores, powerups, pulseTime) {
  for (const core of surgeCores) {
    const blink = core.life < 1.2 && Math.floor(core.life * 12) % 2 === 0 ? 0.35 : 1;
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.translate(core.x, core.y);
    ctx.rotate(pulseTime * 4 + core.id);
    ctx.fillStyle = core.isHighRisk ? '#ffd84d' : '#5ef6ff';
    const r = core.radius;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  for (const item of powerups) {
    const pulse = 1 + 0.1 * Math.sin(pulseTime * 6 + item.id);
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = item.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = 'rgba(8, 16, 34, 0.92)';
    ctx.beginPath();
    ctx.arc(0, 0, item.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 10px Consolas, monospace';
    ctx.fillText(item.shortTag, 0, 4);
    ctx.restore();
  }
}

function renderEnemySprite(ctx, enemy, pulseTime) {
  // Telegraph lines drawn behind enemy body
  if (enemy.kind === 'lancer' && enemy.state === 'telegraph') {
    const urgency = 1 - enemy.stateTimer / 0.78;
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = urgency > 0.72 ? '#ffffff' : 'rgba(255, 136, 48, 0.85)';
    ctx.lineWidth = 2 + urgency * 2.2;
    ctx.beginPath();
    ctx.moveTo(enemy.x, enemy.y);
    ctx.lineTo(enemy.telegraphX, enemy.telegraphY);
    ctx.stroke();
    ctx.restore();
  }

  if (enemy.isBoss && enemy.beamState !== 'idle') {
    const bx = enemy.x + Math.cos(enemy.beamAngle) * 1100;
    const by = enemy.y + Math.sin(enemy.beamAngle) * 1100;
    ctx.save();
    if (enemy.beamState === 'telegraph') {
      ctx.setLineDash([14, 10]);
      ctx.strokeStyle = 'rgba(255, 46, 85, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(enemy.x, enemy.y);
      ctx.lineTo(bx, by);
      ctx.stroke();
    } else {
      ctx.shadowColor = '#ff2e55';
      ctx.shadowBlur = 20;
      ctx.strokeStyle = '#ff2e55';
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(enemy.x, enemy.y);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.strokeStyle = '#fff3f6';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(enemy.x, enemy.y);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(enemy.x, enemy.y);

  const fillMain = enemy.hitFlash > 0.76 ? '#ffffff' : enemy.color;
  const strokeMain = enemy.hitFlash > 0.35 ? '#ffffff' : '#ffe6ee';

  if (enemy.kind === 'spindle' || enemy.kind === 'mite') {
    ctx.rotate(enemy.spin * 1.6);
    const r = enemy.radius;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI * 0.5) * i;
      const outerX = Math.cos(a) * r * 1.18;
      const outerY = Math.sin(a) * r * 1.18;
      const innerX = Math.cos(a + Math.PI * 0.25) * r * 0.44;
      const innerY = Math.sin(a + Math.PI * 0.25) * r * 0.44;
      if (i === 0) ctx.moveTo(outerX, outerY);
      else ctx.lineTo(outerX, outerY);
      ctx.lineTo(innerX, innerY);
    }
    ctx.closePath();
    ctx.fillStyle = fillMain;
    ctx.fill();
    ctx.strokeStyle = strokeMain;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#fff5f8';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.kind === 'lancer') {
    ctx.rotate(enemy.angle);
    const r = enemy.radius;
    ctx.beginPath();
    ctx.moveTo(r * 1.35, -3.5);
    ctx.lineTo(-r * 0.85, -r * 0.92);
    ctx.lineTo(-r * 0.42, 0);
    ctx.lineTo(-r * 0.85, r * 0.92);
    ctx.lineTo(r * 1.35, 3.5);
    ctx.lineTo(r * 0.35, 0);
    ctx.closePath();
    ctx.fillStyle = fillMain;
    ctx.fill();
    ctx.strokeStyle = '#fff2d6';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (enemy.state === 'telegraph') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(r * 0.88, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (enemy.kind === 'weaver') {
    ctx.rotate(enemy.spin * 0.8);
    const r = enemy.radius;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fillMain;
    ctx.fill();
    ctx.strokeStyle = '#f8dcff';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#180828';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd84d';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.kind === 'bulwark') {
    ctx.rotate(enemy.angle);
    const r = enemy.radius;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
    ctx.fillStyle = fillMain;
    ctx.fill();
    ctx.strokeStyle = '#ffd8d0';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Heavy directional front shield arc
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.18, -1.05, 1.05);
    ctx.strokeStyle = '#70f8ff';
    ctx.lineWidth = 5.5;
    ctx.stroke();
  } else if (enemy.kind === 'conduit') {
    ctx.rotate(enemy.angle);
    const r = enemy.radius;
    for (let arm = 0; arm < 4; arm++) {
      const a = (Math.PI * 0.5) * arm;
      ctx.strokeStyle = '#ffd84d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (r + 5), Math.sin(a) * (r + 5));
      ctx.stroke();

      ctx.fillStyle = '#ff61a6';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (r + 5), Math.sin(a) * (r + 5), 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = fillMain;
    ctx.fill();
    ctx.strokeStyle = '#fff0f7';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = '#ffc83b';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.isBoss) {
    // Orbiting shield pylons
    if (enemy.pylons) {
      for (const pylon of enemy.pylons) {
        if (!pylon.alive) continue;
        const pAng = enemy.angle + pylon.angleOffset;
        const px = Math.cos(pAng) * 66;
        const py = Math.sin(pAng) * 66;
        ctx.strokeStyle = 'rgba(255, 150, 54, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(px, py);
        ctx.stroke();

        ctx.fillStyle = '#ff9636';
        ctx.beginPath();
        ctx.arc(px, py, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff5dc';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    ctx.rotate(enemy.angle);
    const r = enemy.radius;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i;
      const rad = i % 2 === 0 ? r * 1.08 : r * 0.82;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fillMain;
    ctx.fill();
    ctx.strokeStyle = '#ffe5eb';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#ffc83b';
    ctx.beginPath();
    ctx.arc(0, 0, 15 + Math.sin(pulseTime * 7) * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mini health bar on damaged heavy units
  if (!enemy.isBoss && enemy.hp < enemy.maxHp && enemy.maxHp >= 40) {
    ctx.rotate(-enemy.angle);
    const bw = 34;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(-bw * 0.5, -enemy.radius - 12, bw, 4);
    ctx.fillStyle = '#ff4f6e';
    ctx.fillRect(-bw * 0.5, -enemy.radius - 12, bw * Math.max(0, enemy.hp / enemy.maxHp), 4);
  }

  ctx.restore();
}

function renderPlayerCraft(ctx, world, nearestThreat, pulseTime) {
  const { player } = world;
  const invulnBlink = player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0;

  // Player thruster motion ribbon
  if (player.trail && player.trail.length > 1) {
    for (let i = 0; i < player.trail.length - 1; i++) {
      const pt = player.trail[i];
      const next = player.trail[i + 1];
      const alpha = ((i + 1) / player.trail.length) * 0.35;
      ctx.strokeStyle =
        player.overclockTimer > 0
          ? `rgba(255, 200, 59, ${alpha.toFixed(3)})`
          : `rgba(0, 240, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 2 + (i / player.trail.length) * 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(next.x, next.y);
      ctx.stroke();
    }
  }

  ctx.save();
  ctx.translate(player.x, player.y);

  // Outer Graze Risk Zone Ring
  ctx.beginPath();
  ctx.arc(0, 0, player.grazeRadius, 0, Math.PI * 2);
  ctx.strokeStyle =
    world.riskMultiplier >= 4
      ? 'rgba(255, 200, 59, 0.34)'
      : 'rgba(0, 240, 255, 0.22)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Nearest-threat directional warning arc on player's graze ring
  if (nearestThreat) {
    const threatAng = Math.atan2(nearestThreat.y - player.y, nearestThreat.x - player.x);
    const urgency = Math.max(0.25, 1 - nearestThreat.dist / 320);
    ctx.beginPath();
    ctx.arc(0, 0, player.grazeRadius + 4, threatAng - 0.36, threatAng + 0.36);
    ctx.strokeStyle = `rgba(255, 46, 85, ${(0.45 + urgency * 0.55).toFixed(2)})`;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  // Aegis Shield bubble
  if (player.aegisShield) {
    ctx.beginPath();
    ctx.arc(0, 0, 26 + Math.sin(pulseTime * 6) * 1.5, 0, Math.PI * 2);
    ctx.strokeStyle = '#2dff88';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  if (!invulnBlink) {
    ctx.rotate(player.aimAngle);

    // Thruster flame
    const flame = 10 + Math.sin(pulseTime * 42) * 4;
    ctx.fillStyle = player.overclockTimer > 0 ? '#ffc83b' : '#00f0ff';
    ctx.beginPath();
    ctx.moveTo(-11, -5);
    ctx.lineTo(-11 - flame, 0);
    ctx.lineTo(-11, 5);
    ctx.closePath();
    ctx.fill();

    // Interceptor gull-wing hull
    ctx.beginPath();
    ctx.moveTo(19, 0);
    ctx.lineTo(-10, 14);
    ctx.lineTo(-5, 4);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-5, -4);
    ctx.lineTo(-10, -14);
    ctx.closePath();
    ctx.fillStyle = '#0b2239';
    ctx.fill();
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Bright cockpit core (shows exact hitbox center!)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(1, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();

    if (player.muzzleFlash > 0) {
      ctx.fillStyle = '#ffe680';
      ctx.beginPath();
      ctx.arc(21, 0, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  // Highlight ring around the single nearest lethal threat so the eye tracks it immediately
  if (nearestThreat && world.mode === 'playing') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 46, 85, 0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(nearestThreat.x, nearestThreat.y, nearestThreat.radius + 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function renderProjectilesAndEffects(ctx, world, effects) {
  for (const bolt of world.playerBolts) {
    ctx.save();
    if (bolt.prevX !== undefined) {
      ctx.strokeStyle = bolt.isCounterSpark ? 'rgba(255, 216, 77, 0.45)' : 'rgba(0, 240, 255, 0.38)';
      ctx.lineWidth = bolt.isCounterSpark ? 6 : 4;
      ctx.beginPath();
      ctx.moveTo(bolt.prevX, bolt.prevY);
      ctx.lineTo(bolt.x, bolt.y);
      ctx.stroke();
    }
    ctx.translate(bolt.x, bolt.y);
    ctx.rotate(bolt.angle);
    if (bolt.isCounterSpark) {
      ctx.fillStyle = '#ffd84d';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-10, 0);
      ctx.lineTo(0, -6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, -2, 10, 4);
    } else {
      ctx.fillStyle = bolt.color;
      ctx.fillRect(-11, -2.8, 22, 5.6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, -1.3, 13, 2.6);
    }
    ctx.restore();
  }

  for (const shot of world.enemyProjectiles) {
    ctx.save();
    ctx.translate(shot.x, shot.y);
    if (shot.isLance) {
      const ang = Math.atan2(shot.vy, shot.vx);
      ctx.rotate(ang);
      ctx.fillStyle = shot.color;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-10, 5.5);
      ctx.lineTo(-10, -5.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-5, -2, 13, 4);
    } else {
      ctx.fillStyle = shot.color;
      ctx.beginPath();
      ctx.arc(0, 0, shot.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff2f5';
      ctx.beginPath();
      ctx.arc(0, 0, shot.radius * 0.44, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (const wave of effects.shockwaves) {
    const t = 1 - wave.life / wave.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.strokeStyle = wave.color;
    ctx.lineWidth = wave.lineWidth;
    ctx.beginPath();
    ctx.arc(wave.x, wave.y, wave.maxRadius * t, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const arc of effects.lightningArcs) {
    const alpha = Math.max(0, arc.life / arc.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = arc.color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    arc.points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
    ctx.restore();
  }

  for (const p of effects.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const ft of effects.floatingTexts) {
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.35);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${Math.round(14 * ft.scale)}px Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#040812';
    ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}

function renderCrosshairAndFatalCallout(ctx, world, pointer) {
  if (world.fatalMarker && world.fatalMarker.timer > 0) {
    const fm = world.fatalMarker;
    const labelX = Math.max(175, Math.min(SCREEN_WIDTH - 175, fm.x));
    const labelY = Math.max(116, Math.min(712, fm.y - 34));
    ctx.save();
    ctx.strokeStyle = '#ff2e55';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(fm.x, fm.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ff98aa';
    ctx.font = '900 13px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`HIT BY: ${fm.label}`, labelX, labelY);
    ctx.restore();
  }

  if (world.mode === 'playing') {
    ctx.save();
    ctx.translate(pointer.x, pointer.y);
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.stroke();
    for (const [dx, dy] of [
      [16, 0],
      [-16, 0],
      [0, 16],
      [0, -16],
    ]) {
      ctx.beginPath();
      ctx.moveTo(dx * 0.45, dy * 0.45);
      ctx.lineTo(dx, dy);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function renderArcadeFrame(ctx, world, effects, input, audioMuted, pulseTime) {
  ctx.save();
  ctx.translate(effects.shakeOffsetX, effects.shakeOffsetY);

  renderArenaBackdrop(ctx, world, effects, pulseTime);
  renderArcCoils(ctx, world.arcCoils, pulseTime);
  renderPickups(ctx, world.surgeCores, world.powerups, pulseTime);

  for (const enemy of world.enemies) {
    renderEnemySprite(ctx, enemy, pulseTime);
  }

  const nearestThreat = world.mode === 'playing' ? findNearestThreat(world) : null;
  if (world.mode !== 'gameover') {
    renderPlayerCraft(ctx, world, nearestThreat, pulseTime);
  }

  renderProjectilesAndEffects(ctx, world, effects);
  renderCrosshairAndFatalCallout(ctx, world, input.pointer);

  if (effects.flashAlpha > 0) {
    ctx.fillStyle = effects.flashColor;
    ctx.globalAlpha = effects.flashAlpha;
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  // Persistent Arcade Cabinet Top & Corner HUDs (always visible in every state!)
  renderTopArcadeHud(ctx, world);
  renderBottomCornerHud(ctx, world, audioMuted);
  renderWaveBanner(ctx, world);

  if (world.mode === 'title') {
    renderTitleScreen(ctx, world, pulseTime);
  } else if (world.mode === 'paused') {
    renderPauseOverlay(ctx);
  } else if (world.mode === 'gameover') {
    renderGameOverOverlay(ctx, world, pulseTime);
  }
}
