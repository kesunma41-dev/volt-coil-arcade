import { ARENA_BOUNDS, SCREEN_WIDTH } from './config.js';

export function createEffectsSystem() {
  const particles = [];
  const shockwaves = [];
  const lightningArcs = [];
  const floatingTexts = [];
  const ambientNodes = [];

  for (let i = 0; i < 34; i++) {
    ambientNodes.push({
      x: ARENA_BOUNDS.left + Math.random() * (ARENA_BOUNDS.right - ARENA_BOUNDS.left),
      y: ARENA_BOUNDS.top + Math.random() * (ARENA_BOUNDS.bottom - ARENA_BOUNDS.top),
      vx: (Math.random() - 0.5) * 18,
      vy: (Math.random() - 0.5) * 18,
      size: 1.2 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
    });
  }

  return {
    particles,
    shockwaves,
    lightningArcs,
    floatingTexts,
    ambientNodes,
    shakeTrauma: 0,
    shakeOffsetX: 0,
    shakeOffsetY: 0,
    flashAlpha: 0,
    flashColor: '#ffffff',

    addScreenShake(amount) {
      this.shakeTrauma = Math.min(1.0, this.shakeTrauma + amount);
    },

    triggerScreenFlash(color = '#ffffff', alpha = 0.22) {
      this.flashColor = color;
      this.flashAlpha = Math.max(this.flashAlpha, alpha);
    },

    spawnBurst(x, y, color, count = 14, minSpeed = 70, maxSpeed = 290, size = 3.2) {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
        const life = 0.24 + Math.random() * 0.34;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color,
          size: size * (0.7 + Math.random() * 0.65),
          life,
          maxLife: life,
          drag: 3.4,
        });
      }
      if (particles.length > 420) {
        particles.splice(0, particles.length - 420);
      }
    },

    spawnShockwave(x, y, color, maxRadius = 85, duration = 0.32, lineWidth = 3) {
      shockwaves.push({
        x,
        y,
        color,
        maxRadius,
        life: duration,
        maxLife: duration,
        lineWidth,
      });
    },

    spawnLightningBolt(x1, y1, x2, y2, color = '#5ef6ff', duration = 0.16) {
      const segments = 7;
      const points = [{ x: x1, y: y1 }];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      for (let i = 1; i < segments; i++) {
        const t = i / segments;
        const jitter = (Math.random() - 0.5) * 22;
        points.push({
          x: x1 + dx * t + nx * jitter,
          y: y1 + dy * t + ny * jitter,
        });
      }
      points.push({ x: x2, y: y2 });
      lightningArcs.push({
        points,
        color,
        life: duration,
        maxLife: duration,
      });
    },

    spawnFloatingText(x, y, text, color = '#ffe680', scale = 1.0) {
      const safeX = Math.max(145, Math.min(SCREEN_WIDTH - 145, x));
      const safeY = Math.max(112, Math.min(716, y));
      floatingTexts.push({
        x: safeX,
        y: safeY,
        vy: -52,
        text,
        color,
        scale,
        life: 0.82,
        maxLife: 0.82,
      });
      if (floatingTexts.length > 36) {
        floatingTexts.shift();
      }
    },

    update(dt) {
      for (const node of ambientNodes) {
        node.phase += dt * 1.8;
        node.x += node.vx * dt;
        node.y += node.vy * dt;
        if (node.x < ARENA_BOUNDS.left) node.x = ARENA_BOUNDS.right;
        if (node.x > ARENA_BOUNDS.right) node.x = ARENA_BOUNDS.left;
        if (node.y < ARENA_BOUNDS.top) node.y = ARENA_BOUNDS.bottom;
        if (node.y > ARENA_BOUNDS.bottom) node.y = ARENA_BOUNDS.top;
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

      if (this.shakeTrauma > 0) {
        this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.5);
        const mag = this.shakeTrauma * this.shakeTrauma * 14;
        this.shakeOffsetX = (Math.random() * 2 - 1) * mag;
        this.shakeOffsetY = (Math.random() * 2 - 1) * mag;
      } else {
        this.shakeOffsetX = 0;
        this.shakeOffsetY = 0;
      }

      if (this.flashAlpha > 0) {
        this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.6);
      }
    },

    reset() {
      particles.length = 0;
      shockwaves.length = 0;
      lightningArcs.length = 0;
      floatingTexts.length = 0;
      this.shakeTrauma = 0;
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
      this.flashAlpha = 0;
    },
  };
}
