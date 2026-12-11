import { Injectable, Logger } from '@nestjs/common';
import { ActivityStatus as PrismaActivityStatus, Prisma } from '@prisma/client';
import { ActivityLogFilterInput, ActivityStatus } from '@propflow/shared';
import { PrismaService } from '../prisma/prisma.service';

export interface RecordActivityParams {
  userId?: string | null;
  userEmail?: string | null;
  userFullName?: string | null;
  userRole?: string | null;
  action: string;
  module: string;
  targetId?: string | null;
  targetLabel?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  status?: ActivityStatus;
  metadata?: Record<string, unknown> | null;
}

export function buildDateRangeFilter(dateFrom?: string, dateTo?: string) {
  if (!dateFrom && !dateTo) return undefined;
  const range: { gte?: Date; lte?: Date } = {};
  if (dateFrom) {
    const start = new Date(dateFrom);
    if (!Number.isNaN(start.getTime())) {
      start.setHours(0, 0, 0, 0);
      range.gte = start;
    }
  }
  if (dateTo) {
    const end = new Date(dateTo);
    if (!Number.isNaN(end.getTime())) {
      end.setHours(23, 59, 59, 999);
      range.lte = end;
    }
  }
  return Object.keys(range).length > 0 ? range : undefined;
}

@Injectable()
export class ActivityLogsService {
  private readonly logger = new Logger(ActivityLogsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(params: RecordActivityParams): Promise<void> {
    try {
      await this.prisma.memberActivityLog.create({
        data: {
          userId: params.userId ?? null,
          userEmail: params.userEmail ?? null,
          userFullName: params.userFullName ?? null,
          userRole: params.userRole ?? null,
          action: params.action,
          module: params.module,
          targetId: params.targetId ?? null,
          targetLabel: params.targetLabel ?? null,
          ipAddress: params.ipAddress ?? null,
          userAgent: params.userAgent ? params.userAgent.slice(0, 240) : null,
          status: (params.status || ActivityStatus.SUCCESS) as PrismaActivityStatus,
          metadata: params.metadata
            ? (params.metadata as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        },
      });
    } catch (err) {
      this.logger.warn(`Activity log record skipped: ${String(err)}`);
    }
  }

  async findAll(filter: ActivityLogFilterInput) {
    const where: Prisma.MemberActivityLogWhereInput = {};

    if (filter.userId) where.userId = filter.userId;
    if (filter.module && filter.module !== 'ALL') where.module = filter.module;
    if (filter.action && filter.action !== 'ALL') where.action = filter.action;
    if (filter.status) where.status = filter.status as PrismaActivityStatus;

    const createdAt = buildDateRangeFilter(filter.dateFrom, filter.dateTo);
    if (createdAt) where.createdAt = createdAt;

    if (filter.search) {
      const q = filter.search.trim();
      where.OR = [
        { userFullName: { contains: q, mode: 'insensitive' } },
        { userEmail: { contains: q, mode: 'insensitive' } },
        { action: { contains: q, mode: 'insensitive' } },
        { module: { contains: q, mode: 'insensitive' } },
        { targetLabel: { contains: q, mode: 'insensitive' } },
        { ipAddress: { contains: q, mode: 'insensitive' } },
      ];
    }

    const skip = (filter.page - 1) * filter.limit;
    const [total, rows] = await Promise.all([
      this.prisma.memberActivityLog.count({ where }),
      this.prisma.memberActivityLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: filter.limit,
      }),
    ]);

    return {
      __envelopeMeta: {
        total,
        page: filter.page,
        limit: filter.limit,
        totalPages: Math.max(1, Math.ceil(total / filter.limit)),
      },
      data: rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        userEmail: row.userEmail,
        userFullName: row.userFullName,
        userRole: row.userRole,
        action: row.action,
        module: row.module,
        targetId: row.targetId,
        targetLabel: row.targetLabel,
        ipAddress: row.ipAddress,
        userAgent: row.userAgent,
        status: row.status as ActivityStatus,
        metadata: (row.metadata as Record<string, unknown>) ?? null,
        createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt,
      })),
    };
  }

  async getOptions() {
    const [modules, members] = await Promise.all([
      this.prisma.memberActivityLog.findMany({
        distinct: ['module'],
        select: { module: true },
        orderBy: { module: 'asc' },
      }),
      this.prisma.user.findMany({
        select: { id: true, fullName: true, email: true, role: true },
        orderBy: { fullName: 'asc' },
        take: 100,
      }),
    ]);

    return {
      modules: modules.map((m) => m.module),
      members,
    };
  }
}
