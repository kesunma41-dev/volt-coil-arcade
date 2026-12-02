// Entity Roster & Boss Behavior Module: V-01 Interceptor, 215px Spark Dash leaving 1.35s Arc Coils,
// 6 distinct hostile classes (Spindle, Mite, Lancer, Weaver, Bulwark, Conduit), and 3-pylon Boss Wardens.
import { ARENA_BOUNDS, PLAYER_CONFIG, POWERUP_TYPES } from './config.js';

export const ENTITIES_ROSTER_SPEC = {
  hostileClasses: 6,
  bossVariants: ['HEX-WARDEN KRONOS', 'SOLAR SOVEREIGN', 'OMEGA CONDUIT'],
  sparkDashDistancePx: 215,
  arcCoilDurationSec: 1.35,
};

let nextEntityId = 1;

export function clampToArena(x, y, margin = 20) {
  const minX = ARENA_BOUNDS.left + margin;
  const maxX = ARENA_BOUNDS.right - margin;
  const minY = ARENA_BOUNDS.top + margin;
  const maxY = ARENA_BOUNDS.bottom - margin;
  let cx = Math.max(minX, Math.min(maxX, x));
  let cy = Math.max(minY, Math.min(maxY, y));

  const cut = ARENA_BOUNDS.cornerCut;
  const corners = [
    { x: ARENA_BOUNDS.left, y: ARENA_BOUNDS.top, sx: 1, sy: 1 },
    { x: ARENA_BOUNDS.right, y: ARENA_BOUNDS.top, sx: -1, sy: 1 },
    { x: ARENA_BOUNDS.left, y: ARENA_BOUNDS.bottom, sx: 1, sy: -1 },
    { x: ARENA_BOUNDS.right, y: ARENA_BOUNDS.bottom, sx: -1, sy: -1 },
  ];
  for (const c of corners) {
    const dx = (cx - c.x) * c.sx;
    const dy = (cy - c.y) * c.sy;
    const limit = cut + margin * 0.7;
    if (dx + dy < limit) {
      const push = (limit - (dx + dy)) * 0.5;
      cx += c.sx * push;
      cy += c.sy * push;
    }
  }
  return { x: cx, y: cy };
}

export function createPlayer() {
  return {
    x: ARENA_BOUNDS.centerX,
    y: ARENA_BOUNDS.centerY + 95,
    vx: 0,
    vy: 0,
    aimAngle: -Math.PI * 0.5,
    radius: PLAYER_CONFIG.hullRadius,
    grazeRadius: PLAYER_CONFIG.grazeRadius,
    fireTimer: 0,
    dashCooldown: 0,
    dashInvulnTimer: 0,
    invulnTimer: 1.2,
    aegisShield: false,
    tripleCoilTimer: 0,
    overclockTimer: 0,
    muzzleFlash: 0,
    thrusterPhase: 0,
    trail: [],
  };
}

export function spawnPlayerBolts(player, bolts) {
  const baseAngle = player.aimAngle;
  const spreadAngles = player.tripleCoilTimer > 0 ? [-0.16, 0, 0.16] : [0];
  for (const offset of spreadAngles) {
    const angle = baseAngle + offset;
    const muzzleDist = 18;
    const bx = player.x + Math.cos(angle) * muzzleDist;
    const by = player.y + Math.sin(angle) * muzzleDist;
    bolts.push({
      id: nextEntityId++,
      x: bx,
      y: by,
      prevX: bx,
      prevY: by,
      vx: Math.cos(angle) * PLAYER_CONFIG.boltSpeed,
      vy: Math.sin(angle) * PLAYER_CONFIG.boltSpeed,
      angle,
      radius: 5.5,
      damage: player.tripleCoilTimer > 0 ? 14 : 17,
      life: 1.45,
      isCounterSpark: false,
      color: player.tripleCoilTimer > 0 ? '#74f9ff' : '#00f0ff',
    });
  }
  player.muzzleFlash = 0.065;
}

export function spawnCounterSparkBolt(bolts, x, y, targetEnemy) {
  const angle = targetEnemy
    ? Math.atan2(targetEnemy.y - y, targetEnemy.x - x)
    : -Math.PI * 0.5;
  const speed = 920;
  bolts.push({
    id: nextEntityId++,
    x,
    y,
    prevX: x,
    prevY: y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    angle,
    radius: 7,
    damage: 28,
    life: 1.3,
    isCounterSpark: true,
    color: '#ffd84d',
  });
}

export function performSparkDash(player, moveVec, pointer, arcCoils, effects, audio) {
  let dirX = moveVec.dx;
  let dirY = moveVec.dy;
  if (Math.hypot(dirX, dirY) < 0.1) {
    dirX = Math.cos(player.aimAngle);
    dirY = Math.sin(player.aimAngle);
  }
  const norm = Math.max(0.001, Math.hypot(dirX, dirY));
  dirX /= norm;
  dirY /= norm;

  const startX = player.x;
  const startY = player.y;
  const dashDist = player.overclockTimer > 0 ? PLAYER_CONFIG.dashDistance * 1.18 : PLAYER_CONFIG.dashDistance;
  const clamped = clampToArena(startX + dirX * dashDist, startY + dirY * dashDist, 22);

  player.x = clamped.x;
  player.y = clamped.y;
  player.dashInvulnTimer = PLAYER_CONFIG.dashInvulnTime;
  player.dashCooldown = player.overclockTimer > 0 ? PLAYER_CONFIG.dashCooldown * 0.52 : PLAYER_CONFIG.dashCooldown;

  arcCoils.push({
    id: nextEntityId++,
    x1: startX,
    y1: startY,
    x2: clamped.x,
    y2: clamped.y,
    width: player.overclockTimer > 0 ? 22 : 16,
    dps: player.overclockTimer > 0 ? 155 : 115,
    life: PLAYER_CONFIG.arcCoilLifetime,
    maxLife: PLAYER_CONFIG.arcCoilLifetime,
    tickTimer: 0,
  });

  effects.spawnBurst(startX, startY, '#00f0ff', 12, 60, 210, 3.0);
  effects.spawnBurst(clamped.x, clamped.y, '#ffc83b', 14, 80, 240, 3.2);
  effects.spawnDashResidualArc(startX, startY, clamped.x, clamped.y);
  effects.addScreenShake(0.22);
  audio.playSparkDash();
}

export function createEnemy(kind, x, y, waveNum = 1, extra = {}) {
  const hpScale = 1 + (waveNum - 1) * 0.14;
  const base = {
    id: nextEntityId++,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: Math.atan2(ARENA_BOUNDS.centerY - y, ARENA_BOUNDS.centerX - x),
    spin: 0,
    hitFlash: 0,
    age: 0,
    fireTimer: 1.0 + Math.random() * 0.9,
    state: 'seek',
    stateTimer: 0,
    telegraphX: 0,
    telegraphY: 0,
    severedByArc: false,
    ...extra,
  };

  if (kind === 'spindle') {
    return {
      ...base,
      label: 'SPINDLE DRONE',
      hp: Math.round(28 * hpScale),
      maxHp: Math.round(28 * hpScale),
      radius: 16,
      speed: 138 + waveNum * 6,
      points: 150,
      color: '#ff2e55',
    };
  }

  if (kind === 'lancer') {
    return {
      ...base,
      label: 'RAIL LANCER',
      hp: Math.round(46 * hpScale),
      maxHp: Math.round(46 * hpScale),
      radius: 19,
      speed: 112 + waveNum * 4,
      points: 280,
      color: '#ff7b29',
      fireTimer: 1.15 + Math.random() * 0.75,
    };
  }

  if (kind === 'weaver') {
    return {
      ...base,
      label: 'PRISM WEAVER',
      hp: Math.round(52 * hpScale),
      maxHp: Math.round(52 * hpScale),
      radius: 21,
      speed: 105 + waveNum * 4,
      points: 320,
      color: '#c95bff',
      orbitDir: Math.random() < 0.5 ? -1 : 1,
    };
  }

  if (kind === 'mite') {
    return {
      ...base,
      label: 'SPARK MITE',
      hp: Math.round(16 * hpScale),
      maxHp: Math.round(16 * hpScale),
      radius: 11,
      speed: 208 + waveNum * 5,
      points: 95,
      color: '#ffc83b',
    };
  }

  if (kind === 'bulwark') {
    return {
      ...base,
      label: 'BULWARK TURRET',
      hp: Math.round(86 * hpScale),
      maxHp: Math.round(86 * hpScale),
      radius: 24,
      speed: 72 + waveNum * 2,
      points: 460,
      color: '#2dff88',
      shieldedFront: true,
      fireTimer: 1.4,
    };
  }

  if (kind === 'conduit') {
    return {
      ...base,
      label: 'STORM CONDUIT',
      isElite: true,
      hp: Math.round(92 * hpScale),
      maxHp: Math.round(92 * hpScale),
      radius: 25,
      speed: 58 + waveNum * 2,
      points: 540,
      color: '#ff3ea5',
      fireTimer: 1.05,
    };
  }

  if (kind === 'boss') {
    const tier = Math.max(1, Math.floor(waveNum / 3));
    const bossNames = ['HEX-WARDEN KRONOS', 'SOLAR SOVEREIGN', 'OMEGA CONDUIT'];
    const bossTitle = bossNames[(tier - 1) % bossNames.length];
    const maxHp = Math.round(640 + (tier - 1) * 340);
    return {
      ...base,
      label: bossTitle,
      isBoss: true,
      tier,
      hp: maxHp,
      maxHp,
      radius: 44,
      speed: 68 + tier * 8,
      points: 2500 * tier,
      color: '#ff2e55',
      fireTimer: 1.2,
      beamTimer: 3.4,
      beamState: 'idle',
      beamAngle: Math.PI * 0.5,
      pylons: [0, 1, 2].map((idx) => ({
        slot: idx,
        angleOffset: (Math.PI * 2 * idx) / 3,
        hp: Math.round(95 * hpScale),
        maxHp: Math.round(95 * hpScale),
        alive: true,
      })),
    };
  }

  return base;
}

export function spawnEnemyProjectile(list, props) {
  list.push({
    id: nextEntityId++,
    x: props.x,
    y: props.y,
    prevX: props.x,
    prevY: props.y,
    vx: props.vx,
    vy: props.vy,
    radius: props.radius ?? 6.5,
    color: props.color ?? '#ff2e55',
    sourceLabel: props.sourceLabel ?? 'ENEMY PLASMA ORB',
    grazed: false,
    life: props.life ?? 6.5,
    isLance: Boolean(props.isLance),
  });
}

export function spawnSurgeCore(cores, x, y, value = 100, isHighRisk = false) {
  const angle = Math.random() * Math.PI * 2;
  const speed = 35 + Math.random() * 65;
  cores.push({
    id: nextEntityId++,
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    value,
    isHighRisk,
    radius: isHighRisk ? 9 : 7,
    life: 4.5,
    maxLife: 4.5,
  });
}

export function spawnPowerupCapsule(powerups, x, y, forcedKind = null) {
  const pool = [
    POWERUP_TYPES.TWIN_COIL,
    POWERUP_TYPES.OVERCLOCK,
    POWERUP_TYPES.AEGIS_SHIELD,
  ];
  const spec = forcedKind
    ? POWERUP_TYPES[forcedKind] || pool[0]
    : pool[Math.floor(Math.random() * pool.length)];

  const clamped = clampToArena(x, y, 42);
  powerups.push({
    id: nextEntityId++,
    x: clamped.x,
    y: clamped.y,
    vx: (Math.random() - 0.5) * 28,
    vy: (Math.random() - 0.5) * 28,
    kind: spec.id,
    label: spec.label,
    shortTag: spec.shortTag,
    color: spec.color,
    duration: spec.duration,
    radius: 15,
    life: 11.0,
    maxLife: 11.0,
  });
}

export function updateEnemies(world, dt, effects) {
  const { player, enemies, enemyProjectiles, wave } = world;

  for (const enemy of enemies) {
    enemy.age += dt;
    enemy.spin += dt * 2.4;
    if (enemy.hitFlash > 0) {
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 7);
    }

    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const toPlayerAngle = Math.atan2(dy, dx);

    if (enemy.kind === 'spindle' || enemy.kind === 'mite') {
      const weave = Math.sin(enemy.age * 4.2 + enemy.id) * 0.42;
      const moveAngle = toPlayerAngle + weave;
      enemy.vx = Math.cos(moveAngle) * enemy.speed;
      enemy.vy = Math.sin(moveAngle) * enemy.speed;
      enemy.angle = moveAngle;
      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;

      if (enemy.kind === 'spindle' && wave >= 2) {
        enemy.fireTimer -= dt;
        if (enemy.fireTimer <= 0) {
          enemy.fireTimer = Math.max(1.7, 2.8 - wave * 0.08);
          const orbSpeed = 235 + wave * 10;
          spawnEnemyProjectile(enemyProjectiles, {
            x: enemy.x,
            y: enemy.y,
            vx: Math.cos(toPlayerAngle) * orbSpeed,
            vy: Math.sin(toPlayerAngle) * orbSpeed,
            radius: 6,
            color: '#ff3860',
            sourceLabel: 'SPINDLE DRONE PULSE',
          });
        }
      }
    } else if (enemy.kind === 'lancer') {
      if (enemy.state === 'seek') {
        const desiredDist = 270;
        const factor = dist > desiredDist ? 1 : -0.35;
        enemy.vx = Math.cos(toPlayerAngle) * enemy.speed * factor - Math.sin(toPlayerAngle) * 58;
        enemy.vy = Math.sin(toPlayerAngle) * enemy.speed * factor + Math.cos(toPlayerAngle) * 58;
        enemy.angle = toPlayerAngle;
        enemy.x += enemy.vx * dt;
        enemy.y += enemy.vy * dt;

        enemy.fireTimer -= dt;
        if (enemy.fireTimer <= 0) {
          enemy.state = 'telegraph';
          enemy.stateTimer = 0.78;
          enemy.angle = toPlayerAngle;
          enemy.telegraphX = enemy.x + Math.cos(toPlayerAngle) * 980;
          enemy.telegraphY = enemy.y + Math.sin(toPlayerAngle) * 980;
        }
      } else if (enemy.state === 'telegraph') {
        enemy.stateTimer -= dt;
        if (enemy.stateTimer > 0.26) {
          const blend = 0.08;
          enemy.angle += Math.sin(toPlayerAngle - enemy.angle) * blend;
          enemy.telegraphX = enemy.x + Math.cos(enemy.angle) * 980;
          enemy.telegraphY = enemy.y + Math.sin(enemy.angle) * 980;
        }
        if (enemy.stateTimer <= 0) {
          const lanceSpeed = 520 + wave * 16;
          spawnEnemyProjectile(enemyProjectiles, {
            x: enemy.x + Math.cos(enemy.angle) * 20,
            y: enemy.y + Math.sin(enemy.angle) * 20,
            vx: Math.cos(enemy.angle) * lanceSpeed,
            vy: Math.sin(enemy.angle) * lanceSpeed,
            radius: 7.5,
            color: '#ff9636',
            sourceLabel: 'RAIL LANCER BOLT',
            isLance: true,
          });
          effects.spawnBurst(
            enemy.x + Math.cos(enemy.angle) * 18,
            enemy.y + Math.sin(enemy.angle) * 18,
            '#ff9636',
            7,
            40,
            150,
            2.4,
          );
          enemy.state = 'seek';
          enemy.fireTimer = Math.max(1.35, 2.35 - wave * 0.08);
        }
      }
    } else if (enemy.kind === 'weaver') {
      const tangent = toPlayerAngle + enemy.orbitDir * 1.05;
      enemy.vx = Math.cos(tangent) * enemy.speed;
      enemy.vy = Math.sin(tangent) * enemy.speed;
      enemy.angle += dt * 1.8 * enemy.orbitDir;
      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;

      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0) {
        enemy.fireTimer = Math.max(1.55, 2.5 - wave * 0.07);
        const orbSpeed = 215 + wave * 8;
        for (const spread of [-0.24, 0.24]) {
          const ang = toPlayerAngle + spread;
          spawnEnemyProjectile(enemyProjectiles, {
            x: enemy.x,
            y: enemy.y,
            vx: Math.cos(ang) * orbSpeed,
            vy: Math.sin(ang) * orbSpeed,
            radius: 6,
            color: '#d875ff',
            sourceLabel: 'PRISM WEAVER SHARD',
          });
        }
      }
    } else if (enemy.kind === 'bulwark') {
      const turnStep = 1.45 * dt;
      const diff = Math.atan2(Math.sin(toPlayerAngle - enemy.angle), Math.cos(toPlayerAngle - enemy.angle));
      enemy.angle += Math.max(-turnStep, Math.min(turnStep, diff));
      enemy.vx = Math.cos(enemy.angle) * enemy.speed;
      enemy.vy = Math.sin(enemy.angle) * enemy.speed;
      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;

      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0) {
        enemy.fireTimer = Math.max(1.4, 2.25 - wave * 0.06);
        const orbSpeed = 245 + wave * 9;
        for (const spread of [-0.28, 0, 0.28]) {
          const ang = enemy.angle + spread;
          spawnEnemyProjectile(enemyProjectiles, {
            x: enemy.x + Math.cos(ang) * 22,
            y: enemy.y + Math.sin(ang) * 22,
            vx: Math.cos(ang) * orbSpeed,
            vy: Math.sin(ang) * orbSpeed,
            radius: 6.5,
            color: '#ff4438',
            sourceLabel: 'BULWARK CANNON SHELL',
          });
        }
      }
    } else if (enemy.kind === 'conduit') {
      const anchorX = ARENA_BOUNDS.centerX + Math.cos(enemy.age * 0.7 + enemy.id) * 260;
      const anchorY = ARENA_BOUNDS.centerY + Math.sin(enemy.age * 0.9 + enemy.id) * 140;
      enemy.x += (anchorX - enemy.x) * Math.min(1, dt * 1.4);
      enemy.y += (anchorY - enemy.y) * Math.min(1, dt * 1.4);
      enemy.angle += dt * 1.35;

      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0) {
        enemy.fireTimer = Math.max(1.15, 1.85 - wave * 0.05);
        const orbSpeed = 195 + wave * 7;
        for (let arm = 0; arm < 4; arm++) {
          const ang = enemy.angle + (Math.PI * 0.5) * arm;
          spawnEnemyProjectile(enemyProjectiles, {
            x: enemy.x + Math.cos(ang) * 22,
            y: enemy.y + Math.sin(ang) * 22,
            vx: Math.cos(ang) * orbSpeed,
            vy: Math.sin(ang) * orbSpeed,
            radius: 6.5,
            color: '#ff61a6',
            sourceLabel: 'STORM CONDUIT PULSE',
          });
        }
      }
    } else if (enemy.kind === 'boss') {
      const targetX = ARENA_BOUNDS.centerX + Math.cos(enemy.age * 0.65) * 235;
      const targetY = ARENA_BOUNDS.top + 165 + Math.sin(enemy.age * 0.95) * 68;
      enemy.x += (targetX - enemy.x) * Math.min(1, dt * 1.8);
      enemy.y += (targetY - enemy.y) * Math.min(1, dt * 1.8);
      enemy.angle += dt * 0.85;

      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0) {
        const enraged = enemy.hp < enemy.maxHp * 0.5;
        enemy.fireTimer = enraged ? 0.85 : 1.18;
        const spokeCount = 6 + enemy.tier * 2;
        const baseRot = enemy.age * 1.3;
        const speed = 215 + enemy.tier * 22;
        for (let i = 0; i < spokeCount; i++) {
          const ang = baseRot + (Math.PI * 2 * i) / spokeCount;
          spawnEnemyProjectile(enemyProjectiles, {
            x: enemy.x + Math.cos(ang) * 34,
            y: enemy.y + Math.sin(ang) * 34,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            radius: 7,
            color: i % 2 === 0 ? '#ff2e55' : '#ff9636',
            sourceLabel: `${enemy.label} VOLLEY`,
          });
        }
      }

      enemy.beamTimer -= dt;
      if (enemy.beamState === 'idle' && enemy.beamTimer <= 0) {
        enemy.beamState = 'telegraph';
        enemy.beamTimer = 0.95;
        enemy.beamAngle = toPlayerAngle;
      } else if (enemy.beamState === 'telegraph') {
        if (enemy.beamTimer > 0.3) {
          const delta = Math.atan2(
            Math.sin(toPlayerAngle - enemy.beamAngle),
            Math.cos(toPlayerAngle - enemy.beamAngle),
          );
          enemy.beamAngle += delta * dt * 2.2;
        }
        if (enemy.beamTimer <= 0) {
          enemy.beamState = 'firing';
          enemy.beamTimer = 0.72;
          effects.addScreenShake(0.32);
        }
      } else if (enemy.beamState === 'firing') {
        enemy.beamAngle += dt * 0.42 * (enemy.tier % 2 === 0 ? -1 : 1);
        if (enemy.beamTimer <= 0) {
          enemy.beamState = 'idle';
          enemy.beamTimer = Math.max(2.1, 3.3 - enemy.tier * 0.3);
        }
      }
    }

    const clamped = clampToArena(enemy.x, enemy.y, enemy.radius + 8);
    enemy.x = clamped.x;
    enemy.y = clamped.y;
  }
}
