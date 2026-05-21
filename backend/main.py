"""Blink & Strike — Backend entry point.

Starts the WebSocket server with camera-based gesture detection.
"""

import asyncio
from websocket_server import GameServer


def main():
    server = GameServer(host="localhost", port=8765)
    try:
        asyncio.run(server.run())
    except KeyboardInterrupt:
        print("\n[*] Shutting down...")
        server.stop()


if __name__ == "__main__":
    main()
