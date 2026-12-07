import { Injectable } from '@nestjs/common';
import { LeadTier, PropertyStatus, PublishStatus } from '@prisma/client';
import { CHANNEL_LABELS, ChannelCode } from '@propflow/shared';
import { PrismaService } from '../prisma/prisma.service';
import { toSafeNumber } from '../common/utils/bigint.util';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardMetrics(provinceCode = '92') {
    const isAll = provinceCode === 'ALL';
    const propWhere = isAll ? {} : { provinceCode };

    const [properties, channelPosts, customers, demands, recentActivities] = await Promise.all([
      this.prisma.property.findMany({
        where: propWhere,
        include: { ward: { select: { code: true, name: true } } },
      }),
      this.prisma.channelPost.findMany({
        where: isAll ? {} : { property: { provinceCode } },
        include: {
          property: { select: { code: true, title: true, slug: true } },
        },
        orderBy: { verifiedViews: 'desc' },
      }),
      this.prisma.customer.findMany({
        where: isAll ? {} : { demands: { some: { provinceCode } } },
      }),
      this.prisma.customerDemand.findMany({
        where: isAll ? {} : { provinceCode },
      }),
      this.prisma.leadActivity.findMany({
        include: {
          customer: { select: { fullName: true, leadTier: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 12,
      }),
    ]);

    const totalProperties = properties.length;
    const availableProperties = properties.filter(
      (p) => p.status === PropertyStatus.AVAILABLE,
    ).length;
    const soldLeasedProperties = properties.filter(
      (p) => p.status === PropertyStatus.SOLD_LEASED,
    ).length;

    const totalRawViews = channelPosts.reduce((s, p) => s + p.rawViews, 0);
    const totalVerifiedViews = channelPosts.reduce((s, p) => s + p.verifiedViews, 0);
    const totalPhoneClicks = channelPosts.reduce((s, p) => s + p.phoneClicks, 0);
    const botFilterRatioPct =
      totalRawViews > 0
        ? Number((((totalRawViews - totalVerifiedViews) / totalRawViews) * 100).toFixed(1))
        : 0;

    const totalLeads = customers.length;
    const hotLeads = customers.filter((c) => c.leadTier === LeadTier.HOT).length;
    const warmLeads = customers.filter((c) => c.leadTier === LeadTier.WARM).length;
    const coldLeads = customers.filter((c) => c.leadTier === LeadTier.COLD).length;
    const conversionRatePct =
      totalVerifiedViews > 0
        ? Number(((totalLeads / totalVerifiedViews) * 100).toFixed(2))
        : 0;

    const activeChannelPosts = channelPosts.filter(
      (p) => p.publishStatus === PublishStatus.PUBLISHED,
    ).length;

    // Channel comparison
    const channelCodes: ChannelCode[] = [
      ChannelCode.WEBSITE,
      ChannelCode.FACEBOOK_PAGE,
      ChannelCode.ZALO_OA,
      ChannelCode.PORTAL_BDS,
    ];

    const channelPerformance = channelCodes.map((code) => {
      const posts = channelPosts.filter((p) => p.channelCode === code);
      const rawViews = posts.reduce((s, p) => s + p.rawViews, 0);
      const verifiedViews = posts.reduce((s, p) => s + p.verifiedViews, 0);
      const phoneClicks = posts.reduce((s, p) => s + p.phoneClicks, 0);
      const leadCount = posts.reduce((s, p) => s + p.leadCount, 0);
      const ctrPct =
        verifiedViews > 0 ? Number(((phoneClicks / verifiedViews) * 100).toFixed(1)) : 0;

      return {
        channelCode: code,
        channelName: CHANNEL_LABELS[code],
        postsCount: posts.length,
        rawViews,
        verifiedViews,
        phoneClicks,
        leadCount,
        ctrPct,
      };
    });

    // Lead Funnel
    const impressionsBase = Math.max(totalRawViews, 1);
    const leadFunnel = [
      { stage: 'IMPRESSION', label: 'Lượt hiển thị (Raw)', count: totalRawViews, conversionPct: 100 },
      {
        stage: 'VERIFIED_VIEW',
        label: 'Lượt xem thực (>=5s)',
        count: totalVerifiedViews,
        conversionPct: Number(((totalVerifiedViews / impressionsBase) * 100).toFixed(1)),
      },
      {
        stage: 'PHONE_CLICK',
        label: 'Bấm xem SĐT / Zalo',
        count: totalPhoneClicks,
        conversionPct: Number(
          ((totalPhoneClicks / Math.max(totalVerifiedViews, 1)) * 100).toFixed(1),
        ),
      },
      {
        stage: 'LEAD_SUBMIT',
        label: 'Khách để lại thông tin',
        count: totalLeads,
        conversionPct: Number(((totalLeads / Math.max(totalPhoneClicks, 1)) * 100).toFixed(1)),
      },
      {
        stage: 'HOT_LEAD',
        label: 'Khách HOT (>=80đ)',
        count: hotLeads,
        conversionPct: Number(((hotLeads / Math.max(totalLeads, 1)) * 100).toFixed(1)),
      },
    ];

    // Ward Supply-Demand Heatmap
    const wardMap = new Map<
      string,
      { wardCode: string; wardName: string; supplyCount: number; demandCount: number; pricePerM2Sum: number; saleCount: number }
    >();

    for (const p of properties) {
      const existing = wardMap.get(p.wardCode) || {
        wardCode: p.wardCode,
        wardName: p.ward?.name || p.wardCode,
        supplyCount: 0,
        demandCount: 0,
        pricePerM2Sum: 0,
        saleCount: 0,
      };
      existing.supplyCount += 1;
      const area = toSafeNumber(p.areaM2);
      const price = toSafeNumber(p.priceVnd);
      if (p.transactionType === 'SALE' && area > 0) {
        existing.pricePerM2Sum += price / area;
        existing.saleCount += 1;
      }
      wardMap.set(p.wardCode, existing);
    }

    for (const d of demands) {
      for (const wc of d.wardCodes) {
        const existing = wardMap.get(wc);
        if (existing) {
          existing.demandCount += 1;
        }
      }
    }

    const wardHeatmap = Array.from(wardMap.values())
      .map((w) => ({
        wardCode: w.wardCode,
        wardName: w.wardName,
        supplyCount: w.supplyCount,
        demandCount: w.demandCount,
        avgPricePerM2Vnd: w.saleCount > 0 ? Math.round(w.pricePerM2Sum / w.saleCount) : 0,
      }))
      .sort((a, b) => b.supplyCount + b.demandCount - (a.supplyCount + a.demandCount));

    return {
      provinceScope: provinceCode,
      generatedAt: new Date().toISOString(),
      kpis: {
        totalProperties,
        availableProperties,
        soldLeasedProperties,
        totalRawViews,
        totalVerifiedViews,
        botFilterRatioPct,
        totalLeads,
        hotLeads,
        warmLeads,
        coldLeads,
        conversionRatePct,
        activeChannelPosts,
      },
      channelPerformance,
      leadFunnel,
      wardHeatmap,
      topPosts: channelPosts.slice(0, 8).map((p) => ({
        id: p.id,
        propertyId: p.propertyId,
        propertyCode: p.property?.code,
        propertyTitle: p.property?.title,
        propertySlug: p.property?.slug,
        channelCode: p.channelCode,
        externalPostId: p.externalPostId,
        externalUrl: p.externalUrl,
        trackingShortCode: p.trackingShortCode,
        utmParams: p.utmParams,
        publishStatus: p.publishStatus,
        customContent: null,
        exportPackage: p.exportPackage,
        rawViews: p.rawViews,
        verifiedViews: p.verifiedViews,
        phoneClicks: p.phoneClicks,
        leadCount: p.leadCount,
        publishedAt: p.publishedAt?.toISOString() ?? null,
        errorMessage: p.errorMessage,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
      })),
      recentActivities: recentActivities.map((a) => ({
        id: a.id,
        customerId: a.customerId,
        propertyId: a.propertyId,
        channelPostId: a.channelPostId,
        actorType: a.actorType,
        activityType: a.activityType,
        summary: a.summary,
        metadata: a.metadata,
        createdAt: a.createdAt.toISOString(),
        customerName: a.customer?.fullName,
        leadTier: a.customer?.leadTier,
      })),
    };
  }
}
