import type { Mark } from '../engine/types';

export interface Piece {
  text: string;
  /** Position of the marks that cover this piece, in the review's list. */
  marks: number[];
  /** The marks that end here, where their number is drawn. */
  ends: number[];
}

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Finds the quoted words again, even when the reviewer changed a comma or a capital letter. */
function find(text: string, quote: string): [number, number] | null {
  const words = quote.match(/[\p{L}\p{N}]+/gu);
  if (!words) return null;
  const match = new RegExp(words.map(escape).join('[^\\p{L}\\p{N}]+'), 'iu').exec(text);
  return match && [match.index, match.index + match[0].length];
}

/** Cuts a text where marks begin and end, so that marks may overlap. */
export function pieces(text: string, marks: Mark[]): Piece[] {
  const spans = marks.flatMap(({ quote }, index) => {
    const at = quote === null ? null : find(text, quote);
    return at ? [{ index, from: at[0], to: at[1] }] : [];
  });
  const cuts = [...new Set([0, text.length, ...spans.flatMap((s) => [s.from, s.to])])].sort((a, b) => a - b);
  return cuts.slice(1).map((to, i) => {
    const from = cuts[i]!;
    return {
      text: text.slice(from, to),
      marks: spans.filter((s) => s.from <= from && s.to >= to).map((s) => s.index),
      ends: spans.filter((s) => s.to === to).map((s) => s.index),
    };
  });
}
