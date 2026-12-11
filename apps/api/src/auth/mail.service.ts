import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { BRAND_FULL_TITLE, BRAND_NAME } from '@propflow/shared';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  isSmtpConfigured(): boolean {
    return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
  }

  async sendOtpEmail(toEmail: string, fullName: string, otpCode: string): Promise<{ delivered: boolean }> {
    if (process.env.NODE_ENV === 'test') {
      return { delivered: true };
    }

    if (!this.isSmtpConfigured()) {
      throw new ServiceUnavailableException({
        code: 'SMTP_NOT_CONFIGURED',
        message:
          'Hệ thống chưa cấu hình Gmail SMTP (SMTP_USER / SMTP_PASS App Password trên Render) nên chưa thể gửi mã OTP qua Gmail.',
      });
    }

    const host = process.env.SMTP_HOST || 'smtp.gmail.com';
    const port = Number(process.env.SMTP_PORT || 465);
    const secure = port === 465;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const fromAddress = process.env.SMTP_FROM || `"${BRAND_NAME}" <${process.env.SMTP_USER}>`;
    const html = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;background:#FAF7F2;padding:24px;border-radius:16px;border:1px solid #E5C87B;">
        <div style="background:linear-gradient(135deg,#064E3B,#047857);padding:20px 24px;border-radius:12px;color:#FFFFFF;">
          <p style="margin:0;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#FDE68A;font-weight:700;">${BRAND_FULL_TITLE}</p>
          <h2 style="margin:8px 0 0;font-size:20px;">Mã xác thực OTP khôi phục mật khẩu</h2>
        </div>
        <div style="background:#FFFFFF;padding:24px;border-radius:12px;margin-top:16px;border:1px solid #EFE5CF;">
          <p style="margin:0 0 12px;color:#1E293B;font-size:14px;">Xin chào <strong>${fullName}</strong>,</p>
          <p style="margin:0 0 16px;color:#475569;font-size:14px;line-height:1.6;">
            Bạn vừa yêu cầu khôi phục mật khẩu tại hệ thống <strong>${BRAND_NAME}</strong>. Vui lòng nhập mã OTP 6 chữ số bên dưới (có hiệu lực trong <strong>10 phút</strong>):
          </p>
          <div style="text-align:center;margin:20px 0;">
            <span style="display:inline-block;background:linear-gradient(135deg,#FFFBEB,#FEF3C7);border:2px solid #D4A017;color:#064E3B;font-size:32px;font-weight:800;letter-spacing:8px;padding:12px 28px;border-radius:12px;">
              ${otpCode}
            </span>
          </div>
          <p style="margin:16px 0 0;color:#64748B;font-size:12px;">
            Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email và không chia sẻ mã OTP cho bất kỳ ai.
          </p>
        </div>
      </div>
    `;

    try {
      await transporter.sendMail({
        from: fromAddress,
        to: toEmail,
        subject: `[${BRAND_NAME}] Mã OTP khôi phục mật khẩu: ${otpCode}`,
        html,
      });
      return { delivered: true };
    } catch (err) {
      this.logger.error(`Gmail SMTP delivery failed: ${String(err)}`);
      throw new ServiceUnavailableException({
        code: 'SMTP_DELIVERY_FAILED',
        message: 'Không thể gửi email OTP qua Gmail SMTP. Vui lòng kiểm tra cấu hình SMTP App Password.',
      });
    }
  }
}
