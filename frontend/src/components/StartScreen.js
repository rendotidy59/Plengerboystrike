import React, { useState } from 'react';

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100vh',
    gap: '32px',
    background: 'radial-gradient(ellipse at center, #1a1a3e 0%, #08081a 70%)',
    fontFamily: '"Segoe UI", system-ui, sans-serif',
  },
  title: {
    fontSize: '56px',
    fontWeight: 800,
    color: '#4ecdc4',
    textShadow: '0 0 40px rgba(78,205,196,0.4), 0 4px 8px rgba(0,0,0,0.5)',
    letterSpacing: '2px',
  },
  subtitle: {
    fontSize: '18px',
    color: '#a0a0c0',
    marginTop: '-20px',
  },
  tagline: {
    fontSize: '15px',
    color: '#6c6c8a',
    marginTop: '-28px',
  },
  controls: {
    display: 'flex',
    gap: '40px',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  controlCard: {
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 12,
    padding: '20px 28px',
    textAlign: 'center',
    minWidth: 140,
  },
  controlIcon: {
    fontSize: '36px',
    marginBottom: 8,
  },
  controlLabel: {
    color: '#ccc',
    fontSize: 14,
    fontWeight: 600,
  },
  controlDesc: {
    color: '#777',
    fontSize: 12,
    marginTop: 4,
  },
  startBtn: {
    padding: '16px 48px',
    fontSize: '20px',
    fontWeight: 700,
    color: '#0a0a1a',
    background: 'linear-gradient(135deg, #4ecdc4, #7efff7)',
    border: 'none',
    borderRadius: 12,
    cursor: 'pointer',
    boxShadow: '0 0 30px rgba(78,205,196,0.3)',
    transition: 'transform 0.15s, box-shadow 0.15s',
    letterSpacing: '1px',
  },
  hint: {
    color: '#666',
    fontSize: 13,
    marginTop: -16,
  },
};

export default function StartScreen({ onStart }) {
  const [hover, setHover] = useState(false);

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>Blink & Strike</h1>
      <p style={styles.subtitle}>⚔️ Fight Sleepiness with Your Face</p>
      <p style={styles.tagline}>Allow camera access to play</p>

      <div style={styles.controls}>
        <div style={styles.controlCard}>
          <div style={styles.controlIcon}>👁️</div>
          <div style={styles.controlLabel}>Blink</div>
          <div style={styles.controlDesc}>Shoot projectiles</div>
        </div>
        <div style={styles.controlCard}>
          <div style={styles.controlIcon}>↔️</div>
          <div style={styles.controlLabel}>Move Head</div>
          <div style={styles.controlDesc}>Dodge &amp; aim</div>
        </div>
        <div style={styles.controlCard}>
          <div style={styles.controlIcon}>🥱</div>
          <div style={styles.controlLabel}>Yawn</div>
          <div style={styles.controlDesc}>Spawns extra foes</div>
        </div>
      </div>

      <button
        style={{
          ...styles.startBtn,
          transform: hover ? 'scale(1.05)' : 'scale(1)',
          boxShadow: hover
            ? '0 0 50px rgba(78,205,196,0.5)'
            : '0 0 30px rgba(78,205,196,0.3)',
        }}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onClick={onStart}
      >
        ▶ START GAME
      </button>

      <p style={styles.hint}>
        Make sure your camera is connected and the Python backend is running.
      </p>
    </div>
  );
}
