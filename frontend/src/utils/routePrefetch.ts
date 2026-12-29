/**
 * Lazy-chunk prefetcher for top-level navigation routes so switching tabs
 * feels instantaneous instead of waiting on a fresh JS chunk download.
 */

const LOADERS: Readonly<Record<string, () => Promise<unknown>>> = {
  '/dashboard': () => import('@/pages/DashboardPage'),
  '/characters': () => import('@/pages/CharactersPage'),
  '/assets': () => import('@/pages/AssetLibraryPage'),
  '/documents': () => import('@/pages/DocumentsPage'),
  '/character-templates': () => import('@/pages/CharacterTemplatesPage'),
  '/friends': () => import('@/pages/FriendsPage'),
  '/profile': () => import('@/pages/ProfilePage'),
  '/como-jogar': () => import('@/pages/HowToPlayPage'),
  '/admin': () => import('@/pages/AdminPage'),
};

const prefetched = new Set<string>();
let coreScheduled = false;

export function prefetchRoute(path: string): void {
  const loader = LOADERS[path];
  if (!loader || prefetched.has(path)) return;
  prefetched.add(path);
  void loader().catch(() => {
    prefetched.delete(path);
  });
}

export function prefetchCoreRoutes(): void {
  if (coreScheduled || typeof window === 'undefined') return;
  coreScheduled = true;

  const run = () => {
    for (const path of ['/characters', '/assets', '/documents', '/character-templates', '/friends', '/profile']) {
      prefetchRoute(path);
    }
  };

  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(run, { timeout: 2500 });
  } else {
    globalThis.setTimeout(run, 1500);
  }
}
