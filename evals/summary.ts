import { score } from '../engine/review';
import { PASS_MARK } from '../engine/rules';
import type { Reading } from '../engine/types';
import { cases } from './cases';

export interface Recorded { id: string; reading: Reading; grade: number }

/** Puts the two ways of reviewing side by side. The page and `npm run eval` both show this. */
export function summarize(recorded: Recorded[]) {
  const results = cases.map((c) => {
    const answer = recorded.find((r) => r.id === c.id);
    if (!answer) throw new Error(`No recorded answer for ${c.id}`);
    return { id: c.id, set: c.set, good: c.kind === 'clean', matching: score(c.draft, c.sheet, answer.reading).score, grading: answer.grade };
  });
  const rows = (['tuning', 'held out'] as const).flatMap((set) =>
    [false, true].map((good) => {
      const drafts = results.filter((r) => r.set === set && r.good === good);
      const right = (way: 'matching' | 'grading') => drafts.filter((r) => r[way] >= PASS_MARK === good).length;
      return { set, good, drafts: drafts.length, matching: right('matching'), grading: right('grading') };
    }),
  );
  return { rows, mistakes: results.filter((r) => r.matching >= PASS_MARK !== r.good) };
}
