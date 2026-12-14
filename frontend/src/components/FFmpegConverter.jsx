import { useCallback, useEffect, useRef, useState } from 'react';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
/*
 * Shared FFmpeg.wasm runtime for the audio and video converters.
 *
 * Gotcha: @ffmpeg/ffmpeg 0.12 builds its worker as a MODULE worker under
 * Vite (type: 'module'), so importScripts() is unavailable and the worker
 * falls back to dynamic import(coreURL) — which only works against the ESM
 * core build (export default). The UMD build has no default export and dies
 * with "failed to import ffmpeg-core.js". Hence dist/esm, wrapped through
 * toBlobURL() so CSP hosts accept it.
 *
 * The single-threaded core (@ffmpeg/core, no SharedArrayBuffer) is used
 * deliberately: GitHub Pages cannot send the COOP/COEP headers the
 * multi-threaded core requires.
 */
const CORE_BASE = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';

export function useFFmpeg() {
  const ffmpegRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  // The wasm core is ~30 MB and the worker lives until terminated: leaving the
  // page without this cleanup kept the worker (and its progress handler, still
  // calling setState on an unmounted component) alive.
  useEffect(() => () => {
    const ff = ffmpegRef.current;
    ffmpegRef.current = null;
    if (ff) {
      try { ff.terminate(); } catch { /* already gone */ }
    }
  }, []);

  const load = useCallback(async () => {
    if (ffmpegRef.current && ready) return ffmpegRef.current;
    setLoading(true);
    setError('');
    try {
      const ffmpeg = new FFmpeg();
      ffmpeg.on('progress', ({ progress: p }) => {
        // FFmpeg reports relative progress; clamp 0..1 (it can exceed 1).
        setProgress(Math.min(100, Math.max(0, Math.round((p || 0) * 100))));
      });
      await ffmpeg.load({
        coreURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.wasm`, 'application/wasm')
      });
      ffmpegRef.current = ffmpeg;
      setReady(true);
      return ffmpeg;
    } catch (e) {
      setError(`Could not load the conversion engine: ${e?.message || e}. Check your internet connection — the engine (~30 MB) is fetched once from a CDN and cached.`);
      throw e;
    } finally {
      setLoading(false);
    }
  }, [ready]);

  /* Run an FFmpeg command. args = argv after -i handling by the caller. */
  const run = useCallback(async (args, { onLog } = {}) => {
    const ffmpeg = await load();
    setProgress(0);
    const handler = onLog ? ({ message }) => onLog(message) : null;
    if (handler) ffmpeg.on('log', handler);
    try {
      const code = await ffmpeg.exec(args);
      return { ffmpeg, code };
    } finally {
      if (handler) {
        try { ffmpeg.off('log', handler); } catch { /* listener already gone */ }
      }
    }
  }, [load]);

  return { ready, loading, progress, setProgress, error, setError, load, run };
}

/* Progress + status block shared by both converters. */
export function FFmpegConverter({ status, progress, busy, note }) {
  return (
    <div aria-live="polite">
      {busy && (
        <>
          <div className="progress">
            <div className="progress-bar" style={{ width: `${Math.max(4, progress)}%` }} />
          </div>
          <div className="progress-label">
            <span>{note || 'Converting…'}</span>
            <span>{progress}%</span>
          </div>
        </>
      )}
      {status && (
        <div className={`status ${status.type}`}>
          {status.type === 'success' ? '✅ ' : status.type === 'error' ? '⚠️ ' : 'ℹ️ '}
          {status.message}
        </div>
      )}
    </div>
  );
}

export { fetchFile };
