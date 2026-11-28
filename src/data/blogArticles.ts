export interface EditorialArticle {
  slug: string;
  title: string;
  description: string;
  publishedAt: string;
  updatedAt: string;
  relatedToolId: string;
  relatedToolLabel: string;
  readTime: string;
  sections: Array<{ heading: string; body: string }>;
}

export const EDITORIAL_ARTICLES: EditorialArticle[] = [
  {
    slug: 'how-to-convert-pdf-to-word',
    title: 'How to Convert PDF to Editable Word (DOCX) Without Uploading Sensitive Files',
    description: 'Practical guide to extracting paragraphs, headings, and tabular columns from PDF documents directly in your browser.',
    publishedAt: '2026-11-15',
    updatedAt: '2026-11-28',
    relatedToolId: 'pdf-to-word',
    relatedToolLabel: 'PDF to Word Converter',
    readTime: '4 min read',
    sections: [
      {
        heading: 'How PDF-to-DOCX Reconstruction Works',
        body: 'Unlike scanned images wrapped inside a document shell, true PDF-to-Word conversion parses X/Y text runs from the PDF content stream, groups baseline coordinates into paragraphs and headings, detects aligned tabular columns, and generates a structured OpenXML (.docx) package.',
      },
      {
        heading: 'Digital PDFs vs Scanned Image PDFs',
        body: 'Digital PDFs exported from Word or Google Docs contain selectable text glyphs and convert directly into editable DOCX. If a PDF came from a flatbed scanner or camera, use our Scanned PDF to Searchable PDF (OCR) or PDF OCR Text Extractor first.',
      },
    ],
  },
  {
    slug: 'how-to-compress-pdf-without-losing-quality',
    title: 'How to Compress & Reduce PDF File Size Effectively',
    description: 'Learn when to use lossless object-stream optimization versus tunable JPEG page re-encoding for email-ready PDFs.',
    publishedAt: '2026-11-16',
    updatedAt: '2026-11-28',
    relatedToolId: 'compress-pdf',
    relatedToolLabel: 'Compress PDF',
    readTime: '3 min read',
    sections: [
      {
        heading: 'Object Stream Packing vs Image Compression',
        body: 'Text-heavy PDFs shrink cleanly using Optimize PDF (object stream packing and unused metadata removal) without touching crisp vector glyphs. Photo-heavy portfolios and scanned decks shrink dramatically when tuning raster JPEG quality.',
      },
      {
        heading: 'Privacy Notice',
        body: 'All PDF compression executes strictly inside browser memory using WebAssembly and HTML5 offscreen rendering — contracts and tax returns never touch third-party servers.',
      },
    ],
  },
  {
    slug: 'how-to-remove-exif-metadata-from-photos',
    title: 'What Is EXIF Metadata & How to Strip GPS Coordinates Losslessly',
    description: 'Understand EXIF, IPTC, XMP, and GPS home coordinates embedded in JPEG, PNG, and WebP photos — and how to scrub them safely.',
    publishedAt: '2026-11-18',
    updatedAt: '2026-11-28',
    relatedToolId: 'remove-image-metadata',
    relatedToolLabel: 'Remove Image Metadata',
    readTime: '5 min read',
    sections: [
      {
        heading: 'What Smartphones Embed in Every Photo',
        body: 'Modern smartphones record latitude, longitude, altitude, exact capture timestamp, camera serial metadata, lens aperture, ISO, and software tags inside JPEG APP1 segments, PNG eXIf/tEXt chunks, and WebP RIFF EXIF/XMP chunks.',
      },
      {
        heading: 'Lossless Marker Splicing Explained',
        body: 'Instead of re-decoding and degrading JPEG quality, Zailo Graph splices out APP1/APP13/COM markers, PNG metadata chunks, and WebP EXIF/XMP RIFF boxes at the byte level while keeping original pixels 100% untouched.',
      },
    ],
  },
  {
    slug: 'how-to-edit-mp4-metadata',
    title: 'How to Edit MP4, MOV & MKV Video Metadata Without Re-Encoding',
    description: 'Edit video title, author, copyright, comment, and creation dates using FFmpeg stream copy (-c copy) directly in browser WebAssembly.',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-28',
    relatedToolId: 'video-metadata-editor',
    relatedToolLabel: 'Video Metadata Editor',
    readTime: '4 min read',
    sections: [
      {
        heading: 'Zero-Quality-Loss Stream Copy Editing',
        body: 'Re-encoding a video takes minutes and lowers H.264/HEVC quality. Using FFmpeg `-c copy -movflags use_metadata_tags`, Zailo Graph copies raw video and audio streams byte-for-byte while updating container metadata atoms cleanly.',
      },
      {
        heading: 'Container Compatibility Differences',
        body: 'MP4/MOV/M4A containers reliably preserve title, artist, album, copyright, comment, description, genre, and creation_time. Legacy AVI containers support basic INFO tags such as title, artist, copyright, and comment.',
      },
    ],
  },
  {
    slug: 'how-to-convert-images-to-pdf',
    title: 'How to Convert Single or Multiple Images (JPG, PNG, WebP) to PDF',
    description: 'Preserve exact pixel aspect ratios and assemble multi-page portfolios cleanly into portable PDFs.',
    publishedAt: '2026-11-21',
    updatedAt: '2026-11-28',
    relatedToolId: 'multiple-images-to-pdf',
    relatedToolLabel: 'Multiple Images to PDF',
    readTime: '3 min read',
    sections: [
      {
        heading: 'Exact Page Sizing Without Clipping',
        body: 'Rather than forcing wide charts onto narrow portrait margins, Zailo Graph aligns each PDF page orientation cleanly to your source photo aspect ratio.',
      },
    ],
  },
  {
    slug: 'how-to-protect-sensitive-information-in-documents',
    title: 'How to Permanently Redact Sensitive Data & Encrypt PDFs',
    description: 'Why visual black boxes in an editor can be undone — and how rasterized pixel redaction + 128-bit encryption keep documents secure.',
    publishedAt: '2026-11-25',
    updatedAt: '2026-11-28',
    relatedToolId: 'redact-pdf',
    relatedToolLabel: 'Redact PDF Permanently',
    readTime: '4 min read',
    sections: [
      {
        heading: 'Irreversible Pixel-Burn Redaction',
        body: 'Drawing a vector rectangle on top of PDF text leaves the underlying text searchable and selectable. True redaction burns opaque black blocks directly into rasterized page pixels before regenerating the output PDF.',
      },
    ],
  },
];
