import { useEffect, useRef } from 'react';
import { PASS_MARK, RULES } from '../engine/rules';
import type { Draft, Mark, Review } from '../engine/types';
import { pieces } from './marks';

function Marked({ text, marks }: { text: string; marks: Mark[] }) {
  return pieces(text, marks).map((piece, i) =>
    piece.marks.length === 0 ? piece.text : (
      <mark key={i}>
        {piece.text}
        {piece.ends.map((n) => <sup key={n}>{n + 1}</sup>)}
      </mark>
    ),
  );
}

export function DraftPage({ round, draft, review, follow }: { round: number; draft: Draft; review: Review | undefined; follow: boolean }) {
  const page = useRef<HTMLElement>(null);
  // While a run plays, the newest page stays in view.
  useEffect(() => { if (follow) page.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [follow, review]);
  const marks = review?.marks ?? [];
  const passed = review !== undefined && review.score >= PASS_MARK;
  return (
    <article ref={page} className={passed ? 'page passed' : 'page'} aria-label={`Draft ${round}`}>
      <header>
        <h3>Draft {round}</h3>
        {review ? (
          <p className="score">
            <strong>{review.score}</strong>
            <span className="unseen"> points, </span>
            {passed ? 'passed' : 'sent back'}
          </p>
        ) : <p className="reading">The reviewer is reading</p>}
      </header>
      <div className="copy">
        <h4><Marked text={draft.title} marks={marks} /></h4>
        <p><Marked text={draft.text} marks={marks} /></p>
      </div>
      {review && (
        <div className="margin">
          <ol>
            {marks.map((m) => (
              <li key={m.rule}>
                <b>{RULES[m.rule].label}, minus {m.points}</b>
                {m.note}
              </li>
            ))}
          </ol>
          <p className="checked">{review.reading.checked} facts checked against the sheet{marks.length === 0 ? '. Nothing to fix.' : ''}</p>
        </div>
      )}
    </article>
  );
}
