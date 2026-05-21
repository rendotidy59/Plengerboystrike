"""Event types for the Blink & Strike game."""

from enum import Enum
from dataclasses import dataclass
from typing import Optional
import time


class EventType(str, Enum):
    """Game event types sent from backend to frontend."""
    BLINK = "blink"               # Player blinked
    HEAD_LEFT = "head_left"       # Head tilted/moved left
    HEAD_RIGHT = "head_right"     # Head tilted/moved right
    HEAD_UP = "head_up"           # Head moved up
    HEAD_DOWN = "head_down"       # Head moved down
    HEAD_CENTER = "head_center"   # Head is centered (neutral)
    MOUTH_OPEN = "mouth_open"     # Mouth opened (yawn detection)
    FACE_LOST = "face_lost"       # No face detected
    FACE_FOUND = "face_found"     # Face re-detected
    POSITION = "position"         # Continuous head position stream


@dataclass
class GameEvent:
    """A game event sent to the frontend."""
    type: EventType
    timestamp: float
    data: Optional[dict] = None

    def to_dict(self) -> dict:
        return {
            "type": self.type.value,
            "timestamp": self.timestamp,
            "data": self.data or {}
        }
