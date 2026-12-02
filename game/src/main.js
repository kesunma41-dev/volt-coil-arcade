// VOLT COIL Arcade Runtime Loop & State Machine: 60Hz simulation, zero-latency R-key restart,
// P-key unobstructed pause + Period single-frame step, title attract showcase, and 340ms fatal-hit freeze.
import { SynthesizedArcadeAudio } from './audio.js';
import { resolveCombatStep, triggerEmpNova } from './combat.js';
import { ARENA_BOUNDS, PLAYER_CONFIG, RISK_SCORING } from './config.js';
import { createEffectsSystem } from './effects.js';
import {
  clampToArena,
  createEnemy,
  createPlayer,
  performSparkDash,
  spawnPlayerBolts,
  updateEnemies,
} from './entities.js';
import { createInputController } from './input.js';
import { renderArcadeFrame } from './render.js';
import { loadHighScoreBoard, recordHighScoreRun } from './storage.js';
import { getWaveTitle, startNextWave, updateWaveDirector } from './waves.js';

const canvas = document.getElementById('arcade-canvas');
const ctx = canvas.getContext('2d');

const audio = new SynthesizedArcadeAudio();
const effects = createEffectsSystem();
const input = createInputController(canvas, () => audio.unlockAudio());

const initialBoard = loadHighScoreBoard();

const world = {
  mode: 'title',
  score: 0,
  lastRunScore: 0,
  highScore: initialBoard[0] ? initialBoard[0].score : 0,
  leaderboard: initialBoard,
  placedRank: null,
  lives: PLAYER_CONFIG.startLives,
  credits: PLAYER_CONFIG.startCredits,
  wave: 1,
  waveTitle: getWaveTitle(1),
  waveTotalHostiles: 8,
  isBossWave: false,
  waveBannerTimer: 0,
  intermissionTimer: 0.8,
  riskMultiplier: 1.0,
  peakMultiplier: 1.0,
  multiplierHoldTimer: 0,
  novaCharge: 0,
  kills: 0,
  grazeCount: 0,
  dropCounter: 0,
  nextLifeMilestoneIndex: 0,
  hitFreezeTimer: 0,
  pendingGameOver: false,
  lastDeathReason: '',
  fatalMarker: null,
  player: createPlayer(),
  playerBolts: [],
  arcCoils: [],
  enemies: [],
  enemyProjectiles: [],
  surgeCores: [],
  powerups: [],
  spawnQueue: [],
};

function seedAttractBackdrop() {
  world.enemies = [
    createEnemy('spindle', ARENA_BOUNDS.left + 125, ARENA_BOUNDS.top + 135, 1),
    createEnemy('lancer', ARENA_BOUNDS.right - 135, ARENA_BOUNDS.top + 150, 2),
    createEnemy('weaver', ARENA_BOUNDS.left + 130, ARENA_BOUNDS.bottom - 135, 2),
    createEnemy('conduit', ARENA_BOUNDS.right - 135, ARENA_BOUNDS.bottom - 140, 3),
    createEnemy('bulwark', ARENA_BOUNDS.left + 115, ARENA_BOUNDS.centerY, 4),
    createEnemy('mite', ARENA_BOUNDS.right - 115, ARENA_BOUNDS.centerY, 2),
  ];
}

export function instantRestartGame() {
  if (world.credits > 0) {
    world.credits -= 1;
  } else {
    world.credits = PLAYER_CONFIG.startCredits - 1;
  }

  effects.reset();
  world.mode = 'playing';
  world.score = 0;
  world.placedRank = null;
  world.lives = PLAYER_CONFIG.startLives;
  world.wave = 0;
  world.riskMultiplier = RISK_SCORING.minMultiplier;
  world.peakMultiplier = RISK_SCORING.minMultiplier;
  world.multiplierHoldTimer = 0;
  world.novaCharge = 35;
  world.kills = 0;
  world.grazeCount = 0;
  world.dropCounter = 4;
  world.nextLifeMilestoneIndex = 0;
  world.hitFreezeTimer = 0;
  world.pendingGameOver = false;
  world.lastDeathReason = '';
  world.fatalMarker = null;
  world.player = createPlayer();
  world.playerBolts = [];
  world.arcCoils = [];
  world.enemies = [];
  world.enemyProjectiles = [];
  world.surgeCores = [];
  world.powerups = [];
  world.spawnQueue = [];

  startNextWave(world, effects, audio);
}

function enterGameOver() {
  world.mode = 'gameover';
  world.pendingGameOver = false;
  world.lastRunScore = world.score;
  const result = recordHighScoreRun(world.leaderboard, world.score, world.wave);
  world.leaderboard = result.board;
  world.placedRank = result.placedRank;
  world.highScore = Math.max(world.highScore, result.bestScore);
  audio.playGameOver();
}

function updateProjectiles(dt) {
  for (let i = world.playerBolts.length - 1; i >= 0; i--) {
    const b = world.playerBolts[i];
    b.life -= dt;
    b.prevX = b.x;
    b.prevY = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (
      b.life <= 0 ||
      b.x < ARENA_BOUNDS.left ||
      b.x > ARENA_BOUNDS.right ||
      b.y < ARENA_BOUNDS.top ||
      b.y > ARENA_BOUNDS.bottom
    ) {
      effects.spawnBurst(b.x, b.y, '#00f0ff', 3, 20, 80, 1.7);
      world.playerBolts.splice(i, 1);
    }
  }

  for (let i = world.enemyProjectiles.length - 1; i >= 0; i--) {
    const s = world.enemyProjectiles[i];
    s.life -= dt;
    s.prevX = s.x;
    s.prevY = s.y;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (
      s.life <= 0 ||
      s.x < ARENA_BOUNDS.left - 20 ||
      s.x > ARENA_BOUNDS.right + 20 ||
      s.y < ARENA_BOUNDS.top - 20 ||
      s.y > ARENA_BOUNDS.bottom + 20
    ) {
      world.enemyProjectiles.splice(i, 1);
    }
  }
}

function updatePlayingSimulation(dt) {
  if (world.fatalMarker && world.fatalMarker.timer > 0) {
    world.fatalMarker.timer = Math.max(0, world.fatalMarker.timer - dt);
  }

  if (world.hitFreezeTimer > 0) {
    world.hitFreezeTimer -= dt;
    effects.update(dt * 0.45);
    if (world.hitFreezeTimer <= 0 && world.pendingGameOver) {
      enterGameOver();
    }
    return;
  }

  const { player } = world;
  const moveVec = input.getMoveVector();

  // Same-frame direct velocity response
  const speedScale = player.overclockTimer > 0 ? 1.16 : 1.0;
  player.vx = moveVec.dx * PLAYER_CONFIG.moveSpeed * speedScale;
  player.vy = moveVec.dy * PLAYER_CONFIG.moveSpeed * speedScale;
  const clamped = clampToArena(player.x + player.vx * dt, player.y + player.vy * dt, player.radius + 6);
  player.x = clamped.x;
  player.y = clamped.y;

  player.trail.push({ x: player.x, y: player.y });
  if (player.trail.length > 10) {
    player.trail.shift();
  }

  if (input.pointer.hasMoved) {
    player.aimAngle = Math.atan2(input.pointer.y - player.y, input.pointer.x - player.x);
  } else if (Math.hypot(moveVec.dx, moveVec.dy) > 0.1) {
    player.aimAngle = Math.atan2(moveVec.dy, moveVec.dx);
  }

  player.fireTimer = Math.max(0, player.fireTimer - dt);
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  player.dashInvulnTimer = Math.max(0, player.dashInvulnTimer - dt);
  player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  player.tripleCoilTimer = Math.max(0, player.tripleCoilTimer - dt);
  player.overclockTimer = Math.max(0, player.overclockTimer - dt);
  player.muzzleFlash = Math.max(0, player.muzzleFlash - dt);

  if (input.consumeDash() && player.dashCooldown <= 0) {
    performSparkDash(player, moveVec, input.pointer, world.arcCoils, effects, audio);
  }

  if (input.consumeNova()) {
    triggerEmpNova(world, effects, audio);
  }

  if (input.isFiring() && player.fireTimer <= 0) {
    const cooldown = player.overclockTimer > 0 ? PLAYER_CONFIG.fireCooldown * 0.78 : PLAYER_CONFIG.fireCooldown;
    player.fireTimer = cooldown;
    spawnPlayerBolts(player, world.playerBolts);
    audio.playIonBolt(player.tripleCoilTimer > 0);
  }

  // Risk multiplier decay
  if (world.multiplierHoldTimer > 0) {
    world.multiplierHoldTimer = Math.max(0, world.multiplierHoldTimer - dt);
  } else if (world.riskMultiplier > RISK_SCORING.minMultiplier) {
    world.riskMultiplier = Math.max(
      RISK_SCORING.minMultiplier,
      Number((world.riskMultiplier - RISK_SCORING.decayPerSecond * dt).toFixed(2)),
    );
  }

  updateWaveDirector(world, dt, effects, audio);
  updateEnemies(world, dt, effects);
  updateProjectiles(dt);
  resolveCombatStep(world, dt, effects, audio);
  effects.update(dt);
  audio.updateMusicPulse(dt, true, world.isBossWave);
}

function updateSimulationStep(dt) {
  if (input.consumeMute()) {
    audio.toggleMute();
  }
  if (input.consumeInsertCoin()) {
    world.credits = Math.min(99, world.credits + 1);
    audio.playPowerupPickup();
  }

  if (world.mode === 'title') {
    for (const enemy of world.enemies) {
      enemy.spin += dt * 1.8;
      enemy.angle += dt * 0.6;
    }
    effects.update(dt);
    if (input.consumeStartOrClick() || input.consumeRestart()) {
      instantRestartGame();
    }
    return;
  }

  if (world.mode === 'paused') {
    if (input.consumePause()) {
      world.mode = 'playing';
    } else if (input.consumeStepFrame()) {
      const stepDt = 1 / 60;
      pulseTime += stepDt;
      updatePlayingSimulation(stepDt);
    } else if (input.consumeRestart()) {
      instantRestartGame();
    }
    return;
  }

  if (world.mode === 'gameover') {
    effects.update(dt);
    if (input.consumeRestart() || input.consumeStartOrClick()) {
      instantRestartGame();
    }
    return;
  }

  if (input.consumePause()) {
    world.mode = 'paused';
    return;
  }
  if (input.consumeRestart()) {
    instantRestartGame();
    return;
  }

  updatePlayingSimulation(dt);
}

seedAttractBackdrop();

let lastTimestamp = performance.now();
let pulseTime = 0;

function animationLoop(now) {
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
  lastTimestamp = now;
  if (world.mode !== 'paused') {
    pulseTime += rawDt;
  }

  updateSimulationStep(rawDt);
  renderArcadeFrame(ctx, world, effects, input, audio.muted, pulseTime);
  input.endFrame();

  window.requestAnimationFrame(animationLoop);
}

window.__VOLT_COIL_STATE__ = () => ({
  mode: world.mode,
  score: world.score,
  highScore: world.highScore,
  wave: world.wave,
  waveTitle: world.waveTitle,
  isBossWave: world.isBossWave,
  waveBannerTimer: world.waveBannerTimer,
  bossBeamState: (world.enemies.find((e) => e.isBoss) || {}).beamState || 'none',
  bossBeamTimer: Number(((world.enemies.find((e) => e.isBoss) || {}).beamTimer || 0).toFixed(3)),
  lives: world.lives,
  credits: world.credits,
  riskMultiplier: world.riskMultiplier,
  novaCharge: world.novaCharge,
  dashReady: world.player.dashCooldown <= 0.01,
  arcCoilCount: world.arcCoils.length,
  wreckageCount: effects.wreckage.length,
  shockwaves: effects.shockwaves.map((s) => ({
    maxRadius: s.maxRadius,
    progress: Number((1 - s.life / s.maxLife).toFixed(3)),
  })),
  player: { x: Math.round(world.player.x), y: Math.round(world.player.y) },
  enemies: world.enemies.map((e) => ({
    kind: e.kind,
    isBoss: Boolean(e.isBoss),
    x: Math.round(e.x),
    y: Math.round(e.y),
    hp: Math.round(e.hp),
    maxHp: Math.round(e.maxHp),
  })),
  powerups: world.powerups.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y), kind: p.kind })),
  cores: world.surgeCores.slice(0, 6).map((c) => ({ x: Math.round(c.x), y: Math.round(c.y) })),
  threats: world.enemyProjectiles.slice(0, 32).map((s) => ({
    x: Math.round(s.x),
    y: Math.round(s.y),
    vx: Math.round(s.vx),
    vy: Math.round(s.vy),
    grazed: Boolean(s.grazed),
  })),
  totalThreats: world.enemyProjectiles.length,
  lastDeathReason: world.lastDeathReason,
});

window.requestAnimationFrame(animationLoop);
