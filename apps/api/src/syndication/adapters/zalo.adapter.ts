import { Injectable, Logger } from '@nestjs/common';
import { ChannelCode } from '@propflow/shared';
import {
  buildExportPackage,
  ChannelPublishContext,
  ChannelPublishResult,
  IChannelAdapter,
} from './channel-adapter.interface';

@Injectable()
export class ZaloOaChannelAdapter implements IChannelAdapter {
  readonly channelCode = ChannelCode.ZALO_OA;
  private readonly logger = new Logger(ZaloOaChannelAdapter.name);

  async publish(ctx: ChannelPublishContext): Promise<ChannelPublishResult> {
    const hashtags = ['#PropFlowCanTho', '#ZaloOABDS'];
    const exportPackage = buildExportPackage(ctx, hashtags);
    const accessToken =
      (ctx.decryptedConfig.accessToken as string | undefined) ||
      process.env.ZALO_OA_ACCESS_TOKEN;

    if (ctx.decryptedConfig.simulateRateLimit === true) {
      return {
        success: false,
        manualExportFallback: true,
        errorMessage: 'Zalo OA Quota Exceeded — đã chuẩn bị gói Export 1-click.',
        exportPackage,
      };
    }

    if (accessToken && process.env.NODE_ENV === 'production') {
      try {
        const res = await fetch('https://openapi.zalo.me/v2.0/article/create', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            access_token: accessToken,
          },
          body: JSON.stringify({
            type: 'normal',
            title: ctx.property.title.slice(0, 150),
            author: 'PropFlow VN',
            description: ctx.content.slice(0, 300),
            body: [{ type: 'text', content: `${ctx.content}\nChi tiết: ${ctx.trackingUrl}` }],
            status: 'show',
          }),
        });
        if (!res.ok) {
          return {
            success: false,
            manualExportFallback: true,
            errorMessage: `Zalo OA API lỗi HTTP ${res.status}`,
            exportPackage,
          };
        }
        const json = (await res.json()) as { data?: { token?: string } };
        return {
          success: true,
          externalPostId: json.data?.token || `zalo_${ctx.trackingShortCode}`,
          externalUrl: `https://oa.zalo.me/propflow/${ctx.trackingShortCode}`,
          exportPackage,
        };
      } catch (err) {
        this.logger.warn(`Zalo OA error: ${String(err)}`);
        return {
          success: false,
          manualExportFallback: true,
          errorMessage: 'Lỗi kết nối Zalo OA OpenAPI — đã xuất gói nội dung dự phòng.',
          exportPackage,
        };
      }
    }

    return {
      success: true,
      externalPostId: `zalo_dryrun_${ctx.trackingShortCode}`,
      externalUrl: `https://oa.zalo.me/propflow-cantho/articles/${ctx.trackingShortCode}`,
      exportPackage,
    };
  }
}
