import React from 'react';

const styles = {
  panel: {
    width: 260,
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 10,
    padding: '18px 20px',
    fontFamily: '"Segoe UI", system-ui, monospace',
    fontSize: 13,
    color: '#aaa',
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    alignSelf: 'flex-start',
    flexShrink: 0,
  },
  title: {
    color: '#7efff7',
    fontSize: 14,
    fontWeight: 700,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  row: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    color: '#777',
  },
  value: {
    color: '#ccc',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  highlight: {
    color: '#ffe66d',
    fontWeight: 700,
  },
  warn: {
    color: '#ff6b6b',
    fontWeight: 700,
  },
  green: {
    color: '#2ecc71',
  },
  slider: {
    width: '100%',
    accentColor: '#4ecdc4',
    marginTop: 2,
    cursor: 'pointer',
  },
  small: {
    fontSize: 11,
    color: '#555',
    textAlign: 'center',
  },
};

export default function DebugPanel({
  faceY,
  ear,
  blink,
  blinkFrames,
  threshold,
  onThresholdChange,
  headSensitivity,
  onHeadSensitivityChange,
  noBlinkSeconds,
}) {
  const eyeOpen = ear >= threshold;
  const noBlinkWarning = noBlinkSeconds > 3;

  return (
    <div style={styles.panel}>
      <div style={styles.title}>🐛 Debug</div>

      {/* face_y */}
      <div style={styles.row}>
        <span style={styles.label}>face_y</span>
        <span style={styles.value}>{faceY.toFixed(4)}</span>
      </div>

      {/* EAR */}
      <div style={styles.row}>
        <span style={styles.label}>EAR</span>
        <span style={styles.value}>{ear.toFixed(4)}</span>
      </div>

      {/* Status mata */}
      <div style={styles.row}>
        <span style={styles.label}>Mata</span>
        <span style={{ ...styles.value, ...(eyeOpen ? styles.green : styles.warn) }}>
          {eyeOpen ? 'Terbuka' : 'Tertutup'}
        </span>
      </div>

      {/* Blink terakhir */}
      <div style={styles.row}>
        <span style={styles.label}>Blink terakhir</span>
        <span style={styles.highlight}>
          {blink ? `${blink} (${blinkFrames}f)` : '—'}
        </span>
      </div>

      {/* Peringatan tidak kedip */}
      <div style={styles.row}>
        <span style={styles.label}>Tanpa blink</span>
        <span style={noBlinkWarning ? styles.warn : styles.value}>
          {noBlinkSeconds.toFixed(1)}s
        </span>
      </div>

      {/* Threshold slider */}
      <div>
        <div style={styles.row}>
          <span style={styles.label}>Sensitivitas EAR</span>
          <span style={styles.value}>{threshold.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min="0.1"
          max="0.4"
          step="0.01"
          value={threshold}
          onChange={(e) => onThresholdChange(parseFloat(e.target.value))}
          style={styles.slider}
        />
        <div style={styles.small}>0.1 (sensitif) ← → 0.4 (longgar)</div>
      </div>

      {/* Head movement sensitivity */}
      <div>
        <div style={styles.row}>
          <span style={styles.label}>Head Sensitivity</span>
          <span style={styles.highlight}>{headSensitivity.toFixed(1)}x</span>
        </div>
        <input
          type="range"
          min="0.2"
          max="2.0"
          step="0.1"
          value={headSensitivity}
          onChange={(e) => onHeadSensitivityChange(parseFloat(e.target.value))}
          style={styles.slider}
        />
        <div style={{ ...styles.row, marginTop: 8, gap: 6 }}>
          <button
            onClick={() => onHeadSensitivityChange(0.4)}
            style={{
              ...styles.small,
              padding: '2px 10px',
              borderRadius: 4,
              border: '1px solid rgba(255,255,255,0.15)',
              background: headSensitivity === 0.4 ? 'rgba(78,205,196,0.2)' : 'transparent',
              color: headSensitivity === 0.4 ? '#4ecdc4' : '#666',
              cursor: 'pointer',
              fontSize: 11,
            }}
          >
            Low
          </button>
          <button
            onClick={() => onHeadSensitivityChange(1.0)}
            style={{
              ...styles.small,
              padding: '2px 10px',
              borderRadius: 4,
              border: '1px solid rgba(255,255,255,0.15)',
              background: headSensitivity === 1.0 ? 'rgba(78,205,196,0.2)' : 'transparent',
              color: headSensitivity === 1.0 ? '#4ecdc4' : '#666',
              cursor: 'pointer',
              fontSize: 11,
            }}
          >
            Medium
          </button>
          <button
            onClick={() => onHeadSensitivityChange(1.6)}
            style={{
              ...styles.small,
              padding: '2px 10px',
              borderRadius: 4,
              border: '1px solid rgba(255,255,255,0.15)',
              background: headSensitivity === 1.6 ? 'rgba(78,205,196,0.2)' : 'transparent',
              color: headSensitivity === 1.6 ? '#4ecdc4' : '#666',
              cursor: 'pointer',
              fontSize: 11,
            }}
          >
            High
          </button>
        </div>
      </div>
    </div>
  );
}
