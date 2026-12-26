import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ApiRequestError } from './api';

interface Options {
  refreshMs?: number;
  enabled?: boolean;
}

interface ApiState<T> {
  data: T | null;
  error: ApiRequestError | null;
  loading: boolean;
  reload: () => void;
}

export function useApi<T>(loader: () => Promise<T>, deps: unknown[], options: Options = {}): ApiState<T> {
  const { refreshMs, enabled = true } = options;
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const keepDataRef = useRef(false);
  const requestIdRef = useRef(0);
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiRequestError | null>(null);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    const id = requestIdRef.current + 1;
    requestIdRef.current = id;
    let active = true;
    if (!keepDataRef.current) setData(null);
    keepDataRef.current = false;
    setLoading(true);

    loaderRef
      .current()
      .then((result) => {
        if (!active || id !== requestIdRef.current) return;
        setData(result);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active || id !== requestIdRef.current) return;
        setError(
          err instanceof ApiRequestError
            ? err
            : new ApiRequestError('UNKNOWN', 'حدث خطأ غير متوقع أثناء تحميل البيانات.', 0),
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick, enabled]);

  useEffect(() => {
    if (!refreshMs || !enabled) return undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        keepDataRef.current = true;
        setTick((value) => value + 1);
      }
    }, refreshMs);
    return () => window.clearInterval(timer);
  }, [refreshMs, enabled]);

  const reload = useCallback(() => {
    keepDataRef.current = true;
    setTick((value) => value + 1);
  }, []);

  return { data, error, loading, reload };
}

export function useOnline(): boolean {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);
  return online;
}

export function useDebounced<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export { useSyncExternalStore };
