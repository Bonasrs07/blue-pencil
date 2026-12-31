import { describe, expect, it } from 'vitest';
import sheets from '../../data/sheets.json';
import { score, verify } from '../../engine/review';
import { countableMarks, PASS_MARK, RULES } from '../../engine/rules';
import { cases } from '../../evals/cases';

const sheet = sheets.find((s) => s.id === 'kettle')!;
const draft = cases.find((c) => c.id === 'kettle/clean')!.draft;
const answer = {
  claims: [{ quote: 'has a silicone grip', line: 3, verdict: 'same' }],
  use: 'for making coffee at camp',
  limit: 'does not work on induction hobs',
};
const review = (change: object) => score(draft, sheet, verify(draft, sheet, { ...answer, ...change }));
const broken = (text: string, title = draft.title) => countableMarks({ title, text }, sheet).map((m) => m.rule);

describe('the reviewer has to prove what it says', () => {
  it('gives 100 when every fact, the use and the limit are matched', () => expect(review({}).score).toBe(100));

  it('takes points for a fact that is not on the sheet, and shows the words', () => {
    const { score: points, marks } = review({ claims: [...answer.claims, { quote: 'lid is hinged', line: 0, verdict: 'not on sheet' }] });
    expect(points).toBe(75);
    expect(marks[0]).toMatchObject({ rule: 'true', quote: 'lid is hinged' });
  });

  it('shows the line of the sheet that says something else', () =>
    expect(review({ claims: [{ quote: 'The handle folds away', line: 3, verdict: 'different' }] }).marks[0]!.note).toContain(sheet.lines[2]));

  it('throws away a fault whose words are not in the draft', () => {
    const { score: points, reading } = review({ claims: [...answer.claims, { quote: 'made of solid gold', line: 0, verdict: 'not on sheet' }] });
    expect(points).toBe(100);
    expect(reading.discarded).toBe(1);
  });

  it('does not accept a line number that does not exist', () => expect(review({ claims: [{ quote: 'has a silicone grip', line: 99, verdict: 'same' }] }).score).toBe(75));

  it('does not accept a limit copied from the sheet instead of the draft', () => expect(review({ limit: 'keep away from induction' }).marks[0]!.rule).toBe('must'));

  it('finds a quote again when only commas or capitals changed', () =>
    expect(review({ claims: [{ quote: 'THE LID IS HINGED so you cannot lose it', line: 7, verdict: 'same' }] }).reading.discarded).toBe(0));

  it('does not read silence as approval', () => {
    expect(review({ claims: [] }).score).toBe(75);
    expect(score(draft, sheet, verify(draft, sheet, null)).score).toBeLessThan(PASS_MARK);
  });
});

describe('what the code counts', () => {
  it('finds nothing in the 16 good drafts', () => {
    for (const c of cases.filter((x) => x.kind === 'clean')) expect(countableMarks(c.draft, c.sheet), c.id).toEqual([]);
  });
  it('finds a number that is not on the sheet', () => expect(broken(draft.text.replace('6 minutes', '4 minutes'))).toEqual(['numbers']));
  it('finds a text that is too short', () => expect(broken('A kettle for camp.')).toEqual(['length']));
  it('finds a title that is too long', () => expect(broken(draft.text, 'K'.repeat(61))).toEqual(['length']));
  it('finds empty praise', () => expect(broken(draft.text.replace('The lid', 'The perfect lid'))).toEqual(['hype']));
  it('finds a start that never names the product', () => expect(broken(draft.text.replace('steel kettle', 'steel helper'))).toEqual(['opening']));
});

it('lets one small fault pass and never a wrong fact', () => {
  expect(Object.values(RULES).reduce((sum, r) => sum + r.points, 0)).toBe(100);
  const canPass = Object.entries(RULES).filter(([, r]) => 100 - r.points >= PASS_MARK).map(([id]) => id);
  expect(canPass).toEqual(['length', 'hype']);
});
