import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ActivityLogFilterInput,
  ActivityLogFilterSchema,
  UserRole,
} from '@propflow/shared';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { ActivityLogsService } from './activity-logs.service';

@Controller('api/v1/activity-logs')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ActivityLogsController {
  constructor(private readonly activityLogsService: ActivityLogsService) {}

  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER)
  @Get()
  findAll(@Query(new ZodValidationPipe(ActivityLogFilterSchema)) query: ActivityLogFilterInput) {
    return this.activityLogsService.findAll(query);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER)
  @Get('options')
  getOptions() {
    return this.activityLogsService.getOptions();
  }
}
