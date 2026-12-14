import { useCallback, useEffect, useRef, useState } from 'react';
import FileUpload, { FileChip } from '../components/FileUpload.jsx';
import { downloadBlob, formatBytes, logActivity, replaceExtension } from '../lib/files.js';

/*
 * Image enhancer — brightness / contrast / sharpness.
 * Honest labelling: this is browser-based pixel processing (canvas filters +
 * a convolution kernel), NOT a neural-network "AI" upscaler. The UI says so.
 *
 * Preview renders at reduced resolution (debounced) for responsiveness;
 * export re-runs the pipeline at full resolution.
 */

const PREVIEW_MAX = 820;

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`"${file.name}" could not be decoded.`));
    };
    img.src = url;
  });
}

/* 3x3 unsharp-style kernel: centre = 1+4a, orthogonal neighbours = -a. */
function applySharpness(ctx, w, h, amount) {
  if (amount <= 0) return;
  const a = (amount / 100) * 0.9;
  const src = ctx.getImageData(0, 0, w, h);
  const dst = ctx.createImageData(w, h);
  const s = src.data;
  const d = dst.data;
  const centre = 1 + 4 * a;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        d[i] = s[i];
        d[i + 1] = s[i + 1];
        d[i + 2] = s[i + 2];
        d[i + 3] = s[i + 3];
        continue;
      }
      const up = i - w * 4;
      const down = i + w * 4;
      for (let c = 0; c < 3; c++) {
        const v =
          s[i + c] * centre -
          a * (s[up + c] + s[down + c] + s[i - 4 + c] + s[i + 4 + c]);
        d[i + c] = v < 0 ? 0 : v > 255 ? 255 : v;
      }
      d[i + 3] = s[i + 3];
    }
  }
  ctx.putImageData(dst, 0, 0);
}

/* Run the full enhancement pipeline into a canvas. */
function renderEnhanced(img, { brightness, contrast, sharpness }, maxDim) {
  const scale = maxDim ? Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight)) : 1;
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: sharpness > 0 });
  ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
  ctx.drawImage(img, 0, 0, w, h);
  ctx.filter = 'none';
  if (sharpness > 0) applySharpness(ctx, w, h, sharpness);
  return canvas;
}

export default function ImageEnhancer() {
  const [file, setFile] = useState(null);
  const [source, setSource] = useState(null);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [sharpness, setSharpness] = useState(0);
  const [compare, setCompare] = useState(50);
  const [previewUrl, setPreviewUrl] = useState('');
  const [exportFormat, setExportFormat] = useState('image/png');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const previewTimer = useRef(null);
  const previewUrlRef = useRef('');
  const sourceUrlRef = useRef('');

  const settings = { brightness, contrast, sharpness };

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
  }, []);

  /* Debounced reduced-res preview render. */
  useEffect(() => {
    if (!source) return undefined;
    let alive = true;
    clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(() => {
      try {
        const canvas = renderEnhanced(source.img, settings, PREVIEW_MAX);
        canvas.toBlob((blob) => {
          // the timeout can fire, then the effect cleanup run before toBlob
          // calls back — creating a URL then would leak it (cleanup already ran)
          if (!alive || !blob) return;
          if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
          const url = URL.createObjectURL(blob);
          previewUrlRef.current = url;
          setPreviewUrl(url);
        }, 'image/png');
      } catch (e) {
        setStatus({ type: 'error', message: `Preview failed: ${e?.message || e}` });
      }
    }, 220);
    return () => {
      alive = false;
      clearTimeout(previewTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, brightness, contrast, sharpness]);

  async function pick(list) {
    const f = list?.[0];
    if (!f) return;
    setStatus(null);
    if (!f.type.startsWith('image/')) {
      setStatus({ type: 'error', message: `"${f.name}" is not an image file.` });
      return;
    }
    try {
      const loaded = await loadImage(f);
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      sourceUrlRef.current = loaded.url;
      setFile(f);
      setSource(loaded);
      setCompare(50);
    } catch (e) {
      setStatus({ type: 'error', message: e.message });
    }
  }

  const resetSettings = () => {
    setBrightness(100);
    setContrast(100);
    setSharpness(0);
  };

  async function download() {
    if (!source) return;
    setBusy(true);
    setStatus(null);
    try {
      // Full-resolution render (no maxDim) with current settings.
      const canvas = renderEnhanced(source.img, settings, null);
      const isJpg = exportFormat === 'image/jpeg';
      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Encoding failed — try PNG.'))),
          exportFormat,
          isJpg ? 0.93 : undefined
        );
      });
      const ext = isJpg ? 'jpg' : 'png';
      const outName = replaceExtension(file.name, `enhanced.${ext}`);
      downloadBlob(blob, outName);
      logActivity({ name: outName, tool: 'Image Enhancer', category: 'image' });
      setStatus({ type: 'success', message: `Saved ${outName} (${formatBytes(blob.size)}) — download started.` });
    } catch (e) {
      setStatus({ type: 'error', message: e?.message || 'Export failed.' });
    } finally {
      setBusy(false);
    }
  }

  const slider = useCallback(
    (id, label, value, set, min, max, unit = '%') => (
      <div className="field" key={id}>
        <label className="label" htmlFor={id}>
          {label}
        </label>
        <div className="range-row">
          <input
            id={id}
            type="range"
            min={min}
            max={max}
            value={value}
            disabled={!source}
            onChange={(e) => set(Number(e.target.value))}
          />
          <span className="range-val">
            {value}
            {unit}
          </span>
        </div>
      </div>
    ),
    [source]
  );

  return (
    <div className="container">
      <div className="page-head">
        <span className="eyebrow">Images</span>
        <h1>Image Enhancer</h1>
        <p>Brightness, contrast and sharpness tuning with a draggable before/after comparison — processed on a local canvas.</p>
      </div>

      <div className="callout warn">
        ℹ️ <span><strong>Browser-based enhancement, not AI.</strong> This tool applies standard pixel
        processing (canvas filters and a sharpening convolution). It does not use a neural network and
        does not upscale detail — labelled honestly so nothing here is oversold.</span>
      </div>

      <div className="panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">1 · Upload an image</h2>
            <p className="panel-sub">Your photo is processed entirely inside this tab.</p>
          </div>
          {file && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setFile(null);
                setSource(null);
                setPreviewUrl('');
                setStatus(null);
                if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
                if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
              }}
            >
              Clear
            </button>
          )}
        </div>

        {!file ? (
          <FileUpload accept="image/*" onFiles={pick} label="Drop an image to enhance" />
        ) : (
          <div className="file-list">
            <FileChip file={file} />
          </div>
        )}

        {source && (
          <>
            <div className="divider-line" />
            <div className="panel-head">
              <div>
                <h2 className="panel-title">2 · Adjust</h2>
                <p className="panel-sub">
                  {source.img.naturalWidth} × {source.img.naturalHeight}px — preview updates live
                </p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={resetSettings}>
                Reset settings
              </button>
            </div>

            <div className="grid grid-2">
              <div>
                {slider('enh-brightness', 'Brightness', brightness, setBrightness, 20, 200)}
                {slider('enh-contrast', 'Contrast', contrast, setContrast, 20, 200)}
              </div>
              <div>
                {slider('enh-sharpness', 'Sharpness', sharpness, setSharpness, 0, 100)}
                <div className="field">
                  <label className="label" htmlFor="enh-format">Export format</label>
                  <select
                    id="enh-format"
                    className="select"
                    value={exportFormat}
                    onChange={(e) => setExportFormat(e.target.value)}
                  >
                    <option value="image/png">PNG (lossless)</option>
                    <option value="image/jpeg">JPG (smaller file)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="field">
              <label className="label" htmlFor="enh-compare">Comparison split</label>
              <div className="range-row">
                <input
                  id="enh-compare"
                  type="range"
                  min="0"
                  max="100"
                  value={compare}
                  onChange={(e) => setCompare(Number(e.target.value))}
                />
                <span className="range-val">{compare}%</span>
              </div>
            </div>

            <div className="compare" style={{ marginTop: 8 }}>
              <img src={source.url} alt="Before enhancement" />
              <div className="after-wrap" style={{ width: `${compare}%` }}>
                <img src={previewUrl || source.url} alt="After enhancement" />
              </div>
              <div className="divider" style={{ left: `calc(${compare}% - 1.5px)` }} />
              <span className="tag-left">Before</span>
              <span className="tag-right">After</span>
            </div>

            <div className="btn-row" style={{ marginTop: 18 }}>
              <button className="btn btn-primary" onClick={download} disabled={busy || !previewUrl}>
                {busy ? (
                  <>
                    <span className="spinner" /> Rendering full size…
                  </>
                ) : (
                  'Download enhanced image'
                )}
              </button>
              <span className="muted">
                Preview is scaled to {PREVIEW_MAX}px max — the download renders at full resolution.
              </span>
            </div>
          </>
        )}

        {status && (
          <div className={`status ${status.type}`} role="alert">
            {status.message}
          </div>
        )}
      </div>
    </div>
  );
}
