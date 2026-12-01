import {
  PLATFORM_TOOLS,
  PlatformCategoryId,
  getPlatformCategoryById,
  resolvePlatformTool,
} from '../data/platformTools';
import { getRequiredPlanForTool, SUBSCRIPTION_PLANS } from '../data/subscriptionPlans';

const SITE_ORIGIN = 'https://www.zailograph.com';
const OG_IMAGE = `${SITE_ORIGIN}/zailograph-banner.jpg`;

export interface SeoMetadataPayload {
  title: string;
  description: string;
  keywords: string;
  canonicalUrl: string;
  robots: string;
  jsonLd?: Record<string, any>;
}

export interface SeoRouteState {
  activeView: 'studio' | 'feedback' | 'profile' | 'settings' | 'admin' | 'subscriptions';
  activePlatformToolId: string | null;
  activeCategoryView: PlatformCategoryId | null;
  isDirectoryOpen: boolean;
  isAboutOpen: boolean;
  isHelpOpen: boolean;
  isHomeLanding: boolean;
  activeUtilityId: string;
}

const DEFAULT_ROBOTS = 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';

export function resolveSeoPayload(state: SeoRouteState): SeoMetadataPayload {
  if (state.activeView === 'profile' || state.activeView === 'settings' || state.activeView === 'admin') {
    const viewName =
      state.activeView === 'profile' ? 'Profile' : state.activeView === 'settings' ? 'Settings' : 'Admin';
    return {
      title: `${viewName} | Zailo Graph`,
      description: 'Manage your Zailo Graph account, active plan, and preferences.',
      keywords: 'Zailo Graph account, profile, settings',
      canonicalUrl: `${SITE_ORIGIN}/${state.activeView}`,
      robots: 'noindex, nofollow',
    };
  }

  if (state.activeView === 'subscriptions') {
    const canonicalUrl = `${SITE_ORIGIN}/subscriptions`;
    return {
      title: 'Zailo Graph Subscriptions — Free Forever (₹0), Zailo Plus (₹299), Premium (₹599) & Pro (₹999)',
      description: `Compare Free Forever (₹0, 10 tools), Zailo Plus (₹299/mo, 33 tools), Zailo Premium (₹599/mo, 65 tools), and Zailo Pro (₹999/mo, all ${PLATFORM_TOOLS.length} tools). ₹0 payable now.`,
      keywords: 'Zailo Graph subscriptions, Free Forever, Zailo Plus, Zailo Premium, Zailo Pro',
      canonicalUrl,
      robots: DEFAULT_ROBOTS,
    };
  }

  if (state.activeView === 'feedback') {
    return {
      title: 'Community Reviews & Engine Feedback Hub | Zailo Graph',
      description: `Verified reviews, ratings, and direct engineering feedback across all ${PLATFORM_TOOLS.length} Zailo Graph studios.`,
      keywords: 'Zailo Graph reviews, user ratings, tool feedback, Coralgenz Global',
      canonicalUrl: `${SITE_ORIGIN}/feedback`,
      robots: DEFAULT_ROBOTS,
    };
  }

  if (state.isHelpOpen) {
    return {
      title: `Help Centre & ${PLATFORM_TOOLS.length} Feature User Guides | Zailo Graph`,
      description: `Step-by-step instructions, supported formats, and FAQs for all ${PLATFORM_TOOLS.length} client-side file tools on Zailo Graph.`,
      keywords: 'Zailo Graph help centre, user guides, FAQ, supported formats',
      canonicalUrl: `${SITE_ORIGIN}/help`,
      robots: DEFAULT_ROBOTS,
    };
  }

  if (state.isAboutOpen) {
    return {
      title: 'About Zailo Graph — Zero-Upload WebAssembly Workspace | Coralgenz Global',
      description: `Learn how Zailo Graph runs ${PLATFORM_TOOLS.length} PDF, Document, Image Compressor, Metadata, Video & Audio tools inside your browser.`,
      keywords: 'About Zailo Graph, Coralgenz Global, WebAssembly privacy',
      canonicalUrl: `${SITE_ORIGIN}/tools`,
      robots: DEFAULT_ROBOTS,
    };
  }

  if (state.activeCategoryView) {
    const cat = getPlatformCategoryById(state.activeCategoryView);
    if (cat) {
      const catTools = PLATFORM_TOOLS.filter(t => t.category === cat.id);
      const canonicalUrl = `${SITE_ORIGIN}/${cat.id}`;
      return {
        title: `${cat.label} Online – ${catTools.length} Private Browser Tools | Zailo Graph`,
        description: `${cat.description} Explore ${catTools.length} tools in ${cat.label} cleanly in your browser.`,
        keywords: `${cat.label}, ${catTools.slice(0, 8).map(t => t.name).join(', ')}, Zailo Graph`,
        canonicalUrl,
        robots: DEFAULT_ROBOTS,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: cat.label,
          url: canonicalUrl,
          description: cat.description,
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: catTools.length,
            itemListElement: catTools.map((t, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: t.name,
              url: `${SITE_ORIGIN}/${t.id}`,
            })),
          },
        },
      };
    }
  }

  if (state.isDirectoryOpen) {
    return {
      title: `All ${PLATFORM_TOOLS.length} Online File, PDF, Image & Video Tools Directory | Zailo Graph`,
      description: `Search and open all ${PLATFORM_TOOLS.length} private browser tools across 10 studios on Zailo Graph by Coralgenz Global.`,
      keywords: `all ${PLATFORM_TOOLS.length} tools, Zailo Graph tools, PDF editor, image compressor, metadata editor`,
      canonicalUrl: `${SITE_ORIGIN}/tools`,
      robots: DEFAULT_ROBOTS,
    };
  }

  const candidateId = state.activePlatformToolId || (!state.isHomeLanding ? state.activeUtilityId : null);
  if (candidateId) {
    const resolved = resolvePlatformTool(candidateId).tool;
    if (resolved) {
      const plan = SUBSCRIPTION_PLANS[getRequiredPlanForTool(resolved.id)];
      const cat = getPlatformCategoryById(resolved.category);
      const canonicalUrl = `${SITE_ORIGIN}/${resolved.id}`;
      const title = `${resolved.name} Online – Free ${resolved.outputLabel} Converter | Zailo Graph`;
      const acceptLabel = resolved.accepts === '*/*' ? 'all common file types' : resolved.accepts;
      const description = `${resolved.shortDesc} Supports ${acceptLabel} to ${resolved.outputLabel}. ${plan.name} (${plan.priceLabel}). Private browser WASM by Coralgenz Global.`;
      return {
        title,
        description,
        keywords: `${resolved.name}, ${resolved.synonyms.join(', ')}, ${cat?.label || ''}, ${resolved.outputLabel}, Zailo Graph`,
        canonicalUrl,
        robots: DEFAULT_ROBOTS,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: resolved.name,
          url: canonicalUrl,
          description,
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'Any (Web Browser / WebAssembly)',
          isAccessibleForFree: true,
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'INR',
            description: `${plan.name} (${plan.priceLabel})`,
          },
        },
      };
    }
  }

  return {
    title: `Zailo Graph — Free Image Compressor & ${PLATFORM_TOOLS.length} Online PDF, Document, Image & Metadata Tools`,
    description: `Compress images free at the top of the homepage, convert PDF to Word, merge/split PDFs, edit photo & video camera metadata, and run ${PLATFORM_TOOLS.length} private browser tools with Zailo Graph.`,
    keywords: 'Image Compressor free, Zailo Graph, PDF to Word, Merge PDF, Split PDF, Photo EXIF Editor, Video Metadata Editor, Coralgenz Global',
    canonicalUrl: `${SITE_ORIGIN}/`,
    robots: DEFAULT_ROBOTS,
  };
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined' || !document.head) return;
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLinkTag(rel: string, href: string, extra?: Record<string, string>): void {
  if (typeof document === 'undefined' || !document.head) return;
  const selector = extra?.hreflang
    ? `link[rel="${rel}"][hreflang="${extra.hreflang}"]`
    : `link[rel="${rel}"]`;
  let el = document.querySelector(selector);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (extra) {
      for (const [k, v] of Object.entries(extra)) {
        el.setAttribute(k, v);
      }
    }
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function syncDocumentSeo(state: SeoRouteState): SeoMetadataPayload {
  const payload = resolveSeoPayload(state);
  if (typeof document === 'undefined') return payload;

  document.title = payload.title;
  upsertMetaTag('name', 'description', payload.description);
  upsertMetaTag('name', 'keywords', payload.keywords);
  upsertMetaTag('name', 'robots', payload.robots);
  upsertMetaTag('property', 'og:title', payload.title);
  upsertMetaTag('property', 'og:description', payload.description);
  upsertMetaTag('property', 'og:url', payload.canonicalUrl);
  upsertMetaTag('property', 'og:image', OG_IMAGE);
  upsertMetaTag('name', 'twitter:title', payload.title);
  upsertMetaTag('name', 'twitter:description', payload.description);

  upsertLinkTag('canonical', payload.canonicalUrl);
  upsertLinkTag('alternate', payload.canonicalUrl, { hreflang: 'en' });
  upsertLinkTag('alternate', payload.canonicalUrl, { hreflang: 'x-default' });

  if (document.head) {
    let ldScript = document.getElementById('zailo-dynamic-jsonld') as HTMLScriptElement | null;
    if (payload.jsonLd) {
      if (!ldScript) {
        ldScript = document.createElement('script');
        ldScript.id = 'zailo-dynamic-jsonld';
        ldScript.type = 'application/ld+json';
        document.head.appendChild(ldScript);
      }
      ldScript.textContent = JSON.stringify(payload.jsonLd);
    } else if (ldScript) {
      ldScript.remove();
    }
  }

  return payload;
}
