import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { BullModule } from '@nestjs/bullmq';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { AuthModule } from './auth/auth.module';
import { AdminUnitsModule } from './admin-units/admin-units.module';
import { PropertiesModule } from './properties/properties.module';
import { SyndicationModule } from './syndication/syndication.module';
import { TrackingModule } from './tracking/tracking.module';
import { LeadsModule } from './leads/leads.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { AiAgentModule } from './ai-agent/ai-agent.module';
import { SeoModule } from './seo/seo.module';
import { WebhooksModule } from './webhooks/webhooks.module';
import { HealthModule } from './health/health.module';
import { ActivityLogsModule } from './activity-logs/activity-logs.module';
import { PostTraceModule } from './post-trace/post-trace.module';
import { GlobalHttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseEnvelopeInterceptor } from './common/interceptors/response-envelope.interceptor';

function parseRedisConnection(redisUrl: string) {
  try {
    const parsed = new URL(redisUrl);
    return {
      host: parsed.hostname || 'localhost',
      port: Number(parsed.port || 6379),
      username: parsed.username || undefined,
      password: parsed.password || undefined,
      maxRetriesPerRequest: null,
      ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}),
    };
  } catch {
    return { host: 'localhost', port: 6379, maxRetriesPerRequest: null };
  }
}

const enableBullRoot =
  process.env.NODE_ENV !== 'test' &&
  process.env.DISABLE_BULLMQ_QUEUE !== 'true' &&
  Boolean(process.env.REDIS_URL);

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 120,
      },
    ]),
    ...(enableBullRoot
      ? [
          BullModule.forRoot({
            connection: parseRedisConnection(process.env.REDIS_URL || 'redis://localhost:6379'),
          }),
        ]
      : []),
    PrismaModule,
    RedisModule,
    ActivityLogsModule,
    AuthModule,
    AdminUnitsModule,
    PropertiesModule,
    SyndicationModule,
    TrackingModule,
    LeadsModule,
    AnalyticsModule,
    AiAgentModule,
    SeoModule,
    WebhooksModule,
    PostTraceModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_FILTER,
      useClass: GlobalHttpExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseEnvelopeInterceptor,
    },
  ],
})
export class AppModule {}
