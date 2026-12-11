import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { PostTraceScanInput, PostTraceScanSchema, UserRole } from '@propflow/shared';
import { CurrentUser, Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AuthUser } from '../auth/auth.types';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PostTraceService } from './post-trace.service';

@Controller('api/v1/post-trace')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PostTraceController {
  constructor(private readonly postTraceService: PostTraceService) {}

  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Post('scan')
  scan(
    @Body(new ZodValidationPipe(PostTraceScanSchema)) body: PostTraceScanInput,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.ip ||
      '127.0.0.1';
    const userAgent = req.headers['user-agent'] || '';
    return this.postTraceService.scanPost(body, user, ip, userAgent);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Get('runs')
  listRuns(
    @Query('search') search?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.postTraceService.listRuns({
      search,
      dateFrom,
      dateTo,
      page: Math.max(1, Number(page) || 1),
      limit: Math.min(100, Math.max(1, Number(limit) || 10)),
    });
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Get('matches')
  listMatches(
    @Query('traceRunId') traceRunId?: string,
    @Query('channelCode') channelCode?: string,
    @Query('minScore') minScore?: string,
    @Query('search') search?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.postTraceService.listMatches({
      traceRunId,
      channelCode,
      minScore: minScore ? Number(minScore) : undefined,
      search,
      dateFrom,
      dateTo,
      page: Math.max(1, Number(page) || 1),
      limit: Math.min(100, Math.max(1, Number(limit) || 10)),
    });
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Get('runs/:id')
  getRunDetail(@Param('id') id: string) {
    return this.postTraceService.getRunDetail(id);
  }
}
