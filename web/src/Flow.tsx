import type { Track } from '../../src/types.ts';
import type { TransitionScore } from '../../src/score.ts';
import { keyColor } from './Wheel.tsx';

interface Props {
  tracks: Track[];
  transitions: TransitionScore[];
  activeIndex: number | null;
  onHover: (index: number | null) => void;
}

const W = 640;
const H = 220;
const PAD = { l: 44, r: 16, t: 30, b: 34 };

/** BPM across the set as a line (half-time tracks shown at the tempo they're mixed at), energy as bars. */
export function Flow({ tracks, transitions, activeIndex, onHover }: Props) {
  if (tracks.length === 0) return null;
  // Show each track at the tempo it's actually mixed at, following half/double-time matches.
  const heard: number[] = [];
  tracks.forEach((t, i) => {
    if (i === 0) heard.push(t.bpm);
    else heard.push((heard[i - 1] as number) + (transitions[i - 1] as TransitionScore).tempo.delta);
  });
  const lo = Math.floor(Math.min(...heard) - 2);
  const hi = Math.ceil(Math.max(...heard) + 2);
  const n = tracks.length;
  const x = (i: number) => PAD.l + (n === 1 ? 0.5 : i / (n - 1)) * (W - PAD.l - PAD.r);
  const y = (bpm: number) => PAD.t + (1 - (bpm - lo) / (hi - lo || 1)) * (H - PAD.t - PAD.b);
  const ticks = [lo, Math.round((lo + hi) / 2), hi];
  const barW = Math.max(4, Math.min(18, (W - PAD.l - PAD.r) / n - 4));
  const hasEnergy = tracks.some(t => t.energy !== undefined);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="flow" role="img" aria-label="Tempo and energy across the set">
      {ticks.map(t => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="grid" />
          <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" className="axis">{t}</text>
        </g>
      ))}
      <text x={PAD.l} y={H - 8} className="axis">Opener</text>
      <text x={W - PAD.r} y={H - 8} textAnchor="end" className="axis">Closer</text>
      <text x={PAD.l - 8} y={12} textAnchor="end" className="axis">BPM</text>
      {hasEnergy &&
        tracks.map((t, i) =>
          t.energy === undefined ? null : (
            <rect
              key={`e${t.id}`}
              x={x(i) - barW / 2}
              y={H - PAD.b - (t.energy / 10) * (H - PAD.t - PAD.b) * 0.55}
              width={barW}
              height={(t.energy / 10) * (H - PAD.t - PAD.b) * 0.55}
              rx={2}
              className="energy-bar"
            />
          ),
        )}
      <polyline points={heard.map((b, i) => `${x(i)},${y(b)}`).join(' ')} className="bpm-line" />
      {tracks.map((t, i) => (
        <g key={t.id} onMouseEnter={() => onHover(i)} onMouseLeave={() => onHover(null)} className="flow-pt">
          <rect x={x(i) - 10} y={PAD.t} width={20} height={H - PAD.t - PAD.b} fill="transparent" />
          <circle cx={x(i)} cy={y(heard[i] as number)} r={activeIndex === i ? 7 : 4.5} fill={keyColor(t.key)} stroke="var(--bg)" strokeWidth={1.5} />
          {i > 0 && (transitions[i - 1] as TransitionScore).grade === 'rough' && (
            <text x={(x(i) + x(i - 1)) / 2} y={PAD.t + 10} textAnchor="middle" className="rough-mark">!</text>
          )}
        </g>
      ))}
      {hasEnergy && (
        <text x={W - PAD.r} y={12} textAnchor="end" className="axis">bars = energy (1–10)</text>
      )}
    </svg>
  );
}
