# OmniConvert AI

A modern, all-in-one **browser-based file conversion and productivity platform** — built with
React + Vite, styled with hand-written responsive CSS, and deployed to GitHub Pages.

Every tool runs **locally in the user's browser**: PDF operations use `pdf-lib`, image work uses
the HTML canvas, audio/video transcoding uses `FFmpeg.wasm`, and the text assistant uses
transparent browser-side algorithms. **No backend, no database, no file uploads.**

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
| **Auth** | Clearly labelled **demo authentication** — name/email only in `localStorage`, the password is required by the form but never stored and never checked against anything (there is no backend) |

---

## Project structure

```
omniconvert-Ai/
├── .github/workflows/deploy.yml   # GitHub Pages deployment
├── .gitignore
├── README.md
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js             # base: './' for GitHub Pages sub-paths
    ├── public/
    │   ├── favicon.svg            # ⌘ gradient mark
    │   └── robots.txt             # allow-all crawler policy
    └── src/
        ├── main.jsx               # HashRouter bootstrap
        ├── App.jsx                # routes + layout
        ├── index.css              # full theme (dark / purple-blue / glassmorphism)
        ├── lib/
        │   ├── auth.js            # demo auth (localStorage, no passwords)
        │   └── files.js           # downloads, activity log, stats, formatting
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
15. Console shows no errors on any route.

> **Note on first media conversion:** the FFmpeg core (~30 MB) is fetched once from unpkg and
> cached. This requires an internet connection on first use; the conversion itself is local.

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
- **Demo auth only.** This project deliberately has no backend. Sign-up stores `{name, email}` in
  `localStorage`; the password is required by the form but is never stored and never checked
  against anything — there is nothing to check it against. **Never store a real
  password here** — this is not production authentication and is labelled as such in the UI.
- **No API keys** are present in the frontend source. The only external network request is the
  one-time FFmpeg core download from unpkg (a public CDN), plus Google Fonts.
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
