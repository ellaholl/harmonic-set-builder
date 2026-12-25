// A made-up crate for the demo. Titles and artists are invented; BPM, key and energy are
// spread out the way a real house and disco crate would be, so the planner has work to do.

import { parseKey } from './keys.ts';
import type { Track } from './types.ts';

const rows: [string, string, number, string, number][] = [
  ['Low Tide Lanterns', 'Marisol Vega', 118, '8A', 4],
  ['Glass Elevator', 'Northbound Choir', 120, '9A', 5],
  ['Velvet Static', 'Kito & Rhee', 122, '9B', 6],
  ['Paper Satellites', 'Juno Park', 121, '10A', 5],
  ['Midnight Errand', 'Coastal Static', 124, '11A', 6],
  ['Sunday Arcade', 'Lumen District', 123, '8B', 5],
  ['Hollow Bells', 'Ines Okafor', 125, '12A', 7],
  ['Copper Wire', 'The Tidal Room', 126, '1A', 7],
  ['Orchid Hours', 'Faye Laurent', 119, '7A', 4],
  ['Rooftop Signal', 'Dusk Assembly', 127, '2A', 8],
  ['Slow Burn Disco', 'Ottilie', 116, '6A', 3],
  ['Neon Laundromat', 'Hal & the Forecast', 124, '11B', 6],
  ['Second Wind', 'Mira Castellanos', 128, '3A', 8],
  ['Blue Hour Taxi', 'Arlo Quinn', 122, '10B', 6],
  ['Pressure Garden', 'Sable Tone', 128, '2B', 9],
  ['Lighthouse Keeper', 'Wren Abara', 120, '8A', 5],
  ['Afterglow Protocol', 'Static Mariner', 126, '12B', 7],
  ['Fog Machine Gospel', 'Delphine Rao', 64, '4A', 8],
  ['Champagne Fire Drill', 'Bellhop', 125, '1B', 7],
  ['Warm Concrete', 'Teodor Lind', 117, '5A', 3],
  ['Satellite Heart', 'Kiri Mendes', 124, '6B', 6],
  ['Last Train Home', 'Polly Aster', 118, '7B', 4],
];

export const SAMPLE_CRATE: Track[] = rows.map(([title, artist, bpm, key, energy], i) => ({
  id: `sample-${i + 1}`,
  title,
  artist,
  bpm,
  key: parseKey(key) as NonNullable<ReturnType<typeof parseKey>>,
  energy,
  durationSec: 300 + ((i * 37) % 120),
}));
