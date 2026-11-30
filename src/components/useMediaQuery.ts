import { useCallback, useSyncExternalStore } from 'react';

/** Suit une requête média (rotation de la tablette, redimensionnement de la fenêtre). */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}

/** Écran tactile (tablette, téléphone) ou fenêtre étroite : les panneaux deviennent des onglets. */
export const COMPACT_LAYOUT = '(pointer: coarse), (max-width: 1100px)';
