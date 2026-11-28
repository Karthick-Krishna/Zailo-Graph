import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

let configured = false;

/**
 * Returns pdfjs-dist configured with the local static worker bundle in browser environments.
 */
export function getPdfJs() {
  if (!configured && typeof window !== 'undefined' && typeof Worker !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
    configured = true;
  }
  return pdfjsLib;
}

export { pdfjsLib };
