// VFX & Atmospheric Persistence Engine: 220-particle hard cap, 4.2s persistent hull wreckage,
// 580px multi-ring EMP Nova shockwaves, 0.55s residual Spark Dash lightning, and 2-layer parallax embers.
import { ARENA_BOUNDS, SCREEN_WIDTH } from './config.js';

export const EFFECTS_PIPELINE_SPEC = {
  maxParticles: 220,
  maxWreckagePieces: 88,
  wreckageLifetimeSec: 4.2,
  empNovaMaxRadiusPx: 580,
  dashResidualArcSec: 0.55,
};

export function createEffectsSystem() {
  const particles = [];
  const shockwaves = [];
  const lightningArcs = [];
  const floatingTexts = [];
  const wreckage = [];
  const armorShards = [];
  const farDust = [];
  const midEmbers = [];

  const arenaW = ARENA_BOUNDS.right - ARENA_BOUNDS.left;
  const arenaH = ARENA_BOUNDS.bottom - ARENA_BOUNDS.top;

  for (let i = 0; i < 42; i++) {
    farDust.push({
      x: ARENA_BOUNDS.left + ((i * 97) % arenaW),
      y: ARENA_BOUNDS.top + ((i * 131) % arenaH),
      vx: ((i % 5) - 2) * 5,
      vy: -6 - (i % 4) * 3,
      size: 1.1 + (i % 3) * 0.65,
      phase: i * 0.7,
    });
  }

  for (let i = 0; i < 28; i++) {
    midEmbers.push({
      x: ARENA_BOUNDS.left + ((i * 149 + 40) % arenaW),
      y: ARENA_BOUNDS.top + ((i * 89 + 30) % arenaH),
      vx: ((i % 7) - 3) * 9,
      vy: -14 - (i % 5) * 5,
      size: 1.6 + (i % 3) * 0.85,
      warm: i % 3 === 0,
      phase: i * 1.1,
    });
  }

  return {
    particles,
    shockwaves,
    lightningArcs,
    floatingTexts,
    wreckage,
    armorShards,
    farDust,
    midEmbers,
    ambientNodes: farDust,
    shakeTrauma: 0,
    shakeOffsetX: 0,
    shakeOffsetY: 0,
    borderPulse: 0,
    flashAlpha: 0,
    flashColor: '#00f0ff',

    addScreenShake(amount) {
      // Keep camera pixel offset strictly 0 for razor-sharp frames; channel impact energy into border neon pulse.
      this.shakeTrauma = Math.min(1.0, this.shakeTrauma + amount);
      this.borderPulse = Math.min(1.0, this.borderPulse + amount * 0.9);
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    },

    triggerScreenFlash(color = '#00f0ff', alpha = 0.16) {
      this.flashColor = color;
      this.flashAlpha = Math.min(0.2, Math.max(this.flashAlpha, alpha * 0.55));
    },

    spawnBurst(x, y, color, count = 12, minSpeed = 75, maxSpeed = 280, size = 3.2) {
      const cappedCount = Math.min(count, 24);
      for (let i = 0; i < cappedCount; i++) {
        const angle = (Math.PI * 2 * i) / cappedCount + (Math.random() - 0.5) * 0.42;
        const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
        const life = 0.24 + Math.random() * 0.32;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color,
          size: size * (0.75 + Math.random() * 0.55),
          life,
          maxLife: life,
          drag: 3.5,
        });
      }
      if (particles.length > EFFECTS_PIPELINE_SPEC.maxParticles) {
        particles.splice(0, particles.length - EFFECTS_PIPELINE_SPEC.maxParticles);
      }
    },

    spawnWreckage(x, y, color, pieceCount = 4, scale = 1.0) {
      for (let i = 0; i < pieceCount; i++) {
        const angle = (Math.PI * 2 * i) / pieceCount + (Math.random() - 0.5) * 0.7;
        const speed = (42 + Math.random() * 88) * scale;
        const life = 3.6 + Math.random() * 1.2;
        const sides = 3 + (i % 2);
        wreckage.push({
          x: x + Math.cos(angle) * 6,
          y: y + Math.sin(angle) * 6,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 3.2,
          radius: (6.5 + Math.random() * 5.5) * scale,
          sides,
          rimColor: color,
          life,
          maxLife: life,
        });
      }
      if (wreckage.length > EFFECTS_PIPELINE_SPEC.maxWreckagePieces) {
        wreckage.splice(0, wreckage.length - EFFECTS_PIPELINE_SPEC.maxWreckagePieces);
      }
    },

    spawnArmorShards(x, y, outAngle, color = '#ff2e55', count = 4) {
      for (let i = 0; i < count; i++) {
        const spread = outAngle + (Math.random() - 0.5) * 1.25;
        const speed = 135 + Math.random() * 190;
        const life = 0.48 + Math.random() * 0.32;
        armorShards.push({
          x,
          y,
          vx: Math.cos(spread) * speed,
          vy: Math.sin(spread) * speed,
          rot: spread,
          vRot: (Math.random() - 0.5) * 9,
          len: 8 + Math.random() * 7,
          width: 4 + Math.random() * 3.5,
          color,
          life,
          maxLife: life,
        });
      }
      if (armorShards.length > 64) {
        armorShards.splice(0, armorShards.length - 64);
      }
    },

    spawnShockwave(x, y, color, maxRadius = 92, duration = 0.36, lineWidth = 3.5, startRadius = 8) {
      shockwaves.push({
        x,
        y,
        color,
        startRadius,
        maxRadius,
        life: duration,
        maxLife: duration,
        lineWidth,
      });
    },

    spawnEmpNovaWave(x, y) {
      this.spawnShockwave(x, y, '#00f0ff', 580, 0.78, 8.5, 28);
      this.spawnShockwave(x, y, '#ffc83b', 420, 0.72, 6.0, 18);
      this.spawnShockwave(x, y, '#ff3ea5', 270, 0.64, 4.2, 12);
      for (let i = 0; i < 12; i++) {
        const ang = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.18;
        const dist = 260 + (i % 3) * 75;
        this.spawnLightningBolt(
          x + Math.cos(ang) * 24,
          y + Math.sin(ang) * 24,
          x + Math.cos(ang) * dist,
          y + Math.sin(ang) * dist,
          i % 2 === 0 ? '#00f0ff' : '#ffc83b',
          0.72,
          3.2,
        );
      }
      this.borderPulse = 1.0;
    },

    spawnDashResidualArc(x1, y1, x2, y2) {
      this.spawnLightningBolt(x1, y1, x2, y2, '#70f8ff', 0.56, 3.6);
      this.spawnLightningBolt(x1, y1, x2, y2, '#ffc83b', 0.44, 2.0);
      const midX = (x1 + x2) * 0.5;
      const midY = (y1 + y2) * 0.5;
      const perpAngle = Math.atan2(y2 - y1, x2 - x1) + (Math.random() < 0.5 ? 1.2 : -1.2);
      this.spawnLightningBolt(
        midX,
        midY,
        midX + Math.cos(perpAngle) * 58,
        midY + Math.sin(perpAngle) * 58,
        '#00f0ff',
        0.48,
        2.2,
      );
    },

    spawnLightningBolt(x1, y1, x2, y2, color = '#5ef6ff', duration = 0.22, width = 2.6) {
      const segments = 8;
      const points = [{ x: x1, y: y1 }];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      for (let i = 1; i < segments; i++) {
        const t = i / segments;
        const envelope = Math.sin(t * Math.PI);
        const jitter = (Math.random() - 0.5) * 26 * envelope;
        points.push({
          x: x1 + dx * t + nx * jitter,
          y: y1 + dy * t + ny * jitter,
        });
      }
      points.push({ x: x2, y: y2 });
      lightningArcs.push({
        points,
        color,
        width,
        life: duration,
        maxLife: duration,
      });
      if (lightningArcs.length > 48) {
        lightningArcs.shift();
      }
    },

    spawnFloatingText(x, y, text, color = '#ffe680', scale = 1.0) {
      // Deduplicate rapid identical callouts near the same spot so combat text stays crisp and readable
      for (const existing of floatingTexts) {
        if (existing.text === text && existing.life > existing.maxLife * 0.68) {
          return;
        }
      }
      let safeX = Math.max(165, Math.min(SCREEN_WIDTH - 165, x));
      let safeY = Math.max(138, Math.min(706, y));
      for (const existing of floatingTexts) {
        if (Math.abs(existing.x - safeX) < 95 && Math.abs(existing.y - safeY) < 22) {
          safeY = Math.max(136, safeY - 23);
        }
      }
      floatingTexts.push({
        x: safeX,
        y: safeY,
        vy: -42,
        text,
        color,
        scale,
        life: 0.78,
        maxLife: 0.78,
      });
      if (floatingTexts.length > 16) {
        floatingTexts.shift();
      }
    },

    update(dt) {
      for (const d of farDust) {
        d.phase += dt * 1.4;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.x < ARENA_BOUNDS.left) d.x = ARENA_BOUNDS.right;
        if (d.x > ARENA_BOUNDS.right) d.x = ARENA_BOUNDS.left;
        if (d.y < ARENA_BOUNDS.top) d.y = ARENA_BOUNDS.bottom;
        if (d.y > ARENA_BOUNDS.bottom) d.y = ARENA_BOUNDS.top;
      }

      for (const em of midEmbers) {
        em.phase += dt * 2.6;
        em.x += em.vx * dt;
        em.y += em.vy * dt;
        if (em.x < ARENA_BOUNDS.left) em.x = ARENA_BOUNDS.right;
        if (em.x > ARENA_BOUNDS.right) em.x = ARENA_BOUNDS.left;
        if (em.y < ARENA_BOUNDS.top) em.y = ARENA_BOUNDS.bottom;
        if (em.y > ARENA_BOUNDS.bottom) em.y = ARENA_BOUNDS.top;
      }

      for (let i = wreckage.length - 1; i >= 0; i--) {
        const w = wreckage[i];
        w.life -= dt;
        if (w.life <= 0) {
          wreckage.splice(i, 1);
          continue;
        }
        const damp = Math.exp(-2.8 * dt);
        w.vx *= damp;
        w.vy *= damp;
        w.vRot *= damp;
        w.x += w.vx * dt;
        w.y += w.vy * dt;
        w.rot += w.vRot * dt;
      }

      for (let i = armorShards.length - 1; i >= 0; i--) {
        const s = armorShards[i];
        s.life -= dt;
        if (s.life <= 0) {
          armorShards.splice(i, 1);
          continue;
        }
        const damp = Math.exp(-2.4 * dt);
        s.vx *= damp;
        s.vy *= damp;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.vRot * dt;
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        const damp = Math.exp(-p.drag * dt);
        p.vx *= damp;
        p.vy *= damp;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const s = shockwaves[i];
        s.life -= dt;
        if (s.life <= 0) {
          shockwaves.splice(i, 1);
        }
      }

      for (let i = lightningArcs.length - 1; i >= 0; i--) {
        const arc = lightningArcs[i];
        arc.life -= dt;
        if (arc.life <= 0) {
          lightningArcs.splice(i, 1);
        }
      }

      for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.life -= dt;
        ft.y += ft.vy * dt;
        ft.vy *= 0.96;
        if (ft.life <= 0) {
          floatingTexts.splice(i, 1);
        }
      }

      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.5);
      this.borderPulse = Math.max(0, this.borderPulse - dt * 2.1);
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;

      if (this.flashAlpha > 0) {
        this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.8);
      }
    },

    reset() {
      particles.length = 0;
      shockwaves.length = 0;
      lightningArcs.length = 0;
      floatingTexts.length = 0;
      wreckage.length = 0;
      armorShards.length = 0;
      this.shakeTrauma = 0;
      this.borderPulse = 0;
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
      this.flashAlpha = 0;
    },
  };
}
