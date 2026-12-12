import { useState } from "react";
import { Link } from "react-router-dom";
import { PDFDocument } from "pdf-lib";
import { jsPDF } from "jspdf";
import JSZip from "jszip";
import { openPDF, releaseCanvas, renderPage } from "../services/pdf-renderer.js";

function downloadPDF(bytes, filename) {
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function readImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Unable to read the selected image."));
        return;
      }

      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Unable to open the selected image."));
      image.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Unable to read the selected image."));
    reader.readAsDataURL(file);
  });
}

export default function PDFTools() {
  const [mergeFiles, setMergeFiles] = useState([]);
  const [splitFile, setSplitFile] = useState(null);
  const [startPage, setStartPage] = useState("1");
  const [endPage, setEndPage] = useState("1");
  const [imageFiles, setImageFiles] = useState([]);
  const [compressFile, setCompressFile] = useState(null);
  const [compressQuality, setCompressQuality] = useState("balanced");
  const [imagesFile, setImagesFile] = useState(null);
  const [imageFormat, setImageFormat] = useState("image/png");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function compressPDF() {
    if (!compressFile) {
      setMessage("Please select a PDF to compress.");
      return;
    }

    const settings = {
      smaller: { scale: 0.8, quality: 0.48 },
      balanced: { scale: 1.15, quality: 0.68 },
      clearer: { scale: 1.5, quality: 0.84 },
    }[compressQuality];
    let sourceTask;
    let sourcePdf;
    let output;
    setLoading(true);
    try {
      sourceTask = await openPDF(compressFile);
      sourcePdf = await sourceTask.promise;
      for (let pageNumber = 1; pageNumber <= sourcePdf.numPages; pageNumber += 1) {
        const page = await sourcePdf.getPage(pageNumber);
        const pageSize = page.getViewport({ scale: 1 });
        const { canvas } = await renderPage(page, settings.scale);
        const orientation = pageSize.width > pageSize.height ? "landscape" : "portrait";
        if (pageNumber === 1) {
          output = new jsPDF({
            compress: true,
            unit: "pt",
            format: [pageSize.width, pageSize.height],
            orientation,
          });
        } else {
          output.addPage(
            [pageSize.width, pageSize.height],
            orientation,
          );
        }
        output.addImage(
          canvas.toDataURL("image/jpeg", settings.quality),
          "JPEG",
          0,
          0,
          pageSize.width,
          pageSize.height,
          undefined,
          "FAST",
        );
        releaseCanvas(canvas);
        setMessage(`Compressing page ${pageNumber} of ${sourcePdf.numPages}...`);
      }

      downloadBlob(output.output("blob"), "OmniConvert-Compressed.pdf");
      setMessage("Compressed PDF downloaded. Compare file sizes; image-heavy output is usually smaller.");
    } catch (error) {
      setMessage(error.message || "Unable to compress this PDF.");
    } finally {
      if (sourceTask) await sourceTask.destroy();
      setLoading(false);
    }
  }

  async function convertPDFToImages() {
    if (!imagesFile) {
      setMessage("Please select a PDF to convert to images.");
      return;
    }

    let sourceTask;
    let sourcePdf;
    const archive = new JSZip();
    const extension = imageFormat === "image/jpeg" ? "jpg" : "png";
    setLoading(true);
    try {
      sourceTask = await openPDF(imagesFile);
      sourcePdf = await sourceTask.promise;
      for (let pageNumber = 1; pageNumber <= sourcePdf.numPages; pageNumber += 1) {
        const page = await sourcePdf.getPage(pageNumber);
        const { canvas } = await renderPage(page, 1.5);
        const imageData = canvas.toDataURL(imageFormat).split(",")[1];
        archive.file(
          `page-${String(pageNumber).padStart(3, "0")}.${extension}`,
          imageData,
          { base64: true },
        );
        releaseCanvas(canvas);
        setMessage(`Rendering page ${pageNumber} of ${sourcePdf.numPages}...`);
      }

      downloadBlob(
        await archive.generateAsync({ type: "blob" }),
        "OmniConvert-PDF-Pages.zip",
      );
      setMessage("PDF pages converted and downloaded as a ZIP archive.");
    } catch (error) {
      setMessage(error.message || "Unable to convert this PDF to images.");
    } finally {
      if (sourceTask) await sourceTask.destroy();
      setLoading(false);
    }
  }

  async function mergePDFs() {
    if (mergeFiles.length < 2) {
      setMessage("Please select at least two PDF files to merge.");
      return;
    }

    setLoading(true);
    try {
      const mergedPdf = await PDFDocument.create();
      for (const file of mergeFiles) {
        const pdf = await PDFDocument.load(await file.arrayBuffer());
        const pages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        pages.forEach((page) => mergedPdf.addPage(page));
      }
      downloadPDF(await mergedPdf.save(), "OmniConvert-Merged.pdf");
      setMessage("PDF files merged successfully!");
    } catch {
      setMessage("Merge failed. Check that all selected files are valid PDFs.");
    } finally {
      setLoading(false);
    }
  }

  async function splitPDF() {
    if (!splitFile) {
      setMessage("Please select a PDF file.");
      return;
    }

    setLoading(true);
    try {
      const sourcePdf = await PDFDocument.load(await splitFile.arrayBuffer());
      const totalPages = sourcePdf.getPageCount();
      const start = Number(startPage);
      const end = Number(endPage);

      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 1 ||
        end > totalPages ||
        start > end
      ) {
        setMessage(`Enter a valid page range from 1 to ${totalPages}.`);
        return;
      }

      const outputPdf = await PDFDocument.create();
      const indexes = Array.from(
        { length: end - start + 1 },
        (_, index) => start - 1 + index,
      );
      const pages = await outputPdf.copyPages(sourcePdf, indexes);
      pages.forEach((page) => outputPdf.addPage(page));
      downloadPDF(await outputPdf.save(), "OmniConvert-Split.pdf");
      setMessage("Selected pages extracted successfully!");
    } catch {
      setMessage("Unable to split this PDF. Check that it is a valid PDF file.");
    } finally {
      setLoading(false);
    }
  }

  async function imagesToPDF() {
    if (imageFiles.length === 0) {
      setMessage("Please select one or more images.");
      return;
    }

    setLoading(true);
    try {
      const pdf = new jsPDF();
      for (let index = 0; index < imageFiles.length; index += 1) {
        const image = await readImage(imageFiles[index]);
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d");
        if (!context) {
          throw new Error("Image conversion is not supported by this browser.");
        }
        context.drawImage(image, 0, 0);

        if (index > 0) pdf.addPage();

        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const ratio = Math.min(
          pageWidth / image.naturalWidth,
          pageHeight / image.naturalHeight,
        );
        const width = image.naturalWidth * ratio;
        const height = image.naturalHeight * ratio;
        const x = (pageWidth - width) / 2;
        const y = (pageHeight - height) / 2;
        pdf.addImage(canvas.toDataURL("image/png"), "PNG", x, y, width, height);
      }

      pdf.save("OmniConvert-Images.pdf");
      setMessage("Images converted into PDF successfully!");
    } catch (error) {
      setMessage(error.message || "Image to PDF conversion failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="tool-page">
      <Link to="/" className="back-link">
        ← Back to Home
      </Link>

      <div className="page-heading">
        <span className="tag">OMNICONVERT AI</span>
        <h1>PDF Tools</h1>
        <p>Manage your PDF files with easy online tools.</p>
      </div>

      <div className="pdf-grid">
        <section className="tool-panel">
          <h2>Merge PDFs</h2>
          <p>Select two or more PDF files to combine them.</p>
          <input
            type="file"
            accept="application/pdf,.pdf"
            multiple
            onChange={(event) => {
              setMergeFiles(Array.from(event.target.files || []));
              setMessage("");
            }}
          />
          {mergeFiles.length > 0 && (
            <p className="selected-file">
              {mergeFiles.length} PDF file(s) selected
            </p>
          )}
          <button
            className="primary-btn"
            onClick={mergePDFs}
            disabled={loading}
          >
            Merge PDFs
          </button>
        </section>

        <section className="tool-panel">
          <h2>Split PDF</h2>
          <p>Extract a page range into a separate PDF file.</p>
          <input
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) => {
              setSplitFile(event.target.files?.[0] || null);
              setMessage("");
            }}
          />
          <label className="field-label" htmlFor="start-page">
            Start page
          </label>
          <input
            id="start-page"
            type="number"
            min="1"
            value={startPage}
            onChange={(event) => setStartPage(event.target.value)}
          />
          <label className="field-label" htmlFor="end-page">
            End page
          </label>
          <input
            id="end-page"
            type="number"
            min="1"
            value={endPage}
            onChange={(event) => setEndPage(event.target.value)}
          />
          <button
            className="primary-btn"
            onClick={splitPDF}
            disabled={loading}
          >
            Extract Pages
          </button>
        </section>

        <section className="tool-panel">
          <h2>Images to PDF</h2>
          <p>Combine multiple images into one PDF document.</p>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(event) => {
              setImageFiles(Array.from(event.target.files || []));
              setMessage("");
            }}
          />
          {imageFiles.length > 0 && (
            <p className="selected-file">
              {imageFiles.length} image(s) selected
            </p>
          )}
          <button
            className="primary-btn"
            onClick={imagesToPDF}
            disabled={loading}
          >
            Convert to PDF
          </button>
        </section>

        <section className="tool-panel">
          <h2>Compress PDF</h2>
          <p>Reduce page image quality/resolution to make an image-heavy PDF smaller.</p>
          <p className="note">
            This rasterizes pages: searchable text, links, forms, and vector detail are not retained.
            It may not reduce text-only PDFs.
          </p>
          <input
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) => {
              setCompressFile(event.target.files?.[0] || null);
              setMessage("");
            }}
          />
          <label className="field-label" htmlFor="compression-quality">
            Image quality
          </label>
          <select
            id="compression-quality"
            value={compressQuality}
            onChange={(event) => setCompressQuality(event.target.value)}
          >
            <option value="smaller">Smaller file</option>
            <option value="balanced">Balanced</option>
            <option value="clearer">Clearer pages</option>
          </select>
          <button className="primary-btn" onClick={compressPDF} disabled={loading}>
            Compress PDF
          </button>
        </section>

        <section className="tool-panel">
          <h2>PDF to Images</h2>
          <p>Render each PDF page into an image and download them together as a ZIP.</p>
          <input
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) => {
              setImagesFile(event.target.files?.[0] || null);
              setMessage("");
            }}
          />
          <label className="field-label" htmlFor="pdf-image-format">
            Image format
          </label>
          <select
            id="pdf-image-format"
            value={imageFormat}
            onChange={(event) => setImageFormat(event.target.value)}
          >
            <option value="image/png">PNG</option>
            <option value="image/jpeg">JPG</option>
          </select>
          <button
            className="primary-btn"
            onClick={convertPDFToImages}
            disabled={loading}
          >
            Convert PDF to Images
          </button>
        </section>
      </div>

      {loading && <p className="status-message">Processing your files...</p>}
      {message && (
        <p className="status-message" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
