/**
 * Game engine — pure functions that compute next game state.
 *
 * State shape:
 * {
 *   player: { x, y, targetX, targetY, lerpSpeed, radius, color, glowColor },
 *   enemies: Enemy[],
 *   projectiles: Projectile[],
 *   particles: Particle[],
 *   blinkFlash: number (0–1 fading),
 *   score: number,
 *   time: number,
 *   spawnTimer: number,
 *   enemySpawnInterval: number,
 * }
 */

import {
  createPlayer,
  createEnemy,
  createProjectile,
  createParticle,
} from './entities';

export function createGameState() {
  return {
    player: createPlayer(),
    enemies: [],
    projectiles: [],
    particles: [],
    blinkFlash: 0,
    time: 0,
    spawnTimer: 0,
    enemySpawnInterval: 120, // frames between auto-spawns
  };
}

const HEAD_MOVE_MAP = {
  left:  { dx: -0.12, dy: 0 },
  right: { dx: 0.12, dy: 0 },
  up:    { dx: 0, dy: -0.1 },
  down:  { dx: 0, dy: 0.1 },
  center: { dx: 0, dy: 0 },
};

export function updateGameState(state, event) {
  const next = { ...state, time: state.time + 1 };
  next.enemies = [...state.enemies];
  next.projectiles = [...state.projectiles];
  next.particles = [...state.particles];

  switch (event.action) {
    case 'strike': {
      // Blink: fire projectile toward nearest enemy, flash screen
      next.blinkFlash = 1.0;

      const player = next.player;
      let target = null;
      let closest = Infinity;

      for (const enemy of next.enemies) {
        const dx = enemy.x - player.x;
        const dy = enemy.y - player.y;
        const dist = dx * dx + dy * dy;
        if (dist < closest) {
          closest = dist;
          target = enemy;
        }
      }

      if (target) {
        next.projectiles.push(
          createProjectile(player.x, player.y, target.x, target.y)
        );
      } else {
        // No target — fire straight up
        next.projectiles.push(
          createProjectile(player.x, player.y, player.x, player.y - 0.5)
        );
      }
      break;
    }

    case 'move': {
      const dir = HEAD_MOVE_MAP[event.direction] || HEAD_MOVE_MAP.center;
      next.player = {
        ...state.player,
        targetX: clamp(state.player.targetX + dir.dx, 0.08, 0.92),
        targetY: clamp(state.player.targetY + dir.dy, 0.2, 0.9),
      };
      break;
    }

    case 'track_head': {
      // Continuous head tracking: map head pos to player position
      const tx = event.x !== undefined ? (event.x + 1) / 2 : state.player.targetX;
      const ty = event.y !== undefined ? (event.y + 1) / 2 : state.player.targetY;
      next.player = {
        ...state.player,
        targetX: clamp(tx, 0.08, 0.92),
        targetY: clamp(ty, 0.15, 0.85),
      };
      break;
    }

    case 'spawn_enemy': {
      next.enemies.push(createEnemy(Math.random(), -0.05, randomEnemyType()));
      break;
    }

    case 'penalty': {
      // Lose combo, spawn extra enemy as punishment
      next.enemies.push(createEnemy(Math.random() * 0.8 + 0.1, -0.1, 'speedy'));
      break;
    }

    default:
      break;
  }

  // --- Simulation tick (runs every frame) ---

  // Smooth player movement
  next.player = {
    ...next.player,
    x: lerp(next.player.x, next.player.targetX, next.player.lerpSpeed),
    y: lerp(next.player.y, next.player.targetY, next.player.lerpSpeed),
  };

  // Fade blink flash
  next.blinkFlash = Math.max(0, state.blinkFlash - 0.05);

  // Move enemies down
  next.enemies = next.enemies.map(enemy => {
    const wobbleX = Math.sin(enemy.wobble + next.time * 0.05) * 0.01;
    return {
      ...enemy,
      y: enemy.y + enemy.speed,
      x: enemy.x + wobbleX,
      wobble: enemy.wobble + enemy.wobbleSpeed,
    };
  });

  // Move projectiles
  next.projectiles = next.projectiles
    .map(p => ({
      ...p,
      x: p.x + p.vx,
      y: p.y + p.vy,
      trail: [...p.trail.slice(-8), { x: p.x, y: p.y }],
      life: p.life - 0.015,
    }))
    .filter(p => p.life > 0 && p.y > -0.2 && p.y < 1.2);

  // Collision: projectiles vs enemies
  const deadEnemyIds = new Set();
  const deadProjectileIds = new Set();

  for (const proj of next.projectiles) {
    for (const enemy of next.enemies) {
      if (deadEnemyIds.has(enemy.id)) continue;
      const dx = proj.x - enemy.x;
      const dy = proj.y - enemy.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 0.04) {
        deadProjectileIds.add(proj.id);
        const newHp = enemy.hp - 1;
        if (newHp <= 0) {
          deadEnemyIds.add(enemy.id);
          // Explosion particles
          next.particles.push(...createParticle(enemy.x, enemy.y, enemy.color, 12));
        } else {
          // Update enemy HP in place
          const idx = next.enemies.findIndex(e => e.id === enemy.id);
          if (idx !== -1) {
            next.enemies[idx] = { ...enemy, hp: newHp };
          }
        }
      }
    }
  }

  next.projectiles = next.projectiles.filter(p => !deadProjectileIds.has(p.id));
  next.enemies = next.enemies.filter(e => !deadEnemyIds.has(e.id));

  // Remove enemies that go off screen (player takes damage — lose combo)
  next.enemies = next.enemies.filter(e => e.y < 1.1);

  // Auto-spawn enemies over time
  next.spawnTimer += 1;
  if (next.spawnTimer >= next.enemySpawnInterval) {
    next.spawnTimer = 0;
    next.enemies.push(createEnemy(Math.random(), -0.05, randomEnemyType()));
    // Gradually increase difficulty
    next.enemySpawnInterval = Math.max(30, state.enemySpawnInterval - 0.5);
  }

  // Update particles
  next.particles = next.particles
    .map(p => ({
      ...p,
      x: p.x + p.vx,
      y: p.y + p.vy,
      life: p.life - p.decay,
    }))
    .filter(p => p.life > 0);

  // Remove dead enemies that went off screen (they already passed)
  // Already filtered above

  return next;
}

// --- Helpers ---

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function randomEnemyType() {
  const r = Math.random();
  if (r < 0.6) return 'normal';
  if (r < 0.85) return 'speedy';
  return 'heavy';
}
