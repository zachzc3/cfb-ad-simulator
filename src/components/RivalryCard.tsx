import { Flame } from 'lucide-react';
import { describeSeries, rivalrySeries } from '../engine/rivalry';
import type { GameState } from '../types/game';

const MEETINGS_SHOWN = 6;

export function RivalryCard({ state }: { state: GameState }) {
  const series = rivalrySeries(state);
  const { opponent, trophy, firstYear, streak, holdsTrophy, asDirector, meetings } = series;
  const run = Math.abs(streak);

  return (
    <section className="card rivalry-card" aria-label="Rivalry">
      <div className="card-title">
        <span>
          <Flame size={14} /> Rivalry: {opponent}
        </span>
        <span className={`status-chip ${holdsTrophy ? 'chip-ok' : 'chip-warn'}`}>
          {holdsTrophy ? 'We hold' : 'They hold'} the {trophy}
        </span>
      </div>
      <dl className="ledger">
        <div>
          <dt>Since {firstYear}</dt>
          <dd>{describeSeries(series)}</dd>
        </div>
        <div>
          <dt>Current streak</dt>
          <dd>
            {run} {streak > 0 ? 'win' : 'loss'}
            {run === 1 ? '' : streak > 0 ? 's' : 'es'}
          </dd>
        </div>
        <div>
          <dt>With you as AD</dt>
          <dd>
            {asDirector.wins + asDirector.losses === 0
              ? 'Not played yet'
              : `${asDirector.wins}-${asDirector.losses}`}
          </dd>
        </div>
      </dl>
      {meetings.length > 0 && (
        <ul className="rivalry-meetings" aria-label="Recent meetings">
          {meetings.slice(0, MEETINGS_SHOWN).map(({ year, won, score, isOurs }) => (
            <li key={year}>
              <span className="text-muted">{year}</span>
              <span className={`result-pill ${won ? 'win' : 'loss'}`}>
                {won ? 'W' : 'L'}
                {score && ` ${score[0]}-${score[1]}`}
              </span>
              {!isOurs && <span className="text-muted">before you</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
