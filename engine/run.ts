import { numbered, reviewPrompt, score, verify } from './review';
import { PASS_MARK, RULES } from './rules';
import type { AskModel, Draft, Prompt, Review, RunEvent, Sheet } from './types';

export const MAX_ROUNDS = 3;

const text = { type: 'string' };
const object = (properties: object) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });

export const planPrompt = (sheet: Sheet): Prompt => ({
  name: 'plan',
  temperature: 0,
  schema: object({ reader: text, lines: { type: 'array', items: { type: 'integer' } } }),
  system: `You plan the text of a shop page from a supplier's sheet.
"reader": who buys this and in which situation, in 6 to 14 words.
"lines": the numbers of the 4 or 5 sheet lines that matter most to that reader, most useful first.
Answer in JSON.`,
  user: `SHEET: ${sheet.name}\n${numbered(sheet)}`,
});

export function writePrompt(sheet: Sheet, plan: { reader: string; lines: number[] }, last?: { draft: Draft; review: Review }): Prompt {
  const facts = plan.lines.map((n) => `- ${sheet.lines[n - 1]}`).join('\n');
  const corrections = last && `\n\nYOUR LAST DRAFT\nTitle: ${last.draft.title}\nText: ${last.draft.text}\n\nTHE EDITOR'S MARKS. Fix these and keep the rest as it is.\n${last.review.marks
    .map((m) => `- ${m.quote ? `"${m.quote}": ` : ''}${m.note} Rule: ${RULES[m.rule].rule}`)
    .join('\n')}`;
  return {
    name: 'draft',
    temperature: 0.7,
    schema: object({ title: text, text }),
    system: `You write product texts for a small outdoor shop. Warm, concrete, plain English.
"title": the product's name and what it is, up to 60 characters.
"text": one paragraph of 50 to 75 words that sells the product to the reader you are given.
Answer in JSON.`,
    user: `PRODUCT: ${sheet.name}\nREADER: ${plan.reader}\nFACTS\n${facts}${corrections ?? ''}`,
  };
}

/** Plan once, then write and review until a draft passes or the rounds run out. */
export async function* run(sheet: Sheet, ask: AskModel): AsyncGenerator<RunEvent> {
  const planned = (await ask(planPrompt(sheet))) as { reader?: unknown; lines?: unknown };
  const lines = (Array.isArray(planned.lines) ? planned.lines : []).filter((n, i, all) => sheet.lines[n - 1] !== undefined && all.indexOf(n) === i);
  const plan = { reader: String(planned.reader ?? ''), lines: lines.length > 0 ? lines : sheet.lines.map((_, i) => i + 1) };
  yield { type: 'plan', ...plan };

  let last: { draft: Draft; review: Review } | undefined;
  let best = { round: 0, score: -1 };

  for (let round = 1; round <= MAX_ROUNDS; round++) {
    const draft = asDraft(await ask(writePrompt(sheet, plan, last)));
    yield { type: 'draft', round, draft };

    const reviewed = await review(draft, sheet, ask);
    yield { type: 'review', round, review: reviewed };

    if (reviewed.score > best.score) best = { round, score: reviewed.score };
    if (reviewed.score >= PASS_MARK) return yield { type: 'end', outcome: 'approved', best: round };
    last = { draft, review: reviewed };
  }
  yield { type: 'end', outcome: 'needs-a-person', best: best.round };
}

function asDraft(answer: unknown): Draft {
  const { title, text: body } = (answer ?? {}) as Partial<Draft>;
  if (typeof title !== 'string' || typeof body !== 'string') throw new Error('The writer did not return a title and a text.');
  return { title: title.trim(), text: body.trim() };
}

async function review(draft: Draft, sheet: Sheet, ask: AskModel): Promise<Review> {
  const read = async () => verify(draft, sheet, await ask(reviewPrompt(draft, sheet)));
  const reading = await read();
  // A reviewer that quoted nothing usable gets one more try.
  return score(draft, sheet, reading.checked > 0 ? reading : await read());
}
