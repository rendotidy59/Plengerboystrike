import React, { useState, useEffect, useRef, useCallback } from 'react';
import GameCanvas from './components/GameCanvas';
import DebugPanel from './components/DebugPanel';
import MainMenu from './components/MainMenu';
import InGameMenu from './components/InGameMenu';
import GameOverMenu from './components/GameOverMenu';
import useGameLogic from './hooks/useGameLogic';
import './App.css';

// ── Helper: handle both raw and GameEvent WebSocket formats ──
function parseWsData(raw) {
  const data = JSON.parse(raw);

  // GameEvent format: { type, timestamp, data: {...} }
  if (data.type && data.timestamp !== undefined) {
    const inner = data.data || {};
    switch (data.type) {
      case 'blink':
        return { blink: 'normal', ear: inner.ear ?? 0, face_y: inner.face_y ?? 0.5, blink_frames: inner.blink_frames ?? 0 };
      case 'mouth_open':
        return { blink: 'long', ear: inner.ear ?? 0, face_y: inner.face_y ?? 0.5, blink_frames: 0 };
      case 'position':
        // y is in [-1, 1] from backend; map to [0, 1] for face_y
        return { face_y: ((inner.y ?? 0) + 1) / 2, ear: inner.ear ?? 0.25, blink: null, blink_frames: 0 };
      default:
        return data;
    }
  }

  // Raw format: { face_y, ear, blink, blink_frames } — use as-is
  return data;
}

const WS_URL = 'ws://localhost:8765';

export default function App() {
  // ── Game status machine ──
  // 'main_menu' | 'playing' | 'paused' | 'game_over'
  const [gameStatus, setGameStatus] = useState('main_menu');

  const [faceY, setFaceY] = useState(0.5);
  const [ear, setEar] = useState(0.25);
  const [blink, setBlink] = useState(null);
  const [blinkFrames, setBlinkFrames] = useState(0);
  const [status, setStatus] = useState('Connecting...');
  const [disconnected, setDisconnected] = useState(false);
  const [threshold, setThreshold] = useState(0.18);

  // Head movement sensitivity (stored in localStorage)
  const [headSensitivity, setHeadSensitivityVal] = useState(() => {
    const saved = localStorage.getItem('blinkStrike_headSensitivity');
    return saved ? parseFloat(saved) : 1.0;
  });

  // No-blink warning tracking
  const [noBlinkSeconds, setNoBlinkSeconds] = useState(0);
  const lastBlinkRef = useRef(Date.now());
  const wsRef = useRef(null);

  // Game logic
  const {
    lives, score, combo, gameOver,
    update, restart,
    shootAtNearestEnemy,
    areaAttack, areaCooldown,
    setHeadSensitivity,
    setPaused, fullReset,
  } = useGameLogic();

  // Cooldown notification state
  const [cooldownNote, setCooldownNote] = useState(false);

  // ── Sync gameOver → gameStatus ──
  useEffect(() => {
    if (gameOver && gameStatus === 'playing') {
      setGameStatus('game_over');
    }
  }, [gameOver, gameStatus]);

  // ── Keyboard controls ──
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (gameStatus === 'playing') {
          setPaused(true);
          setGameStatus('paused');
        } else if (gameStatus === 'paused') {
          setPaused(false);
          setGameStatus('playing');
        }
      }
      if ((e.key === 'r' || e.key === 'R') && (gameStatus === 'playing' || gameStatus === 'game_over')) {
        restart();
        setPaused(false);
        setGameStatus('playing');
      }
      if ((e.key === 'm' || e.key === 'M') && gameStatus !== 'main_menu') {
        fullReset();
        setGameStatus('main_menu');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameStatus, setPaused, restart, fullReset]);

  // ── Handlers ──
  // Restart & unpause (called by handlePlay and handleRestart)
  const startSpawningWrapper = useCallback(() => {
    restart();
    setPaused(false);
  }, [restart, setPaused]);

  const handlePlay = useCallback(() => {
    fullReset();
    startSpawningWrapper();
    setGameStatus('playing');
  }, [fullReset, startSpawningWrapper]);

  const handlePause = useCallback(() => {
    setPaused(true);
    setGameStatus('paused');
  }, [setPaused]);

  const handleResume = useCallback(() => {
    setPaused(false);
    setGameStatus('playing');
  }, [setPaused]);

  const handleRestart = useCallback(() => {
    restart();
    setPaused(false);
    setGameStatus('playing');
  }, [restart, setPaused]);

  const handleMainMenu = useCallback(() => {
    fullReset();
    setGameStatus('main_menu');
  }, [fullReset]);

  // Shoot on blink = 'normal' (only when playing)
  useEffect(() => {
    if (blink === 'normal' && gameStatus === 'playing') {
      shootAtNearestEnemy(faceY, 800, 600);
    }
  }, [blink, gameStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  // Area attack on blink = 'long' (only when playing)
  useEffect(() => {
    if (blink === 'long' && gameStatus === 'playing') {
      const success = areaAttack(faceY, 800, 600);
      if (!success) {
        setCooldownNote(true);
        setTimeout(() => setCooldownNote(false), 1200);
      }
    }
  }, [blink, gameStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  // Count up seconds since last blink
  useEffect(() => {
    const interval = setInterval(() => {
      setNoBlinkSeconds((Date.now() - lastBlinkRef.current) / 1000);
    }, 200);
    return () => clearInterval(interval);
  }, []);

  // WebSocket connection (always on)
  useEffect(() => {
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => { setStatus('● Connected'); setDisconnected(false); };
    ws.onclose = () => { setStatus('○ Disconnected'); setDisconnected(true); };
    ws.onerror = () => setStatus('⚠ Error');

    ws.onmessage = (msg) => {
      try {
        const data = parseWsData(msg.data);
        if (data.face_y !== undefined) {
          setFaceY(data.face_y);
        }
        if (data.ear !== undefined) {
          setEar(data.ear);
        }
        if (data.blink) {
          setBlink(data.blink);
          setBlinkFrames(data.blink_frames ?? 0);
          lastBlinkRef.current = Date.now();
        }
      } catch (e) {
        // ignore malformed messages
      }
    };

    return () => ws.close();
  }, []);

  // Send threshold changes to backend
  const handleThresholdChange = useCallback((val) => {
    setThreshold(val);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'set_threshold', value: val }));
    }
  }, []);

  // Head sensitivity change
  const handleHeadSensitivityChange = useCallback((val) => {
    setHeadSensitivityVal(val);
    localStorage.setItem('blinkStrike_headSensitivity', val.toString());
    setHeadSensitivity(val);
  }, [setHeadSensitivity]);

  const isInGame = gameStatus === 'playing' || gameStatus === 'paused' || gameStatus === 'game_over';

  return (
    <div className="app">
      <div className="main-row">
        <div className="canvas-wrapper">
          <GameCanvas
            faceY={faceY}
            blink={blink}
            combo={combo}
            headSensitivity={headSensitivity}
            gameStatus={gameStatus}
            onBlinkDone={() => setBlink(null)}
            gameOver={gameOver}
            onPause={handlePause}
            onUpdate={update}
          />

          {/* Main Menu overlay */}
          {gameStatus === 'main_menu' && (
            <MainMenu
              onPlay={handlePlay}
              onQuit={() => alert('Close this tab to quit.')}
            />
          )}

          {/* In-Game Menu (pause) overlay */}
          {gameStatus === 'paused' && (
            <InGameMenu
              onResume={handleResume}
              onRestart={handleRestart}
              onMainMenu={handleMainMenu}
            />
          )}

          {/* Game Over overlay */}
          {gameStatus === 'game_over' && (
            <GameOverMenu
              score={score}
              onRestart={handleRestart}
              onMainMenu={handleMainMenu}
            />
          )}

          {/* Cooldown / disconnect overlays */}
          {areaCooldown > 0 && gameStatus === 'playing' && (
            <div className="cooldown-indicator">
              <span className="cooldown-icon">⏳</span>
              <span className="cooldown-text">{areaCooldown.toFixed(1)}s</span>
            </div>
          )}
          {cooldownNote && (
            <div className="cooldown-toast">⏳ Cooldown</div>
          )}
          {disconnected && (
            <div className="disconnect-overlay">
              <div className="disconnect-box">
                <span className="disconnect-icon">⚠️</span>
                <p className="disconnect-title">Koneksi hilang</p>
                <p className="disconnect-sub">Refresh halaman untuk menyambung ulang</p>
              </div>
            </div>
          )}
        </div>

        {isInGame && (
          <DebugPanel
            faceY={faceY}
            ear={ear}
            blink={blink}
            blinkFrames={blinkFrames}
            threshold={threshold}
            onThresholdChange={handleThresholdChange}
            headSensitivity={headSensitivity}
            onHeadSensitivityChange={handleHeadSensitivityChange}
            noBlinkSeconds={noBlinkSeconds}
          />
        )}
      </div>

      {isInGame && (
        <div className="status-bar">
          <span className="status-dot">{status}</span>
          <span>face_y: {faceY.toFixed(3)}</span>
          <span>ear: {ear.toFixed(3)}</span>
          <span>blink: {blink ?? '—'}</span>
          <span className="stat-lives">❤️ {lives}</span>
          <span className="stat-score">⭐ {score}</span>
          {combo > 1 && <span className="stat-combo">🔥 {combo}x COMBO</span>}
        </div>
      )}
    </div>
  );
}
