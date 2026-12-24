import { buildStandings } from '../engine/league';
import { computeTeamRating } from '../engine/state';
import type { GameState } from '../types/game';

export function ConferenceView({ state }: { state: GameState }) {
  const { school, league, schedule, postseason } = state;
  const standings = buildStandings(school, computeTeamRating(school), league, schedule);
  const champion = postseason?.titleGame.winner;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">{school.conference.name}</h1>
        <p className="page-subtitle">
          The top two teams play for the title. Ties go to results between the tied teams.
        </p>
      </div>

      <div className="card table-card">
        <table className="data-table compact">
          <thead>
            <tr>
              <th>#</th>
              <th>Team</th>
              <th>Conf</th>
              <th>Overall</th>
              <th>OVR</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((team, index) => (
              <tr
                key={team.name}
                className={`${team.isPlayer ? 'row-highlight' : ''}${index === 1 ? ' title-cutoff' : ''}`}
              >
                <td className="mono">{index + 1}</td>
                <td>
                  <span className="opp-name">{team.name}</span>
                  {team.name === champion && <span className="next-tag">Champion</span>}
                </td>
                <td className="mono">
                  {team.confWins}-{team.confLosses}
                </td>
                <td className="mono">
                  {team.wins}-{team.losses}
                </td>
                <td className="mono">{team.rating}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
