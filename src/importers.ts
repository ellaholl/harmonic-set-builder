// Turns exports from DJ software into tracks: rekordbox collection XML, Traktor NML,
// and any CSV with title, BPM and key columns. Everything runs locally; nothing is uploaded.

import { XMLParser } from 'fast-xml-parser';
import { camelotFromTraktorValue, parseKey } from './keys.ts';
import type { ImportResult, SkippedRow, Track } from './types.ts';

type Attrs = Record<string, unknown>;

const xml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  parseAttributeValue: false,
  isArray: name => name === 'TRACK' || name === 'ENTRY',
});

function str(v: unknown): string {
  return v === undefined || v === null ? '' : String(v).trim();
}

function num(v: unknown): number | undefined {
  const n = Number(str(v).replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function label(title: string, artist: string): string {
  return [artist, title].filter(Boolean).join(' – ') || '(untitled)';
}

/** Builds a track or explains why it can't. */
function makeTrack(
  id: string,
  fields: { title: string; artist: string; bpm?: number | undefined; key: string | number | null; energy?: number | undefined; durationSec?: number | undefined; location?: string | undefined },
  skipped: SkippedRow[],
  keyOverride?: ReturnType<typeof parseKey>,
): Track | null {
  const name = label(fields.title, fields.artist);
  const key = keyOverride ?? parseKey(fields.key);
  if (!fields.bpm) {
    skipped.push({ label: name, reason: 'No BPM' });
    return null;
  }
  if (!key) {
    skipped.push({ label: name, reason: fields.key ? `Unrecognized key “${fields.key}”` : 'No key' });
    return null;
  }
  const track: Track = { id, title: fields.title || '(untitled)', artist: fields.artist, bpm: fields.bpm, key };
  if (fields.energy !== undefined && fields.energy >= 1 && fields.energy <= 10) track.energy = fields.energy;
  if (fields.durationSec !== undefined) track.durationSec = fields.durationSec;
  if (fields.location) track.location = fields.location;
  return track;
}

export function importRekordbox(text: string): ImportResult {
  const doc = xml.parse(text) as { DJ_PLAYLISTS?: { COLLECTION?: { TRACK?: Attrs[] } } };
  const rows = doc.DJ_PLAYLISTS?.COLLECTION?.TRACK ?? [];
  const skipped: SkippedRow[] = [];
  const tracks: Track[] = [];
  rows.forEach((r, i) => {
    const t = makeTrack(
      `rb-${str(r.TrackID) || i}`,
      {
        title: str(r.Name),
        artist: str(r.Artist),
        bpm: num(r.AverageBpm),
        key: str(r.Tonality),
        durationSec: num(r.TotalTime),
        location: str(r.Location) || undefined,
      },
      skipped,
    );
    if (t) tracks.push(t);
  });
  return { format: 'rekordbox', tracks, skipped };
}

export function importTraktor(text: string): ImportResult {
  const doc = xml.parse(text) as { NML?: { COLLECTION?: { ENTRY?: Attrs[] } } };
  const rows = doc.NML?.COLLECTION?.ENTRY ?? [];
  const skipped: SkippedRow[] = [];
  const tracks: Track[] = [];
  rows.forEach((r, i) => {
    const info = (r.INFO ?? {}) as Attrs;
    const tempoEl = (r.TEMPO ?? {}) as Attrs;
    const musical = (r.MUSICAL_KEY ?? {}) as Attrs;
    const loc = (r.LOCATION ?? {}) as Attrs;
    const fromValue = str(musical.VALUE) ? camelotFromTraktorValue(Number(musical.VALUE)) : null;
    const location = loc.FILE ? `${str(loc.VOLUME)}${str(loc.DIR).replace(/\/:/g, '/')}${str(loc.FILE)}` : undefined;
    const t = makeTrack(
      `tk-${i}`,
      {
        title: str(r.TITLE),
        artist: str(r.ARTIST),
        bpm: num(tempoEl.BPM),
        key: str(info.KEY) || (str(musical.VALUE) ? `Traktor key ${str(musical.VALUE)}` : null),
        durationSec: num(info.PLAYTIME),
        location,
      },
      skipped,
      fromValue ?? undefined,
    );
    if (t) tracks.push(t);
  });
  return { format: 'traktor', tracks, skipped };
}

/** Splits CSV text into rows, honouring quotes. Detects comma, semicolon or tab. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? '';
  const counts = [',', ';', '\t'].map(d => [d, firstLine.split(d).length] as const);
  const delimiter = counts.sort((a, b) => b[1] - a[1])[0]?.[0] ?? ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i] as string;
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}

const COLUMN_PATTERNS: Record<string, RegExp> = {
  title: /^(track\s*)?(title|name|song|track)$/i,
  artist: /^artists?$/i,
  bpm: /^(bpm|tempo|average\s*bpm)$/i,
  key: /^(key|camelot|initial\s*key|tonality|musical\s*key|key\s*result)$/i,
  energy: /^energy$/i,
  duration: /^(time|duration|length|total\s*time)$/i,
  location: /^(location|path|file|file\s*path)$/i,
};

function parseDuration(v: string): number | undefined {
  const t = v.trim();
  const mmss = /^(\d+):(\d{1,2})(?::(\d{1,2}))?$/.exec(t);
  if (mmss) {
    const parts = [mmss[1], mmss[2], mmss[3]].filter((x): x is string => x !== undefined).map(Number);
    return parts.reduce((s, p) => s * 60 + p, 0);
  }
  return num(t);
}

export function importCsv(text: string): ImportResult {
  const rows = parseCsv(text);
  const header = (rows[0] ?? []).map(h => h.trim());
  const col: Partial<Record<keyof typeof COLUMN_PATTERNS, number>> = {};
  for (const [name, re] of Object.entries(COLUMN_PATTERNS)) {
    const i = header.findIndex(h => re.test(h));
    if (i >= 0) col[name] = i;
  }
  const skipped: SkippedRow[] = [];
  const tracks: Track[] = [];
  if (col.bpm === undefined || col.key === undefined) {
    skipped.push({ label: 'Header row', reason: 'Needs a BPM column and a key column' });
    return { format: 'csv', tracks, skipped };
  }
  const cell = (r: string[], name: keyof typeof COLUMN_PATTERNS) => {
    const i = col[name];
    return i === undefined ? '' : (r[i] ?? '').trim();
  };
  rows.slice(1).forEach((r, i) => {
    const t = makeTrack(
      `csv-${i}`,
      {
        title: cell(r, 'title'),
        artist: cell(r, 'artist'),
        bpm: num(cell(r, 'bpm')),
        key: cell(r, 'key'),
        energy: num(cell(r, 'energy')),
        durationSec: cell(r, 'duration') ? parseDuration(cell(r, 'duration')) : undefined,
        location: cell(r, 'location') || undefined,
      },
      skipped,
    );
    if (t) tracks.push(t);
  });
  return { format: 'csv', tracks, skipped };
}

/** Picks the importer from the file's contents, not its name. */
export function importAny(text: string): ImportResult {
  const head = text.slice(0, 2000);
  if (/<DJ_PLAYLISTS/i.test(head)) return importRekordbox(text);
  if (/<NML/i.test(head)) return importTraktor(text);
  return importCsv(text);
}

/** CSV of a planned set, in play order. */
export function exportCsv(tracks: Track[], format: (t: Track) => string): string {
  const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const lines = ['#,Artist,Title,BPM,Key,Energy'];
  tracks.forEach((t, i) =>
    lines.push([String(i + 1), esc(t.artist), esc(t.title), t.bpm.toFixed(1), format(t), t.energy?.toString() ?? ''].join(',')),
  );
  return lines.join('\n') + '\n';
}

/** M3U playlist, for tracks whose library file location is known. */
export function exportM3u(tracks: Track[]): string | null {
  if (!tracks.every(t => t.location)) return null;
  const lines = ['#EXTM3U'];
  for (const t of tracks) {
    lines.push(`#EXTINF:${Math.round(t.durationSec ?? -1)},${t.artist} - ${t.title}`);
    const raw = (t.location as string).replace(/^file:\/\/localhost/, '');
    let path = raw;
    try {
      path = decodeURI(raw);
    } catch {
      // Keep the location as written if it isn't valid percent-encoding.
    }
    lines.push(path);
  }
  return lines.join('\n') + '\n';
}
