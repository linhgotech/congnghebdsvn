import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  BatchPublishInput,
  BatchPublishSchema,
  GenerateAiContentSchema,
  UserRole,
} from '@propflow/shared';
import { z } from 'zod';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { SyndicationService } from './syndication.service';

const UpdateChannelConfigSchema = z.object({
  isActive: z.boolean().optional(),
  config: z.record(z.string(), z.unknown()).optional(),
});

@Controller('api/v1/syndication')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SyndicationController {
  constructor(private readonly syndicationService: SyndicationService) {}

  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Post('generate-content')
  generateContent(
    @Body(new ZodValidationPipe(GenerateAiContentSchema)) body: { propertyId: string },
  ) {
    return this.syndicationService.generateAiContentForProperty(body.propertyId);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Post('batch-publish')
  batchPublish(@Body(new ZodValidationPipe(BatchPublishSchema)) body: BatchPublishInput) {
    return this.syndicationService.batchPublish(body);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Post('posts/:id/retry')
  retryPost(@Param('id') id: string) {
    return this.syndicationService.retryPost(id);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Get('posts')
  listPosts(
    @Query('channelCode') channelCode?: string,
    @Query('publishStatus') publishStatus?: string,
    @Query('propertyId') propertyId?: string,
    @Query('search') search?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.syndicationService.listPosts({
      channelCode,
      publishStatus,
      propertyId,
      search,
      dateFrom,
      dateTo,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
    });
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Get('channels')
  listChannels() {
    return this.syndicationService.listChannels();
  }

  @Roles(UserRole.SUPER_ADMIN)
  @Patch('channels/:code')
  updateChannel(
    @Param('code') code: string,
    @Body(new ZodValidationPipe(UpdateChannelConfigSchema))
    body: { isActive?: boolean; config?: Record<string, unknown> },
  ) {
    return this.syndicationService.updateChannelConfig(code, body);
  }
}
