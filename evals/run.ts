import { readFileSync, writeFileSync } from 'node:fs';
import { reviewPrompt, verify } from '../engine/review';
import { workersAi } from '../engine/workers-ai';
import { cases } from './cases';
import { gradePrompt } from './grade-prompt';
import { type Recorded, summarize } from './summary';

/** `npm run eval` scores the recorded answers. With `-- --live` it asks the model again and records what it says. */
const FILE = new URL('./recorded.json', import.meta.url);

async function askAgain(): Promise<Recorded[]> {
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
  if (!account || !token) throw new Error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN. The token needs Workers AI access.');
  const ask = workersAi(async (model, body) => {
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`, {
      method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`Workers AI answered ${response.status}`);
    return ((await response.json()) as { result: unknown }).result;
  });
  const recorded: Recorded[] = [];
  for (const { id, draft, sheet } of cases) {
    const [answer, grade] = await Promise.all([ask(reviewPrompt(draft, sheet)), ask(gradePrompt(draft, sheet))]);
    recorded.push({ id, reading: verify(draft, sheet, answer), grade: (grade as { score: number }).score });
    process.stdout.write('.');
  }
  writeFileSync(FILE, `[\n${recorded.map((r) => `  ${JSON.stringify(r)}`).join(',\n')}\n]\n`);
  return recorded;
}

const recorded = process.argv.includes('--live') ? await askAgain() : (JSON.parse(readFileSync(FILE, 'utf8')) as Recorded[]);

const { rows, mistakes } = summarize(recorded);
console.table(rows.map((r) => ({ set: r.set, question: r.good ? 'good drafts let through' : 'faulty drafts stopped', matching: `${r.matching} of ${r.drafts}`, grading: `${r.grading} of ${r.drafts}` })));
console.log('Where matching was wrong:', mistakes.map((r) => `${r.id} got ${r.matching}`).join(', ') || 'nowhere');
