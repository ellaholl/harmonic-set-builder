import { describe, expect, it } from 'vitest';
import { parseKey } from '../src/keys.ts';
import { harmonic, tempo, transition, wheelSteps } from '../src/score.ts';
import type { Track } from '../src/types.ts';

const k = (s: string) => parseKey(s)!;
const track = (id: string, bpm: number, key: string, energy?: number): Track => ({
  id,
  title: id,
  artist: 'Test',
  bpm,
  key: k(key),
  ...(energy !== undefined ? { energy } : {}),
});

describe('harmonic moves', () => {
  it('names each standard Camelot move', () => {
    expect(harmonic(k('8A'), k('8A')).move).toBe('same-key');
    expect(harmonic(k('8A'), k('9A')).move).toBe('adjacent');
    expect(harmonic(k('8A'), k('7A')).move).toBe('adjacent');
    expect(harmonic(k('12A'), k('1A')).move).toBe('adjacent'); // wraps around
    expect(harmonic(k('8A'), k('8B')).move).toBe('relative');
    expect(harmonic(k('8A'), k('9B')).move).toBe('diagonal');
    expect(harmonic(k('8B'), k('7A')).move).toBe('diagonal');
    expect(harmonic(k('8A'), k('10A')).move).toBe('energy-boost');
    expect(harmonic(k('8B'), k('3B')).move).toBe('semitone-lift'); // C to D♭
    expect(harmonic(k('8A'), k('2B')).move).toBe('clash');
  });

  it('ranks smoother moves as cheaper', () => {
    const order = ['8A', '9A', '9B', '10A', '3A', '2B'].map(s => harmonic(k('8A'), k(s)).cost);
    for (let i = 1; i < order.length; i++) expect(order[i]!).toBeGreaterThanOrEqual(order[i - 1]!);
  });

  it('measures steps the short way round', () => {
    expect(wheelSteps(k('11A'), k('2A'))).toBe(3);
    expect(wheelSteps(k('2A'), k('11A'))).toBe(-3);
  });
});

describe('tempo', () => {
  it('treats small BPM changes as nearly free', () => {
    expect(tempo(124, 125).percent).toBeCloseTo(0.806, 2);
    expect(tempo(124, 125).cost).toBeLessThan(0.5);
  });

  it('beatmatches half and double time', () => {
    const t = tempo(128, 64);
    expect(t.halfOrDouble).toBe(true);
    expect(t.percent).toBeCloseTo(0, 5);
  });

  it('gets expensive past the comfortable pitch range', () => {
    expect(tempo(120, 130).cost).toBeGreaterThan(tempo(120, 126).cost + 1);
  });
});

describe('transition', () => {
  it('grades a same-key, same-tempo blend as great and a clash as rough', () => {
    expect(transition(track('a', 124, '8A'), track('b', 124, '8A')).grade).toBe('great');
    expect(transition(track('a', 124, '8A'), track('b', 124, '2B')).grade).toBe('rough');
  });

  it('penalizes dropping tempo when building', () => {
    const a = track('a', 126, '8A');
    const down = track('b', 122, '8A');
    expect(transition(a, down, 'build').cost).toBeGreaterThan(transition(a, down, 'steady').cost);
    expect(transition(a, down, 'cooldown').cost).toBe(transition(a, down, 'steady').cost);
  });

  it('penalizes big energy jumps', () => {
    const calm = transition(track('a', 124, '8A', 4), track('b', 124, '8A', 5)).cost;
    const jump = transition(track('a', 124, '8A', 2), track('b', 124, '8A', 9)).cost;
    expect(jump).toBeGreaterThan(calm);
  });
});
