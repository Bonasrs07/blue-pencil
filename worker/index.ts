import sheets from '../data/sheets.json' with { type: 'json' };
import { run } from '../engine/run';
import { workersAi } from '../engine/workers-ai';

interface Statement { bind(...values: unknown[]): Statement; first<T>(): Promise<T | null> }
export interface Env {
  /** Both are optional: without them the page plays the recorded runs. */
  AI?: { run(model: string, body: object): Promise<unknown> };
  DB?: { prepare(sql: string): Statement };
  RUNS_PER_DAY?: number;
}

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const today = (): string => new Date().toISOString().slice(0, 10);

/** Counts one run for today, or returns false when the day is used up. Checking and counting are one statement. */
async function takeOne(db: NonNullable<Env['DB']>, limit: number): Promise<boolean> {
  const row = await db
    .prepare('INSERT INTO usage (day, runs) VALUES (?1, 1) ON CONFLICT (day) DO UPDATE SET runs = runs + 1 WHERE runs < ?2 RETURNING runs')
    .bind(today(), limit)
    .first();
  return row !== null;
}

async function status({ AI, DB, RUNS_PER_DAY = 40 }: Env): Promise<Response> {
  if (!AI || !DB) return json({ left: 0 });
  const row = await DB.prepare('SELECT runs FROM usage WHERE day = ?').bind(today()).first<{ runs: number }>();
  return json({ left: Math.max(0, RUNS_PER_DAY - (row?.runs ?? 0)) });
}

/** Sends every event as one line of JSON, as soon as an agent finishes. */
async function startRun(request: Request, { AI, DB, RUNS_PER_DAY = 40 }: Env): Promise<Response> {
  const body = (await request.json().catch(() => null)) as { sheet?: unknown } | null;
  const sheet = sheets.find((s) => s.id === body?.sheet);
  if (!sheet) return json({ error: 'Unknown sheet.' }, 404);
  if (!AI || !DB) return json({ error: 'No model is connected here.' }, 503);
  if (!(await takeOne(DB, RUNS_PER_DAY))) return json({ error: 'The live runs of today are used up.' }, 429);

  const events = run(sheet, workersAi((model, input) => AI.run(model, input)));
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await events.next();
        if (done) return controller.close();
        controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
      } catch (error) {
        console.error(JSON.stringify({ event: 'run-failed', sheet: sheet.id, reason: String(error).slice(0, 200) }));
        controller.enqueue(encoder.encode('{"type":"failed"}\n'));
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' } });
}

export default {
  async fetch(request: Request, env: Env = {}): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/status' && request.method === 'GET') return status(env);
    if (pathname === '/api/runs' && request.method === 'POST') return startRun(request, env);
    return json({ error: 'Not found.' }, 404);
  },
};
