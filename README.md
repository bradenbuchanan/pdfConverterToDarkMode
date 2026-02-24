# PDF Dark Mode Inverter

A client-side web application that converts PDFs to dark mode themes for comfortable reading in low-light environments.

**[Live Demo](#)** | **[Source Code](#)**

---

## Overview

The PDF Dark Mode Inverter solves a common problem: eye strain from reading bright PDF documents at night. Upload any PDF, preview it with your chosen dark theme, and download a permanently converted copy — all without ever sending your file to a server.

The core challenge was balancing performance, output quality, and browser stability when handling large documents (300+ pages).

## Features

- **Client-Side Processing** — All PDF manipulation happens in the browser. Files are never uploaded to a server.
- **Multiple Dark Themes** — Choose between *Hard Dark* (high-contrast inversion), *Subtle Dark* (softer, warmer tones), or standard *Light* mode.
- **Interactive PDF Viewer** — Paginate through your document before downloading.
- **High-Performance PDF Generation** — Batch-based processing handles large PDFs (300+ pages) without crashing the browser.
- **Responsive UI** — Built with Tailwind CSS; works on desktop and mobile.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, JavaScript (ES6+) |
| Styling | Tailwind CSS |
| PDF Parsing & Rendering | [PDF.js](https://mozilla.github.io/pdf.js/) (Mozilla) |
| PDF Generation | [jsPDF](https://github.com/parallax/jsPDF) |

## How It Works

### Applying the Dark Mode Filter

The dark mode effect is applied using CSS `filter` properties (`invert()`, `hue-rotate()`) on an HTML `<canvas>` element. To permanently bake the effect into the downloaded PDF:

1. Render the original PDF page onto a hidden canvas
2. Apply the CSS filter to that canvas
3. Draw the filtered result onto a new canvas
4. Convert the canvas to a JPEG/PNG image
5. Add the image to a new page in the jsPDF document

### Handling Large PDFs: Batched Processing

The naive approach of rendering all pages in parallel with `Promise.all` crashes the browser for documents over ~50 pages — too many high-resolution images in RAM at once.

The solution is **batched parallel processing**: pages are processed in configurable chunks, giving the speed benefits of parallelism without the memory overhead.

```javascript
const BATCH_SIZE = 30;

for (let i = 1; i <= pdfDoc.numPages; i += BATCH_SIZE) {
  const startPage = i;
  const endPage = Math.min(i + BATCH_SIZE - 1, pdfDoc.numPages);

  const pagePromises = [];
  for (let j = startPage; j <= endPage; j++) {
    pagePromises.push(processPage(j));
  }

  // Wait for the current batch before starting the next
  const batchPagesData = await Promise.all(pagePromises);
  allPagesData.push(...batchPagesData);
}
```

## Future Improvements

- **Text Selectability** — The current output is image-based, so text is not selectable. A future version could overlay an invisible text layer to restore this.
- **Web Workers** — Offload heavy rendering to a Web Worker to keep the UI thread responsive during large downloads.
- **Theme Customization** — Let users fine-tune brightness, contrast, and sepia levels to create and save their own themes.
