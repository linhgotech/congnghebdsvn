import { Body, Controller, Headers, Param, Post, Req } from '@nestjs/common';
import { Request } from 'express';
import { Public } from '../auth/decorators/roles.decorator';
import { WebhooksService } from './webhooks.service';

@Controller('api/v1/webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Public()
  @Post(':channel')
  receive(
    @Param('channel') channel: string,
    @Headers('x-propflow-signature') propflowSig: string | undefined,
    @Headers('x-hub-signature-256') hubSig: string | undefined,
    @Body() body: Record<string, any>,
    @Req() req: Request & { rawBody?: Buffer },
  ) {
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(body);
    return this.webhooksService.handleInboundWebhook(
      channel,
      rawBody,
      propflowSig || hubSig,
      body,
    );
  }
}
