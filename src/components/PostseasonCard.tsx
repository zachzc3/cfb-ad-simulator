import { Trophy } from 'lucide-react';
import { playedPostseasonGames } from '../engine/recap';
import { GameRecapText } from './GameRecapText';
import type { Postseason, PostseasonGame } from '../types/game';

function GameBox({ game }: { game: PostseasonGame }) {
  return (
    <div className={`bracket-game${game.teams.some((t) => t.isPlayer) ? ' mine' : ''}`}>
      {game.teams.map((team, index) => (
        <div
          key={team.name}
          className={`bracket-team${game.winner && game.winner !== team.name ? ' out' : ''}`}
        >
          <span>
            {team.seed && <span className="bracket-seed">{team.seed}</span>}
            {team.name}
          </span>
          <strong>{game.scores?.[index]}</strong>
        </div>
      ))}
    </div>
  );
}

export function PostseasonCard({ postseason }: { postseason: Postseason }) {
  const { titleGame, bowl, bracket, champion } = postseason;
  const recaps = playedPostseasonGames({ postseason }).filter(({ recap }) => recap);

  return (
    <div className="card" style={{ marginBottom: 18 }}>
      <div className="card-title">
        <span>Postseason</span>
        {champion && (
          <span className="status-chip chip-ok">
            <Trophy size={12} /> {champion} won it all
          </span>
        )}
      </div>

      <div className="bracket">
        <div className="bracket-round">
          <h2>{titleGame.label}</h2>
          <GameBox game={titleGame} />
          {bowl && (
            <>
              <h2>{bowl.label}</h2>
              <GameBox game={bowl} />
            </>
          )}
        </div>
        {bracket.map((games) => (
          <div key={games[0].label} className="bracket-round">
            <h2>{games.length > 1 ? `Playoff ${games[0].label}s` : games[0].label}</h2>
            {games.map((game) => (
              <GameBox key={game.teams[0].name} game={game} />
            ))}
          </div>
        ))}
      </div>

      {recaps.map(({ label, recap }) => (
        <details key={label} className="recap-details">
          <summary>
            {label}: {recap!.headline}
          </summary>
          <GameRecapText recap={recap!} />
        </details>
      ))}
    </div>
  );
}
