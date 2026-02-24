// Set the worker script path for PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.11.338/pdf.worker.min.js`;

const pdfFileInput = document.getElementById('pdf-file');
const pdfViewer = document.getElementById('pdf-viewer');
const uploadContainer = document.getElementById('upload-container');
const canvasContainer = document.getElementById('canvas-container');
const canvas = document.getElementById('pdf-canvas');
const pageNumDisplay = document.getElementById('page-num');
const prevPageBtn = document.getElementById('prev-page');
const nextPageBtn = document.getElementById('next-page');
const loader = document.getElementById('loader');
const downloadPdfBtn = document.getElementById('download-pdf-btn');
const themeRadios = document.querySelectorAll('input[name="theme"]');
const uploadPrompt = document.getElementById('upload-prompt');

let pdfDoc = null;
let pageNum = 1;
let pageRendering = false;
let pageNumPending = null;
const scale = 1.5;
const ctx = canvas.getContext('2d');

// Render a specific page
const renderPage = (num) => {
  pageRendering = true;
  loader.classList.remove('hidden');

  pdfDoc.getPage(num).then((page) => {
    const viewport = page.getViewport({ scale: scale });
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    const renderContext = {
      canvasContext: ctx,
      viewport: viewport,
    };
    const renderTask = page.render(renderContext);

    renderTask.promise.then(() => {
      pageRendering = false;
      loader.classList.add('hidden');
      downloadPdfBtn.disabled = false;
      if (pageNumPending !== null) {
        renderPage(pageNumPending);
        pageNumPending = null;
      }
    });
  });

  pageNumDisplay.textContent = `Page ${num} of ${pdfDoc.numPages}`;
  updateNavButtons();
};

// Download the entire PDF with the selected theme (Batched Parallel Processing Version)
// Replace your existing downloadPdf function with this one

const downloadPdf = async () => {
  const originalBtnText = downloadPdfBtn.innerHTML;
  downloadPdfBtn.disabled = true;

  try {
    // --- Lines to change ---
    const BATCH_SIZE = 30; // Increased from 10
    const downloadScale = 2.0; // Increased from 1.5 for higher quality text
    // -----------------------

    const allPagesData = []; // Array to hold the data for all pages.

    // Get the selected theme's filter style
    const selectedTheme = document.querySelector(
      'input[name="theme"]:checked'
    ).value;
    let filterStyle = 'none';
    if (selectedTheme === 'dark') {
      filterStyle = 'invert(1) hue-rotate(180deg)';
    } else if (selectedTheme === 'subtle') {
      filterStyle = 'invert(0.84) hue-rotate(180deg)';
    }

    // Loop through the document in batches
    for (let i = 1; i <= pdfDoc.numPages; i += BATCH_SIZE) {
      const startPage = i;
      const endPage = Math.min(i + BATCH_SIZE - 1, pdfDoc.numPages);

      downloadPdfBtn.innerHTML = `<span class="loader-small"></span> Processing ${startPage}-${endPage}...`;

      const pagePromises = [];
      for (let j = startPage; j <= endPage; j++) {
        // This async function processes a single page and returns its image data
        const processPage = (async (pageNum) => {
          const page = await pdfDoc.getPage(pageNum);
          const viewport = page.getViewport({ scale: downloadScale });
          const tempCanvas = document.createElement('canvas');
          const tempCtx = tempCanvas.getContext('2d');
          tempCanvas.height = viewport.height;
          tempCanvas.width = viewport.width;
          tempCtx.fillStyle = 'white';
          tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
          await page.render({ canvasContext: tempCtx, viewport: viewport })
            .promise;

          let imageDataSource = tempCanvas;
          if (selectedTheme !== 'light') {
            const filterCanvas = document.createElement('canvas');
            const filterCtx = filterCanvas.getContext('2d');
            filterCanvas.width = tempCanvas.width;
            filterCanvas.height = tempCanvas.height;
            if (selectedTheme === 'subtle') {
              filterCtx.fillStyle = '#2a2929';
              filterCtx.fillRect(0, 0, filterCanvas.width, filterCanvas.height);
            }
            filterCtx.filter = filterStyle;
            filterCtx.drawImage(tempCanvas, 0, 0);
            imageDataSource = filterCanvas;
          }

          return {
            imgData: imageDataSource.toDataURL('image/jpeg', 0.95), // Quality increased slightly to 0.95
            width: viewport.width,
            height: viewport.height,
          };
        })(j);
        pagePromises.push(processPage);
      }

      // Wait for the current BATCH of pages to finish processing
      const batchPagesData = await Promise.all(pagePromises);
      allPagesData.push(...batchPagesData);
    }

    // --- Now create the PDF from the collected data ---
    downloadPdfBtn.innerHTML = `<span class="loader-small"></span> Assembling PDF...`;

    const { jsPDF } = window.jspdf;
    const firstPage = allPagesData[0];
    const pdf = new jsPDF({
      orientation: firstPage.width > firstPage.height ? 'l' : 'p',
      unit: 'px',
      format: [firstPage.width, firstPage.height],
    });

    allPagesData.forEach((pageData, index) => {
      if (index > 0) {
        pdf.addPage(
          [pageData.width, pageData.height],
          pageData.width > pageData.height ? 'l' : 'p'
        );
      }
      pdf.addImage(
        pageData.imgData,
        'JPEG',
        0,
        0,
        pageData.width,
        pageData.height
      );
    });

    const filename = `${selectedTheme}-mode-${pdfFileInput.files[0].name}`;
    pdf.save(filename);
  } catch (error) {
    console.error('Failed to generate PDF:', error);
    alert('Sorry, there was an error creating the PDF.');
  } finally {
    downloadPdfBtn.disabled = false;
    downloadPdfBtn.innerHTML = originalBtnText;
  }
};

// Apply theme based on selection
const applyTheme = () => {
  const selectedTheme = document.querySelector(
    'input[name="theme"]:checked'
  ).value;
  canvasContainer.classList.remove(
    'light-mode',
    'dark-mode-hard',
    'dark-mode-subtle'
  );

  if (selectedTheme === 'dark') {
    canvasContainer.classList.add('dark-mode-hard');
  } else if (selectedTheme === 'subtle') {
    canvasContainer.classList.add('dark-mode-subtle');
  } else {
    canvasContainer.classList.add('light-mode');
  }
};

const queueRenderPage = (num) => {
  if (pageRendering) pageNumPending = num;
  else renderPage(num);
};

const onPrevPage = () => {
  if (pageNum <= 1) return;
  pageNum--;
  queueRenderPage(pageNum);
};

const onNextPage = () => {
  if (pageNum >= pdfDoc.numPages) return;
  pageNum++;
  queueRenderPage(pageNum);
};

const updateNavButtons = () => {
  prevPageBtn.disabled = pageNum <= 1;
  nextPageBtn.disabled = pageNum >= pdfDoc.numPages;
};

prevPageBtn.addEventListener('click', onPrevPage);
nextPageBtn.addEventListener('click', onNextPage);
downloadPdfBtn.addEventListener('click', downloadPdf);
themeRadios.forEach((radio) => radio.addEventListener('change', applyTheme));

pdfFileInput.addEventListener('change', (event) => {
  const file = event.target.files[0];
  if (!file || file.type !== 'application/pdf') return;
  const fileReader = new FileReader();
  fileReader.onload = function () {
    const typedarray = new Uint8Array(this.result);
    loader.classList.remove('hidden');
    canvas.classList.add('hidden');
    uploadPrompt.classList.add('hidden');
    pdfjsLib
      .getDocument(typedarray)
      .promise.then((pdfDoc_) => {
        pdfDoc = pdfDoc_;
        pageNum = 1;
        pdfViewer.classList.remove('hidden'); // Show the viewer and controls
        canvas.classList.remove('hidden');
        renderPage(pageNum);
        applyTheme(); // Apply initial theme
      })
      .catch((error) => {
        console.error('Error loading PDF:', error);
        loader.classList.add('hidden');
        uploadPrompt.classList.remove('hidden');
        alert('Error loading PDF. Please try another file.');
      });
  };
  fileReader.readAsArrayBuffer(file);
});

// Initial state
applyTheme();
