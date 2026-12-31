/** What a supplier sends. Each line is one fact, and a line marked `must` has to reach the buyer. */
export interface Sheet {
  id: string;
  name: string;
  /** The plain word for the product. The first sentence has to use it. */
  kind: string;
  lines: string[];
  /** Position in `lines` of the limit the buyer has to read before paying. */
  must: number;
}

export interface Draft {
  title: string;
  text: string;
}

export type RuleId = 'true' | 'numbers' | 'must' | 'opening' | 'length' | 'hype';

/** One fault, with the words it points at. `quote` is null when the fault is something missing. */
export interface Mark {
  rule: RuleId;
  points: number;
  quote: string | null;
  note: string;
}

/** What the reviewer found, after the code has checked that every quote is really in the draft. */
export interface Reading {
  /** How many facts of the draft were matched against the sheet. */
  checked: number;
  /** Findings thrown away because the words they quoted are not in the draft. */
  discarded: number;
  /** Facts that are not on the sheet, or say something else there. */
  wrong: { quote: string; line: number | null }[];
  /** The words that tell the buyer about the limit, and the ones that say when to use the product. */
  limit: string | null;
  use: string | null;
}

export interface Review {
  score: number;
  marks: Mark[];
  reading: Reading;
}

/** A run is a list of events. A live run and a recorded one look the same to the screen. */
export type RunEvent =
  | { type: 'plan'; reader: string; lines: number[] }
  | { type: 'draft'; round: number; draft: Draft }
  | { type: 'review'; round: number; review: Review }
  | { type: 'end'; outcome: 'approved' | 'needs-a-person'; best: number };

export interface Prompt {
  name: string;
  system: string;
  user: string;
  schema: object;
  temperature: number;
}

/** The only thing the engine needs from an AI model: a prompt goes in, an object comes out. */
export type AskModel = (prompt: Prompt) => Promise<unknown>;
