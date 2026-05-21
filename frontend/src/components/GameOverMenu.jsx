import React from 'react';

const S = {
  overlay: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(0,0,0,0.7)',
    zIndex: 40,
    gap: 16,
    borderRadius: 8,
  },
  gameOver: {
    color: '#ff6b6b',
    fontSize: 48,
    fontWeight: 800,
    textShadow: '0 0 30px rgba(255,0,0,0.5)',
    letterSpacing: 3,
    fontFamily: '"Segoe UI", system-ui, sans-serif',
  },
  score: {
    color: '#ffe66d',
    fontSize: 28,
    fontWeight: 700,
    fontFamily: '"Segoe UI", system-ui, sans-serif',
  },
  btn: {
    width: 240,
    padding: '12px 0',
    fontSize: 16,
    fontWeight: 600,
    border: '1px solid rgba(255,255,255,0.15)',
    borderRadius: 8,
    cursor: 'pointer',
    fontFamily: '"Segoe UI", system-ui, sans-serif',
    background: 'rgba(255,255,255,0.06)',
    color: '#ccc',
    transition: 'background 0.12s',
  },
  primary: {
    background: 'rgba(78,205,196,0.15)',
    borderColor: 'rgba(78,205,196,0.3)',
    color: '#4ecdc4',
  },
  danger: {
    background: 'rgba(255,107,107,0.1)',
    borderColor: 'rgba(255,107,107,0.25)',
    color: '#ff6b6b',
  },
};

export default function GameOverMenu({ score, onRestart, onMainMenu }) {
  return (
    <div style={S.overlay}>
      <div style={S.gameOver}>GAME OVER</div>
      <div style={S.score}>⭐ {score.toLocaleString()}</div>

      <button
        style={{ ...S.btn, ...S.primary }}
        onClick={onRestart}
        onMouseEnter={(e) => { e.target.style.background = 'rgba(78,205,196,0.25)'; }}
        onMouseLeave={(e) => { e.target.style.background = 'rgba(78,205,196,0.15)'; }}
      >
        🔄 RESTART
      </button>

      <button
        style={{ ...S.btn, ...S.danger }}
        onClick={onMainMenu}
        onMouseEnter={(e) => { e.target.style.background = 'rgba(255,107,107,0.2)'; }}
        onMouseLeave={(e) => { e.target.style.background = 'rgba(255,107,107,0.1)'; }}
      >
        🏠 MAIN MENU
      </button>
    </div>
  );
}
