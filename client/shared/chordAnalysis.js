const NOTE_NAMES = [
  "C",
  "C♯",
  "D",
  "D♯",
  "E",
  "F",
  "F♯",
  "G",
  "G♯",
  "A",
  "A♯",
  "B",
];
const DEFAULT_TUNING = [64, 59, 55, 50, 45, 40];
const CHORD_TYPES = [
  ["", "Major", [0, 4, 7]],
  ["m", "Minor", [0, 3, 7]],
  ["dim", "Diminished", [0, 3, 6]],
  ["aug", "Augmented", [0, 4, 8]],
  ["sus2", "Suspended 2nd", [0, 2, 7]],
  ["sus4", "Suspended 4th", [0, 5, 7]],
  ["6", "Major 6th", [0, 4, 7, 9]],
  ["m6", "Minor 6th", [0, 3, 7, 9]],
  ["7", "Dominant 7th", [0, 4, 7, 10]],
  ["maj7", "Major 7th", [0, 4, 7, 11]],
  ["m7", "Minor 7th", [0, 3, 7, 10]],
  ["m7♭5", "Half diminished", [0, 3, 6, 10]],
  ["dim7", "Diminished 7th", [0, 3, 6, 9]],
  ["add9", "Add 9", [0, 2, 4, 7]],
  ["9", "Dominant 9th", [0, 2, 4, 7, 10]],
  ["m9", "Minor 9th", [0, 2, 3, 7, 10]],
  ["maj9", "Major 9th", [0, 2, 4, 7, 11]],
];

function pitchClass(midi) {
  return ((midi % 12) + 12) % 12;
}

function getSoundingNotes({ frets, pitches, tuning }) {
  if (Array.isArray(pitches)) {
    return pitches
      .filter(Number.isFinite)
      .map((midi) => ({ midi, pitch: pitchClass(midi) }));
  }

  const selectedFrets = Array.isArray(frets) ? frets : [];
  const selectedTuning = Array.isArray(tuning) ? tuning : DEFAULT_TUNING;

  return selectedFrets.flatMap((fret, index) => {
    const openMidi = selectedTuning[index];
    if (!Number.isFinite(fret) || fret < 0 || !Number.isFinite(openMidi)) {
      return [];
    }

    const midi = openMidi + fret;
    return [{ midi, pitch: pitchClass(midi) }];
  });
}

export function analyzeChords(payload = {}) {
  const input = payload && typeof payload === "object" ? payload : {};
  const soundingNotes = getSoundingNotes(input);
  const uniquePitches = [...new Set(soundingNotes.map(({ pitch }) => pitch))];

  if (uniquePitches.length === 0) {
    return { chords: [], notes: [], count: 0 };
  }

  const scoredChords = [];
  const bass = soundingNotes.reduce(
    (lowest, note) => (note.midi < lowest.midi ? note : lowest),
    soundingNotes[0],
  ).pitch;

  for (let root = 0; root < NOTE_NAMES.length; root += 1) {
    for (const [suffix, quality, intervals] of CHORD_TYPES) {
      const expected = intervals.map(
        (interval) => (root + interval) % NOTE_NAMES.length,
      );
      const matched = expected.filter((pitch) =>
        uniquePitches.includes(pitch),
      ).length;
      const missing = expected.length - matched;
      const extra = uniquePitches.filter(
        (pitch) => !expected.includes(pitch),
      ).length;

      if (matched < Math.min(2, expected.length)) {
        continue;
      }

      const score =
        (matched / expected.length) * 68 +
        Math.min(32, matched * 8) -
        missing * 8 -
        extra * 5;

      scoredChords.push({
        name: NOTE_NAMES[root] + suffix,
        root: NOTE_NAMES[root],
        quality,
        intervals,
        score: Math.round(score),
        notes: expected
          .filter((pitch) => uniquePitches.includes(pitch))
          .map((pitch) => NOTE_NAMES[pitch]),
        bass: NOTE_NAMES[bass],
      });
    }
  }

  scoredChords.sort((a, b) => b.score - a.score);
  const chords = scoredChords
    .filter(
      (chord, index) => index === 0 || chord.score >= scoredChords[0].score - 8,
    )
    .slice(0, 5);

  return {
    chords,
    notes: uniquePitches.map((pitch) => NOTE_NAMES[pitch]),
    count: soundingNotes.length,
  };
}
