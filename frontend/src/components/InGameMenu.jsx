import React from 'react';

const S = {
  overlay: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(0,0,0,0.75)',
    zIndex: 40,
    gap: 16,
    borderRadius: 8,
  },
  paused: {
    color: '#ffe66d',
    fontSize: 36,
    fontWeight: 700,
    letterSpacing: 4,
    marginBottom: 8,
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

export default function InGameMenu({ onResume, onRestart, onMainMenu }) {
  return (
    <div style={S.overlay}>
      <div style={S.paused}>PAUSED</div>

      <button
        style={{ ...S.btn, ...S.primary }}
        onClick={onResume}
        onMouseEnter={(e) => { e.target.style.background = 'rgba(78,205,196,0.25)'; }}
        onMouseLeave={(e) => { e.target.style.background = 'rgba(78,205,196,0.15)'; }}
      >
        ▶ RESUME
      </button>

      <button
        style={S.btn}
        onClick={onRestart}
        onMouseEnter={(e) => { e.target.style.background = 'rgba(255,255,255,0.12)'; }}
        onMouseLeave={(e) => { e.target.style.background = 'rgba(255,255,255,0.06)'; }}
      >
        🔄 RESTART
      </button>

      <button
        style={{ ...S.btn, ...S.danger }}
        onClick={onMainMenu}
        onMouseEnter={(e) => { e.target.style.background = 'rgba(255,107,107,0.2)'; }}
        onMouseLeave={(e) => { e.target.style.background = 'rgba(255,107,107,0.1)'; }}
      >
        🏠 QUIT TO MAIN MENU
      </button>
    </div>
  );
}
