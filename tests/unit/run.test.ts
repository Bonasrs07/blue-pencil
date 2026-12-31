import { expect, it } from 'vitest';
import recorded from '../../data/recorded-runs.json';
import sheets from '../../data/sheets.json';
import { score } from '../../engine/review';
import { MAX_ROUNDS, run } from '../../engine/run';
import type { Prompt, RunEvent } from '../../engine/types';
import { cases } from '../../evals/cases';

const sheet = sheets.find((s) => s.id === 'kettle')!;
const good = cases.find((c) => c.id === 'kettle/clean')!.draft;
const bad = cases.find((c) => c.id === 'kettle/limit hidden')!.draft;

/** A model that answers from a list of drafts, and reads each draft correctly. */
function script(drafts: { title: string; text: string }[], plan: object = { reader: 'campers', lines: [1, 3] }) {
  const prompts: Prompt[] = [];
  const ask = async (prompt: Prompt) => {
    prompts.push(prompt);
    if (prompt.name === 'plan') return plan;
    if (prompt.name === 'draft') return drafts.shift();
    return { claims: [{ quote: 'has a silicone grip', line: 3, verdict: 'same' }], use: 'for making coffee at camp', limit: prompt.user.includes('not work on induction hobs') ? 'does not work on induction hobs' : '' };
  };
  return { ask, prompts };
}
async function collect(events: AsyncGenerator<RunEvent>): Promise<RunEvent[]> {
  const all: RunEvent[] = [];
  for await (const event of events) all.push(event);
  return all;
}

it('stops at the first draft that passes', async () => {
  const events = await collect(run(sheet, script([good]).ask));
  expect(events.map((e) => e.type)).toEqual(['plan', 'draft', 'review', 'end']);
  expect(events.at(-1)).toEqual({ type: 'end', outcome: 'approved', best: 1 });
});

it('sends the marks back to the writer, and only the marks', async () => {
  const { ask, prompts } = script([bad, good]);
  expect((await collect(run(sheet, ask))).at(-1)).toEqual({ type: 'end', outcome: 'approved', best: 2 });
  const second = prompts.filter((p) => p.name === 'draft')[1]!.user;
  expect(second).toContain('The buyer is not told: does not work on induction');
  expect(second).toContain(bad.text);
  expect(second).not.toContain('Empty praise');
});

it('gives up after three rounds and hands the best draft to a person', async () => {
  const worse = { title: 'A thing', text: 'Buy it now!' };
  const events = await collect(run(sheet, script([worse, bad, worse]).ask));
  expect(events.filter((e) => e.type === 'draft')).toHaveLength(MAX_ROUNDS);
  expect(events.at(-1)).toEqual({ type: 'end', outcome: 'needs-a-person', best: 2 });
});

it('uses the whole sheet when the planner names lines that do not exist', async () => {
  const [plan] = await collect(run(sheet, script([good], { reader: '', lines: [0, 99] }).ask));
  expect(plan).toMatchObject({ lines: [1, 2, 3, 4, 5, 6, 7] });
});

it('has recorded runs that the current rules still score the same', () => {
  for (const s of sheets) {
    const events = recorded[s.id as keyof typeof recorded] as unknown as RunEvent[];
    const drafts = events.filter((e) => e.type === 'draft');
    for (const e of events) if (e.type === 'review') expect(score(drafts[e.round - 1]!.draft, s, e.review.reading), s.id).toEqual(e.review);
  }
});
