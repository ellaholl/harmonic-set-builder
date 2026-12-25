import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { exportCsv, exportM3u, importAny, parseCsv } from '../src/importers.ts';
import { formatCamelot } from '../src/keys.ts';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

describe('rekordbox XML', () => {
  const result = importAny(fixture('rekordbox.xml'));

  it('is detected from its contents', () => expect(result.format).toBe('rekordbox'));

  it('reads tracks with keys in any notation', () => {
    expect(result.tracks.map(t => [t.title, formatCamelot(t.key), t.bpm])).toEqual([
      ['Low Tide Lanterns', '8A', 118],
      ['Glass Elevator', '9A', 120],
      ['Velvet Static', '9B', 122],
    ]);
    expect(result.tracks[2]!.artist).toBe('Kito & Rhee');
    expect(result.tracks[0]!.durationSec).toBe(312);
  });

  it('reports the track it had to skip', () => {
    expect(result.skipped).toEqual([{ label: 'Unanalyzed – No Key Yet', reason: 'No key' }]);
  });

  it('exports an M3U playlist with decoded file paths', () => {
    const m3u = exportM3u(result.tracks)!;
    expect(m3u).toContain('#EXTINF:312,Marisol Vega - Low Tide Lanterns');
    expect(m3u).toContain('/Users/dj/Music/Low Tide Lanterns.mp3');
  });
});

describe('Traktor NML', () => {
  const result = importAny(fixture('traktor.nml'));

  it('is detected and prefers the numeric key value', () => {
    expect(result.format).toBe('traktor');
    expect(result.tracks.map(t => [t.title, formatCamelot(t.key), t.bpm])).toEqual([
      ['Copper Wire', '1A', 126],
      ['Rooftop Signal', '2A', 127],
    ]);
    expect(result.tracks[0]!.location).toBe('Macintosh HD/Users/dj/Music/Copper Wire.mp3');
  });

  it('skips entries without analysis', () => {
    expect(result.skipped).toEqual([{ label: 'Nobody – Mystery Edit', reason: 'No BPM' }]);
  });
});

describe('CSV', () => {
  const result = importAny(fixture('crate.csv'));

  it('maps columns by header name and keeps quoted commas', () => {
    expect(result.format).toBe('csv');
    expect(result.tracks.map(t => [t.title, formatCamelot(t.key), t.energy, t.durationSec])).toEqual([
      ['Orchid Hours', '7A', 4, 312],
      ['Rooftop Signal, Extended', '12A', 8, 400],
      ['Slow Burn Disco', '6A', 3, 298],
    ]);
  });

  it('explains every row it skipped', () => {
    expect(result.skipped).toEqual([
      { label: 'Somebody – Broken Row', reason: 'No BPM' },
      { label: 'Somebody – Odd Key', reason: 'Unrecognized key “H minor”' },
    ]);
  });

  it('detects semicolons and tabs', () => {
    expect(parseCsv('a;b\n1;2')).toEqual([['a', 'b'], ['1', '2']]);
    expect(parseCsv('a\tb\r\n1\t2\r\n')).toEqual([['a', 'b'], ['1', '2']]);
  });

  it('asks for BPM and key columns when they are missing', () => {
    const r = importAny('Title,Artist\nA,B\n');
    expect(r.tracks).toEqual([]);
    expect(r.skipped[0]!.reason).toMatch(/BPM column and a key column/);
  });

  it('round-trips through its own export', () => {
    const csv = exportCsv(result.tracks, t => formatCamelot(t.key));
    const again = importAny(csv);
    expect(again.tracks.map(t => t.title)).toEqual(result.tracks.map(t => t.title));
  });
});
