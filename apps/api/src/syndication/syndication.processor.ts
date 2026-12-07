import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { SYNDICATION_RETRY_DELAYS_MS } from '@propflow/shared';
import {
  SYNDICATION_QUEUE_NAME,
  SyndicationJobPayload,
  SyndicationService,
} from './syndication.service';

export function propflowBackoffStrategy(attemptsMade: number): number {
  const idx = Math.max(0, Math.min(attemptsMade - 1, SYNDICATION_RETRY_DELAYS_MS.length - 1));
  return SYNDICATION_RETRY_DELAYS_MS[idx];
}

@Processor(SYNDICATION_QUEUE_NAME, {
  concurrency: 5,
  limiter: {
    max: 15,
    duration: 1000,
  },
  settings: {
    backoffStrategy: propflowBackoffStrategy,
  },
})
export class SyndicationProcessor extends WorkerHost {
  private readonly logger = new Logger(SyndicationProcessor.name);

  constructor(private readonly syndicationService: SyndicationService) {
    super();
  }

  async process(job: Job<SyndicationJobPayload>): Promise<unknown> {
    this.logger.log(
      `Processing syndication job ${job.id} (attempt ${job.attemptsMade + 1}) for channelPost ${job.data.channelPostId}`,
    );
    return this.syndicationService.executeChannelPostPublish(job.data.channelPostId);
  }
}
