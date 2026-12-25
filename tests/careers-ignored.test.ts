import { expect, it } from 'vitest';
import { acceptJobOffer, advanceWeek } from '../src/engine/state';
import { CAREERS, firedCareers } from './careerPlayer';
import { SCHOOL_IDS } from './helpers';

// Wide limits on purpose: this should fail when the game breaks, not when it is tuned.
it.each(SCHOOL_IDS)('ten seasons at %s punish an AD who ignores everything', (id) => {
  const fired = firedCareers(id);
  expect(fired.length).toBeGreaterThan(CAREERS * 0.85);

  for (const state of fired) {
    expect(advanceWeek(state)).toBe(state);
    for (const offer of state.fired!.offerSchoolIds) {
      const next = acceptJobOffer(state, offer);
      expect(next.fired).toBeUndefined();
      expect(next.clock.year).toBe(state.fired!.year + 1);
      expect(next.history).toHaveLength(state.history.length);
    }
  }
});
