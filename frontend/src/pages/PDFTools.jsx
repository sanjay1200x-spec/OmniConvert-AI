import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { PDFDocument, degrees } from 'pdf-lib';
import UploadBox from '../components/UploadBox.jsx';
import { downloadBlob, logActivity, replaceExtension } from '../lib/files.js';

/*
 * PDF workspace — merge, split, extract, delete, rotate, reorder.
 * Every operation uses pdf-lib locally; no file ever leaves the browser.
 */

const TABS = [
  { id: 'merge', label: 'Merge', icon: '🧩' },
  { id: 'split', label: 'Split', icon: '✂️' },
  { id: 'extract', label: 'Extract pages', icon: '📤' },
  { id: 'delete', label: 'Delete pages', icon: '🗑️' },
  { id: 'rotate', label: 'Rotate', icon: '🔄' },
  { id: 'reorder', label: 'Reorder', icon: '↕️' }
];

const SINGLE_FILE_TABS = ['split', 'extract', 'delete', 'rotate', 'reorder'];
const MAX_RENDERED_PAGES = 80;

/* Parse "1-3,5,8-10" into a sorted array of 1-based page numbers. */
function parseRange(str, pageCount) {
  const pages = new Set();
  const parts = String(str).split(',').map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return [];
  for (const part of parts) {
    const m = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!m) throw new Error(`"${part}" is not a valid page range. Use forms like 3 or 2-5.`);
    const a = parseInt(m[1], 10);
    const b = m[2] ? parseInt(m[2], 10) : a;
    if (a < 1 || b < 1) throw new Error('Page numbers start at 1.');
    if (a > pageCount || b > pageCount) {
      throw new Error(`Range ${part} is out of bounds — this PDF has ${pageCount} page${pageCount > 1 ? 's' : ''}.`);
    }
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    for (let p = lo; p <= hi; p++) pages.add(p);
  }
  return [...pages].sort((x, y) => x - y);
}

export default function PDFTools() {
  const [tab, setTab] = useState('merge');
  const [files, setFiles] = useState([]);
  const [pageCounts, setPageCounts] = useState([]);
  const [selected, setSelected] = useState([]); // 1-based page numbers
  const [order, setOrder] = useState([]); // 1-based page numbers, current order
  const [rangeStr, setRangeStr] = useState('');
  const [rotateBy, setRotateBy] = useState(90);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);

  /* Voice deep-link: /pdf-tools?voiceTab=split preselects the tool tab (OmniVoice). */
  const location = useLocation();
  useEffect(() => {
    const want = new URLSearchParams(location.search).get('voiceTab');
    if (want && TABS.some((t) => t.id === want)) setTab(want);
  }, [location]);

  const primary = files[0] || null;
  const pageCount = pageCounts[0] || 0;
  const needsMultiple = tab === 'merge';
  const ready = needsMultiple ? files.length >= 2 : !!primary;

  /* Read page counts whenever the file list changes. */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const counts = [];
      for (const f of files) {
        try {
          const doc = await PDFDocument.load(await f.arrayBuffer());
          counts.push(doc.getPageCount());
        } catch {
          counts.push(0); // unreadable/encrypted — surfaced at run time
        }
      }
      if (!cancelled) {
        setPageCounts(counts);
        // reset per-page state for the new primary file
        setSelected([]);
        setOrder(counts[0] ? Array.from({ length: counts[0] }, (_, i) => i + 1) : []);
        setRangeStr('');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [files]);

  /* Keep selection/order sane when the tab changes. */
  useEffect(() => {
    setSelected([]);
    setStatus(null);
  }, [tab]);

  const shownPages = useMemo(() => Math.min(pageCount, MAX_RENDERED_PAGES), [pageCount]);

  function togglePage(n) {
    setSelected((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n].sort((a, b) => a - b)));
  }

  function setStatusBoth(type, message) {
    setStatus({ type, message });
  }

  async function loadPrimary() {
    if (!primary) throw new Error('Select a PDF file first.');
    const bytes = new Uint8Array(await primary.arrayBuffer());
    let doc;
    try {
      doc = await PDFDocument.load(bytes);
    } catch (e) {
      throw new Error(
        `Could not read "${primary.name}": ${e?.message || 'unsupported or password-protected PDF'}.`
      );
    }
    return doc;
  }

  async function saveDoc(doc, outName, toolLabel) {
    const outBytes = await doc.save();
    downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), outName);
    logActivity({ name: outName, tool: toolLabel, category: 'pdf' });
    setStatusBoth('success', `Done — ${outName} downloaded (${(outBytes.length / 1024).toFixed(1)} KB).`);
  }

  /* Copy the given 1-based page numbers (in order) into a fresh document. */
  async function buildFrom(pageNumbers) {
    const src = await loadPrimary();
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, pageNumbers.map((p) => p - 1));
    copied.forEach((p) => out.addPage(p));
    return out;
  }

  async function runMerge() {
    if (files.length < 2) throw new Error('Merge needs at least two PDF files.');
    const out = await PDFDocument.create();
    for (const f of files) {
      let src;
      try {
        src = await PDFDocument.load(await f.arrayBuffer());
      } catch (e) {
        throw new Error(`Could not read "${f.name}": ${e?.message || 'unsupported PDF'}.`);
      }
      const pages = await out.copyPages(src, src.getPageIndices());
      pages.forEach((p) => out.addPage(p));
    }
    const total = out.getPageCount();
    await saveDoc(out, `omniconvert-merged-${files.length}-files.pdf`, 'PDF Merge');
    return total;
  }

  async function runSplit() {
    const pages = parseRange(rangeStr, pageCount);
    if (!pages.length) throw new Error('Enter the pages to keep, e.g. 1-3,7.');
    const out = await buildFrom(pages);
    await saveDoc(out, replaceExtension(primary.name, `split.pdf`), 'PDF Split');
  }

  async function runExtract() {
    if (!selected.length) throw new Error('Select at least one page to extract.');
    const out = await buildFrom(selected);
    await saveDoc(out, replaceExtension(primary.name, `extract.pdf`), 'PDF Extract');
  }

  async function runDelete() {
    if (!selected.length) throw new Error('Select the pages you want to delete.');
    const keep = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => !selected.includes(p));
    if (!keep.length) throw new Error('Deleting every page would leave an empty PDF.');
    const out = await buildFrom(keep);
    await saveDoc(out, replaceExtension(primary.name, `removed-${selected.length}-pages.pdf`), 'PDF Delete');
  }

  async function runRotate() {
    const targets = selected.length ? selected : Array.from({ length: pageCount }, (_, i) => i + 1);
    const out = await buildFrom(targets);
    out.getPages().forEach((p) => {
      const cur = p.getRotation().angle || 0;
      p.setRotation(degrees((cur + rotateBy) % 360));
    });
    await saveDoc(
      out,
      replaceExtension(primary.name, selected.length ? `rotated-${selected.length}-pages.pdf` : `rotated.pdf`),
      'PDF Rotate'
    );
  }

  async function runReorder() {
    if (order.length !== pageCount) throw new Error('Page order is out of sync — reselect the file.');
    const out = await buildFrom(order);
    await saveDoc(out, replaceExtension(primary.name, 'reordered.pdf'), 'PDF Reorder');
  }

  async function handleRun() {
    setBusy(true);
    setStatus(null);
    try {
      if (tab === 'merge') await runMerge();
      else if (tab === 'split') await runSplit();
      else if (tab === 'extract') await runExtract();
      else if (tab === 'delete') await runDelete();
      else if (tab === 'rotate') await runRotate();
      else if (tab === 'reorder') await runReorder();
    } catch (e) {
      setStatusBoth('error', e?.message || 'Something went wrong while processing the PDF.');
    } finally {
      setBusy(false);
    }
  }

  function movePage(idx, dir) {
    const target = idx + dir;
    if (target < 0 || target >= order.length) return;
    setOrder((o) => {
      const next = [...o];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }

  const RUNNERS = {
    merge: { run: runMerge, label: `Merge ${files.length || ''} PDFs`.trim(), hint: 'Combine every selected PDF into one document, in selection order.' },
    split: { run: runSplit, label: 'Split PDF', hint: 'Create a new PDF containing only the page range you enter.' },
    extract: { run: runExtract, label: 'Extract selected pages', hint: 'Pick pages below — they are copied into a brand-new PDF.' },
    delete: { run: runDelete, label: 'Delete selected pages', hint: 'Pick pages below — they are removed, everything else is kept.' },
    rotate: { run: runRotate, label: `Rotate ${selected.length ? `${selected.length} selected page(s)` : 'all pages'}`, hint: 'Select pages to rotate (or none to rotate every page).' },
    reorder: { run: runReorder, label: 'Save reordered PDF', hint: 'Use the arrows on each page to set the new order.' }
  };
  const runner = RUNNERS[tab];

  return (
    <div className="container">
      <div className="page-head">
        <span className="eyebrow">Documents</span>
        <h1>PDF Tools</h1>
        <p>Merge, split, extract, delete, rotate and reorder PDF pages — processed locally with pdf-lib, never uploaded.</p>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={tab === t.id ? 'tab active' : 'tab'}
            onClick={() => setTab(t.id)}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      <div className="panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">
              {TABS.find((t) => t.id === tab)?.icon} {TABS.find((t) => t.id === tab)?.label}
            </h2>
            <p className="panel-sub">{runner.hint}</p>
          </div>
          {pageCount > 0 && (
            <span className="badge">
              {primary.name} · {pageCount} page{pageCount > 1 ? 's' : ''}
            </span>
          )}
        </div>

        <UploadBox
          accept="application/pdf,.pdf"
          max={needsMultiple ? 20 : 1}
          onChange={setFiles}
          label={needsMultiple ? 'Drop PDF files to combine' : 'Drop a PDF file'}
          hint={needsMultiple ? 'two or more files required' : 'one file required'}
        />

        {SINGLE_FILE_TABS.includes(tab) && files.length > 1 && (
          <div className="status info">
            This tool works on a single PDF — using the first file ({primary?.name}). Clear the list to switch files.
          </div>
        )}

        {needsMultiple && files.length === 1 && (
          <div className="status info">Add at least one more PDF to merge.</div>
        )}

        {pageCount > 0 && tab !== 'merge' && (
          <div style={{ marginTop: 18 }}>
            {pageCount > MAX_RENDERED_PAGES && (
              <div className="status info">
                Showing the first {MAX_RENDERED_PAGES} of {pageCount} pages for performance —
                range/split input still covers the whole document.
              </div>
            )}

            {(tab === 'extract' || tab === 'delete' || tab === 'rotate') && (
              <div className="btn-row" style={{ marginBottom: 10 }}>
                <button className="btn btn-ghost btn-sm" onClick={() => setSelected(Array.from({ length: shownPages }, (_, i) => i + 1))}>
                  Select all shown
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => setSelected([])}>
                  Clear selection
                </button>
                <span className="muted">{selected.length} selected</span>
              </div>
            )}

            <div className="page-grid">
              {Array.from({ length: shownPages }, (_, i) => i + 1).map((n) => {
                const isSelected = selected.includes(n);
                const orderIdx = order.indexOf(n);
                return (
                  <div
                    key={n}
                    className={`page-thumb ${isSelected ? 'selected' : ''}`}
                    onClick={() => tab !== 'reorder' && togglePage(n)}
                    title={`Page ${n}${tab === 'reorder' ? ` — position ${orderIdx + 1}` : ''}`}
                  >
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        display: 'grid',
                        placeItems: 'center',
                        background: 'linear-gradient(160deg,#f8fafc,#e2e8f0)',
                        color: '#0f172a',
                        fontFamily: 'Sora, sans-serif',
                        fontWeight: 800,
                        fontSize: 22
                      }}
                    >
                      {n}
                    </div>
                    <span className="page-num">p{n}</span>
                    {tab === 'reorder' && <span className="order-badge">{orderIdx + 1}</span>}
                    {tab === 'reorder' && (
                      <div className="order-controls" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => movePage(order.indexOf(n), -1)} aria-label="Move earlier">
                          ◀
                        </button>
                        <button onClick={() => movePage(order.indexOf(n), 1)} aria-label="Move later">
                          ▶
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'split' && pageCount > 0 && (
          <div className="field" style={{ marginTop: 18 }}>
            <label className="label" htmlFor="split-range">Pages to keep (range syntax)</label>
            <input
              id="split-range"
              className="input"
              placeholder="e.g. 1-3, 7, 10-12"
              value={rangeStr}
              onChange={(e) => setRangeStr(e.target.value)}
            />
            <p className="muted" style={{ marginTop: 6, marginBottom: 0 }}>
              Comma-separated pages and ranges. Document has {pageCount} pages.
            </p>
          </div>
        )}

        {tab === 'rotate' && pageCount > 0 && (
          <div className="field" style={{ marginTop: 18 }}>
            <label className="label" htmlFor="rotate-angle">Rotation applied</label>
            <select
              id="rotate-angle"
              className="select"
              value={rotateBy}
              onChange={(e) => setRotateBy(Number(e.target.value))}
            >
              <option value={90}>90° clockwise</option>
              <option value={180}>180°</option>
              <option value={270}>90° counter-clockwise</option>
            </select>
          </div>
        )}

        <div className="divider-line" />

        <div className="btn-row">
          <button className="btn btn-primary" onClick={handleRun} disabled={busy || !ready}>
            {busy ? (
              <>
                <span className="spinner" /> Processing…
              </>
            ) : (
              runner.label
            )}
          </button>
          {status?.type === 'success' && (
            <button className="btn btn-ghost" onClick={() => setStatus(null)}>
              Reset
            </button>
          )}
        </div>

        {status && (
          <div className={`status ${status.type}`} role="alert">
            {status.message}
          </div>
        )}
      </div>

      <div className="callout">
        🔒 <span><strong>Privacy:</strong> every operation runs in this tab using pdf-lib. Your files are read from
        disk into memory and the result is written straight back as a download — nothing is sent to any server.</span>
      </div>
    </div>
  );
}
