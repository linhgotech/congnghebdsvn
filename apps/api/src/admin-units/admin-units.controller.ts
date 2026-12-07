import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@propflow/shared';
import { z } from 'zod';
import { Public, Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AdminUnitsService } from './admin-units.service';

const ToggleUnitSchema = z.object({
  isActive: z.boolean(),
});

@Controller('api/v1/admin-units')
export class AdminUnitsController {
  constructor(private readonly adminUnitsService: AdminUnitsService) {}

  @Public()
  @Get('provinces')
  listProvinces(@Query('includeInactive') includeInactive?: string) {
    return this.adminUnitsService.listProvinces(includeInactive === 'true');
  }

  @Public()
  @Get('provinces/:identifier/wards')
  listWards(@Param('identifier') identifier: string) {
    return this.adminUnitsService.listWardsByProvince(identifier);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @Patch(':code/toggle')
  toggleActive(
    @Param('code') code: string,
    @Body(new ZodValidationPipe(ToggleUnitSchema)) body: { isActive: boolean },
  ) {
    return this.adminUnitsService.toggleProvinceActive(code, body.isActive);
  }
}
