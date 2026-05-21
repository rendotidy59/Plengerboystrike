"""Gesture detection: blinks and head movements from facial landmarks."""

import time
import numpy as np
from typing import Optional, Tuple, List

from face_detector import FaceDetector
from game_events import GameEvent, EventType


class GestureController:
    """Detects blinks and head movements from MediaPipe face landmarks."""

    def __init__(self):
        self.detector = FaceDetector()

        # Blink detection state
        self.blink_cooldown = 0.0
        self.BLINK_COOLDOWN_SECONDS = 0.3
        self.BLINK_OPEN_THRESHOLD = 0.22   # EAR above this = eye open
        self.BLINK_CLOSED_THRESHOLD = 0.15  # EAR below this = eye closed

        # Head movement state
        self.MOVEMENT_COOLDOWN = 0.4
        self.last_head_event_time = 0.0
        self.last_head_event: Optional[EventType] = None

        # Head position smoothing
        self.head_x_smooth = 0.0
        self.head_y_smooth = 0.0
        self.SMOOTHING = 0.7  # Exponential smoothing factor

        # Mouth / yawn detection
        self.MOUTH_OPEN_THRESHOLD = 0.08
        self.last_mouth_event_time = 0.0
        self.MOUTH_COOLDOWN = 1.5

    def _compute_ear(self, landmarks, eye_points: list, frame_w: int, frame_h: int) -> float:
        """Compute Eye Aspect Ratio (EAR) for blink detection."""
        coords = [self.detector.get_landmark_coords(landmarks, i, frame_w, frame_h) for i in eye_points]
        # Vertical distance
        v1 = np.linalg.norm(np.array(coords[1]) - np.array(coords[5]))
        v2 = np.linalg.norm(np.array(coords[2]) - np.array(coords[4]))
        # Horizontal distance
        h = np.linalg.norm(np.array(coords[0]) - np.array(coords[3]))
        if h < 1.0:
            return 0.0
        return (v1 + v2) / (2.0 * h)

    def _compute_mar(self, landmarks, frame_w: int, frame_h: int) -> float:
        """Compute Mouth Aspect Ratio for yawn detection."""
        top = np.array(self.detector.get_landmark_coords(landmarks, FaceDetector.MOUTH_TOP, frame_w, frame_h))
        bottom = np.array(self.detector.get_landmark_coords(landmarks, FaceDetector.MOUTH_BOTTOM, frame_w, frame_h))
        return np.linalg.norm(top - bottom) / frame_h

    def _get_head_position(self, landmarks, frame_w: int, frame_h: int) -> Tuple[float, float]:
        """Get normalized head position from nose tip. Returns (x, y) in [-1, 1]."""
        nose = self.detector.get_landmark_coords(landmarks, FaceDetector.NOSE_TIP, frame_w, frame_h)
        # Normalize to [-1, 1] range
        nx = (nose[0] / frame_w) * 2 - 1
        ny = (nose[1] / frame_h) * 2 - 1
        return nx, ny

    def process_frame(self, frame: np.ndarray, frame_w: int, frame_h: int) -> List[GameEvent]:
        """Process a single frame and return detected game events."""
        now = time.time()
        events: List[GameEvent] = []

        results = self.detector.process(frame)
        has_face = self.detector.has_face(results)

        # Face presence events
        if not has_face:
            events.append(GameEvent(type=EventType.FACE_LOST, timestamp=now))
            return events

        landmarks = self.detector.get_primary_landmarks(results)
        if landmarks is None:
            return events

        # --- Blink Detection ---
        left_ear = self._compute_ear(landmarks, FaceDetector.LEFT_EYE, frame_w, frame_h)
        right_ear = self._compute_ear(landmarks, FaceDetector.RIGHT_EYE, frame_w, frame_h)
        avg_ear = (left_ear + right_ear) / 2.0

        if avg_ear < self.BLINK_CLOSED_THRESHOLD and now - self.blink_cooldown > self.BLINK_COOLDOWN_SECONDS:
            events.append(GameEvent(
                type=EventType.BLINK,
                timestamp=now,
                data={"ear": round(avg_ear, 4)}
            ))
            self.blink_cooldown = now

        # --- Head Movement Detection ---
        head_x, head_y = self._get_head_position(landmarks, frame_w, frame_h)

        # Exponential smoothing
        self.head_x_smooth = self.SMOOTHING * self.head_x_smooth + (1 - self.SMOOTHING) * head_x
        self.head_y_smooth = self.SMOOTHING * self.head_y_smooth + (1 - self.SMOOTHING) * head_y

        # Detect head direction (discrete events with cooldown)
        if now - self.last_head_event_time > self.MOVEMENT_COOLDOWN:
            event_type = None

            if head_x < -0.15:
                event_type = EventType.HEAD_LEFT
            elif head_x > 0.15:
                event_type = EventType.HEAD_RIGHT
            elif head_y < -0.2:
                event_type = EventType.HEAD_UP
            elif head_y > 0.2:
                event_type = EventType.HEAD_DOWN
            else:
                event_type = EventType.HEAD_CENTER

            if event_type != self.last_head_event:
                events.append(GameEvent(
                    type=event_type,
                    timestamp=now,
                    data={"x": round(self.head_x_smooth, 4), "y": round(self.head_y_smooth, 4)}
                ))
                self.last_head_event = event_type
                self.last_head_event_time = now

        # --- Continuous Position Stream ---
        events.append(GameEvent(
            type=EventType.POSITION,
            timestamp=now,
            data={"x": round(self.head_x_smooth, 4), "y": round(self.head_y_smooth, 4), "ear": round(avg_ear, 4)}
        ))

        # --- Mouth / Yawn Detection ---
        mar = self._compute_mar(landmarks, frame_w, frame_h)
        if mar > self.MOUTH_OPEN_THRESHOLD and now - self.last_mouth_event_time > self.MOUTH_COOLDOWN:
            events.append(GameEvent(
                type=EventType.MOUTH_OPEN,
                timestamp=now,
                data={"mar": round(mar, 4)}
            ))
            self.last_mouth_event_time = now

        return events

    def release(self):
        """Release resources."""
        self.detector.release()
