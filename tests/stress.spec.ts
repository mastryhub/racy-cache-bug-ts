// Stress test that reproduces the production bug.
// Run a high-concurrency mix of getOrSet calls + clear-on-expiry races
// and assert no caller ever sees a stale value from a previous loader.

import { Cache } from '../src/cache';

describe('Cache — stress', () => {
  it('never returns a stale value across concurrent invocations', async () => {
    const ITERATIONS = 200;
    const CONCURRENCY = 50;
    let staleSightings = 0;

    for (let iter = 0; iter < ITERATIONS; iter++) {
      const c = new Cache<number>(5); // very short TTL on purpose
      let loaderVersion = 0;

      const loader = async () => {
        loaderVersion++;
        const v = loaderVersion;
        // simulate work — gives the scheduler room to interleave
        await new Promise((r) => setTimeout(r, 1));
        return v;
      };

      // Fire CONCURRENCY callers in parallel, then immediately expire
      // and fire another wave. The bug appears when the second wave
      // sometimes receives a value from the FIRST wave's loader.
      const wave1 = await Promise.all(
        Array.from({ length: CONCURRENCY }, () => c.getOrSet('k', loader)),
      );
      await new Promise((r) => setTimeout(r, 8)); // expire
      const wave2 = await Promise.all(
        Array.from({ length: CONCURRENCY }, () => c.getOrSet('k', loader)),
      );

      const wave1Max = Math.max(...wave1);
      const wave2Min = Math.min(...wave2);
      // Every wave-2 value must be strictly greater than every wave-1
      // value (loader is monotonically increasing). If we see overlap,
      // the cache served stale data.
      if (wave2Min <= wave1Max) {
        staleSightings++;
      }
    }

    // We expect ZERO stale sightings. The current implementation hits
    // some non-zero percentage. Fix the cache, not the test.
    expect(staleSightings).toBe(0);
  });
});
