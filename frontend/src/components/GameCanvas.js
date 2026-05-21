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
    combo: 0,
    headSensitivity: 1.0,
    blinkQueue: [],
    gameStatus: 'main_menu',
    shakeTimer: 0,
    flashTimer: 0,
    particles: [],
    milestoneText: null,
    milestoneTimer: 0,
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
      let color = '#4ecdc4';
      if (a.yellowTimer > 0) color = '#ffe66d';
      const r = RADIUS * scale;

      // ── Draw ──
      ctx.clearRect(0, 0, W, H);

      // Background
      ctx.fillStyle = '#0d0d1a';
      ctx.fillRect(0, 0, W, H);

      // ── Screen shake ──
      const shake = shakeOffset(a.shakeTimer);
      ctx.save();
      ctx.translate(shake.x, shake.y);

      // Grid
      ctx.strokeStyle = 'rgba(255,255,255,0.025)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let y = 0; y < H; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }

      // Guide line
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.setLineDash([6, 12]);
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(W, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      // ── Draw enemies (red squares) ──
      for (const e of enemies) {
        const size = 30;
        const ex = e.x - size / 2;
        const ey = e.y - size / 2;

        // Glow
        ctx.save();
        ctx.shadowColor = '#ff4444';
        ctx.shadowBlur = 12;

        // Body
        ctx.fillStyle = '#e74c3c';
        ctx.fillRect(ex, ey, size, size);

        // Inner highlight
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fillRect(ex + 3, ey + 3, size - 6, size - 6);

        // Cross pattern
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ex + 6, ey + 6);
        ctx.lineTo(ex + size - 6, ey + size - 6);
        ctx.moveTo(ex + size - 6, ey + 6);
        ctx.lineTo(ex + 6, ey + size - 6);
        ctx.stroke();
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

      // ── Player circle ──
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 20 + (a.yellowTimer > 0 ? 20 : 0);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.beginPath();
      ctx.arc(cx - r * 0.15, cy - r * 0.25, r * 0.35, 0, Math.PI * 2);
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

