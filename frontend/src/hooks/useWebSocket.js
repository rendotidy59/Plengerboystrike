import { useEffect, useRef, useCallback } from 'react';

/**
 * Custom hook that manages a WebSocket connection and calls onEvent
 * for every incoming game event.
 */
export default function useWebSocket(url, onEvent) {
  const wsRef = useRef(null);
  const onEventRef = useRef(onEvent);

  // Keep callback ref up to date without re-running the effect
  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('[WS] Connected to', url);
    };

    ws.onmessage = (msg) => {
      try {
        const event = JSON.parse(msg.data);
        onEventRef.current(event);
      } catch (e) {
        console.warn('[WS] Failed to parse message:', e);
      }
    };

    ws.onerror = (err) => {
      console.error('[WS] Error:', err);
    };

    ws.onclose = () => {
      console.log('[WS] Disconnected');
      wsRef.current = null;
    };
  }, [url]);

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => disconnect();
  }, [disconnect]);

  return { connect, disconnect };
}
