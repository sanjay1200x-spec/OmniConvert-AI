import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { fetchFile } from '@ffmpeg/util';
import FileUpload, { FileChip } from '../components/FileUpload.jsx';
import { useFFmpeg, FFmpegConverter } from '../components/FFmpegConverter.jsx';
import { downloadBlob, formatBytes, logActivity, replaceExtension } from '../lib/files.js';

/*
 * Video converter — MP4 (H.264) / WebM (VP9 → VP8 fallback) via FFmpeg.wasm,
 * with resolution scaling and CRF-based compression.
 */

const TARGETS = [
  { id: 'mp4', ext: 'mp4', mime: 'video/mp4', label: 'MP4 (H.264 — plays everywhere)' },
  { id: 'webm', ext: 'webm', mime: 'video/webm', label: 'WebM (VP9 — smaller, web-native)' }
];

const RESOLUTIONS = [
  { id: 'source', label: 'Keep source resolution', h: 0 },
  { id: '1080', label: '1080p (Full HD)', h: 1080 },
  { id: '720', label: '720p (HD)', h: 720 },
  { id: '480', label: '480p (SD)', h: 480 },
  { id: '360', label: '360p (low bandwidth)', h: 360 }
];

const VIDEO_EXT_OK = /\.(mp4|webm|mov|mkv|avi|m4v|mpg|mpeg|ts|flv|wmv)$/i;
const VIDEO_MIME_OK = /^video\//i;

export default function VideoTools() {
  const [file, setFile] = useState(null);
  const [target, setTarget] = useState('mp4');
  const [resolution, setResolution] = useState('source');
  const [crf, setCrf] = useState(26);
  const [duration, setDuration] = useState(0);
  const [dims, setDims] = useState(null);
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const { progress, loading, error, load } = useFFmpeg();

  /* Voice deep-link: /video-tools?voiceTarget=webm preselects the output format. */
  const location = useLocation();
  useEffect(() => {
    const want = new URLSearchParams(location.search).get('voiceTarget');
    if (want && TARGETS.some((t) => t.id === want)) setTarget(want);
  }, [location]);

  const resultUrlRef = useRef(null);
  const sourceUrlRef = useRef(null);

  // Fallbacks: an unknown id must not crash the render (targetDef.ext / resDef.h).
  const targetDef = TARGETS.find((t) => t.id === target) || TARGETS[0];
  const resDef = RESOLUTIONS.find((r) => r.id === resolution) || RESOLUTIONS[0];

  const sourceUrl = useMemo(() => {
    if (sourceUrlRef.current) {
      URL.revokeObjectURL(sourceUrlRef.current);
      sourceUrlRef.current = null;
    }
    if (!file) return '';
    const u = URL.createObjectURL(file);
    sourceUrlRef.current = u;
    return u;
  }, [file]);

  useEffect(() => () => {
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
  }, []);

  function pick(list) {
    const f = list?.[0];
    if (!f) return;
    setStatus(null);
    setResult(null);
    setDuration(0);
    setDims(null);
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
    if (!VIDEO_MIME_OK.test(f.type) && !VIDEO_EXT_OK.test(f.name)) {
      setStatus({ type: 'error', message: `"${f.name}" doesn't look like a video file (type: ${f.type || 'unknown'}).` });
      return;
    }
    if (f.size > 300 * 1024 * 1024) {
      setStatus({ type: 'error', message: `File is ${formatBytes(f.size)} — browser transcoding above 300 MB will likely crash the tab. Use a smaller clip.` });
      return;
    }
    setFile(f);
  }

  async function convert() {
    if (!file || busy) return;
    setBusy(true);
    setStatus({ type: 'info', message: loading ? 'Loading FFmpeg core (~30 MB, first run only)…' : 'Starting conversion…' });
    const logTail = [];
    let onLog = null;
    let ffmpegInst = null;
    try {
      const ffmpeg = await load();
      ffmpegInst = ffmpeg;
      // Capture FFmpeg's own stderr so failures name the real cause
      // ("Unknown encoder 'libx264'", "Invalid data found…") instead of a bare exit code.
      onLog = ({ message }) => {
        logTail.push(message);
        if (logTail.length > 30) logTail.shift();
      };
      ffmpeg.on('log', onLog);
      const inExt = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '');
      const inName = `input.${inExt || 'mp4'}`;
      const outName = `output.${targetDef.ext}`;

      await ffmpeg.writeFile(inName, await fetchFile(file));

      const args = ['-y', '-i', inName];
      if (resDef.h > 0) {
        // -2 keeps the aspect ratio and guarantees an even height for encoders.
        args.push('-vf', `scale=-2:${resDef.h}`);
      }
      if (target === 'mp4') {
        args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(crf), '-c:a', 'aac', '-movflags', '+faststart');
      } else {
        // VP9 first; the single-threaded core is slow at VP9, so cpu-used 5
        // keeps it usable. If VP9 is unavailable the fallback below uses VP8.
        args.push('-c:v', 'libvpx-vp9', '-crf', String(crf), '-b:v', '0', '-deadline', 'good', '-cpu-used', '5', '-c:a', 'libopus');
      }
      args.push(outName);

      setStatus({ type: 'info', message: 'Transcoding video — this can take a few minutes for long clips…' });
      let code = await ffmpeg.exec(args);

      if (code !== 0 && target === 'webm') {
        // VP9 missing/slow → retry with VP8 + Vorbis.
        setStatus({ type: 'info', message: 'VP9 unavailable, retrying with VP8…' });
        const fallback = ['-y', '-i', inName];
        if (resDef.h > 0) fallback.push('-vf', `scale=-2:${resDef.h}`);
        fallback.push('-c:v', 'libvpx', '-crf', String(crf), '-b:v', '1M', '-deadline', 'good', '-cpu-used', '5', '-c:a', 'libvorbis', outName);
        code = await ffmpeg.exec(fallback);
      }

      if (code !== 0) {
        const tail = logTail.slice(-4);
        throw new Error(
          `Transcoding failed (FFmpeg exit ${code}). ${tail.length ? `ffmpeg: ${tail.join(' · ')}` : 'No ffmpeg output captured.'}`
        );
      }

      const data = await ffmpeg.readFile(outName);
      const bytes = data instanceof Uint8Array ? data : new TextEncoder().encode(String(data));
      const blob = new Blob([bytes], { type: targetDef.mime });

      try {
        await ffmpeg.deleteFile(inName);
        await ffmpeg.deleteFile(outName);
      } catch { /* already gone */ }

      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;
      setResult({ blob, url });

      const outNameFull = replaceExtension(file.name, targetDef.ext);
      downloadBlob(blob, outNameFull);
      logActivity({ name: outNameFull, tool: `Video → ${targetDef.ext.toUpperCase()}`, category: 'video' });
      // One decimal: tiny outputs round to a misleading "100% smaller".
      const savedPct = file.size > 0 ? Math.round((1 - blob.size / file.size) * 1000) / 10 : 0;
      setStatus({
        type: 'success',
        message: `Converted to ${targetDef.ext.toUpperCase()} (${formatBytes(blob.size)}${
          savedPct > 0 ? `, ${savedPct}% smaller` : ''
        }) — download started.`
      });
    } catch (e) {
      setStatus({ type: 'error', message: e?.message || 'Conversion failed.' });
    } finally {
      if (ffmpegInst && onLog) {
        try { ffmpegInst.off('log', onLog); } catch { /* listener already gone */ }
      }
      setBusy(false);
    }
  }

  return (
    <div className="container">
      <div className="page-head">
        <span className="eyebrow">Media</span>
        <h1>Video Converter</h1>
        <p>Transcode to MP4 or WebM, choose a resolution and compression level — all inside this tab via FFmpeg.wasm.</p>
      </div>

      <div className="panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">1 · Choose a video</h2>
            <p className="panel-sub">MP4, WebM, MOV, MKV and other formats the browser + FFmpeg core can decode. Max 300 MB.</p>
          </div>
          {file && (
            <button
              className="btn btn-ghost btn-sm"
              disabled={busy}
              title={busy ? 'Wait for the running conversion to finish' : 'Remove this file'}
              onClick={() => {
                setFile(null);
                setResult(null);
                setStatus(null);
                setDuration(0);
                setDims(null);
                if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
              }}
            >
              Clear
            </button>
          )}
        </div>

        {!file ? (
          <>
            <FileUpload accept="video/*,.mkv,.mov,.avi" onFiles={pick} label="Drop a video file here" />
            {status && (
              <div className={`status ${status.type}`} style={{ marginTop: 12 }}>{status.message}</div>
            )}
          </>
        ) : (
          <div className="file-list">
            <FileChip file={file} />
          </div>
        )}

        {file && (
          <>
            <div className="divider-line" />
            <div className="panel-head">
              <div>
                <h2 className="panel-title">2 · Preview & settings</h2>
                <p className="panel-sub">
                  {duration > 0
                    ? `${Math.floor(duration / 60)}:${String(Math.floor(duration % 60)).padStart(2, '0')}`
                    : ''}
                  {dims ? ` · ${dims.w}×${dims.h}` : ''} · {formatBytes(file.size)}
                </p>
              </div>
            </div>

            <div className="preview-pane" style={{ marginBottom: 18 }}>
              <video
                controls
                src={sourceUrl}
                onLoadedMetadata={(e) => {
                  setDuration(e.target.duration || 0);
                  setDims({ w: e.target.videoWidth, h: e.target.videoHeight });
                }}
              />
            </div>

            <div className="grid grid-3">
              <div className="field">
                <label className="label" htmlFor="vid-target">Output format</label>
                <select id="vid-target" className="select" value={target} onChange={(e) => setTarget(e.target.value)}>
                  {TARGETS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="label" htmlFor="vid-res">Resolution</label>
                <select id="vid-res" className="select" value={resolution} onChange={(e) => setResolution(e.target.value)}>
                  {RESOLUTIONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="label" htmlFor="vid-crf">Compression (CRF {crf})</label>
                <div className="range-row">
                  <input
                    id="vid-crf"
                    type="range"
                    min="18"
                    max="40"
                    value={crf}
                    onChange={(e) => setCrf(Number(e.target.value))}
                  />
                  <span className="range-val">{crf}</span>
                </div>
                <p className="muted" style={{ marginTop: 6, marginBottom: 0 }}>
                  18 = high quality / big file · 40 = heavy compression / small file
                </p>
              </div>
            </div>

            <div className="btn-row">
              <button className="btn btn-primary" onClick={convert} disabled={busy}>
                {busy ? (
                  <>
                    <span className="spinner" /> Converting…
                  </>
                ) : (
                  `Convert to ${targetDef.ext.toUpperCase()} & download`
                )}
              </button>
              {result && (
                <button
                  className="btn btn-ghost"
                  onClick={() => downloadBlob(result.blob, replaceExtension(file.name, targetDef.ext))}
                >
                  Download again
                </button>
              )}
            </div>

            <FFmpegConverter
              status={status}
              progress={progress}
              busy={busy}
              note={loading ? 'Loading FFmpeg core…' : 'Transcoding video…'}
            />

            {result && (
              <div className="preview-grid">
                <div className="preview-pane">
                  <h4>Result</h4>
                  <video controls src={result.url} />
                  <div className="meta-line">
                    <span>{replaceExtension(file.name, targetDef.ext)}</span>
                    <span>{formatBytes(result.blob.size)}</span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {error && <div className="status error">{error}</div>}
      </div>

      <div className="callout warn">
        ⚙️ <span><strong>Performance note:</strong> video transcoding in WebAssembly is CPU-only and much slower
        than a desktop encoder — short clips work well, long videos take minutes. If the tab runs out of
        memory, try a smaller source file or a lower resolution.</span>
      </div>
    </div>
  );
}
