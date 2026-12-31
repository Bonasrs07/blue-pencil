import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, expect, it } from 'vitest';
import { cases } from '../../evals/cases';
import worker, { type Env } from '../../worker/index';

const good = cases.find((c) => c.id === 'kettle/clean')!.draft;
let env: Env;

/** D1 is SQLite, so the real SQL runs here. */
function fakeD1(): NonNullable<Env['DB']> {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync('migrations/0001_usage.sql', 'utf8'));
  const statement = (sql: string, values: (string | number)[] = []): ReturnType<NonNullable<Env['DB']>['prepare']> => ({
    bind: (...next) => statement(sql, next as (string | number)[]),
    first: async <T,>() => (db.prepare(sql).get(...values) as T | undefined) ?? null,
  });
  return { prepare: (sql) => statement(sql) };
}

beforeEach(() => {
  const answers: Record<string, unknown> = {
    plan: { reader: 'campers', lines: [1] },
    draft: good,
    reading: { claims: [{ quote: 'has a silicone grip', line: 3, verdict: 'same' }], use: 'for making coffee at camp', limit: 'does not work on induction hobs' },
  };
  env = {
    DB: fakeD1(),
    RUNS_PER_DAY: 2,
    AI: { run: async (_model, body) => ({ choices: [{ message: { content: JSON.stringify(answers[(body as { response_format: { json_schema: { name: string } } }).response_format.json_schema.name]) } }] }) },
  };
});

const get = (path: string) => worker.fetch(new Request(`https://demo${path}`), env);
const start = (sheet: unknown) => worker.fetch(new Request('https://demo/api/runs', { method: 'POST', body: JSON.stringify({ sheet }) }), env);

it('streams one event per line', async () => {
  const lines = (await (await start('kettle')).text()).trim().split('\n').map((l) => JSON.parse(l) as { type: string });
  expect(lines.map((l) => l.type)).toEqual(['plan', 'draft', 'review', 'end']);
});

it('stops at the daily limit, also when runs start together', async () => {
  const statuses = (await Promise.all([start('kettle'), start('kettle'), start('kettle')])).map((r) => r.status).sort();
  expect(statuses).toEqual([200, 200, 429]);
  expect(await (await get('/api/status')).json()).toEqual({ left: 0 });
});

it('does not spend a run on a sheet that does not exist', async () => {
  expect((await start('nothing')).status).toBe(404);
  expect(await (await get('/api/status')).json()).toEqual({ left: 2 });
});

it('says so in the stream when the model fails halfway', async () => {
  env.AI = { run: async () => { throw new Error('out of capacity'); } };
  expect(await (await start('kettle')).text()).toBe('{"type":"failed"}\n');
});

it('works without a model: nothing live is offered', async () => {
  env = {};
  expect(await (await get('/api/status')).json()).toEqual({ left: 0 });
  expect((await start('kettle')).status).toBe(503);
});
