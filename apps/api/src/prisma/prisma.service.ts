import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit() {
    if (process.env.SKIP_PRISMA_CONNECT === 'true') {
      return;
    }
    try {
      await this.$connect();
      this.logger.log('Connected to PostgreSQL (Supabase/Local) via Prisma');
    } catch (error) {
      this.logger.warn(
        `Initial Prisma DB connection deferred: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
