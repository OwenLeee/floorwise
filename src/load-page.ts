interface Tab {
  /** This tab was opened by a reload, so another one would not help. */
  wasReloaded: () => boolean;
  isOnline: () => boolean;
  reload: () => void;
}

const thisTab: Tab = {
  wasReloaded: () =>
    performance
      .getEntriesByType('navigation')
      .some((entry) => (entry as PerformanceNavigationTiming).type === 'reload'),
  isOnline: () => navigator.onLine,
  reload: () => window.location.reload(),
};

/**
 * Loads the code of a page. After a new version goes out, a tab that was already open asks for files
 * that no longer exist. One reload brings the new version. If that does not help, the error goes to
 * the error page.
 *
 * Vite has a `vite:preloadError` event for this, but it also fires for the 3D and map code, which
 * have a drawing to fall back to and need no reload.
 */
export async function loadPage<T>(load: () => Promise<T>, tab: Tab = thisTab): Promise<T> {
  try {
    return await load();
  } catch (error) {
    if (tab.wasReloaded() || !tab.isOnline()) throw error;
    tab.reload();
    // Nothing more to show: this page is about to go.
    return new Promise(() => {});
  }
}
