/**
 * Small in-memory TTL cache with in-flight de-duplication (so concurrent
 * requests share one upstream call) and stale-on-error fallback.
 */
export function createCache() {
  const store = new Map();
  const inflight = new Map();

  return {
    async get(key, ttlMs, loader) {
      const now = Date.now();
      const record = store.get(key);
      if (record && record.expires > now) {
        return { value: record.value, cached: true, stale: false };
      }
      if (inflight.has(key)) {
        const value = await inflight.get(key);
        return { value, cached: true, stale: false };
      }

      const pending = (async () => {
        const value = await loader();
        store.set(key, { value, expires: Date.now() + ttlMs });
        return value;
      })();
      inflight.set(key, pending);

      try {
        const value = await pending;
        return { value, cached: false, stale: false };
      } catch (error) {
        if (record) {
          return { value: record.value, cached: true, stale: true, error };
        }
        throw error;
      } finally {
        inflight.delete(key);
      }
    },
    peek(key) {
      const record = store.get(key);
      if (!record) return null;
      return { value: record.value, expires: record.expires };
    },
    set(key, value, ttlMs) {
      store.set(key, { value, expires: Date.now() + ttlMs });
    },
    clear() {
      store.clear();
    },
    size() {
      return store.size;
    },
  };
}
