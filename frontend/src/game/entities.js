/**
 * Game entities for Blink & Strike.
 *
 * Player:     A warrior sprite that moves left/right via head movement.
 * Enemy:      "Sleep" creatures that drift toward the player.
 * Projectile: Blink-powered attacks launched at enemies.
 * Particle:   Visual effects for hits, kills, yawns.
 */

export function createPlayer() {
  return {
    x: 0.5,        // normalized [0,1]
    y: 0.75,
    radius: 30,
    targetX: 0.5,
    targetY: 0.75,
    lerpSpeed: 0.12,
    color: '#4ecdc4',
    glowColor: '#7efff7',
  };
}

let enemyIdCounter = 0;

export function createEnemy(x, y, type = 'normal') {
  const types = {
    normal:  { radius: 20, speed: 0.003, hp: 1, color: '#6c5ce7', score: 10 },
    heavy:   { radius: 35, speed: 0.0015, hp: 3, color: '#a29bfe', score: 30 },
    speedy:  { radius: 14, speed: 0.006, hp: 1, color: '#fd79a8', score: 20 },
  };
  const t = types[type] || types.normal;
  return {
    id: ++enemyIdCounter,
    x: x ?? Math.random(),
    y: y ?? -0.1,
    radius: t.radius,
    speed: t.speed,
    hp: t.hp,
    maxHp: t.hp,
    color: t.color,
    score: t.score,
    type,
    wobble: Math.random() * Math.PI * 2,
    wobbleSpeed: (Math.random() - 0.5) * 0.02,
  };
}

let projectileIdCounter = 0;

export function createProjectile(fromX, fromY, toX, toY) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const dist = Math.sqrt(dx * dx + dy * dy) || 1;
  return {
    id: ++projectileIdCounter,
    x: fromX,
    y: fromY,
    vx: (dx / dist) * 0.02,
    vy: (dy / dist) * 0.02,
    radius: 6,
    color: '#ffe66d',
    trail: [],
    life: 1.0,
  };
}

export function createParticle(x, y, color, count = 8) {
  const particles = [];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const speed = 0.005 + Math.random() * 0.015;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1.0,
      decay: 0.02 + Math.random() * 0.03,
      radius: 2 + Math.random() * 4,
      color,
    });
  }
  return particles;
}
