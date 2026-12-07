import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@propflow/shared';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AnalyticsService } from './analytics.service';

@Controller('api/v1/analytics')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Get('dashboard')
  getDashboard(@Query('provinceCode') provinceCode?: string) {
    return this.analyticsService.getDashboardMetrics(provinceCode || '92');
  }
}
