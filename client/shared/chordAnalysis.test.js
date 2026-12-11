import assert from "node:assert/strict";
import test from "node:test";
import { analyzeChords } from "./chordAnalysis.js";

test("identifies a chord from played piano notes", () => {
  const result = analyzeChords({ pitches: [60, 64, 67] });

  assert.equal(result.chords[0].name, "C");
  assert.equal(result.chords[0].bass, "C");
  assert.deepEqual(result.notes, ["C", "E", "G"]);
  assert.equal(result.count, 3);
});

test("returns the same analysis for equivalent fret and MIDI input", () => {
  const fromFrets = analyzeChords({ frets: [0, 0, 0], tuning: [60, 64, 67] });
  const fromPitches = analyzeChords({ pitches: [60, 64, 67] });

  assert.deepEqual(fromFrets, fromPitches);
});

test("returns an empty result for invalid or empty input", () => {
  assert.deepEqual(analyzeChords(null), { chords: [], notes: [], count: 0 });
  assert.deepEqual(analyzeChords({ pitches: [NaN, Infinity] }), {
    chords: [],
    notes: [],
    count: 0,
  });
});
