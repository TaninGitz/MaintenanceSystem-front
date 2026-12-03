import { GUIDES } from './guide-data';
import { validateGuides } from './guide-validate';
import { ACTION_PERMISSIONS, navPermissions } from './guide-select';
import { NAV_GROUPS } from '../shared/nav-links';

// Guards the generated data itself: a re-capture that breaks a rule fails the test run.
describe('guide-data', () => {
  it('passes validateGuides', () => {
    expect(validateGuides(GUIDES, [...navPermissions(NAV_GROUPS), ...ACTION_PERMISSIONS])).toEqual([]);
  });
});
