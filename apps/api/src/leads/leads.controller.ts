import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  CaptureLeadInput,
  CaptureLeadSchema,
  CreateCustomerDemandInput,
  CreateCustomerDemandSchema,
  UpdateCustomerDemandInput,
  UpdateCustomerDemandSchema,
  UserRole,
} from '@propflow/shared';
import { CurrentUser, Public, Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AuthUser } from '../auth/auth.types';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { LeadsService } from './leads.service';

@Controller('api/v1/leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Public()
  @Post('capture')
  captureLead(@Body(new ZodValidationPipe(CaptureLeadSchema)) body: CaptureLeadInput) {
    return this.leadsService.captureLead(body);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Get()
  listCustomers(
    @Query('tier') tier?: string,
    @Query('horizon') horizon?: string,
    @Query('search') search?: string,
    @Query('provinceCode') provinceCode?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.leadsService.listCustomers({
      tier,
      horizon,
      search,
      provinceCode,
      dateFrom,
      dateTo,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
    });
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Get('reminders/future')
  getFutureReminders(@Query('days') days?: string) {
    const daysAhead = days ? Math.max(1, Math.min(90, Number(days) || 14)) : 14;
    return this.leadsService.getFutureReminders(daysAhead);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Get(':id')
  getCustomer360(@Param('id') id: string) {
    return this.leadsService.getCustomer360(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Post(':id/demands')
  addDemand(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(CreateCustomerDemandSchema)) body: CreateCustomerDemandInput,
    @CurrentUser() user: AuthUser,
  ) {
    return this.leadsService.addDemand(id, body, user?.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Patch(':id/demands/:demandId')
  updateDemand(
    @Param('id') id: string,
    @Param('demandId') demandId: string,
    @Body(new ZodValidationPipe(UpdateCustomerDemandSchema)) body: UpdateCustomerDemandInput,
  ) {
    return this.leadsService.updateDemand(id, demandId, body);
  }
}
