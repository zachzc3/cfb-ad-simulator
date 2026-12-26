import { describe, expect, it } from 'vitest';
import { latestGame, playedPostseasonGames } from '../src/engine/recap';
import { advanceWeek } from '../src/engine/state';
import type { GameRecap, GameState } from '../src/types/game';
import { SCHOOL_IDS, advanceTo, secureCareer } from './helpers';

/** One full season at every school, up to the season review. */
const seasons = () => SCHOOL_IDS.map((id) => advanceTo(secureCareer(id), 'coaching-carousel'));

function checkRecap({ headline, story, players }: GameRecap, points: number): void {
  expect(`${headline} ${story}`).not.toMatch(/undefined|NaN|  /);
  expect(headline.length).toBeLessThan(90);
  expect(players.length).toBeGreaterThan(0);
  for (const { line } of players) {
    expect(line).not.toMatch(/undefined|NaN|\b1 (sacks|touchdowns|tackles|interceptions|catches|passes)\b/);
    const touchdowns = Number(/(\d+) touchdown/.exec(line)?.[1] ?? 0);
    expect(touchdowns * 7).toBeLessThanOrEqual(points);
  }
}

describe('game recaps', () => {
  it('fit the score of every regular-season game', () => {
    for (const { schedule } of seasons()) {
      for (const game of schedule) {
        checkRecap(game.recap!, game.teamScore!);
        const [high, low] = [game.teamScore!, game.opponentScore!].sort((a, b) => b - a);
        expect(game.recap!.story).toContain(`${high}-${low} ${game.result === 'W' ? 'win' : 'loss'}`);
      }
    }
  });

  it('name players who are on the team', () => {
    for (const { schedule, school } of seasons()) {
      const names = school.roster!.stars.map((star) => star.name);
      for (const game of schedule) {
        for (const player of game.recap!.players) expect(names).toContain(player.name);
      }
    }
  });

  it('cover every postseason game the player was in', () => {
    let games = 0;
    for (let round = 0; round < 3; round++) {
      for (const state of seasons()) {
        for (const { recap, score, won, label } of playedPostseasonGames(state)) {
          games += 1;
          checkRecap(recap!, Number(score.split('-')[0]));
          expect(recap!.story).toContain(won ? ' win' : ' loss');
          if (won && label === 'National Championship') expect(recap!.story).toContain('national champions');
        }
      }
    }
    expect(games).toBeGreaterThan(20);
  });

  it('mention reaching the win target once', () => {
    for (const { schedule, school, history } of seasons()) {
      const target = history[0].expectationWins;
      const mentions = schedule.filter((game) => game.recap!.story.includes('meets the Board'));
      expect(mentions).toHaveLength(history[0].wins >= target ? 1 : 0);
      expect(school.name).toBeTruthy();
    }
  });
});

describe('the latest game', () => {
  it('is nothing before kickoff, then moves on to the postseason', () => {
    let state: GameState = secureCareer('empire-state-u');
    expect(latestGame(state)).toBeUndefined();
    state = advanceTo(state, 'regular-season', 3);
    expect(latestGame(state)!.label).toBe('Week 2');
    state = advanceTo(state, 'coaching-carousel');
    const played = playedPostseasonGames(state);
    expect(latestGame(state)).toEqual(played.at(-1) ?? expect.objectContaining({ label: 'Week 12' }));
    state = advanceTo(state, 'offseason');
    expect(latestGame(state)).toBeUndefined();
  });

  it('still works for games played before recaps existed', () => {
    const state = advanceTo(secureCareer('cascadia-state'), 'regular-season', 5);
    for (const game of state.schedule) delete game.recap;
    expect(latestGame(state)).toMatchObject({ label: 'Week 4', recap: undefined });
    expect(latestGame(advanceWeek(state))!.recap).toBeDefined();
  });
});
