# Harmonic Set Builder

Load a DJ crate from rekordbox, Traktor or a spreadsheet, and get back a set order where every transition lands on a compatible key at a tempo you can beatmatch. It draws the set's path around the Camelot wheel, charts tempo and energy across the night, and labels each mix ("Up a fifth, +0.8% tempo").

**[Try the live demo →](https://ellaholl.com/harmonic-set-builder/)** It opens with a sample crate of 18 well-known pop and dance hits (Dua Lipa, Calvin Harris, Avicii, Lady Gaga and more), so you don't need any files.

![Harmonic Set Builder showing a planned set on the Camelot wheel and its tempo curve](docs/screenshot.png)

## Why

Mixing in key keeps transitions from sounding muddy: two tracks whose keys share most of their notes blend, two that don't clash. DJ software already analyzes each track's key and BPM, but it won't plan the order for you. With 20 tracks there are more possible orders than seconds since the Big Bang, so picking a smooth path by hand is slow. This tool does it in a few milliseconds.

## What it does

- **Reads your library exports.** rekordbox collection XML, Traktor NML, or any CSV with title, BPM and key columns. That covers spreadsheet exports from tools like Serato, Engine DJ and Mixed In Key, as long as those columns are there. Rows it can't use are listed with the reason, never dropped silently.
- **Understands every key notation**: Camelot (`8A`), Open Key (`1m`), musical names (`Am`, `A minor`, `F♯m`, `B♭maj`) and Traktor's numeric key values. You can switch the display between them.
- **Plans the set** as an open path through every track, scoring each transition on:
  - **Key**: same key, a neighbour on the wheel (±1), relative major/minor, diagonal, +2 energy boost, semitone lift, or clash.
  - **Tempo**: percent change to beatmatch, with half- and double-time matches (a 64 BPM track can follow a 128 BPM one).
  - **Energy**: big jumps cost more when your export has 1–10 energy ratings.
- **Shapes the night**: keep it steady, build up, or cool down. You can pin an opener and a closer.
- **Lets you take over**: move tracks up and down and watch the scores update, then export the order as CSV, or as an M3U playlist with your library's file paths (rekordbox and Traktor exports include them).
- **Runs entirely in your browser.** Your files are never uploaded.

## How the planner works

Ordering a crate is a small travelling-salesman problem: visit every track once, minimizing the total transition cost. Costs depend on direction (a tempo rise isn't the same as a drop when you're building), so the planner:

1. Builds a cost matrix of every track-to-track transition (`src/score.ts`).
2. Runs a greedy nearest-neighbour path from every possible opener and keeps the best few.
3. Improves those with 2-opt segment reversals and single-track moves until nothing gets better (`src/order.ts`).

That lands at or near the best order for crates of a few hundred tracks, fast enough to re-plan every time you change a setting.

| Move | Example | Why it works |
| --- | --- | --- |
| Same key | 8A → 8A | Identical notes |
| Neighbour | 8A → 9A | Up or down a fifth; six of seven notes shared |
| Relative | 8A → 8B | A minor ↔ C major; the same seven notes |
| Diagonal | 8A → 9B | Minor up one into major; six notes shared |
| Energy boost | 8A → 10A | Up two fifths; audible lift, use sparingly |
| Semitone lift | 8B → 3B | Up one semitone; a classic key change |

## Run it locally

Needs Node 24 or newer.

```sh
npm install
npm run dev        # opens the app on http://localhost:5173
npm test           # engine tests (Vitest)
npm run typecheck
npm run build      # static site in dist/
```

## Project layout

```
src/
  keys.ts        key parsing and Camelot / Open Key / musical conversion
  score.ts       transition scoring: key move, tempo, energy
  order.ts       set planning (greedy + 2-opt + move-one)
  importers.ts   rekordbox XML, Traktor NML, CSV import; CSV and M3U export
  sample.ts      the demo crate: 18 pop and dance hits, key and BPM checked against DJ databases
web/src/         React UI: Camelot wheel, tempo chart, set list
test/            Vitest tests and small example exports in test/fixtures
```

Every push runs type checks, tests and a build in GitHub Actions; pushes to `main` publish the demo with GitHub Pages.

## Limits

- Key and BPM are only as good as your DJ software's analysis. Check tracks with tempo changes or unusual tonality by ear.
- The tempo rule assumes key lock (master tempo) is on, so pitching a track doesn't change its key.
- Scores are a guide. A great mix can break the rules on purpose.

## License

MIT. Camelot, Mixed In Key, rekordbox, Traktor, Serato and Engine DJ are trademarks of their respective owners. This project isn't affiliated with any of them.
