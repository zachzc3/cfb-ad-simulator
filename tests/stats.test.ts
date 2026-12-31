import { describe, expect, it } from 'vitest';
import { reviewLegacy } from '../src/engine/legacy';
import { createRoster } from '../src/engine/recruiting';
import { describeStats, pickAwards, playStats, recordStats } from '../src/engine/stats';
import { advanceWeek, createInitialGameState } from '../src/engine/state';
import type { PlayerStats, School, StarPlayer } from '../src/types/game';
import { SCHOOL_IDS, advanceTo, findMessage, secureCareer } from './helpers';

const POSITIONS = [
  'Quarterback', 'Running back', 'Receiver', 'Tight end', 'Left tackle',
  'Edge rusher', 'Defensive tackle', 'Linebacker', 'Cornerback', 'Safety',
];
const star = (position: string, impact: number, id = position): StarPlayer => ({
  id, name: id, position, year: 3, impact,
});

/** A school whose key players just finished a season of this many games. */
function afterSeason(stars: StarPlayer[], games = 13): School {
  const { school } = createInitialGameState('cascadia-state');
  school.roster = { ...createRoster(school, 2026), stars };
  for (let i = 0; i < games; i++) recordStats(school, playStats(school.roster.stars, 14 + (i % 4) * 8));
  return school;
}

const sum = (stats: PlayerStats[], key: keyof PlayerStats) =>
  stats.reduce((total, line) => total + (line[key] ?? 0), 0);

describe('player stats', () => {
  it('always add up within a game', () => {
    for (let i = 0; i < 3000; i++) {
      const stars = Array.from({ length: 5 }, (_, n) =>
        star(POSITIONS[Math.floor(Math.random() * POSITIONS.length)], 1 + Math.floor(Math.random() * 4), `p${n}`)
      );
      const points = 3 + (i % 48);
      const lines = Object.values(playStats(stars, points));
      expect(lines).toHaveLength(5);
      for (const line of lines) {
        for (const value of Object.values(line)) {
          expect(Number.isInteger(value) && value! >= 0).toBe(true);
        }
      }
      const scores =
        Math.max(sum(lines, 'passTouchdowns'), sum(lines, 'receivingTouchdowns')) +
        sum(lines, 'rushTouchdowns');
      expect(scores * 7).toBeLessThanOrEqual(points);
      if (stars.some(({ position }) => position === 'Quarterback')) {
        expect(sum(lines, 'receivingYards')).toBeLessThanOrEqual(sum(lines, 'passYards') + 1);
        expect(sum(lines, 'receivingTouchdowns')).toBeLessThanOrEqual(sum(lines, 'passTouchdowns'));
      }
    }
  });

  it('read naturally', () => {
    expect(describeStats('Quarterback', { passYards: 2841, passTouchdowns: 1 })).toBe(
      '2,841 passing yards, 1 touchdown'
    );
    expect(describeStats('Cornerback', { passesBroken: 0, interceptions: 2 })).toBe(
      '2 interceptions, no passes broken up'
    );
    for (const position of POSITIONS) expect(describeStats(position, {})).toMatch(/^no /);
  });

  it.each(SCHOOL_IDS)('at %s count every game once, then start over', (id) => {
    const state = advanceTo(secureCareer(id), 'coaching-carousel');
    const { titleGame, bowl, bracket } = state.postseason!;
    const postseason = [titleGame, bowl, ...bracket.flat()].filter((game) => game?.recap).length;
    for (const player of state.school.roster!.stars) {
      expect(player.stats!.games).toBe(12 + postseason);
    }
    const next = advanceTo(state, 'offseason');
    for (const player of next.school.roster!.stars) expect(player.stats).toBeUndefined();
  });

  it('never change the state they were given', () => {
    let state = secureCareer('peachtree-u');
    for (let i = 0; i < 30; i++) {
      const before = JSON.stringify(state);
      const next = advanceWeek(state);
      expect(JSON.stringify(state)).toBe(before);
      state = next;
    }
  });
});

describe('awards', () => {
  it('go to better players more often, at every position', () => {
    for (const position of POSITIONS) {
      const winners = [2, 4].map((impact) => {
        let count = 0;
        for (let i = 0; i < 200; i++) {
          const awards = pickAwards(afterSeason([star(position, impact)]));
          count += Number(awards.some(({ kind }) => kind !== 'mvp'));
        }
        return count;
      });
      expect(winners[0]).toBeLessThan(60);
      expect(winners[1]).toBeGreaterThan(130);
    }
  });

  it('name one MVP, and give each player one honor of each level at most', () => {
    for (let i = 0; i < 100; i++) {
      const awards = pickAwards(afterSeason([star('Quarterback', 4), star('Safety', 4), star('Linebacker', 3)]));
      expect(awards.filter(({ kind }) => kind === 'mvp')).toHaveLength(1);
      expect(awards.filter(({ kind }) => kind === 'player-of-year').length).toBeLessThanOrEqual(1);
      const teams = awards.filter(({ kind }) => kind === 'all-american' || kind === 'all-conference');
      expect(new Set(teams.map(({ name }) => name)).size).toBe(teams.length);
    }
  });

  it('include the national award only when our player won it', () => {
    const school = afterSeason([star('Quarterback', 4), star('Safety', 4)]);
    const winner = { name: 'Safety', position: 'Safety', school: school.name, line: '' };
    const national = (playerOfYear?: typeof winner) =>
      pickAwards(school, playerOfYear).filter(({ kind }) => kind === 'player-of-year');
    expect(national(winner).map(({ name }) => name)).toEqual(['Safety']);
    const honors = pickAwards(school, winner).filter(({ name }) => name === 'Safety');
    expect(honors.map(({ kind }) => kind)).toContain('all-american');
    expect(national({ ...winner, school: 'Delta State' })).toEqual([]);
    expect(national()).toEqual([]);
  });

  it('need most of a season', () => {
    expect(pickAwards(afterSeason([star('Quarterback', 4)], 5))).toEqual([]);
  });

  it('are saved, announced and counted in the legacy score', () => {
    const state = advanceTo(secureCareer('empire-state-u'), 'coaching-carousel');
    const [season] = state.history;
    expect(season.awards!.some(({ kind }) => kind === 'mvp')).toBe(true);
    for (const { name } of season.awards!) {
      expect(findMessage(state, 'season-recap-')!.body).toContain(name);
    }
    const scoreWith = (awards: typeof season.awards) =>
      reviewLegacy({ ...state, history: [{ ...season, awards }] }).score;
    const honor = { kind: 'all-american' as const, name: 'A', position: 'Safety', line: '' };
    // 5 for the award and 10 for the milestone
    expect(scoreWith([honor]) - scoreWith([])).toBe(15);
    expect(scoreWith(undefined)).toBe(scoreWith([]));
  });
});
