/** Shares, briefly caches and rate-limits expensive read-only queries that admin screens repeat.
 *
 * Built for Page visits (docs/plans/admin-slow-load-investigation.md): its average and total scan a
 * whole date window of Visit/PageView (65k visits in two days, Dec 2026). An admin clicking presets
 * or pages fired several of those at once, each holding database connections for up to 75 s, and
 * every other admin query (Listings, normally 21 ms) waited behind them for the shared pool.
 *
 * - **Shared:** a request whose key is already being computed waits for that same promise.
 * - **Cached:** a result is reused for `ttlMs` after it settles (paging through results no longer
 *   recomputes the same totals). A failure is never cached.
 * - **Limited:** at most `maxConcurrent` computations run at once; the rest queue in Node rather
 *   than taking database connections.
 *
 * In-process only; the BFF runs one container per stack. */
export class SharedQueryCache {
  private readonly entries = new Map<
    string,
    { expiresAt: number; value: Promise<unknown> }
  >();
  private active = 0;
  private readonly waiting: (() => void)[] = [];

  constructor(
    private readonly ttlMs: number,
    private readonly maxConcurrent: number,
    private readonly maxEntries = 200,
    private readonly now: () => number = Date.now,
  ) {}

  get<T>(key: string, compute: () => Promise<T>): Promise<T> {
    const hit = this.entries.get(key);
    if (hit && hit.expiresAt > this.now()) return hit.value as Promise<T>;

    const value = this.limited(compute);
    // Still computing: never expires, so a slow computation is shared rather than started twice.
    const entry = {
      expiresAt: Number.POSITIVE_INFINITY,
      value: value as Promise<unknown>,
    };
    this.entries.set(key, entry);
    value.then(
      () => {
        entry.expiresAt = this.now() + this.ttlMs;
      },
      () => {
        if (this.entries.get(key) === entry) this.entries.delete(key);
      },
    );
    this.prune();
    return value;
  }

  private async limited<T>(compute: () => Promise<T>): Promise<T> {
    while (this.active >= this.maxConcurrent) {
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }
    this.active++;
    try {
      return await compute();
    } finally {
      this.active--;
      this.waiting.shift()?.();
    }
  }

  private prune(): void {
    if (this.entries.size <= this.maxEntries) return;
    const now = this.now();
    for (const [key, entry] of this.entries) {
      if (entry.expiresAt <= now) this.entries.delete(key);
    }
    // Still over: drop the oldest settled entries (Map keeps insertion order).
    for (const [key, entry] of this.entries) {
      if (this.entries.size <= this.maxEntries) break;
      if (entry.expiresAt !== Number.POSITIVE_INFINITY)
        this.entries.delete(key);
    }
  }
}
