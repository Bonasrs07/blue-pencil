import { draftBesideSheet } from '../engine/review';
import { PASS_MARK, RULES } from '../engine/rules';
import type { Draft, Prompt, Sheet } from '../engine/types';

/** The usual way, kept here to compare: hand over the same rules and ask for a grade. */
export const gradePrompt = (draft: Draft, sheet: Sheet): Prompt => ({
  name: 'grade',
  temperature: 0,
  schema: { type: 'object', properties: { reason: { type: 'string' }, score: { type: 'integer' } }, required: ['reason', 'score'], additionalProperties: false },
  system: `You are a strict editor of shop pages. Compare the text with the supplier's sheet and grade it from 0 to 100. A text needs ${PASS_MARK} to be published.
${Object.values(RULES).map((r) => `- ${r.points} points: ${r.rule}`).join('\n')}
The text may leave out other lines of the sheet, that costs nothing. Take the points of a rule away when the text breaks it. "reason": one or two sentences. "score": the grade. Answer in JSON.`,
  user: draftBesideSheet(draft, sheet),
});
