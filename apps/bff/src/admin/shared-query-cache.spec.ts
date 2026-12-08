import { SharedQueryCache } from './shared-query-cache';

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const flush = () => new Promise((r) => setImmediate(r));

describe('SharedQueryCache', () => {
  it('shares one in-flight computation between identical keys', async () => {
    const cache = new SharedQueryCache(60_000, 2);
    const d = deferred<number>();
    const compute = jest.fn(() => d.promise);
    const a = cache.get('k', compute);
    const b = cache.get('k', compute);
    d.resolve(7);
    await expect(Promise.all([a, b])).resolves.toEqual([7, 7]);
    expect(compute).toHaveBeenCalledTimes(1);
  });

  it('reuses a result until the TTL passes, then recomputes', async () => {
    let now = 1_000;
    const cache = new SharedQueryCache(60_000, 2, 200, () => now);
    const compute = jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2);
    await expect(cache.get('k', compute)).resolves.toBe(1);
    now += 59_000;
    await expect(cache.get('k', compute)).resolves.toBe(1);
    now += 2_000;
    await expect(cache.get('k', compute)).resolves.toBe(2);
    expect(compute).toHaveBeenCalledTimes(2);
  });

  it('never caches a failure', async () => {
    const cache = new SharedQueryCache(60_000, 2);
    const compute = jest
      .fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(3);
    await expect(cache.get('k', compute)).rejects.toThrow('boom');
    await expect(cache.get('k', compute)).resolves.toBe(3);
  });

  it('runs at most maxConcurrent computations at once', async () => {
    const cache = new SharedQueryCache(60_000, 1);
    const first = deferred<string>();
    const second = jest.fn().mockResolvedValue('b');
    const a = cache.get('a', () => first.promise);
    const b = cache.get('b', second);
    await flush();
    expect(second).not.toHaveBeenCalled();
    first.resolve('a');
    await expect(Promise.all([a, b])).resolves.toEqual(['a', 'b']);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('keeps no more than maxEntries settled results', async () => {
    const cache = new SharedQueryCache(60_000, 4, 2);
    for (const key of ['a', 'b', 'c']) await cache.get(key, () => Promise.resolve(key));
    const recompute = jest.fn().mockResolvedValue('a2');
    await expect(cache.get('a', recompute)).resolves.toBe('a2');
    expect(recompute).toHaveBeenCalledTimes(1);
  });
});
