// How well one track mixes into the next: key compatibility plus tempo.

import { type CamelotKey, sameKey } from './keys.ts';
import type { Track } from './types.ts';

export type HarmonicMove =
  | 'same-key'
  | 'adjacent'
  | 'relative'
  | 'diagonal'
  | 'energy-boost'
  | 'semitone-lift'
  | 'clash';

export interface HarmonicResult {
  move: HarmonicMove;
  /** 0 = perfect. */
  cost: number;
  /** Plain-language label for the UI. */
  label: string;
}

/** Steps clockwise from a to b around the 12-hour wheel, as -5..+6. */
export function wheelSteps(a: CamelotKey, b: CamelotKey): number {
  let d = (b.number - a.number + 12) % 12;
  if (d > 6) d -= 12;
  return d;
}

export function harmonic(a: CamelotKey, b: CamelotKey): HarmonicResult {
  if (sameKey(a, b)) return { move: 'same-key', cost: 0, label: 'Same key' };
  const steps = wheelSteps(a, b);
  const sameRing = a.ring === b.ring;

  if (sameRing && Math.abs(steps) === 1) {
    return { move: 'adjacent', cost: 1, label: steps > 0 ? 'Up a fifth (+1)' : 'Down a fifth (−1)' };
  }
  if (!sameRing && steps === 0) {
    return { move: 'relative', cost: 1, label: b.ring === 'B' ? 'Relative major' : 'Relative minor' };
  }
  // Minor up one into major, or major down one into minor: shares six notes.
  if (!sameRing && ((a.ring === 'A' && steps === 1) || (a.ring === 'B' && steps === -1))) {
    return { move: 'diagonal', cost: 2, label: 'Diagonal mix' };
  }
  if (sameRing && steps === 2) {
    return { move: 'energy-boost', cost: 2.5, label: 'Energy boost (+2)' };
  }
  // Up one semitone is +7 on the wheel, which wraps to −5.
  if (sameRing && steps === -5) {
    return { move: 'semitone-lift', cost: 3, label: 'Semitone lift' };
  }
  const distance = Math.abs(steps) + (sameRing ? 0 : 1);
  return { move: 'clash', cost: 5 + distance, label: 'Key clash' };
}

export interface TempoResult {
  /** Percent change needed to beatmatch, after allowing half and double time. */
  percent: number;
  /** Signed BPM change as heard, using the matched tempo. */
  delta: number;
  halfOrDouble: boolean;
  cost: number;
}

/** DJ decks usually allow about ±6–8 % before the sound changes noticeably. */
export const COMFORT_PERCENT = 6;

export function tempo(aBpm: number, bBpm: number): TempoResult {
  const options = [
    { ratio: bBpm / aBpm, halfOrDouble: false },
    { ratio: (bBpm * 2) / aBpm, halfOrDouble: true },
    { ratio: bBpm / (aBpm * 2), halfOrDouble: true },
  ];
  let best = options[0] as (typeof options)[number];
  for (const o of options) if (Math.abs(o.ratio - 1) < Math.abs(best.ratio - 1)) best = o;
  const percent = Math.abs(best.ratio - 1) * 100;
  const delta = aBpm * best.ratio - aBpm;
  let cost: number;
  if (percent <= 2) cost = percent * 0.25;
  else if (percent <= COMFORT_PERCENT) cost = 0.5 + (percent - 2) * 0.5;
  else cost = 2.5 + (percent - COMFORT_PERCENT) * 1.5;
  if (best.halfOrDouble) cost += 0.5;
  return { percent, delta, halfOrDouble: best.halfOrDouble, cost };
}

export type TempoShape = 'steady' | 'build' | 'cooldown';

export interface TransitionScore {
  harmonic: HarmonicResult;
  tempo: TempoResult;
  energyJump: number | null;
  cost: number;
  grade: 'great' | 'good' | 'ok' | 'rough';
}

export function transition(a: Track, b: Track, shape: TempoShape = 'steady'): TransitionScore {
  const h = harmonic(a.key, b.key);
  const t = tempo(a.bpm, b.bpm);
  let cost = h.cost * 1.2 + t.cost;

  // Shape the set: penalize going the wrong way, more for bigger moves.
  if (shape === 'build' && t.delta < -0.5) cost += 1 + Math.abs(t.delta) * 0.3;
  if (shape === 'cooldown' && t.delta > 0.5) cost += 1 + Math.abs(t.delta) * 0.3;

  let energyJump: number | null = null;
  if (a.energy !== undefined && b.energy !== undefined) {
    energyJump = b.energy - a.energy;
    if (Math.abs(energyJump) > 2) cost += (Math.abs(energyJump) - 2) * 0.75;
    if (shape === 'build' && energyJump < 0) cost += 0.5 * -energyJump;
    if (shape === 'cooldown' && energyJump > 0) cost += 0.5 * energyJump;
  }

  const grade =
    h.move === 'clash' || t.percent > COMFORT_PERCENT + 2
      ? 'rough'
      : cost <= 1.5
        ? 'great'
        : cost <= 3
          ? 'good'
          : 'ok';
  return { harmonic: h, tempo: t, energyJump, cost, grade };
}
