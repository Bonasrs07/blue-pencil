import recorded from '../evals/recorded.json';
import { type Recorded, summarize } from '../evals/summary';
import { RULES } from '../engine/rules';

const { rows } = summarize(recorded as Recorded[]);
const sum = (good: boolean, way: 'matching' | 'grading' | 'drafts') => rows.filter((r) => r.good === good).reduce((n, r) => n + r[way], 0);
const WHO = { code: 'Counted by code', reviewer: 'Matched by the reviewer', both: 'Code and reviewer' };

export function Results() {
  return (
    <>
      <section aria-labelledby="works">
        <h2 id="works">Can the reviewer be trusted?</h2>
        <p>
          {sum(true, 'drafts') + sum(false, 'drafts')} drafts with known answers, read by the same model in two ways. Asked for a grade, it stops good drafts too. Asked only to match each fact
          with a line of the sheet, it does better, and the code does the counting.
        </p>
        <table>
          <thead><tr><th scope="col">Drafts</th><th scope="col">Matching facts</th><th scope="col">Giving a grade</th></tr></thead>
          <tbody>
            {[false, true].map((good) => (
              <tr key={String(good)}>
                <th scope="row">{good ? 'Good ones let through' : 'Faulty ones stopped'}</th>
                <td><b>{sum(good, 'matching')}</b> of {sum(good, 'drafts')}</td>
                <td><b>{sum(good, 'grading')}</b> of {sum(good, 'drafts')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section aria-labelledby="points">
        <h2 id="points">Where 100 points come from</h2>
        <dl>
          {Object.values(RULES).map((r) => (
            <div key={r.label}>
              <dt><b>{r.points}</b> {r.label}</dt>
              <dd>{r.rule} <span>{WHO[r.by]}.</span></dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
