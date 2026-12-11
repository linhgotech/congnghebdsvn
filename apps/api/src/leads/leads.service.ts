import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  ActorType as PrismaActorType,
  AnalyticsEventType,
  DemandHorizon as PrismaDemandHorizon,
  DemandStatus as PrismaDemandStatus,
  LeadTier as PrismaLeadTier,
  Prisma,
  PropertyStatus as PrismaPropertyStatus,
} from '@prisma/client';
import {
  calculateLeadScore,
  CaptureLeadInput,
  CreateCustomerDemandInput,
  DemandHorizon,
  DemandStatus,
  FUTURE_REMINDER_LEAD_DAYS,
  LeadTier,
  UpdateCustomerDemandInput,
} from '@propflow/shared';
import { PrismaService } from '../prisma/prisma.service';
import { toNullableNumber, toSafeNumber } from '../common/utils/bigint.util';
import { buildDateRangeFilter } from '../activity-logs/activity-logs.service';

@Injectable()
export class LeadsService {
  private readonly logger = new Logger(LeadsService.name);

  constructor(private readonly prisma: PrismaService) {}

  private serializeDemand(d: any) {
    return {
      id: d.id,
      customerId: d.customerId,
      horizon: d.horizon as DemandHorizon,
      status: d.status as DemandStatus,
      provinceCode: d.provinceCode,
      wardCodes: d.wardCodes ?? [],
      propertyTypes: d.propertyTypes ?? [],
      budgetMin: toNullableNumber(d.budgetMin),
      budgetMax: toNullableNumber(d.budgetMax),
      targetDate: d.targetDate instanceof Date ? d.targetDate.toISOString() : d.targetDate ?? null,
      notes: d.notes ?? null,
      createdAt: d.createdAt instanceof Date ? d.createdAt.toISOString() : d.createdAt,
      updatedAt: d.updatedAt instanceof Date ? d.updatedAt.toISOString() : d.updatedAt,
    };
  }

  private serializeActivity(a: any) {
    return {
      id: a.id,
      customerId: a.customerId,
      propertyId: a.propertyId ?? null,
      channelPostId: a.channelPostId ?? null,
      actorType: a.actorType,
      activityType: a.activityType,
      summary: a.summary,
      metadata: (a.metadata as Record<string, unknown>) ?? null,
      createdAt: a.createdAt instanceof Date ? a.createdAt.toISOString() : a.createdAt,
    };
  }

  private serializeCustomer360(customer: any, matchedProperties?: any[]) {
    const demands = Array.isArray(customer.demands)
      ? customer.demands.map((d: any) => this.serializeDemand(d))
      : [];

    return {
      id: customer.id,
      phone: customer.phone,
      fullName: customer.fullName,
      email: customer.email ?? null,
      zaloId: customer.zaloId ?? null,
      leadScore: customer.leadScore,
      leadTier: customer.leadTier as LeadTier,
      sourceChannel: customer.sourceChannel ?? null,
      assignedAgentId: customer.assignedAgentId ?? null,
      assignedAgentName: customer.assignedAgent?.fullName ?? null,
      createdAt:
        customer.createdAt instanceof Date ? customer.createdAt.toISOString() : customer.createdAt,
      updatedAt:
        customer.updatedAt instanceof Date ? customer.updatedAt.toISOString() : customer.updatedAt,
      demands: {
        PAST: demands.filter((d: any) => d.horizon === DemandHorizon.PAST),
        PRESENT: demands.filter((d: any) => d.horizon === DemandHorizon.PRESENT),
        FUTURE: demands.filter((d: any) => d.horizon === DemandHorizon.FUTURE),
      },
      activities: Array.isArray(customer.activities)
        ? customer.activities.map((a: any) => this.serializeActivity(a))
        : [],
      ...(matchedProperties ? { matchedProperties } : {}),
    };
  }

  async captureLead(
    input: CaptureLeadInput,
    actorType: PrismaActorType = PrismaActorType.SYSTEM,
  ) {
    const normalizedPhone = input.phone.trim();

    let targetPropertyPrice: number | null = null;
    let targetWardCode: string | null = null;
    let targetPropertyType: string | null = null;
    let targetProvinceCode = input.provinceCode || '92';

    if (input.propertyId) {
      const prop = await this.prisma.property.findUnique({ where: { id: input.propertyId } });
      if (prop) {
        targetPropertyPrice = toSafeNumber(prop.priceVnd);
        targetWardCode = prop.wardCode;
        targetPropertyType = prop.propertyType;
        targetProvinceCode = prop.provinceCode;
      }
    }

    let channelPostId = input.channelPostId ?? null;
    if (!channelPostId && input.trackingShortCode) {
      const post = await this.prisma.channelPost.findUnique({
        where: { trackingShortCode: input.trackingShortCode },
      });
      channelPostId = post?.id ?? null;
    }

    const scoreResult = calculateLeadScore({
      phone: normalizedPhone,
      horizon: input.horizon,
      requestedViewingOrLegal: input.requestedViewingOrLegal,
      budgetMaxVnd: input.budgetMax ?? null,
      targetPropertyPriceVnd: targetPropertyPrice,
      deepEngagement: input.deepEngagement,
      futureMonthsAhead: input.futureMonthsAhead ?? null,
    });

    const computedTargetDate = input.targetDate
      ? new Date(input.targetDate)
      : input.horizon === DemandHorizon.FUTURE
        ? new Date(Date.now() + (input.futureMonthsAhead ?? 6) * 30 * 86_400_000)
        : null;

    const txResult = await this.prisma.$transaction(async (tx) => {
      // STRICT DEDUPLICATION BY UNIQUE PHONE — never duplicate customer records!
      const existing = await tx.customer.findUnique({
        where: { phone: normalizedPhone },
      });

      const mergedScore = existing
        ? Math.max(existing.leadScore, scoreResult.score)
        : scoreResult.score;
      const mergedTier: LeadTier =
        mergedScore >= 80 ? LeadTier.HOT : mergedScore >= 45 ? LeadTier.WARM : LeadTier.COLD;

      let customer;
      if (existing) {
        customer = await tx.customer.update({
          where: { id: existing.id },
          data: {
            fullName: input.fullName || existing.fullName,
            email: input.email || existing.email,
            zaloId: input.zaloId || existing.zaloId,
            leadScore: mergedScore,
            leadTier: mergedTier as PrismaLeadTier,
          },
        });
      } else {
        const defaultAgent = await tx.user.findFirst({
          where: { provinceScope: { has: targetProvinceCode } },
          orderBy: { createdAt: 'asc' },
        });
        customer = await tx.customer.create({
          data: {
            phone: normalizedPhone,
            fullName: input.fullName,
            email: input.email || null,
            zaloId: input.zaloId || null,
            leadScore: mergedScore,
            leadTier: mergedTier as PrismaLeadTier,
            sourceChannel: input.sourceChannel || 'WEBSITE',
            assignedAgentId: defaultAgent?.id ?? null,
          },
        });
      }

      const wardCodes =
        input.wardCodes.length > 0
          ? input.wardCodes
          : targetWardCode
            ? [targetWardCode]
            : [];
      const propertyTypes =
        input.propertyTypes.length > 0
          ? input.propertyTypes
          : targetPropertyType
            ? [targetPropertyType]
            : [];

      // Create demand record under the specified horizon without touching PAST demands
      const demand = await tx.customerDemand.create({
        data: {
          customerId: customer.id,
          horizon: input.horizon as PrismaDemandHorizon,
          status: scoreResult.recommendedDemandStatus as PrismaDemandStatus,
          provinceCode: targetProvinceCode,
          wardCodes,
          propertyTypes,
          budgetMin: input.budgetMin ? BigInt(Math.round(input.budgetMin)) : null,
          budgetMax: input.budgetMax ? BigInt(Math.round(input.budgetMax)) : null,
          targetDate: computedTargetDate,
          notes: input.notes ?? null,
        },
      });

      await tx.leadActivity.create({
        data: {
          customerId: customer.id,
          propertyId: input.propertyId ?? null,
          channelPostId,
          actorType,
          activityType: existing ? 'LEAD_DEDUP_MERGED' : 'LEAD_CAPTURED',
          summary: existing
            ? `Gộp Lead trùng SĐT ${normalizedPhone} — thêm nhu cầu ${input.horizon} (${mergedTier} ${mergedScore}đ).`
            : `Tiếp nhận khách hàng mới từ ${input.sourceChannel || 'WEBSITE'} — nhu cầu ${input.horizon} (${mergedTier} ${mergedScore}đ).`,
          metadata: {
            deduplicated: Boolean(existing),
            demandId: demand.id,
            horizon: input.horizon,
            scoreBreakdown: scoreResult.breakdown,
            tier: mergedTier,
          } as unknown as Prisma.InputJsonValue,
        },
      });

      if (mergedTier === LeadTier.HOT) {
        await tx.leadActivity.create({
          data: {
            customerId: customer.id,
            propertyId: input.propertyId ?? null,
            channelPostId,
            actorType: PrismaActorType.SYSTEM,
            activityType: 'HOT_LEAD_HANDOVER_ALERT',
            summary: `Cảnh báo Realtime + Webhook Sale khu vực (SLA < 5 phút) cho khách HOT ${customer.fullName} (${mergedScore} điểm).`,
            metadata: { slaMinutes: 5, score: mergedScore },
          },
        });
      }

      if (channelPostId) {
        await tx.channelPost.update({
          where: { id: channelPostId },
          data: { leadCount: { increment: 1 } },
        });
        if (input.propertyId) {
          await tx.postAnalyticsEvent.create({
            data: {
              propertyId: input.propertyId,
              channelPostId,
              eventType: AnalyticsEventType.LEAD_SUBMIT,
              visitorHash: `lead_${customer.id.slice(0, 12)}`,
              utmSource: input.sourceChannel || 'website',
            },
          });
        }
      }

      const hydrated = await tx.customer.findUnique({
        where: { id: customer.id },
        include: {
          assignedAgent: { select: { fullName: true } },
          demands: { orderBy: { createdAt: 'desc' } },
          activities: { orderBy: { createdAt: 'desc' }, take: 30 },
        },
      });

      return {
        deduplicated: Boolean(existing),
        scoreBreakdown: scoreResult.breakdown,
        customer: hydrated!,
      };
    });

    if (txResult.customer.leadTier === PrismaLeadTier.HOT) {
      this.dispatchHotLeadWebhook(txResult.customer).catch((err) =>
        this.logger.warn(`Hot lead webhook notice: ${String(err)}`),
      );
    }

    let recommendations: any[] = [];
    if (
      txResult.customer.leadTier === PrismaLeadTier.WARM ||
      txResult.customer.leadTier === PrismaLeadTier.HOT
    ) {
      recommendations = await this.findMatchingProperties(targetProvinceCode, input.budgetMax);
    }

    return {
      deduplicated: txResult.deduplicated,
      scoreBreakdown: txResult.scoreBreakdown,
      customer: this.serializeCustomer360(txResult.customer, recommendations),
    };
  }

  async listCustomers(filters: {
    tier?: string;
    horizon?: string;
    search?: string;
    provinceCode?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 10));
    const where: Prisma.CustomerWhereInput = {};
    if (filters.tier && filters.tier !== 'ALL') {
      where.leadTier = filters.tier as PrismaLeadTier;
    }
    if (filters.horizon && filters.horizon !== 'ALL') {
      where.demands = { some: { horizon: filters.horizon as PrismaDemandHorizon } };
    }
    if (filters.provinceCode && filters.provinceCode !== 'ALL') {
      where.demands = {
        some: {
          provinceCode: filters.provinceCode,
          ...(filters.horizon && filters.horizon !== 'ALL'
            ? { horizon: filters.horizon as PrismaDemandHorizon }
            : {}),
        },
      };
    }
    const createdAt = buildDateRangeFilter(filters.dateFrom, filters.dateTo);
    if (createdAt) {
      where.createdAt = createdAt;
    }
    if (filters.search) {
      const q = filters.search.trim();
      where.OR = [
        { fullName: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q } },
        { email: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [total, customers] = await Promise.all([
      this.prisma.customer.count({ where }),
      this.prisma.customer.findMany({
        where,
        include: {
          assignedAgent: { select: { fullName: true } },
          demands: { orderBy: { createdAt: 'desc' } },
          activities: { orderBy: { createdAt: 'desc' }, take: 5 },
        },
        orderBy: [{ leadScore: 'desc' }, { updatedAt: 'desc' }],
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
      data: customers.map((c) => this.serializeCustomer360(c)),
    };
  }

  async getCustomer360(id: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: {
        assignedAgent: { select: { fullName: true } },
        demands: { orderBy: { createdAt: 'desc' } },
        activities: { orderBy: { createdAt: 'desc' }, take: 50 },
      },
    });

    if (!customer) {
      throw new NotFoundException({
        code: 'CUSTOMER_NOT_FOUND',
        message: `Không tìm thấy khách hàng ID ${id}`,
      });
    }

    const activeDemand =
      customer.demands.find((d) => d.horizon === PrismaDemandHorizon.PRESENT) ||
      customer.demands.find((d) => d.horizon === PrismaDemandHorizon.FUTURE);

    const matchedProperties = await this.findMatchingProperties(
      activeDemand?.provinceCode || '92',
      toNullableNumber(activeDemand?.budgetMax),
    );

    return this.serializeCustomer360(customer, matchedProperties);
  }

  async addDemand(customerId: string, input: CreateCustomerDemandInput, actorUserId?: string) {
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) {
      throw new NotFoundException({
        code: 'CUSTOMER_NOT_FOUND',
        message: 'Không tìm thấy khách hàng.',
      });
    }

    const defaultStatus =
      input.status ||
      (input.horizon === DemandHorizon.FUTURE
        ? DemandStatus.SCHEDULED
        : input.horizon === DemandHorizon.PAST
          ? DemandStatus.FULFILLED
          : DemandStatus.ACTIVE);

    const demand = await this.prisma.$transaction(async (tx) => {
      const created = await tx.customerDemand.create({
        data: {
          customerId,
          horizon: input.horizon as PrismaDemandHorizon,
          status: defaultStatus as PrismaDemandStatus,
          provinceCode: input.provinceCode || '92',
          wardCodes: input.wardCodes ?? [],
          propertyTypes: input.propertyTypes ?? [],
          budgetMin: input.budgetMin ? BigInt(Math.round(input.budgetMin)) : null,
          budgetMax: input.budgetMax ? BigInt(Math.round(input.budgetMax)) : null,
          targetDate: input.targetDate ? new Date(input.targetDate) : null,
          notes: input.notes ?? null,
        },
      });

      await tx.leadActivity.create({
        data: {
          customerId,
          actorType: PrismaActorType.HUMAN_AGENT,
          activityType: 'DEMAND_ADDED',
          summary: `Bổ sung nhu cầu giai đoạn ${input.horizon} (${defaultStatus}).`,
          metadata: { demandId: created.id, addedBy: actorUserId ?? null },
        },
      });

      return created;
    });

    return this.serializeDemand(demand);
  }

  async updateDemand(customerId: string, demandId: string, input: UpdateCustomerDemandInput) {
    const existing = await this.prisma.customerDemand.findFirst({
      where: { id: demandId, customerId },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'DEMAND_NOT_FOUND',
        message: 'Không tìm thấy bản ghi nhu cầu của khách hàng.',
      });
    }

    const updated = await this.prisma.customerDemand.update({
      where: { id: demandId },
      data: {
        ...(input.horizon !== undefined ? { horizon: input.horizon as PrismaDemandHorizon } : {}),
        ...(input.status !== undefined ? { status: input.status as PrismaDemandStatus } : {}),
        ...(input.provinceCode !== undefined ? { provinceCode: input.provinceCode } : {}),
        ...(input.wardCodes !== undefined ? { wardCodes: input.wardCodes } : {}),
        ...(input.propertyTypes !== undefined ? { propertyTypes: input.propertyTypes } : {}),
        ...(input.budgetMin !== undefined
          ? { budgetMin: input.budgetMin !== null ? BigInt(Math.round(input.budgetMin)) : null }
          : {}),
        ...(input.budgetMax !== undefined
          ? { budgetMax: input.budgetMax !== null ? BigInt(Math.round(input.budgetMax)) : null }
          : {}),
        ...(input.targetDate !== undefined
          ? { targetDate: input.targetDate ? new Date(input.targetDate) : null }
          : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      },
    });

    return this.serializeDemand(updated);
  }

  async getFutureReminders(daysAhead = FUTURE_REMINDER_LEAD_DAYS) {
    const cutoff = new Date(Date.now() + daysAhead * 86_400_000);
    const demands = await this.prisma.customerDemand.findMany({
      where: {
        horizon: PrismaDemandHorizon.FUTURE,
        status: { in: [PrismaDemandStatus.SCHEDULED, PrismaDemandStatus.ACTIVE] },
        targetDate: { lte: cutoff },
      },
      include: {
        customer: {
          select: { id: true, fullName: true, phone: true, leadScore: true, leadTier: true },
        },
      },
      orderBy: { targetDate: 'asc' },
      take: 30,
    });

    const results = [];
    for (const d of demands) {
      const matched = await this.findMatchingProperties(
        d.provinceCode,
        toNullableNumber(d.budgetMax),
      );
      const diffMs = d.targetDate ? d.targetDate.getTime() - Date.now() : 0;
      const daysUntilTarget = Math.ceil(diffMs / 86_400_000);
      results.push({
        demand: this.serializeDemand(d),
        customer: d.customer,
        daysUntilTarget,
        matchedProperties: matched,
      });
    }
    return results;
  }

  private async findMatchingProperties(provinceCode: string, budgetMaxVnd?: number | null) {
    const props = await this.prisma.property.findMany({
      where: {
        provinceCode,
        status: PrismaPropertyStatus.AVAILABLE,
        ...(budgetMaxVnd && budgetMaxVnd > 0
          ? { priceVnd: { lte: BigInt(Math.round(budgetMaxVnd * 1.15)) } }
          : {}),
      },
      include: {
        province: { select: { name: true, slug: true } },
        ward: { select: { name: true, slug: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 3,
    });

    return props.map((p) => ({
      id: p.id,
      code: p.code,
      title: p.title,
      slug: p.slug,
      description: p.description,
      transactionType: p.transactionType,
      propertyType: p.propertyType,
      priceVnd: toSafeNumber(p.priceVnd),
      areaM2: toSafeNumber(p.areaM2),
      legalStatus: p.legalStatus,
      status: p.status,
      provinceCode: p.provinceCode,
      provinceName: p.province?.name,
      wardCode: p.wardCode,
      wardName: p.ward?.name,
      images: p.images,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    }));
  }

  private async dispatchHotLeadWebhook(customer: { fullName: string; phone: string; leadScore: number }) {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_ALERT_CHAT_ID;
    if (!botToken || !chatId || process.env.NODE_ENV === 'test') {
      return;
    }
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: `🔥 HOT LEAD PROPFLOW (${customer.leadScore}đ): ${customer.fullName} - SĐT: ${customer.phone}. Vui lòng liên hệ trong 5 phút!`,
      }),
    });
  }
}
