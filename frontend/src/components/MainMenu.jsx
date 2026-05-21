import React from 'react';

const S = {
  overlay: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'radial-gradient(ellipse at center, #1a1a3e 0%, #08081a 70%)',
    zIndex: 50,
    gap: 24,
    borderRadius: 8,
  },
  title: {
    fontSize: 52,
    fontWeight: 800,
    color: '#4ecdc4',
    textShadow: '0 0 40px rgba(78,205,196,0.4), 0 4px 8px rgba(0,0,0,0.6)',
    letterSpacing: 4,
    fontFamily: '"Segoe UI", system-ui, sans-serif',
  },
  subtitle: {
    fontSize: 16,
    color: '#7efff7',
    letterSpacing: 2,
    marginTop: -16,
    opacity: 0.8,
  },
  btn: {
    padding: '14px 56px',
    fontSize: 18,
    fontWeight: 700,
    border: 'none',
    borderRadius: 10,
    cursor: 'pointer',
    letterSpacing: 1,
    transition: 'transform 0.12s, box-shadow 0.12s',
    fontFamily: '"Segoe UI", system-ui, sans-serif',
  },
  playBtn: {
    background: 'linear-gradient(135deg, #4ecdc4, #7efff7)',
    color: '#0a0a1a',
    boxShadow: '0 0 30px rgba(78,205,196,0.3)',
  },
  quitBtn: {
    background: 'transparent',
    color: '#888',
    border: '1px solid rgba(255,255,255,0.12)',
    boxShadow: 'none',
  },
  hint: {
    color: '#555',
    fontSize: 12,
    marginTop: -8,
  },
};

export default function MainMenu({ onPlay, onQuit }) {
  return (
    <div style={S.overlay}>
      <h1 style={S.title}>BLINK STRIKE</h1>
      <p style={S.subtitle}>Fight Sleep With Blinks</p>

      <button
        style={{ ...S.btn, ...S.playBtn }}
        onClick={onPlay}
        onMouseEnter={(e) => {
          e.target.style.transform = 'scale(1.05)';
          e.target.style.boxShadow = '0 0 50px rgba(78,205,196,0.5)';
        }}
        onMouseLeave={(e) => {
          e.target.style.transform = 'scale(1)';
          e.target.style.boxShadow = '0 0 30px rgba(78,205,196,0.3)';
        }}
      >
        ▶ PLAY
      </button>

      <button
        style={{ ...S.btn, ...S.quitBtn }}
        onClick={onQuit}
        onMouseEnter={(e) => { e.target.style.color = '#ccc'; }}
        onMouseLeave={(e) => { e.target.style.color = '#888'; }}
      >
        ✕ QUIT
      </button>

      <p style={S.hint}>Close tab to quit — this is a web app</p>
    </div>
  );
}
