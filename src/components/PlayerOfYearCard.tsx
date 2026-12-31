import {
  PLAYER_OF_YEAR_WINS,
  RACE_OPENS,
  playerOfYearRace,
  type RaceEntry,
} from '../engine/nationalStars';
import { CLASS_YEARS } from '../engine/recruiting';
import type { GameState } from '../types/game';

const SHOWN = 5;

/** The national award race, or the players to watch before it opens. */
export function PlayerOfYearCard({ state }: { state: GameState }) {
  const race = playerOfYearRace(state);
  // Once the season is reviewed, the award is decided
  const season = state.history[0]?.year === state.clock.year ? state.history[0] : undefined;
  const winner = season?.playerOfYear;
  const isWinner = (entry: RaceEntry) =>
    winner?.name === entry.name && winner.school === entry.school;

  const shown = race.filter((entry) => entry.rank <= SHOWN || isWinner(entry));
  const ours = race.find((entry) => entry.isPlayer);
  if (ours && !shown.includes(ours)) shown.push(ours);

  const watchList = [...state.nationalStars]
    .sort((a, b) => b.impact - a.impact || b.year - a.year)
    .slice(0, SHOWN);

  return (
    <div className="card table-card" style={{ marginBottom: 18 }}>
      <div className="card-title" style={{ padding: '16px 16px 0' }}>
        <span>{race.length > 0 ? 'National Player of the Year Race' : 'Players to Watch'}</span>
        <span className="kpi-hint">
          {winner
            ? 'Final'
            : race.length > 0
              ? `The winner’s team needs ${PLAYER_OF_YEAR_WINS} wins`
              : `The Player of the Year race opens after ${RACE_OPENS} games`}
        </span>
      </div>
      <table className="data-table compact">
        <thead>
          <tr>
            <th>#</th>
            <th>Player</th>
            <th>{race.length > 0 ? 'Season' : 'Year'}</th>
          </tr>
        </thead>
        <tbody>
          {race.length > 0
            ? shown.map((entry) => (
                <tr
                  key={`${entry.school}-${entry.name}`}
                  className={entry.isPlayer ? 'row-highlight' : ''}
                >
                  <td className="mono">{entry.rank}</td>
                  <td className="race-player">
                    <span className="opp-name">{entry.name}</span>
                    {isWinner(entry) && <span className="next-tag">Winner</span>}
                    <div className="kpi-hint">
                      {entry.position}, {entry.school} ({entry.record})
                    </div>
                  </td>
                  <td className="race-player">{entry.line}</td>
                </tr>
              ))
            : watchList.map((star, index) => (
                <tr key={star.school}>
                  <td className="mono">{index + 1}</td>
                  <td className="race-player">
                    <span className="opp-name">{star.name}</span>
                    <div className="kpi-hint">
                      {star.position}, {star.school}
                    </div>
                  </td>
                  <td>{CLASS_YEARS[star.year]}</td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}
