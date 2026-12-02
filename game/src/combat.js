// Risk-Reward Combat & Graze Engine: 12px hull vs 58px graze ring, x1.0-x16.0 multiplier curve,
// Counter-Spark arc parries, directional shield ricochets, 580px EMP Nova, and fatal-hit attribution.
import { PLAYER_CONFIG, POWERUP_TYPES, RISK_SCORING } from './config.js';
import {
  createEnemy,
  spawnCounterSparkBolt,
  spawnPowerupCapsule,
  spawnSurgeCore,
} from './entities.js';

export const COMBAT_SYSTEM_SPEC = {
  hullHitboxPx: 12,
  grazeRingPx: 58,
  maxRiskMultiplier: 16.0,
  pointBlankBonusPx: 155,
};

export function distanceToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) {
    return { dist: Math.hypot(px - x1, py - y1), cx: x1, cy: y1 };
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const cx = x1 + dx * t;
  const cy = y1 + dy * t;
  return { dist: Math.hypot(px - cx, py - cy), cx, cy };
}

export function awardScore(world, basePoints, x, y, effects, tag = '') {
  const earned = Math.round(basePoints * world.riskMultiplier);
  world.score += earned;

  while (
    world.nextLifeMilestoneIndex < PLAYER_CONFIG.extraLifeMilestones.length &&
    world.score >= PLAYER_CONFIG.extraLifeMilestones[world.nextLifeMilestoneIndex]
  ) {
    world.nextLifeMilestoneIndex += 1;
    if (world.lives < PLAYER_CONFIG.maxLives) {
      world.lives += 1;
      effects.spawnFloatingText(world.player.x, world.player.y - 46, '+1 EXTRA SHIP!', '#2dff88', 1.3);
    }
  }

  if (earned >= 180 || tag) {
    const multText = world.riskMultiplier >= 1.5 ? ` x${world.riskMultiplier.toFixed(1)}` : '';
    const label = tag ? `${tag} +${earned}` : `+${earned}${multText}`;
    effects.spawnFloatingText(x, y, label, tag ? '#70f8ff' : '#ffe680', tag ? 1.12 : 0.96);
  }
}

export function bumpRiskMultiplier(world, delta) {
  world.riskMultiplier = Math.min(
    RISK_SCORING.maxMultiplier,
    Number((world.riskMultiplier + delta).toFixed(2)),
  );
  world.peakMultiplier = Math.max(world.peakMultiplier, world.riskMultiplier);
  world.multiplierHoldTimer = RISK_SCORING.decayDelay;
}

export function triggerEmpNova(world, effects, audio) {
  if (world.novaCharge < RISK_SCORING.novaMaxCharge) return false;
  world.novaCharge = 0;
  const { player, enemies, enemyProjectiles } = world;

  let clearedShots = 0;
  for (const shot of enemyProjectiles) {
    effects.spawnBurst(shot.x, shot.y, '#00f0ff', 4, 30, 110, 2.2);
    clearedShots += 1;
  }
  enemyProjectiles.length = 0;

  for (const enemy of enemies) {
    const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    if (dist < 460) {
      enemy.hp -= enemy.isBoss ? 110 : 85;
      enemy.hitFlash = 1;
      effects.spawnLightningBolt(player.x, player.y, enemy.x, enemy.y, '#70f8ff', 0.22);
    }
  }

  if (clearedShots > 0) {
    awardScore(world, clearedShots * 25, player.x, player.y - 32, effects, 'EMP NOVA');
  }
  effects.spawnEmpNovaWave(player.x, player.y);
  audio.playEmpNova();
  return true;
}

function handleEnemyDestroyed(world, enemy, index, effects, audio) {
  const { player, enemies, surgeCores, powerups } = world;
  const distToPlayer = Math.hypot(enemy.x - player.x, enemy.y - player.y);
  const isPointBlank = distToPlayer <= PLAYER_CONFIG.pointBlankRadius;

  let bonusTag = '';
  if (enemy.severedByArc) {
    bumpRiskMultiplier(world, RISK_SCORING.arcSeverBonusGain);
    bonusTag = 'ARC SEVER';
  } else if (isPointBlank) {
    bumpRiskMultiplier(world, RISK_SCORING.pointBlankBonusGain);
    bonusTag = 'CLOSE RISK';
  } else {
    bumpRiskMultiplier(world, RISK_SCORING.killGain);
  }

  world.novaCharge = Math.min(
    RISK_SCORING.novaMaxCharge,
    world.novaCharge + RISK_SCORING.novaKillCharge,
  );
  world.kills += 1;
  awardScore(world, enemy.points, enemy.x, enemy.y - 10, effects, bonusTag);

  const coreCount = enemy.isBoss ? 10 : isPointBlank || enemy.severedByArc ? 3 : 1;
  for (let c = 0; c < coreCount; c++) {
    spawnSurgeCore(surgeCores, enemy.x, enemy.y, enemy.isBoss ? 180 : 65, isPointBlank || enemy.severedByArc);
  }

  if (enemy.kind === 'weaver' && !enemy.severedByArc) {
    for (const offset of [-18, 18]) {
      enemies.push(createEnemy('mite', enemy.x + offset, enemy.y - offset * 0.5, world.wave));
    }
  }

  world.dropCounter += enemy.isBoss ? 8 : enemy.isElite ? 5 : 1;
  if (enemy.isBoss || world.dropCounter >= 7) {
    world.dropCounter = 0;
    spawnPowerupCapsule(powerups, enemy.x, enemy.y);
  }

  effects.spawnWreckage(enemy.x, enemy.y, enemy.color, enemy.isBoss ? 12 : 4, enemy.isBoss ? 1.8 : 1.0);
  effects.spawnBurst(enemy.x, enemy.y, enemy.color, enemy.isBoss ? 24 : 14, 80, enemy.isBoss ? 360 : 260, enemy.isBoss ? 4.4 : 3.2);
  effects.spawnShockwave(enemy.x, enemy.y, enemy.color, enemy.isBoss ? 250 : 82, enemy.isBoss ? 0.58 : 0.34, enemy.isBoss ? 5.5 : 3.2);
  effects.addScreenShake(enemy.isBoss ? 0.72 : 0.2);
  audio.playEnemyShatter(Boolean(enemy.isBoss || enemy.kind === 'bulwark'));
  enemies.splice(index, 1);
}

export function recordFatalPlayerHit(world, reasonLabel, sourceX, sourceY, effects, audio) {
  const { player } = world;
  if (player.invulnTimer > 0 || player.dashInvulnTimer > 0) return;

  if (player.aegisShield) {
    player.aegisShield = false;
    player.invulnTimer = 1.15;
    effects.spawnShockwave(player.x, player.y, '#2dff88', 180, 0.36, 4);
    effects.spawnFloatingText(player.x, player.y - 26, 'AEGIS ABSORBED!', '#2dff88', 1.18);
    effects.addScreenShake(0.38);
    audio.playEmpNova();
    world.enemyProjectiles = world.enemyProjectiles.filter(
      (shot) => Math.hypot(shot.x - player.x, shot.y - player.y) > 175,
    );
    return;
  }

  world.lastDeathReason = reasonLabel;
  world.fatalMarker = { x: sourceX, y: sourceY, label: reasonLabel, timer: 1.4 };
  world.lives -= 1;
  world.riskMultiplier = Math.max(1.0, Number((world.riskMultiplier * 0.5).toFixed(2)));

  effects.spawnBurst(player.x, player.y, '#00f0ff', 32, 90, 360, 3.8);
  effects.spawnBurst(sourceX, sourceY, '#ff2e55', 18, 60, 220, 3.4);
  effects.spawnShockwave(player.x, player.y, '#ff2e55', 135, 0.42, 4);
  effects.triggerScreenFlash('#ff2e55', 0.34);
  effects.addScreenShake(0.75);
  audio.playPlayerHit();

  world.hitFreezeTimer = 0.34;
  if (world.lives <= 0) {
    world.pendingGameOver = true;
  } else {
    player.invulnTimer = PLAYER_CONFIG.respawnInvulnTime;
    world.enemyProjectiles = world.enemyProjectiles.filter(
      (shot) => Math.hypot(shot.x - player.x, shot.y - player.y) > 210,
    );
  }
}

export function resolveCombatStep(world, dt, effects, audio) {
  const { player, playerBolts, arcCoils, enemies, enemyProjectiles, surgeCores, powerups } = world;

  // 1. Player bolts vs enemies & boss pylons
  for (let b = playerBolts.length - 1; b >= 0; b--) {
    const bolt = playerBolts[b];
    let hitSomething = false;

    for (let e = enemies.length - 1; e >= 0; e--) {
      const enemy = enemies[e];

      if (enemy.isBoss && enemy.pylons) {
        for (const pylon of enemy.pylons) {
          if (!pylon.alive) continue;
          const pAng = enemy.angle + pylon.angleOffset;
          const px = enemy.x + Math.cos(pAng) * 66;
          const py = enemy.y + Math.sin(pAng) * 66;
          if (Math.hypot(bolt.x - px, bolt.y - py) <= 15 + bolt.radius) {
            pylon.hp -= bolt.damage;
            effects.spawnArmorShards(px, py, Math.atan2(bolt.y - enemy.y, bolt.x - enemy.x), '#ffc83b', 3);
            if (pylon.hp <= 0) {
              pylon.alive = false;
              awardScore(world, 450, px, py, effects, 'PYLON SHATTER');
              effects.spawnWreckage(px, py, '#ff9636', 4, 1.15);
              effects.spawnShockwave(px, py, '#ffc83b', 88, 0.35, 3.5);
              audio.playEnemyShatter(false);
            }
            hitSomething = true;
            break;
          }
        }
        if (hitSomething) break;
      }

      const d = Math.hypot(bolt.x - enemy.x, bolt.y - enemy.y);
      if (d <= enemy.radius + bolt.radius) {
        if (enemy.shieldedFront) {
          const hitDir = Math.atan2(bolt.y - enemy.y, bolt.x - enemy.x);
          const angleDiff = Math.abs(
            Math.atan2(Math.sin(hitDir - enemy.angle), Math.cos(hitDir - enemy.angle)),
          );
          if (angleDiff < 1.08) {
            effects.spawnBurst(bolt.x, bolt.y, '#70f8ff', 6, 60, 180, 2.2);
            effects.spawnFloatingText(bolt.x, bolt.y - 10, 'ARMOR! FLANK IT', '#89a7cc', 0.8);
            audio.playShieldRicochet();
            hitSomething = true;
            break;
          }
        }

        const alivePylons = enemy.isBoss && enemy.pylons ? enemy.pylons.filter((p) => p.alive).length : 0;
        const dmgScale = alivePylons > 0 ? 0.55 : 1.0;
        enemy.hp -= bolt.damage * dmgScale;
        enemy.hitFlash = 1.0;
        if (enemy.isBoss) {
          effects.spawnArmorShards(
            bolt.x,
            bolt.y,
            Math.atan2(bolt.y - enemy.y, bolt.x - enemy.x),
            enemy.color,
            3,
          );
        } else {
          effects.spawnBurst(bolt.x, bolt.y, '#ffffff', 4, 50, 150, 2.2);
        }
        hitSomething = true;

        if (enemy.hp <= 0) {
          handleEnemyDestroyed(world, enemy, e, effects, audio);
        }
        break;
      }
    }

    if (hitSomething) {
      playerBolts.splice(b, 1);
    }
  }

  // 2. Electrified Arc Coils vs enemies & enemy orbs
  for (let a = arcCoils.length - 1; a >= 0; a--) {
    const coil = arcCoils[a];
    coil.life -= dt;
    coil.tickTimer -= dt;
    if (coil.life <= 0) {
      arcCoils.splice(a, 1);
      continue;
    }

    const canZapFx = coil.tickTimer <= 0;
    if (canZapFx) coil.tickTimer = 0.09;

    for (let s = enemyProjectiles.length - 1; s >= 0; s--) {
      const shot = enemyProjectiles[s];
      if (shot.isLance) continue;
      const seg = distanceToSegment(shot.x, shot.y, coil.x1, coil.y1, coil.x2, coil.y2);
      if (seg.dist <= coil.width + shot.radius) {
        let nearestEnemy = null;
        let minDist = Infinity;
        for (const en of enemies) {
          const ed = Math.hypot(en.x - shot.x, en.y - shot.y);
          if (ed < minDist) {
            minDist = ed;
            nearestEnemy = en;
          }
        }
        spawnCounterSparkBolt(playerBolts, shot.x, shot.y, nearestEnemy);
        bumpRiskMultiplier(world, 0.25);
        effects.spawnBurst(shot.x, shot.y, '#ffd84d', 6, 50, 150, 2.4);
        effects.spawnFloatingText(shot.x, shot.y - 14, 'COUNTER-SPARK!', '#ffd84d', 0.88);
        enemyProjectiles.splice(s, 1);
        world.score += Math.round(45 * world.riskMultiplier);
      }
    }

    for (let e = enemies.length - 1; e >= 0; e--) {
      const enemy = enemies[e];
      const seg = distanceToSegment(enemy.x, enemy.y, coil.x1, coil.y1, coil.x2, coil.y2);
      if (seg.dist <= coil.width + enemy.radius) {
        enemy.hp -= coil.dps * dt;
        enemy.hitFlash = 0.85;
        enemy.severedByArc = true;
        if (canZapFx) {
          effects.spawnLightningBolt(seg.cx, seg.cy, enemy.x, enemy.y, '#70f8ff', 0.1);
          audio.playArcCoilZap();
        }
        if (enemy.hp <= 0) {
          handleEnemyDestroyed(world, enemy, e, effects, audio);
        }
      }
    }
  }

  // 3. Enemy projectiles: Graze risk ring & hull collision
  for (let s = enemyProjectiles.length - 1; s >= 0; s--) {
    const shot = enemyProjectiles[s];
    const dist = Math.hypot(shot.x - player.x, shot.y - player.y);

    if (dist <= player.radius + shot.radius - 1.5) {
      const hitX = shot.x;
      const hitY = shot.y;
      const label = shot.sourceLabel;
      enemyProjectiles.splice(s, 1);
      recordFatalPlayerHit(world, label, hitX, hitY, effects, audio);
      if (world.hitFreezeTimer > 0) return;
      continue;
    }

    if (!shot.grazed && dist <= player.grazeRadius + shot.radius) {
      shot.grazed = true;
      world.grazeCount += 1;
      bumpRiskMultiplier(world, RISK_SCORING.grazeGain);
      world.novaCharge = Math.min(
        RISK_SCORING.novaMaxCharge,
        world.novaCharge + RISK_SCORING.novaGrazeCharge,
      );
      const pts = Math.round(RISK_SCORING.grazeFlatPoints * world.riskMultiplier);
      world.score += pts;
      effects.spawnBurst(
        (player.x + shot.x) * 0.5,
        (player.y + shot.y) * 0.5,
        '#ffc83b',
        5,
        40,
        130,
        2.3,
      );
      effects.spawnFloatingText(player.x, player.y - 24, `GRAZE x${world.riskMultiplier.toFixed(1)}`, '#ffc83b', 0.92);
      audio.playGrazeTick(world.riskMultiplier);
    }
  }

  // 4. Boss sweep laser & enemy body collisions vs player
  for (const enemy of enemies) {
    if (enemy.isBoss && enemy.beamState === 'firing') {
      const bx2 = enemy.x + Math.cos(enemy.beamAngle) * 1100;
      const by2 = enemy.y + Math.sin(enemy.beamAngle) * 1100;
      const seg = distanceToSegment(player.x, player.y, enemy.x, enemy.y, bx2, by2);
      if (seg.dist <= player.radius + 11) {
        recordFatalPlayerHit(world, `${enemy.label} SWEEP BEAM`, seg.cx, seg.cy, effects, audio);
        if (world.hitFreezeTimer > 0) return;
      }
    }

    const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    if (dist <= enemy.radius + player.radius - 2) {
      recordFatalPlayerHit(world, `${enemy.label} HULL IMPACT`, enemy.x, enemy.y, effects, audio);
      if (world.hitFreezeTimer > 0) return;
    }
  }

  // 5. Surge Cores & Power-up Capsules collection
  for (let c = surgeCores.length - 1; c >= 0; c--) {
    const core = surgeCores[c];
    core.life -= dt;
    if (core.life <= 0) {
      surgeCores.splice(c, 1);
      continue;
    }
    const dx = player.x - core.x;
    const dy = player.y - core.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 175) {
      const pull = (1 - dist / 175) * 560 + 160;
      core.vx += (dx / Math.max(1, dist)) * pull * dt * 6;
      core.vy += (dy / Math.max(1, dist)) * pull * dt * 6;
    } else {
      core.vx *= 0.94;
      core.vy *= 0.94;
    }
    core.x += core.vx * dt;
    core.y += core.vy * dt;

    if (dist <= player.radius + core.radius + 10) {
      awardScore(world, core.value, core.x, core.y, effects, '');
      world.multiplierHoldTimer = Math.max(world.multiplierHoldTimer, 1.8);
      surgeCores.splice(c, 1);
    }
  }

  for (let p = powerups.length - 1; p >= 0; p--) {
    const item = powerups[p];
    item.life -= dt;
    if (item.life <= 0) {
      powerups.splice(p, 1);
      continue;
    }
    item.x += item.vx * dt;
    item.y += item.vy * dt;

    const dist = Math.hypot(player.x - item.x, player.y - item.y);
    if (dist < 130) {
      item.x += ((player.x - item.x) / Math.max(1, dist)) * 185 * dt;
      item.y += ((player.y - item.y) / Math.max(1, dist)) * 185 * dt;
    }

    if (dist <= player.radius + item.radius + 8) {
      if (item.kind === POWERUP_TYPES.TWIN_COIL.id) {
        player.tripleCoilTimer = POWERUP_TYPES.TWIN_COIL.duration;
      } else if (item.kind === POWERUP_TYPES.OVERCLOCK.id) {
        player.overclockTimer = POWERUP_TYPES.OVERCLOCK.duration;
        player.dashCooldown = 0;
      } else if (item.kind === POWERUP_TYPES.AEGIS_SHIELD.id) {
        player.aegisShield = true;
      }
      awardScore(world, 300, item.x, item.y - 12, effects, item.label);
      effects.spawnShockwave(item.x, item.y, item.color, 95, 0.34, 3.5);
      audio.playPowerupPickup();
      powerups.splice(p, 1);
    }
  }
}

export function findNearestThreat(world) {
  const { player, enemies, enemyProjectiles } = world;
  let nearest = null;
  let bestDist = Infinity;

  for (const shot of enemyProjectiles) {
    const d = Math.hypot(shot.x - player.x, shot.y - player.y) - shot.radius;
    if (d < bestDist) {
      bestDist = d;
      nearest = {
        x: shot.x,
        y: shot.y,
        radius: shot.radius + 6,
        dist: Math.max(0, d),
        kind: 'projectile',
      };
    }
  }

  for (const enemy of enemies) {
    const d = Math.hypot(enemy.x - player.x, enemy.y - player.y) - enemy.radius;
    if (d < bestDist) {
      bestDist = d;
      nearest = {
        x: enemy.x,
        y: enemy.y,
        radius: enemy.radius + 8,
        dist: Math.max(0, d),
        kind: 'enemy',
      };
    }
  }

  if (nearest && nearest.dist < 320) {
    return nearest;
  }
  return null;
}
