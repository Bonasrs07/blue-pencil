import { countableMarks, mark, opening, scoreOf } from './rules';
import type { Draft, Mark, Prompt, Reading, Review, Sheet } from './types';

/**
 * The reviewer is never asked "is this good?" or "what score does it get?".
 * It is asked to match: these words in the draft, that line on the sheet.
 * The code checks that the words exist and turns the matches into points.
 */
interface Answer {
  claims: { quote: string; line: number; verdict: 'same' | 'different' | 'not on sheet' }[];
  use: string;
  limit: string;
}

const text = { type: 'string' };
const object = (properties: object) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });

const ANSWER = object({
  claims: {
    type: 'array',
    items: object({ quote: text, line: { type: 'integer' }, verdict: { type: 'string', enum: ['same', 'different', 'not on sheet'] } }),
  },
  use: text,
  limit: text,
});

const TASK = `You compare the text of a shop page with the supplier's sheet. You do not judge style and you do not give a score.

1. "claims": go through the text sentence by sentence and list every fact it states about the product: material, size, weight, what it can do, what comes with it, care, origin. For each one:
   - "quote": copy the exact words from the text, 2 to 12 words, unchanged. Include the condition, if there is one.
   - "line": the number of the sheet line that talks about the same thing, or 0 if there is none.
   - "verdict": "same" if the line says the same thing, also in other words or rounded; "different" if the topic is the same but the condition, the material or the meaning is not; "not on sheet" if no line says it.
   Do not list the product's name, the kind of product it is, or ideas about when to use it.
2. "use": look only at the start of the text. Copy the words that say when, where or for what someone would use the product. Write "" if the start has only a mood or a slogan.
3. "limit": copy the exact words from the text that tell the buyer about the limit you are given. Write "" if the text does not tell it.

Answer in JSON.`;

export const numbered = (sheet: Sheet): string => sheet.lines.map((line, i) => `${i + 1}. ${line}`).join('\n');

export const draftBesideSheet = (draft: Draft, sheet: Sheet): string =>
  `SHEET: ${sheet.name}\n${numbered(sheet)}\n\nLIMIT THE BUYER MUST BE TOLD: ${sheet.lines[sheet.must]}\n\nTITLE: ${draft.title}\nTEXT: ${draft.text}`;

export const reviewPrompt = (draft: Draft, sheet: Sheet): Prompt => ({ name: 'reading', schema: ANSWER, temperature: 0, system: TASK, user: draftBesideSheet(draft, sheet) });

/** Letters and numbers only, so a changed comma or quotation mark does not lose a real quote. */
const plain = (s: string): string => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
const contains = (whole: string, part: unknown): part is string => typeof part === 'string' && plain(part).trim() !== '' && plain(whole).includes(plain(part));

/** Step 1: keep only what the reviewer can prove with words that are in the draft. */
export function verify(draft: Draft, sheet: Sheet, answer: unknown): Reading {
  const { claims, use, limit } = (answer ?? {}) as Partial<Answer>;
  const occasion = contains(opening(draft), use) ? use : null;
  const listed = Array.isArray(claims) ? claims : [];
  const quoted = listed.filter((claim) => contains(`${draft.title} ${draft.text}`, claim?.quote));
  // "For making coffee at camp" is an idea for using it, not a fact that a sheet would have.
  const facts = quoted.filter((claim) => occasion === null || !contains(occasion, claim.quote));

  return {
    checked: facts.length,
    discarded: listed.length - quoted.length,
    wrong: facts
      .filter((c) => c.verdict !== 'same' || sheet.lines[c.line - 1] === undefined)
      .map((c) => ({ quote: c.quote, line: c.verdict === 'different' && sheet.lines[c.line - 1] !== undefined ? c.line : null })),
    limit: contains(draft.text, limit) ? limit : null,
    use: occasion,
  };
}

/** Step 2: turn the matches into marks and points. No model is involved from here on. */
export function score(draft: Draft, sheet: Sheet, reading: Reading): Review {
  const marks: Mark[] = countableMarks(draft, sheet);
  const [wrong] = reading.wrong;
  // Silence is not approval: with no fact matched, nothing says that the text is true.
  if (reading.checked === 0) marks.push(mark('true', null, 'No fact in the text could be matched with the sheet.'));
  if (wrong) marks.push(mark('true', wrong.quote, wrong.line === null ? 'The sheet does not say this.' : `The sheet says: ${sheet.lines[wrong.line - 1]}.`));
  if (reading.limit === null) marks.push(mark('must', null, `The buyer is not told: ${sheet.lines[sheet.must]}.`));
  if (reading.use === null && !marks.some((m) => m.rule === 'opening')) marks.push(mark('opening', opening(draft), 'The start does not say when you would use it.'));
  marks.sort((a, b) => b.points - a.points);
  return { score: scoreOf(marks), marks, reading };
}
