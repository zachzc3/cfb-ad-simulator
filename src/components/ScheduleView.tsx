import { Flame } from 'lucide-react';
import { computeTeamRating, formatCurrency } from '../engine/state';
import { GameRecapText } from './GameRecapText';
import { PostseasonCard } from './PostseasonCard';
import { RivalryCard } from './RivalryCard';
import type { GameState } from '../types/game';

interface ScheduleViewProps {
  state: GameState;
}

export function ScheduleView({ state }: ScheduleViewProps) {
  const { school, schedule, history, clock, postseason } = state;
  const teamRating = computeTeamRating(school);

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h1 className="page-title">{clock.year} Schedule</h1>
          <p className="page-subtitle">
            {school.name} Team Rating: <strong>{teamRating}</strong> &middot; Record:{' '}
            <strong>
              {school.record.wins}-{school.record.losses}
            </strong>{' '}
            ({school.record.confWins}-{school.record.confLosses} {school.conference.shortName})
          </p>
        </div>
        <div className="status-chip chip-info">Target: {school.expectationWins} Wins</div>
      </div>

      {postseason && <PostseasonCard postseason={postseason} />}
      <RivalryCard state={state} />

      <div className="card table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Wk</th>
              <th>Opponent</th>
              <th className="wide-only">Type</th>
              <th className="wide-only">Venue</th>
              <th className="wide-only">Opp OVR</th>
              <th className="wide-only">Win Prob</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            {schedule.map((game) => {
              const isNext =
                clock.phase === 'regular-season' && clock.week === game.week && !game.played;
              const type = game.isConference ? school.conference.shortName : 'Non-Conf';
              const venue = game.isHome ? 'Home' : 'Away';
              const odds = game.winProbability ?? 50;
              return (
                <tr key={game.week} className={isNext ? 'row-highlight' : ''}>
                  <td className="mono">{game.week}</td>
                  <td>
                    <span className="opp-name">
                      {game.opponentName} {game.opponentMascot}
                    </span>
                    {game.isRivalry && (
                      <span className="rivalry-tag">
                        <Flame size={11} /> Rivalry
                      </span>
                    )}
                    {isNext && <span className="next-tag">Next</span>}
                    <div className="phone-only row-detail">
                      {venue} &middot; {type} &middot; OVR {game.opponentRating} &middot; {odds}% to win
                    </div>
                    {game.recap && (
                      <details className="recap-details">
                        <summary>{game.recap.headline}</summary>
                        <GameRecapText recap={game.recap} />
                      </details>
                    )}
                  </td>
                  <td className="wide-only">{type}</td>
                  <td className="wide-only">{venue}</td>
                  <td className="mono wide-only">{game.opponentRating}</td>
                  <td className="mono wide-only">{odds}%</td>
                  <td>
                    {game.played ? (
                      <span className={`result-pill ${game.result === 'W' ? 'win' : 'loss'}`}>
                        {game.result} {game.teamScore}-{game.opponentScore}
                      </span>
                    ) : (
                      <span className="text-muted">Upcoming</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {history.length > 0 && (
        <div className="card table-card" style={{ marginTop: 18 }}>
          <div className="card-title" style={{ padding: '16px 16px 0' }}>
            Season History
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Year</th>
                <th>School</th>
                <th>Record</th>
                <th className="wide-only">Conf</th>
                <th className="wide-only">Target</th>
                <th className="wide-only">Postseason</th>
                <th className="wide-only">Head Coach</th>
                <th className="wide-only">Net Cash</th>
              </tr>
            </thead>
            <tbody>
              {history.map((s) => {
                const postseasonResult =
                  s.postseasonResult ?? (s.bowlEligible ? 'Bowl eligible' : 'No bowl');
                const netCash = `${s.netCashChange >= 0 ? '+' : ''}${formatCurrency(s.netCashChange)}`;
                return (
                  <tr key={s.year}>
                    <td className="mono">{s.year}</td>
                    <td>
                      {s.schoolName ?? state.school.name}
                      <div className="phone-only row-detail">
                        {postseasonResult} &middot; {s.confWins}-{s.confLosses} conf &middot; Target{' '}
                        {s.expectationWins} W &middot; {netCash} cash &middot; {s.coachName}
                      </div>
                    </td>
                    <td className="mono">
                      {s.wins}-{s.losses}
                    </td>
                    <td className="mono wide-only">
                      {s.confWins}-{s.confLosses}
                    </td>
                    <td className="mono wide-only">{s.expectationWins} W</td>
                    <td className="wide-only">{postseasonResult}</td>
                    <td className="wide-only">{s.coachName}</td>
                    <td className="mono wide-only">{netCash}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
