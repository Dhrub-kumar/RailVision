/**
 * useTelemetrySocket.js
 * WebSocket hook for /api/ws/live with exponential back-off reconnect.
 * Exposes { telemetry, connected } to consumers.
 */
import { useState, useEffect, useRef, useCallback } from 'react';

const WS_BASE = 'ws://localhost:8000/api/ws/live';
const MAX_BACKOFF = 8000;

export default function useTelemetrySocket({ source = 'test_pattern', fogPct = 60, running = false }) {
  const [telemetry, setTelemetry] = useState(null);
  const [connected, setConnected] = useState(false);
  const wsRef    = useRef(null);
  const backoff  = useRef(600);
  const timerRef = useRef(null);

  const connect = useCallback(() => {
    if (!running) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const url = `${WS_BASE}?source=${encodeURIComponent(source)}&fog=${fogPct}`;
    const ws  = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      backoff.current = 600;
    };
    ws.onmessage = (e) => {
      try { setTelemetry(JSON.parse(e.data)); } catch { /* ignore */ }
    };
    ws.onclose = () => {
      setConnected(false);
      if (running) {
        timerRef.current = setTimeout(() => {
          backoff.current = Math.min(backoff.current * 1.5, MAX_BACKOFF);
          connect();
        }, backoff.current);
      }
    };
    ws.onerror = () => ws.close();
  }, [source, fogPct, running]);

  useEffect(() => {
    clearTimeout(timerRef.current);
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close();
    }
    if (running) connect();
    else setConnected(false);

    return () => {
      clearTimeout(timerRef.current);
      if (wsRef.current) { wsRef.current.onclose = null; wsRef.current.close(); }
    };
  }, [connect, running]);

  return { telemetry, connected };
}
