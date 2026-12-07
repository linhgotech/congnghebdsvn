import * as crypto from 'crypto';

const DEFAULT_DEV_HEX_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

function resolveAesKey(): Buffer {
  const raw = process.env.CHANNEL_ENCRYPTION_KEY || DEFAULT_DEV_HEX_KEY;
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, 'hex');
  }
  return crypto.createHash('sha256').update(raw).digest();
}

export function encryptAes256Gcm(plaintext: string): string {
  const key = resolveAesKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptAes256Gcm(ciphertext: string): string {
  const parts = ciphertext.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid AES-256-GCM ciphertext format');
  }
  const [ivHex, tagHex, dataHex] = parts;
  const key = resolveAesKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function computeHmacSha256(payload: string | Buffer, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

export function verifyHmacSha256(
  payload: string | Buffer,
  receivedSignature: string | undefined,
  secret: string,
): boolean {
  if (!receivedSignature || !secret) {
    return false;
  }
  const normalized = receivedSignature.replace(/^sha256=/i, '').trim();
  const expected = computeHmacSha256(payload, secret);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(normalized, 'utf8');
  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export function generateTrackingShortCode(prefix = 'PF'): string {
  const randomPart = crypto.randomBytes(5).toString('hex').toUpperCase();
  return `${prefix}${randomPart}`;
}
