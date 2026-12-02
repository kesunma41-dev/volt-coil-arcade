// Escalating Wave Director & Boss Schedule: 6 distinct enemy classes in readable perimeter formations,
// multi-phase 3-pylon Boss Titan encounters every 3rd wave (Waves 3, 6, 9+), and +400*wave clear bonuses.
import { ARENA_BOUNDS } from './config.js';
import { createEnemy } from './entities.js';

export const WAVE_DIRECTOR_SPEC = {
  hostileArchetypes: 6,
  bossEveryNWaves: 3,
  waveClearBonusPerWave: 400,
};

const WAVE_TITLES = [
  'PERIMETER SPARK',
  'CROSSFIRE LANES',
  'BOSS // HEX-WARDEN KRONOS',
  'BULWARK PHALANX',
  'PRISM OVERLOAD',
  'BOSS // SOLAR SOVEREIGN',
  'CAPACITOR TEMPEST',
  'LANCER CROSS-GRID',
  'BOSS // OMEGA CONDUIT',
];

export function getWaveTitle(waveNum) {
  if (waveNum <= WAVE_TITLES.length) {
    return WAVE_TITLES[waveNum - 1];
  }
  if (waveNum % 3 === 0) {
    return `BOSS // OVERSEER MK-${Math.floor(waveNum / 3)}`;
  }
  return `HYPER SURGE SECTOR ${waveNum}`;
}

function pickSpawnEdgePoint(index, total) {
  const perimeterSlot = (index / Math.max(1, total) + Math.random() * 0.08) % 1;
  const pad = 34;
  const left = ARENA_BOUNDS.left + pad;
  const right = ARENA_BOUNDS.right - pad;
  const top = ARENA_BOUNDS.top + pad;
  const bottom = ARENA_BOUNDS.bottom - pad;

  if (perimeterSlot < 0.35) {
    const t = perimeterSlot / 0.35;
    return { x: left + (right - left) * t, y: top };
  }
  if (perimeterSlot < 0.6) {
    const t = (perimeterSlot - 0.35) / 0.25;
    return { x: right, y: top + (bottom - top) * t };
  }
  if (perimeterSlot < 0.8) {
    const t = (perimeterSlot - 0.6) / 0.2;
    return { x: right - (right - left) * t, y: bottom };
  }
  const t = (perimeterSlot - 0.8) / 0.2;
  return { x: left, y: bottom - (bottom - top) * t };
}

export function buildWaveSpawnQueue(waveNum) {
  const queue = [];

  if (waveNum % 3 === 0) {
    queue.push({
      delay: 0.35,
      kind: 'boss',
      x: ARENA_BOUNDS.centerX,
      y: ARENA_BOUNDS.top + 115,
    });
    const escortCount = 2 + Math.min(5, Math.floor(waveNum / 3));
    for (let i = 0; i < escortCount; i++) {
      const pos = pickSpawnEdgePoint(i, escortCount);
      queue.push({
        delay: 2.2 + i * 1.6,
        kind: i % 2 === 0 ? 'spindle' : 'lancer',
        x: pos.x,
        y: pos.y,
      });
    }
    return queue;
  }

  const totalCount = 6 + waveNum * 2;
  for (let i = 0; i < totalCount; i++) {
    const pos = pickSpawnEdgePoint(i, totalCount);
    let kind = 'spindle';

    if (waveNum === 1) {
      kind = i >= totalCount - 2 ? 'lancer' : 'spindle';
    } else if (waveNum === 2) {
      if (i === totalCount - 1) kind = 'conduit';
      else if (i % 3 === 1) kind = 'lancer';
      else if (i % 4 === 3) kind = 'weaver';
    } else if (waveNum === 4) {
      if (i === totalCount - 1) kind = 'conduit';
      else if (i % 4 === 0) kind = 'bulwark';
      else if (i % 3 === 1) kind = 'lancer';
      else kind = 'spindle';
    } else {
      const roll = (i * 7 + waveNum * 3) % 12;
      if (roll === 0) kind = 'conduit';
      else if (roll < 3 && waveNum >= 4) kind = 'bulwark';
      else if (roll < 6) kind = 'lancer';
      else if (roll < 9) kind = 'weaver';
      else kind = 'spindle';
    }

    const waveGroup = Math.floor(i / 4);
    queue.push({
      delay: 0.25 + waveGroup * 1.85 + (i % 4) * 0.24,
      kind,
      x: pos.x,
      y: pos.y,
    });
  }

  return queue;
}

export function updateWaveDirector(world, dt, effects, audio) {
  if (world.waveBannerTimer > 0) {
    world.waveBannerTimer = Math.max(0, world.waveBannerTimer - dt);
  }

  for (let i = world.spawnQueue.length - 1; i >= 0; i--) {
    const item = world.spawnQueue[i];
    item.delay -= dt;
    if (item.delay <= 0) {
      const distToPlayer = Math.hypot(item.x - world.player.x, item.y - world.player.y);
      let sx = item.x;
      let sy = item.y;
      if (distToPlayer < 170 && item.kind !== 'boss') {
        sx = ARENA_BOUNDS.centerX + (world.player.x < ARENA_BOUNDS.centerX ? 380 : -380);
        sy = ARENA_BOUNDS.top + 80;
      }
      const enemy = createEnemy(item.kind, sx, sy, world.wave);
      world.enemies.push(enemy);
      effects.spawnShockwave(sx, sy, enemy.isBoss ? '#ff2e55' : '#ff7b29', enemy.isBoss ? 110 : 42, 0.35, 3);
      world.spawnQueue.splice(i, 1);
    }
  }

  if (world.spawnQueue.length === 0 && world.enemies.length === 0) {
    world.intermissionTimer -= dt;
    if (world.intermissionTimer <= 0) {
      startNextWave(world, effects, audio);
    }
  }
}

export function startNextWave(world, effects, audio) {
  world.wave += 1;
  world.waveTitle = getWaveTitle(world.wave);
  world.isBossWave = world.wave % 3 === 0;
  world.waveBannerTimer = 2.35;
  world.intermissionTimer = 1.05;
  world.spawnQueue = buildWaveSpawnQueue(world.wave);
  world.waveTotalHostiles = Math.max(1, world.spawnQueue.length);

  if (world.wave > 1) {
    const waveClearBonus = (world.wave - 1) * 400;
    world.score += waveClearBonus;
    effects.spawnFloatingText(
      world.player.x,
      world.player.y - 34,
      `WAVE CLEAR +${waveClearBonus}`,
      '#00f0ff',
      1.18,
    );
  }

  audio.playWaveBanner(world.isBossWave);
}
