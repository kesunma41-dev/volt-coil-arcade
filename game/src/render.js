// Additive Neon & Multi-Ring Boss Renderer: Offscreen cached radial glow ('lighter'), 3-layer parallax
// circuit arena + arc fence + vignette, 272px 3-ring Boss Titans, 1.5x distinct enemy/bullet silhouettes, and x16 Graze aura.
import { ARENA_BOUNDS, PALETTE, SCREEN_HEIGHT, SCREEN_WIDTH } from './config.js';
import { findNearestThreat } from './combat.js';
import {
  renderBossTopBanner,
  renderBottomCornerHud,
  renderGameOverOverlay,
  renderPauseOverlay,
  renderTitleScreen,
  renderTopArcadeHud,
  renderWaveBanner,
} from './hud.js';

export const RENDER_PIPELINE_SPEC = {
  bossVisualDiameterPx: 272,
  bossConcentricRings: 3,
  entityVisualScale: 1.5,
  backdropParallaxLayers: 3,
  additiveBlendMode: 'lighter',
};

const GLOW_COLORS = {
  cyan: [0, 240, 255],
  gold: [255, 200, 59],
  crimson: [255, 46, 85],
  orange: [255, 123, 41],
  violet: [201, 91, 255],
  pink: [255, 62, 165],
  green: [45, 255, 136],
  white: [235, 250, 255],
};

const glowSpriteCache = new Map();

function getGlowSprite(key) {
  if (glowSpriteCache.has(key)) {
    return glowSpriteCache.get(key);
  }
  const rgb = GLOW_COLORS[key] || GLOW_COLORS.cyan;
  const size = 96;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const half = size * 0.5;
  const grad = octx.createRadialGradient(half, half, 1, half, half, half);
  grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.95)`);
  grad.addColorStop(0.28, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.45)`);
  grad.addColorStop(0.65, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.12)`);
  grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
  octx.fillStyle = grad;
  octx.fillRect(0, 0, size, size);
  glowSpriteCache.set(key, off);
  return off;
}

function colorToGlowKey(hex) {
  const lower = String(hex || '').toLowerCase();
  if (lower.includes('ffc8') || lower.includes('ffd') || lower.includes('ffe6')) return 'gold';
  if (lower.includes('ff7b') || lower.includes('ff96')) return 'orange';
  if (lower.includes('c95b') || lower.includes('d875')) return 'violet';
  if (lower.includes('ff3e') || lower.includes('ff61')) return 'pink';
  if (lower.includes('2dff') || lower.includes('7ef7')) return 'green';
  if (lower.includes('ff2e') || lower.includes('ff38') || lower.includes('ff44')) return 'crimson';
  return 'cyan';
}

function drawAdditiveGlow(ctx, x, y, radius, glowKey = 'cyan', alpha = 0.65) {
  if (alpha <= 0.01 || radius <= 1) return;
  const sprite = getGlowSprite(glowKey);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

function drawElectricArcLine(ctx, x1, y1, x2, y2, phaseSeed, amp, segments, glowColor, lineWidth = 2.4) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const env = Math.sin(t * Math.PI);
    const wave =
      (Math.sin(phaseSeed * 31 + i * 2.7) * 0.65 + Math.cos(phaseSeed * 19 - i * 4.1) * 0.35) *
      amp *
      env;
    ctx.lineTo(x1 + dx * t + nx * wave, y1 + dy * t + ny * wave);
  }
  ctx.lineTo(x2, y2);

  ctx.strokeStyle = glowColor;
  ctx.lineWidth = lineWidth * 2.2;
  ctx.globalAlpha = 0.42;
  ctx.stroke();

  ctx.strokeStyle = '#eefdff';
  ctx.lineWidth = lineWidth * 0.85;
  ctx.globalAlpha = 0.92;
  ctx.stroke();
  ctx.restore();
}

function getOctagonVertices() {
  const { left, right, top, bottom, cornerCut } = ARENA_BOUNDS;
  return [
    { x: left + cornerCut, y: top },
    { x: right - cornerCut, y: top },
    { x: right, y: top + cornerCut },
    { x: right, y: bottom - cornerCut },
    { x: right - cornerCut, y: bottom },
    { x: left + cornerCut, y: bottom },
    { x: left, y: bottom - cornerCut },
    { x: left, y: top + cornerCut },
  ];
}

function traceArenaOctagon(ctx) {
  const verts = getOctagonVertices();
  ctx.beginPath();
  verts.forEach((v, idx) => {
    if (idx === 0) ctx.moveTo(v.x, v.y);
    else ctx.lineTo(v.x, v.y);
  });
  ctx.closePath();
}

function renderFarCircuitTraces(ctx, offsetX, offsetY) {
  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.strokeStyle = 'rgba(26, 68, 122, 0.22)';
  ctx.lineWidth = 1.6;

  // Symmetric capacitor plates & busbars in the deep layer
  const plates = [
    [150, 170, 330, 170, 365, 205, 365, 310],
    [1130, 170, 950, 170, 915, 205, 915, 310],
    [150, 650, 330, 650, 365, 615, 365, 510],
    [1130, 650, 950, 650, 915, 615, 915, 510],
    [480, 145, 560, 145, 590, 175, 690, 175, 720, 145, 800, 145],
    [480, 680, 560, 680, 590, 650, 690, 650, 720, 680, 800, 680],
  ];

  for (const poly of plates) {
    ctx.beginPath();
    for (let i = 0; i < poly.length; i += 2) {
      if (i === 0) ctx.moveTo(poly[i], poly[i + 1]);
      else ctx.lineTo(poly[i], poly[i + 1]);
    }
    ctx.stroke();

    // Terminal pads
    ctx.fillStyle = 'rgba(0, 200, 255, 0.14)';
    ctx.beginPath();
    ctx.arc(poly[0], poly[1], 4, 0, Math.PI * 2);
    ctx.arc(poly[poly.length - 2], poly[poly.length - 1], 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Parallel capacitor comb teeth on left & right flanks
  for (const baseX of [215, 1065]) {
    for (let row = 0; row < 6; row++) {
      const py = 275 + row * 48;
      ctx.beginPath();
      ctx.moveTo(baseX - 28, py);
      ctx.lineTo(baseX + 28, py);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function renderArenaBackdrop(ctx, world, effects, pulseTime) {
  ctx.fillStyle = PALETTE.bgDeep;
  ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

  const parX = (world.player.x - ARENA_BOUNDS.centerX) * -0.032;
  const parY = (world.player.y - ARENA_BOUNDS.centerY) * -0.032;

  ctx.save();
  traceArenaOctagon(ctx);
  const grad = ctx.createRadialGradient(
    ARENA_BOUNDS.centerX,
    ARENA_BOUNDS.centerY,
    24,
    ARENA_BOUNDS.centerX,
    ARENA_BOUNDS.centerY,
    660,
  );
  grad.addColorStop(0, '#0d1934');
  grad.addColorStop(0.58, '#070e1f');
  grad.addColorStop(1, '#03060f');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.clip();

  // Layer 1 (Far): Etched circuit busbars & capacitor plates
  renderFarCircuitTraces(ctx, parX, parY);

  // Layer 1B: Blueprint grid + pulsing intersection micro-nodes
  ctx.strokeStyle = 'rgba(34, 74, 132, 0.2)';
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

  for (let x = ARENA_BOUNDS.left + 64; x < ARENA_BOUNDS.right; x += 128) {
    for (let y = ARENA_BOUNDS.top + 64; y < ARENA_BOUNDS.bottom; y += 128) {
      const dist = Math.hypot(x - ARENA_BOUNDS.centerX, y - ARENA_BOUNDS.centerY);
      const pulse = 0.14 + 0.14 * Math.sin(pulseTime * 2.8 - dist * 0.012);
      ctx.fillStyle = `rgba(80, 225, 255, ${pulse.toFixed(3)})`;
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
  }

  // Concentric capacitor rings & Central Wave Progress Ring
  for (const r of [112, 238, 372]) {
    ctx.beginPath();
    ctx.arc(ARENA_BOUNDS.centerX, ARENA_BOUNDS.centerY, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  const remaining = world.enemies.length + world.spawnQueue.length;
  const totalWave = Math.max(1, world.waveTotalHostiles || 8);
  const progress = Math.max(0.06, Math.min(1, 1 - remaining / totalWave));
  ctx.beginPath();
  ctx.arc(
    ARENA_BOUNDS.centerX,
    ARENA_BOUNDS.centerY,
    112,
    -Math.PI * 0.5,
    -Math.PI * 0.5 + Math.PI * 2 * progress,
  );
  ctx.strokeStyle = world.isBossWave ? 'rgba(255, 46, 85, 0.28)' : 'rgba(0, 240, 255, 0.26)';
  ctx.lineWidth = 4.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(137, 180, 232, 0.1)';
  ctx.font = '900 30px Consolas, monospace';
  ctx.fillText(`SECTOR ${String(world.wave).padStart(2, '0')}`, ARENA_BOUNDS.centerX, ARENA_BOUNDS.centerY + 10);

  // Layer 2 (Mid): Two-layer parallax floating dust & rising embers
  const dustOffX = parX * 1.4;
  const dustOffY = parY * 1.4;
  for (const d of effects.farDust) {
    const alpha = 0.16 + 0.12 * Math.sin(d.phase + pulseTime);
    ctx.fillStyle = `rgba(94, 220, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(d.x + dustOffX, d.y + dustOffY, d.size, 0, Math.PI * 2);
    ctx.fill();
  }

  const emberOffX = parX * 2.6;
  const emberOffY = parY * 2.6;
  for (const em of effects.midEmbers) {
    const ex = em.x + emberOffX;
    const ey = em.y + emberOffY;
    const alpha = 0.28 + 0.2 * Math.sin(em.phase + pulseTime * 1.6);
    ctx.fillStyle = em.warm
      ? `rgba(255, 200, 75, ${alpha.toFixed(3)})`
      : `rgba(80, 246, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(ex, ey, em.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft outer vignette inside arena so foreground neon pops with maximum contrast
  const vig = ctx.createRadialGradient(
    ARENA_BOUNDS.centerX,
    ARENA_BOUNDS.centerY,
    240,
    ARENA_BOUNDS.centerX,
    ARENA_BOUNDS.centerY,
    690,
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(1, 3, 10, 0.62)');
  ctx.fillStyle = vig;
  ctx.fillRect(ARENA_BOUNDS.left, ARENA_BOUNDS.top, ARENA_BOUNDS.right - ARENA_BOUNDS.left, ARENA_BOUNDS.bottom - ARENA_BOUNDS.top);

  ctx.restore();

  // Octagonal Perimeter Border + Intermittent Electric Arc Fence + High-Graze Edge Pulse
  const mult = world.riskMultiplier;
  const overdrive = mult >= 6;
  const maxGraze = mult >= 12;
  const borderColor = maxGraze ? '#ff5277' : overdrive ? '#ffc83b' : '#2678c9';

  ctx.save();
  traceArenaOctagon(ctx);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3.2 + effects.borderPulse * 2.4;
  ctx.stroke();

  if (overdrive || effects.borderPulse > 0.15) {
    ctx.globalCompositeOperation = 'lighter';
    traceArenaOctagon(ctx);
    ctx.strokeStyle = maxGraze ? 'rgba(255, 190, 60, 0.42)' : 'rgba(0, 240, 255, 0.3)';
    ctx.lineWidth = 9 + Math.sin(pulseTime * 10) * 2.5;
    ctx.stroke();
  }
  ctx.restore();

  // Intermittent Electric Fence along active octagon edges
  const verts = getOctagonVertices();
  const activeStep = Math.floor(pulseTime * 3.5);
  for (let i = 0; i < verts.length; i++) {
    const v1 = verts[i];
    const v2 = verts[(i + 1) % verts.length];
    const isCorner = i % 2 === 1;
    const sparkActive = isCorner || (i + activeStep) % 3 === 0 || maxGraze;
    if (sparkActive) {
      drawElectricArcLine(
        ctx,
        v1.x,
        v1.y,
        v2.x,
        v2.y,
        pulseTime + i * 1.7,
        isCorner ? 4.5 : 3.4,
        isCorner ? 5 : 9,
        overdrive ? '#ffc83b' : '#00f0ff',
        1.5,
      );
    }
    drawAdditiveGlow(ctx, v1.x, v1.y, 16, overdrive ? 'gold' : 'cyan', 0.48);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(v1.x, v1.y, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderWreckageLayer(ctx, wreckage) {
  for (const w of wreckage) {
    const fade = Math.min(1, w.life / 1.1) * 0.58;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(w.x, w.y);
    ctx.rotate(w.rot);

    ctx.beginPath();
    for (let i = 0; i < w.sides; i++) {
      const a = (Math.PI * 2 * i) / w.sides;
      const rad = w.radius * (i % 2 === 0 ? 1.15 : 0.72);
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = '#0d172c';
    ctx.fill();
    ctx.strokeStyle = w.rimColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }
}

function renderArcCoils(ctx, arcCoils, pulseTime) {
  for (const coil of arcCoils) {
    const fade = Math.max(0, coil.life / coil.maxLife);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(0, 240, 255, ${(0.34 * fade).toFixed(3)})`;
    ctx.lineWidth = coil.width * 1.65;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(coil.x1, coil.y1);
    ctx.lineTo(coil.x2, coil.y2);
    ctx.stroke();
    ctx.restore();

    drawElectricArcLine(ctx, coil.x1, coil.y1, coil.x2, coil.y2, pulseTime * 1.4 + coil.id, 11 * fade + 3, 10, '#00f0ff', 3.0);
    drawElectricArcLine(ctx, coil.x1, coil.y1, coil.x2, coil.y2, -pulseTime * 1.9 + coil.id, 7 * fade + 2, 8, '#ffc83b', 1.7);

    for (const pt of [
      { x: coil.x1, y: coil.y1 },
      { x: coil.x2, y: coil.y2 },
    ]) {
      drawAdditiveGlow(ctx, pt.x, pt.y, 24 * fade + 8, 'gold', 0.65 * fade);
      ctx.fillStyle = '#fff5cc';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5.5 * fade + 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function renderPickups(ctx, surgeCores, powerups, pulseTime) {
  for (const core of surgeCores) {
    const blink = core.life < 1.2 && Math.floor(core.life * 12) % 2 === 0 ? 0.4 : 1;
    const glowKey = core.isHighRisk ? 'gold' : 'cyan';
    drawAdditiveGlow(ctx, core.x, core.y, core.radius * 3.2, glowKey, 0.52 * blink);

    ctx.save();
    ctx.globalAlpha = blink;
    ctx.translate(core.x, core.y);
    ctx.rotate(pulseTime * 4 + core.id);
    const r = core.radius * 1.35;
    ctx.fillStyle = core.isHighRisk ? '#ffd84d' : '#5ef6ff';
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  for (const item of powerups) {
    const pulse = 1 + 0.1 * Math.sin(pulseTime * 6 + item.id);
    drawAdditiveGlow(ctx, item.x, item.y, item.radius * 3.4, colorToGlowKey(item.color), 0.68);

    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(8, 16, 34, 0.94)';
    ctx.beginPath();
    ctx.arc(0, 0, item.radius * 1.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 10.5px Consolas, monospace';
    ctx.fillText(item.shortTag, 0, 4);
    ctx.restore();
  }
}

function renderBossTitan(ctx, enemy, pulseTime) {
  const palettes = [
    {
      armorDark: '#1b0711',
      armorMid: '#370e22',
      armorRim: '#ff2e55',
      arcPrimary: '#ff2e55',
      arcSecondary: '#ffc83b',
      glowPrimary: 'crimson',
      glowSecondary: 'gold',
    },
    {
      armorDark: '#211105',
      armorMid: '#45240a',
      armorRim: '#ff8524',
      arcPrimary: '#ffc83b',
      arcSecondary: '#00f0ff',
      glowPrimary: 'gold',
      glowSecondary: 'cyan',
    },
    {
      armorDark: '#150826',
      armorMid: '#2d1250',
      armorRim: '#c95bff',
      arcPrimary: '#c95bff',
      arcSecondary: '#00f0ff',
      glowPrimary: 'violet',
      glowSecondary: 'cyan',
    },
  ];
  const pal = palettes[(enemy.tier - 1) % palettes.length];
  const hpFrac = Math.max(0, enemy.hp / enemy.maxHp);
  const isDamaged = hpFrac < 0.4;
  const isCharging = enemy.beamState === 'telegraph';
  const isFiring = enemy.beamState === 'firing';

  // 1. Arena-Spanning Charge Beam Telegraph OR Active High-Output Lance
  if (enemy.beamState !== 'idle') {
    const beamLen = 1320;
    const cosA = Math.cos(enemy.beamAngle);
    const sinA = Math.sin(enemy.beamAngle);
    const bx = enemy.x + cosA * beamLen;
    const by = enemy.y + sinA * beamLen;
    const nx = -sinA;
    const ny = cosA;

    ctx.save();
    traceArenaOctagon(ctx);
    ctx.clip();

    if (isCharging) {
      const chargeProg = Math.max(0, Math.min(1, 1 - enemy.beamTimer / 0.95));
      const halfWidth = 22 - chargeProg * 6;

      // Translucent warning corridor across the entire arena
      ctx.fillStyle = `rgba(255, 46, 85, ${(0.11 + chargeProg * 0.16).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(enemy.x + nx * halfWidth, enemy.y + ny * halfWidth);
      ctx.lineTo(bx + nx * halfWidth, by + ny * halfWidth);
      ctx.lineTo(bx - nx * halfWidth, by - ny * halfWidth);
      ctx.lineTo(enemy.x - nx * halfWidth, enemy.y - ny * halfWidth);
      ctx.closePath();
      ctx.fill();

      // Twin high-contrast lock-on guide rails
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = chargeProg > 0.72 ? '#ffe680' : pal.arcPrimary;
      ctx.lineWidth = 2.4;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(enemy.x + nx * halfWidth * side, enemy.y + ny * halfWidth * side);
        ctx.lineTo(bx + nx * halfWidth * side, by + ny * halfWidth * side);
        ctx.stroke();
      }

      // Animated chevron lock markers marching down the corridor
      const scroll = (pulseTime * 260) % 64;
      ctx.strokeStyle = '#ffc83b';
      ctx.lineWidth = 2;
      for (let d = 95 + scroll; d < 1050; d += 64) {
        const cx = enemy.x + cosA * d;
        const cy = enemy.y + sinA * d;
        ctx.beginPath();
        ctx.moveTo(cx - cosA * 10 + nx * (halfWidth * 0.72), cy - sinA * 10 + ny * (halfWidth * 0.72));
        ctx.lineTo(cx + cosA * 8, cy + sinA * 8);
        ctx.lineTo(cx - cosA * 10 - nx * (halfWidth * 0.72), cy - sinA * 10 - ny * (halfWidth * 0.72));
        ctx.stroke();
      }

      // Central pilot laser thread
      ctx.setLineDash([12, 8]);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8 + chargeProg * 2;
      ctx.beginPath();
      ctx.moveTo(enemy.x, enemy.y);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (isFiring) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = pal.arcPrimary;
      ctx.lineWidth = 52;
      ctx.globalAlpha = 0.38;
      ctx.beginPath();
      ctx.moveTo(enemy.x, enemy.y);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.strokeStyle = pal.arcSecondary;
      ctx.lineWidth = 26;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(enemy.x, enemy.y);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 11;
      ctx.globalAlpha = 0.98;
      ctx.beginPath();
      ctx.moveTo(enemy.x, enemy.y);
      ctx.lineTo(bx, by);
      ctx.stroke();

      drawElectricArcLine(ctx, enemy.x, enemy.y, bx, by, pulseTime * 2.2, 18, 16, pal.arcSecondary, 2.6);
    }
    ctx.restore();
  }

  // Ambient Titan Reactor Bloom (~290px aura)
  drawAdditiveGlow(ctx, enemy.x, enemy.y, 155, pal.glowPrimary, isCharging || isFiring ? 0.52 : 0.34);
  drawAdditiveGlow(ctx, enemy.x, enemy.y, 92, pal.glowSecondary, 0.42);

  ctx.save();
  ctx.translate(enemy.x, enemy.y);

  // 2. OUTER LAYER: 3 Concentric Counter-Rotating Electric Arc Rings (Outer R=136px => 272px = 34% screen height!)
  const ringConfigs = [
    { radius: 136, rot: pulseTime * 0.82, segments: 6, arcSpan: 0.68, color: pal.arcPrimary, width: 3.4 },
    { radius: 106, rot: -pulseTime * 1.38, segments: 8, arcSpan: 0.52, color: pal.arcSecondary, width: 2.8 },
    { radius: 78, rot: pulseTime * 2.15, segments: 4, arcSpan: 0.95, color: '#70f8ff', width: 2.4 },
  ];

  for (let rIdx = 0; rIdx < ringConfigs.length; rIdx++) {
    const rc = ringConfigs[rIdx];
    const step = (Math.PI * 2) / rc.segments;

    for (let i = 0; i < rc.segments; i++) {
      // Flicker broken outer ring segments when damaged <40% HP
      if (isDamaged && rIdx === 0 && (i + Math.floor(pulseTime * 14)) % 5 === 0) {
        continue;
      }
      const a0 = rc.rot + i * step;
      const a1 = a0 + step * rc.arcSpan;

      ctx.beginPath();
      ctx.arc(0, 0, rc.radius, a0, a1);
      ctx.strokeStyle = rc.color;
      ctx.lineWidth = rc.width;
      ctx.stroke();

      // Node caps at segment ends
      const capX = Math.cos(a1) * rc.radius;
      const capY = Math.sin(a1) * rc.radius;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(capX, capY, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Live electric arc bridging the gap to the next ring segment!
      const nextA = rc.rot + (i + 1) * step;
      if (rIdx < 2 && (i + rIdx) % 2 === 0) {
        drawElectricArcLine(
          ctx,
          capX,
          capY,
          Math.cos(nextA) * rc.radius,
          Math.sin(nextA) * rc.radius,
          pulseTime + i * 1.3 + rIdx,
          6.5,
          5,
          rc.color,
          1.8,
        );
      }
    }
  }

  // 3. Orbiting Armored Hex Shield Pylons (at exact gameplay radius 66px, visually bold!)
  if (enemy.pylons) {
    for (const pylon of enemy.pylons) {
      if (!pylon.alive) continue;
      const pAng = enemy.angle + pylon.angleOffset;
      const px = Math.cos(pAng) * 66;
      const py = Math.sin(pAng) * 66;

      // Tethered power conduit from core to pylon
      drawElectricArcLine(ctx, 0, 0, px, py, pulseTime * 1.5 + pylon.slot, 5, 5, pal.arcSecondary, 1.8);
      drawAdditiveGlow(ctx, px, py, 32, pal.glowSecondary, 0.55);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(pAng + pulseTime * 1.8);
      ctx.beginPath();
      for (let h = 0; h < 6; h++) {
        const ha = (Math.PI / 3) * h;
        const hx = Math.cos(ha) * 19;
        const hy = Math.sin(ha) * 19;
        if (h === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fillStyle = pal.armorDark;
      ctx.fill();
      ctx.strokeStyle = pal.arcSecondary;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Pylon circular HP gauge
      const pFrac = Math.max(0, pylon.hp / pylon.maxHp);
      ctx.beginPath();
      ctx.arc(px, py, 23, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pFrac);
      ctx.strokeStyle = '#ffc83b';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  }

  // 4. MIDDLE LAYER: 8 Articulated Faceted Prism Armor Plates (Dark Armor + Specular Bevels)
  const hitWhite = enemy.hitFlash > 0.78;
  const plateCount = 8;
  const plateSpread = isCharging ? 4.5 * Math.sin(pulseTime * 18) + 4 : 0;

  ctx.save();
  ctx.rotate(enemy.angle * 0.65);
  for (let i = 0; i < plateCount; i++) {
    const aMid = (Math.PI * 2 * i) / plateCount;
    const aHalf = (Math.PI / plateCount) * 0.84;
    const innerR = 25 + plateSpread * 0.4;
    const outerR = 64 + plateSpread;

    const x1 = Math.cos(aMid - aHalf * 0.72) * innerR;
    const y1 = Math.sin(aMid - aHalf * 0.72) * innerR;
    const x2 = Math.cos(aMid - aHalf) * (outerR * 0.88);
    const y2 = Math.sin(aMid - aHalf) * (outerR * 0.88);
    const x3 = Math.cos(aMid) * (outerR * 1.05);
    const y3 = Math.sin(aMid) * (outerR * 1.05);
    const x4 = Math.cos(aMid + aHalf) * (outerR * 0.88);
    const y4 = Math.sin(aMid + aHalf) * (outerR * 0.88);
    const x5 = Math.cos(aMid + aHalf * 0.72) * innerR;
    const y5 = Math.sin(aMid + aHalf * 0.72) * innerR;

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.lineTo(x5, y5);
    ctx.closePath();

    ctx.fillStyle = i % 2 === 0 ? pal.armorDark : pal.armorMid;
    ctx.fill();
    ctx.strokeStyle = hitWhite ? '#ffffff' : pal.armorRim;
    ctx.lineWidth = hitWhite ? 3.4 : 2.4;
    ctx.stroke();

    // Inner prism bevel ridge
    ctx.beginPath();
    ctx.moveTo((x1 + x5) * 0.5, (y1 + y5) * 0.5);
    ctx.lineTo(x3, y3);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Damaged State (<40% HP): glowing fracture fissures across armor plates!
    if (isDamaged) {
      const fx = Math.cos(aMid) * (innerR + 14);
      const fy = Math.sin(aMid) * (innerR + 14);
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(aMid + 0.5) * 16, fy + Math.sin(aMid + 0.5) * 16);
      ctx.lineTo(x3 * 0.9, y3 * 0.9);
      ctx.strokeStyle = '#ffe680';
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
  }
  ctx.restore();

  // Leaking electric arcs when damaged (<40% HP) or coiling charge tendrils when charging beam!
  if (isDamaged || isCharging || isFiring) {
    const arcCount = isCharging || isFiring ? 6 : 4;
    for (let k = 0; k < arcCount; k++) {
      const ang = pulseTime * (isCharging ? -3.4 : 2.5) + (Math.PI * 2 * k) / arcCount;
      const outerReach = isCharging ? 106 : 128;
      drawElectricArcLine(
        ctx,
        Math.cos(ang) * 18,
        Math.sin(ang) * 18,
        Math.cos(ang + 0.35) * outerReach,
        Math.sin(ang + 0.35) * outerReach,
        pulseTime * 2 + k,
        9,
        6,
        isCharging ? '#ffe680' : pal.arcPrimary,
        2.1,
      );
    }
  }

  // 5. CENTER PULSE CORE: Breathing Scale + Specular Corona + White-Hot Singularity
  const coreBreath = 1 + 0.18 * Math.sin(pulseTime * (isCharging ? 16 : 6.5));
  const coreR = 23 * coreBreath;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = pal.arcPrimary;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.arc(0, 0, coreR * 1.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.arcSecondary;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(0, 0, coreR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, coreR * 0.58, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function renderEnemySprite(ctx, enemy, pulseTime) {
  if (enemy.isBoss) {
    renderBossTitan(ctx, enemy, pulseTime);
    return;
  }

  // Rail Lancer telegraph sightline + lock diamond
  if (enemy.kind === 'lancer' && enemy.state === 'telegraph') {
    const urgency = 1 - enemy.stateTimer / 0.78;
    ctx.save();
    traceArenaOctagon(ctx);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    ctx.setLineDash([12, 8]);
    ctx.strokeStyle = urgency > 0.72 ? '#ffe680' : '#ff7b29';
    ctx.lineWidth = 2.4 + urgency * 2.4;
    ctx.beginPath();
    ctx.moveTo(enemy.x, enemy.y);
    ctx.lineTo(enemy.telegraphX, enemy.telegraphY);
    ctx.stroke();
    ctx.restore();
  }

  // Visual radius scaled 1.5x (collision radius untouched!)
  const vr = enemy.radius * 1.5;
  const glowKey = colorToGlowKey(enemy.color);
  drawAdditiveGlow(ctx, enemy.x, enemy.y, vr * 2.0, glowKey, 0.45);

  ctx.save();
  ctx.translate(enemy.x, enemy.y);

  const hitWhite = enemy.hitFlash > 0.76;
  const fillMain = hitWhite ? '#ffffff' : enemy.color;

  if (enemy.kind === 'spindle') {
    // Signal Crimson 4-Curved-Blade Shuriken Rotor
    ctx.rotate(enemy.spin * 1.7);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI * 0.5) * i;
      const tipX = Math.cos(a) * vr * 1.18;
      const tipY = Math.sin(a) * vr * 1.18;
      const shoulderX = Math.cos(a + 0.42) * vr * 0.55;
      const shoulderY = Math.sin(a + 0.42) * vr * 0.55;
      const valleyX = Math.cos(a + Math.PI * 0.25) * vr * 0.34;
      const valleyY = Math.sin(a + Math.PI * 0.25) * vr * 0.34;
      if (i === 0) ctx.moveTo(tipX, tipY);
      else ctx.lineTo(tipX, tipY);
      ctx.lineTo(shoulderX, shoulderY);
      ctx.lineTo(valleyX, valleyY);
    }
    ctx.closePath();
    ctx.fillStyle = '#2a0814';
    ctx.fill();
    ctx.strokeStyle = fillMain;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    ctx.fillStyle = fillMain;
    ctx.beginPath();
    ctx.arc(0, 0, vr * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, vr * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.kind === 'mite') {
    // Electric Amber 3-Prong Swarm Dart (distinct yellow silhouette!)
    ctx.rotate(enemy.angle);
    ctx.beginPath();
    ctx.moveTo(vr * 1.25, 0);
    ctx.lineTo(-vr * 0.85, vr * 0.95);
    ctx.lineTo(-vr * 0.32, 0);
    ctx.lineTo(-vr * 0.85, -vr * 0.95);
    ctx.closePath();
    ctx.fillStyle = hitWhite ? '#ffffff' : '#332204';
    ctx.fill();
    ctx.strokeStyle = '#ffc83b';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#fff5b8';
    ctx.beginPath();
    ctx.arc(vr * 0.18, 0, vr * 0.26, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.kind === 'lancer') {
    // Blaze Orange Twin-Forked Railgun Spearhead
    ctx.rotate(enemy.angle);
    ctx.beginPath();
    ctx.moveTo(vr * 1.38, -5);
    ctx.lineTo(-vr * 0.9, -vr * 0.92);
    ctx.lineTo(-vr * 0.48, 0);
    ctx.lineTo(-vr * 0.9, vr * 0.92);
    ctx.lineTo(vr * 1.38, 5);
    ctx.lineTo(vr * 0.22, 2.2);
    ctx.lineTo(vr * 0.22, -2.2);
    ctx.closePath();
    ctx.fillStyle = hitWhite ? '#ffffff' : '#2d1205';
    ctx.fill();
    ctx.strokeStyle = fillMain;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Glowing railgun barrel core
    ctx.fillStyle = enemy.state === 'telegraph' ? '#ffffff' : '#ffb347';
    ctx.fillRect(-vr * 0.2, -3, vr * 1.25, 6);
  } else if (enemy.kind === 'weaver') {
    // Neon Amethyst Nested Double-Hexagon Crystal + Orbiting Nodes
    ctx.save();
    ctx.rotate(enemy.spin * 0.8);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      if (i === 0) ctx.moveTo(Math.cos(a) * vr, Math.sin(a) * vr);
      else ctx.lineTo(Math.cos(a) * vr, Math.sin(a) * vr);
    }
    ctx.closePath();
    ctx.fillStyle = hitWhite ? '#ffffff' : '#1b0930';
    ctx.fill();
    ctx.strokeStyle = fillMain;
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-enemy.spin * 1.25);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      const ir = vr * 0.58;
      if (i === 0) ctx.moveTo(Math.cos(a) * ir, Math.sin(a) * ir);
      else ctx.lineTo(Math.cos(a) * ir, Math.sin(a) * ir);
    }
    ctx.closePath();
    ctx.strokeStyle = '#f3b8ff';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#ffe680';
    ctx.beginPath();
    ctx.arc(0, 0, vr * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.kind === 'bulwark') {
    // Armored Emerald-Cyan Dreadnought + Twin Cannons + Wide Energy Riot Shield
    ctx.rotate(enemy.angle);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      const br = vr * 0.82;
      if (i === 0) ctx.moveTo(Math.cos(a) * br, Math.sin(a) * br);
      else ctx.lineTo(Math.cos(a) * br, Math.sin(a) * br);
    }
    ctx.closePath();
    ctx.fillStyle = hitWhite ? '#ffffff' : '#08261a';
    ctx.fill();
    ctx.strokeStyle = fillMain;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Twin protruding cannon barrels
    ctx.fillStyle = '#a8ffcf';
    ctx.fillRect(vr * 0.3, -9, vr * 0.62, 5);
    ctx.fillRect(vr * 0.3, 4, vr * 0.62, 5);

    // Wide segmented directional riot shield
    ctx.beginPath();
    ctx.arc(0, 0, vr * 1.15, -1.08, 1.08);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 6.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, vr * 1.15, -1.02, 1.02);
    ctx.strokeStyle = '#e8ffff';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  } else if (enemy.kind === 'conduit') {
    // Hot Magenta 4-Pylon Cruciform Tesla Coil Elite
    ctx.rotate(enemy.angle);
    ctx.beginPath();
    ctx.arc(0, 0, vr * 0.92, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 62, 165, 0.45)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    for (let arm = 0; arm < 4; arm++) {
      const a = (Math.PI * 0.5) * arm;
      const ax = Math.cos(a) * (vr * 1.12);
      const ay = Math.sin(a) * (vr * 1.12);
      ctx.strokeStyle = '#ffc83b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(ax, ay);
      ctx.stroke();

      ctx.fillStyle = '#ff3ea5';
      ctx.beginPath();
      ctx.arc(ax, ay, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ax, ay, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(0, 0, vr * 0.52, 0, Math.PI * 2);
    ctx.fillStyle = hitWhite ? '#ffffff' : '#2b0822';
    ctx.fill();
    ctx.strokeStyle = '#ff85cb';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mini health bar on damaged medium/heavy units
  if (enemy.hp < enemy.maxHp && enemy.maxHp >= 40) {
    ctx.rotate(-enemy.angle);
    const bw = 42;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.fillRect(-bw * 0.5, -vr - 12, bw, 4.5);
    ctx.fillStyle = enemy.color;
    ctx.fillRect(-bw * 0.5, -vr - 12, bw * Math.max(0, enemy.hp / enemy.maxHp), 4.5);
  }

  ctx.restore();
}

function renderPlayerCraft(ctx, world, nearestThreat, pulseTime) {
  const { player } = world;
  const mult = world.riskMultiplier;
  const invulnBlink = player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0;

  // Player thruster motion ribbon with additive neon bloom
  if (player.trail && player.trail.length > 1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < player.trail.length - 1; i++) {
      const pt = player.trail[i];
      const next = player.trail[i + 1];
      const frac = (i + 1) / player.trail.length;
      ctx.strokeStyle =
        mult >= 10 || player.overclockTimer > 0
          ? `rgba(255, 200, 59, ${(frac * 0.52).toFixed(3)})`
          : `rgba(0, 240, 255, ${(frac * 0.48).toFixed(3)})`;
      ctx.lineWidth = 3 + frac * 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(next.x, next.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // High-Graze Electric Halo Bloom around Player
  const auraGlowKey = mult >= 12 ? 'gold' : 'cyan';
  const auraRadius = 56 + Math.min(48, (mult - 1) * 3.2);
  drawAdditiveGlow(ctx, player.x, player.y, auraRadius, auraGlowKey, 0.26 + Math.min(0.45, (mult - 1) * 0.032));

  ctx.save();
  ctx.translate(player.x, player.y);

  // Graze Risk Ring (scales visual brightness & electric arcs with Risk Multiplier!)
  const visualGrazeR = player.grazeRadius + Math.min(12, (mult - 1) * 0.8);
  ctx.beginPath();
  ctx.arc(0, 0, visualGrazeR, 0, Math.PI * 2);
  ctx.strokeStyle =
    mult >= 12
      ? 'rgba(255, 216, 77, 0.78)'
      : mult >= 5
        ? 'rgba(255, 200, 59, 0.48)'
        : 'rgba(0, 240, 255, 0.28)';
  ctx.lineWidth = mult >= 10 ? 2.6 : 1.8;
  ctx.setLineDash(mult >= 12 ? [] : [7, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Orbiting Electric Arcs around Player when Risk Multiplier rises!
  if (mult >= 3.5) {
    const arcCount = mult >= 14 ? 6 : mult >= 8 ? 4 : 2;
    for (let i = 0; i < arcCount; i++) {
      const a1 = pulseTime * 3.6 + (Math.PI * 2 * i) / arcCount;
      const a2 = a1 + 0.82;
      drawElectricArcLine(
        ctx,
        Math.cos(a1) * visualGrazeR,
        Math.sin(a1) * visualGrazeR,
        Math.cos(a2) * visualGrazeR,
        Math.sin(a2) * visualGrazeR,
        pulseTime * 2.5 + i,
        6.5,
        5,
        mult >= 10 ? '#ffc83b' : '#00f0ff',
        1.9,
      );
    }
  }

  // Nearest-threat directional warning arc
  if (nearestThreat) {
    const threatAng = Math.atan2(nearestThreat.y - player.y, nearestThreat.x - player.x);
    const urgency = Math.max(0.3, 1 - nearestThreat.dist / 320);
    ctx.beginPath();
    ctx.arc(0, 0, visualGrazeR + 5, threatAng - 0.38, threatAng + 0.38);
    ctx.strokeStyle = `rgba(255, 46, 85, ${(0.5 + urgency * 0.5).toFixed(2)})`;
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Aegis Shield bubble
  if (player.aegisShield) {
    ctx.beginPath();
    ctx.arc(0, 0, 32 + Math.sin(pulseTime * 6) * 1.8, 0, Math.PI * 2);
    ctx.strokeStyle = '#2dff88';
    ctx.lineWidth = 2.8;
    ctx.stroke();
  }

  if (!invulnBlink) {
    ctx.save();
    ctx.rotate(player.aimAngle);
    ctx.scale(1.32, 1.32);

    const flame = 12 + Math.sin(pulseTime * 42) * 4.5;
    ctx.fillStyle = player.overclockTimer > 0 || mult >= 10 ? '#ffc83b' : '#00f0ff';
    ctx.beginPath();
    ctx.moveTo(-11, -5.5);
    ctx.lineTo(-12 - flame, 0);
    ctx.lineTo(-11, 5.5);
    ctx.closePath();
    ctx.fill();

    // V-01 Gull-wing hull
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-10, 14.5);
    ctx.lineTo(-5, 4.5);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-5, -4.5);
    ctx.lineTo(-10, -14.5);
    ctx.closePath();
    ctx.fillStyle = '#091f36';
    ctx.fill();
    ctx.strokeStyle = mult >= 12 ? '#ffe680' : '#00f0ff';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Bright exact 12px hitbox core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(1, 0, 4.6, 0, Math.PI * 2);
    ctx.fill();

    if (player.muzzleFlash > 0) {
      ctx.fillStyle = '#ffe680';
      ctx.beginPath();
      ctx.arc(22, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // High-Multiplier "GRAZE x16" Holographic Callout (clamped cleanly inside arena bounds, zero emoji glyphs!)
  if (mult >= 8 && world.mode !== 'title' && world.mode !== 'gameover') {
    const rawLabelY = player.y < 220 ? player.y + visualGrazeR + 28 : player.y - visualGrazeR - 18;
    const clampedX = Math.max(185, Math.min(SCREEN_WIDTH - 185, player.x));
    const offX = clampedX - player.x;
    const offY = rawLabelY - player.y;
    const tagText = mult >= 15.8 ? '<< GRAZE x16 MAX >>' : `<< GRAZE x${mult.toFixed(1)} >>`;
    ctx.save();
    ctx.shadowColor = mult >= 12 ? '#ff2e55' : '#ffc83b';
    ctx.shadowBlur = 16;
    ctx.font = mult >= 14 ? '900 22px Consolas, monospace' : '900 18px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#050914';
    ctx.fillText(tagText, offX + 2, offY + 2);
    ctx.fillStyle = mult >= 14 ? '#fff280' : '#ffc83b';
    ctx.fillText(tagText, offX, offY);
    ctx.restore();
  }

  ctx.restore();

  if (nearestThreat && (world.mode === 'playing' || world.mode === 'paused')) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 46, 85, 0.82)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(nearestThreat.x, nearestThreat.y, nearestThreat.radius * 1.35 + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function renderProjectilesAndEffects(ctx, world, effects) {
  // 1. Player Ion Bolts & Counter-Sparks (1.5x visual scale + additive glow + tapered wake!)
  for (const bolt of world.playerBolts) {
    const glowKey = bolt.isCounterSpark ? 'gold' : 'cyan';
    drawAdditiveGlow(ctx, bolt.x, bolt.y, bolt.isCounterSpark ? 28 : 22, glowKey, 0.62);

    const tailLen = bolt.isCounterSpark ? 38 : 30;
    const tx = bolt.x - Math.cos(bolt.angle) * tailLen;
    const ty = bolt.y - Math.sin(bolt.angle) * tailLen;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createLinearGradient(tx, ty, bolt.x, bolt.y);
    grad.addColorStop(0, 'rgba(0, 240, 255, 0)');
    grad.addColorStop(1, bolt.isCounterSpark ? 'rgba(255, 216, 77, 0.88)' : 'rgba(0, 240, 255, 0.85)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = bolt.isCounterSpark ? 8.5 : 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(bolt.x, bolt.y);
    ctx.stroke();

    ctx.translate(bolt.x, bolt.y);
    ctx.rotate(bolt.angle);
    if (bolt.isCounterSpark) {
      ctx.fillStyle = '#ffd84d';
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-13, 0);
      ctx.lineTo(0, -8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-6, -2.6, 15, 5.2);
    } else {
      ctx.fillStyle = bolt.color;
      ctx.fillRect(-14, -4, 28, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-6, -2, 18, 4);
    }
    ctx.restore();
  }

  // 2. Enemy Projectiles (1.5x visual scale + additive neon halo + short comet tail!)
  for (const shot of world.enemyProjectiles) {
    const vr = shot.radius * 1.5;
    const glowKey = colorToGlowKey(shot.color);
    drawAdditiveGlow(ctx, shot.x, shot.y, vr * 2.5, glowKey, 0.58);

    const speed = Math.max(1, Math.hypot(shot.vx, shot.vy));
    const ux = shot.vx / speed;
    const uy = shot.vy / speed;
    const tailLen = shot.isLance ? 42 : 24;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const tailGrad = ctx.createLinearGradient(
      shot.x - ux * tailLen,
      shot.y - uy * tailLen,
      shot.x,
      shot.y,
    );
    tailGrad.addColorStop(0, 'rgba(255, 46, 85, 0)');
    tailGrad.addColorStop(1, shot.color);
    ctx.strokeStyle = tailGrad;
    ctx.lineWidth = vr * 1.15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(shot.x - ux * tailLen, shot.y - uy * tailLen);
    ctx.lineTo(shot.x, shot.y);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(shot.x, shot.y);
    if (shot.isLance) {
      ctx.rotate(Math.atan2(shot.vy, shot.vx));
      ctx.fillStyle = shot.color;
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(-14, 8);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-14, -8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-6, -2.6, 18, 5.2);
    } else {
      ctx.fillStyle = shot.color;
      ctx.beginPath();
      ctx.arc(0, 0, vr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, vr * 0.48, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. Macro Shockwaves (EMP Nova & Kill Rings — vibrant additive neon rings!)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const wave of effects.shockwaves) {
    const t = 1 - wave.life / wave.maxLife;
    const ease = 1 - Math.pow(1 - t, 2.0);
    const startR = wave.startRadius || 8;
    const radius = startR + (wave.maxRadius - startR) * ease;
    const alpha = Math.pow(Math.max(0, 1 - t), 0.52);

    ctx.globalAlpha = alpha * 0.62;
    ctx.strokeStyle = wave.color;
    ctx.lineWidth = wave.lineWidth * 3.8;
    ctx.beginPath();
    ctx.arc(wave.x, wave.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = alpha * 0.98;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = wave.lineWidth * 1.15;
    ctx.beginPath();
    ctx.arc(wave.x, wave.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 4. Residual Spark Dash & EMP Lightning Arcs
  for (const arc of effects.lightningArcs) {
    const alpha = Math.max(0, arc.life / arc.maxLife);
    const w = arc.width || 2.6;
    ctx.globalAlpha = alpha * 0.45;
    ctx.strokeStyle = arc.color;
    ctx.lineWidth = w * 2.6;
    ctx.beginPath();
    arc.points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();

    ctx.globalAlpha = alpha * 0.95;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = w * 0.85;
    ctx.stroke();
  }

  // 5. Boss Armor Shards (flying beveled hull plates on Boss hit!)
  for (const s of effects.armorShards) {
    const alpha = Math.max(0, s.life / s.maxLife);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha;
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.fillStyle = '#260b18';
    ctx.fillRect(-s.len * 0.5, -s.width * 0.5, s.len, s.width);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-s.len * 0.5, -s.width * 0.5, s.len, s.width);
    ctx.restore();
  }

  // 6. Capped Additive Sparks
  for (const p of effects.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 7. Crisp Floating Combat Callouts
  for (const ft of effects.floatingTexts) {
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.35);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${Math.round(14.5 * ft.scale)}px Consolas, monospace`;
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
    const labelX = Math.max(180, Math.min(SCREEN_WIDTH - 180, fm.x));
    const labelY = Math.max(134, Math.min(710, fm.y - 36));
    ctx.save();
    ctx.strokeStyle = '#ff2e55';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(fm.x, fm.y, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ff98aa';
    ctx.font = '900 13px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`HIT BY: ${fm.label}`, labelX, labelY);
    ctx.restore();
  }

  if (world.mode === 'playing' || world.mode === 'paused') {
    ctx.save();
    ctx.translate(pointer.x, pointer.y);
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.88)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
    for (const [dx, dy] of [
      [17, 0],
      [-17, 0],
      [0, 17],
      [0, -17],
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
  renderArenaBackdrop(ctx, world, effects, pulseTime);
  renderWreckageLayer(ctx, effects.wreckage);
  renderArcCoils(ctx, world.arcCoils, pulseTime);
  renderPickups(ctx, world.surgeCores, world.powerups, pulseTime);

  for (const enemy of world.enemies) {
    renderEnemySprite(ctx, enemy, pulseTime);
  }

  const nearestThreat =
    world.mode === 'playing' || world.mode === 'paused' ? findNearestThreat(world) : null;
  if (world.mode !== 'gameover') {
    renderPlayerCraft(ctx, world, nearestThreat, pulseTime);
  }

  renderProjectilesAndEffects(ctx, world, effects);
  renderCrosshairAndFatalCallout(ctx, world, input.pointer);

  // Persistent Arcade Cabinet Top, Boss & Corner HUDs
  renderTopArcadeHud(ctx, world, pulseTime);
  renderBossTopBanner(ctx, world, pulseTime);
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
