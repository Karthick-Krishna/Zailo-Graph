import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PLATFORM_CATEGORIES, PLATFORM_TOOLS } from '../data/platformTools';
import { resolveSeoPayload } from '../utils/seoManager';

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

describe('Full SEO, XML Sitemaps, Robots, LLMO & 88-Feature Indexing', () => {
  it('indexes all 88 canonical tools in sitemap-tools.xml with zero whitespace or invalid URLs', () => {
    expect(PLATFORM_TOOLS.length).toBe(88);

    const sitemapTools = fs.readFileSync(path.join(PUBLIC_DIR, 'sitemap-tools.xml'), 'utf-8');
    const locs = Array.from(sitemapTools.matchAll(/<loc>([^<]+)<\/loc>/g)).map(m => m[1]);

    expect(locs.length).toBe(88);
    expect(new Set(locs).size).toBe(88);
    for (const loc of locs) {
      expect(loc).toMatch(/^https:\/\/www\.zailograph\.com\/[a-z0-9-]+$/);
    }

    for (const tool of PLATFORM_TOOLS) {
      expect(locs).toContain(`https://www.zailograph.com/${tool.id}`);
    }
  });

  it('keeps sitemap.xml, sitemap-categories.xml, and sitemap-core.xml valid and complete', () => {
    const indexXml = fs.readFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), 'utf-8');
    expect(indexXml).toContain('<sitemapindex');
    expect(indexXml).toContain('https://www.zailograph.com/sitemap-core.xml');
    expect(indexXml).toContain('https://www.zailograph.com/sitemap-categories.xml');
    expect(indexXml).toContain('https://www.zailograph.com/sitemap-tools.xml');

    const catXml = fs.readFileSync(path.join(PUBLIC_DIR, 'sitemap-categories.xml'), 'utf-8');
    const catLocs = Array.from(catXml.matchAll(/<loc>([^<]+)<\/loc>/g)).map(m => m[1]);
    expect(catLocs.length).toBe(PLATFORM_CATEGORIES.length);
    for (const cat of PLATFORM_CATEGORIES) {
      expect(catLocs).toContain(`https://www.zailograph.com/${cat.id}`);
    }

    const coreXml = fs.readFileSync(path.join(PUBLIC_DIR, 'sitemap-core.xml'), 'utf-8');
    expect(coreXml).toContain('https://www.zailograph.com/</loc>');
    expect(coreXml).toContain('https://www.zailograph.com/tools</loc>');
    expect(coreXml).toContain('https://www.zailograph.com/subscriptions</loc>');
    expect(coreXml).toContain('https://www.zailograph.com/free-features</loc>');
  });

  it('publishes complete robots.txt, OpenSearch, and .well-known LLMO assets', () => {
    const robots = fs.readFileSync(path.join(PUBLIC_DIR, 'robots.txt'), 'utf-8');
    expect(robots).toContain('User-agent: Googlebot');
    expect(robots).toContain('User-agent: Bingbot');
    expect(robots).toContain('User-agent: GPTBot');
    expect(robots).toContain('User-agent: OAI-SearchBot');
    expect(robots).toContain('User-agent: PerplexityBot');
    expect(robots).toContain('User-agent: ClaudeBot');
    expect(robots).toContain('Disallow: /profile');
    expect(robots).toContain('Disallow: /settings');
    expect(robots).toContain('Disallow: /admin');
    expect(robots).toContain('Sitemap: https://www.zailograph.com/sitemap.xml');

    const opensearch = fs.readFileSync(path.join(PUBLIC_DIR, 'opensearch.xml'), 'utf-8');
    expect(opensearch).toContain('<OpenSearchDescription');
    expect(opensearch).toContain('https://www.zailograph.com/tools?q={searchTerms}');

    const llms = fs.readFileSync(path.join(PUBLIC_DIR, 'llms.txt'), 'utf-8');
    const wellKnownLlms = fs.readFileSync(path.join(PUBLIC_DIR, '.well-known', 'llms.txt'), 'utf-8');
    const llmsFull = fs.readFileSync(path.join(PUBLIC_DIR, 'llms-full.txt'), 'utf-8');

    expect(llms).toBe(wellKnownLlms);
    expect(llms).toContain('88 dedicated feature pages');
    expect(llms).not.toContain('96');
    expect(llmsFull).toContain('All 88 Separate Canonical Feature Pages');

    for (const tool of PLATFORM_TOOLS) {
      expect(llmsFull).toContain(`https://www.zailograph.com/${tool.id}`);
    }
  });

  it('builds a dedicated crawlable SSR HTML file in dist/ for every single one of the 88 features', () => {
    expect(fs.existsSync(DIST_DIR)).toBe(true);
    for (const tool of PLATFORM_TOOLS) {
      const htmlPath = path.join(DIST_DIR, `${tool.id}.html`);
      expect(fs.existsSync(htmlPath), `Missing pre-rendered page for ${tool.id}`).toBe(true);
      const html = fs.readFileSync(htmlPath, 'utf-8');
      expect(html).toContain(`<link rel="canonical" href="https://www.zailograph.com/${tool.id}" />`);
      expect(html).toContain(`"@type":"SoftwareApplication"`);
      expect(html).toContain(`"@type":"FAQPage"`);
      expect(html).toContain(`>${tool.name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</h1>`);
    }
  });

  it('resolves unique dynamic SEO metadata for every SPA route', () => {
    const homeMeta = resolveSeoPayload({
      activeView: 'studio',
      activePlatformToolId: null,
      activeCategoryView: null,
      isDirectoryOpen: false,
      isAboutOpen: false,
      isHelpOpen: false,
      isHomeLanding: true,
      activeUtilityId: 'compression',
    });
    expect(homeMeta.canonicalUrl).toBe('https://www.zailograph.com/');
    expect(homeMeta.robots).toContain('index, follow');

    const pdfWordMeta = resolveSeoPayload({
      activeView: 'studio',
      activePlatformToolId: 'pdf-to-word',
      activeCategoryView: null,
      isDirectoryOpen: false,
      isAboutOpen: false,
      isHelpOpen: false,
      isHomeLanding: false,
      activeUtilityId: 'compression',
    });
    expect(pdfWordMeta.canonicalUrl).toBe('https://www.zailograph.com/pdf-to-word');
    expect(pdfWordMeta.title).toContain('PDF to Word');

    const profileMeta = resolveSeoPayload({
      activeView: 'profile',
      activePlatformToolId: null,
      activeCategoryView: null,
      isDirectoryOpen: false,
      isAboutOpen: false,
      isHelpOpen: false,
      isHomeLanding: true,
      activeUtilityId: 'compression',
    });
    expect(profileMeta.robots).toBe('noindex, nofollow');
  });
});
