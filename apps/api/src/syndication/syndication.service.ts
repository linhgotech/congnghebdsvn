import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Prisma, PropertyStatus as PrismaPropertyStatus, PublishStatus as PrismaPublishStatus } from '@prisma/client';
import {
  BatchPublishInput,
  ChannelCode,
  PropertyDto,
  PropertyStatus,
  PropertyType,
  PublishStatus,
  SYNDICATION_RETRY_DELAYS_MS,
  TransactionType,
} from '@propflow/shared';
import { PrismaService } from '../prisma/prisma.service';
import { buildDateRangeFilter } from '../activity-logs/activity-logs.service';
import {
  decryptAes256Gcm,
  encryptAes256Gcm,
  generateTrackingShortCode,
} from '../common/utils/crypto.util';
import { toNullableNumber, toSafeNumber } from '../common/utils/bigint.util';
import { AiContentGeneratorService } from './ai-content.service';
import { IChannelAdapter } from './adapters/channel-adapter.interface';
import { WebsiteChannelAdapter } from './adapters/website.adapter';
import { FacebookPageChannelAdapter } from './adapters/facebook.adapter';
import { ZaloOaChannelAdapter } from './adapters/zalo.adapter';
import { PortalBdsChannelAdapter } from './adapters/portal.adapter';

export const SYNDICATION_QUEUE_NAME = 'syndication-publish';

export interface SyndicationJobPayload {
  channelPostId: string;
}

@Injectable()
export class SyndicationService {
  private readonly logger = new Logger(SyndicationService.name);
  private readonly adapters: Map<ChannelCode, IChannelAdapter>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiContentGenerator: AiContentGeneratorService,
    websiteAdapter: WebsiteChannelAdapter,
    facebookAdapter: FacebookPageChannelAdapter,
    zaloAdapter: ZaloOaChannelAdapter,
    portalAdapter: PortalBdsChannelAdapter,
    @Optional()
    @InjectQueue(SYNDICATION_QUEUE_NAME)
    private readonly syndicationQueue?: Queue<SyndicationJobPayload>,
  ) {
    this.adapters = new Map<ChannelCode, IChannelAdapter>([
      [ChannelCode.WEBSITE, websiteAdapter],
      [ChannelCode.FACEBOOK_PAGE, facebookAdapter],
      [ChannelCode.ZALO_OA, zaloAdapter],
      [ChannelCode.PORTAL_BDS, portalAdapter],
    ]);
  }

  private toPropertyDto(prop: any): PropertyDto {
    return {
      id: prop.id,
      code: prop.code,
      title: prop.title,
      slug: prop.slug,
      description: prop.description,
      transactionType: prop.transactionType as TransactionType,
      propertyType: prop.propertyType as PropertyType,
      priceVnd: toSafeNumber(prop.priceVnd),
      areaM2: toSafeNumber(prop.areaM2),
      bedrooms: prop.bedrooms ?? null,
      bathrooms: prop.bathrooms ?? null,
      floors: prop.floors ?? null,
      direction: prop.direction ?? null,
      roadWidthM: toNullableNumber(prop.roadWidthM),
      addressDetail: prop.addressDetail ?? null,
      legalStatus: prop.legalStatus ?? null,
      status: prop.status as PropertyStatus,
      provinceCode: prop.provinceCode,
      provinceName: prop.province?.name,
      provinceSlug: prop.province?.slug,
      wardCode: prop.wardCode,
      wardName: prop.ward?.name,
      wardSlug: prop.ward?.slug,
      latitude: prop.latitude ?? null,
      longitude: prop.longitude ?? null,
      images: prop.images ?? [],
      assignedAgentId: prop.assignedAgentId ?? null,
      assignedAgentName: prop.assignedAgent?.fullName ?? null,
      createdAt: prop.createdAt instanceof Date ? prop.createdAt.toISOString() : prop.createdAt,
      updatedAt: prop.updatedAt instanceof Date ? prop.updatedAt.toISOString() : prop.updatedAt,
    };
  }

  async generateAiContentForProperty(propertyId: string) {
    const prop = await this.prisma.property.findUnique({
      where: { id: propertyId },
      include: {
        province: { select: { name: true, slug: true } },
        ward: { select: { name: true, slug: true } },
      },
    });
    if (!prop) {
      throw new NotFoundException({
        code: 'PROPERTY_NOT_FOUND',
        message: 'Không tìm thấy bất động sản để sinh nội dung AI.',
      });
    }
    return this.aiContentGenerator.generateFourVariants(this.toPropertyDto(prop));
  }

  async batchPublish(input: BatchPublishInput) {
    const uniquePropertyIds = Array.from(new Set(input.propertyIds));
    const uniqueChannelCodes = Array.from(new Set(input.channelCodes));

    const properties = await this.prisma.property.findMany({
      where: { id: { in: uniquePropertyIds } },
      include: {
        province: { select: { name: true, slug: true } },
        ward: { select: { name: true, slug: true } },
      },
    });

    if (properties.length !== uniquePropertyIds.length) {
      const foundIds = new Set(properties.map((p) => p.id));
      const missingIds = uniquePropertyIds.filter((id) => !foundIds.has(id));
      throw new UnprocessableEntityException({
        code: 'PROPERTIES_NOT_FOUND',
        message: 'Một số bất động sản trong lô đăng tin không tồn tại.',
        details: { missingIds },
      });
    }

    // HARD BUSINESS RULE (Agent 2): Reject with HTTP 422 if ANY property is not AVAILABLE or lacks legalStatus
    const violations = properties
      .map((p) => {
        const reasons: string[] = [];
        if (p.status !== PrismaPropertyStatus.AVAILABLE) {
          reasons.push(`Trạng thái hiện tại là ${p.status} (yêu cầu AVAILABLE)`);
        }
        if (!p.legalStatus || p.legalStatus.trim().length === 0) {
          reasons.push('Thiếu thông tin pháp lý (legalStatus)');
        }
        return reasons.length > 0 ? { id: p.id, code: p.code, reasons } : null;
      })
      .filter((v): v is NonNullable<typeof v> => v !== null);

    if (violations.length > 0) {
      throw new UnprocessableEntityException({
        code: 'PROPERTY_NOT_ELIGIBLE_FOR_PUBLISH',
        message:
          'Từ chối đưa vào hàng đợi đăng tin: chỉ cho phép đăng BĐS ở trạng thái AVAILABLE và có đầy đủ pháp lý.',
        details: { violations },
      });
    }

    // Ensure channels exist
    const channels = await this.prisma.distributionChannel.findMany({
      where: { code: { in: uniqueChannelCodes }, isActive: true },
    });
    if (channels.length !== uniqueChannelCodes.length) {
      throw new BadRequestException({
        code: 'INVALID_CHANNEL',
        message: 'Một hoặc nhiều kênh phân phối không tồn tại hoặc đang tạm tắt.',
      });
    }

    const campaign = input.campaignName?.trim() || `batch_${new Date().toISOString().slice(0, 10)}`;
    const createdPosts: any[] = [];

    // Generate N * M ChannelPost records with unique trackingShortCode & UTM parameters
    for (const prop of properties) {
      const dto = this.toPropertyDto(prop);
      const variants = this.aiContentGenerator.buildDeterministicVariants(dto);

      for (const channelCode of uniqueChannelCodes) {
        const trackingShortCode = generateTrackingShortCode('PF');
        const utmParams = {
          utm_source: channelCode.toLowerCase(),
          utm_medium: 'syndication',
          utm_campaign: campaign,
          utm_content: trackingShortCode,
        };

        const defaultContent =
          channelCode === ChannelCode.WEBSITE
            ? variants.websiteSeo
            : channelCode === ChannelCode.FACEBOOK_PAGE
              ? variants.facebookPost
              : channelCode === ChannelCode.ZALO_OA
                ? variants.zaloOa
                : variants.portalBds;

        const customContent =
          input.customContentMap?.[`${prop.id}:${channelCode}`] ||
          input.customContentMap?.[channelCode] ||
          defaultContent;

        const post = await this.prisma.channelPost.create({
          data: {
            propertyId: prop.id,
            channelCode,
            trackingShortCode,
            utmParams,
            publishStatus: PrismaPublishStatus.QUEUED,
            customContent,
          },
        });

        createdPosts.push(post);
      }
    }

    // Enqueue N * M independent BullMQ jobs with custom exponential backoff (10s, 30s, 90s)
    const enqueuedJobIds: string[] = [];
    for (const post of createdPosts) {
      const jobId = await this.enqueuePublishJob(post.id);
      enqueuedJobIds.push(jobId);
    }

    return {
      totalProperties: properties.length,
      totalChannels: uniqueChannelCodes.length,
      totalJobs: createdPosts.length,
      jobsQueued: enqueuedJobIds.length,
      posts: createdPosts.map((p) => ({
        id: p.id,
        propertyId: p.propertyId,
        channelCode: p.channelCode,
        trackingShortCode: p.trackingShortCode,
        utmParams: p.utmParams,
        publishStatus: p.publishStatus,
      })),
    };
  }

  async enqueuePublishJob(channelPostId: string): Promise<string> {
    if (this.syndicationQueue) {
      try {
        const job = await this.syndicationQueue.add(
          'publish-channel-post',
          { channelPostId },
          {
            jobId: `synd_${channelPostId}_${Date.now()}`,
            attempts: SYNDICATION_RETRY_DELAYS_MS.length,
            backoff: { type: 'propflow-exp' },
            removeOnComplete: 500,
            removeOnFail: 500,
          },
        );
        return String(job.id ?? channelPostId);
      } catch (err) {
        this.logger.warn(
          `BullMQ Redis unavailable — processing job ${channelPostId} inline fallback: ${String(err)}`,
        );
      }
    }

    // Graceful inline async fallback when Redis isn't connected in local preview
    if (process.env.NODE_ENV !== 'test') {
      setImmediate(() => {
        this.executeChannelPostPublish(channelPostId).catch((e) =>
          this.logger.error(`Inline publish error for ${channelPostId}: ${String(e)}`),
        );
      });
    }
    return `inline_${channelPostId}`;
  }

  async executeChannelPostPublish(channelPostId: string) {
    const post = await this.prisma.channelPost.findUnique({
      where: { id: channelPostId },
      include: {
        property: {
          include: {
            province: { select: { name: true, slug: true } },
            ward: { select: { name: true, slug: true } },
          },
        },
        channel: true,
      },
    });

    if (!post) {
      this.logger.warn(`ChannelPost ${channelPostId} not found during worker execution`);
      return null;
    }

    await this.prisma.channelPost.update({
      where: { id: post.id },
      data: { publishStatus: PrismaPublishStatus.PUBLISHING, errorMessage: null },
    });

    const adapter = this.adapters.get(post.channelCode as ChannelCode);
    if (!adapter) {
      return this.prisma.channelPost.update({
        where: { id: post.id },
        data: {
          publishStatus: PrismaPublishStatus.FAILED_RETRYABLE,
          errorMessage: `Không tìm thấy Channel Adapter cho kênh ${post.channelCode}`,
        },
      });
    }

    let decryptedConfig: Record<string, unknown> = {};
    if (post.channel.authConfigEncrypted) {
      try {
        decryptedConfig = JSON.parse(decryptAes256Gcm(post.channel.authConfigEncrypted));
      } catch {
        decryptedConfig = {};
      }
    }

    const baseUrl = (process.env.APP_BASE_URL || 'https://propflow.vn').replace(/\/+$/, '');
    const trackingUrl = `${baseUrl}/r/${post.trackingShortCode}`;
    const propertyDto = this.toPropertyDto(post.property);

    try {
      const result = await adapter.publish({
        channelPostId: post.id,
        property: propertyDto,
        channelCode: post.channelCode as ChannelCode,
        trackingShortCode: post.trackingShortCode,
        trackingUrl,
        utmParams: (post.utmParams as Record<string, string>) || {},
        content: post.customContent || propertyDto.description,
        decryptedConfig,
      });

      if (result.success) {
        return this.prisma.channelPost.update({
          where: { id: post.id },
          data: {
            publishStatus: PrismaPublishStatus.PUBLISHED,
            externalPostId: result.externalPostId ?? null,
            externalUrl: result.externalUrl ?? trackingUrl,
            exportPackage: result.exportPackage as unknown as Prisma.InputJsonValue,
            publishedAt: new Date(),
            errorMessage: null,
          },
        });
      }

      const updatedFailed = await this.prisma.channelPost.update({
        where: { id: post.id },
        data: {
          publishStatus: PrismaPublishStatus.FAILED_RETRYABLE,
          exportPackage: result.exportPackage as unknown as Prisma.InputJsonValue,
          errorMessage: result.errorMessage || 'Đăng tin thất bại, có thể thử lại 1-click.',
        },
      });
      throw new Error(updatedFailed.errorMessage || 'Publish failed');
    } catch (err) {
      await this.prisma.channelPost.update({
        where: { id: post.id },
        data: {
          publishStatus: PrismaPublishStatus.FAILED_RETRYABLE,
          errorMessage: err instanceof Error ? err.message : String(err),
        },
      });
      throw err;
    }
  }

  async retryPost(postId: string) {
    const post = await this.prisma.channelPost.findUnique({ where: { id: postId } });
    if (!post) {
      throw new NotFoundException({
        code: 'CHANNEL_POST_NOT_FOUND',
        message: 'Không tìm thấy bài đăng cần thử lại.',
      });
    }

    await this.prisma.channelPost.update({
      where: { id: postId },
      data: {
        publishStatus: PrismaPublishStatus.QUEUED,
        errorMessage: null,
      },
    });

    const jobId = await this.enqueuePublishJob(postId);
    return { postId, jobId, status: PublishStatus.QUEUED };
  }

  async listPosts(filters: {
    channelCode?: string;
    publishStatus?: string;
    propertyId?: string;
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 10));
    const createdAt = buildDateRangeFilter(filters.dateFrom, filters.dateTo);

    const where: Prisma.ChannelPostWhereInput = {
      ...(filters.channelCode && filters.channelCode !== 'ALL'
        ? { channelCode: filters.channelCode }
        : {}),
      ...(filters.publishStatus && filters.publishStatus !== 'ALL'
        ? { publishStatus: filters.publishStatus as PrismaPublishStatus }
        : {}),
      ...(filters.propertyId ? { propertyId: filters.propertyId } : {}),
      ...(createdAt ? { createdAt } : {}),
      ...(filters.search
        ? {
            OR: [
              { trackingShortCode: { contains: filters.search.trim(), mode: 'insensitive' } },
              {
                property: {
                  title: { contains: filters.search.trim(), mode: 'insensitive' },
                },
              },
              {
                property: {
                  code: { contains: filters.search.trim(), mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };

    const [total, posts] = await Promise.all([
      this.prisma.channelPost.count({ where }),
      this.prisma.channelPost.findMany({
        where,
        include: {
          property: { select: { code: true, title: true, slug: true, status: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      __envelopeMeta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      data: posts.map((p) => ({
        id: p.id,
        propertyId: p.propertyId,
        propertyCode: p.property?.code,
        propertyTitle: p.property?.title,
        propertySlug: p.property?.slug,
        channelCode: p.channelCode as ChannelCode,
        externalPostId: p.externalPostId,
        externalUrl: p.externalUrl,
        trackingShortCode: p.trackingShortCode,
        utmParams: p.utmParams,
        publishStatus: p.publishStatus as PublishStatus,
        customContent: p.customContent,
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
    };
  }

  async listChannels() {
    const channels = await this.prisma.distributionChannel.findMany({
      orderBy: { code: 'asc' },
    });
    return channels.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      isActive: c.isActive,
      hasEncryptedCredentials: Boolean(c.authConfigEncrypted),
      updatedAt: c.updatedAt.toISOString(),
    }));
  }

  async updateChannelConfig(code: string, payload: { isActive?: boolean; config?: Record<string, unknown> }) {
    const existing = await this.prisma.distributionChannel.findUnique({ where: { code } });
    if (!existing) {
      throw new NotFoundException({
        code: 'CHANNEL_NOT_FOUND',
        message: `Không tìm thấy kênh phân phối ${code}`,
      });
    }

    return this.prisma.distributionChannel.update({
      where: { code },
      data: {
        ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}),
        ...(payload.config
          ? { authConfigEncrypted: encryptAes256Gcm(JSON.stringify(payload.config)) }
          : {}),
      },
      select: { id: true, code: true, name: true, isActive: true, updatedAt: true },
    });
  }
}
