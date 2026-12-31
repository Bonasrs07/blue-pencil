import type { Draft, Mark, RuleId, Sheet } from './types';

/**
 * The points say what matters. With a pass mark of 90, one small fault (length or hype)
 * can go out. A false claim, a wrong number, a hidden limit or a vague opening cannot.
 */
export const PASS_MARK = 90;

export const RULES: Record<RuleId, { points: number; by: 'code' | 'reviewer' | 'both'; label: string; rule: string }> = {
  true: { points: 25, by: 'reviewer', label: 'True', rule: 'Every fact about the product is on the sheet and means the same there.' },
  numbers: { points: 20, by: 'code', label: 'Numbers', rule: 'Every number is on the sheet.' },
  must: { points: 20, by: 'reviewer', label: 'Limit told', rule: 'The limit marked on the sheet is stated in the text.' },
  opening: { points: 15, by: 'both', label: 'Opening', rule: 'The start says what the product is and when you would use it.' },
  length: { points: 10, by: 'code', label: 'Length', rule: 'The text has 45 to 85 words and the title has at most 60 characters.' },
  hype: { points: 10, by: 'code', label: 'No hype', rule: 'No empty praise and no exclamation marks.' },
};

const HYPE = /\b(perfect|ultimate|amazing|incredible|best|unbeatable|revolutionary|premium|must-have|game.changer|guaranteed?|stunning|effortless(?:ly)?)\b|!/i;
const NUMBER = /\d+(?:[.,]\d+)?/g;

export const mark = (rule: RuleId, quote: string | null, note: string): Mark => ({ rule, points: RULES[rule].points, quote, note });

const numbersIn = (text: string): string[] => (text.match(NUMBER) ?? []).map((n) => n.replace(',', '.'));

/** The first sentence, or the first two when the text starts with a question. */
export function opening({ text }: Draft): string {
  const [first = '', second = ''] = text.split(/(?<=[.?!])\s+/);
  return first.endsWith('?') ? `${first} ${second}` : first;
}

/** The rules that can be counted. No model is asked about these. */
export function countableMarks(draft: Draft, sheet: Sheet): Mark[] {
  const { title, text } = draft;
  const marks: Mark[] = [];

  const known = new Set(numbersIn([sheet.name, ...sheet.lines].join(' ')));
  const unknown = numbersIn(`${title} ${text}`).filter((n) => !known.has(n));
  if (unknown.length > 0) marks.push(mark('numbers', unknown[0]!, `${unknown.join(', ')} is not on the sheet.`));

  const start = opening(draft);
  if (!start.toLowerCase().includes(sheet.kind)) marks.push(mark('opening', start, `The start does not say that it is a ${sheet.kind}.`));

  const words = text.split(/\s+/).filter(Boolean).length;
  if (words < 45 || words > 85) marks.push(mark('length', null, `The text has ${words} words. It needs 45 to 85.`));
  else if (title.length > 60) marks.push(mark('length', null, `The title has ${title.length} characters. The limit is 60.`));

  const hype = `${title} ${text}`.match(HYPE);
  if (hype) marks.push(mark('hype', hype[0], `"${hype[0]}" praises without saying anything.`));

  return marks;
}

export const scoreOf = (marks: Mark[]): number => 100 - marks.reduce((lost, m) => lost + m.points, 0);
