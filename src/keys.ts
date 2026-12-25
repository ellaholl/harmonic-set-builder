// Musical keys in every notation DJ software uses, normalized to the Camelot wheel.
//
// The Camelot wheel numbers the 24 keys 1-12 around a circle of fifths. "A" is the minor
// ring and "B" the major ring. Neighbours on the wheel share six of their seven notes,
// which is why they blend smoothly in a mix.

export type Ring = 'A' | 'B';

export interface CamelotKey {
  /** 1-12 around the wheel. */
  number: number;
  /** A = minor, B = major. */
  ring: Ring;
}

// Pitch class of each Camelot position (0 = C).
const MINOR_ROOTS = [8, 3, 10, 5, 0, 7, 2, 9, 4, 11, 6, 1]; // 1A = A♭m … 12A = D♭m
const MAJOR_ROOTS = [11, 6, 1, 8, 3, 10, 5, 0, 7, 2, 9, 4]; // 1B = B … 12B = E

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// The spellings DJs and labels most often print.
const MAJOR_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const MINOR_NAMES = ['Cm', 'C♯m', 'Dm', 'E♭m', 'Em', 'Fm', 'F♯m', 'Gm', 'G♯m', 'Am', 'B♭m', 'Bm'];

const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function camelotFromPitch(pitchClass: number, minor: boolean): CamelotKey {
  const pc = ((pitchClass % 12) + 12) % 12;
  const roots = minor ? MINOR_ROOTS : MAJOR_ROOTS;
  return { number: roots.indexOf(pc) + 1, ring: minor ? 'A' : 'B' };
}

export function pitchOf(key: CamelotKey): number {
  const roots = key.ring === 'A' ? MINOR_ROOTS : MAJOR_ROOTS;
  return roots[key.number - 1] as number;
}

export function formatCamelot(key: CamelotKey): string {
  return `${key.number}${key.ring}`;
}

/** Open Key notation (used by Traktor): 1d = C major, 1m = A minor. */
export function formatOpenKey(key: CamelotKey): string {
  const n = ((key.number - 8 + 12) % 12) + 1;
  return `${n}${key.ring === 'A' ? 'm' : 'd'}`;
}

export function formatMusical(key: CamelotKey): string {
  const pc = pitchOf(key);
  return key.ring === 'A' ? (MINOR_NAMES[pc] as string) : (MAJOR_NAMES[pc] as string);
}

export function sameKey(a: CamelotKey, b: CamelotKey): boolean {
  return a.number === b.number && a.ring === b.ring;
}

/**
 * Traktor stores keys as MUSICAL_KEY VALUE 0-23: 0-11 are C to B major, 12-23 are C to B minor.
 */
export function camelotFromTraktorValue(value: number): CamelotKey | null {
  if (!Number.isInteger(value) || value < 0 || value > 23) return null;
  return camelotFromPitch(value % 12, value >= 12);
}

/**
 * Reads a key written any common way: Camelot ("8A", "08A"), Open Key ("1m", "6d"),
 * or musical names ("Am", "A minor", "F#m", "Bbmaj", "D♭", "C# min", "Ebm").
 * Returns null for blanks and anything it can't place, rather than guessing.
 */
export function parseKey(raw: string | number | null | undefined): CamelotKey | null {
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (!text) return null;

  const camelot = /^0?(1[0-2]|[1-9])\s*([AaBb])$/.exec(text);
  if (camelot) {
    return { number: Number(camelot[1]), ring: (camelot[2] as string).toUpperCase() as Ring };
  }

  const openKey = /^0?(1[0-2]|[1-9])\s*([mMdD])$/.exec(text);
  if (openKey) {
    const n = Number(openKey[1]);
    const ring: Ring = (openKey[2] as string).toLowerCase() === 'm' ? 'A' : 'B';
    return { number: ((n - 1 + 7) % 12) + 1, ring };
  }

  const normalized = text
    .replace(/♯/g, '#')
    .replace(/♭/g, 'b')
    .replace(/\s+/g, ' ')
    .trim();
  const musical = /^([A-Ga-g])\s*(#|b|sharp|flat)?\s*(.*)$/i.exec(normalized);
  if (!musical) return null;

  const letter = (musical[1] as string).toUpperCase();
  let pc = LETTERS[letter] as number;
  const accidental = (musical[2] ?? '').toLowerCase();
  if (accidental === '#' || accidental === 'sharp') pc += 1;
  if (accidental === 'b' || accidental === 'flat') pc -= 1;

  const quality = (musical[3] ?? '').trim().toLowerCase().replace(/[.\s]/g, '');
  let minor: boolean;
  if (['', 'maj', 'major', 'ma', 'dur'].includes(quality)) minor = false;
  else if (['m', 'min', 'minor', 'mi', 'moll', '-'].includes(quality)) minor = true;
  else return null;

  return camelotFromPitch(pc, minor);
}

/** For debugging and tests: the sharp-spelled name of a pitch class. */
export function sharpName(pitchClass: number): string {
  return SHARP_NAMES[((pitchClass % 12) + 12) % 12] as string;
}
