import { Injectable, Logger } from '@nestjs/common';
import { ChannelCode } from '@propflow/shared';
import {
  buildExportPackage,
  ChannelPublishContext,
  ChannelPublishResult,
  IChannelAdapter,
} from './channel-adapter.interface';

@Injectable()
export class FacebookPageChannelAdapter implements IChannelAdapter {
  readonly channelCode = ChannelCode.FACEBOOK_PAGE;
  private readonly logger = new Logger(FacebookPageChannelAdapter.name);

  async publish(ctx: ChannelPublishContext): Promise<ChannelPublishResult> {
    const hashtags = ['#BatDongSanCanTho', '#NhaDatCanTho', '#PropFlowVN', `#${ctx.property.code}`];
    const exportPackage = buildExportPackage(ctx, hashtags);
    const accessToken =
      (ctx.decryptedConfig.accessToken as string | undefined) ||
      process.env.FACEBOOK_PAGE_ACCESS_TOKEN;
    const pageId = ctx.decryptedConfig.pageId as string | undefined;

    if (ctx.decryptedConfig.simulateRateLimit === true) {
      return {
        success: false,
        manualExportFallback: true,
        errorMessage: 'Facebook Graph API Rate Limit (429) — đã tạo gói Export 1-click và sẵn sàng Retry.',
        exportPackage,
      };
    }

    if (accessToken && pageId && process.env.NODE_ENV === 'production') {
      try {
        const res = await fetch(`https://graph.facebook.com/v20.0/${pageId}/feed`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: `${ctx.content}\n\nXem chi tiết: ${ctx.trackingUrl}\n${hashtags.join(' ')}`,
            link: ctx.trackingUrl,
            access_token: accessToken,
          }),
        });
        if (!res.ok) {
          const errText = await res.text();
          return {
            success: false,
            manualExportFallback: true,
            errorMessage: `Facebook API lỗi (${res.status}): ${errText.slice(0, 180)}`,
            exportPackage,
          };
        }
        const json = (await res.json()) as { id?: string };
        return {
          success: true,
          externalPostId: json.id || `fb_${ctx.trackingShortCode}`,
          externalUrl: `https://facebook.com/${json.id || pageId}`,
          exportPackage,
        };
      } catch (err) {
        this.logger.warn(`Facebook publish network error: ${String(err)}`);
        return {
          success: false,
          manualExportFallback: true,
          errorMessage: 'Không thể kết nối Facebook Graph API — đã kích hoạt gói xuất thủ công 1-click.',
          exportPackage,
        };
      }
    }

    // Clean Dry-Run mode when third-party credentials are not attached
    return {
      success: true,
      externalPostId: `fb_dryrun_${ctx.trackingShortCode}`,
      externalUrl: `https://facebook.com/propflow.cantho/posts/${ctx.trackingShortCode}`,
      exportPackage,
    };
  }
}
