import {
  PRESENCE_TTL_MS,
  clearPresence,
  getPresence,
  isInvisible,
  recordPresence,
  resetAllPresence,
} from '../presence';

describe('presence service', () => {
  beforeEach(() => {
    resetAllPresence();
  });

  it('defaults unknown users to offline', () => {
    expect(getPresence('u1')).toEqual({ status: 'offline', campaignName: null });
    expect(isInvisible('u1')).toBe(false);
  });

  it('tracks online and in_campaign status', () => {
    recordPresence('u1', { state: 'online' }, 1000);
    expect(getPresence('u1', 2000)).toEqual({ status: 'online', campaignName: null });

    recordPresence('u1', { state: 'in_campaign', campaignName: 'Valeverde' }, 3000);
    expect(getPresence('u1', 4000)).toEqual({ status: 'in_campaign', campaignName: 'Valeverde' });
  });

  it('reports offline when invisible is enabled', () => {
    recordPresence('u1', { state: 'in_campaign', invisible: true, campaignName: 'Valeverde' }, 1000);
    expect(isInvisible('u1')).toBe(true);
    expect(getPresence('u1', 2000)).toEqual({ status: 'offline', campaignName: null });

    recordPresence('u1', { state: 'online', invisible: false }, 3000);
    expect(isInvisible('u1')).toBe(false);
    expect(getPresence('u1', 4000)).toEqual({ status: 'online', campaignName: null });
  });

  it('expires entries after PRESENCE_TTL_MS and clears explicitly', () => {
    recordPresence('u1', { state: 'online' }, 1000);
    expect(getPresence('u1', 1000 + PRESENCE_TTL_MS + 1)).toEqual({ status: 'offline', campaignName: null });

    recordPresence('u2', { state: 'online' }, 1000);
    clearPresence('u2');
    expect(getPresence('u2', 1100)).toEqual({ status: 'offline', campaignName: null });
  });
});
