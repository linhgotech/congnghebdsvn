import { Module } from '@nestjs/common';
import { PostTraceController } from './post-trace.controller';
import { PostTraceService } from './post-trace.service';

@Module({
  controllers: [PostTraceController],
  providers: [PostTraceService],
  exports: [PostTraceService],
})
export class PostTraceModule {}
