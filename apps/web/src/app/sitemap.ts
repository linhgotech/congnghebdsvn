import type { MetadataRoute } from 'next';
import { GEO_CATEGORIES, PropertyStatus } from '@propflow/shared';
import { FALLBACK_CAN_THO_WARDS, FALLBACK_PROPERTIES } from '@/lib/fallback-data';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://bds.lamthutuc.vn').replace(/\/+$/, '');
const API_URL = (
  process.env.API_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000'
).replace(/\/+$/, '');

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${API_URL}/api/v1/seo/sitemap-data`, {
      next: { revalidate: 300 },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const json = (await res.json()) as {
        data?: Array<{
          url: string;
          lastModified: string;
          changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
          priority: number;
        }>;
      };
      if (Array.isArray(json.data) && json.data.length > 0) {
        return json.data.map((entry) => ({
          url: entry.url,
          lastModified: new Date(entry.lastModified),
          changeFrequency: entry.changeFrequency,
          priority: entry.priority,
        }));
      }
    }
  } catch {
    // Fallback to clean static entries when API is unreachable at build time
  }

  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${SITE_URL}/can-tho`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
  ];

  for (const ward of FALLBACK_CAN_THO_WARDS) {
    for (const cat of GEO_CATEGORIES.slice(0, 4)) {
      entries.push({
        url: `${SITE_URL}/can-tho/${cat.slug}/${ward.slug}`,
        lastModified: now,
        changeFrequency: 'daily',
        priority: 0.85,
      });
    }
  }

  // Exclude DRAFT and OFF_MARKET; keep SOLD_LEASED for Zero-404 SEO Equity
  for (const prop of FALLBACK_PROPERTIES) {
    if (prop.status === PropertyStatus.DRAFT || prop.status === PropertyStatus.OFF_MARKET) {
      continue;
    }
    entries.push({
      url: `${SITE_URL}/bds/${prop.slug}`,
      lastModified: new Date(prop.updatedAt),
      changeFrequency: prop.status === PropertyStatus.SOLD_LEASED ? 'monthly' : 'daily',
      priority: prop.status === PropertyStatus.SOLD_LEASED ? 0.5 : 0.8,
    });
  }

  return entries;
}
