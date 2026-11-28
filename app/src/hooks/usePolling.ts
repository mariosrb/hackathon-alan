import { useCallback, useEffect, useRef, useState } from 'react';

// Charge `load` tout de suite puis toutes les `intervalMs`. Garde les dernières données en cas d'erreur
// passagère. `key` change -> on recharge (ex. autre utilisateur). `load` renvoie null pour ne rien faire.
export function usePolling<T>(load: () => Promise<T> | null, intervalMs: number, key: unknown) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);
  const loadRef = useRef(load);
  loadRef.current = load;
  const lastKey = useRef<unknown>(key);

  const refresh = useCallback(async () => {
    const p = loadRef.current();
    if (!p) return;
    try {
      setData(await p);
      setError(undefined);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    if (lastKey.current !== key) { lastKey.current = key; setData(undefined); } // autre personne : on repart de zéro
    let stop = false;
    let timer: number | undefined;
    const tick = async () => {
      await refresh();
      if (!stop) timer = window.setTimeout(tick, intervalMs);
    };
    tick();
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [key, intervalMs, refresh]);

  return { data, error, refresh };
}
