import { Injectable } from '@nestjs/common';
import { AdminUnitLevel, PropertyStatus } from '@prisma/client';
import { GEO_CATEGORIES } from '@propflow/shared';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SeoService {
  constructor(private readonly prisma: PrismaService) {}

  async getSitemapData() {
    const baseUrl = (process.env.APP_BASE_URL || 'https://bds.lamthutuc.vn').replace(/\/+$/, '');

    const [activeProvinces, activeWards, properties] = await Promise.all([
      this.prisma.adminUnit.findMany({
        where: { level: AdminUnitLevel.PROVINCE, isActive: true },
        select: { code: true, slug: true, name: true },
      }),
      this.prisma.adminUnit.findMany({
        where: { level: AdminUnitLevel.WARD, isActive: true },
        select: { code: true, parentCode: true, slug: true, name: true },
      }),
      // Strictly exclude DRAFT and OFF_MARKET; KEEP SOLD_LEASED for Zero-404 Equity!
      this.prisma.property.findMany({
        where: {
          status: {
            in: [
              PropertyStatus.AVAILABLE,
              PropertyStatus.RESERVED_DEPOSIT,
              PropertyStatus.SOLD_LEASED,
            ],
          },
        },
        select: { slug: true, status: true, updatedAt: true },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    const provinceByCode = new Map(activeProvinces.map((p) => [p.code, p]));
    const entries: Array<{ url: string; lastModified: string; changeFrequency: string; priority: number }> = [
      {
        url: `${baseUrl}/`,
        lastModified: new Date().toISOString(),
        changeFrequency: 'daily',
        priority: 1.0,
      },
    ];

    for (const prov of activeProvinces) {
      entries.push({
        url: `${baseUrl}/${prov.slug}`,
        lastModified: new Date().toISOString(),
        changeFrequency: 'daily',
        priority: 0.9,
      });
    }

    for (const ward of activeWards) {
      const prov = ward.parentCode ? provinceByCode.get(ward.parentCode) : undefined;
      if (!prov) continue;
      for (const cat of GEO_CATEGORIES.slice(0, 4)) {
        entries.push({
          url: `${baseUrl}/${prov.slug}/${cat.slug}/${ward.slug}`,
          lastModified: new Date().toISOString(),
          changeFrequency: 'daily',
          priority: 0.85,
        });
      }
    }

    for (const prop of properties) {
      entries.push({
        url: `${baseUrl}/bds/${prop.slug}`,
        lastModified: prop.updatedAt.toISOString(),
        changeFrequency: prop.status === PropertyStatus.SOLD_LEASED ? 'monthly' : 'daily',
        priority: prop.status === PropertyStatus.SOLD_LEASED ? 0.5 : 0.8,
      });
    }

    return entries;
  }

  async buildXmlSitemap(): Promise<string> {
    const entries = await this.getSitemapData();
    const urlsXml = entries
      .map(
        (e) =>
          `  <url>\n    <loc>${this.escapeXml(e.url)}</loc>\n    <lastmod>${e.lastModified}</lastmod>\n    <changefreq>${e.changeFrequency}</changefreq>\n    <priority>${e.priority.toFixed(1)}</priority>\n  </url>`,
      )
      .join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>`;
  }

  private escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}
