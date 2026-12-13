import React, { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Edit3,
  ExternalLink,
  Music2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import Breadcrumbs from "../components/navigation/Breadcrumbs.jsx";
import Card from "../components/ui/Card.jsx";
import PageIntro from "../components/ui/PageIntro.jsx";
import "../styles/learn.css";

const KEY = "tonewood-learning-routines-v1",
  CHECK_KEY = "tonewood-learning-checks-v1";
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const AREAS = ["Guitar", "Vocals", "Music theory", "Song practice"];
const AREA_CARD = {
  Guitar: "border-[#eee4d9] border-l-[#a77c5c] bg-[#f8f4ef]",
  Vocals: "border-[#eee2ed] border-l-[#99769b] bg-[#f8f3f8]",
  "Music theory": "border-[#e3e9f3] border-l-[#778ca9] bg-[#f2f5fa]",
  "Song practice": "border-[#e2eadf] border-l-[#7d9b72] bg-[#f1f5f0]",
};
const AREA_DOT = {
  Guitar: "bg-[#a77c5c]",
  Vocals: "bg-[#99769b]",
  "Music theory": "bg-[#778ca9]",
  "Song practice": "bg-[#7d9b72]",
};
const today = () => {
  const d = new Date();
  return keyOf(d);
};
const keyOf = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (date, n) => {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
};
const startMonday = (date) => {
  const d = new Date(date);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
};
const mondayIndex = (date) => (date.getDay() + 6) % 7;
const dateLabel = (date) =>
  new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(
    date,
  );
const occurrenceKey = (date, id) => `${keyOf(date)}:${id}`;
const defaultDraft = (category = "Guitar") => ({
  title: category === "Vocals" ? "Vocal warm-up" : "Guitar practice",
  category,
  days: [0, 2, 4],
  time: "18:00",
  minutes: 25,
  note: "",
  links: [],
});

export default function LearnPlanner() {
  const [routines, setRoutines] = useState([]),
    [checks, setChecks] = useState({}),
    [loaded, setLoaded] = useState(false),
    [offset, setOffset] = useState(0),
    [view, setView] = useState("week"),
    [modal, setModal] = useState(false),
    [draft, setDraft] = useState(defaultDraft()),
    [editing, setEditing] = useState(null),
    [pendingDelete, setPendingDelete] = useState(""),
    [linkError, setLinkError] = useState("");
  useEffect(() => {
    try {
      const r = JSON.parse(localStorage.getItem(KEY) || "[]"),
        c = JSON.parse(localStorage.getItem(CHECK_KEY) || "{}");
      setRoutines(Array.isArray(r) ? r : []);
      setChecks(c && typeof c === "object" ? c : {});
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(KEY, JSON.stringify(routines));
    localStorage.setItem(CHECK_KEY, JSON.stringify(checks));
  }, [routines, checks, loaded]);
  const anchor = useMemo(
    () => addDays(startMonday(new Date()), offset * 7),
    [offset],
  );
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(anchor, i)),
    [anchor],
  );
  const monthDays = useMemo(() => {
    const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 12),
      start = startMonday(first);
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [anchor]);
  const weekEvents = days.flatMap((date) =>
    routines
      .filter((r) => r.days?.includes(mondayIndex(date)))
      .map((r) => ({
        routine: r,
        date,
        done: !!checks[occurrenceKey(date, r.id)],
      })),
  );
  const completeCount = weekEvents.filter((e) => e.done).length,
    plannedMinutes = weekEvents.reduce(
      (n, e) => n + Number(e.routine.minutes || 0),
      0,
    ),
    doneMinutes = weekEvents
      .filter((e) => e.done)
      .reduce((n, e) => n + Number(e.routine.minutes || 0), 0);
  const periodLabel =
    view === "week"
      ? `${dateLabel(days[0])} – ${dateLabel(days[6])}, ${days[6].getFullYear()}`
      : new Intl.DateTimeFormat("en", {
          month: "long",
          year: "numeric",
        }).format(anchor);
  function toggle(date, routine) {
    const key = occurrenceKey(date, routine.id);
    setChecks((current) => ({ ...current, [key]: !current[key] }));
  }
  function newRoutine(category = "Guitar") {
    setEditing(null);
    setDraft(defaultDraft(category));
    setLinkError("");
    setModal(true);
  }
  function editRoutine(routine) {
    setEditing(routine.id);
    setDraft({
      ...routine,
      days: [...(routine.days || [])],
      links: (routine.links || []).map((link) => ({ ...link })),
    });
    setLinkError("");
    setModal(true);
  }
  function saveRoutine(event) {
    event.preventDefault();
    const links = draft.links
      .filter((l) => l.label.trim() && l.url.trim())
      .map((l) => ({ ...l, label: l.label.trim(), url: l.url.trim() }));
    if (
      links.some((l) => {
        try {
          return !["http:", "https:"].includes(new URL(l.url).protocol);
        } catch {
          return true;
        }
      })
    ) {
      setLinkError("Use a full http or https link for each resource.");
      return;
    }
    const value = {
      ...draft,
      id: editing || crypto.randomUUID(),
      days: [...draft.days].sort(),
      minutes: Number(draft.minutes) || 15,
      links,
    };
    setRoutines((current) =>
      editing
        ? current.map((item) => (item.id === editing ? value : item))
        : [...current, value],
    );
    setModal(false);
  }
  function deleteRoutine() {
    setRoutines((current) =>
      current.filter((item) => item.id !== pendingDelete),
    );
    setPendingDelete("");
    setModal(false);
  }
  function eventCard(routine, date, compact = false) {
    const done = !!checks[occurrenceKey(date, routine.id)];
    return (
      <article
        className={`relative flex min-w-0 items-start gap-1.5 rounded-md border border-l-[3px] p-2 ${AREA_CARD[routine.category] || AREA_CARD.Guitar} ${compact ? "gap-1 p-[3px_4px]" : ""}`}
        key={`${keyOf(date)}-${routine.id}`}
      >
        <button
          className={`grid h-[15px] w-[15px] flex-none place-items-center rounded border p-0 text-white ${done ? "border-[#729469] bg-[#729469]" : "border-[#d9cbbd] bg-white"}`}
          aria-label={
            done ? "Mark routine incomplete" : "Mark routine complete"
          }
          onClick={() => toggle(date, routine)}
        >
          {done ? <Check size={13} /> : null}
        </button>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <b
            className={`overflow-hidden text-ellipsis text-[9px] font-semibold leading-[1.3] text-[#594431] ${done ? "text-[#9d9285] line-through" : ""} ${compact ? "text-[8px]" : ""}`}
            title={routine.title}
          >
            {routine.title}
          </b>
          {!compact && (
            <span className="flex items-center gap-[3px] text-[8px] text-[#a0907f]">
              <Clock3 size={11} />
              {routine.time || "Any time"} · {routine.minutes} min
            </span>
          )}
          {!compact && routine.note && (
            <small className="text-[8px] leading-[1.35] text-[#978b7e]">
              {routine.note}
            </small>
          )}
          {!compact && routine.links?.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {routine.links.slice(0, 2).map((link) => (
                <a
                  key={link.id || link.url}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  title={link.url}
                >
                  {link.label}
                  <ExternalLink size={10} />
                </a>
              ))}
              {routine.links.length > 2 && (
                <span>+{routine.links.length - 2}</span>
              )}
            </div>
          )}
        </div>
        <button
          className="grid h-[23px] w-[23px] flex-none place-items-center rounded-[5px] border border-[#eee6df] bg-white text-[#8c7158] hover:opacity-100"
          aria-label={`Edit ${routine.title}`}
          onClick={() => editRoutine(routine)}
        >
          <Edit3 size={12} />
        </button>
      </article>
    );
  }
  return (
    <main className="mx-auto max-w-[1320px] px-9 pb-[52px] pt-6 text-[#49372a] max-[900px]:px-[22px] max-[600px]:px-[14px] max-[600px]:pb-[34px] max-[600px]:pt-4">
      <Breadcrumbs current="LEARNING PLAN" />
      <PageIntro
        className="my-[27px] mb-6 flex items-end justify-between gap-5 max-[600px]:my-[22px] max-[600px]:mb-4 max-[600px]:flex-col max-[600px]:items-start"
        eyebrow="A LITTLE PRACTICE, OFTEN"
        eyebrowClassName="flex items-center gap-[9px] text-[10px] font-bold tracking-[1.6px] text-[#93765e]"
        eyebrowLineClassName="h-px w-5 bg-[#a4866c]"
        title={
          <>
            Build your{" "}
            <em className="font-medium not-italic text-[#9a6d4c]">
              music routine.
            </em>
          </>
        }
        titleClassName="my-[12px] mb-[7px] font-display text-[clamp(29px,4vw,42px)] font-bold leading-[1.12] tracking-[-1.8px] text-[#30251f] max-[600px]:text-[31px]"
        description="Plan guitar, vocals, and theory sessions. Add your own lesson links and mark each practice done."
        descriptionClassName="m-0 text-sm text-[#958678] max-[600px]:text-xs max-[600px]:leading-[1.5]"
      >
        <button
          className="flex h-[42px] cursor-pointer items-center justify-center gap-[7px] whitespace-nowrap rounded-lg border-0 bg-[#725039] px-4 text-xs font-semibold text-white hover:bg-[#593d29] max-[600px]:w-full"
          onClick={() => newRoutine()}
        >
          <Plus size={16} /> Add routine
        </button>
      </PageIntro>
      <section className="mb-[15px] grid grid-cols-4 gap-3 max-[900px]:grid-cols-2 max-[600px]:gap-2">
        <article className="flex min-h-[100px] flex-col gap-1 rounded-[10px] border border-[#ece7e0] border-t-[3px] border-t-[#a87b59] bg-white px-4 py-[14px] shadow-[0_5px_16px_#49341b08] max-[600px]:min-h-[88px] max-[600px]:p-[11px]">
          <span className="text-[8px] font-bold tracking-[1px] text-[#97897c]">
            SESSIONS PLANNED
          </span>
          <b className="font-display text-2xl leading-[1.1] text-[#48382b]">
            {weekEvents.length}
          </b>
          <small className="text-[10px] text-[#a2968b]">This week</small>
        </article>
        <article className="flex min-h-[100px] flex-col gap-1 rounded-[10px] border border-[#ece7e0] border-t-[3px] border-t-[#d39b5c] bg-white px-4 py-[14px] shadow-[0_5px_16px_#49341b08] max-[600px]:min-h-[88px] max-[600px]:p-[11px]">
          <span className="text-[8px] font-bold tracking-[1px] text-[#97897c]">
            MINUTES ON THE PLAN
          </span>
          <b className="font-display text-2xl leading-[1.1] text-[#48382b]">
            {plannedMinutes}
            <i className="font-sans text-[11px] font-medium not-italic text-[#9d9084]">
              {" "}
              min
            </i>
          </b>
          <small className="text-[10px] text-[#a2968b]">
            Across your weekly routine
          </small>
        </article>
        <article className="flex min-h-[100px] flex-col gap-1 rounded-[10px] border border-[#ece7e0] border-t-[3px] border-t-[#729469] bg-white px-4 py-[14px] shadow-[0_5px_16px_#49341b08] max-[600px]:min-h-[88px] max-[600px]:p-[11px]">
          <span className="text-[8px] font-bold tracking-[1px] text-[#97897c]">
            SESSIONS COMPLETED
          </span>
          <b className="font-display text-2xl leading-[1.1] text-[#48382b]">
            {completeCount}
            <i className="font-sans text-[11px] font-medium not-italic text-[#9d9084]">
              {" "}
              / {weekEvents.length}
            </i>
          </b>
          <small className="text-[10px] text-[#a2968b]">
            {doneMinutes} minutes checked off
          </small>
        </article>
        <article className="flex min-h-[100px] flex-col gap-1 rounded-[10px] border border-[#ece7e0] border-t-[3px] border-t-[#907eb0] bg-white px-4 py-[14px] shadow-[0_5px_16px_#49341b08] max-[600px]:min-h-[88px] max-[600px]:p-[11px]">
          <span className="text-[8px] font-bold tracking-[1px] text-[#97897c]">
            MAKE IT A HABIT
          </span>
          <b className="font-display text-2xl leading-[1.1] text-[#48382b]">
            {routines.length
              ? `${routines.length} routine${routines.length === 1 ? "" : "s"}`
              : "Start small"}
          </b>
          <small className="text-[10px] text-[#a2968b]">
            {routines.length
              ? "Your weekly rhythm"
              : "Try a short guitar or vocal block"}
          </small>
        </article>
      </section>
      <section className="rounded-[11px] border border-[#ece7e0] bg-white shadow-[0_5px_18px_#49341b08]">
        <div className="flex min-h-[70px] items-center justify-between gap-3 border-b border-[#f0ece7] px-4 py-[13px] max-[600px]:flex-col max-[600px]:items-start">
          <div className="flex items-center gap-[11px]">
            <span className="grid h-9 w-9 place-items-center rounded-[9px] bg-[#f5eee7] text-[#856044]">
              <CalendarDays size={18} />
            </span>
            <div>
              <h2 className="m-0 font-display text-[15px] font-bold text-[#4b392b]">
                {periodLabel}
              </h2>
              <p className="mt-1 mb-0 text-[10px] text-[#a0958a]">
                {view === "week"
                  ? "Your weekly learning schedule"
                  : "A month at a glance"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 max-[600px]:w-full">
            <div className="mr-[5px] flex rounded-[7px] bg-[#f7f4f0] p-[3px] max-[600px]:mr-auto">
              <button
                className={`h-[29px] cursor-pointer rounded-[5px] border-0 bg-transparent px-[9px] font-sans text-[10px] text-[#887665] ${view === "week" ? "bg-white text-[#664832] shadow-[0_1px_4px_#28180e12]" : ""}`}
                onClick={() => setView("week")}
              >
                Week
              </button>
              <button
                className={`h-[29px] cursor-pointer rounded-[5px] border-0 bg-transparent px-[9px] font-sans text-[10px] text-[#887665] ${view === "month" ? "bg-white text-[#664832] shadow-[0_1px_4px_#28180e12]" : ""}`}
                onClick={() => setView("month")}
              >
                Month
              </button>
            </div>
            <button
              className="h-[29px] cursor-pointer rounded-[5px] border border-[#ece6df] bg-white px-[9px] font-sans text-[10px] text-[#887665] hover:bg-[#faf7f3]"
              onClick={() => setOffset(0)}
            >
              Today
            </button>
            <button
              className="grid h-[29px] w-[29px] cursor-pointer place-items-center rounded-[5px] border border-[#ece6df] bg-white p-0 text-[#887665] hover:bg-[#faf7f3]"
              aria-label="Previous"
              onClick={() => setOffset((current) => current - 1)}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              className="grid h-[29px] w-[29px] cursor-pointer place-items-center rounded-[5px] border border-[#ece6df] bg-white p-0 text-[#887665] hover:bg-[#faf7f3]"
              aria-label="Next"
              onClick={() => setOffset((current) => current + 1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
        {view === "week" ? (
          <div className="grid min-h-[257px] grid-cols-7 max-[900px]:grid-cols-4 max-[600px]:grid-cols-2">
            {days.map((date, i) => {
              const scheduled = routines.filter((r) => r.days?.includes(i));
              const isToday = keyOf(date) === today();
              return (
                <section
                  className={`min-w-0 border-r border-[#f0ece7] max-[900px]:min-h-[170px] max-[900px]:nth-[4]:border-r-0 max-[900px]:nth-[n+5]:border-t max-[900px]:nth-[n+5]:border-[#f0ece7] max-[600px]:min-h-[140px] max-[600px]:nth-[2n]:border-r-0 max-[600px]:nth-[4]:border-r max-[600px]:nth-[3]:border-t max-[600px]:nth-[3]:border-[#f0ece7] max-[600px]:nth-[4]:border-t max-[600px]:nth-[4]:border-[#f0ece7] ${isToday ? "" : ""}`}
                  key={keyOf(date)}
                >
                  <header
                    className={`flex h-14 items-center justify-center gap-2 border-b border-[#f0ece7] text-[#a09488] ${isToday ? "text-[#896447]" : ""}`}
                  >
                    <span
                      className={`text-[10px] ${isToday ? "font-bold" : ""}`}
                    >
                      {WEEK[i]}
                    </span>
                    <b
                      className={`grid h-[27px] w-[27px] place-items-center rounded-full font-sans text-xs font-semibold text-[#65503d] ${isToday ? "bg-[#76533b] text-white" : ""}`}
                    >
                      {date.getDate()}
                    </b>
                  </header>
                  <div className="flex flex-col gap-1.5 p-[7px] max-[600px]:p-[5px]">
                    {scheduled.length ? (
                      scheduled.map((r) => eventCard(r, date))
                    ) : (
                      <button
                        className="flex h-[27px] w-full cursor-pointer items-center justify-center gap-1 rounded-[5px] border border-dashed border-[#e9e1d8] bg-white font-sans text-[9px] text-[#a18e7d] hover:border-[#b39475] hover:text-[#79583b]"
                        onClick={() => {
                          setDraft({
                            ...defaultDraft(i === 6 ? "Vocals" : "Guitar"),
                            days: [i],
                          });
                          setEditing(null);
                          setModal(true);
                        }}
                      >
                        <Plus size={12} /> Add
                      </button>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="px-[14px] pb-[14px] max-[600px]:px-[6px] max-[600px]:pb-2">
            <div className="grid grid-cols-7">
              {WEEK.map((d) => (
                <span
                  className="py-[11px] text-center text-[9px] font-bold text-[#9f9387] max-[600px]:text-[8px]"
                  key={d}
                >
                  {d}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {monthDays.map((date) => {
                const inMonth = date.getMonth() === anchor.getMonth(),
                  scheduled = routines.filter((r) =>
                    r.days?.includes(mondayIndex(date)),
                  );
                return (
                  <section
                    className={`relative -ml-px -mt-px min-h-[76px] overflow-hidden border border-[#f0ece7] p-[5px] max-[600px]:min-h-[54px] max-[600px]:p-[3px] ${inMonth ? "" : "bg-[#fbfaf8] text-[#b9b0a5]"}`}
                    key={keyOf(date)}
                  >
                    <header className="flex h-[19px] items-center justify-between">
                      <span
                        className={`text-[9px] text-[#78695a] ${keyOf(date) === today() ? "grid h-[18px] w-[18px] place-items-center rounded-full bg-[#76533b] text-white" : ""}`}
                      >
                        {date.getDate()}
                      </span>
                      <button
                        className="grid h-[18px] w-[18px] cursor-pointer place-items-center rounded border-0 bg-transparent text-[#a28e7a] hover:bg-[#f3ece4]"
                        aria-label={`Add routine on ${dateLabel(date)}`}
                        onClick={() => {
                          setDraft({
                            ...defaultDraft(),
                            days: [mondayIndex(date)],
                          });
                          setEditing(null);
                          setModal(true);
                        }}
                      >
                        <Plus size={12} />
                      </button>
                    </header>
                    {scheduled.slice(0, 3).map((r) => eventCard(r, date, true))}
                    {scheduled.length > 3 && (
                      <small className="text-[8px] text-[#a18f7b]">
                        +{scheduled.length - 3} more
                      </small>
                    )}
                  </section>
                );
              })}
            </div>
          </div>
        )}
        {!routines.length && (
          <div className="learning-empty">
            <div className="empty-calendar-icon">
              <CalendarDays size={21} />
            </div>
            <div>
              <b>Your calendar is ready for a routine.</b>
              <span>
                Choose a few regular days for guitar or vocals. Add links to
                lessons, songs, or exercises.
              </span>
            </div>
            <button className="practice-primary" onClick={() => newRoutine()}>
              <Plus size={15} /> Create first routine
            </button>
          </div>
        )}
      </section>
      <Card className="routine-library">
        <div className="routine-library-head">
          <div>
            <h2>Your routines</h2>
            <p>Reusable sessions appear on the days you choose.</p>
          </div>
          <div className="routine-shortcuts">
            <button onClick={() => newRoutine("Guitar")}>
              <Music2 size={14} /> Guitar
            </button>
            <button onClick={() => newRoutine("Vocals")}>
              <Music2 size={14} /> Vocals
            </button>
          </div>
        </div>
        {routines.length ? (
          <div className="routine-list">
            {routines.map((r) => (
              <article key={r.id}>
                <span
                  className={`routine-dot area-${r.category.toLowerCase().replaceAll(" ", "-")}`}
                />
                <div className="routine-summary">
                  <b>{r.title}</b>
                  <span>
                    {r.category} ·{" "}
                    {(r.days || []).map((d) => WEEK[d]).join(", ")} ·{" "}
                    {r.minutes} min
                  </span>
                </div>
                <span className="routine-resource-count">
                  {r.links?.length || 0} links
                </span>
                <button
                  className="routine-edit"
                  onClick={() => editRoutine(r)}
                  aria-label={`Edit ${r.title}`}
                >
                  <Edit3 size={14} />
                </button>
                <button
                  className="routine-delete"
                  onClick={() => {
                    setPendingDelete(r.id);
                    setModal(false);
                  }}
                  aria-label={`Delete ${r.title}`}
                >
                  <Trash2 size={14} />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="routine-list-empty">
            Your routines will appear here. Create one for guitar practice,
            vocal warm-ups, or music theory.
          </div>
        )}
      </Card>
      <div className="learn-save-note">
        <Check size={13} /> Your routine and check-ins save in this browser on
        this device.
      </div>
      {modal && (
        <div
          className="practice-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModal(false);
          }}
        >
          <section
            className="practice-modal learn-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="learn-modal-title"
          >
            <div className="modal-head">
              <div>
                <span className="modal-eyebrow">WEEKLY LEARNING PLAN</span>
                <h2 id="learn-modal-title">
                  {editing ? "Edit routine" : "Create a routine"}
                </h2>
              </div>
              <button
                className="modal-close"
                onClick={() => setModal(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveRoutine}>
              <label>
                Routine name
                <input
                  required
                  maxLength="80"
                  placeholder="e.g. Vocal warm-up & scales"
                  value={draft.title}
                  onChange={(e) =>
                    setDraft({ ...draft, title: e.target.value })
                  }
                />
              </label>
              <div className="form-row">
                <label>
                  Focus area
                  <select
                    value={draft.category}
                    onChange={(e) =>
                      setDraft({ ...draft, category: e.target.value })
                    }
                  >
                    {AREAS.map((area) => (
                      <option key={area}>{area}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Duration
                  <select
                    value={draft.minutes}
                    onChange={(e) =>
                      setDraft({ ...draft, minutes: Number(e.target.value) })
                    }
                  >
                    {[10, 15, 20, 25, 30, 45, 60, 90].map((n) => (
                      <option key={n} value={n}>
                        {n} minutes
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label>Practice days</label>
              <div className="weekday-picker">
                {WEEK.map((day, i) => (
                  <label
                    className={draft.days.includes(i) ? "picked" : ""}
                    key={day}
                  >
                    <input
                      type="checkbox"
                      checked={draft.days.includes(i)}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          days: e.target.checked
                            ? [...draft.days, i]
                            : draft.days.filter((d) => d !== i),
                        })
                      }
                    />
                    {day}
                  </label>
                ))}
              </div>
              {draft.days.length === 0 && (
                <small className="link-error">Choose at least one day.</small>
              )}
              <label>
                Time <span className="optional-label">OPTIONAL</span>
                <input
                  type="time"
                  value={draft.time || ""}
                  onChange={(e) => setDraft({ ...draft, time: e.target.value })}
                />
              </label>
              <label>
                Session note <span className="optional-label">OPTIONAL</span>
                <textarea
                  rows="2"
                  maxLength="180"
                  placeholder="What will you work on?"
                  value={draft.note}
                  onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                />
              </label>
              <div className="learning-link-title">
                <div>
                  <b>Learning links</b>
                  <span>Videos, courses, exercises, or lyrics</span>
                </div>
                <button
                  className="add-link-row"
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      links: [
                        ...draft.links,
                        { id: crypto.randomUUID(), label: "", url: "" },
                      ],
                    })
                  }
                >
                  <Plus size={13} /> Add link
                </button>
              </div>
              {draft.links.map((link, i) => (
                <div className="link-editor-row" key={link.id}>
                  <div className="form-row">
                    <label>
                      Link label
                      <input
                        required
                        maxLength="40"
                        placeholder="e.g. Breath support lesson"
                        value={link.label}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            links: draft.links.map((l, n) =>
                              n === i ? { ...l, label: e.target.value } : l,
                            ),
                          })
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
                          setDraft({
                            ...draft,
                            links: draft.links.map((l, n) =>
                              n === i ? { ...l, url: e.target.value } : l,
                            ),
                          })
                        }
                      />
                    </label>
                  </div>
                  <button
                    className="remove-link"
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        links: draft.links.filter((_, n) => n !== i),
                      })
                    }
                  >
                    Remove link
                  </button>
                </div>
              ))}
              {linkError && <small className="link-error">{linkError}</small>}
              <div className="modal-actions">
                {editing && (
                  <button
                    type="button"
                    className="routine-delete-text"
                    onClick={() => {
                      setPendingDelete(editing);
                      setModal(false);
                    }}
                  >
                    Delete routine
                  </button>
                )}
                <button
                  type="button"
                  className="practice-cancel"
                  onClick={() => setModal(false)}
                >
                  Cancel
                </button>
                <button
                  className="practice-primary"
                  type="submit"
                  disabled={!draft.days.length}
                >
                  {editing ? "Save changes" : "Save routine"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {pendingDelete && (
        <div className="practice-modal-backdrop">
          <section
            className="practice-modal confirm-routine-modal"
            role="dialog"
            aria-modal="true"
          >
            <h2>Delete this routine?</h2>
            <p>
              It will be removed from your calendar. Your previous check-ins
              stay saved.
            </p>
            <div className="modal-actions">
              <button
                className="practice-cancel"
                onClick={() => setPendingDelete("")}
              >
                Keep routine
              </button>
              <button className="confirm-delete" onClick={deleteRoutine}>
                Delete routine
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
