import type { GameRecap } from '../types/game';

/** The story of a game and its key players. The headline is up to the page. */
export function GameRecapText({ recap }: { recap: GameRecap }) {
  const star = recap.opponentStar;
  return (
    <>
      <p className="recap-story">{recap.story}</p>
      {(recap.players.length > 0 || star) && (
        <ul className="recap-players">
          {recap.players.map(({ name, position, line }) => (
            <li key={name}>
              <strong>{name}</strong> ({position.toLowerCase()}): {line}
            </li>
          ))}
          {star && (
            <li>
              <strong>{star.name}</strong> ({star.position.toLowerCase()}, {star.school}): {star.line}
            </li>
          )}
        </ul>
      )}
    </>
  );
}
