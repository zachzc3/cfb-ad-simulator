import { expect, it } from 'vitest';
import { firedCareers, random } from './careerPlayer';
import { SCHOOL_IDS } from './helpers';

// Wide limits on purpose: this should fail when the game breaks, not when it is tuned.
it.each(SCHOOL_IDS)('ten seasons from %s are risky, but not hopeless, with random answers', (id) => {
  // The toughest schools fire more than half, so this needs a bigger sample
  expect(firedCareers(id, random, 120).length).toBeLessThan(120 * 0.85);
});
