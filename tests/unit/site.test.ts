import { describe, expect, it, vi } from 'vitest';
import { loadPage } from '../../src/load-page';

describe('page code that does not load', () => {
  const gone = () => Promise.reject(new Error('404'));
  const tab = (wasReloaded: boolean, isOnline = true) => ({
    wasReloaded: () => wasReloaded,
    isOnline: () => isOnline,
    reload: vi.fn(),
  });

  it('reloads once, for the new version', async () => {
    const first = tab(false);
    loadPage(gone, first);
    await new Promise((resolve) => setTimeout(resolve));
    expect(first.reload).toHaveBeenCalledOnce();
  });
  it('shows the error when a reload did not help, or cannot', async () => {
    for (const each of [tab(true), tab(false, false)]) {
      await expect(loadPage(gone, each)).rejects.toThrow('404');
      expect(each.reload).not.toHaveBeenCalled();
    }
  });
});
