import { ChannelCode, ExportPackageDto, PropertyDto } from '@propflow/shared';

export interface ChannelPublishContext {
  channelPostId: string;
  property: PropertyDto;
  channelCode: ChannelCode;
  trackingShortCode: string;
  trackingUrl: string;
  utmParams: Record<string, string>;
  content: string;
  decryptedConfig: Record<string, unknown>;
}

export interface ChannelPublishResult {
  success: boolean;
  externalPostId?: string;
  externalUrl?: string;
  manualExportFallback?: boolean;
  errorMessage?: string;
  exportPackage: ExportPackageDto;
}

export interface IChannelAdapter {
  readonly channelCode: ChannelCode;
  publish(ctx: ChannelPublishContext): Promise<ChannelPublishResult>;
}

export function buildExportPackage(
  ctx: ChannelPublishContext,
  hashtags: string[],
): ExportPackageDto {
  return {
    channelCode: ctx.channelCode,
    headline: ctx.property.title,
    body: ctx.content,
    hashtags,
    trackingUrl: ctx.trackingUrl,
    images: ctx.property.images,
    generatedAt: new Date().toISOString(),
  };
}
