import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Edit3,
  Flame,
  Music2,
  Plus,
  Search,
  Target,
  Trash2,
  X,
} from "lucide-react";
import Breadcrumbs from "../components/navigation/Breadcrumbs.jsx";
import Card from "../components/ui/Card.jsx";
import PageIntro from "../components/ui/PageIntro.jsx";
import { PRACTICE_SEED } from "../features/practice/practiceSeed.js";
import "../styles/practice.css";

const STORAGE_KEY = "tonewood-practice-v1";
const EMPTY = structuredClone(PRACTICE_SEED);
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const parseDate = (key) => {
  if (!key) return null;
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};
const displayDate = (key) => {
  const d = parseDate(key);
  return d
    ? new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(
        d,
      )
    : "Not practiced yet";
};
const progressOptions = ["", "Left to Learn", "Started", "In Progress", "Done"];
function readiness(song) {
  if (song.guitarProgress === "Done" && song.lyricsProgress === "Done")
    return song.jammedWithBand === "Yes"
      ? "Performance ready"
      : "Needs band jam";
  if (
    ["", "Left to Learn"].includes(song.guitarProgress || "") &&
    ["", "Left to Learn"].includes(song.lyricsProgress || "")
  )
    return "Not started";
  return "In progress";
}
function progressClass(value) {
  return value === "Done"
    ? "progress-done"
    : value === "Left to Learn"
      ? "progress-left"
      : value === "In Progress" || value === "Started"
        ? "progress-working"
        : "";
}
function weekDays() {
  const now = new Date(),
    monday = new Date(now);
  monday.setHours(12, 0, 0, 0);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return {
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
      label: new Intl.DateTimeFormat("en", { weekday: "short" })
        .format(d)
        .slice(0, 1),
      dateLabel: new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
      }).format(d),
    };
  });
}
function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) =>
      i === 0 ? j : j === 0 ? i : 0,
    ),
  );
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}
function matchesSong(query, name) {
  const clean = (value) =>
    value
      .toLocaleLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const terms = clean(query).split(/\s+/).filter(Boolean),
    words = clean(name).split(/\s+/);
  return terms.every((term) =>
    words.some(
      (word) =>
        word.includes(term) ||
        (term.length >= 6 && editDistance(term, word) <= 2),
    ),
  );
}

export default function PracticeDashboard() {
  const [data, setData] = useState(EMPTY),
    [ready, setReady] = useState(false),
    [saveState, setSaveState] = useState("loading"),
    [modal, setModal] = useState(null),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("All songs"),
    [selectedId, setSelectedId] = useState(""),
    [form, setForm] = useState({
      date: todayKey(),
      minutes: "20",
      focus: "Guitar technique",
      note: "",
    }),
    [newTitle, setNewTitle] = useState(""),
    [linkDraft, setLinkDraft] = useState([]),
    [linkError, setLinkError] = useState(""),
    [editDraft, setEditDraft] = useState({ name: "", goal: "", notes: "" });
  useEffect(() => {
    let active = true;
    (async () => {
      let stored;
      try {
        stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      } catch {}
      if (stored && Array.isArray(stored.songs)) {
        const previousEmptySetup =
          stored.songs.length === 0 &&
          (!stored.sessions || stored.sessions.length === 0);
        const restored = previousEmptySetup
          ? structuredClone(PRACTICE_SEED)
          : {
              songs: stored.songs.map((song) => ({
                ...song,
                links: Array.isArray(song.links) ? song.links : [],
              })),
              sessions: stored.sessions || [],
            };
        if (active) {
          setData(restored);
          setSaveState("offline");
          setReady(true);
        }
        return;
      }
      try {
        const response = await fetch("/api/practice");
        if (!response.ok) throw new Error();
        const value = await response.json();
        if (
          active &&
          Array.isArray(value.songs) &&
          Array.isArray(value.sessions)
        ) {
          setData({
            songs: value.songs.map((song) => ({
              ...song,
              links: Array.isArray(song.links) ? song.links : [],
            })),
            sessions: value.sessions,
          });
          localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
          setSaveState("saved");
        }
      } catch {
        if (active) {
          setData(structuredClone(PRACTICE_SEED));
          setSaveState("offline");
        }
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    let active = true;
    setSaveState("saving");
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/practice", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!response.ok) throw new Error();
        if (active) setSaveState("saved");
      } catch {
        if (active) setSaveState("offline");
      }
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [data, ready]);
  const songs = data.songs || [],
    sessions = data.sessions || [];
  const days = useMemo(() => weekDays(), []),
    weekSet = new Set(days.map((d) => d.key));
  const weeklyMinutes = sessions
    .filter((s) => weekSet.has(s.date))
    .reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);
  const sessionCount = sessions.filter((s) => weekSet.has(s.date)).length;
  const recentSessions = [...sessions]
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, 4);
  const chart = days.map((d) => ({
    ...d,
    minutes: sessions
      .filter((s) => s.date === d.key)
      .reduce((sum, s) => sum + (Number(s.minutes) || 0), 0),
  }));
  const maxMinutes = Math.max(30, ...chart.map((d) => d.minutes));
  const readyCount = songs.filter(
    (s) => readiness(s) === "Performance ready",
  ).length;
  const focusSongs = [...songs]
    .filter((s) => readiness(s) !== "Performance ready")
    .sort((a, b) =>
      (a.lastPracticed || "0000").localeCompare(b.lastPracticed || "0000"),
    )
    .slice(0, 3);
  const filteredSongs = songs.filter(
    (s) =>
      matchesSong(query, s.name) &&
      (filter === "All songs" || readiness(s) === filter),
  );
  const streak = useMemo(() => {
    const practiced = new Set(sessions.map((s) => s.date));
    let count = 0;
    for (let offset = 0; offset < 366; offset++) {
      const d = new Date();
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() - offset);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if (practiced.has(key)) count++;
      else if (offset === 0) continue;
      else break;
    }
    return count;
  }, [sessions]);
  function editSong(id, changes) {
    setData((current) => ({
      ...current,
      songs: current.songs.map((song) =>
        song.id === id ? { ...song, ...changes } : song,
      ),
    }));
  }
  function openLog(songId = "") {
    setSelectedId(songId || songs[0]?.id || "");
    setForm({
      date: todayKey(),
      minutes: "20",
      focus: "Guitar technique",
      note: "",
    });
    setModal("log");
  }
  function saveSession(event) {
    event.preventDefault();
    const song = songs.find((s) => s.id === selectedId);
    if (!song) return;
    const minutes = Math.min(600, Math.max(1, Number(form.minutes) || 1));
    const session = {
      id: crypto.randomUUID(),
      songId: song.id,
      songName: song.name,
      date: form.date || todayKey(),
      minutes,
      focus: form.focus,
      note: form.note.trim(),
    };
    setData((current) => ({
      ...current,
      sessions: [...current.sessions, session],
      songs: current.songs.map((item) =>
        item.id === song.id ? { ...item, lastPracticed: session.date } : item,
      ),
    }));
    setModal(null);
  }
  function addSong(event) {
    event.preventDefault();
    const name = newTitle.trim();
    if (!name) return;
    const song = {
      id: crypto.randomUUID(),
      name,
      guitarProgress: "Left to Learn",
      lyricsProgress: "Left to Learn",
      jammedWithBand: "No",
      lastPracticed: null,
      goal: "",
      notes: "",
      links: [],
    };
    setData((current) => ({ ...current, songs: [song, ...current.songs] }));
    setNewTitle("");
    setModal(null);
  }
  function openEdit(song) {
    setSelectedId(song.id);
    setEditDraft({
      name: song.name || "",
      goal: song.goal || "",
      notes: song.notes || "",
    });
    setModal("edit");
  }
  function saveSongEdit(event) {
    event.preventDefault();
    editSong(selectedId, {
      name: editDraft.name.trim(),
      goal: editDraft.goal.trim(),
      notes: editDraft.notes.trim(),
    });
    setModal(null);
  }
  function removeSong() {
    setData((current) => ({
      ...current,
      songs: current.songs.filter((song) => song.id !== selectedId),
    }));
    setModal(null);
  }
  function openLinks(song) {
    setSelectedId(song.id);
    setLinkDraft(
      Array.isArray(song.links) ? song.links.map((link) => ({ ...link })) : [],
    );
    setLinkError("");
    setModal("links");
  }
  function saveLinks(event) {
    event.preventDefault();
    const links = linkDraft
      .filter((link) => link.label.trim() && link.url.trim())
      .map((link) => ({
        ...link,
        label: link.label.trim(),
        url: link.url.trim(),
      }));
    if (
      links.some((link) => {
        try {
          return !["http:", "https:"].includes(new URL(link.url).protocol);
        } catch {
          return true;
        }
      })
    ) {
      setLinkError("Use a full http or https link for each resource.");
      return;
    }
    editSong(selectedId, { links });
    setModal(null);
  }
  const formatSaved =
    saveState === "saving"
      ? "Saving…"
      : saveState === "offline"
        ? "Saved on this device"
        : "All changes saved";
  return (
    <main className="practice-page">
      <Breadcrumbs current="SONG PRACTICE" />
      <PageIntro
        className="practice-heading"
        eyebrow="MAKE EACH SESSION COUNT"
        title={
          <>
            Your practice, <em>in tune.</em>
          </>
        }
        description="Excel song records and your practice sessions are stored as JSON on this device."
      >
        <div className="practice-heading-actions">
          <span className="saved-status">
            <i className={saveState === "saved" ? "saved-dot" : ""} />
            {formatSaved}
          </span>
          <button className="practice-primary" onClick={() => openLog()}>
            <Plus size={16} /> Log practice
          </button>
        </div>
      </PageIntro>
      <section className="practice-kpis">
        <article>
          <span className="kpi-icon">
            <Music2 size={17} />
          </span>
          <div>
            <span>SONGS IN ROTATION</span>
            <b>{songs.length}</b>
            <small>Keep your set moving</small>
          </div>
        </article>
        <article>
          <span className="kpi-icon ready-icon">
            <Check size={17} />
          </span>
          <div>
            <span>PERFORMANCE READY</span>
            <b>
              {readyCount}
              <i> / {songs.length}</i>
            </b>
            <small>Guitar, lyrics & band run</small>
          </div>
        </article>
        <article>
          <span className="kpi-icon time-icon">
            <Clock3 size={17} />
          </span>
          <div>
            <span>THIS WEEK</span>
            <b>
              {weeklyMinutes}
              <i> min</i>
            </b>
            <small>
              {sessionCount} {sessionCount === 1 ? "session" : "sessions"}{" "}
              logged
            </small>
          </div>
        </article>
        <article>
          <span className="kpi-icon streak-icon">
            <Flame size={17} />
          </span>
          <div>
            <span>PRACTICE STREAK</span>
            <b>
              {streak}
              <i> {streak === 1 ? "day" : "days"}</i>
            </b>
            <small>
              {streak ? "Keep the rhythm going" : "Start with one song today"}
            </small>
          </div>
        </article>
      </section>
      <section className="practice-insights">
        <Card as="article" className="practice-panel activity-panel">
          <div className="panel-heading">
            <div>
              <h2>Practice activity</h2>
              <p>Your logged minutes this week</p>
            </div>
            <span className="panel-period">
              <CalendarDays size={14} /> This week
            </span>
          </div>
          <div
            className="practice-chart"
            role="img"
            aria-label={`Practice minutes by day this week: ${chart.map((d) => `${d.dateLabel} ${d.minutes} minutes`).join(", ")}`}
          >
            <div className="chart-grid">
              <i />
              <i />
              <i />
            </div>
            {chart.map((day) => (
              <div
                className="chart-day"
                key={day.key}
                title={`${day.dateLabel}: ${day.minutes} min`}
              >
                <div className="bar-track">
                  <i
                    className={day.key === todayKey() ? "today-bar" : ""}
                    style={{
                      height: `${day.minutes ? Math.max(7, (day.minutes / maxMinutes) * 100) : 2}%`,
                    }}
                  />
                </div>
                <span>{day.label}</span>
              </div>
            ))}
          </div>
          {sessionCount === 0 && (
            <div className="chart-empty">
              Your first practice log will show up here.
            </div>
          )}
        </Card>
        <Card as="article" className="practice-panel focus-panel">
          <div className="panel-heading">
            <div>
              <h2>Up next</h2>
              <p>Songs that could use a little love</p>
            </div>
            <span className="focus-badge">
              <Target size={14} />
              {focusSongs.length} to focus
            </span>
          </div>
          {focusSongs.length ? (
            focusSongs.map((song) => (
              <div className="focus-song" key={song.id}>
                <span className="focus-music">
                  <Music2 size={15} />
                </span>
                <div className="focus-copy">
                  <b>{song.name}</b>
                  <span>
                    {song.goal ||
                      `${readiness(song)} · last practiced ${displayDate(song.lastPracticed)}`}
                  </span>
                </div>
                <button
                  aria-label={`Log practice for ${song.name}`}
                  onClick={() => openLog(song.id)}
                >
                  <Plus size={15} />
                </button>
              </div>
            ))
          ) : (
            <div className="focus-empty">
              Add a song to build your practice queue.
            </div>
          )}
        </Card>
      </section>
      <section className="practice-library">
        <div className="library-heading">
          <div>
            <h2>Your songs</h2>
            <p>
              Manage the songs from your Excel tracker: update progress and
              practice goals as you learn.
            </p>
          </div>
          <button
            className="practice-outline"
            onClick={() => {
              setNewTitle("");
              setModal("add");
            }}
          >
            <Plus size={15} /> Add song
          </button>
        </div>
        <div className="library-tools">
          <label className="practice-search">
            <Search size={15} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search songs"
            />
          </label>
          <label className="practice-filter">
            <span>{filter}</span>
            <ChevronDown size={14} />
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option>All songs</option>
              <option>Performance ready</option>
              <option>Needs band jam</option>
              <option>In progress</option>
              <option>Not started</option>
            </select>
          </label>
          <span className="song-count">{filteredSongs.length} songs</span>
        </div>
        <div className="song-table-wrap">
          <table className="song-table">
            <thead>
              <tr>
                <th>SONG</th>
                <th>GUITAR</th>
                <th>LYRICS</th>
                <th>SET STATUS</th>
                <th>LINKS</th>
                <th>LAST PRACTICED</th>
                <th>NEXT PRACTICE GOAL</th>
                <th>SONG INFO</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filteredSongs.map((song) => (
                <tr key={song.id}>
                  <td>
                    <b className="song-title">{song.name}</b>
                    {song.notes && (
                      <small className="song-note">{song.notes}</small>
                    )}
                  </td>
                  <td>
                    <select
                      aria-label={`${song.name} guitar progress`}
                      className={`progress-select ${progressClass(song.guitarProgress)}`}
                      value={song.guitarProgress || ""}
                      onChange={(e) =>
                        editSong(song.id, { guitarProgress: e.target.value })
                      }
                    >
                      {progressOptions.map((option) => (
                        <option key={option} value={option}>
                          {option || "Set status"}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <select
                      aria-label={`${song.name} lyrics progress`}
                      className={`progress-select ${progressClass(song.lyricsProgress)}`}
                      value={song.lyricsProgress || ""}
                      onChange={(e) =>
                        editSong(song.id, { lyricsProgress: e.target.value })
                      }
                    >
                      {progressOptions.map((option) => (
                        <option key={option} value={option}>
                          {option || "Set status"}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <span
                      className={`readiness-pill ${readiness(song).toLowerCase().replaceAll(" ", "-")}`}
                    >
                      {readiness(song)}
                    </span>
                    <select
                      className="band-select"
                      aria-label={`${song.name} band rehearsal`}
                      value={song.jammedWithBand || ""}
                      onChange={(e) =>
                        editSong(song.id, { jammedWithBand: e.target.value })
                      }
                    >
                      <option value="">Band run?</option>
                      <option value="Yes">Band jammed</option>
                      <option value="No">Needs band jam</option>
                    </select>
                  </td>
                  <td className="song-links-cell">
                    {(song.links || []).slice(0, 2).map((link) => (
                      <a
                        className="song-link"
                        key={link.id || link.url}
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        title={link.url}
                      >
                        {link.label}
                      </a>
                    ))}
                    {(song.links || []).length > 2 && (
                      <span className="more-links">
                        +{song.links.length - 2}
                      </span>
                    )}
                    <button
                      className="manage-links"
                      onClick={() => openLinks(song)}
                    >
                      {song.links?.length ? "Manage" : "Add link"}
                    </button>
                  </td>
                  <td className="last-practiced">
                    {displayDate(song.lastPracticed)}
                  </td>
                  <td>
                    <input
                      aria-label={`${song.name} next practice goal`}
                      className="goal-input"
                      value={song.goal || ""}
                      placeholder="Add a goal"
                      onChange={(e) =>
                        editSong(song.id, { goal: e.target.value })
                      }
                    />
                  </td>
                  <td className="song-edit-actions">
                    <button
                      className="edit-song"
                      onClick={() => openEdit(song)}
                    >
                      <Edit3 size={13} /> Edit
                    </button>
                    <button
                      className="delete-song"
                      onClick={() => {
                        setSelectedId(song.id);
                        setModal("delete");
                      }}
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </td>
                  <td>
                    <button
                      className="row-log"
                      onClick={() => openLog(song.id)}
                    >
                      Log <Plus size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredSongs.length === 0 && (
            <div className="no-songs">
              {songs.length
                ? "No songs match that search."
                : "Add your first song to start tracking."}
            </div>
          )}
        </div>
      </section>
      <section className="recent-practice">
        <div className="library-heading">
          <div>
            <h2>Recent sessions</h2>
            <p>A quick look at the work you’ve put in.</p>
          </div>
        </div>
        {recentSessions.length ? (
          <div className="recent-list">
            {recentSessions.map((session) => (
              <article key={session.id}>
                <span className="recent-icon">
                  <Activity size={15} />
                </span>
                <div>
                  <b>
                    {session.songName ||
                      songs.find((s) => s.id === session.songId)?.name ||
                      "Practice session"}
                  </b>
                  <span>
                    {session.focus}
                    {session.note ? ` · ${session.note}` : ""}
                  </span>
                </div>
                <span className="recent-date">{displayDate(session.date)}</span>
                <b className="recent-minutes">{session.minutes} min</b>
              </article>
            ))}
          </div>
        ) : (
          <div className="recent-empty">
            Your practice history will build here as you log sessions.
          </div>
        )}
      </section>
      {modal && (
        <div
          className="practice-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <section
            className="practice-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="practice-modal-title"
          >
            <div className="modal-head">
              <div>
                <span className="modal-eyebrow">
                  {modal === "links"
                    ? "SONG RESOURCES"
                    : modal === "edit"
                      ? "EDIT SONG"
                      : modal === "delete"
                        ? "REMOVE SONG"
                        : "TONEWOOD PRACTICE LOG"}
                </span>
                <h2 id="practice-modal-title">
                  {modal === "log"
                    ? "Log a session"
                    : modal === "add"
                      ? "Add a song"
                      : modal === "edit"
                        ? "Edit song details"
                        : modal === "delete"
                          ? "Delete this song?"
                          : "Song links"}
                </h2>
              </div>
              <button
                className="modal-close"
                onClick={() => setModal(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            {modal === "log" ? (
              <form onSubmit={saveSession}>
                <label>
                  Song
                  <select
                    required
                    value={selectedId}
                    onChange={(e) => setSelectedId(e.target.value)}
                  >
                    {songs.map((song) => (
                      <option key={song.id} value={song.id}>
                        {song.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="form-row">
                  <label>
                    Date
                    <input
                      type="date"
                      required
                      value={form.date}
                      onChange={(e) =>
                        setForm({ ...form, date: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Minutes
                    <input
                      type="number"
                      required
                      min="1"
                      max="600"
                      value={form.minutes}
                      onChange={(e) =>
                        setForm({ ...form, minutes: e.target.value })
                      }
                    />
                  </label>
                </div>
                <label>
                  What did you practice?
                  <select
                    value={form.focus}
                    onChange={(e) =>
                      setForm({ ...form, focus: e.target.value })
                    }
                  >
                    <option>Guitar technique</option>
                    <option>Lyrics & vocals</option>
                    <option>Full song run</option>
                    <option>Band rehearsal</option>
                    <option>Chord changes</option>
                    <option>Other</option>
                  </select>
                </label>
                <label>
                  Quick note <span className="optional-label">OPTIONAL</span>
                  <textarea
                    rows="3"
                    placeholder="What felt better? What should you work on next?"
                    value={form.note}
                    onChange={(e) => setForm({ ...form, note: e.target.value })}
                  />
                </label>
                <div className="modal-actions">
                  <button
                    type="button"
                    className="practice-cancel"
                    onClick={() => setModal(null)}
                  >
                    Cancel
                  </button>
                  <button
                    className="practice-primary"
                    type="submit"
                    disabled={!songs.length}
                  >
                    Save session
                  </button>
                </div>
              </form>
            ) : modal === "add" ? (
              <form onSubmit={addSong}>
                <label>
                  Song name
                  <input
                    autoFocus
                    maxLength="90"
                    required
                    placeholder="e.g. Sweet Child O’ Mine"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                  />
                </label>
                <p className="add-song-note">
                  We’ll add it to your rotation with guitar and lyrics marked
                  “Left to Learn.” You can change progress any time.
                </p>
                <div className="modal-actions">
                  <button
                    type="button"
                    className="practice-cancel"
                    onClick={() => setModal(null)}
                  >
                    Cancel
                  </button>
                  <button className="practice-primary" type="submit">
                    Add to songs
                  </button>
                </div>
              </form>
            ) : modal === "edit" ? (
              <form onSubmit={saveSongEdit}>
                <label>
                  Song name
                  <input
                    autoFocus
                    required
                    maxLength="90"
                    value={editDraft.name}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, name: e.target.value })
                    }
                  />
                </label>
                <label>
                  Next practice focus
                  <input
                    maxLength="140"
                    placeholder="e.g. Smooth the chorus changes"
                    value={editDraft.goal}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, goal: e.target.value })
                    }
                  />
                </label>
                <label>
                  Notes
                  <textarea
                    rows="3"
                    maxLength="500"
                    placeholder="Add a reminder or context for this song"
                    value={editDraft.notes}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, notes: e.target.value })
                    }
                  />
                </label>
                <div className="modal-actions">
                  <button
                    type="button"
                    className="practice-cancel"
                    onClick={() => setModal(null)}
                  >
                    Cancel
                  </button>
                  <button className="practice-primary" type="submit">
                    Save song
                  </button>
                </div>
              </form>
            ) : modal === "delete" ? (
              <div className="delete-confirm">
                <p>
                  Remove{" "}
                  <b>
                    {songs.find((song) => song.id === selectedId)?.name ||
                      "this song"}
                  </b>{" "}
                  from your library? Its past practice sessions will stay in
                  your history.
                </p>
                <div className="modal-actions">
                  <button
                    className="practice-cancel"
                    onClick={() => setModal(null)}
                  >
                    Keep song
                  </button>
                  <button className="confirm-delete" onClick={removeSong}>
                    Delete song
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={saveLinks}>
                <p className="add-song-note">
                  Add useful references for{" "}
                  {songs.find((song) => song.id === selectedId)?.name ||
                    "this song"}
                  —video lessons, recordings, lyrics, or chord sheets.
                </p>
                {linkDraft.map((link, index) => (
                  <div className="link-editor-row" key={link.id}>
                    <div className="form-row">
                      <label>
                        Link label
                        <input
                          required
                          placeholder="e.g. Live version"
                          maxLength="40"
                          value={link.label}
                          onChange={(e) =>
                            setLinkDraft((current) =>
                              current.map((item, i) =>
                                i === index
                                  ? { ...item, label: e.target.value }
                                  : item,
                              ),
                            )
                          }
                        />
                      </label>
                      <label>
                        URL
                        <input
                          required
                          type="url"
                          pattern="https?://.+"
                          placeholder="https://…"
                          value={link.url}
                          onChange={(e) =>
                            setLinkDraft((current) =>
                              current.map((item, i) =>
                                i === index
                                  ? { ...item, url: e.target.value }
                                  : item,
                              ),
                            )
                          }
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      className="remove-link"
                      onClick={() =>
                        setLinkDraft((current) =>
                          current.filter((_, i) => i !== index),
                        )
                      }
                    >
                      Remove link
                    </button>
                  </div>
                ))}
                {linkError && <small className="link-error">{linkError}</small>}
                <button
                  type="button"
                  className="add-link-row"
                  onClick={() =>
                    setLinkDraft((current) => [
                      ...current,
                      { id: crypto.randomUUID(), label: "", url: "" },
                    ])
                  }
                >
                  <Plus size={14} /> Add another link
                </button>
                <div className="modal-actions">
                  <button
                    type="button"
                    className="practice-cancel"
                    onClick={() => setModal(null)}
                  >
                    Cancel
                  </button>
                  <button className="practice-primary" type="submit">
                    Save links
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
