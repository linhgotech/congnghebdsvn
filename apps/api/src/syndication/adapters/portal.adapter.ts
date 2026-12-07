import { Injectable } from '@nestjs/common';
import { ChannelCode } from '@propflow/shared';
import {
  buildExportPackage,
  ChannelPublishContext,
  ChannelPublishResult,
  IChannelAdapter,
} from './channel-adapter.interface';

@Injectable()
export class PortalBdsChannelAdapter implements IChannelAdapter {
  readonly channelCode = ChannelCode.PORTAL_BDS;

  async publish(ctx: ChannelPublishContext): Promise<ChannelPublishResult> {
    const hashtags = ['#NhaDatCanTho', '#BDSChinhChu', `#${ctx.property.code}`];
    const exportPackage = buildExportPackage(ctx, hashtags);

    if (ctx.decryptedConfig.simulateRateLimit === true) {
      return {
        success: false,
        manualExportFallback: true,
        errorMessage: 'Cổng tin BĐS đối tác tạm giới hạn API — dùng gói Export 1-click hoặc thử lại.',
        exportPackage,
      };
    }

    return {
      success: true,
      externalPostId: `portal_dryrun_${ctx.trackingShortCode}`,
      externalUrl: `https://portal.propflow.vn/listings/${ctx.trackingShortCode}`,
      exportPackage,
    };
  }
}
