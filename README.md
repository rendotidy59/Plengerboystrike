# Blink Strike — Fight Sleep With Blinks 👁️⚔️

> **Kendalikan game dengan kedipan mata dan gerakan wajah.**  
> Blink Strike adalah game web real-time berbasis kamera yang mendeteksi kedipan normal untuk menembak musuh dan kedipan panjang untuk serangan area — dirancang untuk melawan rasa kantuk sambil tetap interaktif dan seru.

---

## 🎮 Cara Bermain

| Gestur Wajah | Efek dalam Game |
|-------------|-----------------|
| **Kedip normal** 👁️ | Menembak proyektil ke musuh terdekat |
| **Kedip panjang** 😴 | Ledakan area — musuh dalam radius 100px hancur |
| **Gerak kepala** ↔️ | Menggeser posisi pemain (hindari musuh) |
| **Menguap** 🥱 | Memunculkan musuh tambahan |

Setiap musuh yang lolos ke kiri layar memberi +1 skor.  
Musuh yang terkena proyektil memberi +10 skor.  
Nyawa = 3. Jika nyawa habis → Game Over (tekan **R** untuk restart).

---

## 🚀 Install & Run

### Prasyarat
- **Python 3.9+** dengan webcam
- **Node.js 18+**

### Backend (deteksi wajah)
```bash
cd backend
pip install -r requirements.txt
python face_detector.py
```
Server berjalan di `ws://localhost:8765`.

### Frontend (game)
```bash
cd frontend
npm install
npm start
```
Buka [http://localhost:3000](http://localhost:3000) di browser.

### 💡 Tips
- Gunakan ruangan dengan **pencahayaan terang**
- Pastikan **wajah terlihat jelas** oleh kamera
- Atur **sensitivitas EAR** (slider debug panel) jika deteksi kurang responsif
- Jaga jarak ~50 cm dari kamera untuk hasil optimal

---

## 🧠 Teknologi

| Layer | Stack |
|-------|-------|
| **Deteksi Wajah** | Python, MediaPipe Face Mesh, OpenCV |
| **Komunikasi** | WebSocket (real-time, 10 Hz) |
| **Frontend** | React 18, HTML5 Canvas, Web Audio API |
| **Deteksi Kedip** | Eye Aspect Ratio (EAR) — menghitung rasio buka/tutup mata |

---

## 📁 Struktur Proyek

```
gameofsleep/
├── backend/
│   ├── face_detector.py      ← Deteksi wajah + WebSocket server
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── App.js            ← Root: WebSocket + state
│       ├── components/
│       │   ├── GameCanvas.jsx  ← Render game 60 FPS
│       │   └── DebugPanel.jsx  ← Panel debug + slider EAR
│       ├── hooks/
│       │   └── useGameLogic.js ← Musuh, proyektil, skor, combo
│       └── game/
│           └── effects.js      ← Suara, partikel, getaran layar
└── README.md
```

---

## 🏆 Fitur Unggulan

- ⚡ **Kontrol alami** — tanpa keyboard/mouse, hanya wajah
- 🎯 **Combo system** — 10x GREAT, 20x AWESOME, 30x UNSTOPPABLE
- 🔊 **Audio sintesis** — suara pop & whoosh via Web Audio API (tanpa file)
- ✨ **Efek visual** — partikel, layar bergetar, flash merah, gelombang area
- 🐛 **Debug panel** — slider sensitivitas real-time, EAR monitor, FPS counter
- 🔌 **Arsitektur terpisah** — backend Python + frontend React via WebSocket

