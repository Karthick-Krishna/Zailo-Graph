import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const SITE_ORIGIN = 'https://www.zailograph.com';
const OG_IMAGE = `${SITE_ORIGIN}/zailograph-banner.jpg`;

const CATEGORIES = [
  { id: 'pdf-tools', label: 'PDF Studio', desc: 'Merge, split, rotate, compress, edit, OCR, redact, sign & protect PDF files online.' },
  { id: 'document-tools', label: 'Document Studio', desc: 'Convert Word DOCX, PDF, TXT, RTF, ODT, HTML, Markdown & EPUB online.' },
  { id: 'image-tools', label: 'Image Studio', desc: 'Convert, compress, resize, crop, blur private areas, decode HEIC/RAW & vectorize images.' },
  { id: 'photo-metadata-tools', label: 'Photo Metadata Studio', desc: 'View, edit & remove EXIF metadata and GPS location coordinates cleanly.' },
  { id: 'video-tools', label: 'Video Studio', desc: 'Convert MP4/MOV/MKV/AVI/WebM, compress, trim, merge, rotate & extract audio/frames.' },
  { id: 'video-metadata-tools', label: 'Video Metadata Studio', desc: 'View, edit & remove MP4, MOV, MKV, AVI & WebM video information without re-encoding.' },
  { id: 'audio-tools', label: 'Audio Studio', desc: 'Convert MP3/WAV/AAC/FLAC/M4A/OGG, balance volume, trim, merge & edit ID3 tags.' },
  { id: 'spreadsheet-tools', label: 'Spreadsheet Studio', desc: 'Convert Excel XLS/XLSX, CSV, ODS & PDF cleanly with embedded graphic rendering.' },
  { id: 'presentation-tools', label: 'Presentation Studio', desc: 'Convert PowerPoint PPTX & PDF slides and extract slide images or text.' },
  { id: 'file-utilities', label: 'File Utilities', desc: 'Create or unzip ZIP/TAR archives, verify checksums, check privacy risks & format JSON/CSV.' },
];

/**
 * Parses all buildGroup(...) tuples from src/data/platformTools.ts as the single source of truth.
 */
function parsePlatformToolsFromSource() {
  const srcPath = path.join(ROOT_DIR, 'src', 'data', 'platformTools.ts');
  const src = fs.readFileSync(srcPath, 'utf-8');
  const tools = [];
  const blockRegex = /buildGroup\(\s*'([^']+)'\s*,\s*'[^']+'\s*,\s*\[([\s\S]*?)\]\);/g;
  let blockMatch;

  while ((blockMatch = blockRegex.exec(src)) !== null) {
    const category = blockMatch[1];
    const body = blockMatch[2];
    const rowRegex = /\[\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*'((?:\\'|[^'])+)'/g;
    let rowMatch;
    while ((rowMatch = rowRegex.exec(body)) !== null) {
      tools.push({
        id: rowMatch[1],
        name: rowMatch[2],
        subcategory: rowMatch[3],
        accepts: rowMatch[4],
        outputLabel: rowMatch[5],
        shortDesc: rowMatch[6].replace(/\\'/g, "'"),
        category,
      });
    }
  }

  const seen = new Set();
  return tools.filter(t => {
    if (seen.has(t.id)) return false;
    seen.add(t.id);
    return true;
  });
}

function parseAliasesFromSource() {
  const srcPath = path.join(ROOT_DIR, 'src', 'data', 'platformTools.ts');
  const src = fs.readFileSync(srcPath, 'utf-8');
  const aliasMatch = src.match(/PLATFORM_TOOL_ALIASES[\s\S]*?=\s*\{([\s\S]*?)\};/);
  if (!aliasMatch) return [];
  const aliases = [];
  const rowRegex = /'([^']+)'\s*:\s*\{\s*targetId:\s*'([^']+)'/g;
  let m;
  while ((m = rowRegex.exec(aliasMatch[1])) !== null) {
    aliases.push({ id: m[1], targetId: m[2] });
  }
  return aliases;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractBuiltBundleTags() {
  const distIndexPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(distIndexPath)) {
    return {
      headAssets: '',
      moduleScript: '<script type="module" src="/src/main.tsx"></script>',
    };
  }
  const html = fs.readFileSync(distIndexPath, 'utf-8');
  const cssLinks = Array.from(html.matchAll(/<link[^>]+rel="stylesheet"[^>]+>/gi)).map(m => m[0]);
  const moduleScripts = Array.from(html.matchAll(/<script[^>]+type="module"[^>]*><\/script>/gi)).map(m => m[0]);
  const modulePreloads = Array.from(html.matchAll(/<link[^>]+rel="modulepreload"[^>]+>/gi)).map(m => m[0]);
  return {
    headAssets: [...cssLinks, ...modulePreloads].join('\n    '),
    moduleScript: moduleScripts.join('\n    ') || '<script type="module" src="/src/main.tsx"></script>',
  };
}

function buildSharedHeadMeta({ title, desc, canonicalUrl, keywords }) {
  return `    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(desc)}" />
    <meta name="keywords" content="${escapeHtml(keywords)}" />
    <meta name="author" content="Coralgenz Global" />
    <link rel="canonical" href="${canonicalUrl}" />
    <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <meta name="theme-color" content="#09090B" />
    <link rel="alternate" type="text/plain" title="LLM Context" href="${SITE_ORIGIN}/llms.txt" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Zailo Graph" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(desc)}" />
    <meta property="og:url" content="${canonicalUrl}" />
    <meta property="og:image" content="${OG_IMAGE}" />
    <meta property="og:image:alt" content="${escapeHtml(title)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(desc)}" />
    <meta name="twitter:image" content="${OG_IMAGE}" />`;
}

const CATEGORY_NOTES = {
  'pdf-tools': 'All PDF page edits, organization, encryption, and optical recognition run inside your browser with PDF.js, pdf-lib, and Tesseract WebAssembly.',
  'document-tools': 'Office and markup document conversions preserve headings, structured tables, embedded graphics, and clean typography locally.',
  'image-tools': 'Image compression, resizing, vectorization, HEIC/RAW decoding, and canvas workflows use high-precision browser encoders.',
  'photo-metadata-tools': 'Inspect EXIF, IPTC, XMP, ICC color profile, and GPS coordinates immediately upon upload and save metadata without re-compressing pixels.',
  'video-tools': 'Powered by FFmpeg WebAssembly for local container conversion, stream trimming, rotation, resizing, audio extraction, and thumbnails.',
  'video-metadata-tools': 'Losslessly inspects and edits supported MP4, MOV, MKV, AVI, and WebM metadata atoms via stream copy without video re-encoding.',
  'audio-tools': 'Converts, trims, balances volume, adjusts channels, and manages ID3 audio metadata locally via WebAssembly.',
  'spreadsheet-tools': 'Parses legacy XLS, modern XLSX, CSV, and ODS workbooks while rendering charts and embedded spreadsheet graphics cleanly to PDF.',
  'presentation-tools': 'Converts PowerPoint PPTX decks to PDF or images and extracts slide copy and embedded assets without server uploads.',
  'file-utilities': 'Runs path-safe archive inspection, cryptographic SHA-256/SHA-512/MD5 verification, privacy scanning, and structured data formatting locally.',
};

function renderToolPageHtml(tool, related, bundleTags) {
  const isImageConverter = tool.id === 'image-converter';
  const catMeta = CATEGORIES.find(c => c.id === tool.category) || { id: tool.category, label: 'Zailo Studio' };
  const canonicalUrl = isImageConverter ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}/${tool.id}`;
  const title = `${tool.name} Online – Free ${tool.outputLabel} Tool | Zailo Graph`;
  const desc = `${tool.shortDesc} Accepts ${tool.accepts} and outputs ${tool.outputLabel}. ${CATEGORY_NOTES[tool.category] || ''}`.trim();
  const keywords = `${tool.name}, ${tool.id.replace(/-/g, ' ')}, ${tool.subcategory}, ${catMeta.label}, ${tool.accepts}, ${tool.outputLabel}, Zailo Graph, Coralgenz Global`;

  const faqs = [
    {
      q: `What is ${tool.name} and how does it work?`,
      a: `${tool.name} is a free browser studio feature in Zailo Graph (${catMeta.label} › ${tool.subcategory}) for ${tool.accepts} to ${tool.outputLabel}. Upload or drag your file in, review detected options, run locally in your browser, and download your updated result.`,
    },
    {
      q: `Does ${tool.name} upload my files to a remote server?`,
      a: `No. ${tool.name} runs locally in your browser via WebAssembly (${CATEGORY_NOTES[tool.category] || 'local device memory'}), with zero remote file retention.`,
    },
    {
      q: `Which input and output formats are supported by ${tool.name}?`,
      a: `Accepted input formats: ${tool.accepts}. Output format: ${tool.outputLabel}.`,
    },
    {
      q: `Can I use ${tool.name} on iPhone, Android, tablet, and desktop?`,
      a: `Yes. ${tool.name} works natively across modern mobile and desktop browsers (Chrome, Safari, Edge, Firefox) with responsive controls from 320px to widescreen displays.`,
    },
  ];

  const jsonLdGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_ORIGIN}/#organization`,
        name: 'Coralgenz Global',
        url: `${SITE_ORIGIN}/`,
        logo: `${SITE_ORIGIN}/zailograph-logo.png`,
      },
      {
        '@type': 'SoftwareApplication',
        name: tool.name,
        url: canonicalUrl,
        description: desc,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any (Web Browser / WebAssembly)',
        isAccessibleForFree: true,
        featureList: `${tool.shortDesc} Input: ${tool.accepts}. Output: ${tool.outputLabel}.`,
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: catMeta.label, item: `${SITE_ORIGIN}/${catMeta.id}` },
          { '@type': 'ListItem', position: 3, name: tool.name, item: canonicalUrl },
        ],
      },
      {
        '@type': 'HowTo',
        name: `How to Use ${tool.name} Online`,
        description: tool.shortDesc,
        totalTime: 'PT1M',
        tool: [{ '@type': 'HowToTool', name: 'Web Browser (Zailo Graph WebAssembly)' }],
        step: [
          { '@type': 'HowToStep', position: 1, name: 'Choose a File', text: `Click Browse Files or drag and drop compatible ${tool.accepts} files into ${tool.name}.` },
          { '@type': 'HowToStep', position: 2, name: 'Review or Edit', text: `Adjust workspace options or expand Advanced Settings for ${tool.outputLabel} customization.` },
          { '@type': 'HowToStep', position: 3, name: 'Process Locally', text: `Start processing privately inside your browser memory.` },
          { '@type': 'HowToStep', position: 4, name: 'Download Result', text: `Click Download to save your finished ${tool.outputLabel} output to your device.` },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map(item => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  };

  const relatedLinksHtml = related
    .map(r => `<li><a href="/${r.id}">${escapeHtml(r.name)} (${escapeHtml(r.outputLabel)})</a></li>`)
    .join('\n          ');

  const faqHtml = faqs
    .map(item => `<dt><strong>${escapeHtml(item.q)}</strong></dt><dd>${escapeHtml(item.a)}</dd>`)
    .join('\n          ');

  const redirectTag = isImageConverter
    ? `    <meta http-equiv="refresh" content="0; url=/" />
    <script>if (window.location.pathname.replace(/^\\/+|(\\.html)$/g, '') === 'image-converter') { window.location.replace('/'); }</script>`
    : '';

  return `<!doctype html>
<html lang="en">
  <head>
${buildSharedHeadMeta({ title, desc, canonicalUrl, keywords })}
    ${redirectTag}
    <script type="application/ld+json">${JSON.stringify(jsonLdGraph)}</script>
    ${bundleTags.headAssets}
  </head>
  <body class="bg-[#FAFAFA] text-[#09090B] antialiased">
    <div id="root"${isImageConverter ? '' : ` data-tool="${escapeHtml(tool.id)}"`}></div>
    ${bundleTags.moduleScript}
    <noscript>
      <main style="max-width:860px;margin:2rem auto;padding:1.5rem;font-family:system-ui,sans-serif;line-height:1.6;">
        <nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/tools">All Tools</a> &rsaquo; <a href="/${catMeta.id}">${escapeHtml(catMeta.label)}</a> &rsaquo; <span>${escapeHtml(tool.name)}</span></nav>
        <h1>${escapeHtml(tool.name)} Online</h1>
        <p>${escapeHtml(desc)}</p>
        <section>
          <h2>About This ${escapeHtml(tool.subcategory)} Tool</h2>
          <p>${escapeHtml(CATEGORY_NOTES[tool.category] || '')}</p>
          <dl>
            <dt>Studio</dt><dd>${escapeHtml(catMeta.label)} (${escapeHtml(tool.subcategory)})</dd>
            <dt>Accepted Input</dt><dd>${escapeHtml(tool.accepts)}</dd>
            <dt>Output Format</dt><dd>${escapeHtml(tool.outputLabel)}</dd>
            <dt>Privacy Model</dt><dd>Client-side WebAssembly on your device (Coralgenz Global)</dd>
          </dl>
        </section>
        <section>
          <h2>Frequently Asked Questions</h2>
          <dl>${faqHtml}</dl>
        </section>
        <section>
          <h2>Related ${escapeHtml(catMeta.label)} Tools</h2>
          <ul>${relatedLinksHtml}</ul>
        </section>
      </main>
    </noscript>
  </body>
</html>`;
}

function renderCategoryPageHtml(cat, tools, bundleTags) {
  const canonicalUrl = `${SITE_ORIGIN}/${cat.id}`;
  const title = `${cat.label} Online – ${tools.length} Private Browser Tools | Zailo Graph`;
  const keywords = `${cat.label}, ${tools.slice(0, 8).map(t => t.name).join(', ')}, Zailo Graph, Coralgenz Global`;

  const jsonLdGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: cat.label,
        url: canonicalUrl,
        description: cat.desc,
        isPartOf: { '@type': 'WebSite', name: 'Zailo Graph', url: `${SITE_ORIGIN}/` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: tools.length,
          itemListElement: tools.map((t, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: t.name,
            url: `${SITE_ORIGIN}/${t.id}`,
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'All Tools', item: `${SITE_ORIGIN}/tools` },
          { '@type': 'ListItem', position: 3, name: cat.label, item: canonicalUrl },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: `What tools are included in ${cat.label} on Zailo Graph?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `${cat.label} includes ${tools.length} browser utilities: ${tools.slice(0, 10).map(t => t.name).join(', ')}${tools.length > 10 ? ', and more' : ''}.`,
            },
          },
          {
            '@type': 'Question',
            name: `Are ${cat.label} features free and private?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Yes. ${CATEGORY_NOTES[cat.id] || `Tools in ${cat.label} execute directly in your device browser using WebAssembly.`}`,
            },
          },
        ],
      },
    ],
  };

  const listHtml = tools
    .map(t => `<li><a href="/${t.id}">${escapeHtml(t.name)}</a> &mdash; ${escapeHtml(t.shortDesc)}</li>`)
    .join('\n          ');

  return `<!doctype html>
<html lang="en">
  <head>
${buildSharedHeadMeta({ title, desc: cat.desc, canonicalUrl, keywords })}
    <script type="application/ld+json">${JSON.stringify(jsonLdGraph)}</script>
    ${bundleTags.headAssets}
  </head>
  <body class="bg-[#FAFAFA] text-[#09090B] antialiased">
    <div id="root" data-category="${escapeHtml(cat.id)}"></div>
    ${bundleTags.moduleScript}
    <noscript>
      <main style="max-width:860px;margin:2rem auto;padding:1.5rem;font-family:system-ui,sans-serif;line-height:1.6;">
        <nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/tools">All Tools</a> &rsaquo; <span>${escapeHtml(cat.label)}</span></nav>
        <h1>${escapeHtml(cat.label)} (${tools.length} Tools)</h1>
        <p>${escapeHtml(cat.desc)}</p>
        <p>${escapeHtml(CATEGORY_NOTES[cat.id] || '')}</p>
        <ul>${listHtml}</ul>
      </main>
    </noscript>
  </body>
</html>`;
}

function renderAllToolsDirectoryHtml(tools, bundleTags) {
  const canonicalUrl = `${SITE_ORIGIN}/tools`;
  const title = `All ${tools.length} Online File, PDF, Image & Video Tools Directory | Zailo Graph`;
  const desc = `Browse and search all ${tools.length} PDF, Document, Image, Photo Metadata, Video, Audio, Spreadsheet, Presentation & File Utility suites on Zailo Graph by Coralgenz Global.`;
  const keywords = `Zailo Graph tools, online file tools, PDF editor, image converter, video editor, EXIF metadata editor, Coralgenz Global`;

  const jsonLdGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: `Zailo Graph All Tools Directory (${tools.length} Tools)`,
        url: canonicalUrl,
        description: desc,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: CATEGORIES.length,
          itemListElement: CATEGORIES.map((c, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: c.label,
            url: `${SITE_ORIGIN}/${c.id}`,
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'All Tools', item: canonicalUrl },
        ],
      },
    ],
  };

  const catLinks = CATEGORIES.map(c => `<li><a href="/${c.id}">${escapeHtml(c.label)}</a> &mdash; ${escapeHtml(c.desc)}</li>`).join('\n          ');

  return `<!doctype html>
<html lang="en">
  <head>
${buildSharedHeadMeta({ title, desc, canonicalUrl, keywords })}
    <script type="application/ld+json">${JSON.stringify(jsonLdGraph)}</script>
    ${bundleTags.headAssets}
  </head>
  <body class="bg-[#FAFAFA] text-[#09090B] antialiased">
    <div id="root" data-directory="true"></div>
    ${bundleTags.moduleScript}
    <noscript>
      <main style="max-width:860px;margin:2rem auto;padding:1.5rem;font-family:system-ui,sans-serif;line-height:1.6;">
        <h1>Zailo Graph Directory (${tools.length} Tools across ${CATEGORIES.length} Studios)</h1>
        <p>${escapeHtml(desc)}</p>
        <ul>${catLinks}</ul>
      </main>
    </noscript>
  </body>
</html>`;
}

function renderFeedbackPageHtml(bundleTags) {
  const canonicalUrl = `${SITE_ORIGIN}/feedback`;
  const title = `Community Reviews & Engine Feedback Hub | Zailo Graph`;
  const desc = `Real-time community reviews, verified developer replies, and direct bug reporting across all Zailo Graph client-side studio tools.`;
  const keywords = `Zailo Graph reviews, tool feedback, bug report, feature request, user ratings, Coralgenz Global`;

  const jsonLdGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: title,
        url: canonicalUrl,
        description: desc,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Reviews & Feedback', item: canonicalUrl },
        ],
      },
    ],
  };

  return `<!doctype html>
<html lang="en">
  <head>
${buildSharedHeadMeta({ title, desc, canonicalUrl, keywords })}
    <script type="application/ld+json">${JSON.stringify(jsonLdGraph)}</script>
    ${bundleTags.headAssets}
  </head>
  <body class="bg-[#FAFAFA] text-[#09090B] antialiased">
    <div id="root" data-view="feedback"></div>
    ${bundleTags.moduleScript}
    <noscript>
      <main style="max-width:860px;margin:2rem auto;padding:1.5rem;font-family:system-ui,sans-serif;line-height:1.6;">
        <h1>Zailo Graph Community Reviews & Feedback Hub</h1>
        <p>${escapeHtml(desc)}</p>
      </main>
    </noscript>
  </body>
</html>`;
}

function generateLlmsFiles(tools) {
  const studioLines = CATEGORIES.map(c => {
    const count = tools.filter(t => t.category === c.id).length;
    return `- [${c.label}](${SITE_ORIGIN}/${c.id}) (${count} tools): ${c.desc}`;
  }).join('\n');

  const popularIds = ['pdf-editor', 'pdf-organizer', 'pdf-to-word', 'word-to-pdf', 'compress-pdf', 'merge-pdf', 'jpg-to-pdf', 'image-converter', 'photo-metadata-editor', 'video-metadata-editor', 'file-converter'];
  const popularLines = popularIds
    .map(id => tools.find(t => t.id === id))
    .filter(Boolean)
    .map(t => `- [${t.name}](${SITE_ORIGIN}/${t.id}): ${t.shortDesc} (Input: \`${t.accepts}\`, Output: \`${t.outputLabel}\`)`)
    .join('\n');

  const llmsTxt = `# Zailo Graph (by Coralgenz Global)

> Zailo Graph (https://www.zailograph.com/) is a privacy-focused, browser-native productivity and file processing suite featuring ${tools.length} grouped editors and utilities across ${CATEGORIES.length} Studios.

## Architecture & Privacy Guarantee
- **Execution Model:** Client-side WebAssembly and Web Workers (PDF-lib, PDF.js, FFmpeg WASM, Tesseract WASM OCR, SheetJS, Mammoth, piexifjs, fflate).
- **Zero Cloud Retention:** Files stay on the user's device in browser RAM without external server storage.
- **Responsive Design:** Accessible from 320px smartphones to 1920px+ desktops.

## Main Directory & Studios
- [All Tools Directory](${SITE_ORIGIN}/tools) (${tools.length} verified client-side suites)
${studioLines}

## High-Demand Editors & Converters
${popularLines}

## Full Tool Index
See [${SITE_ORIGIN}/llms-full.txt](${SITE_ORIGIN}/llms-full.txt) and [${SITE_ORIGIN}/sitemap.xml](${SITE_ORIGIN}/sitemap.xml) for the complete index.
`;

  const fullSections = CATEGORIES.map(c => {
    const catTools = tools.filter(t => t.category === c.id);
    const items = catTools.map(t => `- **${t.name}** (${SITE_ORIGIN}/${t.id}) — [${t.subcategory}] Input: \`${t.accepts}\` -> Output: \`${t.outputLabel}\`. ${t.shortDesc}`).join('\n');
    return `## ${c.label} (${SITE_ORIGIN}/${c.id})\n${c.desc}\n\n${items}`;
  }).join('\n\n');

  const llmsFullTxt = `# Zailo Graph — Complete Catalog (${tools.length} Grouped Editors & Utilities)\n\nPublisher: Coralgenz Global | Website: ${SITE_ORIGIN}/\n\n${fullSections}\n`;

  return { llmsTxt, llmsFullTxt };
}

function buildUrlSetXml(urls, today) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    u => `  <url>
    <loc>${u}</loc>
    <lastmod>${today}</lastmod>
  </url>`
  )
  .join('\n')}
</urlset>`;
}

function main() {
  const tools = parsePlatformToolsFromSource();
  const bundleTags = extractBuiltBundleTags();
  if (!fs.existsSync(DIST_DIR)) fs.mkdirSync(DIST_DIR, { recursive: true });

function renderHelpPageHtml(tools, bundleTags) {
  const canonicalUrl = `${SITE_ORIGIN}/help`;
  const title = `Help Centre & ${tools.length} Feature User Guides | Zailo Graph`;
  const desc = `Getting started steps, step-by-step user guides for all ${tools.length} file tools, supported formats, FAQs, and troubleshooting on Zailo Graph.`;
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    ${buildSharedHeadMeta({
      title,
      desc,
      canonicalUrl,
      keywords: 'Zailo Graph help centre, user guides, PDF tutorial, supported formats, FAQ, troubleshooting',
    })}
    ${bundleTags.headAssets}
  </head>
  <body class="bg-white text-neutral-950 antialiased">
    <div id="root" data-view="help"></div>
    ${bundleTags.moduleScript}
    <noscript>
      <main style="max-width:860px;margin:2rem auto;padding:1.5rem;font-family:system-ui,sans-serif;line-height:1.6;">
        <h1>Zailo Graph Help Centre &amp; User Guides</h1>
        <p>${escapeHtml(desc)}</p>
        <p><a href="/">Back to Zailo Graph Home</a> | <a href="/tools">Explore All Tools</a></p>
      </main>
    </noscript>
  </body>
</html>`;
}

  const coreUrls = [`${SITE_ORIGIN}/`, `${SITE_ORIGIN}/tools`, `${SITE_ORIGIN}/help`, `${SITE_ORIGIN}/feedback`];
  const toolUrls = [];
  const categoryUrls = [];

  fs.writeFileSync(path.join(DIST_DIR, 'tools.html'), renderAllToolsDirectoryHtml(tools, bundleTags), 'utf-8');
  fs.writeFileSync(path.join(DIST_DIR, 'help.html'), renderHelpPageHtml(tools, bundleTags), 'utf-8');
  fs.writeFileSync(path.join(DIST_DIR, 'feedback.html'), renderFeedbackPageHtml(bundleTags), 'utf-8');

  for (const tool of tools) {
    const related = tools.filter(t => t.category === tool.category && t.id !== tool.id).slice(0, 6);
    fs.writeFileSync(path.join(DIST_DIR, `${tool.id}.html`), renderToolPageHtml(tool, related, bundleTags), 'utf-8');
    if (tool.id !== 'image-converter') {
      toolUrls.push(`${SITE_ORIGIN}/${tool.id}`);
    }
  }

  // Generate static clean entry points for individual feature aliases pointing canonical -> grouped suite
  const aliases = parseAliasesFromSource();
  for (const al of aliases) {
    const targetTool = tools.find(t => t.id === al.targetId);
    if (!targetTool) continue;
    const related = tools.filter(t => t.category === targetTool.category && t.id !== targetTool.id).slice(0, 6);
    const targetUrl = targetTool.id === 'image-converter' ? `${SITE_ORIGIN}/${al.id}` : `${SITE_ORIGIN}/${targetTool.id}`;
    const aliasHtml = renderToolPageHtml({ ...targetTool, id: al.id }, related, bundleTags)
      .replace(`href="${SITE_ORIGIN}/${al.id}"`, `href="${targetUrl}"`)
      .replace(`"url":"${SITE_ORIGIN}/${al.id}"`, `"url":"${targetUrl}"`);
    fs.writeFileSync(path.join(DIST_DIR, `${al.id}.html`), aliasHtml, 'utf-8');
  }

  for (const cat of CATEGORIES) {
    const catTools = tools.filter(t => t.category === cat.id);
    fs.writeFileSync(path.join(DIST_DIR, `${cat.id}.html`), renderCategoryPageHtml(cat, catTools, bundleTags), 'utf-8');
    categoryUrls.push(`${SITE_ORIGIN}/${cat.id}`);
  }

  const today = new Date().toISOString().split('T')[0];
  const sitemapCoreXml = buildUrlSetXml(coreUrls, today);
  const sitemapCatXml = buildUrlSetXml(categoryUrls, today);
  const sitemapToolXml = buildUrlSetXml(toolUrls, today);
  const sitemapIndexXml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${SITE_ORIGIN}/sitemap-core.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${SITE_ORIGIN}/sitemap-categories.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${SITE_ORIGIN}/sitemap-tools.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
</sitemapindex>`;

  const { llmsTxt, llmsFullTxt } = generateLlmsFiles(tools);
  const writeBoth = (filename, body) => {
    fs.writeFileSync(path.join(DIST_DIR, filename), body, 'utf-8');
    fs.writeFileSync(path.join(PUBLIC_DIR, filename), body, 'utf-8');
  };

  writeBoth('sitemap.xml', sitemapIndexXml);
  writeBoth('sitemap-core.xml', sitemapCoreXml);
  writeBoth('sitemap-categories.xml', sitemapCatXml);
  writeBoth('sitemap-tools.xml', sitemapToolXml);
  writeBoth('llms.txt', llmsTxt);
  writeBoth('llms-full.txt', llmsFullTxt);

  const totalCanonical = coreUrls.length + categoryUrls.length + toolUrls.length;
  console.log(`Generated ${tools.length} canonical tool pages + ${aliases.length} alias entry pages + ${CATEGORIES.length} studio pages + /tools in ${DIST_DIR}`);
  console.log(`Generated sitemap index with ${totalCanonical} clean extensionless canonical URLs under ${SITE_ORIGIN}`);
}

main();
