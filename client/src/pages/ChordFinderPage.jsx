import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AudioLines,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Heart,
  Info,
  Music2,
  Play,
  RotateCcw,
  Settings,
  Volume2,
  VolumeX,
} from "lucide-react";
import Breadcrumbs from "../components/navigation/Breadcrumbs.jsx";
import { analyzeChords } from "../../shared/chordAnalysis.js";

const PC = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const NOTE_LABELS = [
  ["C"],
  ["C♯", "D♭"],
  ["D"],
  ["D♯", "E♭"],
  ["E"],
  ["F"],
  ["F♯", "G♭"],
  ["G"],
  ["G♯", "A♭"],
  ["A"],
  ["A♯", "B♭"],
  ["B"],
];
const INSTRUMENTS = {
  guitar: {
    label: "Guitar",
    detail: "6 strings",
    strings: ["E", "B", "G", "D", "A", "E"],
    tuning: [64, 59, 55, 50, 45, 40],
    tuningName: "E Standard",
  },
  bass: {
    label: "Bass",
    detail: "4 strings",
    strings: ["G", "D", "A", "E"],
    tuning: [43, 38, 33, 28],
    tuningName: "E Standard",
  },
  piano: {
    label: "Piano",
    detail: "Keyboard",
    strings: [],
    tuning: [],
    tuningName: "Concert pitch",
  },
};
const WHITE_KEYS = [60, 62, 64, 65, 67, 69, 71, 72],
  BLACK_KEYS = [61, 63, 66, 68, 70],
  BLACK_POS = { 61: 1, 63: 2, 66: 4, 68: 5, 70: 6 };
const midiName = (n) => PC[((n % 12) + 12) % 12];

export default function ChordFinderPage() {
  const [instrument, setInstrument] = useState("guitar");
  const [frets, setFrets] = useState(Array(6).fill(-1));
  const [pianoNotes, setPianoNotes] = useState([]);
  const [analysis, setAnalysis] = useState({ chords: [], notes: [] });
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [saved, setSaved] = useState(false);
  const [offset, setOffset] = useState(0);
  const [tuningMode, setTuningMode] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sound, setSound] = useState(true);
  const analysisRequest = useRef(0);
  const config = INSTRUMENTS[instrument];
  const analyze = useCallback(async (payload) => {
    const request = ++analysisRequest.current;
    setAnalysis(analyzeChords(payload));
    setSelected(0);
    try {
      const r = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await r.json();
      if (request === analysisRequest.current) {
        setAnalysis(result);
        setSelected(0);
      }
    } catch {}
  }, []);
  useEffect(() => {
    analyze({ frets, tuning: INSTRUMENTS.guitar.tuning });
  }, []);
  const chord = analysis.chords?.[selected] || null;
  const boardFrets = useMemo(
    () => Array.from({ length: 12 }, (_, i) => i + offset + 1),
    [offset],
  );
  const noteFor = (i, f) => PC[(config.tuning[i] + f) % 12];
  const noteLabels = (i, f) => NOTE_LABELS[(config.tuning[i] + f) % 12];
  function tap(i, f) {
    const next = [...frets];
    next[i] = next[i] === f ? -1 : f;
    setFrets(next);
    analyze({ frets: next, tuning: config.tuning });
  }
  function tapPiano(midi) {
    const next = pianoNotes.includes(midi)
      ? pianoNotes.filter((n) => n !== midi)
      : [...pianoNotes, midi];
    setPianoNotes(next);
    analyze({ pitches: next });
  }
  function clear() {
    if (instrument === "piano") {
      setPianoNotes([]);
      analyze({ pitches: [] });
    } else {
      const next = Array(config.strings.length).fill(-1);
      setFrets(next);
      analyze({ frets: next, tuning: config.tuning });
    }
  }
  function changeInstrument(key) {
    setInstrument(key);
    setMenuOpen(false);
    setOffset(0);
    setFrets(Array(INSTRUMENTS[key].strings.length).fill(-1));
    setPianoNotes([]);
    analyze(
      key === "piano"
        ? { pitches: [] }
        : {
            frets: Array(INSTRUMENTS[key].strings.length).fill(-1),
            tuning: INSTRUMENTS[key].tuning,
          },
    );
  }
  function play() {
    if (!sound) return;
    const notes =
      instrument === "piano"
        ? pianoNotes
        : frets.flatMap((f, i) => (f < 0 ? [] : [config.tuning[i] + f]));
    if (!notes.length) return;
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    setPlaying(true);
    notes.forEach((midi, index) => {
      const base = 440 * Math.pow(2, (midi - 69) / 12),
        start = ctx.currentTime + index * 0.045;
      const piano = instrument === "piano",
        bass = instrument === "bass";
      const partials = piano
        ? [
            [1, 0.58],
            [2, 0.22],
            [3, 0.11],
            [4, 0.045],
          ]
        : bass
          ? [
              [1, 0.76],
              [2, 0.2],
              [3, 0.05],
            ]
          : [
              [1, 0.63],
              [2, 0.26],
              [3, 0.12],
              [4, 0.045],
            ];
      const voice = ctx.createGain();
      voice.gain.setValueAtTime(0.0001, start);
      voice.gain.exponentialRampToValueAtTime(
        piano ? 0.13 : 0.105,
        start + 0.012,
      );
      voice.gain.exponentialRampToValueAtTime(
        0.0001,
        start + (piano ? 1.8 : bass ? 1.9 : 1.25),
      );
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = piano ? 4200 : bass ? 1050 : 2400;
      filter.Q.value = 0.3;
      voice.connect(filter).connect(ctx.destination);
      partials.forEach(([harmonic, level]) => {
        const osc = ctx.createOscillator(),
          g = ctx.createGain();
        osc.type = piano ? "sine" : "triangle";
        osc.frequency.value = base * harmonic;
        g.gain.value = level;
        osc.connect(g).connect(voice);
        osc.start(start);
        osc.stop(start + (piano ? 1.85 : bass ? 1.95 : 1.3));
      });
    });
    setTimeout(() => {
      setPlaying(false);
      ctx.close();
    }, 2200);
  }
  return (
    <main>
      <Breadcrumbs current="CHORD FINDER" />
      <section className="intro">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" />
            YOUR CREATIVE COMPANION
          </div>
          <h1>
            Find your <em>chord.</em>
          </h1>
          <p>
            Tap an instrument to find your chord, then play it back in its own
            sound.
          </p>
        </div>
        <button className="guide">
          <CircleHelp size={17} /> How it works
        </button>
      </section>
      <div className="workspace">
        <section className="board-card">
          <div className="card-heading">
            <div>
              <div className="card-title">
                {instrument === "piano"
                  ? "Virtual keyboard"
                  : "Virtual fretboard"}{" "}
                <span className="live-pill">
                  <i /> LIVE
                </span>
              </div>
              <div className="card-sub">
                {instrument === "piano"
                  ? "Concert pitch · C4 to C5"
                  : `${config.tuningName} · ${config.strings.join("  ")}`}
              </div>
            </div>
            <button
              className="icon-btn"
              title="Tuning settings"
              onClick={() => setTuningMode(!tuningMode)}
            >
              <Settings size={18} />
            </button>
          </div>
          {tuningMode && (
            <div className="tuning-banner">
              {config.tuningName} tuning is active{" "}
              <button onClick={() => setTuningMode(false)}>Done</button>
            </div>
          )}
          {instrument === "piano" ? (
            <div className="piano-area">
              <div className="piano-hint">Select keys to build a chord</div>
              <div className="piano-keyboard">
                {WHITE_KEYS.map((midi) => (
                  <button
                    key={midi}
                    aria-label={`${midiName(midi)} piano key`}
                    className={
                      "piano-key white-key " +
                      (pianoNotes.includes(midi) ? "key-active" : "")
                    }
                    onClick={() => tapPiano(midi)}
                  >
                    <span>{midiName(midi)}</span>
                  </button>
                ))}
                {BLACK_KEYS.map((midi) => (
                  <button
                    key={midi}
                    aria-label={`${midiName(midi)} piano key`}
                    className={
                      "piano-key black-key " +
                      (pianoNotes.includes(midi) ? "key-active" : "")
                    }
                    style={{
                      left: `calc(${BLACK_POS[midi] * 12.5}% - 12px)`,
                    }}
                    onClick={() => tapPiano(midi)}
                  >
                    <span>{midiName(midi)}</span>
                  </button>
                ))}
              </div>
              <div className="piano-range">
                C4 <span>one octave</span> C5
              </div>
            </div>
          ) : (
            <>
              <div className="board-wrap">
                <div
                  className="string-rail"
                  style={{
                    gridTemplateRows: `repeat(${config.strings.length},1fr)`,
                  }}
                >
                  {config.strings.map((s, i) => (
                    <div key={i} className="string-label">
                      <span>{s}</span>
                      <button
                        className="open-dot"
                        onClick={() => tap(i, 0)}
                        title="Open string"
                      >
                        {frets[i] === 0 ? <i>{noteFor(i, 0)}</i> : ""}
                      </button>
                    </div>
                  ))}
                </div>
                <div className="fretboard">
                  <div className="fret-numbers">
                    <div className="nut-label">FRET</div>
                    {boardFrets.map((n) => (
                      <div key={n}>{n}</div>
                    ))}
                  </div>
                  <div className="neck">
                    <div className="fret-lines">
                      {boardFrets.map((f) => (
                        <div
                          className={"fret-line " + (f === 12 ? "double" : "")}
                          key={f}
                        >
                          {[3, 5, 7, 9, 12].includes(f) && (
                            <span className="inlay" />
                          )}
                        </div>
                      ))}
                    </div>
                    {Array.from(
                      { length: config.strings.length + 1 },
                      (_, i) => (
                        <div
                          className="string-line"
                          key={i}
                          style={{
                            top: `${(i * 100) / config.strings.length}%`,
                          }}
                        />
                      ),
                    )}
                    {config.strings.map((_, i) => (
                      <div
                        className="string-row"
                        key={i}
                        style={{
                          top: `${((i + 0.5) * 100) / config.strings.length}%`,
                        }}
                      >
                        {boardFrets.map((f) => (
                          <button
                            key={f}
                            className={
                              "fret-cell " + (frets[i] === f ? "active" : "")
                            }
                            onClick={() => tap(i, f)}
                            aria-label={`${config.strings[i]} string fret ${f}`}
                          >
                            {frets[i] === f && (
                              <span className="cell-note selected-note">
                                {noteLabels(i, f).map((n) => (
                                  <span key={n}>{n}</span>
                                ))}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="markers">
                  <div />
                  {boardFrets.map((f) => (
                    <div key={f}>
                      {[3, 5, 7, 9, 12].includes(f) && (
                        <span>{f === 12 ? "● ●" : "●"}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="board-footer">
                <div className="tip">
                  <Info size={15} />
                  <span>
                    Tap a fret to place or move a finger. Tap again to clear.
                  </span>
                </div>
                <div className="board-controls">
                  <button className="text-btn" onClick={clear}>
                    <RotateCcw size={15} /> Reset
                  </button>
                  <span className="separator" />
                  <button
                    className="step-btn"
                    onClick={() => setOffset(Math.max(0, offset - 1))}
                    disabled={!offset}
                  >
                    <ChevronLeft size={17} />
                  </button>
                  <span className="position-label">1–12</span>
                  <button
                    className="step-btn"
                    onClick={() => setOffset(0)}
                    disabled
                  >
                    <ChevronRight size={17} />
                  </button>
                </div>
              </div>
            </>
          )}
          <div className="instrument-row">
            <div className="instrument-select-wrap">
              <button
                className="instrument"
                onClick={() => setMenuOpen(!menuOpen)}
              >
                <span className="instrument-icon">
                  <Music2 size={16} />
                </span>
                <div>
                  <b>{config.label}</b>
                  <small>{config.detail}</small>
                </div>
                <ChevronDown size={15} />
              </button>
              {menuOpen && (
                <div className="instrument-menu">
                  {Object.entries(INSTRUMENTS).map(([key, item]) => (
                    <button
                      key={key}
                      className={
                        instrument === key
                          ? "instrument-option current"
                          : "instrument-option"
                      }
                      onClick={() => changeInstrument(key)}
                    >
                      <span>{item.label}</span>
                      <small>
                        {item.detail}
                        {key === "guitar"
                          ? " · E B G D A E"
                          : key === "bass"
                            ? " · G D A E"
                            : " · C4–C5"}
                      </small>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              className="tuning-chip"
              onClick={() => setTuningMode(!tuningMode)}
            >
              <span className="green-dot" /> {config.tuningName}{" "}
              <ChevronDown size={14} />
            </button>
          </div>
        </section>
        <aside className="result-card">
          <div className="result-top">
            <div className="result-kicker">
              CHORD ANALYSIS <span className="spark">✳</span>
            </div>
            <div className="root-label">
              {chord ? "IDENTIFIED CHORD" : "WAITING FOR INPUT"}
            </div>
            <div className="chord-name">
              {chord ? (
                chord.name
              ) : (
                <span className="empty-name">Play a shape</span>
              )}
            </div>
            <div className="chord-quality">
              {chord ? chord.quality : "Tap the instrument to begin"}
            </div>
            <div className="quality-line">
              <span />
            </div>
            <div className="notes-title">NOTES IN THIS CHORD</div>
            <div className="note-chips">
              {analysis.notes?.length ? (
                analysis.notes.map((n) => <span key={n}>{n}</span>)
              ) : (
                <span className="note-placeholder">—</span>
              )}
            </div>
            <div className="played-count">
              <span className="count-icon">
                <Music2 size={14} />
              </span>
              {analysis.count || 0}{" "}
              {(analysis.count || 0) === 1 ? "note" : "notes"} played
            </div>
          </div>
          <div className="alternatives">
            <div className="alternatives-heading">
              <span>ALSO COULD BE</span>
              <span className="count-badge">
                {analysis.chords?.length || 0}
              </span>
            </div>
            {analysis.chords?.length ? (
              analysis.chords.slice(0, 4).map((c, i) => (
                <button
                  className={"alternative " + (selected === i ? "chosen" : "")}
                  key={c.name}
                  onClick={() => setSelected(i)}
                >
                  <span className="alt-name">{c.name}</span>
                  <span className="alt-quality">{c.quality}</span>
                  <span className="confidence">{c.score}%</span>
                </button>
              ))
            ) : (
              <div className="empty-alts">
                Your chord possibilities will appear here.
              </div>
            )}
          </div>
          <div className="result-actions">
            <button
              className="play-btn"
              onClick={play}
              disabled={!analysis.count}
            >
              <Play size={16} fill="currentColor" />
              {playing ? "Playing" : `Play ${config.label.toLowerCase()}`}
            </button>
            <button
              className={"save-btn " + (saved ? "saved" : "")}
              onClick={() => setSaved(!saved)}
            >
              <Heart size={17} fill={saved ? "currentColor" : "none"} />
            </button>
            <button
              className="save-btn"
              title="Toggle sound"
              onClick={() => setSound(!sound)}
            >
              {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>
          </div>
        </aside>
      </div>
      <section className="learn-strip">
        <div className="learn-icon">
          <AudioLines size={20} />
        </div>
        <div className="learn-copy">
          <b>A little music theory, a lot more magic.</b>
          <span>
            See how each note fits together and understand the sound behind your
            chord.
          </span>
        </div>
        <button>
          Explore chord theory <ChevronRight size={16} />
        </button>
      </section>
      <footer>
        <span>© 2025 Tonewood</span>
        <span>
          Made for the love of music <span className="heart">♥</span>
        </span>
        <button>
          <Info size={14} /> About chord analysis
        </button>
      </footer>
    </main>
  );
}
