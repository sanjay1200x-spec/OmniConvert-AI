import { useRef, useState } from 'react';
import { formatBytes } from '../lib/files.js';

/*
 * Single- or multi-file dropzone with click-to-browse.
 * props:
 *   accept     input accept attribute, e.g. "image/*" or ".pdf"
 *   multiple   allow several files
 *   onFiles    (File[]) => void — receives the accepted files
 *   label      title line
 *   hint       small hint line (auto-extends with the accept type)
 *   disabled   block interaction
 */
export default function FileUpload({
  accept,
  multiple = false,
  onFiles,
  label = 'Drop your file here',
  hint = 'or click to browse',
  disabled = false
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  function handleFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    if (multiple) onFiles?.(files);
    else onFiles?.(files.slice(0, 1));
  }

  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    handleFiles(e.dataTransfer.files);
  }

  return (
    <div
      className={`upload-box ${dragging ? 'dragging' : ''} ${disabled ? 'disabled' : ''}`}
      onClick={() => !disabled && inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) inputRef.current?.click();
      }}
      aria-disabled={disabled}
    >
      <div className="upload-icon">⬆️</div>
      <div className="upload-title">{label}</div>
      <p className="upload-hint">
        {hint}
        {accept ? ` — accepts ${accept}` : ''}
      </p>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        disabled={disabled}
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = ''; // allow re-selecting the same file
        }}
      />
    </div>
  );
}

/* Small read-only chip showing one selected file. */
export function FileChip({ file, onRemove }) {
  return (
    <div className="file-chip">
      <span>📎</span>
      <span className="chip-name" title={file.name}>
        {file.name}
      </span>
      <span className="chip-size">{formatBytes(file.size)}</span>
      {onRemove && (
        <button className="chip-x" onClick={onRemove} aria-label={`Remove ${file.name}`}>
          ✕
        </button>
      )}
    </div>
  );
}
