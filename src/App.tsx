import { useState } from 'react';
import sheets from '../data/sheets.json';
import { PASS_MARK } from '../engine/rules';
import type { RunEvent } from '../engine/types';
import { DraftPage } from './DraftPage';
import { Results } from './Results';
import { SheetPanel } from './SheetPanel';
import { useRun } from './useRun';

const START = 'drybag';
const pick = <T extends RunEvent['type']>(events: RunEvent[], type: T) => events.filter((e) => e.type === type) as Extract<RunEvent, { type: T }>[];

export function App() {
  const [sheetId, setSheetId] = useState(START);
  const { events, source, busy, notice, left, replay, runLive, show } = useRun(START);
  const sheet = sheets.find((s) => s.id === sheetId)!;

  const [plan] = pick(events, 'plan');
  const drafts = pick(events, 'draft');
  const reviews = pick(events, 'review');
  const [end] = pick(events, 'end');
  const working = !busy ? '' : !plan ? 'The planner is choosing facts' : drafts.length === reviews.length && !end ? 'The writer is working' : '';

  return (
    <>
      <header className="top">
        <p className="demo">Demo. Every product here is invented.</p>
        <h1>Blue Pencil</h1>
        <p className="lead">One AI agent plans a shop text, one writes it, one checks it against the supplier's sheet. Under {PASS_MARK} points it goes back to the writer, with marks.</p>
      </header>

      <main>
        <div className="side">
          <fieldset disabled={busy}>
            <legend>Product</legend>
            {sheets.map((s) => (
              <label key={s.id}>
                <input type="radio" name="sheet" checked={s.id === sheetId} onChange={() => { setSheetId(s.id); show(s.id); }} />
                <span>{s.name}</span>
              </label>
            ))}
          </fieldset>
          <div className="actions">
            <button type="button" onClick={() => void replay(sheetId)} disabled={busy}>Play step by step</button>
            {left > 0 && <button type="button" className="second" onClick={() => void runLive(sheetId)} disabled={busy}>Run it live, {left} left today</button>}
          </div>
          <SheetPanel sheet={sheet} picked={plan?.lines} />
        </div>

        <section className="run" aria-label="The run" aria-busy={busy}>
          <p className="plan" role="status">
            {notice && <strong>{notice} </strong>}
            {plan ? <>{source === 'live' ? 'Live run' : 'Recorded run of the real model'}. The planner writes for: {plan.reader}</> : working}
          </p>
          {drafts.map(({ round, draft }) => <DraftPage key={round} round={round} draft={draft} review={reviews.find((r) => r.round === round)?.review} follow={busy && round === drafts.length} />)}
          {plan && working && <p className="working">{working}</p>}
          {end && (
            <p className="end">
              {end.outcome === 'approved'
                ? <>Approved in round {end.best}.{(reviews.at(-1)?.review.marks.length ?? 0) > 0 && ' One small fault may stay, a wrong fact may not.'}</>
                : <>No draft reached {PASS_MARK} in {drafts.length} rounds, so a person decides. The best was draft {end.best}.</>}
            </p>
          )}
        </section>
      </main>

      <div className="below"><Results /></div>
      <footer>
        <p>Built by me with AI coding agents. <a href="https://github.com/Bonasrs07/blue-pencil">Code and tests on GitHub</a></p>
      </footer>
    </>
  );
}
