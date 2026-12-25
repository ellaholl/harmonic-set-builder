// Orders a crate into a set: an open path through every track that keeps each
// transition as smooth as possible. It's a small travelling-salesman problem, so it
// uses greedy starts plus 2-opt and move-one improvements: fast, and near-optimal for
// crates of a few hundred tracks.

import { type TempoShape, type TransitionScore, transition } from './score.ts';
import type { Track } from './types.ts';

export interface OrderOptions {
  shape?: TempoShape;
  /** Track that must open the set. */
  startId?: string;
  /** Track that must close the set. */
  endId?: string;
}

export interface PlannedSet {
  tracks: Track[];
  transitions: TransitionScore[];
  totalCost: number;
}

type Matrix = number[][];

function costMatrix(tracks: Track[], shape: TempoShape): Matrix {
  return tracks.map(a => tracks.map(b => (a === b ? 0 : transition(a, b, shape).cost)));
}

function pathCost(path: number[], m: Matrix): number {
  let c = 0;
  for (let i = 0; i + 1 < path.length; i++) c += (m[path[i] as number] as number[])[path[i + 1] as number] as number;
  return c;
}

function greedy(start: number, n: number, m: Matrix, end: number | null): number[] {
  const used = new Array<boolean>(n).fill(false);
  const path = [start];
  used[start] = true;
  if (end !== null) used[end] = true;
  while (path.length < n - (end !== null && end !== start ? 1 : 0)) {
    const last = path.at(-1) as number;
    let best = -1;
    let bestCost = Infinity;
    for (let j = 0; j < n; j++) {
      if (used[j]) continue;
      const c = (m[last] as number[])[j] as number;
      if (c < bestCost) {
        bestCost = c;
        best = j;
      }
    }
    if (best < 0) break;
    used[best] = true;
    path.push(best);
  }
  if (end !== null && end !== start) path.push(end);
  return path;
}

/** Improves a path in place with segment reversals and single-track moves. */
function improve(path: number[], m: Matrix, fixStart: boolean, fixEnd: boolean): number[] {
  let best = path.slice();
  let bestCost = pathCost(best, m);
  const lo = fixStart ? 1 : 0;
  const hi = best.length - (fixEnd ? 1 : 0);
  let improved = true;
  let rounds = 0;
  while (improved && rounds < 50) {
    improved = false;
    rounds++;
    // 2-opt: reverse best[i..k]. Costs are direction-dependent, so re-score the whole path.
    for (let i = lo; i < hi - 1; i++) {
      for (let k = i + 1; k < hi; k++) {
        const cand = best.slice(0, i).concat(best.slice(i, k + 1).reverse(), best.slice(k + 1));
        const c = pathCost(cand, m);
        if (c + 1e-9 < bestCost) {
          best = cand;
          bestCost = c;
          improved = true;
        }
      }
    }
    // Or-opt: lift one track and drop it elsewhere.
    for (let i = lo; i < hi; i++) {
      for (let j = lo; j < hi; j++) {
        if (i === j) continue;
        const cand = best.slice();
        const [moved] = cand.splice(i, 1);
        cand.splice(j, 0, moved as number);
        const c = pathCost(cand, m);
        if (c + 1e-9 < bestCost) {
          best = cand;
          bestCost = c;
          improved = true;
        }
      }
    }
  }
  return best;
}

export function scoreSet(tracks: Track[], shape: TempoShape = 'steady'): PlannedSet {
  const transitions: TransitionScore[] = [];
  for (let i = 0; i + 1 < tracks.length; i++) {
    transitions.push(transition(tracks[i] as Track, tracks[i + 1] as Track, shape));
  }
  return { tracks, transitions, totalCost: transitions.reduce((s, t) => s + t.cost, 0) };
}

export function planSet(tracks: Track[], options: OrderOptions = {}): PlannedSet {
  const shape = options.shape ?? 'steady';
  const n = tracks.length;
  if (n <= 2) return scoreSet(tracks.slice(), shape);

  const m = costMatrix(tracks, shape);
  const startIdx = options.startId ? tracks.findIndex(t => t.id === options.startId) : -1;
  const endIdx = options.endId ? tracks.findIndex(t => t.id === options.endId) : -1;
  const end = endIdx >= 0 && endIdx !== startIdx ? endIdx : null;

  const starts =
    startIdx >= 0 ? [startIdx] : Array.from({ length: n }, (_, i) => i).filter(i => i !== end);
  // Greedy from every start is cheap; only the best few get the slower improvement pass.
  const candidates = starts
    .map(s => greedy(s, n, m, end))
    .sort((a, b) => pathCost(a, m) - pathCost(b, m))
    .slice(0, n > 150 ? 1 : 4);

  let best: number[] | null = null;
  let bestCost = Infinity;
  for (const c of candidates) {
    const p = n > 300 ? c : improve(c, m, startIdx >= 0, end !== null);
    const cost = pathCost(p, m);
    if (cost < bestCost) {
      best = p;
      bestCost = cost;
    }
  }
  return scoreSet((best as number[]).map(i => tracks[i] as Track), shape);
}
