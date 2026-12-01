export type PlatformCategoryId =
  | 'pdf-tools'
  | 'document-tools'
  | 'image-tools'
  | 'photo-metadata-tools'
  | 'video-tools'
  | 'video-metadata-tools'
  | 'audio-tools'
  | 'spreadsheet-tools'
  | 'presentation-tools'
  | 'file-utilities';

export type PlatformEngineKind =
  | 'pdf'
  | 'doc-convert'
  | 'photo-meta'
  | 'image-studio'
  | 'image-extra'
  | 'video'
  | 'video-meta'
  | 'audio'
  | 'file-util';

export interface PlatformCategoryMeta {
  id: PlatformCategoryId;
  label: string;
  url: string;
  description: string;
  icon: string;
}

export interface PlatformTool {
  id: string;
  name: string;
  category: PlatformCategoryId;
  subcategory: string;
  engine: PlatformEngineKind;
  backendId: string;
  url: string;
  accepts: string;
  inputFormats: string[];
  outputFormats: string[];
  outputLabel: string;
  shortDesc: string;
  primaryKeyword: string;
  seoTitle: string;
  seoDescription: string;
  status: 'available';
  legacyUtilityId?: string;
  conversionId?: string;
  multiple?: boolean;
  isPopular?: boolean;
  isRecent?: boolean;
  keywords: string[];
  synonyms: string[];
  relatedToolIds: string[];
  limitations?: string;
}

export const PLATFORM_CATEGORIES: PlatformCategoryMeta[] = [
  {
    id: 'pdf-tools',
    label: 'PDF Studio',
    url: '/pdf-tools',
    description: 'Organize, merge, split, rotate, compress, edit, annotate, OCR, redact, sign & protect PDF files.',
    icon: 'FileText',
  },
  {
    id: 'document-tools',
    label: 'Document Studio',
    url: '/document-tools',
    description: 'Convert Word, PDF, DOC, DOCX, TXT, RTF, ODT, HTML, Markdown & EPUB with layout fidelity.',
    icon: 'FileCode2',
  },
  {
    id: 'image-tools',
    label: 'Image Studio',
    url: '/image-tools',
    description: 'Convert, compress, resize, crop, vectorize SVG, decode HEIC/RAW, DPI & color workflows.',
    icon: 'Image',
  },
  {
    id: 'photo-metadata-tools',
    label: 'Photo Metadata Studio',
    url: '/photo-metadata-tools',
    description: 'Inspect, edit, compare, export & strip EXIF, IPTC, XMP and GPS location metadata.',
    icon: 'Camera',
  },
  {
    id: 'video-tools',
    label: 'Video Studio',
    url: '/video-tools',
    description: 'Convert MP4/MOV/MKV/AVI/WebM, compress, trim, resize, rotate, frames, audio & subtitles via FFmpeg WASM.',
    icon: 'Film',
  },
  {
    id: 'video-metadata-tools',
    label: 'Video Metadata Studio',
    url: '/video-metadata-tools',
    description: 'View, edit & scrub MP4, MOV, MKV, AVI & WebM container metadata without re-encoding.',
    icon: 'Clapperboard',
  },
  {
    id: 'audio-tools',
    label: 'Audio Studio',
    url: '/audio-tools',
    description: 'Convert MP3/WAV/AAC/FLAC/M4A/OGG, normalize loudness, trim, merge, edit ID3 tags & draw waveforms.',
    icon: 'Music',
  },
  {
    id: 'spreadsheet-tools',
    label: 'Spreadsheet Studio',
    url: '/spreadsheet-tools',
    description: 'Convert Excel XLS/XLSX, CSV, ODS & PDF with embedded spreadsheet image rendering.',
    icon: 'Table',
  },
  {
    id: 'presentation-tools',
    label: 'Presentation Studio',
    url: '/presentation-tools',
    description: 'Convert PowerPoint PPT/PPTX & PDF slides, extract media, extract text & compress decks.',
    icon: 'Presentation',
  },
  {
    id: 'file-utilities',
    label: 'File Utilities',
    url: '/file-utilities',
    description: 'Safe ZIP/TAR extraction, SHA-256/512/MD5 hashes, binary signature inspection & JSON/XML/CSV formatters.',
    icon: 'Wrench',
  },
];

type TupleSpec = [
  id: string,
  name: string,
  subcategory: string,
  accepts: string,
  outputLabel: string,
  shortDesc: string,
  extra?: Partial<PlatformTool>
];

function buildGroup(
  category: PlatformCategoryId,
  engine: PlatformEngineKind,
  items: TupleSpec[]
): PlatformTool[] {
  return items.map(([id, name, subcategory, accepts, outputLabel, shortDesc, extra]) => {
    const inputFormats = accepts.split(',').map(s => s.trim()).filter(Boolean);
    const outputFormats = outputLabel.split('/').map(s => s.trim()).filter(Boolean);
    const defaultSynonyms = [
      name.toLowerCase(),
      id.replace(/-/g, ' '),
      subcategory.toLowerCase(),
      outputLabel.toLowerCase(),
    ];

    return {
      id,
      name,
      category,
      subcategory,
      engine: extra?.engine || engine,
      backendId: `${extra?.engine || engine}:${id}`,
      url: `/${id}`,
      accepts,
      inputFormats,
      outputFormats,
      outputLabel,
      shortDesc,
      primaryKeyword: `${name} online`,
      seoTitle: `${name} Online – Free ${outputLabel} Tool | Zailo Graph`,
      seoDescription: `${shortDesc} Free client-side ${outputLabel} processing on Zailo Graph by Coralgenz Global.`,
      status: 'available',
      keywords: [...defaultSynonyms, ...(extra?.keywords || [])],
      synonyms: extra?.synonyms || [],
      relatedToolIds: extra?.relatedToolIds || [],
      ...extra,
    };
  });
}

// 1. PDF Studio (Unified Visual Suites + Dedicated Utilities)
const PDF_TOOLS = buildGroup('pdf-tools', 'pdf', [
  ['pdf-editor', 'PDF Editor Studio (Text, Image, Sign & Redact)', 'PDF Visual Editors', '.pdf', 'Edited PDF', 'Open any PDF to click & add text, pictures, signatures, redactions, watermarks, page numbers, or resize pages in one view.', { multiple: true, isPopular: true, synonyms: ['add text to pdf', 'add image to pdf', 'sign pdf', 'redact pdf', 'watermark pdf', 'add page numbers', 'headers footers', 'crop pdf', 'resize pdf'] }],
  ['pdf-organizer', 'Visual PDF Page Organizer', 'PDF Visual Editors', '.pdf', 'Organized PDF', 'Open PDF pages visually to drag & rearrange order, rotate, select & extract, delete, duplicate, or append PDFs.', { multiple: true, isPopular: true, synonyms: ['rearrange pdf pages', 'reorder pdf', 'organize pdf', 'rotate pdf', 'delete pdf pages', 'extract pdf pages', 'duplicate pdf pages', 'reverse pdf'] }],
  ['merge-pdf', 'Merge PDF', 'PDF Organization', '.pdf', 'PDF', 'Combine multiple PDF documents into one single file.', { multiple: true, isPopular: true, synonyms: ['combine pdf', 'join pdf', 'append pdf'] }],
  ['split-pdf', 'Split PDF', 'PDF Organization', '.pdf', 'ZIP / PDF', 'Split a multi-page PDF into separate single-page PDF files.', { isPopular: true, synonyms: ['separate pdf pages', 'cut pdf'] }],

  ['compress-pdf', 'Compress PDF', 'PDF Optimization & Forms', '.pdf', 'PDF', 'Make large PDF files smaller while keeping pages clear.', { isPopular: true, synonyms: ['reduce pdf size', 'shrink pdf', 'smaller pdf', 'make pdf smaller', 'optimize pdf'] }],
  ['flatten-pdf', 'Flatten Forms & Clean PDF Info', 'PDF Optimization & Forms', '.pdf', 'PDF', 'Lock fillable PDF form fields permanently and strip hidden author/title properties.', { synonyms: ['clean pdf objects', 'remove pdf metadata'] }],

  ['protect-pdf', 'Protect PDF with Password', 'PDF Security', '.pdf', 'Encrypted PDF', 'Lock a PDF with a password and print/copy permissions.', { isPopular: true, synonyms: ['encrypt pdf', 'lock pdf', 'pdf permissions'] }],
  ['unlock-pdf', 'Unlock PDF (With Password)', 'PDF Security', '.pdf', 'PDF', 'Remove password protection when you enter the document password.', { synonyms: ['remove pdf password'] }],

  ['extract-pdf-text', 'Extract PDF Text', 'PDF Extraction & OCR', '.pdf', 'TXT', 'Copy all readable text from a PDF into a clean text file.', { synonyms: ['pdf to searchable text'] }],
  ['extract-pdf-images', 'Extract Images from PDF', 'PDF Extraction & OCR', '.pdf', 'ZIP / PNG', 'Pull embedded photos and graphics out of a PDF into a ZIP download.'],
  ['pdf-ocr', 'Scanned PDF OCR Studio', 'PDF Extraction & OCR', '.pdf', 'TXT / Searchable PDF', 'Read text inside scanned PDFs cleanly and save as plain text or a searchable PDF.', { isRecent: true, synonyms: ['ocr pdf', 'searchable pdf'] }],
]);

// 2. Document Studio
const DOCUMENT_TOOLS = buildGroup('document-tools', 'doc-convert', [
  ['word-to-pdf', 'Word (DOCX) to PDF', 'Word Conversion', '.docx', 'PDF', 'Turn Microsoft Word (.docx) documents into clean, printable PDF files.', { conversionId: 'word-to-pdf', isPopular: true, synonyms: ['docx to pdf'] }],
  ['pdf-to-word', 'PDF to Word (DOCX)', 'Word Conversion', '.pdf', 'DOCX', 'Convert PDF text, headings, and tables into an editable Word file.', { conversionId: 'pdf-to-word', isPopular: true, synonyms: ['pdf docx', 'pdf to docx'] }],
  ['word-to-txt', 'Word (DOCX) to TXT', 'Text Conversion', '.docx', 'TXT', 'Save plain text from a Microsoft Word (.docx) file.', { conversionId: 'word-to-txt' }],
  ['txt-to-word', 'TXT to Word (DOCX)', 'Text Conversion', '.txt,.md,.log', 'DOCX', 'Convert a plain text file into a formatted Microsoft Word document.', { conversionId: 'txt-to-word' }],
  ['docx-to-rtf', 'DOCX to RTF', 'Word Conversion', '.docx', 'RTF', 'Convert Word DOCX documents into Rich Text Format (.rtf).', { conversionId: 'docx-to-rtf' }],
  ['rtf-to-pdf', 'RTF to PDF', 'Document Conversion', '.rtf', 'PDF', 'Convert Rich Text Format (.rtf) files into portable PDF documents.', { conversionId: 'rtf-to-pdf' }],
  ['rtf-to-docx', 'RTF to DOCX', 'Document Conversion', '.rtf', 'DOCX', 'Convert Rich Text Format (.rtf) into editable Microsoft Word DOCX.', { conversionId: 'rtf-to-docx' }],
  ['odt-to-pdf', 'ODT to PDF', 'Document Conversion', '.odt', 'PDF', 'Convert OpenDocument Writer (.odt) files to PDF.', { conversionId: 'odt-to-pdf' }],
  ['odt-to-docx', 'ODT to DOCX', 'Document Conversion', '.odt', 'DOCX', 'Convert OpenDocument Writer (.odt) files into Word DOCX.', { conversionId: 'odt-to-docx' }],
  ['html-to-pdf', 'HTML to PDF', 'Document Conversion', '.html,.htm', 'PDF', 'Convert web HTML pages into printable PDF documents.', { conversionId: 'html-to-pdf', isRecent: true }],
  ['html-to-docx', 'HTML to DOCX', 'Document Conversion', '.html,.htm', 'DOCX', 'Convert HTML documents into editable Word DOCX files.', { conversionId: 'html-to-docx' }],
  ['markdown-to-pdf', 'Markdown to PDF', 'Document Conversion', '.md,.markdown', 'PDF', 'Convert Markdown notes into clean PDF documents.', { conversionId: 'markdown-to-pdf', isRecent: true }],
  ['markdown-to-docx', 'Markdown to DOCX', 'Document Conversion', '.md,.markdown', 'DOCX', 'Convert Markdown files into Microsoft Word DOCX.', { conversionId: 'markdown-to-docx' }],
  ['epub-to-pdf', 'EPUB to PDF', 'Document Conversion', '.epub', 'PDF', 'Convert EPUB eBooks into readable PDF files.', { conversionId: 'epub-to-pdf', isRecent: true }],
  ['txt-to-pdf', 'TXT to PDF', 'Text Conversion', '.txt,.log,.md', 'PDF', 'Turn plain text notes or logs into a clean PDF document.', { conversionId: 'txt-to-pdf' }],
  ['pdf-to-txt', 'PDF to TXT', 'Document Extraction', '.pdf', 'TXT', 'Extract text from PDF pages into a simple text file.', { conversionId: 'pdf-to-txt', synonyms: ['pdf to html', 'pdf to markdown'] }],
]);

// 3. Image Studio
const IMAGE_STUDIO_CORE = buildGroup('image-tools', 'image-studio', [
  ['image-compressor', 'Image Compressor', 'Image Optimization', 'image/*', 'JPG / PNG / WebP', 'Make image files smaller while keeping photos sharp.', { legacyUtilityId: 'compression', multiple: true, isPopular: true, synonyms: ['compress photo', 'reduce image size'] }],
  ['image-cropper', 'Image Cropper & Avatar Studio', 'Image Editing', 'image/*', 'PNG / JPG', 'Crop square, circular avatars, or custom picture shapes.', { legacyUtilityId: 'avatar-crop', synonyms: ['crop image', 'avatar crop'] }],
  ['image-rotator', 'Rotate & Flip Image', 'Image Editing', 'image/*', 'PNG / JPG', 'Rotate photos 90°, 180°, or mirror flip horizontally/vertically.', { legacyUtilityId: 'rotate-flip', synonyms: ['rotate image', 'flip image', 'mirror image'] }],
  ['sharpen-enhance', 'Image Sharpen & Filters', 'Image Optimization', 'image/*', 'PNG / JPG / WebP', 'Adjust clarity, brightness, contrast, and color vibrancy.', { legacyUtilityId: 'sharpen-enhance', multiple: true }],
  ['meme-generator', 'Meme Text Generator', 'Image Editing', 'image/*', 'PNG / JPG', 'Add bold top and bottom captions onto any picture.', { legacyUtilityId: 'meme-generator' }],
  ['image-watermark', 'Image Watermark Studio', 'Image Editing', 'image/*', 'PNG / JPG', 'Add text or logo watermarks across your images.', { legacyUtilityId: 'watermark', multiple: true }],
  ['collage-maker', 'Photo Collage Maker', 'Image Editing', 'image/*', 'PNG / JPG', 'Combine up to 4 photos into a single clean collage grid.', { legacyUtilityId: 'collage-maker', multiple: true }],
  ['social-presets', 'Social Media Canvas Presets', 'Image Resizing & Crop', 'image/*', 'PNG / JPG', 'Fit images to Instagram, YouTube Thumbnail, LinkedIn, and X sizes.', { legacyUtilityId: 'social-presets', multiple: true }],
  ['passport-photo', 'Passport & ID Photo Maker', 'Image Resizing & Crop', 'image/*', 'PNG / JPG', 'Create print-ready passport photos on 4x6 and A4 sheets.', { legacyUtilityId: 'passport-photo' }],
  ['image-splitter', 'Instagram Grid Splitter', 'Image Extraction', 'image/*', 'ZIP / PNG', 'Slice one wide photo into 2x2 or 3x3 Instagram grid tiles.', { legacyUtilityId: 'image-splitter' }],
  ['favicon-studio', 'Favicon Generator', 'Image Optimization', 'image/*', 'ZIP / PNG / ICO', 'Create website favicon icons from any logo.', { legacyUtilityId: 'favicon-studio' }],
  ['privacy-redact', 'Blur & Hide Sensitive Info', 'Image Editing', 'image/*', 'Redacted Image', 'Blur, pixelate, or black out faces, license plates, and private text.', { legacyUtilityId: 'privacy-redact', synonyms: ['blur face', 'hide sensitive info'] }],
  ['camera-raw', 'Camera RAW Preview Extractor', 'Image Extraction', '.cr2,.cr3,.nef,.arw,.dng', 'JPG / PNG', 'View and save JPG previews from Canon, Nikon, and Sony RAW photos.', { legacyUtilityId: 'camera-raw' }],
  ['workflow-recipes', '1-Click Photo Presets', 'Image Optimization', 'image/*', 'WebP / JPG / PNG', 'Optimize product photos, YouTube thumbnails, or web images in one click.', { legacyUtilityId: 'workflow-recipes', multiple: true }],
  ['png-to-svg', 'PNG to SVG Vectorizer', 'Image Conversion', 'image/png,image/jpeg', 'SVG', 'Convert clean PNG logos into scalable SVG paths.', { legacyUtilityId: 'png-to-svg' }],
  ['image-palette-extractor', 'Image Color Palette Extractor', 'Image Extraction', 'image/*', 'Hex / CSS', 'Pick dominant Hex colors from any photo.', { legacyUtilityId: 'color-palette', synonyms: ['color picker'] }],
  ['image-to-base64', 'Image to Base64', 'Image Conversion', 'image/*', 'Base64 String', 'Turn an image file into an inline Base64 code string.', { legacyUtilityId: 'image-to-base64' }],
  ['base64-to-image', 'Base64 to Image', 'Image Conversion', '.txt', 'PNG / JPG', 'Turn a Base64 text string back into a downloadable image.', { legacyUtilityId: 'base64-to-image' }],
]);

const IMAGE_EXTRA_TOOLS = buildGroup('image-tools', 'image-extra', [
  ['image-converter', 'Universal Image Converter (JPG/PNG/WebP/HEIC)', 'Image Conversion', 'image/*,.heic,.heif,.svg,.bmp,.gif', 'JPG / PNG / WebP', 'Change picture format between JPG, PNG, WebP, HEIC, GIF, BMP & SVG in one tool.', { multiple: true, isPopular: true, synonyms: ['convert picture', 'photo converter', 'change picture format', 'image format converter', 'jpg to png', 'png to jpg', 'webp to jpg', 'heic to jpg', 'svg to png'] }],
  ['image-resizer', 'Image Resize, Aspect Ratio & DPI Studio', 'Image Resizing & Crop', 'image/*', 'JPG / PNG / WebP', 'Resize dimensions, crop/pad to 16:9 / 1:1 / 9:16 ratios, or update print DPI (72–600).', { multiple: true, isPopular: true, synonyms: ['batch resize', 'scale photo', 'change image dpi', 'aspect ratio'] }],
  ['jpg-to-pdf', 'Images to PDF', 'Image Conversion', '.jpg,.jpeg,.png,.webp,.bmp', 'PDF', 'Turn one or multiple JPG, PNG, or WebP photos into a clean PDF document.', { engine: 'doc-convert', conversionId: 'jpg-to-pdf', multiple: true, isPopular: true, synonyms: ['jpg to pdf', 'photo to pdf', 'multiple images to pdf'] }],
  ['pdf-to-jpg', 'PDF to Images (JPG / PNG)', 'Image Extraction', '.pdf', 'JPG / PNG / ZIP', 'Save every page of a PDF as clear JPG or PNG pictures.', { engine: 'doc-convert', conversionId: 'pdf-to-jpg', isPopular: true, synonyms: ['pdf to png'] }],
]);

// 4. Photo Metadata Studio (Unified Photo Metadata & Privacy Suites)
const PHOTO_METADATA_TOOLS = buildGroup('photo-metadata-tools', 'photo-meta', [
  ['photo-metadata-editor', 'Photo Metadata & GPS Studio', 'Metadata & Privacy Suites', 'image/*,.jpg,.jpeg,.png,.webp', 'Modified Image / Info', 'Open any photo to view EXIF tags, edit title/author/camera/GPS location, or strip info cleanly.', { isPopular: true, synonyms: ['edit exif', 'exif editor', 'view exif', 'check photo metadata', 'edit gps', 'geotag photo'] }],
  ['remove-image-metadata', 'Remove Photo Location & Info', 'Privacy Scrubbers', '.jpg,.jpeg,.png,.webp', 'Clean Image', 'Erase GPS location or all camera & creator tags from photos without losing image quality.', { isPopular: true, synonyms: ['strip exif', 'exif remover', 'remove gps', 'remove location from photo'] }],
  ['batch-photo-metadata-editor', 'Batch Edit Photo Information', 'Batch Processing', '.jpg,.jpeg,.png,.webp', 'ZIP Bundle', 'Update author and copyright details across multiple photos at once.', { multiple: true }],
]);

// 5. Video Studio (Unified Interactive Video Studio + Dedicated Converters)
const VIDEO_TOOLS = buildGroup('video-tools', 'video', [
  ['video-editor', 'Interactive Video Studio (Trim, Rotate, Resize & Speed)', 'Video Editor Suite', 'video/*,.mp4,.mov,.mkv,.avi,.webm', 'MP4 / GIF', 'Open your video player to trim start/end clips, rotate sideways videos, resize resolution, adjust speed, or capture frames.', { isPopular: true, synonyms: ['trim video', 'cut video', 'rotate video', 'resize video', 'video speed', 'video fps'] }],
  ['video-converter', 'Universal Video Converter (MP4/MOV/MKV/AVI/WebM/GIF)', 'Video Conversion', 'video/*,.mp4,.mov,.mkv,.avi,.webm', 'MP4 / MOV / WebM / GIF', 'Convert videos between MP4, MOV, WebM, MKV, AVI, and Animated GIF directly in your browser.', { isPopular: true, synonyms: ['convert video', 'mp4 converter', 'mov to mp4', 'mp4 to mov', 'mkv to mp4', 'avi to mp4', 'webm to mp4', 'video to gif'] }],
  ['video-compressor', 'Compress Video Size', 'Video Optimization', 'video/*,.mp4,.mov,.webm,.mkv', 'MP4', 'Shrink large video files cleanly for easier sharing.', { synonyms: ['compress video', 'shrink video'] }],
  ['video-merger', 'Merge Videos', 'Video Organization', 'video/*,.mp4,.mov', 'MP4', 'Join multiple same-format video clips into one video.', { multiple: true }],
  ['video-to-mp3', 'Extract Audio from Video (MP3 / WAV)', 'Audio & Frame Extraction', 'video/*,.mp4,.mov,.mkv,.webm', 'MP3 / WAV', 'Save clean MP3 or WAV sound from any video file.', { synonyms: ['extract audio', 'video to audio', 'video to wav'] }],
  ['video-thumbnail', 'Capture Video Frame / Snapshots', 'Audio & Frame Extraction', 'video/*,.mp4,.mov,.webm', 'PNG / ZIP', 'Save crisp pictures at exact timestamps across any video.', { synonyms: ['extract frames'] }],
  ['srt-to-vtt', 'Subtitle Converter (SRT <-> VTT)', 'Subtitle Tools', '.srt,.vtt', 'VTT / SRT', 'Convert subtitle caption files between .srt and web .vtt formats.', { synonyms: ['vtt to srt'] }],
]);

// 6. Video Metadata Studio
const VIDEO_METADATA_TOOLS = buildGroup('video-metadata-tools', 'video-meta', [
  ['video-metadata-editor', 'Video Metadata, Camera & Tag Studio', 'Metadata Suites', 'video/*,.mp4,.mov,.mkv,.avi,.webm', 'Modified Video / Info', 'View video codec/streams, edit camera make/model/lens, exposure, title, artist, copyright, date, or strip metadata cleanly.', { isPopular: true, synonyms: ['mp4 tags', 'edit mp4 metadata', 'edit video camera details', 'video camera model', 'video lens', 'video metadata viewer', 'video tags', 'remove video metadata'] }],
  ['batch-video-metadata', 'Batch Edit Video Information', 'Batch Processing', 'video/*,.mp4,.mov,.mkv', 'ZIP Bundle', 'Update camera, copyright and creator tags across multiple videos at once.', { multiple: true }],
]);

// 7. Audio Studio
const AUDIO_TOOLS = buildGroup('audio-tools', 'audio', [
  ['audio-editor', 'Interactive Audio Studio (Trim, Volume, Speed & Compress)', 'Audio Editor Suite', 'audio/*,.mp3,.wav,.aac,.flac,.m4a,.ogg', 'MP3 / WAV', 'Play your audio clip to set start/end trim timestamps, boost volume, change speed, or switch Mono/Stereo.', { isPopular: true, synonyms: ['trim audio', 'audio volume', 'audio speed', 'compress audio', 'stereo to mono'] }],
  ['audio-converter', 'Universal Audio Converter (MP3/WAV/AAC/FLAC/M4A/OGG)', 'Audio Conversion', 'audio/*,.mp3,.wav,.aac,.flac,.m4a,.ogg', 'MP3 / WAV / FLAC', 'Convert audio files cleanly between MP3, WAV, AAC, FLAC, M4A, and OGG.', { isPopular: true, synonyms: ['audio to mp3', 'convert sound', 'wav to mp3', 'mp3 to wav', 'm4a to mp3', 'flac to mp3'] }],
  ['audio-merger', 'Merge Audio Tracks', 'Audio Organization', 'audio/*,.mp3,.wav', 'Merged Audio', 'Combine multiple audio clips into one seamless track.', { multiple: true }],
  ['audio-normalizer', 'Balance Audio Loudness', 'Audio Optimization', 'audio/*,.mp3,.wav,.m4a', 'Normalized Audio', 'Even out quiet or overly loud volume levels cleanly.'],
  ['audio-metadata-editor', 'Audio Info & ID3 Tag Studio', 'Audio Metadata', 'audio/*,.mp3,.flac,.m4a,.ogg,.wav', 'Tagged Audio / Info', 'View, edit, or strip song title, artist, album, genre, and copyright ID3 tags.', { synonyms: ['audio info', 'view id3 tags', 'remove audio tags'] }],
]);

// 8. Spreadsheet Studio
const SPREADSHEET_TOOLS = buildGroup('spreadsheet-tools', 'doc-convert', [
  ['excel-to-pdf', 'Excel (XLS / XLSX) to PDF', 'Spreadsheet to PDF', '.xlsx,.xls', 'PDF', 'Convert Excel spreadsheets (.xls and .xlsx) with charts and logos into clean PDF pages.', { conversionId: 'xlsx-to-pdf', isPopular: true, synonyms: ['xls to pdf', 'xlsx to pdf'] }],
  ['csv-to-pdf', 'CSV to PDF', 'Spreadsheet to PDF', '.csv', 'PDF', 'Format CSV data into neat, printable PDF tables.', { conversionId: 'csv-to-pdf' }],
  ['xls-to-xlsx', 'XLS to XLSX', 'Excel Conversion', '.xls', 'XLSX', 'Upgrade older Excel (.xls) workbooks to modern .xlsx format.', { conversionId: 'xls-to-xlsx' }],
  ['xlsx-to-xls', 'XLSX to XLS', 'Excel Conversion', '.xlsx', 'XLS', 'Save modern Excel (.xlsx) spreadsheets for older Excel 97-2003 (.xls).', { conversionId: 'xlsx-to-xls' }],
  ['excel-to-ods', 'Excel to ODS', 'Excel Conversion', '.xlsx,.xls', 'ODS', 'Convert Excel files into LibreOffice Calc (.ods).', { conversionId: 'xlsx-to-ods' }],
  ['ods-to-excel', 'ODS to Excel', 'Excel Conversion', '.ods', 'XLSX', 'Convert OpenDocument Calc (.ods) files to Excel (.xlsx).', { conversionId: 'ods-to-xlsx' }],
  ['csv-to-excel', 'CSV to Excel (XLSX)', 'CSV Conversion', '.csv', 'XLSX', 'Turn comma-separated CSV tables into Excel workbooks.', { conversionId: 'csv-to-xlsx' }],
  ['csv-to-xls', 'CSV to XLS', 'CSV Conversion', '.csv', 'XLS', 'Convert CSV spreadsheets into classic Excel (.xls) format.', { conversionId: 'csv-to-xls' }],
  ['excel-to-csv', 'Excel to CSV', 'CSV Conversion', '.xlsx,.xls', 'CSV', 'Export Excel sheets as plain CSV text.', { conversionId: 'xlsx-to-csv' }],
  ['pdf-to-excel', 'PDF Tables to Excel (XLSX)', 'PDF to Spreadsheet', '.pdf', 'XLSX', 'Pull tables out of a PDF into an editable Excel workbook.', { engine: 'pdf', isRecent: true }],
  ['extract-pdf-tables', 'PDF Tables to CSV', 'PDF to Spreadsheet', '.pdf', 'CSV', 'Extract tabular data from a PDF into a CSV spreadsheet.', { engine: 'pdf' }],
]);

// 9. Presentation Studio
const PRESENTATION_TOOLS = buildGroup('presentation-tools', 'doc-convert', [
  ['pptx-to-pdf', 'PowerPoint PPTX to PDF', 'Presentation to PDF', '.pptx', 'PDF', 'Convert PowerPoint (.pptx) slide decks into shareable PDFs.', { conversionId: 'pptx-to-pdf', isPopular: true }],
  ['pdf-to-powerpoint', 'PDF to PowerPoint (PPTX)', 'PDF to Presentation', '.pdf', 'PPTX', 'Turn PDF pages into editable PowerPoint slides.', { conversionId: 'pdf-to-pptx', isRecent: true }],
  ['pptx-to-images', 'PowerPoint Slides to Images', 'Slide Image Conversion', '.pptx', 'PNG / ZIP', 'Save every PowerPoint slide as high-resolution PNG pictures.', { conversionId: 'pptx-to-images' }],
  ['extract-pptx-images', 'Extract Photos from PowerPoint', 'Slide Extraction', '.pptx', 'ZIP / Images', 'Pull embedded images out of a PowerPoint (.pptx) file.', { conversionId: 'extract-pptx-images' }],
  ['extract-pptx-text', 'Extract Text from PowerPoint', 'Slide Extraction', '.pptx', 'TXT', 'Copy slide titles, bullets, and notes into a plain text file.', { conversionId: 'extract-pptx-text' }],
]);

// 10. File Utilities
const FILE_UTILITY_TOOLS = buildGroup('file-utilities', 'file-util', [
  ['file-converter', 'Universal File Conversion Center', 'All-in-One Converter', '*/*', 'Any Format', 'Drop any PDF, Document, Spreadsheet, Presentation, Photo, Video, or Audio file to convert into compatible formats.', { conversionId: 'file-converter', engine: 'doc-convert', isPopular: true, synonyms: ['file converter', 'convert anything', 'document converter center'] }],
  ['zip-extractor', 'Archive Manager (Unzip / Create ZIP / TAR)', 'Archive Tools', '*/*', 'ZIP / Extracted Files', 'Create a ZIP bundle or safely open ZIP, TAR, and TAR.GZ archives.', { multiple: true, synonyms: ['create zip', 'zip creator', 'unzip', 'tar extractor', 'targz'] }],
  ['file-privacy-scanner', 'Privacy & Hidden Info Scanner', 'File Privacy Check', '*/*', 'Privacy Report', 'Check photos, PDFs, or archives for hidden GPS, author names, and privacy risks.', { isRecent: true }],
  ['file-hash-generator', 'File Hash & Checksum Verifier', 'File Verification', '*/*', 'Hashes / Match', 'Calculate SHA-256, SHA-512, and MD5 digests or verify against a checksum.', { synonyms: ['sha256', 'sha512', 'md5', 'verify checksum'] }],
  ['batch-file-renamer', 'Bulk Rename Files', 'File Organization', '*/*', 'Renamed ZIP', 'Add prefixes, suffixes, or replace words across multiple filenames at once.', { multiple: true }],
  ['json-formatter', 'JSON / XML / CSV Data Formatter', 'Data Formatting', '.json,.xml,.svg,.csv,.tsv,.txt', 'Formatted Code / CSV', 'Format, validate, and clean JSON, XML, or CSV files cleanly.', { synonyms: ['json validator', 'xml formatter', 'csv formatter'] }],
]);

export const PLATFORM_TOOLS: PlatformTool[] = [
  ...PDF_TOOLS,
  ...DOCUMENT_TOOLS,
  ...IMAGE_STUDIO_CORE,
  ...IMAGE_EXTRA_TOOLS,
  ...PHOTO_METADATA_TOOLS,
  ...VIDEO_TOOLS,
  ...VIDEO_METADATA_TOOLS,
  ...AUDIO_TOOLS,
  ...SPREADSHEET_TOOLS,
  ...PRESENTATION_TOOLS,
  ...FILE_UTILITY_TOOLS,
];

export const POPULAR_PLATFORM_TOOLS: PlatformTool[] = [
  'pdf-editor',
  'pdf-organizer',
  'pdf-to-word',
  'word-to-pdf',
  'compress-pdf',
  'merge-pdf',
  'jpg-to-pdf',
  'image-converter',
]
  .map(id => PLATFORM_TOOLS.find(t => t.id === id)!)
  .filter(Boolean);

/**
 * Legacy / individual feature slugs mapped cleanly into unified grouped visual studios
 */
export const PLATFORM_TOOL_ALIASES: Record<string, { targetId: string; preset?: string }> = {
  // PDF Editor Set
  'add-text-to-pdf': { targetId: 'pdf-editor', preset: 'text' },
  'add-image-to-pdf': { targetId: 'pdf-editor', preset: 'image' },
  'sign-pdf': { targetId: 'pdf-editor', preset: 'signature' },
  'redact-pdf': { targetId: 'pdf-editor', preset: 'redact' },
  'add-pdf-watermark': { targetId: 'pdf-editor', preset: 'design' },
  'add-page-numbers': { targetId: 'pdf-editor', preset: 'design' },
  'add-headers-footers': { targetId: 'pdf-editor', preset: 'design' },
  'crop-pdf': { targetId: 'pdf-editor', preset: 'design' },
  'change-pdf-page-size': { targetId: 'pdf-editor', preset: 'design' },
  'change-pdf-orientation': { targetId: 'pdf-editor', preset: 'design' },
  // PDF Page Organizer Set
  'rearrange-pdf-pages': { targetId: 'pdf-organizer', preset: 'organize' },
  'rotate-pdf': { targetId: 'pdf-organizer', preset: 'organize' },
  'delete-pdf-pages': { targetId: 'pdf-organizer', preset: 'organize' },
  'extract-pdf-pages': { targetId: 'pdf-organizer', preset: 'organize' },
  'duplicate-pdf-pages': { targetId: 'pdf-organizer', preset: 'organize' },
  'reverse-pdf': { targetId: 'pdf-organizer', preset: 'organize' },
  'add-blank-pages': { targetId: 'pdf-organizer', preset: 'organize' },
  'clean-pdf-objects': { targetId: 'flatten-pdf', preset: 'clean-pdf-objects' },
  'ocr-searchable-pdf': { targetId: 'pdf-ocr', preset: 'ocr-searchable-pdf' },
  // Document Extraction
  'pdf-to-html': { targetId: 'pdf-to-txt', preset: 'pdf-to-html' },
  'pdf-to-markdown': { targetId: 'pdf-to-txt', preset: 'pdf-to-markdown' },
  // Image Sets
  'jpg-to-png': { targetId: 'image-converter', preset: 'png' },
  'png-to-jpg': { targetId: 'image-converter', preset: 'jpg' },
  'svg-to-jpg': { targetId: 'image-converter', preset: 'jpg' },
  'bmp-to-jpg': { targetId: 'image-converter', preset: 'jpg' },
  'gif-to-png': { targetId: 'image-converter', preset: 'png' },
  'gif-to-jpg': { targetId: 'image-converter', preset: 'jpg' },
  'webp-to-jpg': { targetId: 'image-converter', preset: 'jpg' },
  'jpg-to-webp': { targetId: 'image-converter', preset: 'webp' },
  'png-to-webp': { targetId: 'image-converter', preset: 'webp' },
  'heic-to-jpg': { targetId: 'image-converter', preset: 'jpg' },
  'heic-to-png': { targetId: 'image-converter', preset: 'png' },
  'svg-to-png': { targetId: 'image-converter', preset: 'png' },
  'image-dpi-changer': { targetId: 'image-resizer', preset: 'dpi' },
  'image-resolution-changer': { targetId: 'image-resizer', preset: 'resize' },
  'image-aspect-ratio': { targetId: 'image-resizer', preset: 'aspect' },
  'multiple-images-to-pdf': { targetId: 'jpg-to-pdf', preset: 'images-to-pdf' },
  'pdf-to-png': { targetId: 'pdf-to-jpg', preset: 'pdf-to-png' },
  // Photo & Video Metadata Sets
  'image-exif-viewer': { targetId: 'photo-metadata-editor', preset: 'view' },
  'edit-image-gps': { targetId: 'photo-metadata-editor', preset: 'gps' },
  'remove-image-gps': { targetId: 'remove-image-metadata', preset: 'gps' },
  'video-metadata-viewer': { targetId: 'video-metadata-editor', preset: 'view' },
  'edit-video-camera': { targetId: 'video-metadata-editor', preset: 'camera' },
  'video-metadata-remover': { targetId: 'video-metadata-editor', preset: 'remove' },
  // Video & Audio Studio Sets
  'video-trimmer': { targetId: 'video-editor', preset: 'video-trimmer' },
  'video-resizer': { targetId: 'video-editor', preset: 'video-resizer' },
  'video-rotator': { targetId: 'video-editor', preset: 'video-rotator' },
  'video-speed': { targetId: 'video-editor', preset: 'video-speed' },
  'video-fps': { targetId: 'video-editor', preset: 'video-fps' },
  'video-to-mp4': { targetId: 'video-converter', preset: 'mp4' },
  'mp4-to-mov': { targetId: 'video-converter', preset: 'mov' },
  'mov-to-mp4': { targetId: 'video-converter', preset: 'mp4' },
  'mkv-to-mp4': { targetId: 'video-converter', preset: 'mp4' },
  'avi-to-mp4': { targetId: 'video-converter', preset: 'mp4' },
  'webm-to-mp4': { targetId: 'video-converter', preset: 'mp4' },
  'mp4-to-webm': { targetId: 'video-converter', preset: 'webm' },
  'video-to-gif': { targetId: 'video-converter', preset: 'gif' },
  'video-to-wav': { targetId: 'video-to-mp3', preset: 'wav' },
  'extract-frames': { targetId: 'video-thumbnail', preset: 'extract-frames' },
  'vtt-to-srt': { targetId: 'srt-to-vtt', preset: 'vtt-to-srt' },
  'mp3-to-wav': { targetId: 'audio-converter', preset: 'wav' },
  'wav-to-mp3': { targetId: 'audio-converter', preset: 'mp3' },
  'mp3-to-aac': { targetId: 'audio-converter', preset: 'aac' },
  'aac-to-mp3': { targetId: 'audio-converter', preset: 'mp3' },
  'flac-to-mp3': { targetId: 'audio-converter', preset: 'mp3' },
  'm4a-to-mp3': { targetId: 'audio-converter', preset: 'mp3' },
  'ogg-to-mp3': { targetId: 'audio-converter', preset: 'mp3' },
  'wav-to-flac': { targetId: 'audio-converter', preset: 'flac' },
  'audio-trimmer': { targetId: 'audio-editor', preset: 'audio-trimmer' },
  'audio-volume': { targetId: 'audio-editor', preset: 'audio-volume' },
  'audio-speed': { targetId: 'audio-editor', preset: 'audio-speed' },
  'audio-channels': { targetId: 'audio-editor', preset: 'audio-channels' },
  'audio-compressor': { targetId: 'audio-editor', preset: 'audio-compressor' },
  'audio-metadata-viewer': { targetId: 'audio-metadata-editor', preset: 'view' },
  'audio-metadata-remover': { targetId: 'audio-metadata-editor', preset: 'remove' },
  // Spreadsheets & File Utils
  'xls-to-pdf': { targetId: 'excel-to-pdf', preset: 'xls-to-pdf' },
  'xls-to-csv': { targetId: 'excel-to-csv', preset: 'xls-to-csv' },
  'xls-to-ods': { targetId: 'excel-to-ods', preset: 'xls-to-ods' },
  'ods-to-xls': { targetId: 'ods-to-excel', preset: 'ods-to-xls' },
  'png-to-pdf': { targetId: 'jpg-to-pdf', preset: 'images-to-pdf' },
  'webp-to-pdf': { targetId: 'jpg-to-pdf', preset: 'images-to-pdf' },
  'bmp-to-pdf': { targetId: 'jpg-to-pdf', preset: 'images-to-pdf' },
  'images-to-pdf': { targetId: 'jpg-to-pdf', preset: 'images-to-pdf' },
  'zip-creator': { targetId: 'zip-extractor', preset: 'zip-creator' },
  'tar-extractor': { targetId: 'zip-extractor', preset: 'tar-extractor' },
  'targz-extractor': { targetId: 'zip-extractor', preset: 'targz-extractor' },
  'checksum-verifier': { targetId: 'file-hash-generator', preset: 'checksum-verifier' },
  'xml-formatter': { targetId: 'json-formatter', preset: 'xml-formatter' },
  'csv-formatter': { targetId: 'json-formatter', preset: 'csv-formatter' },
  // Legacy Image Studio Utility IDs (zero dead links or unindexed utilities)
  'compression': { targetId: 'image-compressor' },
  'batch-resize': { targetId: 'image-resizer', preset: 'resize' },
  'heic-converter': { targetId: 'image-converter', preset: 'jpg' },
  'webp-to-raster': { targetId: 'image-converter', preset: 'png' },
  'raster-to-webp': { targetId: 'image-converter', preset: 'webp' },
  'format-converter': { targetId: 'image-converter' },
  'avatar-crop': { targetId: 'image-cropper' },
  'rotate-flip': { targetId: 'image-rotator' },
  'watermark': { targetId: 'image-watermark' },
  'color-palette': { targetId: 'image-palette-extractor' },
  'exif-viewer': { targetId: 'photo-metadata-editor', preset: 'view' },
  'exif-remover': { targetId: 'remove-image-metadata' },
  'document-converter': { targetId: 'file-converter' },
};

export function resolvePlatformTool(idOrAlias: string): { tool: PlatformTool | undefined; preset?: string } {
  const direct = PLATFORM_TOOLS.find(t => t.id === idOrAlias);
  if (direct) return { tool: direct };
  const alias = PLATFORM_TOOL_ALIASES[idOrAlias];
  if (!alias) return { tool: undefined };
  return {
    tool: PLATFORM_TOOLS.find(t => t.id === alias.targetId),
    preset: alias.preset,
  };
}

export function getPlatformToolById(id: string): PlatformTool | undefined {
  return resolvePlatformTool(id).tool;
}

export function getPlatformCategoryById(id: string): PlatformCategoryMeta | undefined {
  return PLATFORM_CATEGORIES.find(c => c.id === id);
}

export function getPlatformToolsByCategory(cat: PlatformCategoryId): PlatformTool[] {
  return PLATFORM_TOOLS.filter(t => t.category === cat);
}

export function getSubcategoryFolders(cat: PlatformCategoryId): Array<{ name: string; tools: PlatformTool[] }> {
  const catTools = getPlatformToolsByCategory(cat);
  const map = new Map<string, PlatformTool[]>();
  for (const t of catTools) {
    const arr = map.get(t.subcategory) || [];
    arr.push(t);
    map.set(t.subcategory, arr);
  }
  return Array.from(map.entries()).map(([name, tools]) => ({ name, tools }));
}

export function getRelatedPlatformTools(tool: PlatformTool, limit = 6): PlatformTool[] {
  const sameSub = PLATFORM_TOOLS.filter(t => t.category === tool.category && t.subcategory === tool.subcategory && t.id !== tool.id);
  const sameCat = PLATFORM_TOOLS.filter(t => t.category === tool.category && t.subcategory !== tool.subcategory && t.id !== tool.id);
  return [...sameSub, ...sameCat].slice(0, limit);
}

const SEARCH_STOP_WORDS = new Set([
  'i', 'want', 'to', 'my', 'a', 'an', 'the', 'how', 'do', 'can', 'please', 'need',
  'for', 'of', 'from', 'into', 'in', 'on', 'with', 'file', 'files', 'document', 'me',
  'make', 'change', 'two', 'multiple', 'some', 'get', 'set', 'put',
]);

const QUERY_SYNONYMS: Record<string, string[]> = {
  combine: ['merge', 'join'],
  join: ['merge', 'combine'],
  shrink: ['compress', 'reduce', 'smaller'],
  reduce: ['compress', 'shrink', 'smaller'],
  smaller: ['compress', 'shrink', 'reduce', 'compressor'],
  tags: ['metadata', 'exif', 'id3'],
  tag: ['metadata', 'exif', 'id3'],
  date: ['metadata', 'exif', 'timestamp', 'photo-metadata-editor', 'video-metadata-editor'],
  information: ['metadata', 'exif', 'tags', 'remove-image-metadata', 'video-metadata-editor', 'file-privacy-scanner'],
  info: ['metadata', 'exif', 'tags', 'audio-metadata-editor'],
  exif: ['photo-metadata-editor', 'image-exif-viewer', 'metadata'],
  gps: ['remove-image-gps', 'edit-image-gps', 'location'],
  location: ['remove-image-gps', 'edit-image-gps', 'gps'],
  docx: ['word', 'pdf-to-word', 'word-to-pdf'],
  word: ['docx', 'word-to-pdf', 'pdf-to-word', 'txt-to-word'],
  excel: ['xlsx', 'xls', 'csv', 'ods', 'pdf-to-excel'],
  powerpoint: ['pptx', 'pdf-to-powerpoint', 'pptx-to-pdf'],
  mp4: ['video', 'video-metadata-editor', 'video-to-mp4'],
  mp3: ['audio', 'audio-converter', 'video-to-mp3'],
  sound: ['audio', 'mp3', 'wav', 'volume'],
  song: ['audio', 'mp3', 'id3'],
  picture: ['image', 'photo'],
  pictures: ['images', 'image', 'photo'],
  photo: ['image', 'picture', 'jpg', 'png', 'exif'],
  photos: ['image', 'images', 'photo'],
  cut: ['trim', 'split', 'crop', 'video-editor', 'audio-editor'],
  trim: ['cut', 'video-editor', 'audio-editor'],
  remove: ['strip', 'delete', 'erase', 'redact', 'blur', 'unlock'],
  hide: ['redact', 'blur', 'privacy', 'remove'],
  lock: ['protect', 'encrypt', 'password'],
  unlock: ['remove pdf password', 'decrypt', 'unlock-pdf'],
  password: ['protect', 'lock', 'unlock'],
  zip: ['zip-creator', 'zip-extractor', 'unzip'],
  unzip: ['zip-extractor'],
  text: ['add text', 'txt', 'extract-pdf-text', 'ocr'],
  format: ['converter', 'convert', 'json', 'xml', 'csv'],
};

function levenshteinBounded(a: string, b: string, maxDist = 2): number {
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    let minRow = dp[0];
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = tmp;
      if (dp[j] < minRow) minRow = dp[j];
    }
    if (minRow > maxDist) return maxDist + 1;
  }
  return dp[b.length];
}

export function searchPlatformTools(rawQuery: string, limit = 24): PlatformTool[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const allWords = q.split(/[^a-z0-9.+/-]+/).filter(Boolean);
  const meaningful = allWords.filter(w => !SEARCH_STOP_WORDS.has(w));
  const tokens = meaningful.length > 0 ? meaningful : allWords;
  const expandedTokens = tokens.map(tok => [tok, ...(QUERY_SYNONYMS[tok] || [])]);

  const directionMatch = q.match(/\b([a-z0-9]+)\s+to\s+([a-z0-9]+)\b/);
  const directionalPair = directionMatch ? `${directionMatch[1]} to ${directionMatch[2]}` : '';
  const directionalSlug = directionMatch ? `${directionMatch[1]}-to-${directionMatch[2]}` : '';

  const scored: Array<{ tool: PlatformTool; score: number }> = [];

  for (const tool of PLATFORM_TOOLS) {
    const nameL = tool.name.toLowerCase();
    const idSpaced = tool.id.replace(/-/g, ' ');
    const haystack = [
      nameL,
      idSpaced,
      tool.subcategory.toLowerCase(),
      tool.category.replace(/-/g, ' '),
      tool.shortDesc.toLowerCase(),
      tool.accepts.toLowerCase(),
      tool.outputLabel.toLowerCase(),
      ...tool.keywords,
      ...tool.synonyms,
    ].join(' ');

    let score = 0;
    if (nameL === q) score += 120;
    else if (nameL.startsWith(q)) score += 85;
    else if (nameL.includes(q)) score += 60;
    if (directionalPair && (idSpaced === directionalPair || tool.id === directionalSlug || nameL.includes(directionalPair))) {
      score += 80;
    }
    if (directionalPair && tool.synonyms.some(s => s.toLowerCase() === directionalPair)) {
      score += 65;
    }
    if (tool.synonyms.some(s => s.toLowerCase().includes(tokens.join(' ')))) score += 45;

    let tokenHits = 0;
    const hayWords = haystack.split(/[^a-z0-9]+/).filter(Boolean);

    for (const variants of expandedTokens) {
      let bestForToken = 0;
      for (const v of variants) {
        if (haystack.includes(v)) {
          bestForToken = Math.max(bestForToken, v === variants[0] ? 25 : 18);
        } else if (v.length >= 4) {
          for (const hw of hayWords) {
            const dist = levenshteinBounded(v, hw, 1);
            if (dist <= 1) {
              bestForToken = Math.max(bestForToken, 10);
              break;
            }
          }
        }
      }
      if (bestForToken > 0) {
        tokenHits++;
        score += bestForToken;
      }
    }

    const minHitsRequired = tokens.length >= 3 ? tokens.length - 1 : tokens.length;
    if (tokenHits >= minHitsRequired || score >= 45) {
      scored.push({ tool, score: score + tokenHits * 10 });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name));
  return scored.slice(0, limit).map(s => s.tool);
}

export function isUnifiedStudioTool(tool: PlatformTool): boolean {
  return (
    tool.id === 'pdf-editor' ||
    tool.id === 'pdf-organizer' ||
    tool.id === 'photo-metadata-editor' ||
    tool.id === 'video-editor' ||
    tool.id === 'video-converter' ||
    tool.id === 'video-metadata-editor' ||
    tool.id === 'audio-editor' ||
    tool.id === 'audio-converter' ||
    tool.id === 'audio-metadata-editor' ||
    tool.id === 'image-converter' ||
    tool.id === 'image-resizer' ||
    tool.id === 'file-converter' ||
    tool.id === 'zip-extractor' ||
    tool.id === 'json-formatter'
  );
}
