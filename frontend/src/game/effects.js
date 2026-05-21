/**
 * Vibe effects: screen shake, red flash, particles, sounds, milestones.
 *
 * All functions are self-contained — call them from GameCanvas's rAF loop.
 */

// ── Audio ──────────────────────────────────────────────
let _audioCtx = null;

function _getCtx() {
  if (!_audioCtx) {
    _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return _audioCtx;
}

/** Short high-pitched pop when enemy dies */
export function playPop() {
  try {
    const ctx = _getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.1);
  } catch (_) { /* mute */ }
}

/** Whoosh sweep for area attack */
export function playWhoosh() {
  try {
    const ctx = _getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(600, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.4);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.5);
  } catch (_) { /* mute */ }
}

// ── Particles ───────────────────────────────────────────

/** Create burst of small particles at (x, y). Returns array of particle objects. */
export function spawnParticles(x, y, count = 8, color = '#ffe66d') {
  const particles = [];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
    const speed = 1.5 + Math.random() * 3;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1.0,
      decay: 0.02 + Math.random() * 0.04,
      radius: 2 + Math.random() * 4,
      color,
    });
  }
  return particles;
}

/** Advance all particles by dt seconds. Returns survivors. */
export function updateParticles(particles, dt) {
  const alive = [];
  for (const p of particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.life -= p.decay;
    if (p.life > 0) alive.push(p);
  }
  return alive;
}

/** Draw particles onto canvas context */
export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * p.life, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ── Screen Shake / Flash ────────────────────────────────

/** Returns canvas offset { x, y } for shake, decaying over timer */
export function shakeOffset(shakeTimer) {
  if (shakeTimer <= 0) return { x: 0, y: 0 };
  const intensity = shakeTimer * 8;
  return {
    x: (Math.random() - 0.5) * intensity * 2,
    y: (Math.random() - 0.5) * intensity * 2,
  };
}

/** Returns flash alpha (0–1) for red overlay */
export function flashAlpha(flashTimer) {
  if (flashTimer <= 0) return 0;
  return flashTimer * 0.4;
}

// ── Combo Milestones ────────────────────────────────────

const MILESTONES = { 10: 'GREAT!', 20: 'AWESOME!', 30: 'UNSTOPPABLE!' };

/**
 * Check if combo just hit a milestone. Returns text or null.
 * Tracks last-seen combo to avoid repeats.
 */
let _lastCombo = 0;
export function checkMilestone(combo) {
  if (combo > _lastCombo) {
    _lastCombo = combo;
    for (const [n, text] of Object.entries(MILESTONES)) {
      if (combo >= Number(n) && combo - 1 < Number(n)) {
        return text;
      }
    }
  }
  if (combo < _lastCombo) _lastCombo = combo; // reset on combo loss
  return null;
}
