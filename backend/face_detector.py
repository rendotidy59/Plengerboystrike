"""
Blink & Strike — Minimal Backend
================================
Detects face position (nose) and blinks via webcam,
streams ONLY `face_y` + `blink` over WebSocket every 0.1 s.

Usage:  python face_detector.py
"""

import json
import time
import asyncio

import cv2
import mediapipe as mp
import numpy as np
import websockets

# ── Config ──────────────────────────────────────────────
HOST = "localhost"
PORT = 8765
SEND_INTERVAL = 0.1          # seconds between sends

EAR_CLOSED = 0.18            # EAR below this  → eyes closed
LONG_BLINK_FRAMES = 6        # consecutive closed frames for a "long" blink

# MediaPipe face mesh (static, 1 face, refined)
MP_FACE = mp.solutions.face_mesh
MESH = MP_FACE.FaceMesh(
    static_image_mode=False,
    max_num_faces=1,
    refine_landmarks=True,
    min_detection_confidence=0.5,
    min_tracking_confidence=0.5,
)

# Eye-contour landmark indices (MediaPipe canonical)
LEFT_EYE  = [33, 160, 158, 133, 153, 144]
RIGHT_EYE = [362, 385, 387, 263, 373, 380]
NOSE_TIP  = 1

# ── State ───────────────────────────────────────────────
_clients = set()              # connected WebSocket clients
_blink_closed = 0             # consecutive frames eyes have been closed
_blink_done = False           # has the current blink already been reported?


# ── Helpers ─────────────────────────────────────────────

def _ear(landmarks, eye_idx, w, h):
    """Eye Aspect Ratio for one eye."""
    pts = []
    for i in eye_idx:
        lm = landmarks.landmark[i]
        pts.append((lm.x * w, lm.y * h))
    v1 = np.linalg.norm(np.array(pts[1]) - np.array(pts[5]))
    v2 = np.linalg.norm(np.array(pts[2]) - np.array(pts[4]))
    hor = np.linalg.norm(np.array(pts[0]) - np.array(pts[3]))
    return (v1 + v2) / (2.0 * hor) if hor > 1 else 0.0


def _detect(frame):
    """Run MediaPipe on one frame → return dict {face_y, blink} or None."""
    global _blink_closed, _blink_done

    h, w = frame.shape[:2]

    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    rgb.flags.writeable = False
    results = MESH.process(rgb)

    if not results.multi_face_landmarks:
        _blink_closed = 0
        _blink_done = False
        return None

    lm = results.multi_face_landmarks[0]

    # face_y  (0 = top of screen, 1 = bottom)
    face_y = round(lm.landmark[NOSE_TIP].y, 4)

    # blink detection via EAR
    left  = _ear(lm, LEFT_EYE,  w, h)
    right = _ear(lm, RIGHT_EYE, w, h)
    avg_ear = (left + right) / 2.0

    blink = None

    if avg_ear < EAR_CLOSED:
        _blink_closed += 1
        _blink_done = False
    else:
        if _blink_closed > 0 and not _blink_done:
            kind = "long" if _blink_closed >= LONG_BLINK_FRAMES else "normal"
            blink = kind
            print(f"[BLINK] {kind}  (closed {_blink_closed} frames, EAR={avg_ear:.3f})")
            _blink_done = True
        _blink_closed = 0

    return {
        "face_y": face_y,
        "ear": round(avg_ear, 4),
        "blink": blink,
        "blink_frames": _blink_closed if blink else 0,
    }


# ── WebSocket ───────────────────────────────────────────

async def _handler(ws):
    global EAR_CLOSED
    _clients.add(ws)
    addr = ws.remote_address
    print(f"[+] Client connected: {addr}")
    try:
        async for raw in ws:
            try:
                msg = json.loads(raw)
                if msg.get("type") == "set_threshold":
                    val = float(msg.get("value", EAR_CLOSED))
                    val = max(0.1, min(0.4, val))
                    EAR_CLOSED = val
                    print(f"[*] EAR threshold set to {val:.3f}")
            except (json.JSONDecodeError, ValueError, TypeError):
                pass
    except websockets.exceptions.ConnectionClosed:
        pass
    finally:
        _clients.discard(ws)
        print(f"[-] Client disconnected: {addr}")


async def _send_all(payload):
    if _clients:
        msg = json.dumps(payload)
        dead = []
        for ws in _clients:
            try:
                await ws.send(msg)
            except websockets.exceptions.ConnectionClosed:
                dead.append(ws)
        for ws in dead:
            _clients.discard(ws)


# ── Main loop ───────────────────────────────────────────

async def _camera_loop():
    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        print("[!] Cannot open webcam.")
        return

    print("[*] Webcam open — streaming face_y + blink ...")
    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                await asyncio.sleep(0.01)
                continue

            data = _detect(frame)
            if data is not None:
                await _send_all(data)

            await asyncio.sleep(SEND_INTERVAL)
    finally:
        cap.release()
        MESH.close()


async def _main():
    print(f"[*] Blink & Strike backend  →  ws://{HOST}:{PORT}")
    async with websockets.serve(_handler, HOST, PORT):
        await _camera_loop()


if __name__ == "__main__":
    try:
        asyncio.run(_main())
    except KeyboardInterrupt:
        print("\n[*] Done.")
