import type { CamelotKey } from './keys.ts';

export interface Track {
  /** Stable id within one crate. */
  id: string;
  title: string;
  artist: string;
  bpm: number;
  key: CamelotKey;
  /** Optional 1-10 energy rating, as written by Mixed In Key and similar tools. */
  energy?: number;
  /** Seconds, when the source has it. */
  durationSec?: number;
  /** File location from the DJ library, kept so a playlist can be exported back. */
  location?: string;
}

/** A row the importer couldn't use, and why, so nothing disappears silently. */
export interface SkippedRow {
  label: string;
  reason: string;
}

export interface ImportResult {
  format: 'rekordbox' | 'traktor' | 'csv';
  tracks: Track[];
  skipped: SkippedRow[];
}
