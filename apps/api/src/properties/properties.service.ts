import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AnalyticsEventType,
  Prisma,
  PropertyStatus as PrismaPropertyStatus,
  PropertyType as PrismaPropertyType,
  TransactionType as PrismaTransactionType,
} from '@prisma/client';
import {
  ALLOWED_PROPERTY_STATUS_TRANSITIONS,
  buildCleanCanonicalUrl,
  buildPropertySlug,
  CreatePropertyInput,
  formatVndPrice,
  PropertyFilterInput,
  PropertyStatus,
  PropertyType,
  RevealPhoneInput,
  TransactionType,
  UpdatePropertyInput,
  UpdatePropertyStatusInput,
} from '@propflow/shared';
import { PrismaService } from '../prisma/prisma.service';
import { toNullableNumber, toSafeNumber } from '../common/utils/bigint.util';
import { buildVisitorHash } from '../common/utils/bot-filter.util';
import {
  ActivityLogsService,
  buildDateRangeFilter,
} from '../activity-logs/activity-logs.service';

@Injectable()
export class PropertiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityLogs?: ActivityLogsService,
  ) {}

  private serializeProperty(prop: any) {
    const channelPosts: Array<{
      rawViews: number;
      verifiedViews: number;
      phoneClicks: number;
      leadCount: number;
    }> = Array.isArray(prop.channelPosts) ? prop.channelPosts : [];

    const metrics = channelPosts.reduce(
      (acc, p) => ({
        rawViews: acc.rawViews + (p.rawViews || 0),
        verifiedViews: acc.verifiedViews + (p.verifiedViews || 0),
        phoneClicks: acc.phoneClicks + (p.phoneClicks || 0),
        leadCount: acc.leadCount + (p.leadCount || 0),
      }),
      { rawViews: 0, verifiedViews: 0, phoneClicks: 0, leadCount: 0 },
    );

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
      metrics,
      ...(Array.isArray(prop.auditLogs)
        ? {
            auditLogs: prop.auditLogs.map((log: any) => ({
              id: log.id,
              propertyId: log.propertyId,
              changedById: log.changedById,
              changedByName: log.changedBy?.fullName ?? null,
              fieldName: log.fieldName,
              oldValue: log.oldValue,
              newValue: log.newValue,
              createdAt:
                log.createdAt instanceof Date ? log.createdAt.toISOString() : log.createdAt,
            })),
          }
        : {}),
    };
  }

  async findAll(filter: PropertyFilterInput) {
    const where: Prisma.PropertyWhereInput = {};

    if (filter.provinceCode && filter.provinceCode !== 'ALL') {
      where.provinceCode = filter.provinceCode;
    } else if (filter.provinceSlug) {
      where.province = { slug: filter.provinceSlug };
    }

    if (filter.wardCode) {
      where.wardCode = filter.wardCode;
    } else if (filter.wardSlug) {
      where.ward = { slug: filter.wardSlug };
    }

    if (filter.transactionType) {
      where.transactionType = filter.transactionType as PrismaTransactionType;
    }

    if (filter.propertyType) {
      where.propertyType = filter.propertyType as PrismaPropertyType;
    }

    if (filter.status) {
      where.status = filter.status as PrismaPropertyStatus;
    } else if (!filter.includeAllStatuses) {
      where.status = {
        in: [
          PrismaPropertyStatus.AVAILABLE,
          PrismaPropertyStatus.RESERVED_DEPOSIT,
          PrismaPropertyStatus.SOLD_LEASED,
        ],
      };
    }

    if (filter.priceMin !== undefined || filter.priceMax !== undefined) {
      where.priceVnd = {
        ...(filter.priceMin !== undefined ? { gte: BigInt(Math.round(filter.priceMin)) } : {}),
        ...(filter.priceMax !== undefined ? { lte: BigInt(Math.round(filter.priceMax)) } : {}),
      };
    }

    if (filter.areaMin !== undefined || filter.areaMax !== undefined) {
      where.areaM2 = {
        ...(filter.areaMin !== undefined ? { gte: filter.areaMin } : {}),
        ...(filter.areaMax !== undefined ? { lte: filter.areaMax } : {}),
      };
    }

    const createdAtRange = buildDateRangeFilter(filter.dateFrom, filter.dateTo);
    if (createdAtRange) {
      where.createdAt = createdAtRange;
    }

    if (filter.search) {
      const q = filter.search.trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { code: { contains: q, mode: 'insensitive' } },
        { addressDetail: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ];
    }

    const orderBy: Prisma.PropertyOrderByWithRelationInput =
      filter.sort === 'price_asc'
        ? { priceVnd: 'asc' }
        : filter.sort === 'price_desc'
          ? { priceVnd: 'desc' }
          : filter.sort === 'area_desc'
            ? { areaM2: 'desc' }
            : { createdAt: 'desc' };

    const skip = (filter.page - 1) * filter.limit;

    const [total, items] = await Promise.all([
      this.prisma.property.count({ where }),
      this.prisma.property.findMany({
        where,
        include: {
          province: { select: { name: true, slug: true } },
          ward: { select: { name: true, slug: true } },
          assignedAgent: { select: { fullName: true } },
          channelPosts: {
            select: { rawViews: true, verifiedViews: true, phoneClicks: true, leadCount: true },
          },
        },
        orderBy,
        skip,
        take: filter.limit,
      }),
    ]);

    return {
      __envelopeMeta: {
        total,
        page: filter.page,
        limit: filter.limit,
        totalPages: Math.ceil(total / filter.limit),
      },
      data: items.map((item) => this.serializeProperty(item)),
    };
  }

  async findBySlug(slug: string) {
    const property = await this.prisma.property.findUnique({
      where: { slug },
      include: {
        province: { select: { name: true, slug: true } },
        ward: { select: { name: true, slug: true } },
        assignedAgent: { select: { fullName: true } },
        channelPosts: {
          select: { rawViews: true, verifiedViews: true, phoneClicks: true, leadCount: true },
        },
      },
    });

    if (
      !property ||
      property.status === PrismaPropertyStatus.DRAFT ||
      property.status === PrismaPropertyStatus.OFF_MARKET
    ) {
      throw new NotFoundException({
        code: 'PROPERTY_NOT_FOUND',
        message: 'Không tìm thấy bất động sản hoặc bất động sản chưa được công khai.',
      });
    }

    const priceNum = toSafeNumber(property.priceVnd);
    const minSimilar = BigInt(Math.max(0, Math.floor(priceNum * 0.85)));
    const maxSimilar = BigInt(Math.ceil(priceNum * 1.15));

    // Fetch up to 6 similar AVAILABLE properties (±15% price, same province)
    let similar = await this.prisma.property.findMany({
      where: {
        id: { not: property.id },
        provinceCode: property.provinceCode,
        transactionType: property.transactionType,
        status: PrismaPropertyStatus.AVAILABLE,
        priceVnd: { gte: minSimilar, lte: maxSimilar },
      },
      include: {
        province: { select: { name: true, slug: true } },
        ward: { select: { name: true, slug: true } },
        assignedAgent: { select: { fullName: true } },
        channelPosts: {
          select: { rawViews: true, verifiedViews: true, phoneClicks: true, leadCount: true },
        },
      },
      orderBy: [{ wardCode: 'asc' }, { createdAt: 'desc' }],
      take: 6,
    });

    if (similar.length < 6) {
      const existingIds = [property.id, ...similar.map((s) => s.id)];
      const fallback = await this.prisma.property.findMany({
        where: {
          id: { notIn: existingIds },
          provinceCode: property.provinceCode,
          status: PrismaPropertyStatus.AVAILABLE,
        },
        include: {
          province: { select: { name: true, slug: true } },
          ward: { select: { name: true, slug: true } },
          assignedAgent: { select: { fullName: true } },
          channelPosts: {
            select: { rawViews: true, verifiedViews: true, phoneClicks: true, leadCount: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 6 - similar.length,
      });
      similar = [...similar, ...fallback];
    }

    const baseUrl = process.env.APP_BASE_URL || 'https://bds.lamthutuc.vn';
    const isSold = property.status === PrismaPropertyStatus.SOLD_LEASED;

    return {
      property: this.serializeProperty(property),
      similarProperties: similar.map((s) => this.serializeProperty(s)),
      seo: {
        canonicalUrl: buildCleanCanonicalUrl(baseUrl, `/bds/${property.slug}`),
        schemaAvailability: isSold
          ? ('https://schema.org/SoldOut' as const)
          : ('https://schema.org/InStock' as const),
        title: `${property.title} | Công Nghệ Bất Động Sản`,
        description: `${property.title} - Giá ${formatVndPrice(priceNum, property.transactionType as TransactionType)} - Diện tích ${toSafeNumber(property.areaM2)}m². ${property.legalStatus || 'Pháp lý minh bạch'}.`,
      },
    };
  }

  async findById(id: string) {
    const property = await this.prisma.property.findUnique({
      where: { id },
      include: {
        province: { select: { name: true, slug: true } },
        ward: { select: { name: true, slug: true } },
        assignedAgent: { select: { fullName: true } },
        channelPosts: {
          select: { rawViews: true, verifiedViews: true, phoneClicks: true, leadCount: true },
        },
        auditLogs: {
          include: { changedBy: { select: { fullName: true } } },
          orderBy: { createdAt: 'desc' },
          take: 30,
        },
      },
    });

    if (!property) {
      throw new NotFoundException({
        code: 'PROPERTY_NOT_FOUND',
        message: `Không tìm thấy bất động sản ID ${id}`,
      });
    }

    return this.serializeProperty(property);
  }

  async create(input: CreatePropertyInput, actorUserId?: string) {
    const slug = buildPropertySlug(input.title, input.code);

    const created = await this.prisma.$transaction(async (tx) => {
      const prop = await tx.property.create({
        data: {
          code: input.code.toUpperCase(),
          title: input.title,
          slug,
          description: input.description,
          transactionType: input.transactionType as PrismaTransactionType,
          propertyType: input.propertyType as PrismaPropertyType,
          priceVnd: BigInt(Math.round(input.priceVnd)),
          areaM2: input.areaM2,
          bedrooms: input.bedrooms ?? null,
          bathrooms: input.bathrooms ?? null,
          floors: input.floors ?? null,
          direction: input.direction ?? null,
          roadWidthM: input.roadWidthM ?? null,
          addressDetail: input.addressDetail ?? null,
          legalStatus: input.legalStatus ?? null,
          status: input.status as PrismaPropertyStatus,
          provinceCode: input.provinceCode,
          wardCode: input.wardCode,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          images: input.images ?? [],
          assignedAgentId: input.assignedAgentId ?? actorUserId ?? null,
        },
        include: {
          province: { select: { name: true, slug: true } },
          ward: { select: { name: true, slug: true } },
          assignedAgent: { select: { fullName: true } },
        },
      });

      await tx.propertyAuditLog.create({
        data: {
          propertyId: prop.id,
          changedById: actorUserId ?? null,
          fieldName: 'status',
          oldValue: null,
          newValue: prop.status,
        },
      });

      await this.syncKnowledgeChunkTx(tx, prop);
      return prop;
    });

    await this.activityLogs?.record({
      userId: actorUserId ?? null,
      action: 'PROPERTY_CREATE',
      module: 'INVENTORY',
      targetId: created.id,
      targetLabel: `${created.code} - ${created.title}`,
    });

    return this.serializeProperty(created);
  }

  async update(id: string, input: UpdatePropertyInput, actorUserId?: string) {
    const existing = await this.prisma.property.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: 'PROPERTY_NOT_FOUND',
        message: `Không tìm thấy bất động sản ID ${id}`,
      });
    }

    if (input.status && input.status !== existing.status) {
      this.assertValidTransition(existing.status as PropertyStatus, input.status);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const prop = await tx.property.update({
        where: { id },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.transactionType !== undefined
            ? { transactionType: input.transactionType as PrismaTransactionType }
            : {}),
          ...(input.propertyType !== undefined
            ? { propertyType: input.propertyType as PrismaPropertyType }
            : {}),
          ...(input.priceVnd !== undefined
            ? { priceVnd: BigInt(Math.round(input.priceVnd)) }
            : {}),
          ...(input.areaM2 !== undefined ? { areaM2: input.areaM2 } : {}),
          ...(input.bedrooms !== undefined ? { bedrooms: input.bedrooms } : {}),
          ...(input.bathrooms !== undefined ? { bathrooms: input.bathrooms } : {}),
          ...(input.floors !== undefined ? { floors: input.floors } : {}),
          ...(input.direction !== undefined ? { direction: input.direction } : {}),
          ...(input.roadWidthM !== undefined ? { roadWidthM: input.roadWidthM } : {}),
          ...(input.addressDetail !== undefined ? { addressDetail: input.addressDetail } : {}),
          ...(input.legalStatus !== undefined ? { legalStatus: input.legalStatus } : {}),
          ...(input.status !== undefined ? { status: input.status as PrismaPropertyStatus } : {}),
          ...(input.provinceCode !== undefined ? { provinceCode: input.provinceCode } : {}),
          ...(input.wardCode !== undefined ? { wardCode: input.wardCode } : {}),
          ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
          ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
          ...(input.images !== undefined ? { images: input.images } : {}),
          ...(input.assignedAgentId !== undefined
            ? { assignedAgentId: input.assignedAgentId }
            : {}),
        },
        include: {
          province: { select: { name: true, slug: true } },
          ward: { select: { name: true, slug: true } },
          assignedAgent: { select: { fullName: true } },
        },
      });

      const auditEntries: Prisma.PropertyAuditLogCreateManyInput[] = [];
      if (input.status !== undefined && input.status !== existing.status) {
        auditEntries.push({
          propertyId: prop.id,
          changedById: actorUserId ?? null,
          fieldName: 'status',
          oldValue: existing.status,
          newValue: input.status,
        });
      }
      if (input.priceVnd !== undefined && BigInt(Math.round(input.priceVnd)) !== existing.priceVnd) {
        auditEntries.push({
          propertyId: prop.id,
          changedById: actorUserId ?? null,
          fieldName: 'priceVnd',
          oldValue: existing.priceVnd.toString(),
          newValue: BigInt(Math.round(input.priceVnd)).toString(),
        });
      }
      if (input.legalStatus !== undefined && input.legalStatus !== existing.legalStatus) {
        auditEntries.push({
          propertyId: prop.id,
          changedById: actorUserId ?? null,
          fieldName: 'legalStatus',
          oldValue: existing.legalStatus ?? null,
          newValue: input.legalStatus ?? null,
        });
      }

      if (auditEntries.length > 0) {
        await tx.propertyAuditLog.createMany({ data: auditEntries });
      }

      // Immediately sync RAG cnbds_knowledge_chunks when price/status/details change
      await this.syncKnowledgeChunkTx(tx, prop);
      return prop;
    });

    await this.activityLogs?.record({
      userId: actorUserId ?? null,
      action: 'PROPERTY_UPDATE',
      module: 'INVENTORY',
      targetId: updated.id,
      targetLabel: `${updated.code} - ${updated.title}`,
    });

    return this.serializeProperty(updated);
  }

  async updateStatus(id: string, input: UpdatePropertyStatusInput, actorUserId?: string) {
    const existing = await this.prisma.property.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: 'PROPERTY_NOT_FOUND',
        message: `Không tìm thấy bất động sản ID ${id}`,
      });
    }

    if (existing.status === input.status) {
      return this.findById(id);
    }

    this.assertValidTransition(existing.status as PropertyStatus, input.status);

    const updated = await this.prisma.$transaction(async (tx) => {
      const prop = await tx.property.update({
        where: { id },
        data: { status: input.status as PrismaPropertyStatus },
        include: {
          province: { select: { name: true, slug: true } },
          ward: { select: { name: true, slug: true } },
          assignedAgent: { select: { fullName: true } },
        },
      });

      await tx.propertyAuditLog.create({
        data: {
          propertyId: prop.id,
          changedById: actorUserId ?? null,
          fieldName: 'status',
          oldValue: existing.status,
          newValue: input.reason ? `${input.status} (${input.reason})` : input.status,
        },
      });

      await this.syncKnowledgeChunkTx(tx, prop);
      return prop;
    });

    await this.activityLogs?.record({
      userId: actorUserId ?? null,
      action: 'PROPERTY_STATUS_CHANGE',
      module: 'INVENTORY',
      targetId: updated.id,
      targetLabel: `${updated.code}: ${existing.status} -> ${input.status}`,
    });

    return this.serializeProperty(updated);
  }

  async revealPhone(
    propertyId: string,
    input: RevealPhoneInput,
    ip: string,
    userAgent: string,
  ) {
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
      include: {
        assignedAgent: { select: { fullName: true, phone: true } },
      },
    });

    if (!property) {
      throw new NotFoundException({
        code: 'PROPERTY_NOT_FOUND',
        message: 'Không tìm thấy bất động sản.',
      });
    }

    let channelPostId = input.channelPostId ?? null;
    if (!channelPostId && input.trackingShortCode) {
      const post = await this.prisma.channelPost.findUnique({
        where: { trackingShortCode: input.trackingShortCode },
      });
      channelPostId = post?.id ?? null;
    }

    const visitorHash = buildVisitorHash(ip, userAgent);

    await this.prisma.$transaction(async (tx) => {
      await tx.postAnalyticsEvent.create({
        data: {
          propertyId: property.id,
          channelPostId,
          eventType: AnalyticsEventType.PHONE_CLICK,
          visitorHash,
          utmSource: input.utmSource ?? 'website',
          dwellTimeMs: null,
        },
      });

      if (channelPostId) {
        await tx.channelPost.update({
          where: { id: channelPostId },
          data: { phoneClicks: { increment: 1 } },
        });
      }
    });

    const phone = property.assignedAgent?.phone || '0907888999';
    return {
      propertyId: property.id,
      agentName: property.assignedAgent?.fullName || 'Chuyên viên Công Nghệ BĐS Cần Thơ',
      phone,
      zaloUrl: `https://zalo.me/${phone}`,
    };
  }

  private assertValidTransition(from: PropertyStatus, to: PropertyStatus) {
    const allowed = ALLOWED_PROPERTY_STATUS_TRANSITIONS[from] || [];
    if (!allowed.includes(to)) {
      throw new BadRequestException({
        code: 'INVALID_STATUS_TRANSITION',
        message: `Không thể chuyển trạng thái từ ${from} sang ${to}.`,
      });
    }
  }

  private async syncKnowledgeChunkTx(tx: Prisma.TransactionClient, prop: any) {
    const content = [
      `Mã BĐS: ${prop.code} | Tiêu đề: ${prop.title}`,
      `Trạng thái hiện tại: ${prop.status} | Pháp lý: ${prop.legalStatus ?? 'Chưa cập nhật'}`,
      `Giá: ${Number(prop.priceVnd).toLocaleString('vi-VN')} VNĐ | Diện tích: ${prop.areaM2} m2`,
      `Địa chỉ: ${prop.addressDetail ?? 'TP. Cần Thơ'}`,
      `Mô tả: ${prop.description}`,
    ].join('\n');

    const metadata = {
      code: prop.code,
      status: prop.status,
      priceVnd: Number(prop.priceVnd),
      provinceCode: prop.provinceCode,
      wardCode: prop.wardCode,
      legalStatus: prop.legalStatus ?? null,
      propertyType: prop.propertyType,
      transactionType: prop.transactionType,
      syncedAt: new Date().toISOString(),
    };

    const existingChunk = await tx.knowledgeChunk.findFirst({
      where: { propertyId: prop.id, docType: 'PROPERTY_SPEC' },
    });

    if (existingChunk) {
      await tx.knowledgeChunk.update({
        where: { id: existingChunk.id },
        data: { content, metadata },
      });
    } else {
      await tx.knowledgeChunk.create({
        data: {
          propertyId: prop.id,
          docType: 'PROPERTY_SPEC',
          content,
          metadata,
        },
      });
    }
  }
}
