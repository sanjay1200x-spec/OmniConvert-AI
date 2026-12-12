
import { useState } from "react";
import {
  Upload, File, X, FileText, Image, Music, Video, CheckCircle
} from "lucide-react";

export default function FileUpload() {
  const [files, setFiles] = useState([]);
  const [dragging, setDragging] = useState(false);

  const addFiles = (selectedFiles) => {
    const newFiles = Array.from(selectedFiles).map((file) => ({
      id: `${file.name}-${file.lastModified}-${Math.random()}`,
      file,
    }));

    setFiles((prev) => [...prev, ...newFiles]);
  };

  const removeFile = (id) => {
    setFiles((prev) => prev.filter((item) => item.id !== id));
  };

  const getIcon = (fileName) => {
    const ext = fileName.split(".").pop().toLowerCase();

    if (["jpg", "jpeg", "png", "webp", "gif"].includes(ext))
      return <Image size={22} />;

    if (["mp3", "wav", "aac", "ogg"].includes(ext))
      return <Music size={22} />;

    if (["mp4", "mov", "avi", "mkv"].includes(ext))
      return <Video size={22} />;

    if (["pdf", "doc", "docx", "txt"].includes(ext))
      return <FileText size={22} />;

    return <File size={22} />;
  };

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024)
      return `${(bytes / 1024).toFixed(1)} KB`;

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="upload-page">
      <div className="upload-heading">
        <h1>Upload Your Files</h1>
        <p>Upload images, documents, audio and video files.</p>
      </div>

      <div
        className={`drop-zone ${dragging ? "dragging" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
      >
        <div className="drop-icon">
          <Upload size={35} />
        </div>

        <h2>Drag & Drop Your Files</h2>
        <p>or click below to browse your computer</p>

        <label className="primary-btn">
          <Upload size={18} />
          Choose Files
          <input
            type="file"
            multiple
            hidden
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>

        <p className="upload-note">
          Images • PDF • Audio • Video • Documents
        </p>
      </div>

      <div className="file-list-header">
        <h2>Selected Files ({files.length})</h2>
        {files.length > 0 && (
          <button
            className="remove-file"
            onClick={() => setFiles([])}
          >
            Clear All
          </button>
        )}
      </div>

      <div className="file-list">
        {files.length === 0 ? (
          <div className="empty-files">
            <File size={35} />
            <p>No files selected yet.</p>
          </div>
        ) : (
          files.map(({ id, file }) => (
            <div className="file-item" key={id}>
              <div className="file-icon">
                {getIcon(file.name)}
              </div>

              <div className="file-info">
                <h3>{file.name}</h3>
                <p>{formatSize(file.size)}</p>
              </div>

              <div className="file-status">
                <CheckCircle size={19} />
              </div>

              <button
                className="remove-file"
                onClick={() => removeFile(id)}
                title="Remove file"
              >
                <X size={19} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
