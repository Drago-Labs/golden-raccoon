/**
 * Bounded execution for the reads of a comparison.
 *
 * `runBounded` keeps at most `limit` reads in flight and returns results in
 * task order, whatever order they finish in. `settle` turns a read into a
 * value that cannot reject and cannot outlive its timeout, which is what keeps
 * a failing side from taking the other side down with it.
 */
export async function runBounded<T>(tasks: ReadonlyArray<() => Promise<T>>, limit: number): Promise<T[]> {
  const results = new Array<T>(tasks.length);
  let next = 0;

  async function worker(): Promise<void> {
    while (next < tasks.length) {
      const index = next;

      next += 1;
      results[index] = await tasks[index]();
    }
  }

  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, tasks.length)) }, () => worker()));

  return results;
}

export type Settled<T> = { ok: true; value: T } | { ok: false; timedOut: boolean; error: unknown };

export async function settle<T>(read: () => Promise<T>, timeoutMs: number): Promise<Settled<T>> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<Settled<T>>((resolve) => {
    timer = setTimeout(() => resolve({ ok: false, timedOut: true, error: null }), timeoutMs);
  });

  try {
    return await Promise.race([
      // `Promise.resolve().then` also catches a read that throws synchronously.
      Promise.resolve()
        .then(read)
        .then(
          (value): Settled<T> => ({ ok: true, value }),
          (error): Settled<T> => ({ ok: false, timedOut: false, error }),
        ),
      timeout,
    ]);
  } finally {
    clearTimeout(timer);
  }
}
