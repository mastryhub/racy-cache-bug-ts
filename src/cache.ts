// cache.ts
//
// Simple in-memory cache with TTL and `getOrSet` for memoizing expensive
// async loaders. Used in several services to avoid hitting the upstream
// API more than once per minute per key.
//
// Has been "fine" in production for months. Recently we started seeing
// intermittent reports of stale data showing up ~5% of the time —
// values from a previous call appearing after a fresh fetch. Repro is
// elusive when you run things sequentially; only seems to happen under
// concurrency. The stress test (tests/stress.spec.ts) fails reliably.
//
// Your job: find the ROOT cause. Not a symptom — the cause.

interface Entry<V> {
  value: V;
  expiresAt: number;
}

export class Cache<V> {
  private store: Map<string, Entry<V>> = new Map();
  private ttlMs: number;
  private inflight: Map<string, Promise<V>> = new Map();

  constructor(ttlMs: number) {
    this.ttlMs = ttlMs;
  }

  get(key: string): V | undefined {
    const e = this.store.get(key);
    if (!e) return undefined;
    if (Date.now() > e.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return e.value;
  }

  set(key: string, value: V): void {
    this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }

  /**
   * Get the cached value if it's there and fresh; otherwise call the loader
   * and cache the result. Subsequent concurrent calls for the same key
   * should share the same loader invocation (don't stampede the upstream).
   */
  async getOrSet(key: string, loader: () => Promise<V>): Promise<V> {
    // Fast path — already cached and fresh.
    const cached = this.get(key);
    if (cached !== undefined) return cached;

    // Slow path — fire the loader. If another caller fires it at the same
    // time, they'll see our inflight promise and share the result.
    if (this.inflight.has(key)) {
      return this.inflight.get(key)!;
    }

    const p = loader().then((v) => {
      this.set(key, v);
      this.inflight.delete(key);
      return v;
    });
    this.inflight.set(key, p);
    return p;
  }

  size(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
    this.inflight.clear();
  }
}
