# OmniConvert AI

A modern, all-in-one **browser-based file conversion and productivity platform** — built with
React + Vite, styled with hand-written responsive CSS, and deployed to GitHub Pages.

Every tool runs **locally in the user's browser**: PDF operations use `pdf-lib`, image work uses
the HTML canvas, audio/video transcoding uses `FFmpeg.wasm`, and the text assistant uses
transparent browser-side algorithms. **No file uploads — ever, and no backend is required: the
whole app works offline.** An optional `backend/` layer (Express + optional Gemini + optional
Postgres) exists only to power the OmniVoice assistant's AI interpretation and cross-device
history when you choose to run it; see the OmniVoice section below.

---

## Feature map

| Area | Features |
| --- | --- |
| **Home** | Premium landing page, animated gradient orbs, feature cards, login/signup navigation, responsive layout |
| **Dashboard** | Tool categories, quick access, recently processed files, processing statistics (all stored locally) |
| **PDF Tools** | Merge · Split by range · Extract pages · Delete pages · Rotate pages · Reorder pages · Download |
| **Image Converter** | JPG ⇄ PNG ⇄ WebP, preview, quality slider, transparency handling, download |
| **Image Enhancer** | Brightness / contrast / sharpness, draggable before-after comparison, full-resolution export — **labelled honestly as browser-based pixel processing, not AI** |
| **Audio Converter** | MP3 ⇄ WAV via FFmpeg.wasm, preview, duration/size info, progress, download |
| **Video Converter** | MP4 / WebM via FFmpeg.wasm, resolution selection, CRF compression slider, preview, progress, download |
| **Text Assistant** | Summarizer · Grammar fix · Paraphrase · Improve · Template-based drafting · Copy to clipboard — **labelled honestly as rule-based tools, not a live AI model** |
| **OmniVoice AI** | Full workspace (`/omni-voice`) plus the floating panel: Web Speech dictation (English + Urdu, Roman Urdu typed), TTS replies with repeat, 22-intent allowlisted command engine with follow-ups and clarifications, six-state machine, titled conversation history with search/delete/clear-all (`/voice-history`), voice settings page (`/voice-settings`), continuous-listening mode, deep-linked tool preselection, wake word “Hey Omni”, Alt+O toggle, full keyboard/screen-reader support |
| **Auth** | Clearly labelled **demo authentication** — name/email only in `localStorage`, the password is required by the form but never stored and never checked against anything (there is no backend) |

---

## Project structure

```
omniconvert-Ai/
├── .github/workflows/deploy.yml   # GitHub Pages deployment
├── .gitignore
├── README.md
├── backend/                        # OPTIONAL OmniVoice backend (not needed for GitHub Pages)
│   ├── package.json  .env.example
│   ├── src/
│   │   ├── server.js               # Express app (exported for tests)
│   │   ├── migrate.js              # idempotent voice_* schema (npm run migrate)
│   │   ├── db.js                   # lazy pg pool — DATABASE_URL absent → localStorage mode
│   │   ├── routes/omniVoice.js     # /session /interpret /chat /execute (Gemini, allowlisted)
│   │   ├── routes/persistence.js   # /history /settings (Postgres, db:false fallback)
│   │   ├── services/gemini.js      # REST generateContent, forced JSON schema
│   │   ├── services/intentSchema.js# server-side allowlist re-validation of all AI output
│   │   └── middleware/             # HMAC demo-session tokens + body validation
│   └── test/api.test.mjs
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js             # base: './' for GitHub Pages sub-paths
    ├── tests/                     # node --test: intent engine, wake phrase, spec sweep
    ├── public/
    │   ├── favicon.svg            # ⌘ gradient mark
    │   └── robots.txt             # allow-all crawler policy
    └── src/
        ├── main.jsx               # HashRouter bootstrap
        ├── App.jsx                # routes + layout + assistant mount
        ├── index.css              # full theme (dark / purple-blue / glassmorphism) + .ov-* voice UI
        ├── lib/
        │   ├── auth.js            # demo auth (localStorage, no passwords)
        │   └── files.js           # downloads, activity log, stats, formatting
        ├── voice/                 # OmniVoice core
        │   ├── constants.js       # 22-intent catalog, 6 states, routes, suggestions
        │   ├── intentEngine.js    # local NLU: EN + Roman Urdu + Urdu script (pure, tested)
        │   ├── actionRegistry.js  # allowlist + param schema + confidence gates
        │   ├── actionExecutors.js # the only code that drives routes/localStorage
        │   ├── AssistantProvider.jsx # state machine + command pipeline
        │   ├── voiceApi.js        # optional backend client (timeout + fallback + sync)
        │   ├── voiceStore.js      # localStorage persistence
        │   ├── wakePhrase.js      # pure "Hey Omni" matcher (tested)
        │   ├── useSpeechRecognition.js  useSpeechSynthesis.js  useWakeWord.js
        ├── components/voice/
        │   ├── VoiceFab.jsx  AssistantPanel.jsx  StatusOrb.jsx
        │   ├── VoiceWaveform.jsx  MessageList.jsx  VoiceSettings.jsx
        ├── components/
        │   ├── Navbar.jsx
        │   ├── Sidebar.jsx
        │   ├── ToolCard.jsx
        │   ├── FileUpload.jsx     # single/multi dropzone + FileChip
        │   ├── UploadBox.jsx      # multi-file dropzone with chips
        │   └── FFmpegConverter.jsx# shared FFmpeg.wasm hook + progress UI
        └── pages/
            ├── Home.jsx  Dashboard.jsx  Login.jsx  Signup.jsx
            ├── PDFTools.jsx
            ├── ImageTools.jsx  ImageConverter.jsx  ImageEnhancer.jsx
            ├── MediaTools.jsx  AudioTools.jsx  VideoTools.jsx
            └── AITools.jsx
```

---

## Requirements

- **Node.js 18+** (20 LTS recommended)
- npm 9+

---

## Installation

```bash
git clone https://github.com/<your-username>/omniconvert-Ai.git
cd omniconvert-Ai/frontend
npm install
npm run dev
```

Open the printed URL (usually `http://localhost:5173`).

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with hot reload |
| `npm run build` | Production build → `frontend/dist` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Intent engine + wake phrase + spec sweep (`node --test tests/`) |

---

## Testing checklist

Run through this before submitting or demoing:

1. `npm install` completes without errors.
2. `npm run dev` starts; the home page renders with animations.
3. `npm run build` completes; `frontend/dist/index.html` exists.
4. Every navbar/sidebar link opens the correct page (routing uses `HashRouter`, so refresh works
   on GitHub Pages without a 404 hack).
5. **PDF Merge** — select 2+ PDFs → merged file downloads and opens.
6. **PDF Split** — enter `1-3,5` → only those pages in the output.
7. **PDF Extract / Delete / Rotate / Reorder** — select pages, run, output matches the selection.
8. **Image Converter** — JPG → PNG and PNG → JPG both download valid files; preview updates.
9. **Image Enhancer** — sliders change the preview; before/after divider drags; download works.
10. **Audio Converter** — MP3 → WAV (and back) downloads a playable file; progress appears.
11. **Video Converter** — a short clip converts to MP4/WebM; progress appears; output plays.
12. **Text Assistant** — each tab produces editable output; Copy and .txt download work.
13. **Auth** — signup redirects to the dashboard; logout returns to the home page; no password is
    written to `localStorage` (check DevTools → Application → Local Storage).
14. **Responsive** — at ≤720 px the navbar collapses to a hamburger, grids become single-column,
    sidebar becomes a horizontal chip bar.
15. **OmniVoice** — the glowing FAB opens the panel; type "open PDF tools" → PDF Tools opens with
    no console errors; mic permission denied shows an honest error with Retry; Alt+O toggles the
    panel; Escape closes it and focus returns to the FAB.
16. Console shows no errors on any route.

> **Note on first media conversion:** the FFmpeg core (~30 MB) is fetched once from unpkg and
> cached. This requires an internet connection on first use; the conversion itself is local.

---

## OmniVoice AI — the voice assistant

Two entry points: the dedicated **workspace pages** (sidebar → Assistant) and the floating mic
button (bottom-right) that opens the glass panel anywhere. Speak or type a command; the engine
maps it to an **allowlisted intent** and drives the real app — navigation, tool preselection,
history, help — then answers in text or speech.

- **`/omni-voice`** — full assistant screen: greeting, animated state orb, live waveform,
  real-time transcription strip, big mic, conversation stream, stop / repeat / clear controls.
- **`/voice-history`** — every saved conversation with its title: search, open, delete
  (two-step confirm), clear all (two-step confirm).
- **`/voice-settings`** — language, voice, speed, volume, speak-aloud, wake word, continuous
  listening, plus live browser-support status.

### Quick start (frontend only — nothing to configure)

```bash
cd frontend
npm install
npm run dev
```

Click the glowing **FAB** → grant mic permission (or just type) → try:

| Say / type | What happens |
| --- | --- |
| `open PDF tools` | navigates to PDF Tools |
| `convert this image into PNG` | Image Converter opens **with PNG preselected** |
| `compress this video` | Video Converter opens, CRF slider ready |
| `summarize my document` | Text Assistant opens on Summarize |
| `show my recent files` | dashboard history (asks you to log in if signed out) |
| `make it smaller` | follow-up — compresses whatever you compressed last |
| `what can you do?` | capability list |
| `open omnivoice` · `show my chat history` · `go to settings` | opens the assistant workspace pages |
| `pdf tools kholo` · `image ko png mein convert karo` · `خلاصہ دو` | Roman Urdu + Urdu script work |

Six states render live: Idle / Listening / Processing / Executing / Speaking / Error.
Short responses are spoken aloud (toggle 🔊 in the panel); long ones are shown as text only.
**Repeat** re-speaks the last reply even with auto-speak off.
Settings — language, voice, speed, volume, speak-aloud, wake word, continuous listening —
persist across reloads. **Alt+O** toggles the panel anywhere, **Escape** closes it.

### Wake word ("Hey Omni")

Opt-in in panel settings. Honest limits, by design: it runs **only while the panel is open and
the tab is in the foreground**, as a restart loop — browsers stop background microphones on
their own, so there is no hidden always-on listening. `hey omni, open pdf tools` fires the
command in one utterance; a bare `hey omni` opens the mic.

### Tests

```bash
cd frontend && npm test     # intent engine + wake matcher + 80-utterance spec sweep
cd backend  && npm test     # API, allowlist gate, session tokens, persistence validation
```

### Optional backend (Gemini AI + cross-device history)

The frontend works fully without it — when the backend is down, keyless, or rate-limited the
**local rule-based engine** answers instead and voice never blocks. To enable the AI layer:

```bash
cd backend
npm install
cp .env.example .env        # then fill GEMINI_API_KEY (never committed, never in frontend)
npm run migrate             # optional: creates voice_* tables when DATABASE_URL is set
npm run dev                 # http://localhost:3001
```

Development traffic needs no CORS setup: `vite.config.js` proxies `/api` to
`http://localhost:3001`, so the frontend and backend are same-origin in dev. For a deployed
frontend whose backend lives elsewhere, build with `VITE_OMNI_VOICE_API=https://your-api-host/api/omni-voice`
— then set `CORS_ORIGIN` on the backend to the frontend's origin (default covers
`http://localhost:5173`).

| Endpoint | Purpose |
| --- | --- |
| `POST /api/omni-voice/session` | mints a stateless 30-day HMAC demo token (email only — demo auth, same honesty as the frontend) |
| `POST /api/omni-voice/interpret` | Gemini structured intent pass — output re-validated against the server-side allowlist before any client sees it |
| `POST /api/omni-voice/chat` | freeform conversational replies for non-command turns |
| `POST /api/omni-voice/execute` | server-side allowlist gate (sensitive intents require `confirmed: true`) |
| `GET/PUT/DELETE /api/omni-voice/history` | conversation snapshot (Postgres when `DATABASE_URL` set, `{db:false}` otherwise) |
| `GET/PUT /api/omni-voice/settings` | voice preferences (JSONB upsert, same fallback) |
| `GET /api/health` | `{ ok, ai, db }` |

Rate limits: 30 req/min per IP on AI routes, 10/min on session mint. All AI output is treated
as **data**: kind/intent/parameters are re-checked against the allowlist and param schema, and
low-confidence "execute" downgrades to a clarification question. No code from the model is ever
executed. If the API answers `404 model not found`, change `GEMINI_MODEL` in `.env`.

---

## Deployment to GitHub Pages

The repo ships with `.github/workflows/deploy.yml`, which builds `frontend/` and publishes
`frontend/dist` on every push to `main`.

### 1. Create the repository and push

```bash
git init
git add .
git commit -m "OmniConvert AI — initial release"
git branch -M main
git remote add origin https://github.com/<your-username>/omniconvert-Ai.git
git push -u origin main
```

### 2. Enable GitHub Pages

Repository → **Settings → Pages → Build and deployment** →
**Source: GitHub Actions**.

### 3. Verify

The workflow runs automatically. When it finishes, the site is live at:

```
https://<your-username>.github.io/omniconvert-Ai/
```

### 4. Later updates

```bash
git add .
git commit -m "feat: ..."
git push
```

Each push redeploys automatically.

**Why refresh works:** routing uses `HashRouter` (`/#/pdf-tools`), so deep links and page refreshes
never hit a missing `404.html`, and `vite.config.js` sets `base: './'` so assets resolve under the
`/omniconvert-Ai/` sub-path. No localhost URLs exist anywhere in the production bundle.

---

## Privacy & security

- **All file processing is local.** PDFs, images, audio and video are read into memory in your tab
  and the result is downloaded directly — nothing is sent to a server.
- **Demo auth only.** Sign-up stores `{name, email}` in
  `localStorage`; the password is required by the form but is never stored and never checked
  against anything — there is nothing to check it against. **Never store a real
  password here** — this is not production authentication and is labelled as such in the UI.
  The optional backend issues HMAC demo tokens bound to that same email for rate-limiting and
  history only — it has no credential store either.
- **OmniVoice privacy.** Speech recognition runs through the browser's Web Speech API: audio is
  processed by the browser vendor's speech service and only the transcript is kept, in
  `localStorage` (plus your own backend's database if you run one). There is no background or
  secret recording — the mic only opens when you tap it (or when the opt-in wake word runs with
  the panel open), and single-utterance mode stops it after each command. The Gemini key, if you
  add one, lives only in `backend/.env` and never reaches the frontend bundle.
- **No API keys** are present in the frontend source. The only external network request is the
  one-time FFmpeg core download from unpkg (a public CDN), plus Google Fonts — and, only if you
  run the optional backend, its calls to the Gemini API (server-to-server).
- Statistics and recent-file lists live in `localStorage` and can be cleared at any time via
  DevTools.

---

## Tech stack

- **React 18** + **Vite 5**
- **React Router 6** (HashRouter — GitHub Pages friendly)
- **pdf-lib** — PDF merge/split/extract/delete/rotate/reorder
- **FFmpeg.wasm 0.12** (`@ffmpeg/ffmpeg`, `@ffmpeg/core`, `@ffmpeg/util`) — audio/video transcoding
- **Canvas API** — image conversion and enhancement
- Hand-written **CSS** (no UI framework): dark theme, purple/blue gradients, glassmorphism,
  responsive down to 360 px

---

## Academic use

Built as a BSCS university project. Free to fork, study and demo.
