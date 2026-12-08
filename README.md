<div align="center">
  <a href="https://localdockit.com/">
    <img src="./assets/og-cover.png" alt="LocalDocKit — Local PDF Converter, Compressor & Photo Studio" width="760" />
  </a>

  <h1>LocalDocKit — 100% Browser-Local PDF, OCR &amp; Passport Studio</h1>
  <p>
    <strong>Convert, compress to exact KB limits, merge, split, sign, redact, and OCR PDFs &amp; photos offline inside browser memory — zero server uploads.</strong>
  </p>

  <p>
    <a href="https://localdockit.com/"><strong>Launch Live Web App &rarr; localdockit.com</strong></a>
    &bull;
    <a href="https://localdockit.com/guides"><strong>Guides &amp; Passport Specs</strong></a>
    &bull;
    <a href="https://localdockit.com/privacy"><strong>Zero-Upload Privacy Proof</strong></a>
  </p>
</div>

---

## Why LocalDocKit?

Most free online PDF converters and passport photo resizers require uploading sensitive passports, Aadhaar cards, SSNs, tax forms (`W-9`), resumes, and bank statements to remote cloud servers.

**LocalDocKit** keeps **100% of processing inside your device RAM**:
- **Zero File Uploads:** Inspect Chrome/Firefox DevTools **Network** tab while processing — `0` user file bytes ever leave your browser.
- **Works Offline:** Once loaded, runs offline as an installable Progressive Web App (**PWA**) and Android app.
- **No Forced Account Wall:** Open any tool, drop or paste (`Ctrl+V`) files, preview before/after quality live, and download immediately.

---

## Core Tool Studios

### PDF & Document Operations
| Tool | Key Capabilities | Direct Link |
| :--- | :--- | :--- |
| **Local PDF Converter** | Convert PDFs offline to Word (`.DOCX`), Excel (`.XLSX`/`.CSV`), Markdown, HTML, JSON, TXT, or PNG | [localdockit.com/pdf-converter](https://localdockit.com/pdf-converter) |
| **PDF to Word (`.DOCX`)** | Extract selectable PDF text or scanned pages (via offline OCR fallback) into editable Word docs | [localdockit.com/pdf-to-word](https://localdockit.com/pdf-to-word) |
| **PDF to Excel (`.XLSX` / `.CSV`)** | Cluster PDF text coordinates into clean table rows and spreadsheets locally | [localdockit.com/pdf-to-excel](https://localdockit.com/pdf-to-excel) |
| **Target-KB PDF Compressor** | Text-preserving lossless stream optimization + adaptive binary-search compression (`20 KB` – `5 MB`) | [localdockit.com/compress-pdf](https://localdockit.com/compress-pdf) |
| **Merge, Split & Rotate PDFs** | Visual page picker, per-page `+90°` rotate, `Odd/Even/Invert` quick select, and Max-KB splitting | [localdockit.com/merge-pdf](https://localdockit.com/merge-pdf) |
| **Sign, Fill Forms & Annotate** | Detect & fill native AcroForm fields, draw/upload transparent signatures, stamp dates & boxes | [localdockit.com/sign-pdf](https://localdockit.com/sign-pdf) |
| **PII & SSN PDF Redactor** | Auto-detect Emails, Phones, Aadhaar, PAN, or keywords (with OCR fallback on scans) and permanently flatten pages + strip XMP metadata | [localdockit.com/redact-pdf](https://localdockit.com/redact-pdf) |
| **Offline OCR & Visual Diff** | Multi-language local OCR (`Tesseract.js`), line-by-line text diff, and onion-skin visual overlay compare | [localdockit.com/ocr-pdf-image-to-text](https://localdockit.com/ocr-pdf-image-to-text) |

### Passport Photos, ID Cards & Image Studio
| Tool | Key Capabilities | Direct Link |
| :--- | :--- | :--- |
| **Global Passport & Visa Photos** | US `2×2 in` / DS-160, UK & Schengen `35×45 mm`, Canada `50×70 mm`, India UPSC/SSC/PAN (`20–50 KB`) | [localdockit.com/us-passport-photo-2x2](https://localdockit.com/us-passport-photo-2x2) |
| **Front + Back ID Print Joiner** | Combine front and back of Aadhaar, PAN, driver's license, or insurance ID onto a single printable sheet + blur sensitive digits | [localdockit.com/join-front-back-id-card](https://localdockit.com/join-front-back-id-card) |
| **Mobile Document Scanner** | Camera capture, 4-corner perspective warp deskew, B&amp;W photocopy / glare cleanup, multi-page batch queue to PDF | [localdockit.com/mobile-document-scanner](https://localdockit.com/mobile-document-scanner) |
| **Image Converter & Target-KB** | Convert JPG, PNG, WebP, AVIF, ICO &amp; Apple iPhone HEIC locally with automatic EXIF/GPS stripping | [localdockit.com/image-convert](https://localdockit.com/image-convert) |

---

## Screenshots

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>Home Studio (Desktop Light Mode)</strong><br /><br />
      <img src="./assets/home-desktop.png" alt="LocalDocKit Studio Home" />
    </td>
    <td width="50%" valign="top">
      <strong>Target-KB PDF Compressor (Dark Studio)</strong><br /><br />
      <img src="./assets/compress-pdf-dark.png" alt="LocalDocKit Compress PDF Dark Mode" />
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <strong>Mobile Responsive Passport &amp; Photo Studio (390&times;844)</strong><br /><br />
      <img src="./assets/mobile-passport-studio.png" alt="LocalDocKit Mobile Passport Studio" width="320" />
    </td>
  </tr>
</table>

---

## Client-Side Architecture

- **PDF Manipulation:** Dedicated Web Worker execution (`@cantoo/pdf-lib`) for merges, splits, encryption/unlocking, N-Up imposition, and metadata sanitization without freezing UI frames.
- **Rendering & Raster Pipelines:** Offline bundled `pdfjs-dist` worker + HTML5 Canvas (`OffscreenCanvas` where supported) with adaptive Target-KB binary search.
- **On-Device OCR & AI:** Client-side `tesseract.js` OCR and quantized `onnxruntime-web` background removal.
- **Edge Security & Hosting:** Static pre-rendered HTML + Workbox PWA served over HTTPS with strict `Content-Security-Policy` headers on Cloudflare Pages.

---

## Feedback & Bug Reports

Found an edge case, missing portal size preset (`UPSC`, `USCIS`, `Schengen`, `DV Lottery`), or browser issue?
- Open an issue right here in **[GitHub Issues](https://github.com/Saurav11343/LocalDocKit-Web/issues)**
- Or use the built-in **Report Bug / Request Size** dialog inside **[localdockit.com](https://localdockit.com/)**
