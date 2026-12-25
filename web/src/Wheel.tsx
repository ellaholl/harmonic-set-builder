import { formatCamelot, formatMusical, formatOpenKey, type CamelotKey } from '../../src/keys.ts';
import type { Track } from '../../src/types.ts';

export type Notation = 'camelot' | 'open' | 'musical';

export function formatKey(key: CamelotKey, notation: Notation): string {
  if (notation === 'open') return formatOpenKey(key);
  if (notation === 'musical') return formatMusical(key);
  return formatCamelot(key);
}

/** The colour DJ tools use for each wheel position: a full turn of hue around the clock. */
export function keyColor(key: CamelotKey, alpha = 1): string {
  const hue = (165 + (key.number - 1) * 30) % 360;
  const light = key.ring === 'B' ? 66 : 56;
  return `hsla(${hue} 78% ${light}% / ${alpha})`;
}

const SIZE = 480;
const C = SIZE / 2;
const OUTER = 200; // major ring, outside
const MID = 138; // boundary between rings
const INNER = 76; // minor ring, inside

function polar(r: number, angleDeg: number): [number, number] {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
}

function segment(r0: number, r1: number, start: number, end: number): string {
  const [x0, y0] = polar(r1, start);
  const [x1, y1] = polar(r1, end);
  const [x2, y2] = polar(r0, end);
  const [x3, y3] = polar(r0, start);
  return `M${x0} ${y0} A${r1} ${r1} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`;
}

/** Centre of a key's cell, nudged so several tracks in one key don't stack exactly. */
function cellPoint(key: CamelotKey, offset = 0): [number, number] {
  const angle = (key.number - 1) * 30 + offset * 7;
  const r = key.ring === 'B' ? (OUTER + MID) / 2 + 4 : (MID + INNER) / 2 + 8;
  return polar(r, angle);
}

interface Props {
  tracks: Track[];
  notation: Notation;
  activeIndex: number | null;
  onHover: (index: number | null) => void;
}

export function Wheel({ tracks, notation, activeIndex, onHover }: Props) {
  const counts = new Map<string, number>();
  const points = tracks.map(t => {
    const id = formatCamelot(t.key);
    const seen = counts.get(id) ?? 0;
    counts.set(id, seen + 1);
    return cellPoint(t.key, seen === 0 ? 0 : seen % 2 ? -Math.ceil(seen / 2) : Math.ceil(seen / 2));
  });
  const used = new Set(tracks.map(t => formatCamelot(t.key)));
  const path = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');

  const cells = [];
  for (let n = 1; n <= 12; n++) {
    for (const ring of ['B', 'A'] as const) {
      const key = { number: n, ring };
      const start = (n - 1) * 30 - 15 + 1;
      const end = (n - 1) * 30 + 15 - 1;
      const [r0, r1] = ring === 'B' ? [MID + 1, OUTER] : [INNER, MID - 1];
      const on = used.has(formatCamelot(key));
      const [lx, ly] = polar(ring === 'B' ? OUTER + 16 : INNER + 13, (n - 1) * 30);
      cells.push(
        <g key={`${n}${ring}`}>
          <path d={segment(r0, r1, start, end)} fill={keyColor(key, on ? 0.32 : 0.08)} stroke={keyColor(key, on ? 0.9 : 0.25)} strokeWidth={1} />
          <text x={lx} y={ly + 4} textAnchor="middle" className="wheel-label" fill={on ? 'var(--ink)' : 'var(--muted)'}>
            {formatKey(key, notation)}
          </text>
        </g>,
      );
    }
  }

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="wheel" role="img" aria-label="Camelot wheel with the set's path through the keys">
      <defs>
        <marker id="wheel-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="var(--ink)" />
        </marker>
      </defs>
      {cells}
      {tracks.length > 1 && <path d={path} fill="none" className="wheel-path" />}
      <circle cx={C} cy={C} r={INNER - 18} fill="var(--panel)" stroke="var(--line)" />
      <text x={C} y={C - 2} textAnchor="middle" className="wheel-centre">{tracks.length}</text>
      <text x={C} y={C + 16} textAnchor="middle" className="wheel-centre-sub">tracks</text>
      {points.map(([x, y], i) => (
        <g
          key={(tracks[i] as Track).id}
          className={`wheel-dot${activeIndex === i ? ' active' : ''}${i === 0 ? ' first' : ''}`}
          onMouseEnter={() => onHover(i)}
          onMouseLeave={() => onHover(null)}
        >
          <circle cx={x} cy={y} r={activeIndex === i ? 11 : 8} fill={keyColor((tracks[i] as Track).key)} stroke="var(--bg)" strokeWidth={2} />
          <text x={x} y={y + 3.5} textAnchor="middle" className="wheel-dot-n">{i + 1}</text>
        </g>
      ))}
    </svg>
  );
}
