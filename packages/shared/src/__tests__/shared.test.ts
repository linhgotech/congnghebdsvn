import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCleanCanonicalUrl,
  buildPropertySlug,
  calculateLeadScore,
  DemandHorizon,
  DemandStatus,
  formatVndPrice,
  LeadTier,
} from '../index';

test('calculateLeadScore classifies HOT lead >= 80 points', () => {
  const result = calculateLeadScore({
    phone: '0912345678',
    horizon: DemandHorizon.PRESENT,
    requestedViewingOrLegal: true,
    budgetMaxVnd: 4_500_000_000,
    targetPropertyPriceVnd: 5_000_000_000,
    deepEngagement: true,
  });

  assert.equal(result.score, 95);
  assert.equal(result.tier, LeadTier.HOT);
  assert.equal(result.recommendedDemandStatus, DemandStatus.ACTIVE);
});

test('calculateLeadScore marks FUTURE demand as SCHEDULED with +10 points', () => {
  const result = calculateLeadScore({
    phone: '0987654321',
    horizon: DemandHorizon.FUTURE,
    futureMonthsAhead: 6,
  });

  assert.equal(result.score, 25);
  assert.equal(result.tier, LeadTier.COLD);
  assert.equal(result.recommendedDemandStatus, DemandStatus.SCHEDULED);
});

test('buildCleanCanonicalUrl strips utm, ref, and sort parameters', () => {
  const url = buildCleanCanonicalUrl(
    'https://propflow.vn',
    '/can-tho/ban-nha-pho/ninh-kieu',
    'utm_source=facebook&utm_campaign=ct&ref=zalo&sort=price_asc&page=2',
  );
  assert.equal(url, 'https://propflow.vn/can-tho/ban-nha-pho/ninh-kieu?page=2');
});

test('buildPropertySlug produces SEO friendly slug with immutable code suffix', () => {
  const slug = buildPropertySlug('Bán Nhà Phố KDC Hồng Phát Ninh Kiều', 'CT00124');
  assert.equal(slug, 'ban-nha-pho-kdc-hong-phat-ninh-kieu-ct00124');
});

test('formatVndPrice formats billions and millions accurately', () => {
  assert.equal(formatVndPrice(4_850_000_000), '4.85 tỷ');
  assert.equal(formatVndPrice(18_000_000), '18 triệu');
});
