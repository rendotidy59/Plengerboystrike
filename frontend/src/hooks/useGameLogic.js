import { useRef, useState, useEffect, useCallback } from 'react';

/**
 * Manages enemies, projectiles, area attack, collision, lives, score, & combo.
 *
 * Called each frame from GameCanvas's rAF via update(faceY, w, h).
 * Spawns enemies every 3s.
 *  blink = 'normal'  →  shootAtNearestEnemy()
 *  blink = 'long'    →  areaAttack()   (3 s cooldown)
 */
export default function useGameLogic() {
  // ── Mutable game state ──
  const enemiesRef         = useRef([]);
  const projectilesRef     = useRef([]);
  const livesRef           = useRef(3);
  const scoreRef           = useRef(0);
  const comboRef           = useRef(0);
  const overRef            = useRef(false);
  const pausedRef          = useRef(false);
  const spawnRef           = useRef(null);
  const comboTimeoutRef    = useRef(null);
  const cooldownIntervalRef = useRef(null);
  const idRef              = useRef(0);

  // ── Head movement sensitivity ──
  const headSensRef = useRef(1.0);
  const setHeadSensitivity = useCallback((val) => {
    headSensRef.current = val;
  }, []);

  const setPaused = useCallback((val) => {
    pausedRef.current = val;
  }, []);

  // Helper: map face_y → player Y using sensitivity formula
  const _playerY = (faceY, canvasH) => {
    const raw = (faceY - 0.5) * headSensRef.current * canvasH + canvasH / 2;
    return Math.max(0, Math.min(canvasH, raw));
  };

  // ── Event accumulator (collected each frame, consumed by canvas) ──
  const eventsRef = useRef({ kills: [], damage: false, areaAttack: false });

  // Area attack
  const cooldownRef = useRef(0);          // seconds remaining
  const waveRef     = useRef(null);       // { x, y, life }  — null when inactive
  const waveDecay   = 2.0;               // life → 0 in ~0.5 s  (2 per second)

  // ── React state (infrequent updates) ──
  const [lives,        setLives]        = useState(3);
  const [score,        setScore]        = useState(0);
  const [combo,        setCombo]        = useState(0);
  const [gameOver,     setGameOver]     = useState(false);
  const [areaCooldown, setAreaCooldown] = useState(0);

  // ── Combo timeout ──
  const resetComboTimer = useCallback(() => {
    if (comboTimeoutRef.current) clearTimeout(comboTimeoutRef.current);
    comboTimeoutRef.current = setTimeout(() => {
      comboRef.current = 0;
      setCombo(0);
    }, 2000);
  }, []);

  // ── Spawn timer ──
  const startSpawning = useCallback(() => {
    if (spawnRef.current) clearInterval(spawnRef.current);
    spawnRef.current = setInterval(() => {
      if (overRef.current || pausedRef.current) return;
      if (enemiesRef.current.length >= 20) return;   // max 20 active
      enemiesRef.current = [
        ...enemiesRef.current,
        { id: ++idRef.current, x: 800, y: Math.random() * 600 },
      ];
    }, 1800);
  }, []);

  useEffect(() => {
    startSpawning();
    return () => clearInterval(spawnRef.current);
  }, [startSpawning]);

  // ── Shoot projectile ──
  const shootAtNearestEnemy = useCallback((faceY, canvasW, canvasH) => {
    if (overRef.current) return;
    if (projectilesRef.current.length >= 5) return;

    const px = canvasW / 2;
    const py = _playerY(faceY, canvasH);
    const enemies = enemiesRef.current;

    let target = null;
    let closest = Infinity;
    for (const e of enemies) {
      const d = (e.x - px) ** 2 + (e.y - py) ** 2;
      if (d < closest) { closest = d; target = e; }
    }

    let vx, vy;
    if (target) {
      const dx = target.x - px;
      const dy = target.y - py;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      vx = (dx / dist) * 8;
      vy = (dy / dist) * 8;
    } else {
      vx = 8; vy = 0;
    }

    projectilesRef.current = [
      ...projectilesRef.current,
      { id: ++idRef.current, x: px, y: py, vx, vy, life: 60 },
    ];
  }, []);

  // ── Area attack (long blink) ──
  const areaAttack = useCallback((faceY, canvasW, canvasH) => {
    if (overRef.current) return false;

    // Cooldown check
    if (cooldownRef.current > 0) return false;

    const px = canvasW / 2;
    const py = _playerY(faceY, canvasH);

    // Destroy enemies within 100 px
    const survivors = [];
    let killed = 0;
    for (const e of enemiesRef.current) {
      const dx = e.x - px;
      const dy = e.y - py;
      if (Math.sqrt(dx * dx + dy * dy) < 100) {
        killed++;
        eventsRef.current.kills.push({ x: e.x, y: e.y });
        eventsRef.current.areaAttack = true;
        scoreRef.current += 10;
        comboRef.current += 1;
        setCombo(comboRef.current);
        resetComboTimer();
      } else {
        survivors.push(e);
      }
    }
    enemiesRef.current = survivors;
    if (killed > 0) setScore(scoreRef.current);

    // Start cooldown
    cooldownRef.current = 3.0;
    setAreaCooldown(3.0);
    if (cooldownIntervalRef.current) clearInterval(cooldownIntervalRef.current);
    cooldownIntervalRef.current = setInterval(() => {
      cooldownRef.current = Math.max(0, cooldownRef.current - 0.1);
      setAreaCooldown(Math.round(cooldownRef.current * 10) / 10);
      if (cooldownRef.current <= 0) {
        clearInterval(cooldownIntervalRef.current);
        cooldownIntervalRef.current = null;
        setAreaCooldown(0);
      }
    }, 100);

    // Trigger wave animation
    waveRef.current = { x: px, y: py, life: 1.0 };

    return true;
  }, [resetComboTimer]);

  // ── Called every frame by GameCanvas ──
  const update = useCallback((faceY, canvasW, canvasH) => {
    // Paused or game over → return frozen state
    if (pausedRef.current) {
      return { enemies: [...enemiesRef.current], projectiles: [...projectilesRef.current], areaWave: waveRef.current ? { ...waveRef.current } : null, events: { kills: [], damage: false, areaAttack: false } };
    }
    if (overRef.current) return { enemies: [], projectiles: [], areaWave: null, events: { kills: [], damage: false, areaAttack: false } };

    const px = canvasW / 2;
    const py = _playerY(faceY, canvasH);

    // ── Decay area wave ──
    let areaWave = null;
    if (waveRef.current) {
      waveRef.current.life -= waveDecay / 60;
      if (waveRef.current.life > 0) {
        areaWave = { ...waveRef.current };
      } else {
        waveRef.current = null;
      }
    }

    // ── Move projectiles ──
    const projectiles = projectilesRef.current;
    const aliveProj = [];

    for (const p of projectiles) {
      const nx = p.x + p.vx;
      const ny = p.y + p.vy;
      const life = p.life - 1;

      if (life <= 0) continue;
      if (nx < -20 || nx > canvasW + 20 || ny < -20 || ny > canvasH + 20) continue;

      let hit = false;
      const newEnemies = [];
      for (const e of enemiesRef.current) {
        const dx = nx - e.x;
        const dy = ny - e.y;
        if (Math.sqrt(dx * dx + dy * dy) < 20) {
          hit = true;
          eventsRef.current.kills.push({ x: e.x, y: e.y });
          scoreRef.current += 10;
          comboRef.current += 1;
          setScore(scoreRef.current);
          setCombo(comboRef.current);
          resetComboTimer();
        } else {
          newEnemies.push(e);
        }
      }
      enemiesRef.current = newEnemies;

      if (!hit) {
        aliveProj.push({ ...p, x: nx, y: ny, life });
      }
    }
    projectilesRef.current = aliveProj;

    // ── Move enemies & player collision ──
    const currentEnemies = enemiesRef.current;
    const surviving = [];
    let dirtyLives = false;
    let dirtyScore = false;

    for (const e of currentEnemies) {
      const nx = e.x - 2;

      if (nx < -30) {
        scoreRef.current += 1;
        dirtyScore = true;
        continue;
      }

      const dx = px - nx;
      const dy = py - e.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 45) {         // player 25px + enemy 20px
        livesRef.current -= 1;
        eventsRef.current.damage = true;
        dirtyLives = true;
        if (livesRef.current <= 0) {
          overRef.current = true;
          if (spawnRef.current) clearInterval(spawnRef.current);
          setGameOver(true);
          setLives(0);
          setScore(scoreRef.current);
          enemiesRef.current = [];
          projectilesRef.current = [];
          waveRef.current = null;
          eventsRef.current = { kills: [], damage: false, areaAttack: false };
          return { enemies: [], projectiles: [], areaWave: null, events: { kills: [], damage: false, areaAttack: false } };
        }
        continue;
      }

      surviving.push({ ...e, x: nx });
    }

    enemiesRef.current = surviving;

    if (dirtyLives) setLives(livesRef.current);
    if (dirtyScore) setScore(scoreRef.current);

    // Snapshot & reset events
    const events = { ...eventsRef.current };
    eventsRef.current = { kills: [], damage: false, areaAttack: false };

    return { enemies: surviving, projectiles: aliveProj, areaWave, events };
  }, [resetComboTimer]);

  // ── Restart ──
  const restart = useCallback(() => {
    enemiesRef.current = [];
    projectilesRef.current = [];
    livesRef.current = 3;
    scoreRef.current = 0;
    comboRef.current = 0;
    overRef.current = false;
    idRef.current = 0;
    cooldownRef.current = 0;
    waveRef.current = null;
    eventsRef.current = { kills: [], damage: false, areaAttack: false };
    if (comboTimeoutRef.current) clearTimeout(comboTimeoutRef.current);
    if (cooldownIntervalRef.current) clearInterval(cooldownIntervalRef.current);
    setLives(3);
    setScore(0);
    setCombo(0);
    setGameOver(false);
    setAreaCooldown(0);
    startSpawning();
  }, [startSpawning]);

  // ── Full reset (back to main menu, clear all) ──
  const fullReset = useCallback(() => {
    enemiesRef.current = [];
    projectilesRef.current = [];
    livesRef.current = 3;
    scoreRef.current = 0;
    comboRef.current = 0;
    overRef.current = false;
    pausedRef.current = false;
    idRef.current = 0;
    cooldownRef.current = 0;
    waveRef.current = null;
    eventsRef.current = { kills: [], damage: false, areaAttack: false };
    if (comboTimeoutRef.current) clearTimeout(comboTimeoutRef.current);
    if (cooldownIntervalRef.current) clearInterval(cooldownIntervalRef.current);
    if (spawnRef.current) clearInterval(spawnRef.current);
    setLives(3);
    setScore(0);
    setCombo(0);
    setGameOver(false);
    setAreaCooldown(0);
  }, []);

  return {
    lives, score, combo, gameOver,
    update, restart,
    shootAtNearestEnemy,
    areaAttack, areaCooldown,
    setHeadSensitivity,
    setPaused, fullReset,
  };
}
