import { describe, expect, it } from 'vitest';
import { CONF_OPPONENTS, RIVALS } from '../src/data/conferences';
import { STARTER_SCHOOLS } from '../src/data/schools';
import { conferenceTeams } from '../src/engine/league';
import { computeTeamRating, createInitialGameState } from '../src/engine/state';
import { SCHOOL_IDS, advanceTo, secureCareer } from './helpers';

describe('the country', () => {
  it('has nine different teams and three playable schools in each conference', () => {
    const all = Object.keys(CONF_OPPONENTS).flatMap((id) => {
      const teams = conferenceTeams(id).map(({ name }) => name);
      expect(teams).toHaveLength(9);
      expect(STARTER_SCHOOLS.filter((s) => s.conference.id === id)).toHaveLength(3);
      return teams;
    });
    expect(new Set(all).size).toBe(36);
    for (const { name } of STARTER_SCHOOLS) expect(all).toContain(name);
  });

  it('gives every school its own id and the same conference details as its neighbors', () => {
    expect(new Set(SCHOOL_IDS).size).toBe(SCHOOL_IDS.length);
    for (const { conference } of STARTER_SCHOOLS) {
      const first = STARTER_SCHOOLS.find((s) => s.conference.id === conference.id)!;
      expect(conference).toEqual(first.conference);
    }
  });

  it('rates a school about the same whether you run it or play against it', () => {
    for (const school of STARTER_SCHOOLS) {
      const listed = conferenceTeams(school.conference.id).find(({ name }) => name === school.name)!;
      expect(Math.abs(listed.baseRating - computeTeamRating(school))).toBeLessThanOrEqual(1);
    }
  });
});

it.each(STARTER_SCHOOLS)('$name plays everyone else in its conference, with its rival last', (school) => {
  const { schedule } = createInitialGameState(school.id);
  expect(schedule).toHaveLength(12);
  const conference = schedule.filter((game) => game.isConference).map((game) => game.opponentName);
  const expected = conferenceTeams(school.conference.id).map(({ name }) => name);
  expect([...conference, school.name].sort()).toEqual(expected.sort());
  expect(schedule.filter((game) => game.isRivalry).map((game) => game.opponentName)).toEqual([
    RIVALS[school.id],
  ]);
  expect(schedule[11].isRivalry).toBe(true);
});

it.each(SCHOOL_IDS)('a season at %s ranks 36 different teams', (id) => {
  const { contenders } = advanceTo(secureCareer(id), 'postseason').postseason!;
  expect(new Set(contenders.map(({ name }) => name)).size).toBe(36);
});
