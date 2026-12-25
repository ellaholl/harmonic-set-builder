// The demo crate: well-known pop and dance hits. Only titles, artists, key, BPM and
// length are listed; no audio. Key and BPM were checked against public DJ databases
// (Beatport, Tunebat and karaoke-version.com's original-key listings) in December 2026.
// Where sources disagreed, the DJ-store value was used. Songs whose key couldn't be
// confirmed were left out. Energy ratings aren't included because they vary by tool.

import { parseKey } from './keys.ts';
import type { Track } from './types.ts';

// [title, artist, BPM, key, length in seconds]
const rows: [string, string, number, string, number][] = [
  ["Don't Start Now", 'Dua Lipa', 124, 'Bm', 183],
  ['One Kiss', 'Calvin Harris & Dua Lipa', 124, 'Am', 214],
  ['Flowers', 'Miley Cyrus', 118, 'Am', 195],
  ["I'm Good (Blue)", 'David Guetta & Bebe Rexha', 128, 'Gm', 175],
  ['Get Lucky', 'Daft Punk feat. Pharrell Williams & Nile Rodgers', 116, 'F#m', 248],
  ['Levels', 'Avicii', 126, 'C#m', 199],
  ['Houdini', 'Dua Lipa', 117, 'Dm', 186],
  ['Dance the Night', 'Dua Lipa', 110, 'Bm', 177],
  ['Padam Padam', 'Kylie Minogue', 128, 'C', 166],
  ['Murder on the Dancefloor', 'Sophie Ellis-Bextor', 117, 'E', 232],
  ['Rain On Me', 'Lady Gaga & Ariana Grande', 123, 'C#m', 182],
  ['Summer', 'Calvin Harris', 128, 'G', 224],
  ['Break My Soul', 'Beyoncé', 115, 'G#m', 278],
  ['Titanium', 'David Guetta feat. Sia', 126, 'Cm', 245],
  ['Wake Me Up', 'Avicii', 124, 'Bm', 249],
  ['Losing It', 'FISHER', 125, 'D', 248],
  ['Abracadabra', 'Lady Gaga', 126, 'Fm', 223],
  ['Rush', 'Troye Sivan', 126, 'Cm', 156],
];

export const SAMPLE_CRATE: Track[] = rows.map(([title, artist, bpm, key, durationSec], i) => ({
  id: `sample-${i + 1}`,
  title,
  artist,
  bpm,
  key: parseKey(key) as NonNullable<ReturnType<typeof parseKey>>,
  durationSec,
}));
