import { useRef, useState } from 'react';
import { formatBytes } from '../lib/files.js';

/*
 * Multi-file dropzone that keeps its own selection state and reports the
 * full list back through onChange(File[]). Used by the PDF tools.
 * props:
 *   accept      input accept attribute
 *   max         maximum number of files (default 20)
 *   onChange    (File[]) => void
 *   label, hint dropzone copy
 */
export default function UploadBox({
  accept,
  max = 20,
  onChange,
  label = 'Drop files here',
  hint = 'or click to browse'
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [files, setFiles] = useState([]);

  function commit(next) {
    const capped = next.slice(0, max);
    setFiles(capped);
    onChange?.(capped);
  }

  function add(list) {
    const incoming = Array.from(list || []);
    const merged = [...files];
    for (const f of incoming) {
      if (merged.length >= max) break;
      // de-duplicate identical name+size selections
      if (!merged.some((m) => m.name === f.name && m.size === f.size)) merged.push(f);
    }
    commit(merged);
  }

  function remove(idx) {
    commit(files.filter((_, i) => i !== idx));
  }

  return (
    <div>
      <div
        className={`upload-box ${dragging ? 'dragging' : ''}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          add(e.dataTransfer.files);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
        }}
      >
        <div className="upload-icon">📂</div>
        <div className="upload-title">{label}</div>
        <p className="upload-hint">
          {hint} — up to {max} files{accept ? `, accepts ${accept}` : ''}
        </p>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple
          hidden
          onChange={(e) => {
            add(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {files.length > 0 && (
        <>
          <div className="file-list">
            {files.map((f, i) => (
              <div className="file-chip" key={`${f.name}-${f.size}-${i}`}>
                <span>📄</span>
                <span className="chip-name" title={f.name}>
                  {f.name}
                </span>
                <span className="chip-size">{formatBytes(f.size)}</span>
                <button className="chip-x" onClick={() => remove(i)} aria-label={`Remove ${f.name}`}>
                  ✕
                </button>
              </div>
            ))}
          </div>
          <div className="btn-row" style={{ marginTop: 12 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => commit([])}>
              Clear all
            </button>
            <span className="muted">
              {files.length} file{files.length > 1 ? 's' : ''} selected
            </span>
          </div>
        </>
      )}
    </div>
  );
}
