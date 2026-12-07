import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import {
  CreatePropertyInput,
  CreatePropertySchema,
  PropertyFilterInput,
  PropertyFilterSchema,
  REVEAL_PHONE_RATE_LIMIT,
  REVEAL_PHONE_WINDOW_MS,
  RevealPhoneInput,
  RevealPhoneSchema,
  UpdatePropertyInput,
  UpdatePropertySchema,
  UpdatePropertyStatusInput,
  UpdatePropertyStatusSchema,
  UserRole,
} from '@propflow/shared';
import { CurrentUser, Public, Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AuthUser } from '../auth/auth.types';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PropertiesService } from './properties.service';

@Controller('api/v1/properties')
export class PropertiesController {
  constructor(private readonly propertiesService: PropertiesService) {}

  @Public()
  @Get()
  findAll(@Query(new ZodValidationPipe(PropertyFilterSchema)) query: PropertyFilterInput) {
    return this.propertiesService.findAll(query);
  }

  @Public()
  @Get('slug/:slug')
  findBySlug(@Param('slug') slug: string) {
    return this.propertiesService.findBySlug(slug);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Get(':id')
  findById(@Param('id') id: string) {
    return this.propertiesService.findById(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Post()
  create(
    @Body(new ZodValidationPipe(CreatePropertySchema)) body: CreatePropertyInput,
    @CurrentUser() user: AuthUser,
  ) {
    return this.propertiesService.create(body, user?.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdatePropertySchema)) body: UpdatePropertyInput,
    @CurrentUser() user: AuthUser,
  ) {
    return this.propertiesService.update(id, body, user?.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER)
  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdatePropertyStatusSchema)) body: UpdatePropertyStatusInput,
    @CurrentUser() user: AuthUser,
  ) {
    return this.propertiesService.updateStatus(id, body, user?.id);
  }

  @Public()
  @Throttle({ default: { limit: REVEAL_PHONE_RATE_LIMIT, ttl: REVEAL_PHONE_WINDOW_MS } })
  @Post(':id/reveal-phone')
  revealPhone(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(RevealPhoneSchema)) body: RevealPhoneInput,
    @Req() req: Request,
  ) {
    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.ip ||
      '127.0.0.1';
    const userAgent = req.headers['user-agent'] || '';
    return this.propertiesService.revealPhone(id, body, ip, userAgent);
  }
}
