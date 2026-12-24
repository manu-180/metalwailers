import { useSyncExternalStore } from 'react';

const COMPU = '(min-width: 1024px)';

function escuchar(avisar: () => void) {
  const m = window.matchMedia(COMPU);
  m.addEventListener('change', avisar);
  return () => m.removeEventListener('change', avisar);
}

export const enCompu = () => window.matchMedia(COMPU).matches;

// En el servidor da siempre false: sólo sirve para lo que nunca se pinta ahí.
export function useCompu(): boolean {
  return useSyncExternalStore(escuchar, enCompu, () => false);
}
