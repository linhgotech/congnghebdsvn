import { Controller, Get, Header } from '@nestjs/common';
import { Public } from '../auth/decorators/roles.decorator';
import { RawResponse } from '../common/interceptors/response-envelope.interceptor';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

@Controller()
export class HealthController {
  private readonly startedAt = Date.now();

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Public()
  @Get()
  root() {
    return {
      service: 'propflow-vn-api',
      status: 'online',
      healthCheck: '/health',
      docs: 'PropFlow VN API v1 (CNBDS)',
    };
  }

  @Public()
  @Get('health')
  async health() {
    let dbStatus = 'up';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      dbStatus = 'degraded';
    }
    const redisStatus = await this.redis.ping();

    return {
      status: dbStatus === 'up' ? 'ok' : 'degraded',
      service: 'propflow-vn-api',
      version: '1.0.0',
      uptimeSec: Math.round((Date.now() - this.startedAt) / 1000),
      dependencies: {
        database: dbStatus,
        redis: redisStatus,
      },
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @RawResponse()
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  @Get('metrics')
  async metrics() {
    const uptimeSec = Math.round((Date.now() - this.startedAt) / 1000);
    const mem = process.memoryUsage();
    let propCount = 0;
    let customerCount = 0;
    try {
      [propCount, customerCount] = await Promise.all([
        this.prisma.property.count(),
        this.prisma.customer.count(),
      ]);
    } catch {
      // Keep metrics endpoint alive even if DB is temporarily unreachable
    }

    return [
      '# HELP propflow_uptime_seconds Process uptime in seconds',
      '# TYPE propflow_uptime_seconds gauge',
      `propflow_uptime_seconds ${uptimeSec}`,
      '# HELP propflow_memory_rss_bytes Resident Set Size in bytes',
      '# TYPE propflow_memory_rss_bytes gauge',
      `propflow_memory_rss_bytes ${mem.rss}`,
      '# HELP propflow_properties_total Total tracked properties',
      '# TYPE propflow_properties_total gauge',
      `propflow_properties_total ${propCount}`,
      '# HELP propflow_customers_total Total unique CRM customers',
      '# TYPE propflow_customers_total gauge',
      `propflow_customers_total ${customerCount}`,
    ].join('\n');
  }
}
