import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  ActivityStatus,
  PostTraceScanInput,
  slugifyVietnamese,
} from '@propflow/shared';
import { PrismaService } from '../prisma/prisma.service';
import { toNullableNumber, toSafeNumber } from '../common/utils/bigint.util';
import {
  ActivityLogsService,
  buildDateRangeFilter,
} from '../activity-logs/activity-logs.service';
import { AuthUser } from '../auth/auth.types';

const PRIVATE_IP_OR_HOST_REGEX =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|::1|172\.(1[6-9]|2\d|3[01])\.)/i;

function normalizeVietnameseTokens(text: string): Set<string> {
  const clean = slugifyVietnamese(text || '')
    .split('-')
    .filter((tok) => tok.length >= 2);
  const set = new Set<string>(clean);
  for (let i = 0; i < clean.length - 1; i++) {
    set.add(`${clean[i]}_${clean[i + 1]}`);
  }
  return set;
}

function computeContentSimilarity(a: string, b: string): number {
  const setA = normalizeVietnameseTokens(a);
  const setB = normalizeVietnameseTokens(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const tok of setA) {
    if (setB.has(tok)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  const jaccard = union > 0 ? intersection / union : 0;
  const containment = intersection / Math.min(setA.size, setB.size);
  return Math.min(100, Math.round((jaccard * 0.45 + containment * 0.55) * 100));
}

function normalizeImageSignature(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const cleanPath = parsed.pathname.replace(/\/+$/, '').toLowerCase();
    return `${parsed.hostname.toLowerCase()}${cleanPath}`;
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

function computeImageSimilarity(sourceImgs: string[], targetImgs: string[]): number {
  if (sourceImgs.length === 0 || targetImgs.length === 0) return 0;
  const srcSet = new Set(sourceImgs.map(normalizeImageSignature));
  const tgtSet = new Set(targetImgs.map(normalizeImageSignature));
  let matched = 0;
  for (const sig of srcSet) {
    if (tgtSet.has(sig)) {
      matched++;
    } else {
      const filePart = sig.split('/').pop() || '';
      if (filePart.length >= 8) {
        for (const t of tgtSet) {
          if (t.includes(filePart)) {
            matched++;
            break;
          }
        }
      }
    }
  }
  return Math.min(100, Math.round((matched / Math.min(srcSet.size, tgtSet.size)) * 100));
}

function computePriceSimilarity(
  sourcePrice: number | null,
  targetPrice: number | null,
): { score: number; diffPct: number | null } {
  if (!sourcePrice || !targetPrice || sourcePrice <= 0 || targetPrice <= 0) {
    return { score: 0, diffPct: null };
  }
  const diffPct = Number((((targetPrice - sourcePrice) / sourcePrice) * 100).toFixed(2));
  const absDiff = Math.abs(diffPct);
  if (absDiff <= 1) return { score: 100, diffPct };
  if (absDiff <= 5) return { score: 92, diffPct };
  if (absDiff <= 10) return { score: 82, diffPct };
  if (absDiff <= 15) return { score: 72, diffPct };
  if (absDiff <= 25) return { score: 50, diffPct };
  if (absDiff <= 40) return { score: 25, diffPct };
  return { score: 0, diffPct };
}

function detectChannelFromUrl(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes('facebook.com') || lower.includes('fb.com')) return 'FACEBOOK_PAGE';
  if (lower.includes('zalo.me') || lower.includes('oa.zalo.me')) return 'ZALO_OA';
  if (
    lower.includes('batdongsan.com.vn') ||
    lower.includes('chotot.com') ||
    lower.includes('alonhadat') ||
    lower.includes('portal')
  ) {
    return 'PORTAL_BDS';
  }
  return 'WEBSITE';
}

function extractPriceFromVietnameseText(text: string): number | null {
  const lower = text.toLowerCase();
  const ty = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:tỷ|ty)\b/);
  if (ty) {
    const val = Number(ty[1].replace(',', '.'));
    if (Number.isFinite(val) && val > 0 && val < 1000) {
      return Math.round(val * 1_000_000_000);
    }
  }
  const trieu = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu)\b/);
  if (trieu) {
    const val = Number(trieu[1].replace(',', '.'));
    if (Number.isFinite(val) && val > 0 && val < 10000) {
      return Math.round(val * 1_000_000);
    }
  }
  return null;
}

@Injectable()
export class PostTraceService {
  private readonly logger = new Logger(PostTraceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly activityLogs: ActivityLogsService,
  ) {}

  private serializeMatch(m: any) {
    return {
      id: m.id,
      traceRunId: m.traceRunId,
      propertyId: m.propertyId ?? null,
      channelPostId: m.channelPostId ?? null,
      channelCode: m.channelCode,
      postUrl: m.postUrl,
      title: m.title,
      priceVnd: toNullableNumber(m.priceVnd),
      priceDiffPct: m.priceDiffPct ?? null,
      thumbnailUrl: m.thumbnailUrl ?? null,
      authorName: m.authorName ?? null,
      postedAt: m.postedAt instanceof Date ? m.postedAt.toISOString() : m.postedAt ?? null,
      contentScore: m.contentScore,
      imageScore: m.imageScore,
      priceScore: m.priceScore,
      overallScore: m.overallScore,
      matchReasons: m.matchReasons ?? [],
      createdAt: m.createdAt instanceof Date ? m.createdAt.toISOString() : m.createdAt,
    };
  }

  private serializeRun(run: any) {
    return {
      id: run.id,
      sourceUrl: run.sourceUrl,
      sourceTitle: run.sourceTitle ?? null,
      sourceDescription: run.sourceDescription ?? null,
      sourcePriceVnd: toNullableNumber(run.sourcePriceVnd),
      sourceImages: run.sourceImages ?? [],
      sourceChannel: run.sourceChannel ?? null,
      sourceAuthor: run.sourceAuthor ?? null,
      sourcePostedAt:
        run.sourcePostedAt instanceof Date
          ? run.sourcePostedAt.toISOString()
          : run.sourcePostedAt ?? null,
      totalScanned: run.totalScanned,
      matchesCount: run.matchesCount,
      createdById: run.createdById ?? null,
      createdByName: run.createdBy?.fullName ?? null,
      createdAt: run.createdAt instanceof Date ? run.createdAt.toISOString() : run.createdAt,
      ...(Array.isArray(run.matches)
        ? { matches: run.matches.map((m: any) => this.serializeMatch(m)) }
        : {}),
    };
  }

  async scanPost(
    input: PostTraceScanInput,
    actor?: AuthUser,
    ip?: string,
    userAgent?: string,
  ) {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(input.sourceUrl);
    } catch {
      throw new BadRequestException({
        code: 'INVALID_SOURCE_URL',
        message: 'Đường dẫn bài đăng không hợp lệ.',
      });
    }

    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      throw new BadRequestException({
        code: 'INVALID_URL_PROTOCOL',
        message: 'Chỉ hỗ trợ đường dẫn http:// hoặc https://.',
      });
    }

    // 1. Extract metadata from internal DB match OR external HTML page (with SSRF defense)
    const extracted = await this.extractSourceMetadata(parsedUrl, input);

    // 2. Gather ALL posted records across ALL channels + property catalog
    const [channelPosts, properties] = await Promise.all([
      this.prisma.channelPost.findMany({
        include: {
          property: {
            include: {
              assignedAgent: { select: { fullName: true } },
              ward: { select: { name: true } },
              province: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 400,
      }),
      this.prisma.property.findMany({
        include: {
          assignedAgent: { select: { fullName: true } },
          ward: { select: { name: true } },
          province: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 250,
      }),
    ]);

    const sourceCombinedText = `${extracted.title || ''} ${extracted.description || ''} ${extracted.urlPathHint}`;
    const candidates: Array<{
      propertyId: string | null;
      channelPostId: string | null;
      channelCode: string;
      postUrl: string;
      title: string;
      priceVnd: number | null;
      priceDiffPct: number | null;
      thumbnailUrl: string | null;
      authorName: string | null;
      postedAt: Date | null;
      contentScore: number;
      imageScore: number;
      priceScore: number;
      overallScore: number;
      matchReasons: string[];
    }> = [];

    const appBase = (process.env.APP_BASE_URL || 'https://bds.lamthutuc.vn').replace(/\/+$/, '');
    const seenUrls = new Set<string>();

    // Evaluate every multi-channel post (WEBSITE, FACEBOOK_PAGE, ZALO_OA, PORTAL_BDS)
    for (const post of channelPosts) {
      const prop = post.property;
      if (!prop) continue;
      const candidateText = `${prop.code} ${prop.title} ${prop.description} ${post.customContent || ''} ${prop.ward?.name || ''} ${prop.province?.name || ''}`;
      const postUrl =
        post.externalUrl || `${appBase}/bds/${prop.slug}?tc=${post.trackingShortCode}`;
      if (seenUrls.has(postUrl)) continue;
      seenUrls.add(postUrl);

      const contentScore = computeContentSimilarity(sourceCombinedText, candidateText);
      const imageScore = computeImageSimilarity(extracted.images, prop.images || []);
      const priceVnd = toSafeNumber(prop.priceVnd);
      const priceEval = computePriceSimilarity(extracted.priceVnd, priceVnd);

      const overallScore = this.computeWeightedOverall(
        contentScore,
        imageScore,
        priceEval.score,
        extracted.images.length > 0,
        Boolean(extracted.priceVnd),
      );

      if (overallScore >= (input.minSimilarity ?? 25)) {
        const reasons: string[] = [];
        if (imageScore >= 50) reasons.push(`Trùng khớp hình ảnh sản phẩm (${imageScore}%)`);
        if (contentScore >= 40) reasons.push(`Tương đồng nội dung bài viết (${contentScore}%)`);
        if (priceEval.score >= 70) {
          reasons.push(
            `Mức giá tương đương (chênh ${priceEval.diffPct && priceEval.diffPct > 0 ? `+${priceEval.diffPct}` : priceEval.diffPct ?? 0}%)`,
          );
        }
        if (extracted.matchedPropertyId && extracted.matchedPropertyId === prop.id) {
          reasons.push('Cùng mã sản phẩm BĐS gốc trên đa kênh');
        }
        if (reasons.length === 0) reasons.push('Tương đồng khu vực & phân khúc sản phẩm');

        candidates.push({
          propertyId: prop.id,
          channelPostId: post.id,
          channelCode: post.channelCode,
          postUrl,
          title: prop.title,
          priceVnd,
          priceDiffPct: priceEval.diffPct,
          thumbnailUrl: prop.images?.[0] ?? null,
          authorName: prop.assignedAgent?.fullName || 'Chuyên viên CNBDS',
          postedAt: post.publishedAt || post.createdAt,
          contentScore,
          imageScore,
          priceScore: priceEval.score,
          overallScore,
          matchReasons: reasons,
        });
      }
    }

    // Also evaluate canonical Website property listings not yet covered by a WEBSITE ChannelPost
    for (const prop of properties) {
      const canonicalUrl = `${appBase}/bds/${prop.slug}`;
      if (seenUrls.has(canonicalUrl)) continue;
      const hasWebsitePost = candidates.some(
        (c) => c.propertyId === prop.id && c.channelCode === 'WEBSITE',
      );
      if (hasWebsitePost) continue;

      const candidateText = `${prop.code} ${prop.title} ${prop.description} ${prop.ward?.name || ''} ${prop.province?.name || ''}`;
      const contentScore = computeContentSimilarity(sourceCombinedText, candidateText);
      const imageScore = computeImageSimilarity(extracted.images, prop.images || []);
      const priceVnd = toSafeNumber(prop.priceVnd);
      const priceEval = computePriceSimilarity(extracted.priceVnd, priceVnd);
      const overallScore = this.computeWeightedOverall(
        contentScore,
        imageScore,
        priceEval.score,
        extracted.images.length > 0,
        Boolean(extracted.priceVnd),
      );

      if (overallScore >= (input.minSimilarity ?? 25)) {
        const reasons: string[] = [];
        if (imageScore >= 50) reasons.push(`Trùng khớp hình ảnh sản phẩm (${imageScore}%)`);
        if (contentScore >= 40) reasons.push(`Tương đồng nội dung bài viết (${contentScore}%)`);
        if (priceEval.score >= 70) {
          reasons.push(`Mức giá sát nhau (chênh ${priceEval.diffPct ?? 0}%)`);
        }
        if (reasons.length === 0) reasons.push('Khớp kho sản phẩm Website chính thức');

        candidates.push({
          propertyId: prop.id,
          channelPostId: null,
          channelCode: 'WEBSITE',
          postUrl: canonicalUrl,
          title: prop.title,
          priceVnd,
          priceDiffPct: priceEval.diffPct,
          thumbnailUrl: prop.images?.[0] ?? null,
          authorName: prop.assignedAgent?.fullName || 'Chuyên viên CNBDS',
          postedAt: prop.createdAt,
          contentScore,
          imageScore,
          priceScore: priceEval.score,
          overallScore,
          matchReasons: reasons,
        });
      }
    }

    candidates.sort((a, b) => b.overallScore - a.overallScore);
    const topMatches = candidates.slice(0, 100);

    const savedRun = await this.prisma.postTraceRun.create({
      data: {
        sourceUrl: input.sourceUrl,
        sourceTitle: extracted.title,
        sourceDescription: extracted.description,
        sourcePriceVnd: extracted.priceVnd ? BigInt(Math.round(extracted.priceVnd)) : null,
        sourceImages: extracted.images,
        sourceChannel: extracted.channelCode,
        sourceAuthor: extracted.authorName,
        sourcePostedAt: extracted.postedAt,
        totalScanned: channelPosts.length + properties.length,
        matchesCount: topMatches.length,
        createdById: actor?.id ?? null,
        matches: {
          create: topMatches.map((m) => ({
            propertyId: m.propertyId,
            channelPostId: m.channelPostId,
            channelCode: m.channelCode,
            postUrl: m.postUrl,
            title: m.title,
            priceVnd: m.priceVnd ? BigInt(Math.round(m.priceVnd)) : null,
            priceDiffPct: m.priceDiffPct,
            thumbnailUrl: m.thumbnailUrl,
            authorName: m.authorName,
            postedAt: m.postedAt,
            contentScore: m.contentScore,
            imageScore: m.imageScore,
            priceScore: m.priceScore,
            overallScore: m.overallScore,
            matchReasons: m.matchReasons,
          })),
        },
      },
      include: {
        createdBy: { select: { fullName: true } },
        matches: { orderBy: { overallScore: 'desc' } },
      },
    });

    await this.activityLogs.record({
      userId: actor?.id ?? null,
      userEmail: actor?.email ?? null,
      userFullName: actor?.fullName ?? null,
      userRole: actor?.role ?? null,
      action: 'POST_TRACE_SCAN',
      module: 'POST_TRACE',
      targetId: savedRun.id,
      targetLabel: extracted.title || input.sourceUrl.slice(0, 120),
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
      status: ActivityStatus.SUCCESS,
      metadata: {
        sourceUrl: input.sourceUrl,
        totalScanned: savedRun.totalScanned,
        matchesCount: savedRun.matchesCount,
      },
    });

    return this.serializeRun(savedRun);
  }

  async listRuns(query: {
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    page: number;
    limit: number;
  }) {
    const where: Prisma.PostTraceRunWhereInput = {};
    const createdAt = buildDateRangeFilter(query.dateFrom, query.dateTo);
    if (createdAt) where.createdAt = createdAt;
    if (query.search) {
      const q = query.search.trim();
      where.OR = [
        { sourceUrl: { contains: q, mode: 'insensitive' } },
        { sourceTitle: { contains: q, mode: 'insensitive' } },
        { sourceAuthor: { contains: q, mode: 'insensitive' } },
      ];
    }

    const skip = (query.page - 1) * query.limit;
    const [total, runs] = await Promise.all([
      this.prisma.postTraceRun.count({ where }),
      this.prisma.postTraceRun.findMany({
        where,
        include: { createdBy: { select: { fullName: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
    ]);

    return {
      __envelopeMeta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
      data: runs.map((r) => this.serializeRun(r)),
    };
  }

  async listMatches(query: {
    traceRunId?: string;
    channelCode?: string;
    minScore?: number;
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    page: number;
    limit: number;
  }) {
    const where: Prisma.PostTraceMatchWhereInput = {};
    if (query.traceRunId) where.traceRunId = query.traceRunId;
    if (query.channelCode && query.channelCode !== 'ALL') {
      where.channelCode = query.channelCode;
    }
    if (query.minScore && query.minScore > 0) {
      where.overallScore = { gte: query.minScore };
    }
    const dateRange = buildDateRangeFilter(query.dateFrom, query.dateTo);
    if (dateRange) {
      where.OR = [{ postedAt: dateRange }, { createdAt: dateRange }];
    }
    if (query.search) {
      const q = query.search.trim();
      where.AND = [
        {
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { authorName: { contains: q, mode: 'insensitive' } },
            { postUrl: { contains: q, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const skip = (query.page - 1) * query.limit;
    const [total, matches] = await Promise.all([
      this.prisma.postTraceMatch.count({ where }),
      this.prisma.postTraceMatch.findMany({
        where,
        orderBy: [{ overallScore: 'desc' }, { postedAt: 'desc' }],
        skip,
        take: query.limit,
      }),
    ]);

    return {
      __envelopeMeta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
      data: matches.map((m) => this.serializeMatch(m)),
    };
  }

  async getRunDetail(id: string) {
    const run = await this.prisma.postTraceRun.findUnique({
      where: { id },
      include: {
        createdBy: { select: { fullName: true } },
        matches: { orderBy: { overallScore: 'desc' } },
      },
    });
    if (!run) {
      throw new NotFoundException({
        code: 'TRACE_RUN_NOT_FOUND',
        message: 'Không tìm thấy phiên truy vết bài đăng.',
      });
    }
    return this.serializeRun(run);
  }

  private computeWeightedOverall(
    contentScore: number,
    imageScore: number,
    priceScore: number,
    hasImages: boolean,
    hasPrice: boolean,
  ): number {
    if (hasImages && hasPrice) {
      return Math.round(contentScore * 0.45 + imageScore * 0.35 + priceScore * 0.2);
    }
    if (hasImages) {
      return Math.round(contentScore * 0.55 + imageScore * 0.45);
    }
    if (hasPrice) {
      return Math.round(contentScore * 0.7 + priceScore * 0.3);
    }
    return contentScore;
  }

  private async extractSourceMetadata(parsedUrl: URL, input: PostTraceScanInput) {
    const pathname = parsedUrl.pathname;
    const urlPathHint = pathname.replace(/[^a-zA-Z0-9]+/g, ' ').trim();
    const channelCode = detectChannelFromUrl(parsedUrl.toString());

    // Check internal /bds/<slug> or /r/<shortCode>
    const slugMatch = pathname.match(/\/bds\/([^/?#]+)/i);
    const shortMatch = pathname.match(/\/r\/([^/?#]+)/i);

    let matchedProperty: any = null;
    if (slugMatch?.[1]) {
      matchedProperty = await this.prisma.property.findUnique({
        where: { slug: decodeURIComponent(slugMatch[1]) },
        include: { assignedAgent: { select: { fullName: true } } },
      });
    } else if (shortMatch?.[1]) {
      const cp = await this.prisma.channelPost.findUnique({
        where: { trackingShortCode: decodeURIComponent(shortMatch[1]) },
        include: {
          property: { include: { assignedAgent: { select: { fullName: true } } } },
        },
      });
      matchedProperty = cp?.property ?? null;
    }

    if (matchedProperty) {
      return {
        matchedPropertyId: matchedProperty.id as string,
        title: input.fallbackTitle || matchedProperty.title,
        description: input.fallbackDescription || matchedProperty.description,
        priceVnd: input.fallbackPriceVnd ?? toSafeNumber(matchedProperty.priceVnd),
        images:
          input.fallbackImages && input.fallbackImages.length > 0
            ? input.fallbackImages
            : (matchedProperty.images as string[]) || [],
        channelCode,
        authorName: matchedProperty.assignedAgent?.fullName || 'Chuyên viên CNBDS',
        postedAt: matchedProperty.createdAt as Date,
        urlPathHint,
      };
    }

    // External URL extraction with strict SSRF protection
    let title = input.fallbackTitle || null;
    let description = input.fallbackDescription || null;
    let priceVnd = input.fallbackPriceVnd ?? null;
    const images: string[] = [...(input.fallbackImages || [])];
    let authorName: string | null = null;
    let postedAt: Date | null = null;

    if (!PRIVATE_IP_OR_HOST_REGEX.test(parsedUrl.hostname) && process.env.NODE_ENV !== 'test') {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(parsedUrl.toString(), {
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (compatible; CNBDS-PostTrace/1.0; +https://bds.lamthutuc.vn)',
            Accept: 'text/html,application/xhtml+xml',
          },
        });
        clearTimeout(timer);

        if (res.ok) {
          const html = (await res.text()).slice(0, 300_000);
          const ogTitle =
            html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
            html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
          const ogDesc =
            html.match(
              /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i,
            )?.[1] ||
            html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1];
          const ogImg = html.match(
            /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
          )?.[1];
          const authorMeta = html.match(
            /<meta[^>]+name=["']author["'][^>]+content=["']([^"']+)["']/i,
          )?.[1];
          const dateMeta = html.match(
            /<meta[^>]+property=["']article:published_time["'][^>]+content=["']([^"']+)["']/i,
          )?.[1];

          if (!title && ogTitle) title = ogTitle.trim();
          if (!description && ogDesc) description = ogDesc.trim();
          if (ogImg && ogImg.startsWith('http') && !images.includes(ogImg)) {
            images.push(ogImg);
          }
          if (authorMeta) authorName = authorMeta.trim();
          if (dateMeta) {
            const dt = new Date(dateMeta);
            if (!Number.isNaN(dt.getTime())) postedAt = dt;
          }
          if (!priceVnd) {
            priceVnd = extractPriceFromVietnameseText(`${title || ''} ${description || ''}`);
          }
        }
      } catch (err) {
        this.logger.warn(`External trace HTML fetch skipped: ${String(err)}`);
      }
    }

    if (!title) {
      title = urlPathHint || parsedUrl.hostname;
    }
    if (!priceVnd) {
      priceVnd = extractPriceFromVietnameseText(`${title} ${description || ''}`);
    }

    return {
      matchedPropertyId: null as string | null,
      title,
      description,
      priceVnd,
      images,
      channelCode,
      authorName: authorName || `Nguồn ngoài (${parsedUrl.hostname})`,
      postedAt,
      urlPathHint,
    };
  }
}
