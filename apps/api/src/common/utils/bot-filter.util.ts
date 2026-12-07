import * as crypto from 'crypto';

const BOT_USER_AGENT_REGEX =
  /(bot|crawler|spider|slurp|mediapartners|headlesschrome|phantomjs|selenium|puppeteer|playwright|curl|wget|python-requests|python-urllib|scrapy|httpclient|lighthouse|gtmetrix|pingdom|ahrefs|semrush|mj12bot|dotbot|bytespider|gptbot|claudebot)/i;

export function isBotUserAgent(userAgent?: string | null): boolean {
  if (!userAgent || userAgent.trim().length < 8) {
    return true;
  }
  return BOT_USER_AGENT_REGEX.test(userAgent);
}

export function buildVisitorHash(ip: string, userAgent: string, visitorId?: string): string {
  const basis = visitorId
    ? `vid:${visitorId}:${ip}`
    : `ua:${ip}:${userAgent.slice(0, 120)}`;
  return crypto.createHash('sha256').update(basis).digest('hex').slice(0, 32);
}
