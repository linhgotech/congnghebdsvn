import { Body, Controller, Get, Param, Post, Req, Res } from '@nestjs/common';
import { Request, Response } from 'express';
import { TrackEventInput, TrackEventSchema } from '@propflow/shared';
import { Public } from '../auth/decorators/roles.decorator';
import { RawResponse } from '../common/interceptors/response-envelope.interceptor';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { TrackingService } from './tracking.service';

@Controller()
export class TrackingController {
  constructor(private readonly trackingService: TrackingService) {}

  @Public()
  @Post('api/v1/tracking/event')
  trackEvent(
    @Body(new ZodValidationPipe(TrackEventSchema)) body: TrackEventInput,
    @Req() req: Request,
  ) {
    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.ip ||
      '127.0.0.1';
    const userAgent = req.headers['user-agent'] || '';
    return this.trackingService.trackEvent(body, ip, userAgent);
  }

  @Public()
  @RawResponse()
  @Get('r/:shortCode')
  async redirectShortLink(@Param('shortCode') shortCode: string, @Res() res: Response) {
    const targetUrl = await this.trackingService.resolveShortRedirect(shortCode);
    return res.redirect(302, targetUrl);
  }
}
