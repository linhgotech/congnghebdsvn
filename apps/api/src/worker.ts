import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import * as Sentry from '@sentry/node';
import { AppModule } from './app.module';

async function bootstrapWorker() {
  if (process.env.SENTRY_DSN) {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.NODE_ENV || 'development',
      tracesSampleRate: 0.2,
    });
  }

  const app = await NestFactory.createApplicationContext(AppModule);
  app.enableShutdownHooks();

  Logger.log(
    '⚙️ PropFlow VN BullMQ Syndication Worker started and listening for publish jobs',
    'WorkerBootstrap',
  );
}

bootstrapWorker().catch((err) => {
  Logger.error('Fatal worker bootstrap error', err);
  process.exit(1);
});
