import { Cache } from '../src/cache';

describe('Cache — basic', () => {
  it('caches a value', async () => {
    const c = new Cache<number>(1000);
    let calls = 0;
    const v1 = await c.getOrSet('k', async () => { calls++; return 42; });
    const v2 = await c.getOrSet('k', async () => { calls++; return 99; });
    expect(v1).toBe(42);
    expect(v2).toBe(42);
    expect(calls).toBe(1);
  });

  it('expires after TTL', async () => {
    const c = new Cache<number>(10);
    await c.getOrSet('k', async () => 1);
    await new Promise((r) => setTimeout(r, 20));
    const v = await c.getOrSet('k', async () => 2);
    expect(v).toBe(2);
  });

  it('returns undefined from get() when miss', () => {
    const c = new Cache<number>(1000);
    expect(c.get('missing')).toBeUndefined();
  });
});
