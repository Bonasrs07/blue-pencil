import { useCallback, useEffect, useRef, useState } from 'react';
import recorded from '../data/recorded-runs.json';
import type { RunEvent } from '../engine/types';

const runs = recorded as unknown as Record<string, RunEvent[]>;
const PAUSE: Record<RunEvent['type'], number> = { plan: 700, draft: 1500, review: 1500, end: 700 };

export type Source = 'recorded' | 'live';

/** Shows a run event by event. Recorded and live runs go through the same state. */
export function useRun(sheetId: string) {
  const [events, setEvents] = useState<RunEvent[]>(runs[sheetId]!);
  const [source, setSource] = useState<Source>('recorded');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [left, setLeft] = useState(0);
  const stop = useRef<AbortController>(undefined);

  const refreshLeft = useCallback(() => {
    fetch('/api/status').then((r) => r.json()).then((s: { left: number }) => setLeft(s.left)).catch(() => setLeft(0));
  }, []);
  useEffect(refreshLeft, [refreshLeft]);

  const begin = (next: Source): AbortSignal => {
    stop.current?.abort();
    stop.current = new AbortController();
    setEvents([]);
    setSource(next);
    setNotice('');
    setBusy(true);
    return stop.current.signal;
  };

  const replay = useCallback(async (id: string) => {
    const signal = begin('recorded');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const event of runs[id]!) {
      if (!still) await new Promise((done) => setTimeout(done, PAUSE[event.type]));
      if (signal.aborted) return;
      setEvents((all) => [...all, event]);
    }
    setBusy(false);
  }, []);

  const runLive = useCallback(async (id: string) => {
    const signal = begin('live');
    let failed = false;
    try {
      const response = await fetch('/api/runs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sheet: id }), signal });
      if (!response.ok || !response.body) throw new Error();
      let rest = '';
      for await (const part of response.body.pipeThrough(new TextDecoderStream())) {
        const lines = (rest + part).split('\n');
        rest = lines.pop()!;
        for (const line of lines) {
          const event = JSON.parse(line) as RunEvent | { type: 'failed' };
          if (event.type === 'failed') failed = true;
          else setEvents((all) => [...all, event]);
        }
      }
    } catch {
      if (signal.aborted) return;
      failed = true;
    }
    if (failed) {
      setSource('recorded');
      setEvents(runs[id]!);
      setNotice('The live run did not finish, so this is a recorded one.');
    }
    setBusy(false);
    refreshLeft();
  }, [refreshLeft]);

  const show = useCallback((id: string) => {
    begin('recorded');
    setEvents(runs[id]!);
    setBusy(false);
  }, []);

  return { events, source, busy, notice, left, replay, runLive, show };
}
