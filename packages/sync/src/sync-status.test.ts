import { describe, expect, it, vi } from 'vite-plus/test';
import { createSyncStatus } from './sync-status';

describe('sync status', () => {
  it('sums pending counts across matches and only notifies on change', () => {
    const status = createSyncStatus();
    const listener = vi.fn();
    status.subscribe(listener);
    status.setPending('m1', 2);
    status.setPending('m2', 3);
    expect(status.getSnapshot()).toMatchObject({ total: 5, hasPending: true });
    const snap = status.getSnapshot();
    status.setPending('m1', 2);
    expect(status.getSnapshot()).toBe(snap);
    status.setPending('m1', 0);
    status.setPending('m2', 0);
    expect(status.getSnapshot()).toMatchObject({ total: 0, hasPending: false });
    expect(status.getSnapshot().byMatch.size).toBe(0);
    expect(listener).toHaveBeenCalledTimes(4);
  });
});
