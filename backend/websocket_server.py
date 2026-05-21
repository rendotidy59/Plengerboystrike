"""WebSocket server that streams game events to the React frontend."""

import asyncio
import json
import cv2
import time

import websockets
from websockets.asyncio.server import serve

from gesture_controller import GestureController
from game_events import GameEvent


class GameServer:
    """Manages WebSocket connections and streams facial gesture events."""

    def __init__(self, host: str = "localhost", port: int = 8765):
        self.host = host
        self.port = port
        self.clients: set = set()
        self.gesture_controller = GestureController()
        self.camera = None
        self.is_running = False

    async def handler(self, websocket):
        """Handle a new WebSocket client connection."""
        self.clients.add(websocket)
        client_addr = websocket.remote_address
        print(f"[+] Client connected: {client_addr}  (total: {len(self.clients)})")

        try:
            # Send initial connection confirmation
            await websocket.send(json.dumps({
                "type": "connected",
                "message": "Welcome to Blink & Strike!",
                "timestamp": time.time()
            }))

            # Keep connection alive, listening for client messages
            async for message in websocket:
                data = json.loads(message)
                if data.get("type") == "ping":
                    await websocket.send(json.dumps({"type": "pong", "timestamp": time.time()}))

        except websockets.exceptions.ConnectionClosed:
            pass
        finally:
            self.clients.discard(websocket)
            print(f"[-] Client disconnected: {client_addr}  (total: {len(self.clients)})")

    async def broadcast_event(self, event: GameEvent):
        """Send a game event to all connected clients."""
        if not self.clients:
            return

        payload = json.dumps(event.to_dict())
        # Broadcast to all clients; silently drop disconnected ones
        disconnected = set()
        for ws in self.clients:
            try:
                await ws.send(payload)
            except websockets.exceptions.ConnectionClosed:
                disconnected.add(ws)

        self.clients -= disconnected

    async def camera_loop(self):
        """Continuously capture camera frames, detect gestures, and broadcast events."""
        self.camera = cv2.VideoCapture(0)

        if not self.camera.isOpened():
            print("[!] ERROR: Could not open webcam. Check camera permissions.")
            return

        self.is_running = True
        print("[*] Camera started. Broadcasting gesture events...")

        try:
            while self.is_running:
                ret, frame = self.camera.read()
                if not ret:
                    await asyncio.sleep(0.01)
                    continue

                frame_h, frame_w = frame.shape[:2]

                # Process frame — detect gestures
                events = self.gesture_controller.process_frame(frame, frame_w, frame_h)

                # Broadcast each event
                for event in events:
                    await self.broadcast_event(event)

                # Limit frame rate (~30 FPS)
                await asyncio.sleep(1 / 30)

        finally:
            self.camera.release()
            self.gesture_controller.release()
            print("[*] Camera stopped.")

    async def run(self):
        """Start the WebSocket server and camera loop."""
        print(f"[*] Starting Blink & Strike server on ws://{self.host}:{self.port}")
        print("[*] Open the React frontend to connect.")

        # Run WebSocket server and camera loop concurrently
        async with serve(self.handler, self.host, self.port):
            await self.camera_loop()

    def stop(self):
        """Signal the camera loop to stop."""
        self.is_running = False


# ---- Entry point ----
if __name__ == "__main__":
    server = GameServer()
    try:
        asyncio.run(server.run())
    except KeyboardInterrupt:
        print("\n[*] Server shutting down...")
        server.stop()
