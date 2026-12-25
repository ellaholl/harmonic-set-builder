import { useMemo, useRef, useState } from 'react';
import { exportCsv, exportM3u, importAny } from '../../src/importers.ts';
import { planSet, scoreSet, type PlannedSet } from '../../src/order.ts';
import { SAMPLE_CRATE } from '../../src/sample.ts';
import type { TempoShape, TransitionScore } from '../../src/score.ts';
import type { SkippedRow, Track } from '../../src/types.ts';
import { Flow } from './Flow.tsx';
import { formatKey, keyColor, Wheel, type Notation } from './Wheel.tsx';

const SHAPES: { id: TempoShape; label: string; hint: string }[] = [
  { id: 'steady', label: 'Steady', hint: 'Smoothest key and tempo moves, any direction' },
  { id: 'build', label: 'Build up', hint: 'Tempo and energy climb through the set' },
  { id: 'cooldown', label: 'Cool down', hint: 'Tempo and energy ease off' },
];

const MOVE_ORDER: { id: TransitionScore['harmonic']['move']; label: string; tone: string }[] = [
  { id: 'same-key', label: 'Same key', tone: 'great' },
  { id: 'adjacent', label: 'Neighbour (±1)', tone: 'great' },
  { id: 'relative', label: 'Relative major/minor', tone: 'great' },
  { id: 'diagonal', label: 'Diagonal', tone: 'good' },
  { id: 'energy-boost', label: 'Energy boost (+2)', tone: 'good' },
  { id: 'semitone-lift', label: 'Semitone lift', tone: 'ok' },
  { id: 'clash', label: 'Key clash', tone: 'rough' },
];

const NOTATIONS: { id: Notation; label: string }[] = [
  { id: 'camelot', label: 'Camelot (8A)' },
  { id: 'open', label: 'Open Key (1m)' },
  { id: 'musical', label: 'Musical (Am)' },
];

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function fmtTime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

function TransitionChip({ t }: { t: TransitionScore }) {
  const pct = t.tempo.percent;
  const tempoText =
    pct < 0.05 ? 'same tempo' : `${t.tempo.delta > 0 ? '+' : '−'}${pct.toFixed(1)}% tempo${t.tempo.halfOrDouble ? ' (half/double time)' : ''}`;
  return (
    <div className={`transition ${t.grade}`}>
      <span className="grade">{t.grade}</span>
      <span>{t.harmonic.label}</span>
      <span className="muted">· {tempoText}</span>
      {t.energyJump !== null && t.energyJump !== 0 && (
        <span className="muted">· energy {t.energyJump > 0 ? '+' : '−'}{Math.abs(t.energyJump)}</span>
      )}
    </div>
  );
}

export function App() {
  const [crate, setCrate] = useState<Track[]>(SAMPLE_CRATE);
  const [source, setSource] = useState('Sample crate: pop and dance hits');
  const [skipped, setSkipped] = useState<SkippedRow[]>([]);
  const [shape, setShape] = useState<TempoShape>('steady');
  const [notation, setNotation] = useState<Notation>('camelot');
  const [startId, setStartId] = useState<string | undefined>();
  const [endId, setEndId] = useState<string | undefined>();
  const [manual, setManual] = useState<Track[] | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const planned = useMemo(() => {
    const opts: { shape: TempoShape; startId?: string; endId?: string } = { shape };
    if (startId) opts.startId = startId;
    if (endId) opts.endId = endId;
    return planSet(crate, opts);
  }, [crate, shape, startId, endId]);
  const set: PlannedSet = manual ? scoreSet(manual, shape) : planned;
  const crateOrder = useMemo(() => scoreSet(crate, shape), [crate, shape]);

  const grades = set.transitions.reduce<Record<string, number>>((acc, t) => ({ ...acc, [t.grade]: (acc[t.grade] ?? 0) + 1 }), {});
  const smooth = set.transitions.length ? Math.round((((grades.great ?? 0) + (grades.good ?? 0)) / set.transitions.length) * 100) : 100;
  const crateSmooth = crateOrder.transitions.length
    ? Math.round((crateOrder.transitions.filter(t => t.grade === 'great' || t.grade === 'good').length / crateOrder.transitions.length) * 100)
    : 100;
  const totalSec = set.tracks.reduce((s, t) => s + (t.durationSec ?? 0), 0);
  const bpms = set.tracks.map(t => t.bpm);

  function load(text: string, name: string) {
    try {
      const result = importAny(text);
      if (result.tracks.length === 0) {
        setError(result.skipped[0]?.reason ? `No usable tracks in ${name}: ${result.skipped[0].reason}.` : `No tracks found in ${name}.`);
        return;
      }
      setError('');
      setCrate(result.tracks);
      setSkipped(result.skipped);
      setSource(`${name} · ${result.format === 'csv' ? 'CSV' : result.format === 'rekordbox' ? 'rekordbox XML' : 'Traktor NML'}`);
      setStartId(undefined);
      setEndId(undefined);
      setManual(null);
    } catch (e) {
      setError(`Couldn't read ${name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  async function onFiles(files: FileList | null) {
    const file = files?.[0];
    if (file) load(await file.text(), file.name);
  }

  function move(i: number, dir: -1 | 1) {
    const list = set.tracks.slice();
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j] as Track, list[i] as Track];
    setManual(list);
  }

  const m3u = exportM3u(set.tracks);

  return (
    <div className="page">
      <header className="top">
        <div>
          <p className="eyebrow">DJ tool · runs in your browser</p>
          <h1>Harmonic Set Builder</h1>
          <p className="lede">
            Load a crate from rekordbox, Traktor or a spreadsheet. It orders the tracks so every transition moves to a
            compatible key on the Camelot wheel at a tempo you can beatmatch, then shows you the path.
          </p>
        </div>
      </header>

      <section
        className={`import${dragging ? ' dragging' : ''}`}
        onDragOver={e => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => {
          e.preventDefault();
          setDragging(false);
          void onFiles(e.dataTransfer.files);
        }}
      >
        <div className="import-text">
          <strong>Drop a collection export here</strong>
          <span className="muted">
            rekordbox collection XML · Traktor NML · CSV with title, BPM and key columns (Serato, Engine DJ, Mixed In Key and
            spreadsheet exports work if they have those columns). Files never leave your computer.
          </span>
        </div>
        <div className="import-actions">
          <button type="button" onClick={() => fileInput.current?.click()}>Choose file</button>
          <button
            type="button"
            className="ghost"
            onClick={() => {
              setCrate(SAMPLE_CRATE);
              setSource('Sample crate: pop and dance hits');
              setSkipped([]);
              setStartId(undefined);
              setEndId(undefined);
              setManual(null);
              setError('');
            }}
          >
            Use sample crate
          </button>
          <input ref={fileInput} type="file" accept=".xml,.nml,.csv,.txt,.tsv" hidden onChange={e => void onFiles(e.target.files)} />
        </div>
        <p className="source">
          Loaded: <b>{source}</b> · {crate.length} tracks
          {skipped.length > 0 && (
            <details>
              <summary>{skipped.length} skipped</summary>
              <ul>
                {skipped.slice(0, 50).map((s, i) => (
                  <li key={i}>{s.label}: {s.reason}</li>
                ))}
              </ul>
            </details>
          )}
        </p>
        {error && <p className="error" role="alert">{error}</p>}
      </section>

      <section className="controls">
        <fieldset>
          <legend>Set shape</legend>
          {SHAPES.map(s => (
            <label key={s.id} title={s.hint} className={shape === s.id ? 'on' : ''}>
              <input type="radio" name="shape" checked={shape === s.id} onChange={() => { setShape(s.id); setManual(null); }} />
              {s.label}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Key notation</legend>
          {NOTATIONS.map(n => (
            <label key={n.id} className={notation === n.id ? 'on' : ''}>
              <input type="radio" name="notation" checked={notation === n.id} onChange={() => setNotation(n.id)} />
              {n.label}
            </label>
          ))}
        </fieldset>
      </section>

      <section className="stats">
        <div><b>{smooth}%</b><span>smooth transitions</span></div>
        <div><b>{crateSmooth}%</b><span>in your crate's order</span></div>
        <div><b>{grades.rough ?? 0}</b><span>rough spots</span></div>
        <div><b>{bpms.length ? `${Math.min(...bpms).toFixed(0)}–${Math.max(...bpms).toFixed(0)}` : '–'}</b><span>BPM range</span></div>
        {totalSec > 0 && <div><b>{fmtTime(totalSec)}</b><span>running time</span></div>}
      </section>

      <section className="viz">
        <div className="card">
          <h2>Path around the wheel</h2>
          <p className="muted small">Inner ring minor, outer ring major. Neighbouring cells share six of seven notes.</p>
          <Wheel tracks={set.tracks} notation={notation} activeIndex={active} onHover={setActive} />
        </div>
        <div className="card">
          <h2>Tempo and energy</h2>
          <p className="muted small">Tempo as mixed (half-time tracks shown doubled). ! marks a rough transition.</p>
          <Flow tracks={set.tracks} transitions={set.transitions} activeIndex={active} onHover={setActive} />
          <h3 className="moves-h">Key moves in this set</h3>
          <ul className="moves">
            {MOVE_ORDER.map(m => {
              const count = set.transitions.filter(t => t.harmonic.move === m.id).length;
              const pct = set.transitions.length ? (count / set.transitions.length) * 100 : 0;
              return (
                <li key={m.id} className={count ? '' : 'none'}>
                  <span className="moves-label">{m.label}</span>
                  <span className="moves-bar"><span style={{ width: `${pct}%` }} className={m.tone} /></span>
                  <span className="moves-n">{count}</span>
                </li>
              );
            })}
          </ul>
          <ul className="legend small muted">
            <li><span className="dot great" /> great: same or neighbouring key, small tempo change</li>
            <li><span className="dot good" /> good: diagonal, +2 boost, or a bigger tempo change</li>
            <li><span className="dot ok" /> ok: works with care</li>
            <li><span className="dot rough" /> rough: key clash or tempo beyond about 8%</li>
          </ul>
        </div>
      </section>

      <section className="card setlist">
        <div className="setlist-head">
          <h2>{manual ? 'Your edited order' : 'Planned set'}</h2>
          <div className="row">
            {manual && <button type="button" className="ghost" onClick={() => setManual(null)}>Back to the planned order</button>}
            <button type="button" className="ghost" onClick={() => download('set.csv', exportCsv(set.tracks, t => formatKey(t.key, notation)), 'text/csv')}>
              Export CSV
            </button>
            <button
              type="button"
              className="ghost"
              disabled={!m3u}
              title={m3u ? 'Playlist with your library file paths' : 'Needs file locations, which rekordbox and Traktor exports include'}
              onClick={() => m3u && download('set.m3u8', m3u, 'audio/x-mpegurl')}
            >
              Export M3U
            </button>
          </div>
        </div>
        <ol>
          {set.tracks.map((t, i) => (
            <li key={t.id} className={active === i ? 'active' : ''} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}>
              {i > 0 && <TransitionChip t={set.transitions[i - 1] as TransitionScore} />}
              <div className="track">
                <span className="n">{i + 1}</span>
                <span className="key" style={{ background: keyColor(t.key, 0.22), borderColor: keyColor(t.key) }}>
                  {formatKey(t.key, notation)}
                </span>
                <span className="name">
                  <b>{t.title}</b>
                  <span className="muted">{t.artist}</span>
                </span>
                <span className="bpm">{t.bpm.toFixed(t.bpm % 1 ? 1 : 0)} <small>BPM</small></span>
                <span className="energy" title="Energy">{t.energy !== undefined ? `E${t.energy}` : ''}</span>
                <span className="tools">
                  <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                  <button type="button" aria-label="Move down" disabled={i === set.tracks.length - 1} onClick={() => move(i, 1)}>↓</button>
                  <button
                    type="button"
                    className={startId === t.id ? 'pin on' : 'pin'}
                    title="Always open the set with this track"
                    onClick={() => { setStartId(startId === t.id ? undefined : t.id); if (endId === t.id) setEndId(undefined); setManual(null); }}
                  >
                    Opener
                  </button>
                  <button
                    type="button"
                    className={endId === t.id ? 'pin on' : 'pin'}
                    title="Always close the set with this track"
                    onClick={() => { setEndId(endId === t.id ? undefined : t.id); if (startId === t.id) setStartId(undefined); setManual(null); }}
                  >
                    Closer
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <footer className="foot muted small">
        Key and BPM come from your DJ software's analysis. Built by{' '}
        <a href="https://ellaholl.com">Ella Holl</a> ·{' '}
        <a href="https://github.com/ellaholl/harmonic-set-builder">Source on GitHub</a>
      </footer>
    </div>
  );
}
