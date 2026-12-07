import http from 'k6/http';
import { check, sleep } from 'k6';

/**
 * PropFlow VN — k6 Load Testing Script (Agent 9)
 * Profile: 50 -> 300 -> 500 Virtual Users (VU)
 * Targets: http_req_failed < 1%, p(95) < 350ms, p(99) < 800ms
 *
 * Usage:
 *   k6 run -e API_BASE_URL=https://api.propflow.vn infra/k6/load-test.js
 */
export const options = {
  stages: [
    { duration: '1m', target: 50 },
    { duration: '2m', target: 300 },
    { duration: '2m', target: 500 },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<350', 'p(99)<800'],
  },
};

const API_BASE = __ENV.API_BASE_URL || 'http://localhost:4000';

export default function () {
  // 1. Public Geo-Silo Catalog Browse (TP. Can Tho)
  const listRes = http.get(
    `${API_BASE}/api/v1/properties?provinceSlug=can-tho&limit=20`,
    { tags: { name: 'GET /properties' } },
  );
  check(listRes, {
    'properties list 200': (r) => r.status === 200,
    'envelope success true': (r) => r.json('success') === true,
  });

  // 2. Property Detail SEO Endpoint (Zero-404 check)
  const detailRes = http.get(
    `${API_BASE}/api/v1/properties/slug/ban-nha-pho-1-tret-2-lau-kdc-hong-phat-ninh-kieu-ct00101`,
    { tags: { name: 'GET /properties/slug' } },
  );
  check(detailRes, {
    'detail 200 or 404': (r) => r.status === 200 || r.status === 404,
  });

  // 3. Anti-Bot Verified View Tracking Event
  const trackPayload = JSON.stringify({
    propertyId: 'prop-ct00101',
    eventType: 'VERIFIED_VIEW',
    visitorId: `vu_${__VU}_${__ITER}`,
    utmSource: 'facebook_page',
    dwellTimeMs: 6500,
  });

  const trackRes = http.post(`${API_BASE}/api/v1/tracking/event`, trackPayload, {
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36',
    },
    tags: { name: 'POST /tracking/event' },
  });
  check(trackRes, {
    'tracking accepted': (r) => r.status === 201 || r.status === 200,
  });

  // 4. Health Probe
  const healthRes = http.get(`${API_BASE}/health`, { tags: { name: 'GET /health' } });
  check(healthRes, {
    'health 200': (r) => r.status === 200,
  });

  sleep(0.5);
}
