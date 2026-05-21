import React, { useRef, useEffect } from 'react';
import {
  playPop, playWhoosh, spawnParticles, updateParticles, drawParticles,
  shakeOffset, flashAlpha, checkMilestone,
} from '../game/effects';

const W = 800;
const H = 600;
const RADIUS = 40;
const YELLOW_DURATION = 0.2;
const LONG_SCALE_DURATION = 0.6;
const SHAKE_DURATION = 0.1;
const FLASH_DURATION = 0.2;
const MILESTONE_DURATION = 1.5;

/** Helper: draw an organic blob shape (used for monsters) */
function drawBlob(ctx, cx, cy, r) {
  const segments = 8;
  ctx.beginPath();
  for (let i = 0; i < segments; i++) {
    const angle = (Math.PI * 2 * i) / segments;
    const offset = r * (0.85 + Math.sin(i * 2.3) * 0.15);
    const px = cx + Math.cos(angle) * offset;
    const py = cy + Math.sin(angle) * offset;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export default function GameCanvas({
  faceY,
  blink,
  combo,
  headSensitivity,
  gameStatus,
  onBlinkDone,
  onPause,
  onUpdate,
}) {
  const canvasRef = useRef(null);
  const animRef = useRef({
    yellowTimer: 0,
    longTimer: 0,
    lastTime: 0,
    faceY: 0.5,
    headSensitivity: 1.0,
    blinkQueue: [],
    gameStatus: 'main_menu',
    // Vibe effects
    shakeTimer: 0,
    flashTimer: 0,
    particles: [],
    milestoneText: null,
    milestoneTimer: 0,
    // FPS tracking
    fps: 60,
    fpsFrames: 0,
    fpsLastTime: 0,
  });

  // Sync faceY into ref
  useEffect(() => {
    animRef.current.faceY = faceY;
  }, [faceY]);

  // Sync combo into ref
  useEffect(() => {
    animRef.current.combo = combo;
  }, [combo]);

  // Sync headSensitivity into ref
  useEffect(() => {
    animRef.current.headSensitivity = headSensitivity;
  }, [headSensitivity]);

  // Sync gameStatus into ref
  useEffect(() => {
    animRef.current.gameStatus = gameStatus;
  }, [gameStatus]);

  // Push blinks
  useEffect(() => {
    if (!blink) return;
    animRef.current.blinkQueue.push(blink);
    onBlinkDone?.();
  }, [blink]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Render loop ──
  useEffect(() => {
    const ctx = canvasRef.current.getContext('2d');
    const a = animRef.current;
    a.lastTime = performance.now();

    // Load space background once
    const bgImg = new Image();
    bgImg.src = '/assets/bg-space.png';
    let bgLoaded = false;
    bgImg.onload = () => { bgLoaded = true; };

    // Pre-generate starfield
    const stars = [];
    for (let i = 0; i < 80; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: Math.random() * 1.5 + 0.5,
        twinkle: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.02 + 0.005,
      });
    }

    let raf;

    function draw(timestamp) {
      const dt = (timestamp - a.lastTime) / 1000;
      a.lastTime = timestamp;

      // ── FPS tracking ──
      a.fpsFrames++;
      if (timestamp - a.fpsLastTime >= 500) {
        a.fps = Math.round(a.fpsFrames / ((timestamp - a.fpsLastTime) / 1000));
        a.fpsFrames = 0;
        a.fpsLastTime = timestamp;
      }

      // ── Process blink queue ──
      while (a.blinkQueue.length > 0) {
        const b = a.blinkQueue.shift();
        if (b === 'normal') a.yellowTimer = YELLOW_DURATION;
        else if (b === 'long') a.longTimer = LONG_SCALE_DURATION;
      }
      a.yellowTimer = Math.max(0, a.yellowTimer - dt);
      a.longTimer = Math.max(0, a.longTimer - dt);

      // ── Vibe timer decay ──
      a.shakeTimer = Math.max(0, a.shakeTimer - dt);
      a.flashTimer = Math.max(0, a.flashTimer - dt);
      a.milestoneTimer = Math.max(0, a.milestoneTimer - dt);
      if (a.milestoneTimer <= 0) a.milestoneText = null;

      // Update particles
      a.particles = updateParticles(a.particles, dt);

      // ── Run game logic (skip when not playing) ──
      let result = {};
      if (a.gameStatus === 'playing') {
        result = onUpdate?.(a.faceY, W, H) || {};
      }
      const enemies = result.enemies || [];
      const projectiles = result.projectiles || [];
      const areaWave = result.areaWave || null;
      const events = result.events || {};

      // ── Process events ──
      if (events.kills?.length) {
        for (const k of events.kills) {
          a.particles.push(...spawnParticles(k.x, k.y, 8, '#ffe66d'));
        }
        a.shakeTimer = SHAKE_DURATION;
        playPop();
      }
      if (events.areaAttack) {
        playWhoosh();
      }
      if (events.damage) {
        a.flashTimer = FLASH_DURATION;
      }
      // Combo milestones (check against synced ref)
      if (a.combo > 0) {
        const mText = checkMilestone(a.combo);
        if (mText) {
          a.milestoneText = mText;
          a.milestoneTimer = MILESTONE_DURATION;
        }
      }

      // ── Player circle ──
      // Sensitivity formula: (faceY - 0.5) * sens * H + H/2, clamped
      const rawY = (a.faceY - 0.5) * a.headSensitivity * H + H / 2;
      const cy = Math.max(0, Math.min(H, rawY));
      const cx = W / 2;

      let scale = 1;
      if (a.longTimer > 0) {
        const t = 1 - a.longTimer / LONG_SCALE_DURATION;
        scale = 1 + Math.sin(t * Math.PI) * 1.5;
      }

      // ── Draw ──
      ctx.clearRect(0, 0, W, H);

      // Background — space image or fallback gradient
      if (bgLoaded) {
        ctx.drawImage(bgImg, 0, 0, W, H);
      } else {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
        bgGrad.addColorStop(0, '#0a0a2e');
        bgGrad.addColorStop(0.5, '#1a1a4e');
        bgGrad.addColorStop(1, '#0d0d1a');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);
      }

      // Twinkling starfield
      for (const s of stars) {
        s.twinkle += s.speed;
        const alpha = 0.3 + Math.sin(s.twinkle) * 0.3;
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // ── Screen shake ──
      const shake = shakeOffset(a.shakeTimer);
      ctx.save();
      ctx.translate(shake.x, shake.y);

      // ── Draw enemies (monsters by type) ──
      for (const e of enemies) {
        const mx = e.x;
        const my = e.y;
        const s = e.radius || 20;
        const anim = e.id * 0.3 + a.lastTime * 0.005;

        ctx.save();
        ctx.translate(mx, my);

        if (e.type === 'heavy') {
          // Heavy monster — large dark spiked blob
          const bob = Math.sin(anim) * 3;
          ctx.translate(0, bob);
          ctx.shadowColor = '#a29bfe';
          ctx.shadowBlur = 18;
          ctx.fillStyle = '#6c5ce7';
          drawBlob(ctx, 0, 0, s + 8);
          ctx.fill();
          ctx.fillStyle = '#5f27cd';
          for (let i = 0; i < 6; i++) {
            const a2 = (Math.PI * 2 * i) / 6 + anim * 0.5;
            const spikeL = s + 12;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a2 - 0.15) * (s + 3), Math.sin(a2 - 0.15) * (s + 3));
            ctx.lineTo(Math.cos(a2) * spikeL, Math.sin(a2) * spikeL);
            ctx.lineTo(Math.cos(a2 + 0.15) * (s + 3), Math.sin(a2 + 0.15) * (s + 3));
            ctx.fill();
          }
        } else if (e.type === 'speedy') {
          // Speedy monster — small sharp diamond
          ctx.shadowColor = '#fd79a8';
          ctx.shadowBlur = 12;
          ctx.fillStyle = '#e84393';
          ctx.beginPath();
          ctx.moveTo(0, -s - 4);
          ctx.lineTo(s + 2, 2);
          ctx.lineTo(0, s + 4);
          ctx.lineTo(-s - 2, 2);
          ctx.closePath();
          ctx.fill();
        } else {
          // Normal monster — round blob
          const bob = Math.sin(anim) * 2;
          ctx.translate(0, bob);
          ctx.shadowColor = '#00b894';
          ctx.shadowBlur = 14;
          ctx.fillStyle = '#55efc4';
          drawBlob(ctx, 0, 0, s);
          ctx.fill();
          ctx.fillStyle = '#00b894';
          drawBlob(ctx, 0, 0, s - 3);
          ctx.fill();
        }

        // Eyes (all monster types)
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(-s * 0.3, -s * 0.2, s * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(s * 0.3, -s * 0.2, s * 0.3, 0, Math.PI * 2);
        ctx.fill();
        // Pupils
        ctx.fillStyle = '#0d0d1a';
        ctx.beginPath();
        ctx.arc(-s * 0.25, -s * 0.22, s * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(s * 0.35, -s * 0.22, s * 0.12, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // ── Draw projectiles (yellow circles) ──
      for (const p of projectiles) {
        ctx.save();
        ctx.shadowColor = '#ffe66d';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#ffe66d';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
        ctx.fill();
        // Bright core
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // ── Area-attack expanding wave ──
      if (areaWave && areaWave.life > 0) {
        const t = 1 - areaWave.life;          // 0 → 1
        const waveR = t * 100;                 // expands to 100 px
        const alpha = areaWave.life * 0.6;     // fade out

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.arc(areaWave.x, areaWave.y, waveR, 0, Math.PI * 2);
        ctx.stroke();

        // Inner glow ring
        ctx.globalAlpha = alpha * 0.4;
        ctx.lineWidth = 8;
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(areaWave.x, areaWave.y, waveR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // ── Player UFO ──
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      // Glow aura
      ctx.shadowColor = a.yellowTimer > 0 ? '#ffe66d' : '#4ecdc4';
      ctx.shadowBlur = 24;

      // Saucer body (flattened ellipse)
      ctx.fillStyle = a.yellowTimer > 0 ? '#ffe66d' : '#7efff7';
      ctx.beginPath();
      ctx.ellipse(0, 4, RADIUS, RADIUS * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dome on top
      ctx.fillStyle = a.yellowTimer > 0 ? '#ffd93d' : '#4ecdc4';
      ctx.beginPath();
      ctx.ellipse(0, -12, RADIUS * 0.5, RADIUS * 0.55, 0, Math.PI, 0);
      ctx.fill();

      // Glow beam underneath
      ctx.shadowBlur = 0;
      ctx.fillStyle = a.yellowTimer > 0
        ? 'rgba(255,230,109,0.3)'
        : 'rgba(78,205,196,0.3)';
      ctx.beginPath();
      ctx.moveTo(-RADIUS * 0.4, RADIUS * 0.45);
      ctx.lineTo(RADIUS * 0.4, RADIUS * 0.45);
      ctx.lineTo(RADIUS * 0.1, RADIUS * 1.2);
      ctx.lineTo(-RADIUS * 0.1, RADIUS * 1.2);
      ctx.fill();

      // Cockpit window
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(0, -8, 8, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(78,205,196,0.3)';
      ctx.beginPath();
      ctx.ellipse(-2, -10, 3, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // ── Draw particles ──
      drawParticles(ctx, a.particles);

      // ── Close shake transform ──
      ctx.restore();

      // ── Flash overlay (red, on damage) ──
      const fa = flashAlpha(a.flashTimer);
      if (fa > 0) {
        ctx.fillStyle = `rgba(255,0,0,${fa})`;
        ctx.fillRect(0, 0, W, H);
      }

      // ── Milestone text ──
      if (a.milestoneText) {
        const alpha = Math.min(1, a.milestoneTimer / 0.3);
        const scale = 1 + (1 - Math.min(1, a.milestoneTimer / MILESTONE_DURATION)) * 0.3;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        ctx.translate(W / 2, H / 2 - 60);
        ctx.scale(scale, scale);
        ctx.fillStyle = '#ffe66d';
        ctx.font = 'bold 52px "Segoe UI", system-ui, sans-serif';
        ctx.shadowColor = '#ff9f43';
        ctx.shadowBlur = 30;
        ctx.fillText(a.milestoneText, 0, 0);
        ctx.restore();
      }

      // ── FPS counter ──
      ctx.save();
      ctx.font = '12px monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = a.fps >= 50 ? '#4ecdc4' : a.fps >= 30 ? '#f39c12' : '#e74c3c';
      ctx.shadowBlur = 0;
      ctx.fillText(`${a.fps} FPS`, 10, 22);
      ctx.restore();

      // ── Paused indicator ──
      if (a.gameStatus === 'paused') {
        ctx.save();
        ctx.font = 'bold 32px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.fillText('⏸ PAUSED', W / 2, H / 2 - 40);
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.font = '14px "Segoe UI", system-ui, sans-serif';
        ctx.fillText('Press ESC to resume', W / 2, H / 2 + 10);
        ctx.restore();
      }

      // ── Hamburger menu button (top-right) ──
      if (a.gameStatus === 'playing') {
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(W - 50, 8, 42, 36);
        ctx.fillStyle = '#ccc';
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('☰', W - 29, 33);
        ctx.restore();
      }

      raf = requestAnimationFrame(draw);
    }

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [onUpdate, onBlinkDone]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      onClick={(e) => {
        // Hamburger button hit-test (top-right 42×36 at (W-50, 8))
        const rect = e.target.getBoundingClientRect();
        const sx = W / rect.width;
        const sy = H / rect.height;
        const mx = (e.clientX - rect.left) * sx;
        const my = (e.clientY - rect.top) * sy;
        if (mx >= W - 50 && mx <= W - 8 && my >= 8 && my <= 44) {
          onPause?.();
        }
      }}
      style={{
        display: 'block',
        margin: '0 auto',
        borderRadius: 8,
        maxWidth: '100vw',
        maxHeight: 'calc(100vh - 48px)',
      }}
    />
  );
}
