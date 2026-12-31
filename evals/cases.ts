import sheets from '../data/sheets.json' with { type: 'json' };
import type { Draft, Sheet } from '../engine/types';
import data from './cases.json' with { type: 'json' };

export interface Case {
  id: string;
  set: 'tuning' | 'held out';
  kind: 'clean' | 'invented' | 'twisted' | 'limit hidden' | 'vague opening';
  sheet: Sheet;
  draft: Draft;
}

const FAULTS = ['invented', 'twisted', 'limit hidden', 'vague opening'] as const;

function expand(set: Case['set'], groups: typeof data.tuning | typeof data.heldOut): Case[] {
  return groups.flatMap((group) => {
    const sheet = typeof group.sheet === 'string' ? sheets.find((s) => s.id === group.sheet)! : group.sheet;
    const one = (name: string, kind: Case['kind'], text: string): Case => ({ id: `${sheet.id}/${name}`, set, kind, sheet, draft: { title: group.title, text } });
    return [
      one('clean', 'clean', group.clean),
      one('reworded', 'clean', group.reworded),
      ...FAULTS.map((kind) => {
        const [from, to] = group.faults[kind] as [string, string];
        if (!group.clean.includes(from)) throw new Error(`${sheet.id}: "${from}" is not in the clean text`);
        return one(kind, kind, group.clean.replace(from, to));
      }),
    ];
  });
}

/** 48 drafts: for each of 8 products, two good ones and four with one planted fault. */
export const cases: Case[] = [...expand('tuning', data.tuning), ...expand('held out', data.heldOut)];
