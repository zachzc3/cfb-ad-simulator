import { expect, it } from 'vitest';
import { careful, firedCareers } from './careerPlayer';
import { SCHOOL_IDS } from './helpers';

// Wide limits on purpose: this should fail when the game breaks, not when it is tuned.
it.each(SCHOOL_IDS)('ten seasons at %s are safe for a careful AD', (id) => {
  // This simple player loses about one job in five at the toughest school
  expect(firedCareers(id, careful, 80).length).toBeLessThan(80 * 0.35);
});
