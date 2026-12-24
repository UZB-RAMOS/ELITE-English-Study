'use client';
import { CLIENT_EVENT, CLOSED_ELSEWHERE, SERVER_EVENT, type ClientMessage, type ServerMessage } from '@voyage/shared';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';

export type LinkState = 'connecting' | 'open' | 'lost' | 'elsewhere' | 'stopped';

/** One socket to the realtime service. It reconnects by itself; the server then sends the current state again. */
export const useRealtime = (url: string, onMessage: (message: ServerMessage, reply: (message: ClientMessage) => void) => void) => {
  const [state, setState] = useState<LinkState>('connecting');
  const [attempt, setAttempt] = useState(0);
  const socket = useRef<Socket | null>(null);
  const receive = useEffectEvent(onMessage);
  useEffect(() => {
    let ended = false;
    let close = () => {};
    const open = async () => {
      // The socket library is not part of the first load: the page is drawn before it is needed.
      const { io } = await import('socket.io-client');
      if (ended) return;
      const link = io(url, { transports: ['websocket'], withCredentials: true, forceNew: true, reconnectionDelay: 500, reconnectionDelayMax: 8_000 });
      socket.current = link;
      link.on('connect', () => setState('open'));
      link.on(SERVER_EVENT, (message: ServerMessage) => {
        if (message.t === 'closed') {
          // Another tab took over, or this one sent too much: coming back by itself would only repeat the problem.
          link.disconnect();
          return setState(message.reason === CLOSED_ELSEWHERE ? 'elsewhere' : 'stopped');
        }
        receive(message, (reply) => link.emit(CLIENT_EVENT, reply));
      });
      link.on('disconnect', (reason) => {
        if (reason === 'io client disconnect') return;
        setState('lost');
        if (reason === 'io server disconnect') link.connect();
      });
      let timer: ReturnType<typeof setTimeout> | undefined;
      link.on('connect_error', () => {
        setState('lost');
        // Socket.IO retries a broken line by itself, but not a refusal of the server.
        if (!link.active) timer = setTimeout(() => link.connect(), 5_000);
      });
      close = () => {
        clearTimeout(timer);
        link.disconnect();
      };
    };
    open().catch(() => {
      if (!ended) setState('lost');
    });
    return () => {
      ended = true;
      close();
    };
  }, [url, attempt]);
  const send = useCallback((message: ClientMessage) => {
    if (!socket.current?.connected) return false;
    socket.current.emit(CLIENT_EVENT, message);
    return true;
  }, []);
  const retry = useCallback(() => {
    setState('connecting');
    setAttempt((value) => value + 1);
  }, []);
  return { state, send, retry };
};

/** Counts down from `leftMs`; a new `key` starts it again. */
export const useCountdown = (leftMs: number | null, key: unknown): number => {
  const [left, setLeft] = useState(leftMs ?? 0);
  const start = useEffectEvent(() => leftMs ?? 0);
  useEffect(() => {
    const total = start();
    const from = performance.now();
    const tick = () => setLeft(Math.max(0, total - (performance.now() - from)));
    tick();
    const timer = setInterval(tick, 100);
    return () => clearInterval(timer);
  }, [key]);
  return left;
};
