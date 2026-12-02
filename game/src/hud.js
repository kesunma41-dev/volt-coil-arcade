import { ARENA_BOUNDS, PALETTE, PLAYER_CONFIG, RISK_SCORING, SCREEN_HEIGHT, SCREEN_WIDTH } from './config.js';

function formatScore(value) {
  const raw = Math.max(0, Math.floor(value));
  if (raw >= 1000000) {
    return raw.toLocaleString('en-US');
  }
  const six = String(raw).padStart(6, '0');
  return `${six.slice(0, 3)},${six.slice(3)}`;
}

function drawChamferBox(ctx, x, y, w, h, cut, fill, stroke, lineWidth = 2) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w - cut, y);
  ctx.lineTo(x + w, y + cut);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x + cut, y + h);
  ctx.lineTo(x, y + h - cut);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawMiniShipIcon(ctx, cx, cy, scale = 1, active = true) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(10, 9);
  ctx.lineTo(3, 5);
  ctx.lineTo(0, 9);
  ctx.lineTo(-3, 5);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.fillStyle = active ? '#00f0ff' : 'rgba(137, 167, 204, 0.2)';
  ctx.fill();
  ctx.strokeStyle = active ? '#e8ffff' : 'rgba(137, 167, 204, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

export function renderTopArcadeHud(ctx, world) {
  // Top header backdrop
  ctx.fillStyle = 'rgba(7, 12, 26, 0.94)';
  ctx.fillRect(0, 0, SCREEN_WIDTH, 82);
  ctx.strokeStyle = '#1f3f6e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 82);
  ctx.lineTo(SCREEN_WIDTH, 82);
  ctx.stroke();

  // 1. Top-Left: WAVE NUMBER BADGE
  const waveColor = world.isBossWave ? PALETTE.threatRed : PALETTE.playerCyan;
  drawChamferBox(ctx, 20, 10, 312, 62, 10, 'rgba(12, 22, 44, 0.95)', waveColor, 2.2);
  ctx.fillStyle = waveColor;
  ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WAVE', 36, 30);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px Consolas, "Courier New", monospace';
  ctx.fillText(String(world.wave).padStart(2, '0'), 34, 63);

  ctx.fillStyle = world.isBossWave ? '#ff98aa' : '#9ec4eb';
  ctx.font = '700 12.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(world.waveTitle.slice(0, 27), 98, 43);
  const remainingCount = world.enemies.length + world.spawnQueue.length;
  ctx.fillStyle = '#ffc83b';
  ctx.font = '700 12px Consolas, monospace';
  ctx.fillText(`HOSTILES: ${String(remainingCount).padStart(2, '0')}`, 98, 62);

  // 2. Top-Center: PRIMARY ARCADE SCORE & HIGH SCORE
  drawChamferBox(ctx, 376, 8, 528, 66, 12, 'rgba(10, 19, 39, 0.96)', '#35649e', 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#89b4e8';
  ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SCORE', 548, 25);

  ctx.save();
  ctx.shadowColor = 'rgba(255, 200, 59, 0.45)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#ffd452';
  ctx.font = '900 37px Consolas, "Courier New", monospace';
  ctx.fillText(formatScore(world.score), 548, 62);
  ctx.restore();

  const liveHigh = Math.max(world.highScore, world.score);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7da2cc';
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('HIGH SCORE', 726, 27);
  ctx.fillStyle = '#e6f4ff';
  ctx.font = '800 22px Consolas, "Courier New", monospace';
  ctx.fillText(formatScore(liveHigh), 726, 56);

  // 3. Top-Right: RISK MULTIPLIER & ACTIVE POWER-UPS
  const multActive = world.riskMultiplier > 1.05;
  const multBorder = world.riskMultiplier >= 6 ? '#ffc83b' : multActive ? '#00f0ff' : '#2a4a78';
  drawChamferBox(ctx, 944, 10, 314, 62, 10, 'rgba(12, 22, 44, 0.95)', multBorder, 2.2);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#9ec4eb';
  ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('RISK MULTIPLIER', 960, 28);

  ctx.fillStyle = world.riskMultiplier >= 4 ? '#ffc83b' : '#5ef6ff';
  ctx.font = '900 29px Consolas, "Courier New", monospace';
  ctx.fillText(`x${world.riskMultiplier.toFixed(1)}`, 960, 60);

  // Decay meter bar
  const holdFrac = Math.max(0, Math.min(1, world.multiplierHoldTimer / RISK_SCORING.decayDelay));
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(1078, 22, 162, 10);
  ctx.fillStyle = world.riskMultiplier >= 4 ? '#ffc83b' : '#00f0ff';
  ctx.fillRect(1078, 22, 162 * holdFrac, 10);

  // Active Power-Up tags
  const tags = [];
  if (world.player.tripleCoilTimer > 0) {
    tags.push({ text: `3X BOLT ${world.player.tripleCoilTimer.toFixed(0)}s`, color: '#00f0ff' });
  }
  if (world.player.overclockTimer > 0) {
    tags.push({ text: `OVERCLOCK ${world.player.overclockTimer.toFixed(0)}s`, color: '#ffc83b' });
  }
  if (world.player.aegisShield) {
    tags.push({ text: 'AEGIS SHIELD', color: '#2dff88' });
  }

  if (tags.length === 0) {
    ctx.fillStyle = '#7c9ec4';
    ctx.font = '700 11px Consolas, monospace';
    ctx.fillText('GRAZE SHOTS = +RISK', 1078, 55);
  } else {
    let tx = 1078;
    ctx.font = '800 11px Consolas, monospace';
    for (const t of tags.slice(0, 2)) {
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, tx, 55);
      tx += 86;
    }
  }
}

export function renderBottomCornerHud(ctx, world, audioMuted) {
  ctx.fillStyle = 'rgba(7, 12, 26, 0.94)';
  ctx.fillRect(0, 740, SCREEN_WIDTH, 60);
  ctx.strokeStyle = '#1f3f6e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 740);
  ctx.lineTo(SCREEN_WIDTH, 740);
  ctx.stroke();

  // Bottom-Left Corner: LIVES & CREDITS COUNTER
  drawChamferBox(ctx, 20, 747, 374, 46, 8, 'rgba(12, 24, 48, 0.95)', '#295894', 1.8);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fb8e8';
  ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('LIVES', 34, 775);

  for (let i = 0; i < PLAYER_CONFIG.maxLives; i++) {
    drawMiniShipIcon(ctx, 92 + i * 23, 770, 0.95, i < world.lives);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 17px Consolas, monospace';
  ctx.fillText(`x${Math.max(0, world.lives)}`, 210, 776);

  ctx.strokeStyle = 'rgba(137, 180, 232, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(248, 755);
  ctx.lineTo(248, 785);
  ctx.stroke();

  ctx.fillStyle = '#ffc83b';
  ctx.font = '900 15px Consolas, monospace';
  ctx.fillText(`CREDITS: ${String(world.credits).padStart(2, '0')}`, 260, 776);

  // Bottom-Center: BOSS ARMOR BAR or TACTICAL CONTROLS BAR
  const activeBoss = world.enemies.find((e) => e.isBoss);
  if (activeBoss) {
    drawChamferBox(ctx, 408, 747, 464, 46, 8, 'rgba(34, 10, 22, 0.95)', '#ff2e55', 2);
    const hpFrac = Math.max(0, activeBoss.hp / activeBoss.maxHp);
    ctx.fillStyle = 'rgba(255, 46, 85, 0.2)';
    ctx.fillRect(424, 771, 432, 13);
    ctx.fillStyle = '#ff2e55';
    ctx.fillRect(424, 771, 432 * hpFrac, 13);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd8df';
    ctx.font = '800 13px Consolas, monospace';
    ctx.fillText(`${activeBoss.label} // ARMOR ${Math.ceil(hpFrac * 100)}%`, 640, 765);
  } else {
    drawChamferBox(ctx, 408, 747, 464, 46, 8, 'rgba(10, 19, 38, 0.9)', '#1f3f6e', 1.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9ec4eb';
    ctx.font = '700 12px Consolas, monospace';
    ctx.fillText('WASD MOVE · MOUSE AIM/FIRE · SPACE DASH · [E] NOVA · [R] RESTART', 640, 775);
  }

  // Bottom-Right Corner: SPARK DASH & EMP NOVA CAPACITOR
  drawChamferBox(ctx, 886, 747, 374, 46, 8, 'rgba(12, 24, 48, 0.95)', '#295894', 1.8);
  const dashMax = world.player.overclockTimer > 0 ? PLAYER_CONFIG.dashCooldown * 0.52 : PLAYER_CONFIG.dashCooldown;
  const dashReady = world.player.dashCooldown <= 0.01;
  const dashFrac = dashReady ? 1 : 1 - world.player.dashCooldown / dashMax;

  ctx.textAlign = 'left';
  ctx.fillStyle = dashReady ? '#00f0ff' : '#89a7cc';
  ctx.font = '800 12px Consolas, monospace';
  ctx.fillText(dashReady ? 'DASH: READY' : 'DASH: RECHARGE', 904, 765);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(904, 772, 118, 10);
  ctx.fillStyle = dashReady ? '#00f0ff' : '#4a88b8';
  ctx.fillRect(904, 772, 118 * dashFrac, 10);

  const novaReady = world.novaCharge >= RISK_SCORING.novaMaxCharge;
  const novaFrac = Math.min(1, world.novaCharge / RISK_SCORING.novaMaxCharge);
  ctx.fillStyle = novaReady ? '#ffc83b' : '#89a7cc';
  ctx.fillText(novaReady ? 'NOVA [E]: FULL!' : `NOVA [E]: ${Math.floor(novaFrac * 100)}%`, 1038, 765);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(1038, 772, 118, 10);
  ctx.fillStyle = novaReady ? '#ffc83b' : '#b5892e';
  ctx.fillRect(1038, 772, 118 * novaFrac, 10);

  ctx.textAlign = 'right';
  ctx.fillStyle = audioMuted ? '#ff6f88' : '#7ef7b8';
  ctx.font = '800 12px Consolas, monospace';
  ctx.fillText(audioMuted ? 'SFX: OFF [M]' : 'SFX: ON [M]', 1244, 775);
}

export function renderWaveBanner(ctx, world) {
  if (world.waveBannerTimer <= 0 || world.mode !== 'playing') return;
  const alpha = Math.min(1, world.waveBannerTimer * 1.4);
  ctx.save();
  ctx.globalAlpha = alpha * 0.92;
  const bannerColor = world.isBossWave ? '#ff2e55' : '#00f0ff';
  drawChamferBox(ctx, 390, 106, 500, 66, 12, 'rgba(7, 13, 28, 0.9)', bannerColor, 2.5);
  ctx.textAlign = 'center';
  ctx.fillStyle = bannerColor;
  ctx.font = '900 22px Consolas, monospace';
  ctx.fillText(`WAVE ${String(world.wave).padStart(2, '0')} // ${world.waveTitle}`, 640, 136);
  ctx.fillStyle = '#dceeff';
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    world.isBossWave
      ? 'SHATTER ORBITING PYLONS TO EXPOSE THE WARDEN CORE!'
      : 'SPARK DASH LEAVES LIVE ARC LIGHTNING · GRAZE FIRE TO MULTIPLY!',
    640,
    158,
  );
  ctx.restore();
}

export function renderTitleScreen(ctx, world, pulseTime) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 18, 0.76)';
  ctx.fillRect(0, 82, SCREEN_WIDTH, 658);

  drawChamferBox(ctx, 210, 126, 860, 566, 22, 'rgba(9, 17, 36, 0.95)', '#00f0ff', 3);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#70f8ff';
  ctx.font = '800 14px Consolas, monospace';
  ctx.fillText('HIGH-VOLTAGE VECTOR ARENA INTERCEPTOR', 640, 166);

  ctx.save();
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 66px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('VOLT COIL', 640, 232);
  ctx.restore();

  // Three 10-second rule cards
  const rules = [
    {
      title: '1. MOVE & RAPID ION AIM',
      body: 'WASD / Arrows thrust · Mouse aims & Left-Click fires precision Ion Bolts.',
      accent: '#00f0ff',
    },
    {
      title: '2. SPARK DASH ARC TETHER',
      body: 'SPACE or Right-Click dashes invulnerably & leaves a lethal lightning Arc Coil!',
      accent: '#ffc83b',
    },
    {
      title: '3. RISK PAYS MULTIPLIERS',
      body: 'Skim enemy shots inside your Graze Ring to surge up to x16.0 Score & EMP Nova!',
      accent: '#ff2e55',
    },
  ];

  rules.forEach((card, idx) => {
    const cx = 250 + idx * 264;
    drawChamferBox(ctx, cx, 262, 248, 118, 10, 'rgba(14, 27, 54, 0.95)', card.accent, 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = card.accent;
    ctx.font = '800 13px Consolas, monospace';
    ctx.fillText(card.title, cx + 14, 290);

    ctx.fillStyle = '#d7ecff';
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    const words = card.body.split(' ');
    let line = '';
    let ly = 316;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 218) {
        ctx.fillText(line, cx + 14, ly);
        line = w;
        ly += 20;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, cx + 14, ly);
  });

  // High Score Table
  drawChamferBox(ctx, 355, 402, 570, 172, 10, 'rgba(6, 12, 26, 0.92)', '#2b548a', 1.8);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc83b';
  ctx.font = '800 15px Consolas, monospace';
  ctx.fillText('TOP INTERCEPTOR RECORDS', 640, 428);

  world.leaderboard.slice(0, 5).forEach((entry, idx) => {
    const ry = 454 + idx * 23;
    ctx.textAlign = 'left';
    ctx.fillStyle = idx === 0 ? '#ffc83b' : '#b9d8f7';
    ctx.font = '700 15px Consolas, monospace';
    ctx.fillText(`#${idx + 1}  ${entry.tag}`, 405, ry);
    ctx.textAlign = 'center';
    ctx.fillText(`WAVE ${String(entry.wave).padStart(2, '0')}`, 645, ry);
    ctx.textAlign = 'right';
    ctx.fillText(formatScore(entry.score), 875, ry);
  });

  // Blinking arcade start prompt
  const blink = 0.65 + 0.35 * Math.sin(pulseTime * 6);
  ctx.globalAlpha = blink;
  drawChamferBox(ctx, 345, 594, 590, 68, 12, 'rgba(0, 240, 255, 0.16)', '#00f0ff', 2.6);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px Consolas, monospace';
  ctx.fillText('CLICK OR PRESS SPACE TO LAUNCH', 640, 628);
  ctx.fillStyle = '#ffc83b';
  ctx.font = '800 13px Consolas, monospace';
  ctx.fillText(`CREDITS AVAILABLE: ${String(world.credits).padStart(2, '0')} · PRESS [C] TO INSERT COIN`, 640, 650);

  ctx.restore();
}

export function renderGameOverOverlay(ctx, world, pulseTime) {
  ctx.save();
  ctx.fillStyle = 'rgba(5, 7, 16, 0.82)';
  ctx.fillRect(0, 82, SCREEN_WIDTH, 658);

  drawChamferBox(ctx, 230, 118, 820, 584, 22, 'rgba(12, 16, 34, 0.97)', '#ff2e55', 3.2);

  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = 'rgba(255, 46, 85, 0.6)';
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#ff3860';
  ctx.font = '900 58px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('GAME OVER', 640, 188);
  ctx.restore();

  // Final Score Spotlight Box
  drawChamferBox(ctx, 320, 206, 640, 108, 14, 'rgba(20, 28, 56, 0.96)', '#ffc83b', 2.6);
  ctx.fillStyle = '#9ec4eb';
  ctx.font = '800 15px Consolas, monospace';
  ctx.fillText('FINAL SCORE', 640, 234);

  ctx.save();
  ctx.shadowColor = 'rgba(255, 200, 59, 0.55)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffd452';
  ctx.font = '900 52px Consolas, "Courier New", monospace';
  ctx.fillText(formatScore(world.score), 640, 288);
  ctx.restore();

  if (world.placedRank === 1) {
    ctx.fillStyle = '#2dff88';
    ctx.font = '900 15px Consolas, monospace';
    ctx.fillText('NEW #1 CABINET RECORD!', 640, 307);
  }

  // Run Stats & Explicit Death Reason
  drawChamferBox(ctx, 275, 328, 730, 96, 10, 'rgba(16, 22, 44, 0.94)', '#2d5386', 1.8);
  const stats = [
    { label: 'WAVE REACHED', value: `WAVE ${String(world.wave).padStart(2, '0')}`, color: '#00f0ff' },
    { label: 'PEAK RISK MULT', value: `x${world.peakMultiplier.toFixed(1)}`, color: '#ffc83b' },
    { label: 'HOSTILES SHATTERED', value: String(world.kills), color: '#e8f6ff' },
    { label: 'SHOTS GRAZED', value: String(world.grazeCount), color: '#7ef7b8' },
  ];
  stats.forEach((st, idx) => {
    const sx = 366 + idx * 182;
    ctx.fillStyle = '#82a6cf';
    ctx.font = '700 11px Consolas, monospace';
    ctx.fillText(st.label, sx, 352);
    ctx.fillStyle = st.color;
    ctx.font = '900 22px Consolas, monospace';
    ctx.fillText(st.value, sx, 379);
  });

  ctx.fillStyle = '#ff859d';
  ctx.font = '800 14px Consolas, monospace';
  ctx.fillText(`CAUSE OF DEATH: ${world.lastDeathReason || 'CAPACITOR OVERLOAD'}`, 640, 411);

  // High Score Leaderboard
  drawChamferBox(ctx, 335, 438, 610, 158, 10, 'rgba(7, 13, 27, 0.94)', '#2a4d7d', 1.6);
  ctx.fillStyle = '#ffc83b';
  ctx.font = '800 14px Consolas, monospace';
  ctx.fillText('HALL OF HIGH VOLTAGE', 640, 462);

  world.leaderboard.slice(0, 5).forEach((entry, idx) => {
    const ry = 487 + idx * 21;
    const highlight = Boolean(entry.isPlayer);
    ctx.fillStyle = highlight ? '#2dff88' : idx === 0 ? '#ffc83b' : '#b7d4f4';
    ctx.font = highlight ? '900 15px Consolas, monospace' : '700 14px Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${idx + 1}. ${entry.tag}${highlight ? ' <' : ''}`, 375, ry);
    ctx.textAlign = 'center';
    ctx.fillText(`WAVE ${String(entry.wave).padStart(2, '0')}`, 640, ry);
    ctx.textAlign = 'right';
    ctx.fillText(formatScore(entry.score), 905, ry);
  });

  // Instant Restart Call-to-Action
  const pulse = 0.72 + 0.28 * Math.sin(pulseTime * 6.5);
  ctx.globalAlpha = pulse;
  drawChamferBox(ctx, 320, 610, 640, 68, 12, 'rgba(0, 240, 255, 0.18)', '#00f0ff', 2.6);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 23px Consolas, monospace';
  ctx.fillText('PRESS [R] / [SPACE] OR CLICK TO PLAY AGAIN', 640, 644);
  ctx.fillStyle = '#ffc83b';
  ctx.font = '800 13px Consolas, monospace';
  ctx.fillText(`INSTANT RESTART · CREDITS REMAINING: ${String(world.credits).padStart(2, '0')}`, 640, 666);

  ctx.restore();
}

export function renderPauseOverlay(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(5, 9, 20, 0.72)';
  ctx.fillRect(0, ARENA_BOUNDS.top, SCREEN_WIDTH, ARENA_BOUNDS.bottom - ARENA_BOUNDS.top);
  drawChamferBox(ctx, 450, 345, 380, 120, 14, 'rgba(10, 20, 42, 0.96)', '#00f0ff', 2.5);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px Consolas, monospace';
  ctx.fillText('PAUSED', 640, 398);
  ctx.fillStyle = '#9ec4eb';
  ctx.font = '700 14px Consolas, monospace';
  ctx.fillText('PRESS [P] OR [ESC] TO RESUME · [R] RESTART', 640, 434);
  ctx.restore();
}
