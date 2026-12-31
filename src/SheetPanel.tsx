import type { Sheet } from '../engine/types';

/** The supplier's sheet. Lines the planner picked are bright, the limit is flagged. */
export function SheetPanel({ sheet, picked }: { sheet: Sheet; picked: number[] | undefined }) {
  return (
    <section className="sheet" aria-labelledby="sheet-title">
      <h2 id="sheet-title">Supplier's sheet</h2>
      <ol>
        {sheet.lines.map((line, i) => (
          <li key={line} className={picked && !picked.includes(i + 1) ? 'skipped' : undefined}>
            {line}
            {i === sheet.must && <em>The buyer must be told</em>}
          </li>
        ))}
      </ol>
      <p>{picked ? 'The planner left the pale lines out of the plan.' : 'The planner picks the lines worth telling.'}</p>
    </section>
  );
}
