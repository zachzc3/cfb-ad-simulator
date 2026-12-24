import { describe, expect, it } from 'vitest';
import { buildStandings } from '../src/engine/league';
import { advanceWeek, computeTeamRating } from '../src/engine/state';
import { SCHOOL_IDS, advanceTo, findMessage, secureCareer } from './helpers';

describe.each(SCHOOL_IDS)('a season at %s', (id) => {
  it('plays a full, consistent conference schedule', () => {
    const state = advanceTo(secureCareer(id), 'postseason');
    const { school, league, schedule } = state;
    const standings = buildStandings(school, computeTeamRating(school), league, schedule);
    expect(standings).toHaveLength(9);
    for (const team of standings) {
      expect(team.wins + team.losses).toBe(12);
      expect(team.confWins + team.confLosses).toBe(8);
    }
    expect(standings.reduce((total, team) => total + team.confWins, 0)).toBe(36);
  });

  it('finishes the bracket with one champion, then clears it for next year', () => {
    for (let i = 0; i < 10; i++) {
      const state = advanceTo(secureCareer(id), 'coaching-carousel');
      const post = state.postseason!;
      expect(post.bracket.map((round) => round.length)).toEqual([4, 2, 1]);
      const field = post.bracket[0].flatMap((game) => game.teams);
      expect(new Set(field.map((team) => team.name)).size).toBe(8);
      expect(post.champion).toBe(post.bracket[2][0].winner);
      expect(Boolean(post.bowl) && field.some((team) => team.isPlayer)).toBe(false);
      expect(state.history[0].postseasonResult).toBe(post.result);

      const next = advanceTo(state, 'offseason');
      expect(next.clock.year).toBe(state.clock.year + 1);
      expect(next.postseason).toBeUndefined();
      expect(next.league.every((team) => team.wins + team.losses === 0)).toBe(true);
    }
  });

  it('moves the win target by at most one, and says so', () => {
    for (let i = 0; i < 15; i++) {
      const start = secureCareer(id);
      const target = start.school.expectationWins;
      let state = start;
      while (state.clock.phase !== 'coaching-carousel') state = advanceWeek(state);
      const { wins } = state.history[0];
      const expected =
        wins > target
          ? Math.min(11, target + 1)
          : wins <= target - 3
            ? Math.max(4, target - 1)
            : target;
      expect(state.school.expectationWins).toBe(expected);
      const recap = findMessage(state, 'season-recap')!;
      expect(/next season's target/.test(recap.body)).toBe(expected !== target);
    }
  });
});
