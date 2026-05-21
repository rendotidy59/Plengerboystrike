import React from 'react';

const styles = {
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    padding: '16px 24px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    pointerEvents: 'none',
    zIndex: 10,
    fontFamily: '"Segoe UI", system-ui, sans-serif',
  },
  left: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  score: {
    color: '#ffe66d',
    fontSize: '28px',
    fontWeight: 700,
    textShadow: '0 0 12px rgba(255,230,109,0.5)',
  },
  combo: {
    color: '#4ecdc4',
    fontSize: '18px',
    fontWeight: 600,
    textShadow: '0 0 10px rgba(78,205,196,0.5)',
  },
  right: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: '6px',
  },
  status: {
    fontSize: '13px',
    fontWeight: 500,
  },
  statusDot: {
    display: 'inline-block',
    width: 8,
    height: 8,
    borderRadius: '50%',
    marginRight: 6,
  },
  earBar: {
    width: 100,
    height: 6,
    borderRadius: 3,
    background: '#ffffff22',
    overflow: 'hidden',
    marginTop: 2,
  },
  earFill: {
    height: '100%',
    borderRadius: 3,
    transition: 'width 0.1s ease',
  },
  btn: {
    pointerEvents: 'auto',
    background: 'rgba(255,255,255,0.08)',
    border: '1px solid rgba(255,255,255,0.15)',
    color: '#fff',
    padding: '6px 14px',
    borderRadius: 6,
    cursor: 'pointer',
    fontSize: 13,
    fontWeight: 500,
    marginTop: 8,
  },
};

export default function HUD({ score, combo, connectionStatus, headDir, ear, onQuit }) {
  const statusColor =
    connectionStatus === 'connected' ? '#2ecc71' : '#e74c3c';

  const earColor = ear < 0.15 ? '#e74c3c' : ear < 0.22 ? '#f39c12' : '#2ecc71';
  const earPercent = Math.min(100, Math.max(0, (ear / 0.35) * 100));

  return (
    <div style={styles.overlay}>
      <div style={styles.left}>
        <span style={styles.score}>⚡ {score.toLocaleString()}</span>
        {combo > 1 && (
          <span style={styles.combo}>
            {combo}x COMBO
            {combo >= 10 ? ' 🔥' : combo >= 5 ? ' ✨' : ''}
          </span>
        )}
        <div style={{ marginTop: 4 }}>
          <span style={{ ...styles.status, color: '#aaa' }}>Eye Openness</span>
          <div style={styles.earBar}>
            <div style={{ ...styles.earFill, width: `${earPercent}%`, background: earColor }} />
          </div>
        </div>
      </div>

      <div style={styles.right}>
        <span style={{ ...styles.status, color: statusColor }}>
          <span style={{ ...styles.statusDot, background: statusColor }} />
          {connectionStatus === 'connected' ? 'Face Tracked' : 'No Signal'}
        </span>
        <span style={{ ...styles.status, color: '#aaa' }}>
          Head: {headDir.toUpperCase()}
        </span>
        <button style={styles.btn} onClick={onQuit}>
          ✕ Quit
        </button>
      </div>
    </div>
  );
}
