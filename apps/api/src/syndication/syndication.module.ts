import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { AiContentGeneratorService } from './ai-content.service';
import { WebsiteChannelAdapter } from './adapters/website.adapter';
import { FacebookPageChannelAdapter } from './adapters/facebook.adapter';
import { ZaloOaChannelAdapter } from './adapters/zalo.adapter';
import { PortalBdsChannelAdapter } from './adapters/portal.adapter';
import { SYNDICATION_QUEUE_NAME, SyndicationService } from './syndication.service';
import { SyndicationController } from './syndication.controller';
import { SyndicationProcessor } from './syndication.processor';

const enableQueue =
  process.env.NODE_ENV !== 'test' &&
  process.env.DISABLE_BULLMQ_QUEUE !== 'true' &&
  Boolean(process.env.REDIS_URL);

const enableWorker = enableQueue && process.env.DISABLE_BULLMQ_WORKER !== 'true';

@Module({
  imports: enableQueue ? [BullModule.registerQueue({ name: SYNDICATION_QUEUE_NAME })] : [],
  controllers: [SyndicationController],
  providers: [
    AiContentGeneratorService,
    WebsiteChannelAdapter,
    FacebookPageChannelAdapter,
    ZaloOaChannelAdapter,
    PortalBdsChannelAdapter,
    SyndicationService,
    ...(enableWorker ? [SyndicationProcessor] : []),
  ],
  exports: [SyndicationService, AiContentGeneratorService],
})
export class SyndicationModule {}
