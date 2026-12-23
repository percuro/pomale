import { useCallback, useSyncExternalStore } from 'react';

/** Whether the window is like this: only where a page is built differently; what only moves is for CSS. */
export function useMedia(query: string): boolean {
  const subscribe = useCallback((changed: () => void) => {
    const media = window.matchMedia(query);
    media.addEventListener('change', changed);
    return () => media.removeEventListener('change', changed);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}

/** Room for a year of weeks side by side */
export const YEAR_LYING = '(min-width: 52.5rem)';
