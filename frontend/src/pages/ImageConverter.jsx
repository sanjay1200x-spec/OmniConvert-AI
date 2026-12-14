import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import FileUpload, { FileChip } from '../components/FileUpload.jsx';
import { downloadBlob, formatBytes, logActivity, replaceExtension } from '../lib/files.js';

/*
 * Image format converter built on <canvas>. Encoding happens locally:
 * canvas.toBlob(type, quality). Quality only affects lossy formats
 * (image/jpeg, image/webp) — PNG ignores it, which the UI states.
 */

const FORMATS = [
  { id: 'image/png', ext: 'png', label: 'PNG', lossy: false },
  { id: 'image/jpeg', ext: 'jpg', label: 'JPG', lossy: true },
  { id: 'image/webp', ext: 'webp', label: 'WebP', lossy: true }
];

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`"${file.name}" could not be decoded — it may be corrupt or in an unsupported format.`));
    };
    img.src = url;
  });
}

export default function ImageConverter() {
  const [file, setFile] = useState(null);
  const [source, setSource] = useState(null); // { img, url }
  const [format, setFormat] = useState('image/png');
  const [quality, setQuality] = useState(92);
  const [result, setResult] = useState(null); // { blob, url, width, height }
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const resultUrlRef = useRef(null);
  const sourceUrlRef = useRef(null);

  /* Voice deep-link: /image-converter?voiceFormat=png preselects the output format. */
  const location = useLocation();
  useEffect(() => {
    const want = new URLSearchParams(location.search).get('voiceFormat');
    if (!want) return;
    const match = FORMATS.find((f) => f.ext === want);
    if (match) setFormat(match.id);
  }, [location]);

  const activeFormat = FORMATS.find((f) => f.id === format) || FORMATS[0];

  /* Revoke object URLs on unmount only. Per-file revocation goes through the
     refs: a render-closure `source` is stale while loadImage is still pending,
     so two overlapping picks would leave the first URL leaked forever. */
  useEffect(() => () => {
    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
  }, []);

  async function pick(fileList) {
    const f = fileList?.[0];
    if (!f) return;
    setStatus(null);
    if (!f.type.startsWith('image/')) {
      setStatus({ type: 'error', message: `"${f.name}" is not an image file (got ${f.type || 'unknown type'}).` });
      return;
    }
    if (f.size > 60 * 1024 * 1024) {
      setStatus({ type: 'error', message: `File is ${formatBytes(f.size)} — images over 60 MB may freeze this tab. Try a smaller file.` });
      return;
    }
    try {
      const loaded = await loadImage(f);
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      sourceUrlRef.current = loaded.url;
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = null;
      }
      setFile(f);
      setSource(loaded);
      setResult(null);
    } catch (e) {
      setStatus({ type: 'error', message: e.message });
    }
  }

  async function convert() {
    if (!source) return;
    setBusy(true);
    setStatus(null);
    try {
      const { img } = source;
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      // JPEG has no alpha channel — paint white first so transparency doesn't turn black.
      if (format === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0);

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(`The browser could not encode ${activeFormat.label}. Try a different output format.`))),
          format,
          activeFormat.lossy ? quality / 100 : undefined
        );
      });

      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;
      setResult({ blob, url, width: canvas.width, height: canvas.height });

      const outName = replaceExtension(file.name, activeFormat.ext);
      downloadBlob(blob, outName);
      logActivity({ name: outName, tool: `Image → ${activeFormat.label}`, category: 'image' });
      setStatus({ type: 'success', message: `Converted to ${activeFormat.label} (${formatBytes(blob.size)}) — download started.` });
    } catch (e) {
      setStatus({ type: 'error', message: e?.message || 'Conversion failed.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container">
      <div className="page-head">
        <span className="eyebrow">Images</span>
        <h1>Image Converter</h1>
        <p>JPG ⇄ PNG ⇄ WebP conversion on a local canvas — preview, pick a quality level, download instantly.</p>
      </div>

      <div className="panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">1 · Choose an image</h2>
            <p className="panel-sub">JPG, PNG, WebP, BMP, GIF or AVIF — read directly from your device.</p>
          </div>
          {file && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setFile(null);
                setSource(null);
                setResult(null);
                setStatus(null);
                if (sourceUrlRef.current) {
                  URL.revokeObjectURL(sourceUrlRef.current);
                  sourceUrlRef.current = null;
                }
                if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
              }}
            >
              Clear
            </button>
          )}
        </div>

        {!file ? (
          <FileUpload accept="image/*" onFiles={pick} label="Drop an image here" hint="or click to browse" />
        ) : (
          <div className="file-list">
            <FileChip
              file={file}
              onRemove={() => {
                setFile(null);
                setSource(null);
                setResult(null);
                setStatus(null);
                if (sourceUrlRef.current) {
                  URL.revokeObjectURL(sourceUrlRef.current);
                  sourceUrlRef.current = null;
                }
              }}
            />
          </div>
        )}

        {source && (
          <>
            <div className="divider-line" />
            <div className="panel-head">
              <div>
                <h2 className="panel-title">2 · Output settings</h2>
                <p className="panel-sub">
                  Source: {source.img.naturalWidth} × {source.img.naturalHeight}px
                </p>
              </div>
            </div>

            <div className="grid grid-2">
              <div className="field">
                <label className="label" htmlFor="img-format">Convert to</label>
                <select id="img-format" className="select" value={format} onChange={(e) => setFormat(e.target.value)}>
                  {FORMATS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label} {f.lossy ? '(lossy)' : '(lossless)'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="label" htmlFor="img-quality">
                  Quality {activeFormat.lossy ? `${quality}%` : '— (lossless format)'}
                </label>
                <div className="range-row">
                  <input
                    id="img-quality"
                    type="range"
                    min="10"
                    max="100"
                    value={quality}
                    disabled={!activeFormat.lossy}
                    onChange={(e) => setQuality(Number(e.target.value))}
                  />
                  <span className="range-val">{activeFormat.lossy ? `${quality}%` : 'n/a'}</span>
                </div>
              </div>
            </div>

            <div className="btn-row">
              <button className="btn btn-primary" onClick={convert} disabled={busy}>
                {busy ? (
                  <>
                    <span className="spinner" /> Converting…
                  </>
                ) : (
                  `Convert to ${activeFormat.label} & download`
                )}
              </button>
            </div>

            <div className="preview-grid">
              <div className="preview-pane">
                <h4>Original</h4>
                <img src={source.url} alt="Original preview" />
                <div className="meta-line">
                  <span>{file.name}</span>
                  <span>{formatBytes(file.size)}</span>
                </div>
              </div>
              <div className="preview-pane">
                <h4>Converted</h4>
                {result ? (
                  <img src={result.url} alt="Converted preview" />
                ) : (
                  <div className="empty" style={{ padding: '70px 10px' }}>
                    Output appears here after conversion
                  </div>
                )}
                <div className="meta-line">
                  <span>{result ? replaceExtension(file.name, activeFormat.ext) : '—'}</span>
                  <span>{result ? `${formatBytes(result.blob.size)} · ${result.width}×${result.height}` : ''}</span>
                </div>
              </div>
            </div>
          </>
        )}

        {status && (
          <div className={`status ${status.type}`} role="alert">
            {status.message}
          </div>
        )}
      </div>

      <div className="callout">
        🔒 <span>Encoding runs in your browser via canvas — no image is uploaded anywhere. If the source has
        transparency and you convert to JPG, the background is filled white automatically.</span>
      </div>
    </div>
  );
}
