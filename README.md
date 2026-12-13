# Tonewood

Tonewood is a browser-based guitar practice companion. It combines chord
exploration, camera-based gesture playing, song practice tracking, and a
recurring learning planner.

## Features

- **Chord Finder** — Explore chords using a guitar or bass fretboard, or a piano
  keyboard. The app analyzes selected notes, shows likely chord names and
  alternatives, and can play them using Web Audio.
- **Gesture Synth** — Use a camera and hand gestures to play notes. Moving your
  hand selects notes and octaves; pinching plays a note. Choose a guitar or
  piano sound. Hand tracking runs in the browser using MediaPipe Tasks Vision;
  video is not uploaded or recorded by the app.
- **Practice Dashboard** — Track songs, guitar and lyric progress, band
  readiness, goals, resource links, and logged practice sessions. The dashboard
  includes weekly activity, focus suggestions, and recent sessions.
- **Learning Planner** — Create recurring guitar, vocal, music theory, or song
  practice routines. View them in a weekly or monthly calendar, mark sessions
  complete, and attach notes and learning links.

## Tech Stack

- React 18, React Router, and Vite
- Tailwind CSS 3
- Lucide React icons
- MediaPipe Tasks Vision for hand tracking
- Node.js and Express for the development API
- JSON and browser `localStorage` for practice data

There is no MongoDB connection in the current implementation.

## Project Layout

```text
client/
  api/                 Vercel serverless API handlers
  public/mediapipe/    Hand-tracking model and WASM assets
  shared/              Chord analysis logic and tests
  src/
    components/        Shared navigation components
    features/          Practice tracker seed data
    pages/             Chord Finder, Gesture Synth, Practice, and Learn screens
    styles/            Tailwind component styles
  package.json
server/
  controllers/         Express request handlers
  models/              File-backed practice data access
  routes/              Health, analysis, and practice API routes
  dev.js               Starts the API and Vite together
  practice-data.json   Development practice tracker data
  package.json
```

## Run Locally

Use Use Node.js 18 or newer. From the repository root, install both packages:

```bash
npm install --prefix client
npm install --prefix server
```

Start the app and API together:

```bash
npm --prefix server run dev
```

The launcher prints the frontend and API URLs. The frontend normally starts at
`http://localhost:5180` and the API at `http://localhost:3101`; if either port
is busy, it selects another available port.

To run the services separately, start the API with `npm --prefix server start`
and the frontend with `npm --prefix client run dev`. Vite proxies `/api`
requests to the API.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Returns `{ "ok": true }` when the Express API is running. |
| `POST` | `/api/analyze` | Analyzes selected fretboard frets/tuning or MIDI pitches and returns chord candidates, note names, and a note count. |
| `GET` | `/api/practice` | Loads practice songs and sessions from the development JSON file. |
| `PUT` | `/api/practice` | Saves a `{ "songs": [], "sessions": [] }` practice tracker payload. |

Chord analysis accepts either a `pitches` array of MIDI note numbers or
`frets` and `tuning` arrays. The shared chord analysis module also runs in the
client so the chord finder can display results without waiting for the API.

## Data and Deployment Notes

- The learning planner stores routines and check-ins in browser `localStorage`.
- The practice dashboard uses browser storage as a local fallback and uses
  `server/practice-data.json` when the Express API is available.
- The Vercel configuration builds the client as a single-page app. Its chord
  analysis function is in `client/api/analyze.js`. The Vercel practice handler
  currently returns `503`, so deployed practice data is stored in the browser,
  not in the development JSON file.
- The gesture synth needs camera permission and a secure context, such as
  `localhost` or HTTPS.

## Styling

Tailwind is configured in `client/tailwind.config.js` and processed by
PostCSS. Existing component selectors and responsive breakpoints are retained
in the style files to preserve the app's visual design; their declarations use
Tailwind `@apply` utilities. Shared navigation and some page elements also use
Tailwind utility classes directly in JSX.

## Useful Commands

```bash
npm --prefix client test               # Run chord analysis tests
npm --prefix client run build          # Build the frontend
npm --prefix client run format:check   # Check client formatting
npm --prefix server run format:check   # Check server formatting
```
