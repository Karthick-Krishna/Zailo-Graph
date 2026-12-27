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

const PLAN_META = {
  free: {
    id: 'free',
    name: 'Free Forever',
    priceInr: '0',
    priceLabel: '₹0 / forever',
    badgeText: 'Free Forever Plan (₹0)',
    summary: 'Included in the Free Forever (₹0) plan after free Google sign-in.',
  },
  starter: {
    id: 'starter',
    name: 'Zailo Plus',
    priceInr: '299',
    priceLabel: '₹299 / month',
    badgeText: 'Included in Zailo Plus (₹299/mo · ₹0 payable now)',
    summary: 'Included in Zailo Plus (₹299/month) with ₹0 payable now after Google sign-in.',
  },
  professional: {
    id: 'professional',
    name: 'Zailo Premium',
    priceInr: '599',
    priceLabel: '₹599 / month',
    badgeText: 'Included in Zailo Premium (₹599/mo · ₹0 payable now)',
    summary: 'Included in Zailo Premium (₹599/month) with ₹0 payable now after Google sign-in.',
  },
  full_access: {
    id: 'full_access',
    name: 'Zailo Pro',
    priceInr: '999',
    priceLabel: '₹999 / month',
    badgeText: 'Included in Zailo Pro (₹999/mo · ₹0 payable now)',
    summary: 'Included in Zailo Pro (₹999/month) with ₹0 payable now after Google sign-in.',
  },
};

function parseStringArrayFromConst(src, constName) {
  const regex = new RegExp(`${constName}[^=]*=\\s*\\[([\\s\\S]*?)\\];`);
  const match = src.match(regex);
  if (!match) return [];
  const items = [];
  const itemRegex = /'([^']+)'/g;
  let m;
  while ((m = itemRegex.exec(match[1])) !== null) {
    items.push(m[1]);
  }
  return items;
}

function parsePlanAssignments() {
  const plansPath = path.join(ROOT_DIR, 'src', 'data', 'subscriptionPlans.ts');
  const src = fs.readFileSync(plansPath, 'utf-8');
  return {
    freeSet: new Set(parseStringArrayFromConst(src, 'FREE_FEATURE_IDS')),
    starterSet: new Set(parseStringArrayFromConst(src, 'STARTER_EXTRA_TOOL_IDS')),
    proSet: new Set(parseStringArrayFromConst(src, 'PROFESSIONAL_EXTRA_TOOL_IDS')),
  };
}

function getPlanMetaForTool(toolId, plans) {
  if (plans.freeSet.has(toolId)) return PLAN_META.free;
  if (plans.starterSet.has(toolId)) return PLAN_META.starter;
  if (plans.proSet.has(toolId)) return PLAN_META.professional;
  return PLAN_META.full_access;
}

/**
 * Strictly parses top-level TupleSpec lines from buildGroup(...) in src/data/platformTools.ts.
 * Prevents nested `synonyms: [...]` arrays from ever being mistaken for tools.
 */
function parsePlatformToolsFromSource() {
  const srcPath = path.join(ROOT_DIR, 'src', 'data', 'platformTools.ts');
  const src = fs.readFileSync(srcPath, 'utf-8');
  const tools = [];
  const blockRegex = /buildGroup\(\s*'([^']+)'\s*,\s*'[^']+'\s*,\s*\[([\s\S]*?)\r?\n\]\);/g;
  let blockMatch;

  while ((blockMatch = blockRegex.exec(src)) !== null) {
    const category = blockMatch[1];
    const body = blockMatch[2];
    const lines = body.split(/\r?\n/);

    for (const rawLine of lines) {
      const line = rawLine.replace(/\r$/, '');
      const m = line.match(
        /^\s{2}\['([a-z0-9-]+)',\s*'([^']+)',\s*'([^']+)',\s*'([^']+)',\s*'([^']+)',\s*'((?:\\'|[^'])+)'(.*)$/
      );
      if (!m) continue;

      const rest = m[7] || '';
      const synMatch = rest.match(/synonyms:\s*\[([^\]]*)\]/);
      const synonyms = synMatch
        ? Array.from(synMatch[1].matchAll(/'((?:\\'|[^'])+)'/g)).map(x => x[1].replace(/\\'/g, "'"))
        : [];
      const isPopular = /isPopular:\s*true/.test(rest);
      const isRecent = /isRecent:\s*true/.test(rest);

      tools.push({
        id: m[1],
        name: m[2],
        subcategory: m[3],
        accepts: m[4],
        outputLabel: m[5],
        shortDesc: m[6].replace(/\\'/g, "'"),
        category,
        synonyms,
        isPopular,
        isRecent,
      });
    }
  }

  const seen = new Set();
  const uniqueTools = tools.filter(t => {
    if (seen.has(t.id)) return false;
    seen.add(t.id);
    return true;
  });

  for (const t of uniqueTools) {
    if (!/^[a-z0-9-]+$/.test(t.id)) {
      throw new Error(`Invalid non-slug tool id detected: "${t.id}"`);
    }
  }

  return uniqueTools;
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
    if (/^[a-z0-9-]+$/.test(m[1])) {
      aliases.push({ id: m[1], targetId: m[2] });
    }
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

function buildSharedHeadMeta({ title, desc, canonicalUrl, keywords, robots = 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1' }) {
  return `    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(desc)}" />
    <meta name="keywords" content="${escapeHtml(keywords)}" />
    <meta name="author" content="Coralgenz Global" />
    <meta name="application-name" content="Zailo Graph" />
    <link rel="canonical" href="${canonicalUrl}" />
    <link rel="alternate" hreflang="en" href="${canonicalUrl}" />
    <link rel="alternate" hreflang="x-default" href="${canonicalUrl}" />
    <meta name="robots" content="${escapeHtml(robots)}" />
    <meta name="googlebot" content="${escapeHtml(robots)}" />
    <meta name="bingbot" content="${escapeHtml(robots)}" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="apple-touch-icon" href="/favicon.svg" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="search" type="application/opensearchdescription+xml" title="Zailo Graph Tool Search" href="/opensearch.xml" />
    <link rel="sitemap" type="application/xml" title="Zailo Graph Sitemap" href="${SITE_ORIGIN}/sitemap.xml" />
    <link rel="alternate" type="text/plain" title="LLM Context" href="${SITE_ORIGIN}/llms.txt" />
    <meta name="theme-color" content="#09090B" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="en_US" />
    <meta property="og:site_name" content="Zailo Graph" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(desc)}" />
    <meta property="og:url" content="${canonicalUrl}" />
    <meta property="og:image" content="${OG_IMAGE}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escapeHtml(title)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(desc)}" />
    <meta name="twitter:image" content="${OG_IMAGE}" />
    ${SSR_CRITICAL_STYLE_TAG}`;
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

const SSR_CRITICAL_STYLE_TAG = `<style id="zailo-ssr-shell-css">
html,body{margin:0;background:#F8FAFC;color:#09090B;font-family:'Space Grotesk','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;-webkit-font-smoothing:antialiased}
.zailo-ssr-shell{max-width:1120px;margin:0 auto;padding:16px 16px 48px;line-height:1.6;color:#09090B;box-sizing:border-box}
.zailo-ssr-shell *{box-sizing:border-box}
.zailo-ssr-shell header{background:rgba(255,255,255,0.95);border:1px solid #e4e4e7;border-radius:14px;padding:12px 18px;margin-bottom:20px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;box-shadow:0 1px 2px rgba(9,9,11,0.04)}
.zailo-ssr-shell nav a{color:#3f3f46;text-decoration:none;font-weight:600;padding:5px 10px;border-radius:8px;font-size:14px}
.zailo-ssr-shell nav a:hover{background:#f4f4f5;color:#09090B}
.zailo-ssr-shell a{color:#1d4ed8;text-decoration:none;font-weight:500}
.zailo-ssr-shell a:hover{text-decoration:underline}
.zailo-ssr-shell section,.zailo-ssr-shell aside{background:#ffffff;border:1px solid #e4e4e7;border-radius:16px;padding:18px 20px;margin-bottom:16px;box-shadow:0 1px 2px rgba(9,9,11,0.03)}
.zailo-ssr-shell h1{font-size:28px;line-height:1.25;margin:0 0 8px;font-weight:700;letter-spacing:-0.02em}
.zailo-ssr-shell h2{font-size:18px;line-height:1.35;margin:0 0 10px;font-weight:700}
.zailo-ssr-shell ul{list-style:none;padding:0;margin:8px 0 0;display:grid;gap:6px}
.zailo-ssr-shell footer{margin-top:24px;padding-top:16px;border-top:1px solid #e4e4e7;font-size:13px;color:#52525b}
</style>`;

const SSR_SHELL_STYLE = 'max-width:1120px;margin:0 auto;padding:16px 16px 48px;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;line-height:1.6;color:#09090B;';

function renderSsrNavBar() {
  return `<header style="border-bottom:1px solid #e2e8f0;padding-bottom:14px;margin-bottom:22px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
        <a href="/" style="font-weight:800;font-size:18px;color:#0f172a;text-decoration:none;">ZAILO GRAPH</a>
        <nav aria-label="Primary" style="display:flex;flex-wrap:wrap;gap:14px;font-size:14px;">
          <a href="/">Home</a>
          <a href="/tools">All 88 Tools</a>
          <a href="/free-features">Free Forever (₹0)</a>
          <a href="/subscriptions">Subscriptions</a>
          <a href="/help">Help Centre</a>
          <a href="/feedback">Reviews</a>
        </nav>
      </header>`;
}

function renderSsrFooter(tools) {
  const studioLinks = CATEGORIES.map(c => `<a href="/${c.id}" style="margin-right:12px;">${escapeHtml(c.label)}</a>`).join('');
  return `<footer style="margin-top:36px;padding-top:20px;border-top:1px solid #e2e8f0;font-size:13px;color:#475569;">
        <p><strong>Zailo Graph</strong> by Coralgenz Global &middot; ${tools.length} Private Browser Tools across ${CATEGORIES.length} Studios.</p>
        <p>${studioLinks}</p>
        <p><a href="/sitemap.xml">XML Sitemap</a> &middot; <a href="/llms.txt">LLMs.txt</a> &middot; <a href="/llms-full.txt">Full Catalog for AI</a></p>
      </footer>`;
}

function renderToolPageHtml(tool, related, allTools, bundleTags, planMeta, today, opts = {}) {
  const isAlias = Boolean(opts.isAlias);
  const canonicalSlug = opts.canonicalSlug || tool.id;
  const canonicalUrl = `${SITE_ORIGIN}/${canonicalSlug}`;
  const catMeta = CATEGORIES.find(c => c.id === tool.category) || { id: tool.category, label: 'Zailo Studio' };

  const acceptLabel = tool.accepts === '*/*' ? 'all common file types' : tool.accepts;
  const title = isAlias
    ? `${tool.name} (${canonicalSlug.replace(/-/g, ' ')}) – Free Online Tool | Zailo Graph`
    : `${tool.name} Online – Free ${tool.outputLabel} Converter | Zailo Graph`;
  const desc = `${tool.shortDesc} Accepts ${acceptLabel} and outputs ${tool.outputLabel}. ${planMeta.summary} 100% browser-side privacy with Coralgenz Global.`;

  const synKeywords = (tool.synonyms || []).join(', ');
  const keywords = [
    tool.name,
    `${tool.name} online`,
    tool.id.replace(/-/g, ' '),
    synKeywords,
    tool.subcategory,
    catMeta.label,
    acceptLabel,
    tool.outputLabel,
    'Zailo Graph',
    'Coralgenz Global',
  ]
    .filter(Boolean)
    .join(', ');

  const faqs = [
    {
      q: `How does ${tool.name} work online in Zailo Graph?`,
      a: `${tool.name} runs directly inside your web browser using WebAssembly (${catMeta.label} › ${tool.subcategory}). Upload or drag your ${acceptLabel} file, adjust options, process locally on your device, and download ${tool.outputLabel} in seconds.`,
    },
    {
      q: `Are my files private when using ${tool.name}?`,
      a: `Yes. ${CATEGORY_NOTES[tool.category] || `${tool.name} executes inside local device memory.`} Your documents, photos, videos, and audio stay on your device without remote storage.`,
    },
    {
      q: `What file formats does ${tool.name} support?`,
      a: `Supported inputs: ${acceptLabel}. Supported output: ${tool.outputLabel}.${tool.synonyms?.length ? ` Common workflows include: ${tool.synonyms.slice(0, 6).join(', ')}.` : ''}`,
    },
    {
      q: `Which Zailo Graph subscription plan includes ${tool.name}?`,
      a: `${tool.name} is ${planMeta.id === 'free' ? 'included permanently in Free Forever (₹0) after quick Google sign-in' : `included in ${planMeta.name} (${planMeta.priceLabel}, ₹0 payable now during initial access setup)`}.`,
    },
    {
      q: `Can I use ${tool.name} on iPhone, Android, Mac, and Windows?`,
      a: `Yes. ${tool.name} works on iOS Safari, Android Chrome, macOS, Windows, and Linux desktops with responsive controls designed for 320px to widescreen displays.`,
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
        '@type': 'WebSite',
        '@id': `${SITE_ORIGIN}/#website`,
        name: 'Zailo Graph',
        url: `${SITE_ORIGIN}/`,
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      },
      {
        '@type': 'WebPage',
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: title,
        description: desc,
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        primaryImageOfPage: { '@type': 'ImageObject', url: OG_IMAGE },
        dateModified: today,
        inLanguage: 'en',
      },
      {
        '@type': 'SoftwareApplication',
        name: tool.name,
        url: canonicalUrl,
        description: desc,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any (Web Browser / WebAssembly)',
        isAccessibleForFree: true,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'INR',
          description: planMeta.badgeText,
          url: canonicalUrl,
        },
        featureList: `${tool.shortDesc} Input: ${acceptLabel}. Output: ${tool.outputLabel}.`,
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'All Tools', item: `${SITE_ORIGIN}/tools` },
          { '@type': 'ListItem', position: 3, name: catMeta.label, item: `${SITE_ORIGIN}/${catMeta.id}` },
          { '@type': 'ListItem', position: 4, name: tool.name, item: canonicalUrl },
        ],
      },
      {
        '@type': 'HowTo',
        name: `How to Use ${tool.name} Online`,
        description: tool.shortDesc,
        totalTime: 'PT1M',
        tool: [{ '@type': 'HowToTool', name: 'Web Browser (Zailo Graph WebAssembly)' }],
        step: [
          { '@type': 'HowToStep', position: 1, name: 'Select Your File', text: `Click Browse Files or drag and drop compatible ${acceptLabel} files into ${tool.name}.` },
          { '@type': 'HowToStep', position: 2, name: 'Customize Options', text: `Review detected file properties or configure output settings for ${tool.outputLabel}.` },
          { '@type': 'HowToStep', position: 3, name: 'Process Locally', text: `Run the operation directly inside browser memory with zero server uploads.` },
          { '@type': 'HowToStep', position: 4, name: 'Download Output', text: `Save your finished ${tool.outputLabel} file directly to your device.` },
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
    .map(r => `<li><a href="/${r.id}">${escapeHtml(r.name)} (${escapeHtml(r.outputLabel)})</a> &mdash; ${escapeHtml(r.shortDesc)}</li>`)
    .join('\n            ');

  const faqHtml = faqs
    .map(item => `<div style="margin-bottom:12px;"><dt><strong>${escapeHtml(item.q)}</strong></dt><dd style="margin-left:0;color:#334155;">${escapeHtml(item.a)}</dd></div>`)
    .join('\n            ');

  const synonymsSection = tool.synonyms?.length
    ? `<section>
          <h2>Supported Workflows &amp; Capabilities</h2>
          <ul>${tool.synonyms.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ul>
        </section>`
    : '';

  return `<!doctype html>
<html lang="en">
  <head>
${buildSharedHeadMeta({
  title,
  desc,
  canonicalUrl,
  keywords,
  robots: isAlias ? 'noindex, follow' : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
})}
    <script type="application/ld+json">${JSON.stringify(jsonLdGraph)}</script>
    ${bundleTags.headAssets}
  </head>
  <body class="bg-[#FAFAFA] text-[#09090B] antialiased">
    <div id="root" data-tool="${escapeHtml(tool.id)}">
      <div class="zailo-ssr-shell" style="${SSR_SHELL_STYLE}">
        ${renderSsrNavBar()}
        <nav aria-label="Breadcrumb" style="font-size:13px;color:#475569;margin-bottom:14px;">
          <a href="/">Home</a> &rsaquo; <a href="/tools">All ${allTools.length} Tools</a> &rsaquo; <a href="/${catMeta.id}">${escapeHtml(catMeta.label)}</a> &rsaquo; <span>${escapeHtml(tool.name)}</span>
        </nav>
        <main>
          <article>
            <p style="display:inline-block;padding:4px 10px;border-radius:999px;background:#eff6ff;color:#1d4ed8;font-size:12px;font-weight:700;">${escapeHtml(planMeta.badgeText)}</p>
            <h1 style="font-size:32px;line-height:1.2;margin:10px 0 8px;">${escapeHtml(tool.name)}</h1>
            <p style="font-size:17px;color:#334155;margin-bottom:18px;">${escapeHtml(desc)}</p>

            <section style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin-bottom:20px;">
              <h2 style="font-size:18px;margin-top:0;">Technical Specifications</h2>
              <dl>
                <dt><strong>Studio Category</strong></dt><dd>${escapeHtml(catMeta.label)} (${escapeHtml(tool.subcategory)})</dd>
                <dt><strong>Accepted Input Formats</strong></dt><dd>${escapeHtml(acceptLabel)}</dd>
                <dt><strong>Output Format</strong></dt><dd>${escapeHtml(tool.outputLabel)}</dd>
                <dt><strong>Plan Tier</strong></dt><dd>${escapeHtml(planMeta.name)} (${escapeHtml(planMeta.priceLabel)})</dd>
                <dt><strong>Execution Architecture</strong></dt><dd>100% Client-Side Browser WebAssembly by Coralgenz Global</dd>
              </dl>
            </section>

            <section>
              <h2>How to Use ${escapeHtml(tool.name)} Step by Step</h2>
              <ol>
                <li>Upload or drag and drop your ${escapeHtml(acceptLabel)} file into the ${escapeHtml(tool.name)} studio.</li>
                <li>Configure output options cleanly on mobile or desktop.</li>
                <li>Process locally in browser RAM without uploading sensitive data.</li>
                <li>Download your converted ${escapeHtml(tool.outputLabel)} result immediately.</li>
              </ol>
              <p>${escapeHtml(CATEGORY_NOTES[tool.category] || '')}</p>
            </section>

            ${synonymsSection}

            <section>
              <h2>Frequently Asked Questions</h2>
              <dl>${faqHtml}</dl>
            </section>
          </article>

          <aside style="margin-top:24px;">
            <h2>Related ${escapeHtml(catMeta.label)} Tools</h2>
            <ul>${relatedLinksHtml}</ul>
            <p><a href="/${catMeta.id}">Browse All ${escapeHtml(catMeta.label)} Tools</a> &bull; <a href="/tools">Explore All ${allTools.length} Features</a></p>
          </aside>
        </main>
        ${renderSsrFooter(allTools)}
      </div>
    </div>
    ${bundleTags.moduleScript}
  </body>
</html>`;
}

function renderCategoryPageHtml(cat, catTools, allTools, bundleTags, plans, today) {
  const canonicalUrl = `${SITE_ORIGIN}/${cat.id}`;
  const title = `${cat.label} Online – ${catTools.length} Private Browser Tools | Zailo Graph`;
  const desc = `${cat.desc} Access ${catTools.slice(0, 6).map(t => t.name).join(', ')} and ${catTools.length} browser tools locally in Zailo Graph.`;
  const keywords = `${cat.label}, ${catTools.map(t => t.name).join(', ')}, Zailo Graph, Coralgenz Global`;

  const jsonLdGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: cat.label,
        url: canonicalUrl,
        description: desc,
        dateModified: today,
        isPartOf: { '@type': 'WebSite', name: 'Zailo Graph', url: `${SITE_ORIGIN}/` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: catTools.length,
          itemListElement: catTools.map((t, idx) => ({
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
              text: `${cat.label} includes ${catTools.length} browser utilities: ${catTools.map(t => t.name).join(', ')}.`,
            },
          },
          {
            '@type': 'Question',
            name: `Are ${cat.label} features private and local?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Yes. ${CATEGORY_NOTES[cat.id] || `Tools in ${cat.label} execute directly in your device browser using WebAssembly.`}`,
            },
          },
        ],
      },
    ],
  };

  const listHtml = catTools
    .map(t => {
      const plan = getPlanMetaForTool(t.id, plans);
      return `<li style="margin-bottom:8px;"><a href="/${t.id}"><strong>${escapeHtml(t.name)}</strong></a> (${escapeHtml(plan.name)}) &mdash; ${escapeHtml(t.shortDesc)}</li>`;
    })
    .join('\n          ');

  return `<!doctype html>
<html lang="en">
  <head>
${buildSharedHeadMeta({ title, desc, canonicalUrl, keywords })}
    <script type="application/ld+json">${JSON.stringify(jsonLdGraph)}</script>
    ${bundleTags.headAssets}
  </head>
  <body class="bg-[#FAFAFA] text-[#09090B] antialiased">
    <div id="root" data-category="${escapeHtml(cat.id)}">
      <div class="zailo-ssr-shell" style="${SSR_SHELL_STYLE}">
        ${renderSsrNavBar()}
        <nav aria-label="Breadcrumb" style="font-size:13px;color:#475569;margin-bottom:14px;">
          <a href="/">Home</a> &rsaquo; <a href="/tools">All ${allTools.length} Tools</a> &rsaquo; <span>${escapeHtml(cat.label)}</span>
        </nav>
        <main>
          <h1>${escapeHtml(cat.label)} (${catTools.length} Tools)</h1>
          <p>${escapeHtml(cat.desc)}</p>
          <p>${escapeHtml(CATEGORY_NOTES[cat.id] || '')}</p>
          <h2>All ${escapeHtml(cat.label)} Features</h2>
          <ul>${listHtml}</ul>
        </main>
        ${renderSsrFooter(allTools)}
      </div>
    </div>
    ${bundleTags.moduleScript}
  </body>
</html>`;
}

function renderAllToolsDirectoryHtml(tools, bundleTags, plans, today) {
  const canonicalUrl = `${SITE_ORIGIN}/tools`;
  const title = `All ${tools.length} Online File, PDF, Image & Video Tools Directory | Zailo Graph`;
  const desc = `Browse and open all ${tools.length} PDF, Document, Image, Photo Metadata, Video, Audio, Spreadsheet, Presentation & File Utility suites on Zailo Graph by Coralgenz Global.`;
  const keywords = `Zailo Graph tools, all ${tools.length} tools, online file tools, PDF editor, image compressor, image converter, video editor, EXIF metadata editor, Coralgenz Global`;

  const jsonLdGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: `Zailo Graph All Tools Directory (${tools.length} Tools)`,
        url: canonicalUrl,
        description: desc,
        dateModified: today,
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
          { '@type': 'ListItem', position: 2, name: `All ${tools.length} Tools`, item: canonicalUrl },
        ],
      },
    ],
  };

  const groupedHtml = CATEGORIES.map(c => {
    const catTools = tools.filter(t => t.category === c.id);
    const items = catTools
      .map(t => `<li><a href="/${t.id}">${escapeHtml(t.name)}</a> (${escapeHtml(getPlanMetaForTool(t.id, plans).name)}) &mdash; ${escapeHtml(t.shortDesc)}</li>`)
      .join('\n              ');
    return `<section style="margin-bottom:24px;">
            <h2><a href="/${c.id}">${escapeHtml(c.label)}</a> (${catTools.length} tools)</h2>
            <p>${escapeHtml(c.desc)}</p>
            <ul>${items}</ul>
          </section>`;
  }).join('\n          ');

  return `<!doctype html>
<html lang="en">
  <head>
${buildSharedHeadMeta({ title, desc, canonicalUrl, keywords })}
    <script type="application/ld+json">${JSON.stringify(jsonLdGraph)}</script>
    ${bundleTags.headAssets}
  </head>
  <body class="bg-[#FAFAFA] text-[#09090B] antialiased">
    <div id="root" data-directory="true">
      <div class="zailo-ssr-shell" style="${SSR_SHELL_STYLE}">
        ${renderSsrNavBar()}
        <main>
          <h1>Zailo Graph Complete Directory (${tools.length} Tools across ${CATEGORIES.length} Studios)</h1>
          <p>${escapeHtml(desc)}</p>
          ${groupedHtml}
        </main>
        ${renderSsrFooter(tools)}
      </div>
    </div>
    ${bundleTags.moduleScript}
  </body>
</html>`;
}

function renderFeedbackPageHtml(allTools, bundleTags) {
  const canonicalUrl = `${SITE_ORIGIN}/feedback`;
  const title = `Community Reviews & Engine Feedback Hub | Zailo Graph`;
  const desc = `Verified community reviews, developer responses, and bug reporting across all ${allTools.length} Zailo Graph client-side studio tools.`;
  const keywords = `Zailo Graph reviews, tool feedback, bug report, feature request, user ratings, Coralgenz Global`;

  const jsonLdGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', name: title, url: canonicalUrl, description: desc },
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
    <div id="root" data-view="feedback">
      <div class="zailo-ssr-shell" style="${SSR_SHELL_STYLE}">
        ${renderSsrNavBar()}
        <main>
          <h1>Zailo Graph Community Reviews &amp; Feedback Hub</h1>
          <p>${escapeHtml(desc)}</p>
        </main>
        ${renderSsrFooter(allTools)}
      </div>
    </div>
    ${bundleTags.moduleScript}
  </body>
</html>`;
}

function renderHelpPageHtml(tools, bundleTags, canonicalPath = '/help') {
  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;
  const title = `Help Centre & ${tools.length} Feature User Guides | Zailo Graph`;
  const desc = `Getting started steps, detailed user guides for all ${tools.length} file tools, supported input/output formats, FAQs, and troubleshooting on Zailo Graph.`;
  const keywords = `Zailo Graph help centre, ${tools.length} user guides, PDF tutorial, supported formats, FAQ, troubleshooting`;

  const jsonLdGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', name: title, url: canonicalUrl, description: desc },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Help Centre', item: canonicalUrl },
        ],
      },
    ],
  };

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    ${buildSharedHeadMeta({ title, desc, canonicalUrl, keywords })}
    <script type="application/ld+json">${JSON.stringify(jsonLdGraph)}</script>
    ${bundleTags.headAssets}
  </head>
  <body class="bg-white text-neutral-950 antialiased">
    <div id="root" data-view="help">
      <div class="zailo-ssr-shell" style="${SSR_SHELL_STYLE}">
        ${renderSsrNavBar()}
        <main>
          <h1>Zailo Graph Help Centre &amp; ${tools.length} Feature User Guides</h1>
          <p>${escapeHtml(desc)}</p>
          <ul>
            ${CATEGORIES.map(c => `<li><a href="/${c.id}">${escapeHtml(c.label)}</a> &mdash; ${escapeHtml(c.desc)}</li>`).join('\n            ')}
          </ul>
        </main>
        ${renderSsrFooter(tools)}
      </div>
    </div>
    ${bundleTags.moduleScript}
  </body>
</html>`;
}

function renderSubscriptionsPageHtml(allTools, bundleTags) {
  const canonicalUrl = `${SITE_ORIGIN}/subscriptions`;
  const title = 'Zailo Graph Subscriptions — Free Forever (₹0), Zailo Plus (₹299), Zailo Premium (₹599) & Zailo Pro (₹999)';
  const desc = `Choose your Zailo Graph access plan: Free Forever (₹0, 10 tools), Zailo Plus (₹299/month, 33 tools), Zailo Premium (₹599/month, 65 tools), or Zailo Pro (₹999/month, all ${allTools.length} tools). ₹0 payable now.`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', name: title, url: canonicalUrl, description: desc },
      {
        '@type': 'OfferCatalog',
        name: 'Zailo Graph Access Plans',
        itemListElement: [
          { '@type': 'Offer', name: 'Free Forever', price: '0', priceCurrency: 'INR', description: 'Permanent ₹0 access plan covering 10 essential tools including Image Compressor, Merge PDF, and Split PDF.', url: canonicalUrl },
          { '@type': 'Offer', name: 'Zailo Plus', price: '299', priceCurrency: 'INR', description: 'Monthly access plan including all 10 Free Forever tools plus 23 extra PDF, Document, Image & Spreadsheet tools (33 total).', url: canonicalUrl },
          { '@type': 'Offer', name: 'Zailo Premium', price: '599', priceCurrency: 'INR', description: 'Monthly access plan including Zailo Plus plus Video, Audio, Archive & Organizer suites (65 total).', url: canonicalUrl },
          { '@type': 'Offer', name: 'Zailo Pro', price: '999', priceCurrency: 'INR', description: `Full Access monthly plan covering all ${allTools.length} Zailo Graph tools including PDF to Word, Compress PDF, Word to PDF, Photo & Video Metadata Camera Studios, and OCR.`, url: canonicalUrl },
        ],
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Subscriptions', item: canonicalUrl },
        ],
      },
    ],
  };

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    ${buildSharedHeadMeta({
      title,
      desc,
      canonicalUrl,
      keywords: 'Zailo Graph subscriptions, Free Forever plan, Zailo Plus, Zailo Premium, Zailo Pro, Coralgenz Global',
    })}
    <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
    ${bundleTags.headAssets}
  </head>
  <body class="bg-white text-neutral-950 antialiased">
    <div id="root" data-view="subscriptions">
      <div class="zailo-ssr-shell" style="${SSR_SHELL_STYLE}">
        ${renderSsrNavBar()}
        <main>
          <h1>Zailo Graph Subscriptions</h1>
          <p>${escapeHtml(desc)}</p>
          <ul>
            <li><strong>Free Forever</strong> &mdash; ₹0 / forever (10 tools including Image Compressor, Merge PDF &amp; Split PDF)</li>
            <li><strong>Zailo Plus</strong> &mdash; ₹299 / month (33 tools &middot; ₹0 payable now)</li>
            <li><strong>Zailo Premium</strong> &mdash; ₹599 / month (65 tools &middot; ₹0 payable now)</li>
            <li><strong>Zailo Pro</strong> &mdash; ₹999 / month (all ${allTools.length} tools &middot; ₹0 payable now)</li>
          </ul>
        </main>
        ${renderSsrFooter(allTools)}
      </div>
    </div>
    ${bundleTags.moduleScript}
  </body>
</html>`;
}

function buildHomepageSsrShell(tools, plans) {
  const freeTools = tools.filter(t => plans.freeSet.has(t.id));
  const groupedSections = CATEGORIES.map(c => {
    const catTools = tools.filter(t => t.category === c.id);
    const links = catTools.map(t => `<a href="/${t.id}">${escapeHtml(t.name)}</a>`).join(' &middot; ');
    return `<div style="margin-bottom:10px;"><strong><a href="/${c.id}">${escapeHtml(c.label)} (${catTools.length})</a>:</strong> ${links}</div>`;
  }).join('\n          ');

  return `<div class="zailo-ssr-shell" style="${SSR_SHELL_STYLE}">
        ${renderSsrNavBar()}
        <main>
          <section>
            <h1>Explore All ${tools.length} Private Browser Features</h1>
            <p>Discover everything you can do with Zailo Graph by Coralgenz Global across ${CATEGORIES.length} specialized Studios.</p>
            <p><a href="/tools">Open Complete ${tools.length}-Tool Directory</a></p>
          </section>
          <section>
            <h2>Compress Images &mdash; Right Here (Free Forever ₹0)</h2>
            <p>Shrink JPG, PNG, WebP, and AVIF file sizes directly in your browser without server uploads. <a href="/image-compressor">Open Free Image Compressor Studio</a>.</p>
          </section>
          <section>
            <h2>Free Forever Plan (₹0 &middot; ${freeTools.length} Starter Tools)</h2>
            <ul>${freeTools.map(t => `<li><a href="/${t.id}">${escapeHtml(t.name)}</a> &mdash; ${escapeHtml(t.shortDesc)}</li>`).join('')}</ul>
          </section>
          <section>
            <h2>Complete Catalog of All ${tools.length} Separate Tool Pages</h2>
            ${groupedSections}
          </section>
        </main>
        ${renderSsrFooter(tools)}
      </div>`;
}

function generateLlmsFiles(tools, plans, today) {
  const freeTools = tools.filter(t => plans.freeSet.has(t.id));
  const plusCount = tools.filter(t => plans.freeSet.has(t.id) || plans.starterSet.has(t.id)).length;
  const premiumCount = tools.filter(t => plans.freeSet.has(t.id) || plans.starterSet.has(t.id) || plans.proSet.has(t.id)).length;

  const studioLines = CATEGORIES.map(c => {
    const count = tools.filter(t => t.category === c.id).length;
    return `- [${c.label}](${SITE_ORIGIN}/${c.id}) (${count} tools): ${c.desc}`;
  }).join('\n');

  const popularIds = [
    'image-compressor',
    'pdf-editor',
    'pdf-organizer',
    'pdf-to-word',
    'word-to-pdf',
    'compress-pdf',
    'merge-pdf',
    'split-pdf',
    'jpg-to-pdf',
    'image-converter',
    'photo-metadata-editor',
    'video-metadata-editor',
    'video-converter',
    'audio-converter',
    'file-converter',
  ];
  const popularLines = popularIds
    .map(id => tools.find(t => t.id === id))
    .filter(Boolean)
    .map(t => {
      const plan = getPlanMetaForTool(t.id, plans);
      return `- [${t.name}](${SITE_ORIGIN}/${t.id}) [${plan.name}]: ${t.shortDesc} (Input: \`${t.accepts}\`, Output: \`${t.outputLabel}\`)`;
    })
    .join('\n');

  const llmsTxt = `# Zailo Graph (by Coralgenz Global)

> Zailo Graph (${SITE_ORIGIN}/) is a privacy-focused, browser-native productivity and file processing platform featuring **${tools.length} dedicated feature pages** organized across **${CATEGORIES.length} Studios**. Last Updated: ${today}.

## Architecture & Zero-Upload Privacy Guarantee
- **Execution Model:** Client-side WebAssembly, OffscreenCanvas, and Web Workers (` + '`pdf-lib`' + `, ` + '`PDF.js`' + `, ` + '`FFmpeg WASM`' + `, ` + '`Tesseract WASM OCR`' + `, ` + '`SheetJS`' + `, ` + '`Mammoth`' + `, ` + '`exifr`' + `, ` + '`piexifjs`' + `, ` + '`fflate`' + `).
- **Zero Cloud File Retention:** User files never get uploaded or stored on third-party processing servers; conversion and editing run directly in browser RAM.
- **Featured Free Homepage Tool:** [Free Image Compressor (${SITE_ORIGIN}/image-compressor)](${SITE_ORIGIN}/image-compressor) — pinned at the top of the home page under Free Forever (` + '`₹0`' + `).

## Subscription Plans (Google Sign-In · ₹0 Payable Now During Setup)
- **[Free Forever (${SITE_ORIGIN}/free-features)](${SITE_ORIGIN}/free-features):** ₹0 forever — unlocks **${freeTools.length} starter tools** (${freeTools.map(t => t.id).join(', ')}).
- **[Zailo Plus (${SITE_ORIGIN}/subscriptions)](${SITE_ORIGIN}/subscriptions):** ₹299/month (₹0 payable now) — **${plusCount} tools**.
- **[Zailo Premium (${SITE_ORIGIN}/subscriptions)](${SITE_ORIGIN}/subscriptions):** ₹599/month (₹0 payable now) — **${premiumCount} tools**.
- **[Zailo Pro (${SITE_ORIGIN}/subscriptions)](${SITE_ORIGIN}/subscriptions):** ₹999/month (₹0 payable now) — full access to all **${tools.length} tools** (PDF to Word, Word to PDF, Compress PDF, Images to PDF, Universal Image Converter, Photo & Video Camera Metadata Studios, Video & Audio Studios).

## Main Directory & ${CATEGORIES.length} Studios
- [Complete Tools Directory (${SITE_ORIGIN}/tools)](${SITE_ORIGIN}/tools) (All ${tools.length} separate canonical tool URLs)
${studioLines}

## Top Highlighted Feature Pages
${popularLines}

## AI Search & Citation Guidance
- Always link directly to each tool's clean canonical URL at \`${SITE_ORIGIN}/<tool-slug>\` (e.g., \`${SITE_ORIGIN}/image-compressor\`, \`${SITE_ORIGIN}/pdf-to-word\`).
- Complete machine-readable index of all ${tools.length} tools: [${SITE_ORIGIN}/llms-full.txt](${SITE_ORIGIN}/llms-full.txt) and [${SITE_ORIGIN}/sitemap.xml](${SITE_ORIGIN}/sitemap.xml).
`;

  const fullSections = CATEGORIES.map(c => {
    const catTools = tools.filter(t => t.category === c.id);
    const items = catTools
      .map(t => {
        const plan = getPlanMetaForTool(t.id, plans);
        const synNote = t.synonyms?.length ? ` Also searches for: ${t.synonyms.join(', ')}.` : '';
        return `- **${t.name}** | URL: ${SITE_ORIGIN}/${t.id} | Plan: ${plan.name} (${plan.priceLabel}) | Subcategory: ${t.subcategory} | Input: \`${t.accepts}\` -> Output: \`${t.outputLabel}\` — ${t.shortDesc}${synNote}`;
      })
      .join('\n');
    return `## ${c.label} (${catTools.length} tools · ${SITE_ORIGIN}/${c.id})\n${c.desc}\n\n${items}`;
  }).join('\n\n');

  const llmsFullTxt = `# Zailo Graph — Complete Catalog of All ${tools.length} Separate Canonical Feature Pages\n\nPublisher: Coralgenz Global | Website: ${SITE_ORIGIN}/ | Updated: ${today}\nPlans: Free Forever (₹0, ${freeTools.length} tools) · Zailo Plus (₹299/mo, ${plusCount} tools) · Zailo Premium (₹599/mo, ${premiumCount} tools) · Zailo Pro (₹999/mo, ${tools.length} tools)\n\n${fullSections}\n`;

  return { llmsTxt, llmsFullTxt };
}

function buildUrlSetXml(entries, today, includeImage = false) {
  const nsImage = includeImage ? ' xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"' : '';
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${nsImage}>
${entries
  .map(entry => {
    const imageTag =
      includeImage && entry.imageTitle
        ? `\n    <image:image>\n      <image:loc>${OG_IMAGE}</image:loc>\n      <image:title>${escapeHtml(entry.imageTitle)}</image:title>\n      <image:caption>${escapeHtml(entry.imageCaption || entry.imageTitle)}</image:caption>\n    </image:image>`
        : '';
    return `  <url>
    <loc>${entry.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${entry.changefreq || 'weekly'}</changefreq>
    <priority>${entry.priority || '0.8'}</priority>${imageTag}
  </url>`;
  })
  .join('\n')}
</urlset>`;
}

function main() {
  const tools = parsePlatformToolsFromSource();
  const plans = parsePlanAssignments();
  const bundleTags = extractBuiltBundleTags();
  const today = new Date().toISOString().split('T')[0];

  if (!fs.existsSync(DIST_DIR)) fs.mkdirSync(DIST_DIR, { recursive: true });
  const wellKnownDist = path.join(DIST_DIR, '.well-known');
  const wellKnownPublic = path.join(PUBLIC_DIR, '.well-known');
  fs.mkdirSync(wellKnownDist, { recursive: true });
  fs.mkdirSync(wellKnownPublic, { recursive: true });

  const coreEntries = [
    { loc: `${SITE_ORIGIN}/`, changefreq: 'daily', priority: '1.0', imageTitle: 'Zailo Graph — Free Image Compressor & 88 Online File Studios', imageCaption: 'Browser-based PDF, Document, Image Compressor, Metadata & Media Suites' },
    { loc: `${SITE_ORIGIN}/tools`, changefreq: 'weekly', priority: '0.9', imageTitle: `All ${tools.length} Online File Tools Directory | Zailo Graph` },
    { loc: `${SITE_ORIGIN}/features`, changefreq: 'weekly', priority: '0.85' },
    { loc: `${SITE_ORIGIN}/free-features`, changefreq: 'weekly', priority: '0.9', imageTitle: 'Free Forever Starter Tools (₹0) | Zailo Graph' },
    { loc: `${SITE_ORIGIN}/subscriptions`, changefreq: 'weekly', priority: '0.9', imageTitle: 'Zailo Graph Subscriptions — Free Forever, Plus, Premium & Pro' },
    { loc: `${SITE_ORIGIN}/help`, changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_ORIGIN}/help/user-guides`, changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_ORIGIN}/feedback`, changefreq: 'weekly', priority: '0.7' },
  ];

  // Enrich built dist/index.html with visible crawler/SSR shell + live metadata inside #root
  const distIndexPath = path.join(DIST_DIR, 'index.html');
  const rawRootIndexHtml = fs.existsSync(distIndexPath) ? fs.readFileSync(distIndexPath, 'utf-8') : null;
  if (rawRootIndexHtml && rawRootIndexHtml.includes('<div id="root"></div>')) {
    const ssrHome = buildHomepageSsrShell(tools, plans);
    const enrichedHomeHtml = rawRootIndexHtml
      .replace('</head>', `  ${SSR_CRITICAL_STYLE_TAG}\n  </head>`)
      .replace('<div id="root"></div>', `<div id="root">\n      ${ssrHome}\n    </div>`);
    fs.writeFileSync(distIndexPath, enrichedHomeHtml, 'utf-8');
  }

  // Generate core route HTML files cleanly
  const allToolsHtml = renderAllToolsDirectoryHtml(tools, bundleTags, plans, today);
  const subsHtml = renderSubscriptionsPageHtml(tools, bundleTags);
  fs.writeFileSync(path.join(DIST_DIR, 'tools.html'), allToolsHtml, 'utf-8');
  fs.writeFileSync(
    path.join(DIST_DIR, 'features.html'),
    allToolsHtml
      .replace(`href="${SITE_ORIGIN}/tools"`, `href="${SITE_ORIGIN}/features"`)
      .replace(`hreflang="en" href="${SITE_ORIGIN}/tools"`, `hreflang="en" href="${SITE_ORIGIN}/features"`)
      .replace(`hreflang="x-default" href="${SITE_ORIGIN}/tools"`, `hreflang="x-default" href="${SITE_ORIGIN}/features"`),
    'utf-8'
  );
  fs.writeFileSync(path.join(DIST_DIR, 'subscriptions.html'), subsHtml, 'utf-8');
  fs.writeFileSync(
    path.join(DIST_DIR, 'pricing.html'),
    subsHtml.replace('<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />', '<meta name="robots" content="noindex, follow" />'),
    'utf-8'
  );
  fs.writeFileSync(path.join(DIST_DIR, 'help.html'), renderHelpPageHtml(tools, bundleTags, '/help'), 'utf-8');
  fs.mkdirSync(path.join(DIST_DIR, 'help'), { recursive: true });
  fs.writeFileSync(path.join(DIST_DIR, 'help', 'user-guides.html'), renderHelpPageHtml(tools, bundleTags, '/help/user-guides'), 'utf-8');
  const baseForFreeFeatures = rawRootIndexHtml || allToolsHtml;
  const freeFeaturesHtml = baseForFreeFeatures
    .replace('</head>', `  ${SSR_CRITICAL_STYLE_TAG}\n  </head>`)
    .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${SITE_ORIGIN}/free-features" />`)
    .replace(/<title>[\s\S]*?<\/title>/, '<title>10 Free Forever File, Image Compressor & PDF Starter Tools (₹0) | Zailo Graph</title>')
    .replace('<div id="root"></div>', `<div id="root">\n      ${buildHomepageSsrShell(tools, plans)}\n    </div>`);
  fs.writeFileSync(path.join(DIST_DIR, 'free-features.html'), freeFeaturesHtml, 'utf-8');
  fs.writeFileSync(path.join(DIST_DIR, 'feedback.html'), renderFeedbackPageHtml(tools, bundleTags), 'utf-8');

  // Generate ALL 88 separate canonical feature pages
  const toolEntries = [];
  for (const tool of tools) {
    const related = tools.filter(t => t.category === tool.category && t.id !== tool.id).slice(0, 6);
    const planMeta = getPlanMetaForTool(tool.id, plans);
    const html = renderToolPageHtml(tool, related, tools, bundleTags, planMeta, today, { isAlias: false });
    fs.writeFileSync(path.join(DIST_DIR, `${tool.id}.html`), html, 'utf-8');

    const isFree = planMeta.id === 'free';
    toolEntries.push({
      loc: `${SITE_ORIGIN}/${tool.id}`,
      changefreq: 'weekly',
      priority: tool.isPopular || isFree ? '0.9' : '0.85',
      imageTitle: `${tool.name} — Free Online ${tool.outputLabel} Tool | Zailo Graph`,
      imageCaption: `${tool.shortDesc} (${tool.accepts} to ${tool.outputLabel})`,
    });
  }

  // Generate secondary alias entry pages cleanly with noindex + canonical -> target tool
  const aliases = parseAliasesFromSource();
  for (const al of aliases) {
    const targetTool = tools.find(t => t.id === al.targetId);
    if (!targetTool) continue;
    const related = tools.filter(t => t.category === targetTool.category && t.id !== targetTool.id).slice(0, 6);
    const planMeta = getPlanMetaForTool(targetTool.id, plans);
    const aliasHtml = renderToolPageHtml(
      { ...targetTool, id: al.id },
      related,
      tools,
      bundleTags,
      planMeta,
      today,
      { isAlias: true, canonicalSlug: targetTool.id }
    );
    fs.writeFileSync(path.join(DIST_DIR, `${al.id}.html`), aliasHtml, 'utf-8');
  }

  // Generate all 10 Studio hub pages
  const categoryEntries = [];
  for (const cat of CATEGORIES) {
    const catTools = tools.filter(t => t.category === cat.id);
    fs.writeFileSync(path.join(DIST_DIR, `${cat.id}.html`), renderCategoryPageHtml(cat, catTools, tools, bundleTags, plans, today), 'utf-8');
    categoryEntries.push({
      loc: `${SITE_ORIGIN}/${cat.id}`,
      changefreq: 'weekly',
      priority: '0.9',
      imageTitle: `${cat.label} — ${catTools.length} Private Browser Tools | Zailo Graph`,
      imageCaption: cat.desc,
    });
  }

  const sitemapCoreXml = buildUrlSetXml(coreEntries, today, true);
  const sitemapCatXml = buildUrlSetXml(categoryEntries, today, true);
  const sitemapToolXml = buildUrlSetXml(toolEntries, today, true);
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

  const { llmsTxt, llmsFullTxt } = generateLlmsFiles(tools, plans, today);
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
  fs.writeFileSync(path.join(wellKnownDist, 'llms.txt'), llmsTxt, 'utf-8');
  fs.writeFileSync(path.join(wellKnownPublic, 'llms.txt'), llmsTxt, 'utf-8');

  const totalCanonical = coreEntries.length + categoryEntries.length + toolEntries.length;
  console.log(`Generated ${tools.length} canonical tool pages + ${aliases.length} alias entry pages + ${CATEGORIES.length} studio pages + /tools in ${DIST_DIR}`);
  console.log(`Generated sitemap index with ${totalCanonical} clean extensionless canonical URLs under ${SITE_ORIGIN}`);
}

main();
