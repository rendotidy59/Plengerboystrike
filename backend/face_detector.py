"""
Blink & Strike — Face Detection Module & Standalone Server
===========================================================
Provides the FaceDetector class (used by GestureController)
and a standalone WebSocket server for direct frontend testing.

Usage as a module:
    from face_detector import FaceDetector
    detector = FaceDetector()
    result = detector.process(frame)
    if detector.has_face(result):
        lm = detector.get_primary_landmarks(result)
        x, y = detector.get_landmark_coords(lm, FaceDetector.NOSE_TIP, w, h)

Usage as standalone server:
    python face_detector.py
"""

import json
import asyncio
import os

import cv2
import mediapipe as mp
import numpy as np
import websockets


# Path to the downloaded face landmarker model
_MODEL_PATH = os.path.join(os.path.dirname(__file__), "face_landmarker_v2.task")


# ═══════════════════════════════════════════════════════════
#  FaceDetector Class
# ═══════════════════════════════════════════════════════════

class FaceDetector:
    """Wrapper around MediaPipe FaceLandmarker for blink & head tracking."""

    # Eye-contour landmark indices (MediaPipe canonical)
    LEFT_EYE  = [33, 160, 158, 133, 153, 144]
    RIGHT_EYE = [362, 385, 387, 263, 373, 380]
    NOSE_TIP  = 1
    MOUTH_TOP = 13
    MOUTH_BOTTOM = 14

    def __init__(self):
        base_options = mp.tasks.BaseOptions(model_asset_path=_MODEL_PATH)
        options = mp.tasks.vision.FaceLandmarkerOptions(
            base_options=base_options,
            running_mode=mp.tasks.vision.RunningMode.IMAGE,
            num_faces=1,
            output_face_blendshapes=False,
            output_facial_transformation_matrixes=False,
            min_face_detection_confidence=0.5,
            min_face_presence_confidence=0.5,
            min_tracking_confidence=0.5,
        )
        self._landmarker = mp.tasks.vision.FaceLandmarker.create_from_options(options)

    def process(self, frame: np.ndarray):
        """Run MediaPipe on a BGR frame. Returns a FaceLandmarkerResult."""
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
        return self._landmarker.detect(mp_image)

    @staticmethod
    def has_face(result) -> bool:
        """Check if at least one face was detected."""
        return bool(result and result.face_landmarks)

    @staticmethod
    def get_primary_landmarks(result):
        """Return the NormalizedLandmark list of the first detected face, or None."""
        if not FaceDetector.has_face(result):
            return None
        return result.face_landmarks[0]

    @staticmethod
    def get_landmark_coords(landmarks, idx: int, frame_w: int, frame_h: int):
        """Return (x, y) pixel coordinates of a single landmark index."""
        lm = landmarks[idx]
        return (lm.x * frame_w, lm.y * frame_h)

    @staticmethod
    def ear(landmarks, eye_idx, w, h) -> float:
        """Compute Eye Aspect Ratio for one eye given normalized landmarks."""
        pts = []
        for i in eye_idx:
            lm = landmarks[i]
            pts.append((lm.x * w, lm.y * h))
        v1 = np.linalg.norm(np.array(pts[1]) - np.array(pts[5]))
        v2 = np.linalg.norm(np.array(pts[2]) - np.array(pts[4]))
        hor = np.linalg.norm(np.array(pts[0]) - np.array(pts[3]))
        return (v1 + v2) / (2.0 * hor) if hor > 1 else 0.0

    @staticmethod
    def mar(landmarks, top_idx: int, bottom_idx: int, w: int, h: int) -> float:
        """Compute Mouth Aspect Ratio (vertical / height)."""
        top = np.array(FaceDetector.get_landmark_coords(landmarks, top_idx, w, h))
        bottom = np.array(FaceDetector.get_landmark_coords(landmarks, bottom_idx, w, h))
        return float(np.linalg.norm(top - bottom)) / h

    def release(self):
        """Release MediaPipe resources."""
        self._landmarker.close()


# ═══════════════════════════════════════════════════════════
#  Standalone WebSocket Server  (same data format as before)
# ═══════════════════════════════════════════════════════════

HOST = "localhost"
PORT = 8765
SEND_INTERVAL = 0.1          # seconds between sends

EAR_CLOSED = 0.18            # EAR below this  → eyes closed
LONG_BLINK_FRAMES = 6        # consecutive closed frames for a "long" blink

# ── State ───────────────────────────────────────────────
_clients = set()              # connected WebSocket clients
_blink_closed = 0             # consecutive frames eyes have been closed
_blink_done = False           # has the current blink already been reported?
_detector = FaceDetector()    # shared instance


def _detect(frame):
    """Run detection on one frame → return dict {face_y, ear, blink, blink_frames} or None."""
    global _blink_closed, _blink_done

    h, w = frame.shape[:2]
    result = _detector.process(frame)

    if not FaceDetector.has_face(result):
        _blink_closed = 0
        _blink_done = False
        return None

    lm = FaceDetector.get_primary_landmarks(result)

    # face_y  (0 = top of screen, 1 = bottom)
    face_y = round(lm[FaceDetector.NOSE_TIP].y, 4)

    # blink detection via EAR
    left  = FaceDetector.ear(lm, FaceDetector.LEFT_EYE,  w, h)
    right = FaceDetector.ear(lm, FaceDetector.RIGHT_EYE, w, h)
    avg_ear = (left + right) / 2.0

    blink = None
    closed_frames = _blink_closed  # save before reset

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
        "blink_frames": closed_frames if blink else 0,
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
        _detector.release()


async def _main():
    print(f"[*] Blink & Strike backend  →  ws://{HOST}:{PORT}")
    async with websockets.serve(_handler, HOST, PORT):
        await _camera_loop()


if __name__ == "__main__":
    try:
        asyncio.run(_main())
    except KeyboardInterrupt:
        print("\n[*] Done.")
