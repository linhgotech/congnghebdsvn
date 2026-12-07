import { Injectable } from '@nestjs/common';
import { ChannelCode } from '@propflow/shared';
import {
  buildExportPackage,
  ChannelPublishContext,
  ChannelPublishResult,
  IChannelAdapter,
} from './channel-adapter.interface';

@Injectable()
export class WebsiteChannelAdapter implements IChannelAdapter {
  readonly channelCode = ChannelCode.WEBSITE;

  async publish(ctx: ChannelPublishContext): Promise<ChannelPublishResult> {
    const baseUrl = (process.env.APP_BASE_URL || 'https://propflow.vn').replace(/\/+$/, '');
    const externalUrl = `${baseUrl}/bds/${ctx.property.slug}?utm_source=website&utm_content=${ctx.trackingShortCode}`;

    return {
      success: true,
      externalPostId: `web_${ctx.property.code}_${ctx.trackingShortCode}`,
      externalUrl,
      exportPackage: buildExportPackage(ctx, ['#PropFlowVN', '#BatDongSanCanTho']),
    };
  }
}
