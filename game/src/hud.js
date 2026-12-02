// Arcade Cabinet HUD, Boss Banner & Poster Attract Screen: Top score/wave/x16 graze bar,
// corner lives & credits, segmented Boss armor banner, poster octagonal title crest, and Game Over summary.
import { ARENA_BOUNDS, PALETTE, PLAYER_CONFIG, RISK_SCORING, SCREEN_HEIGHT, SCREEN_WIDTH } from './config.js';

export const HUD_LAYOUT_SPEC = {
  topBarHeightPx: 82,
  bottomBarTopPx: 740,
  bossBannerHeightPx: 38,
  maxDisplayedLives: 5,
};

export function formatArcadeScore(value) {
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
  ctx.fillStyle = active ? '#00f0ff' : 'rgba(137, 167, 204, 0.18)';
  ctx.fill();
  ctx.strokeStyle = active ? '#e8ffff' : 'rgba(137, 167, 204, 0.32)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

export function renderTopArcadeHud(ctx, world, pulseTime = 0) {
  ctx.fillStyle = 'rgba(6, 10, 22, 0.95)';
  ctx.fillRect(0, 0, SCREEN_WIDTH, 82);
  ctx.strokeStyle = '#1f3f6e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 82);
  ctx.lineTo(SCREEN_WIDTH, 82);
  ctx.stroke();

  // 1. Top-Left: WAVE NUMBER BADGE
  const waveColor = world.isBossWave ? PALETTE.threatRed : PALETTE.playerCyan;
  drawChamferBox(ctx, 20, 10, 316, 62, 10, 'rgba(11, 21, 42, 0.96)', waveColor, 2.2);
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
  drawChamferBox(ctx, 372, 8, 536, 66, 12, 'rgba(10, 19, 39, 0.96)', '#35649e', 2.2);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#89b4e8';
  ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SCORE', 544, 25);

  ctx.save();
  ctx.shadowColor = 'rgba(255, 200, 59, 0.55)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffd452';
  ctx.font = '900 37px Consolas, "Courier New", monospace';
  ctx.fillText(formatArcadeScore(world.score), 544, 62);
  ctx.restore();

  const liveHigh = Math.max(world.highScore, world.score);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7da2cc';
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('HIGH SCORE', 724, 27);
  ctx.fillStyle = '#e6f4ff';
  ctx.font = '800 22px Consolas, "Courier New", monospace';
  ctx.fillText(formatArcadeScore(liveHigh), 724, 56);

  // 3. Top-Right: RISK MULTIPLIER & BLAZING GRAZE GAUGE
  const mult = world.riskMultiplier;
  const isMaxBurn = mult >= 12;
  const isHighBurn = mult >= 6;
  const multBorder = isMaxBurn ? '#ff4f79' : isHighBurn ? '#ffc83b' : mult > 1.05 ? '#00f0ff' : '#2a4a78';

  if (isHighBurn) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glowAlpha = isMaxBurn ? 0.28 + 0.1 * Math.sin(pulseTime * 12) : 0.16;
    drawChamferBox(
      ctx,
      940,
      7,
      324,
      68,
      12,
      isMaxBurn ? `rgba(255, 70, 110, ${glowAlpha.toFixed(2)})` : `rgba(255, 200, 59, ${glowAlpha.toFixed(2)})`,
      isMaxBurn ? '#ffc83b' : '#00f0ff',
      2.4,
    );
    ctx.restore();
  }

  drawChamferBox(ctx, 944, 10, 316, 62, 10, 'rgba(12, 22, 44, 0.96)', multBorder, 2.4);

  ctx.textAlign = 'left';
  ctx.fillStyle = isMaxBurn ? '#ffd86b' : '#9ec4eb';
  ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(isMaxBurn ? 'GRAZE OVERDRIVE!' : 'RISK MULTIPLIER', 958, 28);

  ctx.save();
  if (isHighBurn) {
    ctx.shadowColor = isMaxBurn ? '#ff2e55' : '#ffc83b';
    ctx.shadowBlur = 14;
  }
  ctx.fillStyle = isMaxBurn ? '#fff2a6' : mult >= 4 ? '#ffc83b' : '#5ef6ff';
  ctx.font = '900 29px Consolas, "Courier New", monospace';
  ctx.fillText(`x${mult.toFixed(1)}`, 958, 60);
  ctx.restore();

  // Burning multiplier gauge bar
  const holdFrac = Math.max(0, Math.min(1, world.multiplierHoldTimer / RISK_SCORING.decayDelay));
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(1082, 20, 162, 12);
  if (isHighBurn) {
    const barGrad = ctx.createLinearGradient(1082, 20, 1244, 20);
    barGrad.addColorStop(0, '#00f0ff');
    barGrad.addColorStop(0.5, '#ffc83b');
    barGrad.addColorStop(1, '#ff2e55');
    ctx.fillStyle = barGrad;
  } else {
    ctx.fillStyle = mult >= 3 ? '#ffc83b' : '#00f0ff';
  }
  ctx.fillRect(1082, 20, 162 * holdFrac, 12);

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
    ctx.fillStyle = isMaxBurn ? '#ff98aa' : '#7c9ec4';
    ctx.font = '800 11px Consolas, monospace';
    ctx.fillText(isMaxBurn ? 'MAX x16 RISK SURGE!' : 'GRAZE SHOTS = +RISK', 1082, 55);
  } else {
    let tx = 1082;
    ctx.font = '800 11px Consolas, monospace';
    for (const t of tags.slice(0, 2)) {
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, tx, 55);
      tx += 84;
    }
  }
}

export function renderBossTopBanner(ctx, world, pulseTime = 0) {
  if (world.mode === 'title' || world.mode === 'gameover') return;
  const boss = world.enemies.find((e) => e.isBoss);
  if (!boss) return;

  const tierPalettes = [
    { rim: '#ff2e55', sub: '#ffc83b', fill: 'rgba(28, 8, 18, 0.92)' },
    { rim: '#ff7b29', sub: '#00f0ff', fill: 'rgba(30, 16, 6, 0.92)' },
    { rim: '#c95bff', sub: '#00f0ff', fill: 'rgba(22, 9, 36, 0.92)' },
  ];
  const pal = tierPalettes[(boss.tier - 1) % tierPalettes.length];
  const hpFrac = Math.max(0, boss.hp / boss.maxHp);
  const isDamaged = hpFrac < 0.4;
  const isCharging = boss.beamState === 'telegraph';
  const isFiring = boss.beamState === 'firing';

  ctx.save();
  drawChamferBox(ctx, 310, 86, 660, 42, 10, pal.fill, isDamaged ? '#ffc83b' : pal.rim, 2.2);

  // Boss Title & Live Phase Callout
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 14px Consolas, monospace';
  ctx.fillText(`BOSS // ${boss.label}`, 328, 104);

  ctx.textAlign = 'right';
  let statusText = `ARMOR ${Math.ceil(hpFrac * 100)}%`;
  let statusColor = pal.sub;
  if (isCharging) {
    statusText = '>> LANCE CHARGING — EVADE CORRIDOR! <<';
    statusColor = '#ffe680';
  } else if (isFiring) {
    statusText = '>> HIGH-OUTPUT LANCE ACTIVE! <<';
    statusColor = '#ff6b8b';
  } else if (isDamaged) {
    statusText = `!! CORE FRACTURED (${Math.ceil(hpFrac * 100)}%) !!`;
    statusColor = '#ffc83b';
  }
  ctx.fillStyle = statusColor;
  ctx.font = '800 12px Consolas, monospace';
  ctx.fillText(statusText, 952, 104);

  // Segmented 24-cell Boss HP Bar
  const cells = 24;
  const barX = 328;
  const barY = 111;
  const totalW = 624;
  const gap = 3;
  const cellW = (totalW - gap * (cells - 1)) / cells;
  for (let i = 0; i < cells; i++) {
    const cellThreshold = (i + 0.5) / cells;
    const lit = hpFrac >= cellThreshold;
    ctx.fillStyle = lit
      ? isDamaged && Math.sin(pulseTime * 16 + i) > 0.2
        ? '#ffc83b'
        : pal.rim
      : 'rgba(255, 255, 255, 0.09)';
    ctx.fillRect(barX + i * (cellW + gap), barY, cellW, 9);
  }
  ctx.restore();
}

export function renderBottomCornerHud(ctx, world, audioMuted) {
  ctx.fillStyle = 'rgba(6, 10, 22, 0.95)';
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

  // Bottom-Center: TACTICAL CONTROLS OR BOSS PYLON STATUS
  const activeBoss = world.enemies.find((e) => e.isBoss);
  if (activeBoss) {
    const alivePylons = activeBoss.pylons ? activeBoss.pylons.filter((p) => p.alive).length : 0;
    drawChamferBox(ctx, 408, 747, 464, 46, 8, 'rgba(28, 10, 20, 0.95)', '#ff2e55', 1.8);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd8df';
    ctx.font = '800 12.5px Consolas, monospace';
    ctx.fillText(
      alivePylons > 0
        ? `SHIELD PYLONS ACTIVE: ${alivePylons}/3 — SHATTER PYLONS FOR FULL CORE DAMAGE`
        : 'ALL PYLONS SHATTERED — WARDEN CORE EXPOSED TO 100% DAMAGE!',
      640,
      775,
    );
  } else {
    drawChamferBox(ctx, 408, 747, 464, 46, 8, 'rgba(10, 19, 38, 0.92)', '#1f3f6e', 1.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9ec4eb';
    ctx.font = '700 12px Consolas, monospace';
    ctx.fillText('WASD MOVE · MOUSE AIM/FIRE · SPACE DASH · [E] NOVA · [P] PAUSE', 640, 775);
  }

  // Bottom-Right Corner: SPARK DASH & EMP NOVA CAPACITOR
  drawChamferBox(ctx, 886, 747, 374, 46, 8, 'rgba(12, 24, 48, 0.95)', '#295894', 1.8);
  const dashMax = world.player.overclockTimer > 0 ? PLAYER_CONFIG.dashCooldown * 0.52 : PLAYER_CONFIG.dashCooldown;
  const dashReady = world.player.dashCooldown <= 0.01;
  const dashFrac = dashReady ? 1 : 1 - world.player.dashCooldown / dashMax;

  ctx.textAlign = 'left';
  ctx.fillStyle = dashReady ? '#00f0ff' : '#89a7cc';
  ctx.font = '800 12px Consolas, monospace';
  ctx.fillText(dashReady ? 'DASH: READY' : 'DASH: RECHARGE', 902, 765);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(902, 772, 112, 10);
  ctx.fillStyle = dashReady ? '#00f0ff' : '#4a88b8';
  ctx.fillRect(902, 772, 112 * dashFrac, 10);

  const novaReady = world.novaCharge >= RISK_SCORING.novaMaxCharge;
  const novaFrac = Math.min(1, world.novaCharge / RISK_SCORING.novaMaxCharge);
  ctx.fillStyle = novaReady ? '#ffc83b' : '#89a7cc';
  ctx.fillText(novaReady ? 'NOVA [E]: FULL!' : `NOVA [E]: ${Math.floor(novaFrac * 100)}%`, 1028, 765);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(1028, 772, 112, 10);
  ctx.fillStyle = novaReady ? '#ffc83b' : '#b5892e';
  ctx.fillRect(1028, 772, 112 * novaFrac, 10);

  ctx.textAlign = 'right';
  ctx.fillStyle = audioMuted ? '#ff6f88' : '#7ef7b8';
  ctx.font = '800 12px Consolas, monospace';
  ctx.fillText(audioMuted ? 'SFX: OFF [M]' : 'SFX: ON [M]', 1246, 775);
}

export function renderWaveBanner(ctx, world) {
  const hasBoss = world.enemies.some((e) => e.isBoss);
  if (hasBoss || world.waveBannerTimer <= 0 || world.mode !== 'playing') return;
  const alpha = Math.min(1, world.waveBannerTimer * 1.4);
  ctx.save();
  ctx.globalAlpha = alpha * 0.92;
  drawChamferBox(ctx, 390, 96, 500, 58, 12, 'rgba(7, 13, 28, 0.9)', '#00f0ff', 2.4);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#00f0ff';
  ctx.font = '900 21px Consolas, monospace';
  ctx.fillText(`WAVE ${String(world.wave).padStart(2, '0')} // ${world.waveTitle}`, 640, 123);
  ctx.fillStyle = '#dceeff';
  ctx.font = '700 12.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SPARK DASH LEAVES LIVE ARC LIGHTNING · GRAZE FIRE TO MULTIPLY!', 640, 143);
  ctx.restore();
}

export function renderTitleScreen(ctx, world, pulseTime) {
  ctx.save();
  // Rich poster dark vignette leaving glowing arena silhouettes & embers visible around the perimeter
  const bgVignette = ctx.createRadialGradient(640, 412, 120, 640, 412, 620);
  bgVignette.addColorStop(0, 'rgba(6, 11, 26, 0.88)');
  bgVignette.addColorStop(0.7, 'rgba(4, 8, 19, 0.72)');
  bgVignette.addColorStop(1, 'rgba(2, 5, 12, 0.55)');
  ctx.fillStyle = bgVignette;
  ctx.fillRect(0, 82, SCREEN_WIDTH, 658);

  // Outer Poster Octagonal Frame with double neon border
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawChamferBox(ctx, 202, 108, 876, 598, 34, 'rgba(0, 240, 255, 0.05)', 'rgba(0, 240, 255, 0.42)', 4.5);
  ctx.restore();

  drawChamferBox(ctx, 206, 112, 868, 590, 32, 'rgba(8, 15, 33, 0.92)', '#00f0ff', 2.8);
  drawChamferBox(ctx, 216, 122, 848, 570, 26, null, 'rgba(255, 200, 59, 0.48)', 1.4);

  // Neon Octagonal Title Crest
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawChamferBox(ctx, 318, 138, 644, 132, 26, 'rgba(0, 240, 255, 0.09)', '#00f0ff', 3.2);
  drawChamferBox(ctx, 326, 146, 628, 116, 20, null, '#ffc83b', 1.6);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc83b';
  ctx.font = '900 13px Consolas, monospace';
  ctx.fillText('// HIGH-VOLTAGE VECTOR ARENA INTERCEPTOR //', 640, 168);

  ctx.save();
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 28;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 74px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('VOLT COIL', 640, 236);
  ctx.restore();

  ctx.fillStyle = '#70f8ff';
  ctx.font = '800 12px Consolas, monospace';
  ctx.fillText('6 HOSTILE CLASSES · MULTI-RING BOSS WARDENS · x16.0 GRAZE OVERDRIVE', 640, 258);

  // Three crisp 10-second mechanic cards
  const rules = [
    {
      title: '1. PRECISION ION VOLLEY',
      body: 'WASD / Arrows thrust · Mouse aims & fires rapid glowing Ion Bolts.',
      accent: '#00f0ff',
    },
    {
      title: '2. SPARK DASH ARC COIL',
      body: 'SPACE / Right-Click dashes & leaves lightning coils that parry orbs!',
      accent: '#ffc83b',
    },
    {
      title: '3. GRAZE x16 & EMP NOVA',
      body: 'Skim enemy shots inside your 58px ring for x16 score & 580px EMP Nova!',
      accent: '#ff2e55',
    },
  ];

  rules.forEach((card, idx) => {
    const cx = 246 + idx * 268;
    drawChamferBox(ctx, cx, 286, 252, 108, 12, 'rgba(13, 25, 52, 0.95)', card.accent, 2.2);
    ctx.textAlign = 'left';
    ctx.fillStyle = card.accent;
    ctx.font = '900 12.5px Consolas, monospace';
    ctx.fillText(card.title, cx + 14, 311);

    ctx.fillStyle = '#dceeff';
    ctx.font = '600 12.5px "Segoe UI", system-ui, sans-serif';
    const words = card.body.split(' ');
    let line = '';
    let ly = 335;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 224) {
        ctx.fillText(line, cx + 14, ly);
        line = w;
        ly += 19;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, cx + 14, ly);
  });

  // High Score Cabinet Table
  drawChamferBox(ctx, 340, 408, 600, 168, 12, 'rgba(6, 12, 26, 0.94)', '#2d5c96', 1.8);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc83b';
  ctx.font = '900 15px Consolas, monospace';
  ctx.fillText('HALL OF HIGH VOLTAGE — TOP RECORDS', 640, 432);

  world.leaderboard.slice(0, 5).forEach((entry, idx) => {
    const ry = 457 + idx * 22;
    ctx.textAlign = 'left';
    ctx.fillStyle = idx === 0 ? '#ffc83b' : '#b9d8f7';
    ctx.font = '800 15px Consolas, monospace';
    ctx.fillText(`#${idx + 1}  ${entry.tag}`, 390, ry);
    ctx.textAlign = 'center';
    ctx.fillText(`WAVE ${String(entry.wave).padStart(2, '0')}`, 640, ry);
    ctx.textAlign = 'right';
    ctx.fillText(formatArcadeScore(entry.score), 890, ry);
  });

  // Flashing Poster PRESS START CTA
  const blink = 0.75 + 0.25 * Math.sin(pulseTime * 6.5);
  ctx.save();
  ctx.globalAlpha = blink;
  ctx.globalCompositeOperation = 'lighter';
  drawChamferBox(ctx, 330, 592, 620, 74, 16, 'rgba(0, 240, 255, 0.2)', '#00f0ff', 3.2);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px Consolas, monospace';
  ctx.fillText('>> PRESS START — SPACE OR CLICK <<', 640, 628);
  ctx.fillStyle = '#ffc83b';
  ctx.font = '800 13px Consolas, monospace';
  ctx.fillText(
    world.lastRunScore > 0
      ? `LAST GAME OVER SCORE: ${formatArcadeScore(world.lastRunScore)} · CREDITS: ${String(world.credits).padStart(2, '0')}`
      : `CREDITS AVAILABLE: ${String(world.credits).padStart(2, '0')} · PRESS [C] TO INSERT COIN`,
    640,
    651,
  );

  ctx.restore();
}

export function renderGameOverOverlay(ctx, world, pulseTime) {
  ctx.save();
  ctx.fillStyle = 'rgba(5, 7, 16, 0.84)';
  ctx.fillRect(0, 82, SCREEN_WIDTH, 658);

  drawChamferBox(ctx, 230, 118, 820, 584, 22, 'rgba(12, 16, 34, 0.97)', '#ff2e55', 3.2);

  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = 'rgba(255, 46, 85, 0.65)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#ff3860';
  ctx.font = '900 58px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('GAME OVER', 640, 188);
  ctx.restore();

  drawChamferBox(ctx, 320, 206, 640, 108, 14, 'rgba(20, 28, 56, 0.96)', '#ffc83b', 2.6);
  ctx.fillStyle = '#9ec4eb';
  ctx.font = '800 15px Consolas, monospace';
  ctx.fillText('FINAL SCORE', 640, 234);

  ctx.save();
  ctx.shadowColor = 'rgba(255, 200, 59, 0.55)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffd452';
  ctx.font = '900 52px Consolas, "Courier New", monospace';
  ctx.fillText(formatArcadeScore(world.score), 640, 288);
  ctx.restore();

  if (world.placedRank === 1) {
    ctx.fillStyle = '#2dff88';
    ctx.font = '900 15px Consolas, monospace';
    ctx.fillText('NEW #1 CABINET RECORD!', 640, 307);
  }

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
    ctx.fillText(formatArcadeScore(entry.score), 905, ry);
  });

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

export function renderPauseOverlay(_ctx) {
  // P-key freeze leaves the playfield 100% unobstructed for crisp frame inspection; status shows in bottom-right HUD.
}
