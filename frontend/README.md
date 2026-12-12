# OmniConvert AI

## Run locally

Install frontend dependencies from `frontend`:

```powershell
npm install
```

Set up the Gemini backend once:

```powershell
Copy-Item ..\backend\.env.example ..\backend\.env
```

Add your Gemini API key to `backend\.env` as `GEMINI_API_KEY=...`. Keep this
file private; the key is read only by the local backend and is not sent to the
browser. Start the API server from `frontend` in one terminal:

```powershell
npm run dev:api
```

Start Vite from `frontend` in a second terminal:

```powershell
npm run dev
```

Open the URL Vite prints (normally `http://localhost:5173`). The Vite `/api`
proxy connects to the backend at `http://127.0.0.1:3001`.

## GitHub Pages deployment

The frontend is deployed automatically when changes are pushed to `main` via
`.github/workflows/deploy.yml`. Enable GitHub Pages in the repository settings
and choose **GitHub Actions** as the source.

GitHub Pages hosts the static frontend only. Gemini AI requests require a
separate reachable backend; they are not enabled in the browser build because
the Gemini API key must remain secret.

## Available tools

- PDF merge, page-range split, images-to-PDF, PDF-to-image ZIP export, and
  raster-based PDF compression.
- JPG/PNG/WEBP image conversion.
- Audio conversion to MP3, WAV, FLAC, or M4A, and video conversion to MP4,
  WebM, or GIF, using FFmpeg WebAssembly in the browser.
- Gemini AI image editing and writing through the local backend.

PDF compression rasterizes pages. It removes searchable text, links, forms,
and vector detail, and is not guaranteed to reduce every PDF. Keep the original.
PDF and media conversion inputs stay in the browser. AI prompts and selected AI
images are sent to Google Gemini; do not submit sensitive information.

The FFmpeg WebAssembly core is licensed GPL-2.0-or-later. Review its license
obligations before redistributing this application.
