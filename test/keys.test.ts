import { describe, expect, it } from 'vitest';
import {
  camelotFromTraktorValue,
  formatCamelot,
  formatMusical,
  formatOpenKey,
  parseKey,
} from '../src/keys.ts';

const camelot = (s: string) => {
  const k = parseKey(s);
  return k ? formatCamelot(k) : null;
};

describe('parseKey', () => {
  it('reads Camelot notation, with or without a leading zero', () => {
    expect(camelot('8A')).toBe('8A');
    expect(camelot('08b')).toBe('8B');
    expect(camelot('12A')).toBe('12A');
  });

  it('reads Open Key notation', () => {
    expect(camelot('1m')).toBe('8A'); // A minor
    expect(camelot('1d')).toBe('8B'); // C major
    expect(camelot('6m')).toBe('1A'); // A♭ minor
  });

  it('reads musical names in the spellings DJ tools print', () => {
    const cases: [string, string][] = [
      ['Am', '8A'],
      ['A minor', '8A'],
      ['C', '8B'],
      ['Cmaj', '8B'],
      ['F#m', '11A'],
      ['F♯m', '11A'],
      ['Gbm', '11A'],
      ['Bbmaj', '6B'],
      ['B♭', '6B'],
      ['Ebm', '2A'],
      ['C# min', '12A'],
      ['Db', '3B'],
      ['E', '12B'],
      ['Bm', '10A'],
    ];
    for (const [input, want] of cases) expect(camelot(input), input).toBe(want);
  });

  it('returns null instead of guessing', () => {
    for (const bad of ['', '   ', 'H minor', '13A', '0B', 'Amixolydian', 'unknown']) {
      expect(parseKey(bad), bad).toBeNull();
    }
    expect(parseKey(null)).toBeNull();
  });
});

describe('formatting', () => {
  it('round-trips every key through all three notations', () => {
    for (let n = 1; n <= 12; n++) {
      for (const ring of ['A', 'B'] as const) {
        const key = { number: n, ring };
        expect(parseKey(formatCamelot(key))).toEqual(key);
        expect(parseKey(formatOpenKey(key))).toEqual(key);
        expect(parseKey(formatMusical(key))).toEqual(key);
      }
    }
  });
});

describe('Traktor key values', () => {
  it('maps 0-11 to major and 12-23 to minor', () => {
    expect(formatCamelot(camelotFromTraktorValue(0)!)).toBe('8B'); // C
    expect(formatCamelot(camelotFromTraktorValue(21)!)).toBe('8A'); // Am
    expect(formatCamelot(camelotFromTraktorValue(20)!)).toBe('1A'); // G♯m
    expect(camelotFromTraktorValue(24)).toBeNull();
  });
});
