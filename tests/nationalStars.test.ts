import { describe, expect, it } from 'vitest';
import {
  createNationalStars,
  pickPlayerOfYear,
  playerOfYearRace,
  turnOverNationalStars,
} from '../src/engine/nationalStars';
import { playedPostseasonGames } from '../src/engine/recap';
import { acceptJobOffer, createInitialGameState } from '../src/engine/state';
import { loadGame } from '../src/engine/storage';
import type { NationalStar, StarPlayer } from '../src/types/game';
import { SCHOOL_IDS, advanceTo, findMessage, secureCareer, storeOldSave } from './helpers';

describe('stars at other schools', () => {
  it.each(SCHOOL_IDS)('at %s, cover every other school once, with their own names', (id) => {
    const state = createInitialGameState(id);
    const stars = state.nationalStars;
    expect(stars).toHaveLength(35);
    expect(new Set(stars.map(({ school }) => school)).size).toBe(35);
    expect(stars.some(({ school }) => school === state.school.name)).toBe(false);
    const names = [...stars, ...state.school.roster!.stars].map(({ name }) => name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('play every week, and turn up in recaps of games against us', () => {
    const state = advanceTo(secureCareer('peachtree-u'), 'postseason');
    for (const star of state.nationalStars) expect(star.stats!.games).toBe(12);
    for (const game of state.schedule) {
      const star = state.nationalStars.find(({ school }) => school === game.opponentName);
      expect(game.recap!.opponentStar?.name).toBe(star?.name);
      if (game.isConference) expect(game.recap!.opponentStar!.line).not.toBe('');
    }
  });

  it('keep playing in the postseason', () => {
    for (let i = 0; i < 10; i++) {
      const state = advanceTo(secureCareer('peachtree-u'), 'coaching-carousel');
      const { titleGame, bowl, bracket } = state.postseason!;
      const games = [titleGame, bowl, ...bracket.flat()];
      for (const star of state.nationalStars) {
        const played = games.filter((g) => g?.winner && g.teams.some((t) => t.name === star.school));
        expect(star.stats!.games).toBe(12 + played.length);
      }
      for (const { recap, opponent } of playedPostseasonGames(state)) {
        expect(`vs ${recap!.opponentStar!.school}`).toBe(opponent);
      }
    }
  });

  it('return a year older, and seniors are replaced', () => {
    const { school } = createInitialGameState('cascadia-state');
    const stars = createNationalStars(school);
    const next = turnOverNationalStars(stars, school);
    expect(next).toHaveLength(35);
    stars.forEach((star, index) => {
      if (star.year < 4) expect(next[index]).toMatchObject({ name: star.name, year: star.year + 1 });
      else expect(next[index].name).not.toBe(star.name);
      expect(next[index].stats).toBeUndefined();
    });
  });

  it('include good players who transferred away from us', () => {
    const { school, nationalStars } = createInitialGameState('cascadia-state');
    const leaver = (name: string, impact: number): StarPlayer => ({
      id: name, name, position: 'Safety', year: 2, impact,
    });
    const next = turnOverNationalStars(nationalStars, school, [leaver('Star', 4), leaver('Sub', 2)]);
    expect(next).toHaveLength(35);
    expect(next.filter(({ name }) => name === 'Star')).toMatchObject([{ year: 3, impact: 4 }]);
    expect(next.some(({ name }) => name === 'Sub')).toBe(false);
  });

  it('follow the AD to a new job, along with the best player left behind', () => {
    const state = createInitialGameState('wolverine-state');
    const old = advanceTo(secureCareer('wolverine-state'), 'coaching-carousel');
    old.school.roster!.stars[0] = { ...old.school.roster!.stars[0], impact: 4, year: 2, name: 'Left Behind' };
    old.fired = { schoolName: 'Wolverine State', year: 2026, wins: 5, losses: 7, offerSchoolIds: ['erie-valley'] } as never;
    const next = acceptJobOffer(old, 'erie-valley');
    expect(next.nationalStars).toHaveLength(state.nationalStars.length);
    expect(next.nationalStars.find(({ school }) => school === 'Wolverine State')).toMatchObject({
      name: 'Left Behind',
      year: 3,
    });
    expect(next.nationalStars.some(({ school }) => school === 'Erie Valley')).toBe(false);
  });

  it('are added to older careers with numbers for the games already played', () => {
    const state = advanceTo(secureCareer('cascadia-state'), 'regular-season', 6);
    storeOldSave(state, ['nationalStars']);
    const loaded = loadGame(1)!;
    expect(loaded.nationalStars).toHaveLength(35);
    for (const star of loaded.nationalStars) expect(star.stats!.games).toBe(5);
    expect(loaded.schedule).toEqual(state.schedule);
  });
});

describe('the Player of the Year race', () => {
  it('opens after three games and ranks the best seasons first', () => {
    expect(playerOfYearRace(advanceTo(secureCareer('peachtree-u'), 'regular-season', 3))).toEqual([]);
    const race = playerOfYearRace(advanceTo(secureCareer('peachtree-u'), 'regular-season', 4));
    expect(race.length).toBeGreaterThan(5);
    expect(race.map(({ rank }) => rank)).toEqual(race.map((_, index) => index + 1));
  });

  it('can be won by our player, but not on a losing team', () => {
    const state = advanceTo(secureCareer('palouse-state'), 'regular-season', 8);
    const best: StarPlayer = {
      id: 'x', name: 'Best Ever', position: 'Quarterback', year: 4, impact: 4,
      stats: { games: 7, passYards: 4000, passTouchdowns: 40 },
    };
    state.school.roster!.stars = [best];
    state.school.record = { wins: 7, losses: 0, confWins: 3, confLosses: 0 };
    expect(playerOfYearRace(state)[0]).toMatchObject({ name: 'Best Ever', isPlayer: true });
    state.school.record = { wins: 3, losses: 5, confWins: 1, confLosses: 2 };
    expect(playerOfYearRace(state).some(({ name }) => name === 'Best Ever')).toBe(false);
  });

  it('needs a team with enough wins at the end', () => {
    const race = playerOfYearRace(advanceTo(secureCareer('peachtree-u'), 'regular-season', 8));
    expect(pickPlayerOfYear(race.map((entry) => ({ ...entry, wins: 7 })))).toBeUndefined();
    const second = race.map((entry, index) => ({ ...entry, wins: index === 1 ? 8 : 7 }));
    expect(pickPlayerOfYear(second)!.name).toBe(race[1].name);
  });

  it('is saved and reported in the season review', () => {
    for (let i = 0; i < 10; i++) {
      const state = advanceTo(secureCareer('wolverine-state'), 'coaching-carousel');
      const [{ playerOfYear, awards }] = state.history;
      if (!playerOfYear) continue;
      expect(findMessage(state, 'season-recap-')!.body).toContain(playerOfYear.name);
      const ours = playerOfYear.school === 'Wolverine State';
      expect(awards!.some(({ kind }) => kind === 'player-of-year')).toBe(ours);
      const known: NationalStar | undefined = state.nationalStars.find(
        ({ name }) => name === playerOfYear.name
      );
      expect(Boolean(known)).toBe(!ours);
    }
  });
});
