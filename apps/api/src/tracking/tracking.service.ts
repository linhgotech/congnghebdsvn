import { Injectable, NotFoundException } from '@nestjs/common';
import { AnalyticsEventType as PrismaAnalyticsEventType } from '@prisma/client';
import {
  AnalyticsEventType,
  MIN_VERIFIED_VIEW_DWELL_MS,
  TrackEventInput,
} from '@propflow/shared';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { buildVisitorHash, isBotUserAgent } from '../common/utils/bot-filter.util';

const DEDUP_TTL_SECONDS = 30 * 60;

@Injectable()
export class TrackingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async trackEvent(input: TrackEventInput, ip: string, userAgent: string) {
    const isBot = isBotUserAgent(userAgent);
    const visitorHash = buildVisitorHash(ip, userAgent, input.visitorId);

    let channelPostId = input.channelPostId ?? null;
    if (!channelPostId && input.trackingShortCode) {
      const post = await this.prisma.channelPost.findUnique({
        where: { trackingShortCode: input.trackingShortCode },
      });
      channelPostId = post?.id ?? null;
    }

    const dedupTarget = channelPostId || input.propertyId;

    if (input.eventType === AnalyticsEventType.VERIFIED_VIEW) {
      if (isBot) {
        if (channelPostId) {
          await this.prisma.channelPost.update({
            where: { id: channelPostId },
            data: { rawViews: { increment: 1 } },
          });
        }
        return {
          counted: false,
          verifiedViewCounted: false,
          rawViewCounted: Boolean(channelPostId),
          reason: 'BOT_USER_AGENT_FILTERED',
          visitorHash,
        };
      }

      const dwellMs = input.dwellTimeMs ?? 0;
      if (dwellMs < MIN_VERIFIED_VIEW_DWELL_MS) {
        return {
          counted: false,
          verifiedViewCounted: false,
          rawViewCounted: false,
          reason: 'INSUFFICIENT_DWELL_TIME',
          minRequiredMs: MIN_VERIFIED_VIEW_DWELL_MS,
          visitorHash,
        };
      }

      const dedupKey = `track:dedup:${dedupTarget}:VERIFIED_VIEW:${visitorHash}`;
      const isUniqueSession = await this.redis.setNxWithTtl(dedupKey, '1', DEDUP_TTL_SECONDS);
      if (!isUniqueSession) {
        if (channelPostId) {
          await this.prisma.channelPost.update({
            where: { id: channelPostId },
            data: { rawViews: { increment: 1 } },
          });
        }
        return {
          counted: false,
          verifiedViewCounted: false,
          rawViewCounted: Boolean(channelPostId),
          reason: 'DUPLICATE_SESSION_VIEW',
          visitorHash,
        };
      }

      await this.prisma.$transaction(async (tx) => {
        await tx.postAnalyticsEvent.create({
          data: {
            propertyId: input.propertyId,
            channelPostId,
            eventType: PrismaAnalyticsEventType.VERIFIED_VIEW,
            visitorHash,
            utmSource: input.utmSource ?? 'direct',
            dwellTimeMs: dwellMs,
          },
        });

        if (channelPostId) {
          await tx.channelPost.update({
            where: { id: channelPostId },
            data: {
              rawViews: { increment: 1 },
              verifiedViews: { increment: 1 },
            },
          });
        }
      });

      return {
        counted: true,
        verifiedViewCounted: true,
        rawViewCounted: Boolean(channelPostId),
        visitorHash,
      };
    }

    // Other events: IMPRESSION, PHONE_CLICK, ZALO_CLICK, LEAD_SUBMIT
    await this.prisma.$transaction(async (tx) => {
      await tx.postAnalyticsEvent.create({
        data: {
          propertyId: input.propertyId,
          channelPostId,
          eventType: input.eventType as PrismaAnalyticsEventType,
          visitorHash,
          utmSource: input.utmSource ?? 'direct',
          dwellTimeMs: input.dwellTimeMs ?? 0,
        },
      });

      if (channelPostId) {
        if (input.eventType === AnalyticsEventType.IMPRESSION) {
          await tx.channelPost.update({
            where: { id: channelPostId },
            data: { rawViews: { increment: 1 } },
          });
        } else if (
          input.eventType === AnalyticsEventType.PHONE_CLICK ||
          input.eventType === AnalyticsEventType.ZALO_CLICK
        ) {
          await tx.channelPost.update({
            where: { id: channelPostId },
            data: { phoneClicks: { increment: 1 } },
          });
        } else if (input.eventType === AnalyticsEventType.LEAD_SUBMIT) {
          await tx.channelPost.update({
            where: { id: channelPostId },
            data: { leadCount: { increment: 1 } },
          });
        }
      }
    });

    return {
      counted: true,
      verifiedViewCounted: false,
      eventType: input.eventType,
      isBot,
      visitorHash,
    };
  }

  async resolveShortRedirect(shortCode: string): Promise<string> {
    const post = await this.prisma.channelPost.findUnique({
      where: { trackingShortCode: shortCode },
      include: { property: { select: { slug: true } } },
    });

    if (!post || !post.property) {
      throw new NotFoundException({
        code: 'SHORT_LINK_NOT_FOUND',
        message: 'Liên kết rút gọn không tồn tại.',
      });
    }

    const baseUrl = (process.env.APP_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
    const utm = (post.utmParams as Record<string, string>) || {};
    const params = new URLSearchParams({
      utm_source: utm.utm_source || post.channelCode.toLowerCase(),
      utm_medium: utm.utm_medium || 'syndication',
      utm_campaign: utm.utm_campaign || 'propflow',
      utm_content: post.trackingShortCode,
      tc: post.trackingShortCode,
    });

    return `${baseUrl}/bds/${post.property.slug}?${params.toString()}`;
  }
}
