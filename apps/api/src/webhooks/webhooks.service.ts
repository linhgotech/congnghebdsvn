import { Injectable, UnauthorizedException } from '@nestjs/common';
import { DemandHorizon } from '@propflow/shared';
import { verifyHmacSha256 } from '../common/utils/crypto.util';
import { LeadsService } from '../leads/leads.service';

@Injectable()
export class WebhooksService {
  constructor(private readonly leadsService: LeadsService) {}

  async handleInboundWebhook(
    channel: string,
    rawBody: string,
    signature: string | undefined,
    payload: Record<string, any>,
  ) {
    const secret =
      process.env.WEBHOOK_HMAC_SECRET || 'propflow-dev-webhook-hmac-secret-change-prod';

    const valid = verifyHmacSha256(rawBody, signature, secret);
    if (!valid) {
      throw new UnauthorizedException({
        code: 'INVALID_WEBHOOK_SIGNATURE',
        message: 'Chữ ký HMAC-SHA256 của Webhook không hợp lệ.',
      });
    }

    const phone = String(payload.phone || '').trim();
    if (/^0\d{9}$/.test(phone)) {
      const lead = await this.leadsService.captureLead({
        phone,
        fullName: String(payload.fullName || `Khách từ ${channel.toUpperCase()}`),
        email: payload.email || null,
        sourceChannel: channel.toUpperCase(),
        propertyId: payload.propertyId || null,
        trackingShortCode: payload.trackingShortCode || null,
        horizon: (payload.horizon as DemandHorizon) || DemandHorizon.PRESENT,
        provinceCode: String(payload.provinceCode || '92'),
        wardCodes: Array.isArray(payload.wardCodes) ? payload.wardCodes : [],
        propertyTypes: Array.isArray(payload.propertyTypes) ? payload.propertyTypes : [],
        budgetMax: payload.budgetMax ? Number(payload.budgetMax) : null,
        notes: payload.notes ? String(payload.notes) : `Webhook Lead từ kênh ${channel}`,
        requestedViewingOrLegal: Boolean(payload.requestedViewingOrLegal),
        deepEngagement: Boolean(payload.deepEngagement),
      });
      return { verified: true, channel, processedLeadId: lead.customer.id };
    }

    return { verified: true, channel, status: 'acknowledged' };
  }
}
