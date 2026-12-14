import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { fetchFile } from '@ffmpeg/util';
import FileUpload, { FileChip } from '../components/FileUpload.jsx';
import { useFFmpeg, FFmpegConverter } from '../components/FFmpegConverter.jsx';
import { downloadBlob, formatBytes, logActivity, replaceExtension } from '../lib/files.js';

/*
 * Audio converter — MP3 ⇄ WAV via FFmpeg.wasm.
 * Files are written into the virtual FS with writeFile, transcoded with exec,
 * then read back with readFile and downloaded as a Blob.
 */

const TARGETS = [
  { id: 'mp3', ext: 'mp3', mime: 'audio/mpeg', label: 'MP3 (lossy, small)' },
  { id: 'wav', ext: 'wav', mime: 'audio/wav', label: 'WAV (lossless, large)' }
];

const AUDIO_EXT_OK = /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|webm|mp4|mkv|mov|aac)$/i;

export default function AudioTools() {
  const [file, setFile] = useState(null);
  const [target, setTarget] = useState('mp3');
  const [duration, setDuration] = useState(0);
  const [result, setResult] = useState(null); // { blob, url }
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const { progress, loading, error, load } = useFFmpeg();

  /* Voice deep-link: /audio-tools?voiceTarget=wav preselects the output format. */
  const location = useLocation();
  useEffect(() => {
    const want = new URLSearchParams(location.search).get('voiceTarget');
    if (want && TARGETS.some((t) => t.id === want)) setTarget(want);
  }, [location]);

  const audioRef = useRef(null);
  const resultUrlRef = useRef(null);
  const sourceUrlRef = useRef(null);

  // Fallback keeps a stale/unknown target id from blanking the page (React
  // render crash on targetDef.ext) — reset to the default instead.
  const targetDef = TARGETS.find((t) => t.id === target) || TARGETS[0];

  /* One stable object URL for the source preview, revoked on change/unmount. */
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
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
    if (!f.type.startsWith('audio/') && !AUDIO_EXT_OK.test(f.name)) {
      setStatus({ type: 'error', message: `"${f.name}" doesn't look like an audio file (type: ${f.type || 'unknown'}).` });
      return;
    }
    if (f.size > 150 * 1024 * 1024) {
      setStatus({ type: 'error', message: `File is ${formatBytes(f.size)} — browser transcoding is unreliable above 150 MB. Try a smaller file.` });
      return;
    }
    setDuration(0);
    setFile(f);
  }

  /* Conversion path: load engine → write input → exec → read output. */
  async function convertFull() {
    if (!file || busy) return;
    setBusy(true);
    setStatus({ type: 'info', message: loading ? 'Loading FFmpeg core…' : 'Starting conversion…' });
    try {
      const ffmpeg = await load();
      const inExt = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
      const inName = `input.${inExt || 'bin'}`;
      const outName = `output.${targetDef.ext}`;

      await ffmpeg.writeFile(inName, await fetchFile(file));

      setStatus({ type: 'info', message: 'Transcoding…' });
      const args = ['-y', '-i', inName];
      if (target === 'mp3') args.push('-codec:a', 'libmp3lame', '-q:a', '3');
      else args.push('-codec:a', 'pcm_s16le');
      args.push(outName);

      // Capture FFmpeg's stderr so a failure names the real cause instead of
      // only the exit code (same approach as the video converter).
      const logTail = [];
      const onLog = ({ message }) => {
        logTail.push(message);
        if (logTail.length > 30) logTail.shift();
      };
      ffmpeg.on('log', onLog);
      let code;
      try {
        code = await ffmpeg.exec(args);
      } finally {
        try { ffmpeg.off('log', onLog); } catch { /* listener already gone */ }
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

      // clean the virtual FS
      try {
        await ffmpeg.deleteFile(inName);
        await ffmpeg.deleteFile(outName);
      } catch { /* already gone */ }

      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;
      setResult({ blob, url });

      const outFileName = replaceExtension(file.name, targetDef.ext);
      downloadBlob(blob, outFileName);
      logActivity({ name: outFileName, tool: `Audio → ${targetDef.ext.toUpperCase()}`, category: 'audio' });
      setStatus({ type: 'success', message: `Converted to ${targetDef.ext.toUpperCase()} (${formatBytes(blob.size)}) — download started.` });
    } catch (e) {
      setStatus({ type: 'error', message: e?.message || 'Conversion failed.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container">
      <div className="page-head">
        <span className="eyebrow">Media</span>
        <h1>Audio Converter</h1>
        <p>Convert audio to MP3 or WAV locally with FFmpeg.wasm — preview first, watch the progress, download the result.</p>
      </div>

      <div className="panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">1 · Choose an audio file</h2>
            <p className="panel-sub">MP3, WAV, OGG, M4A, FLAC, Opus and more (whatever the browser + FFmpeg core can decode).</p>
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
                if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
              }}
            >
              Clear
            </button>
          )}
        </div>

        {!file ? (
          <>
            <FileUpload accept="audio/*,.flac,.opus,.m4a" onFiles={pick} label="Drop an audio file here" />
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
                    ? `Duration ${Math.floor(duration / 60)}:${String(Math.floor(duration % 60)).padStart(2, '0')} · ${formatBytes(file.size)}`
                    : `${formatBytes(file.size)} · ${file.type || 'unknown type'}`}
                </p>
              </div>
            </div>

            <div className="preview-pane" style={{ marginBottom: 18 }}>
              <audio
                ref={audioRef}
                controls
                src={sourceUrl}
                onLoadedMetadata={(e) => setDuration(e.target.duration || 0)}
                style={{ width: '100%' }}
              />
            </div>

            <div className="grid grid-2">
              <div className="field">
                <label className="label" htmlFor="aud-target">Convert to</label>
                <select id="aud-target" className="select" value={target} onChange={(e) => setTarget(e.target.value)}>
                  {TARGETS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="label">Output name</label>
                <input className="input" readOnly value={replaceExtension(file.name, targetDef.ext)} />
              </div>
            </div>

            <div className="btn-row">
              <button className="btn btn-primary" onClick={convertFull} disabled={busy}>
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
              note={loading ? 'Loading FFmpeg core (~30 MB, first run only)…' : 'Transcoding audio…'}
            />

            {result && (
              <div className="preview-pane" style={{ marginTop: 16 }}>
                <h4>Result preview</h4>
                <audio controls src={result.url} style={{ width: '100%' }} />
                <div className="meta-line">
                  <span>{replaceExtension(file.name, targetDef.ext)}</span>
                  <span>{formatBytes(result.blob.size)}</span>
                </div>
              </div>
            )}
          </>
        )}

        {error && <div className="status error">{error}</div>}
      </div>

      <div className="callout">
        🔒 <span><strong>How it works:</strong> the audio file is written into an in-memory virtual filesystem,
        FFmpeg.wasm transcodes it, and the output is downloaded as a Blob. Nothing is uploaded — but the
        engine core itself is fetched from a CDN on first use.</span>
      </div>
    </div>
  );
}
