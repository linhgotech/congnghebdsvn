import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import { RedisService } from '../redis/redis.service';
import { computeHmacSha256 } from '../common/utils/crypto.util';

const CAPTCHA_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CAPTCHA_TTL_SECONDS = 300;

@Injectable()
export class CaptchaService {
  constructor(private readonly redis: RedisService) {}

  private get signingSecret(): string {
    return (
      process.env.JWT_ACCESS_SECRET ||
      'propflow-dev-access-secret-key-min-32-chars-change-prod'
    );
  }

  generateChallenge() {
    let code = '';
    for (let i = 0; i < 6; i++) {
      const idx = crypto.randomInt(0, CAPTCHA_ALPHABET.length);
      code += CAPTCHA_ALPHABET[idx];
    }

    const nonce = crypto.randomBytes(12).toString('hex');
    const exp = Date.now() + CAPTCHA_TTL_SECONDS * 1000;
    const answerHash = crypto
      .createHash('sha256')
      .update(`${nonce}:${code.toUpperCase()}`)
      .digest('hex');

    const payloadB64 = Buffer.from(
      JSON.stringify({ nonce, answerHash, exp }),
      'utf8',
    ).toString('base64url');
    const signature = computeHmacSha256(payloadB64, this.signingSecret);
    const captchaToken = `${payloadB64}.${signature}`;
    const svg = this.renderSvg(code);
    const svgDataUri = `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;

    return {
      captchaToken,
      svgDataUri,
      expiresInSeconds: CAPTCHA_TTL_SECONDS,
      ...(process.env.NODE_ENV === 'test' ? { _testCode: code } : {}),
    };
  }

  async verifyChallenge(
    captchaToken: string | undefined,
    captchaAnswer: string | undefined,
  ): Promise<boolean> {
    if (!captchaToken || !captchaAnswer) {
      return false;
    }

    const parts = captchaToken.split('.');
    if (parts.length !== 2) return false;
    const [payloadB64, receivedSig] = parts;

    const expectedSig = computeHmacSha256(payloadB64, this.signingSecret);
    const a = Buffer.from(expectedSig, 'utf8');
    const b = Buffer.from(receivedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return false;
    }

    try {
      const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
        nonce: string;
        answerHash: string;
        exp: number;
      };
      if (!parsed.nonce || !parsed.answerHash || Date.now() > parsed.exp) {
        return false;
      }

      const candidateHash = crypto
        .createHash('sha256')
        .update(`${parsed.nonce}:${captchaAnswer.trim().toUpperCase()}`)
        .digest('hex');
      if (candidateHash !== parsed.answerHash) {
        return false;
      }

      // Single-use replay protection
      const fresh = await this.redis.setNxWithTtl(
        `auth:captcha:used:${parsed.nonce}`,
        '1',
        CAPTCHA_TTL_SECONDS,
      );
      return fresh;
    } catch {
      return false;
    }
  }

  private renderSvg(code: string): string {
    const chars = code.split('').map((ch, idx) => {
      const x = 18 + idx * 27 + crypto.randomInt(-2, 3);
      const y = 34 + crypto.randomInt(-5, 6);
      const rot = crypto.randomInt(-18, 19);
      const fill = idx % 2 === 0 ? '#064E3B' : '#9A6B16';
      return `<text x="${x}" y="${y}" font-family="monospace, sans-serif" font-size="25" font-weight="800" fill="${fill}" transform="rotate(${rot} ${x} ${y})">${ch}</text>`;
    });

    const noiseLines = Array.from({ length: 5 }, () => {
      const x1 = crypto.randomInt(0, 50);
      const y1 = crypto.randomInt(4, 48);
      const x2 = crypto.randomInt(140, 190);
      const y2 = crypto.randomInt(4, 48);
      const stroke = crypto.randomInt(0, 2) === 0 ? '#D4A017' : '#059669';
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="1.3" opacity="0.45"/>`;
    });

    return [
      '<svg xmlns="http://www.w3.org/2000/svg" width="190" height="52" viewBox="0 0 190 52">',
      '<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FAF7F2"/><stop offset="100%" stop-color="#F1E7D2"/></linearGradient></defs>',
      '<rect width="190" height="52" rx="10" fill="url(#bg)" stroke="#D4A017" stroke-width="1.5"/>',
      ...noiseLines,
      ...chars,
      '</svg>',
    ].join('');
  }
}
