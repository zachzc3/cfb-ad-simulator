import type { GameRecap } from '../types/game';

/** The story of a game and its key players. The headline is up to the page. */
export function GameRecapText({ recap }: { recap: GameRecap }) {
  return (
    <>
      <p className="recap-story">{recap.story}</p>
      {recap.players.length > 0 && (
        <ul className="recap-players">
          {recap.players.map(({ name, position, line }) => (
            <li key={name}>
              <strong>{name}</strong> ({position.toLowerCase()}): {line}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
