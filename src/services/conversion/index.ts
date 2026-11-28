import { ConversionDefinition, ConversionProgressState, ConversionResult } from '../../types/conversion';
export * from '../../types/conversion';
export * from './conversionRegistry';
import {
  convertWordToPdf,
  convertPdfToWord,
  convertPdfToTxt,
  convertTxtToPdf,
  convertRtfToPdf,
  convertRtfToDocx,
  convertDocxToRtf,
  convertOdtToPdf,
  convertOdtToDocx,
} from './documentConverter';
import {
  convertPptxToPdf,
  convertPptxToImages,
} from './presentationConverter';
import {
  convertWordToTxt,
  convertTxtToWord,
  convertHtmlToPdf,
  convertHtmlToDocx,
  convertMarkdownToPdf,
  convertMarkdownToDocx,
  convertEpubToPdf,
  convertPdfToHtmlOrMd,
  convertPdfToPptx,
  extractPptxMediaOrText,
  compressPptxFile,
} from './extendedConverters';
import {
  convertXlsxToPdf,
  convertXlsToPdf,
  convertXlsxToCsv,
  convertXlsToCsv,
  convertCsvToXlsx,
  convertCsvToPdf,
  convertXlsxToOds,
  convertOdsToXlsx,
  convertXlsToXlsx,
  convertXlsxToXls,
  convertCsvToXls,
  convertXlsToOds,
  convertOdsToXls,
} from './spreadsheetConverter';
import {
  convertImageToPdf,
  convertMultipleImagesToPdf,
  convertPdfToImages,
} from './imageDocumentConverter';

type ProgressCallback = (state: ConversionProgressState) => void;

/**
 * Universal conversion dispatcher
 */
export async function executeDocumentConversion(
  conversionId: string,
  files: File[],
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  if (files.length === 0) {
    throw new Error('Please select at least one file to convert.');
  }

  const file = files[0];
  try {
    switch (conversionId) {
      // A. Document Conversions
      case 'word-to-pdf':
        return await convertWordToPdf(file, onProgress);
      case 'pdf-to-word':
        return await convertPdfToWord(file, onProgress);
      case 'pdf-to-txt':
        return await convertPdfToTxt(file, onProgress);
      case 'txt-to-pdf':
        return await convertTxtToPdf(file, onProgress);
      case 'rtf-to-pdf':
        return await convertRtfToPdf(file, onProgress);
      case 'rtf-to-docx':
        return await convertRtfToDocx(file, onProgress);
      case 'docx-to-rtf':
        return await convertDocxToRtf(file, onProgress);
      case 'odt-to-pdf':
        return await convertOdtToPdf(file, onProgress);
      case 'odt-to-docx':
        return await convertOdtToDocx(file, onProgress);

      // B. Presentation Conversions (OpenXML .pptx)
      case 'pptx-to-pdf':
        return await convertPptxToPdf(file, onProgress);
      case 'pptx-to-images':
        return await convertPptxToImages(file, 'png', onProgress);

      // C. Spreadsheet Conversions
      case 'xlsx-to-pdf':
        return await convertXlsxToPdf(file, onProgress);
      case 'xls-to-pdf':
        return await convertXlsToPdf(file, onProgress);
      case 'xlsx-to-csv':
        return await convertXlsxToCsv(file, onProgress);
      case 'xls-to-csv':
        return await convertXlsToCsv(file, onProgress);
      case 'csv-to-xlsx':
        return await convertCsvToXlsx(file, onProgress);
      case 'csv-to-pdf':
        return await convertCsvToPdf(file, onProgress);
      case 'xlsx-to-ods':
        return await convertXlsxToOds(file, onProgress);
      case 'ods-to-xlsx':
        return await convertOdsToXlsx(file, onProgress);
      case 'xls-to-xlsx':
        return await convertXlsToXlsx(file, onProgress);
      case 'xlsx-to-xls':
        return await convertXlsxToXls(file, onProgress);
      case 'csv-to-xls':
        return await convertCsvToXls(file, onProgress);
      case 'xls-to-ods':
        return await convertXlsToOds(file, onProgress);
      case 'ods-to-xls':
        return await convertOdsToXls(file, onProgress);

      // D. Image and Document Conversions
      case 'jpg-to-pdf':
      case 'png-to-pdf':
      case 'webp-to-pdf':
      case 'bmp-to-pdf':
        return await convertImageToPdf(file, onProgress);
      case 'images-to-pdf':
        return await convertMultipleImagesToPdf(files, onProgress);
      case 'pdf-to-jpg':
        return await convertPdfToImages(file, 'jpg', onProgress);
      case 'pdf-to-png':
        return await convertPdfToImages(file, 'png', onProgress);

      // Extended Document & Presentation Conversions
      case 'word-to-txt':
        return await convertWordToTxt(file, onProgress);
      case 'txt-to-word':
        return await convertTxtToWord(file, onProgress);
      case 'html-to-pdf':
        return await convertHtmlToPdf(file, onProgress);
      case 'html-to-docx':
        return await convertHtmlToDocx(file, onProgress);
      case 'markdown-to-pdf':
        return await convertMarkdownToPdf(file, onProgress);
      case 'markdown-to-docx':
        return await convertMarkdownToDocx(file, onProgress);
      case 'epub-to-pdf':
        return await convertEpubToPdf(file, onProgress);
      case 'pdf-to-html':
        return await convertPdfToHtmlOrMd(file, 'html', onProgress);
      case 'pdf-to-markdown':
        return await convertPdfToHtmlOrMd(file, 'md', onProgress);
      case 'pdf-to-pptx':
        return await convertPdfToPptx(file, onProgress);
      case 'extract-pptx-images':
        return await extractPptxMediaOrText(file, 'images', onProgress);
      case 'extract-pptx-text':
        return await extractPptxMediaOrText(file, 'text', onProgress);
      case 'compress-pptx':
        return await compressPptxFile(file);

      default:
        throw new Error(`Conversion handler for "${conversionId}" is not implemented.`);
    }
  } catch (err: any) {
    onProgress?.({
      status: 'error',
      phase: 'Conversion failed',
      percent: 0,
      error: err.message || 'An unexpected error occurred during conversion.',
    });
    throw err;
  }
}

export * from './conversionRegistry';
