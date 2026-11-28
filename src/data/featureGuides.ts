import {
  PLATFORM_CATEGORIES,
  PLATFORM_TOOLS,
  PlatformCategoryId,
  PlatformTool,
  getRelatedPlatformTools,
  isUnifiedStudioTool,
  resolvePlatformTool,
} from './platformTools';

export interface GuideOptionDoc {
  name: string;
  detail: string;
}

export interface GuideProblemDoc {
  problem: string;
  fix: string;
}

export interface FeatureGuide {
  toolId: string;
  title: string;
  category: PlatformCategoryId;
  whatItDoes: string;
  whenToUse: string;
  steps: string[];
  supportedFormats: {
    input: string[];
    output: string[];
  };
  optionsExplained: GuideOptionDoc[];
  howToDownload: string;
  commonProblems: GuideProblemDoc[];
  relatedToolIds: string[];
  isUnifiedStudio: boolean;
  unifiedStudioNote?: string;
  lastUpdated: string;
}

export interface HelpFaqItem {
  id: string;
  topic: string;
  question: string;
  answer: string;
}

export interface TroubleshootingItem {
  id: string;
  symptom: string;
  cause: string;
  solution: string;
  relatedToolId?: string;
}

export interface FormatSupportRow {
  categoryId: PlatformCategoryId;
  studio: string;
  inputs: string;
  outputs: string;
  notes: string;
}

export const GUIDE_LAST_UPDATED = '2026-11-28';

export const GETTING_STARTED_GUIDE: Array<{ step: number; title: string; detail: string }> = [
  {
    step: 1,
    title: 'Understand What Zailo Graph Does',
    detail: 'Zailo Graph brings 95+ PDF, Document, Image, Metadata, Video, Audio, Spreadsheet, Presentation, and File Utility tools into one ad-free workspace.',
  },
  {
    step: 2,
    title: 'Find Any Tool in Seconds',
    detail: 'Search in everyday English on the homepage or press ⌘K / Ctrl+K (for example: "I want to add text to a PDF" or "Make my image smaller"), or expand any category card.',
  },
  {
    step: 3,
    title: 'Choose Your File',
    detail: 'Click Choose Files or drag and drop a supported file from your phone, tablet, or computer. Files stay inside your browser memory.',
  },
  {
    step: 4,
    title: 'Use Unified Visual Editors',
    detail: 'Tools like PDF Editor Studio, Visual PDF Organizer, Photo Metadata Studio, Video Studio, and Audio Studio let you preview live pages, timelines, and tags before saving.',
  },
  {
    step: 5,
    title: 'Adjust Settings Clearly',
    detail: 'Options use plain labels (such as Password, Compression Quality, or Trim Start/End). Need clarity? Click the User Guide button right inside any editor.',
  },
  {
    step: 6,
    title: 'Apply Changes Locally',
    detail: 'Click the main blue action button to run your edit or conversion locally via WebAssembly.',
  },
  {
    step: 7,
    title: 'Download Your Updated File',
    detail: 'When processing finishes, review the summary and click Download. Original files on your device remain untouched.',
  },
  {
    step: 8,
    title: 'Handle Any Error or Ask for Help',
    detail: 'If a file fails validation, read the plain-English message, check the Troubleshooting tab in this Help Centre, or report the issue with the tool ID.',
  },
];

export const HELP_FORMAT_MATRIX: FormatSupportRow[] = [
  {
    categoryId: 'pdf-tools',
    studio: 'PDF Studio',
    inputs: '.pdf (and PNG/JPG for PDF Editor overlays & signatures)',
    outputs: 'PDF, ZIP, PNG, TXT (searchable/OCR), XLSX, CSV',
    notes: 'Password-protected PDFs require entering the document password before editing or extracting.',
  },
  {
    categoryId: 'document-tools',
    studio: 'Document Studio',
    inputs: '.docx, .pdf, .txt, .rtf, .odt, .html/.htm, .md, .epub',
    outputs: 'PDF, DOCX, RTF, TXT, HTML, Markdown',
    notes: 'Runs locally via browser document engines without uploading private documents.',
  },
  {
    categoryId: 'image-tools',
    studio: 'Image Studio',
    inputs: '.jpg, .jpeg, .png, .webp, .avif, .heic, .heif, .svg, .bmp, .gif, RAW (.cr2/.cr3/.nef/.arw/.dng)',
    outputs: 'JPG, PNG, WebP, SVG, ICO, PDF, Base64, ZIP',
    notes: 'Supports real-time compression preview, batch resize, DPI tags, aspect ratios, and crop tools.',
  },
  {
    categoryId: 'photo-metadata-tools',
    studio: 'Photo Metadata Studio',
    inputs: '.jpg, .jpeg, .png, .webp',
    outputs: 'Updated JPG/PNG/WebP, Clean Stripped Image, JSON Report',
    notes: 'Reads and edits standard EXIF/IPTC/XMP fields supported by each image container.',
  },
  {
    categoryId: 'video-tools',
    studio: 'Video Studio',
    inputs: '.mp4, .mov, .mkv, .avi, .webm, .srt, .vtt',
    outputs: 'MP4, MOV, WebM, Animated GIF, MP3, WAV, PNG snapshots, SRT/VTT',
    notes: 'Powered by FFmpeg WebAssembly directly in your browser.',
  },
  {
    categoryId: 'video-metadata-tools',
    studio: 'Video Metadata Studio',
    inputs: '.mp4, .mov, .mkv, .avi, .webm',
    outputs: 'Updated Video Container, Metadata JSON Report',
    notes: 'Edits container tags via stream copy where supported without re-encoding video frames.',
  },
  {
    categoryId: 'audio-tools',
    studio: 'Audio Studio',
    inputs: '.mp3, .wav, .aac, .flac, .m4a, .ogg',
    outputs: 'MP3, WAV, AAC, FLAC, M4A, OGG, Tagged Audio',
    notes: 'Includes trim, volume boost, speed adjustment, stereo/mono channels, loudness balance, and ID3 tags.',
  },
  {
    categoryId: 'spreadsheet-tools',
    studio: 'Spreadsheet Studio',
    inputs: '.xlsx, .xls, .csv, .ods, .pdf',
    outputs: 'PDF, XLSX, XLS, CSV, ODS',
    notes: 'Preserves worksheet tables cleanly across Excel, Calc, CSV, and printable PDF.',
  },
  {
    categoryId: 'presentation-tools',
    studio: 'Presentation Studio',
    inputs: '.pptx, .pdf',
    outputs: 'PDF, PPTX, PNG slide images, Extracted ZIP media, TXT',
    notes: 'Works directly with OpenXML .pptx slide decks and PDF decks.',
  },
  {
    categoryId: 'file-utilities',
    studio: 'File Utilities',
    inputs: 'Any file (*/*) for hash/rename/privacy/ZIP/TAR, plus JSON/XML/CSV/TSV',
    outputs: 'ZIP, Extracted files, SHA-256/512/MD5 hashes, Privacy Report, Formatted data',
    notes: 'Archive extractor blocks unsafe path traversal ("../") automatically.',
  },
];

export const HELP_FAQS: HelpFaqItem[] = [
  {
    id: 'faq-upload',
    topic: 'Uploading Files',
    question: 'Do my files get uploaded to external servers when I use a tool?',
    answer: 'No. Zailo Graph processes your documents, images, metadata, videos, audio, and archives inside your browser using JavaScript and WebAssembly. Your files remain in local device memory and are not stored remotely.',
  },
  {
    id: 'faq-ads',
    topic: 'Platform Experience',
    question: 'Are there ads, fake download buttons, or wait timers?',
    answer: 'No. Zailo Graph has zero banner ads, zero pop-ups, and zero artificial countdown timers across the workspace.',
  },
  {
    id: 'faq-formats',
    topic: 'Supported Formats',
    question: 'Why did my older .doc or .ppt file fail in a DOCX/PPTX converter?',
    answer: 'Browser OpenXML converters support modern .docx and .pptx formats as listed under accepted inputs for each tool. Legacy binary .doc/.ppt containers must first be saved as .docx or .pptx in Word, PowerPoint, or LibreOffice.',
  },
  {
    id: 'faq-limits',
    topic: 'File Sizes & Performance',
    question: 'Are there strict server file limits, and why do big videos take longer?',
    answer: 'There are no artificial upload caps on client tools, because nothing is uploaded. However, large HD videos, scanned OCR PDFs, and multi-megapixel batches run inside your device RAM and CPU — closing extra browser tabs helps large jobs finish faster.',
  },
  {
    id: 'faq-editing',
    topic: 'Unified Editors',
    question: 'Why did clicking "Add Text to PDF" or "Sign PDF" open PDF Editor Studio?',
    answer: 'Related editing tools are grouped into unified visual studios so you can add text, place images, sign, redact, watermark, and add page numbers on the same live PDF pages without downloading and re-uploading between steps.',
  },
  {
    id: 'faq-download',
    topic: 'Downloads',
    question: 'Where does my edited file go after I click Download?',
    answer: 'It saves straight to your browser Downloads folder (just like any normal download). For multi-file tools like Split PDF or Extract Images, Zailo Graph packages them cleanly in a ZIP download.',
  },
  {
    id: 'faq-metadata',
    topic: 'Metadata Limitations',
    question: 'Why are some camera or GPS fields read-only or unavailable in certain image/video formats?',
    answer: 'Different containers store metadata differently. JPEG supports standard EXIF/IPTC/XMP tags reliably, whereas PNG/WebP/AVI/WebM containers support fewer standard metadata atoms. Unsupported fields are clearly kept separate rather than faked.',
  },
  {
    id: 'faq-privacy',
    topic: 'Privacy & Retention',
    question: 'What happens to my file when I close the browser tab?',
    answer: 'All processed blobs and object URLs live strictly inside active browser session memory (or temporary local OPFS session recovery in Image Studio, which you can clear anytime with Clear Workspace). Closing or clearing wipes local objects cleanly.',
  },
  {
    id: 'faq-mobile',
    topic: 'Mobile & Tablet Usage',
    question: 'Can I use all editors on my iPhone or Android phone?',
    answer: 'Yes. All workspaces adapt responsively down to 320px screens with 44px touch targets and zero horizontal page scrolling.',
  },
  {
    id: 'faq-browser',
    topic: 'Browser Support',
    question: 'Which browsers work best with Zailo Graph?',
    answer: 'Current versions of Chrome, Edge, Safari, and Firefox all work smoothly. For FFmpeg WebAssembly video and audio processing, keeping your browser updated ensures fast WebAssembly execution.',
  },
];

export const HELP_TROUBLESHOOTING: TroubleshootingItem[] = [
  {
    id: 'ts-upload',
    symptom: 'File upload fails or file picker rejects my file',
    cause: 'The file extension or MIME type does not match the tool input formats, or the browser could not read a cloud-only file placeholder.',
    solution: 'Confirm your file extension matches the Accepted Inputs badge. On iPhone/Android or iCloud/Drive, download the file offline to your device first before selecting it.',
  },
  {
    id: 'ts-unsupported',
    symptom: '"Unsupported file format" error appears',
    cause: 'You may have dropped a .doc instead of .docx, a password-encrypted archive, or a corrupted container.',
    solution: 'Use the Universal File Conversion Center (/file-converter) to auto-detect compatible conversions, or check Formats & Compatibility in this Help Centre.',
    relatedToolId: 'file-converter',
  },
  {
    id: 'ts-password-pdf',
    symptom: 'PDF fails to open or shows "Incorrect password"',
    cause: 'The PDF is encrypted with an open/owner password or needs authorization to unlock.',
    solution: 'Open Unlock PDF (/unlock-pdf), enter the exact document password (watch Caps Lock), download the unlocked PDF, then open it in PDF Editor Studio.',
    relatedToolId: 'unlock-pdf',
  },
  {
    id: 'ts-ocr-empty',
    symptom: 'Extract PDF Text returns almost empty text from a scanned PDF',
    cause: 'Scanned PDFs store flat page images instead of selectable text characters.',
    solution: 'Use Scanned PDF OCR Studio (/pdf-ocr) so Tesseract recognizes text directly from page renders.',
    relatedToolId: 'pdf-ocr',
  },
  {
    id: 'ts-corrupt',
    symptom: '"The document appears damaged" error',
    cause: 'Truncated download, malformed XML inside DOCX/PPTX/ODT, or invalid JSON/XML syntax.',
    solution: 'Open the original document cleanly and re-save a fresh copy, or run JSON/XML/CSV Data Formatter (/json-formatter) on structured text files.',
    relatedToolId: 'json-formatter',
  },
  {
    id: 'ts-download',
    symptom: 'Download does not start on mobile or Safari',
    cause: 'Pop-up blockers or multiple rapid downloads can stall browser blob downloads.',
    solution: 'Tap the Download button once, allow downloads if Safari prompts, or download the combined ZIP package when offered.',
  },
  {
    id: 'ts-metadata-missing',
    symptom: 'Photo or video shows fewer metadata tags than expected',
    cause: 'Messaging apps (WhatsApp, Instagram, iMessage exports) strip EXIF and GPS tags automatically before saving images/videos.',
    solution: 'Always use the original camera/device file rather than a messaging-app copy when inspecting or editing EXIF/GPS tags.',
    relatedToolId: 'photo-metadata-editor',
  },
  {
    id: 'ts-metadata-field',
    symptom: 'Specific video metadata fields do not save in WebM/AVI',
    cause: 'MP4/MOV containers support rich iTunes-style atoms (title, artist, comment, creation_time, copyright), whereas WebM/AVI containers ignore unsupported tags.',
    solution: 'Convert to MP4 first in Video Converter (/video-converter), then edit tags in Video Metadata Studio (/video-metadata-editor).',
    relatedToolId: 'video-metadata-editor',
  },
  {
    id: 'ts-slow-video',
    symptom: 'Video conversion or PDF OCR feels slow',
    cause: 'Full-resolution video encoding and OCR optical recognition run on local CPU/WebAssembly without remote cloud servers.',
    solution: 'For fast edits like trimming or metadata removal without quality loss, use Video Metadata Studio or choose balanced preset / lower target resolution in Video Studio.',
    relatedToolId: 'video-editor',
  },
  {
    id: 'ts-bad-output',
    symptom: 'Output image or document layout looks different than expected',
    cause: 'Quality slider set too low, wrong target format (e.g. transparency removed when saving PNG to JPG), or incompatible aspect crop.',
    solution: 'Raise compression quality to 80–90%, use PNG/WebP when keeping transparent backgrounds, or reset crop aspect before exporting.',
    relatedToolId: 'image-converter',
  },
];

// Specific handcrafted overrides for core tools & unified studios
const SPECIFIC_GUIDES: Record<string, Partial<FeatureGuide>> = {
  'pdf-editor': {
    whatItDoes: 'PDF Editor Studio lets you open a real multi-page PDF visually and add text, stamp images/logos, draw or upload handwritten signatures, permanently black out sensitive words/areas (redact), add watermarks, page numbers, headers/footers, and crop or resize pages — all in one screen.',
    whenToUse: 'Use this whenever you need to fill out forms, sign agreements, censor private details, stamp company logos, or polish a report without downloading desktop PDF software.',
    steps: [
      'Choose a PDF file using Browse Files or drag-and-drop.',
      'Select an operation tab in the top toolbar (Add Text, Add Image, Signature, Redact, Watermark, Page Numbers/Crop).',
      'Click or drag directly on the page preview where you want text, signature, image, or redaction placed.',
      'Adjust size, color, font, opacity, or page range in the inspector panel.',
      'Click "Save & Download PDF" to generate and save your edited PDF.',
    ],
    optionsExplained: [
      { name: 'Add Text', detail: 'Click anywhere on a page to type notes, fill non-interactive form lines, and set font size or color.' },
      { name: 'Signature', detail: 'Draw your signature smoothly on touch/mouse canvas, type a script signature, or place an image signature.' },
      { name: 'Redact', detail: 'Draw permanent opaque boxes over confidential names, addresses, or numbers before sharing.' },
      { name: 'Page Design (Watermark / Numbers / Crop)', detail: 'Stamp diagonal watermarks, insert Page 1 of N headers/footers, or resize/crop margins.' },
    ],
    unifiedStudioNote: 'Combines Add Text to PDF, Add Image to PDF, Sign PDF, Redact PDF, Add Watermark, Page Numbers, Headers & Footers, Crop PDF, and Page Size/Orientation into one unified visual studio.',
  },
  'pdf-organizer': {
    whatItDoes: 'Visual PDF Page Organizer renders thumbnail previews of every page in one or multiple PDFs so you can drag pages into a new order, rotate sideways scans, duplicate pages, insert blank pages, delete unwanted pages, or extract selected pages into a new PDF.',
    whenToUse: 'Use this when scanned pages are upside-down or out of order, when you want to combine parts of two PDFs, or remove cover/blank pages cleanly.',
    steps: [
      'Drop one or more PDF files into the Visual Organizer.',
      'Drag thumbnails to reorder pages, or use Rotate, Duplicate, Delete, Reverse Order, and Add Blank Page controls.',
      'Toggle page checkboxes if you only want to extract specific selected pages.',
      'Click "Save Organized PDF" (or "Extract Selected") to download your clean PDF.',
    ],
    optionsExplained: [
      { name: 'Drag Reorder', detail: 'Drag any page card to move it anywhere in the sequence immediately.' },
      { name: 'Rotate 90° / 180°', detail: 'Fix sideways or upside-down scans per page or across all pages.' },
      { name: 'Extract Selected', detail: 'Save only the checked pages as a separate PDF without modifying the rest.' },
    ],
    unifiedStudioNote: 'Unifies Rearrange PDF Pages, Rotate PDF, Delete PDF Pages, Extract PDF Pages, Duplicate PDF Pages, Reverse PDF, and Add Blank Pages in one visual workspace.',
  },
  'merge-pdf': {
    whatItDoes: 'Merge PDF combines two or more separate PDF documents in your chosen sequence into one single, continuous PDF file.',
    whenToUse: 'Great for joining invoices, combining scanned chapters into one booklet, or merging cover letters with resumes.',
    steps: [
      'Click Choose Files and select two or more PDF files.',
      'Use Move Up / Move Down to arrange the order of the PDF files.',
      'Click "Merge PDF" to combine all pages cleanly.',
      'Click Download Merged PDF to save the combined file.',
    ],
    optionsExplained: [
      { name: 'File Order Controls', detail: 'Reorder queued PDFs before merging so pages appear in the exact sequence you want.' },
    ],
  },
  'split-pdf': {
    whatItDoes: 'Split PDF separates a multi-page PDF document into individual single-page PDFs (packaged conveniently in a ZIP archive) or custom page ranges.',
    whenToUse: 'Use when you received one combined packet of statements, receipts, or forms and need each page as its own PDF file.',
    steps: [
      'Select your multi-page PDF file.',
      'Optionally enter specific page ranges or keep every page separated individually.',
      'Click "Split PDF" and wait a moment while pages are extracted locally.',
      'Download the ZIP bundle or individual extracted PDF pages.',
    ],
  },
  'compress-pdf': {
    whatItDoes: 'Compress PDF reduces PDF file size by optimizing embedded streams, cleaning unused objects, and downsampling oversized page assets while keeping text readable.',
    whenToUse: 'Ideal before emailing attachments or uploading documents to portals with strict MB limits.',
    steps: [
      'Choose your PDF file.',
      'Pick a compression preset (Balanced or Strong Compact).',
      'Click "Compress File" to shrink the PDF in browser memory.',
      'Check the Before vs. After file size savings and click Download.',
    ],
    optionsExplained: [
      { name: 'Quality / Preset', detail: 'Balanced preserves sharp graphics; Compact prioritizes smallest email-friendly file size.' },
    ],
  },
  'protect-pdf': {
    whatItDoes: 'Protect PDF with Password locks your PDF with encryption so viewers must enter your password before opening the file.',
    whenToUse: 'Use before emailing contracts, bank statements, payslips, or personal ID scans.',
    steps: [
      'Select the PDF you want to lock.',
      'Type a strong Open Password in the password field.',
      'Click "Lock PDF" and download the protected file.',
    ],
    commonProblems: [
      { problem: 'Password field left blank', fix: 'Enter at least one character in the password box before clicking Lock PDF.' },
    ],
  },
  'unlock-pdf': {
    whatItDoes: 'Unlock PDF removes password prompts from a PDF once you provide the authorized password for that document.',
    whenToUse: 'Useful for unlocking recurring monthly bills or statements you already know the password for, so you can archive or merge them cleanly.',
    steps: [
      'Upload the password-protected PDF.',
      'Type the current document password carefully.',
      'Click "Unlock PDF" and download the unlocked copy.',
    ],
    commonProblems: [
      { problem: 'Incorrect password message', fix: 'Verify exact uppercase/lowercase spelling of the existing PDF password and try again.' },
    ],
  },
  'pdf-ocr': {
    whatItDoes: 'Scanned PDF OCR Studio runs Tesseract optical character recognition on flat scanned PDF pages to extract editable text or build a searchable text PDF layer.',
    whenToUse: 'Use when you have photographed or scanned a paper document and cannot select or copy words from it.',
    steps: [
      'Select your scanned PDF file.',
      'Choose output format (Searchable PDF or Plain TXT) and language.',
      'Click "Start Now" and monitor page-by-page recognition progress.',
      'Download the searchable PDF or extracted text.',
    ],
  },
  'photo-metadata-editor': {
    whatItDoes: 'Photo Metadata & GPS Studio automatically reads real EXIF, IPTC, XMP, and GPS location tags stored inside your uploaded photo and lets you view, edit, compare, or strip them cleanly.',
    whenToUse: 'Check camera settings (ISO, Aperture, Shutter), correct photo capture timestamps/author copyright, inspect GPS map coordinates, or erase location data before posting online.',
    steps: [
      'Upload a JPEG, PNG, or WebP photo.',
      'Inspect the automatically detected Camera, File, Date, Creator, and GPS fields.',
      'Update any supported field (such as Title, Author, Copyright, Date Taken, Camera Make/Model, or GPS coordinates).',
      'Click "Save Information" and download your updated image (plus optional JSON metadata report).',
    ],
    optionsExplained: [
      { name: 'GPS Coordinates', detail: 'Edit Latitude/Longitude or clear GPS data while keeping camera tags intact.' },
      { name: 'Strip All Tags', detail: 'Remove every EXIF/IPTC/XMP tag for maximum privacy.' },
    ],
    unifiedStudioNote: 'Combines Photo Metadata Viewer, EXIF Editor, GPS Editor, GPS Stripper, and Metadata JSON Exporter in one workspace.',
  },
  'video-metadata-editor': {
    whatItDoes: 'Video Metadata & Tag Studio inspects container stream info (codec, resolution, duration, bitrate) and edits or removes tags (Title, Artist, Album, Comment, Copyright, Creation Date) without re-encoding video frames.',
    whenToUse: 'Fix missing or wrong video title/date tags, add copyright attribution, or strip personal device details quickly without losing video quality.',
    steps: [
      'Choose a video file (.mp4, .mov, .mkv, .avi, or .webm).',
      'Review automatically detected streams and existing container tags.',
      'Edit any supported metadata fields or enable clean metadata stripping.',
      'Click "Save Information" to remux the container cleanly and download.',
    ],
    commonProblems: [
      { problem: 'Some tags are greyed out or ignored', fix: 'Certain container formats like AVI or WebM do not support every MP4/iTunes metadata field. Convert to MP4 first for full tag support.' },
    ],
  },
  'video-editor': {
    whatItDoes: 'Interactive Video Studio lets you watch your video on an interactive preview player while visually setting Start/End trim timestamps, rotating sideways clips (90°/180°/270°), resizing resolution, or adjusting playback speed.',
    whenToUse: 'Trim long recordings, fix vertical videos captured sideways, or create crisp MP4 or GIF clips without installing heavy desktop editing software.',
    steps: [
      'Select a video file (MP4, MOV, MKV, AVI, or WebM).',
      'Use the interactive timeline sliders or buttons to set Trim Start/End, Rotation, Speed, or Output Resolution.',
      'Preview your selection directly in the player.',
      'Click "Apply & Export Video" and download the processed clip.',
    ],
    unifiedStudioNote: 'Groups Video Trimmer, Video Rotator, Video Resizer, Speed Controller, and Frame Rate adjustment into one interactive workspace.',
  },
  'audio-editor': {
    whatItDoes: 'Interactive Audio Studio plays your audio clip in real time with waveform/timeline scrubbing so you can trim start/end times, boost or lower volume, change playback speed, switch Mono/Stereo channels, or compress audio.',
    whenToUse: 'Create clean ringtones/clips, trim podcast intros, make quiet voice memos louder, or reduce voice file sizes.',
    steps: [
      'Upload an audio file (MP3, WAV, AAC, FLAC, M4A, or OGG).',
      'Listen using the built-in player and mark Trim Start/End times.',
      'Adjust volume multiplier, speed, channel mode, or output bitrate.',
      'Click "Apply & Export Audio" and download your finished audio file.',
    ],
  },
  'image-converter': {
    whatItDoes: 'Universal Image Converter turns images between JPG, PNG, WebP, HEIC/HEIF, SVG, BMP, and GIF cleanly with adjustable quality and transparency handling.',
    whenToUse: 'Convert iPhone HEIC photos to shareable JPGs, turn logos into transparent PNGs, or convert photos to lightweight WebP for fast websites.',
    steps: [
      'Choose one or multiple images (including .heic/.heif from iPhone).',
      'Select your desired output format (JPG, PNG, or WebP) and quality slider.',
      'Click "Convert Now" to process all images locally.',
      'Download individual files or a ZIP archive for batches.',
    ],
  },
  'image-resizer': {
    whatItDoes: 'Image Resize, Aspect Ratio & DPI Studio scales pixel dimensions cleanly, fits photos to social ratios (16:9, 1:1, 9:16, 4:5) using crop or pad, and updates print DPI metadata tags (72–600 DPI).',
    whenToUse: 'Resize product photos cleanly, prepare blog banners, or set 300 DPI print headers without distorting subjects.',
    steps: [
      'Select one or more photos.',
      'Pick Target Width/Height, an Aspect Ratio preset, or Print DPI value.',
      'Click "Resize & Save" and download your updated images.',
    ],
  },
};

function defaultGuideForTool(tool: PlatformTool): FeatureGuide {
  const catMeta = PLATFORM_CATEGORIES.find(c => c.id === tool.category);
  const studioName = catMeta?.label || 'Zailo Studio';
  const unified = isUnifiedStudioTool(tool);
  const specific = SPECIFIC_GUIDES[tool.id];
  const relatedIds = tool.relatedToolIds.length > 0
    ? tool.relatedToolIds
    : getRelatedPlatformTools(tool, 4).map(t => t.id);

  const engineDownloadNote =
    tool.multiple
      ? 'When processing finishes, click Download to save your file (batches of multiple outputs download cleanly together in one ZIP bundle).'
      : 'When processing finishes, review the status summary and click the Download button to save the file directly to your device.';

  const defaultOptions: GuideOptionDoc[] = [
    { name: 'Accepted Files', detail: `Accepts ${tool.accepts === '*/*' ? 'any standard file format' : tool.accepts}.` },
    { name: 'Output Format', detail: `Exports cleanly as ${tool.outputLabel}.` },
  ];

  const defaultProblems: GuideProblemDoc[] = [
    {
      problem: 'Unsupported or damaged input file error',
      fix: `Confirm your file matches ${tool.accepts === '*/*' ? 'a readable file' : tool.accepts} and is not encrypted or incomplete.`,
    },
    {
      problem: 'Processing feels slower on large files',
      fix: 'Because everything runs privately inside your browser rather than on a remote server, large high-resolution files take longer depending on device memory.',
    },
  ];

  return {
    toolId: tool.id,
    title: `${tool.name} — User Guide`,
    category: tool.category,
    whatItDoes: specific?.whatItDoes || `${tool.shortDesc} Runs inside ${studioName} (${tool.subcategory}) directly in your browser without remote uploads.`,
    whenToUse: specific?.whenToUse || `Use ${tool.name} whenever you need quick, ad-free ${tool.outputLabel} output from ${tool.accepts === '*/*' ? 'your files' : tool.accepts} on mobile or desktop.`,
    steps: specific?.steps || [
      `Open ${tool.name} in ${studioName}.`,
      `Click Choose Files or drag and drop ${tool.accepts === '*/*' ? 'your file(s)' : `your ${tool.accepts} file(s)`} into the drop zone.`,
      tool.multiple
        ? 'Review queued files and configure any optional settings shown in the workspace.'
        : 'Review detected file details and configure any optional settings shown below the upload box.',
      'Click the main blue action button to run the task locally in your browser.',
      'Click Download Result to save your finished file to your device.',
    ],
    supportedFormats: {
      input: tool.inputFormats,
      output: tool.outputFormats,
    },
    optionsExplained: specific?.optionsExplained || defaultOptions,
    howToDownload: specific?.howToDownload || engineDownloadNote,
    commonProblems: specific?.commonProblems || defaultProblems,
    relatedToolIds: relatedIds,
    isUnifiedStudio: unified,
    unifiedStudioNote: specific?.unifiedStudioNote,
    lastUpdated: GUIDE_LAST_UPDATED,
  };
}

export const FEATURE_GUIDES: FeatureGuide[] = PLATFORM_TOOLS.map(defaultGuideForTool);

const GUIDE_MAP = new Map<string, FeatureGuide>(FEATURE_GUIDES.map(g => [g.toolId, g]));

export function resolveFeatureGuide(idOrAlias?: string | null): { guide: FeatureGuide | undefined; matchedOperationName?: string } {
  if (!idOrAlias) return { guide: undefined };
  const direct = GUIDE_MAP.get(idOrAlias);
  if (direct) return { guide: direct };
  const resolved = resolvePlatformTool(idOrAlias);
  if (resolved.tool) {
    return {
      guide: GUIDE_MAP.get(resolved.tool.id),
      matchedOperationName: idOrAlias !== resolved.tool.id
        ? idOrAlias.replace(/-/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase())
        : undefined,
    };
  }
  return { guide: undefined };
}
