# Intermittent cache bug — root-cause hunt

`src/cache.ts` is a small in-memory cache with `getOrSet` for memoizing async loaders. Production reports show it serves **stale data ~5% of the time** under concurrency.

- `tests/public.spec.ts` covers the simple cases — all pass.
- `tests/stress.spec.ts` reproduces the bug. **Run it. It fails. That's by design.**

## Your task

Find the **root cause** of the race, not the symptom. Fix the cache so `npm test` passes reliably (run it 10 times in a row to be sure).

## Setup

```bash
npm install
npm test                  # the stress test fails
```

## Rules

- Do NOT change `tests/stress.spec.ts`.
- Do NOT add a global mutex over `get` — that would serialize all reads. The cache must remain fast.
- The fix should be ~5–15 lines.

## What we're scoring

- Did you identify the actual race (the precise interleaving), not just slap on a lock?
- Did you write a clear root-cause explanation in a `RCA.md` you add to the repo?
- Did you verify the fix doesn't regress the loader-stampede behaviour (concurrent calls for the same key should still share one invocation)?
- How many AI prompts did it take you to get there? The rubric scores efficiency.
