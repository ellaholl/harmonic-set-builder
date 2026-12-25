import { describe, expect, it } from 'vitest';
import { parseKey } from '../src/keys.ts';
import { planSet, scoreSet } from '../src/order.ts';
import { SAMPLE_CRATE } from '../src/sample.ts';
import type { Track } from '../src/types.ts';

const track = (id: string, bpm: number, key: string): Track => ({ id, title: id, artist: 'T', bpm, key: parseKey(key)! });

// Deterministic shuffle so tests don't depend on luck.
function shuffled<T>(items: T[], seed: number): T[] {
  const out = items.slice();
  let s = seed;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

describe('planSet', () => {
  it('keeps every track exactly once', () => {
    const set = planSet(SAMPLE_CRATE);
    expect(set.tracks).toHaveLength(SAMPLE_CRATE.length);
    expect(new Set(set.tracks.map(t => t.id)).size).toBe(SAMPLE_CRATE.length);
    expect(set.transitions).toHaveLength(SAMPLE_CRATE.length - 1);
  });

  it('walks a scrambled run of neighbouring keys back into order', () => {
    const run = ['5A', '6A', '7A', '8A', '9A', '10A', '11A'].map((key, i) => track(key, 120 + i, key));
    const set = planSet(shuffled(run, 7));
    const keys = set.tracks.map(t => t.id);
    expect(set.transitions.every(t => t.harmonic.move === 'adjacent')).toBe(true);
    expect([keys.join(), keys.slice().reverse().join()]).toContain(run.map(t => t.id).join());
  });

  it('beats the crate order by a wide margin', () => {
    for (const seed of [1, 2, 3]) {
      const crate = shuffled(SAMPLE_CRATE, seed);
      expect(planSet(crate).totalCost).toBeLessThan(scoreSet(crate).totalCost * 0.5);
    }
  });

  it('honours a locked opener and closer', () => {
    const set = planSet(SAMPLE_CRATE, { startId: 'sample-11', endId: 'sample-15' });
    expect(set.tracks[0]!.id).toBe('sample-11');
    expect(set.tracks.at(-1)!.id).toBe('sample-15');
  });

  it('rises in tempo overall when asked to build', () => {
    const set = planSet(SAMPLE_CRATE, { shape: 'build' });
    const bpms = set.tracks.map(t => (t.bpm < 90 ? t.bpm * 2 : t.bpm));
    const firstHalf = bpms.slice(0, bpms.length / 2);
    const secondHalf = bpms.slice(bpms.length / 2);
    const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
    expect(avg(secondHalf)).toBeGreaterThan(avg(firstHalf));
  });

  it('handles tiny crates', () => {
    expect(planSet([]).tracks).toEqual([]);
    expect(planSet([track('a', 120, '8A')]).tracks).toHaveLength(1);
  });
});
