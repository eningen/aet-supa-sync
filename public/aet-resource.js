// In-memory stale-while-revalidate: slow/offline Cloud never blocks local inference.
export function createResource(load, initial, { ttl = 120000, retry = 30000, now = Date.now } = {}) {
  let value = initial, loaded = false, nextAt = 0, pending = null;
  function refresh() {
    if (pending) return pending;
    if (now() < nextAt) return Promise.resolve(value);
    pending = Promise.resolve().then(load).then(next => {
      value = next;
      loaded = true;
      nextAt = now() + ttl;
      return value;
    }).catch(() => {
      nextAt = now() + retry;
      return value;
    }).finally(() => { pending = null; });
    return pending;
  }
  return {
    refresh,
    peek: () => value,
    loaded: () => loaded,
    async ready(budget = 200) {
      const work = refresh();
      if (loaded) return value;
      let timer;
      try {
        return await Promise.race([work, new Promise(resolve => {
          timer = setTimeout(() => resolve(value), budget);
        })]);
      } finally { clearTimeout(timer); }
    },
  };
}