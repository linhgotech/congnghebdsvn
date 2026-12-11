import {
  ChannelCode,
  DemandHorizon,
  DemandStatus,
  LeadTier,
  PropertyStatus,
  PropertyType,
  TransactionType,
} from './enums';

export const VN_PHONE_REGEX = /^0\d{9}$/;
export const GMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;

export const PAGE_SIZE_OPTIONS = [5, 10, 20, 50] as const;
export type PageSizeOption = (typeof PAGE_SIZE_OPTIONS)[number];

export const AUTH_MAX_FAILED_ATTEMPTS = 3;
export const AUTH_LOCKOUT_SECONDS = 5;

export const BRAND_NAME = 'Công Nghệ Bất Động Sản';
export const BRAND_FULL_TITLE = 'Công Nghệ Bất Động Sản - Cần Thơ & 34 Tỉnh Thành';
export const DEFAULT_PROVINCE_CODE = '92';
export const DEFAULT_PROVINCE_SLUG = 'can-tho';
export const MIN_VERIFIED_VIEW_DWELL_MS = 5000;
export const FUTURE_REMINDER_LEAD_DAYS = 14;
export const REVEAL_PHONE_RATE_LIMIT = 15;
export const REVEAL_PHONE_WINDOW_MS = 60 * 60 * 1000;

export const SYNDICATION_RETRY_DELAYS_MS = [10_000, 30_000, 90_000] as const;

export const ALLOWED_PROPERTY_STATUS_TRANSITIONS: Record<PropertyStatus, PropertyStatus[]> = {
  [PropertyStatus.DRAFT]: [PropertyStatus.AVAILABLE, PropertyStatus.OFF_MARKET],
  [PropertyStatus.AVAILABLE]: [
    PropertyStatus.RESERVED_DEPOSIT,
    PropertyStatus.SOLD_LEASED,
    PropertyStatus.OFF_MARKET,
    PropertyStatus.DRAFT,
  ],
  [PropertyStatus.RESERVED_DEPOSIT]: [
    PropertyStatus.AVAILABLE,
    PropertyStatus.SOLD_LEASED,
    PropertyStatus.OFF_MARKET,
  ],
  [PropertyStatus.SOLD_LEASED]: [PropertyStatus.OFF_MARKET, PropertyStatus.AVAILABLE],
  [PropertyStatus.OFF_MARKET]: [PropertyStatus.DRAFT, PropertyStatus.AVAILABLE],
};

export const PROPERTY_STATUS_LABELS: Record<PropertyStatus, string> = {
  [PropertyStatus.DRAFT]: 'Bản nháp',
  [PropertyStatus.AVAILABLE]: 'Đang mở bán / cho thuê',
  [PropertyStatus.RESERVED_DEPOSIT]: 'Đã nhận cọc',
  [PropertyStatus.SOLD_LEASED]: 'Đã giao dịch',
  [PropertyStatus.OFF_MARKET]: 'Ngừng giao dịch',
};

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  [PropertyType.TOWNHOUSE]: 'Nhà phố',
  [PropertyType.LAND]: 'Đất nền',
  [PropertyType.VILLA]: 'Biệt thự',
  [PropertyType.APARTMENT]: 'Căn hộ chung cư',
  [PropertyType.SHOPHOUSE]: 'Shophouse',
  [PropertyType.COMMERCIAL]: 'Mặt bằng kinh doanh',
};

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  [TransactionType.SALE]: 'Mua bán',
  [TransactionType.RENT]: 'Cho thuê',
};

export const CHANNEL_LABELS: Record<ChannelCode, string> = {
  [ChannelCode.WEBSITE]: 'Website SEO PropFlow',
  [ChannelCode.FACEBOOK_PAGE]: 'Facebook Page',
  [ChannelCode.ZALO_OA]: 'Zalo OA',
  [ChannelCode.PORTAL_BDS]: 'Cổng tin BĐS',
};

export const HORIZON_LABELS: Record<DemandHorizon, string> = {
  [DemandHorizon.PAST]: 'Quá khứ',
  [DemandHorizon.PRESENT]: 'Hiện tại',
  [DemandHorizon.FUTURE]: 'Tương lai',
};

export const DEMAND_STATUS_LABELS: Record<DemandStatus, string> = {
  [DemandStatus.ACTIVE]: 'Đang tìm kiếm',
  [DemandStatus.FULFILLED]: 'Đã giao dịch',
  [DemandStatus.DROPPED]: 'Đã hủy nhu cầu',
  [DemandStatus.SCHEDULED]: 'Đã lên lịch nuôi dưỡng',
};

export const LEGAL_STATUS_OPTIONS = [
  'Sổ hồng riêng hoàn công',
  'Sổ đỏ thổ cư 100%',
  'Hợp đồng mua bán chủ đầu tư',
  'Đang chờ cấp sổ hồng',
] as const;

export interface GeoCategoryDefinition {
  slug: string;
  label: string;
  transactionType: TransactionType;
  propertyType: PropertyType;
}

export const GEO_CATEGORIES: GeoCategoryDefinition[] = [
  {
    slug: 'ban-nha-pho',
    label: 'Bán nhà phố',
    transactionType: TransactionType.SALE,
    propertyType: PropertyType.TOWNHOUSE,
  },
  {
    slug: 'ban-dat-nen',
    label: 'Bán đất nền',
    transactionType: TransactionType.SALE,
    propertyType: PropertyType.LAND,
  },
  {
    slug: 'ban-biet-thu',
    label: 'Bán biệt thự',
    transactionType: TransactionType.SALE,
    propertyType: PropertyType.VILLA,
  },
  {
    slug: 'ban-can-ho',
    label: 'Bán căn hộ',
    transactionType: TransactionType.SALE,
    propertyType: PropertyType.APARTMENT,
  },
  {
    slug: 'ban-shophouse',
    label: 'Bán shophouse',
    transactionType: TransactionType.SALE,
    propertyType: PropertyType.SHOPHOUSE,
  },
  {
    slug: 'cho-thue-nha-pho',
    label: 'Cho thuê nhà phố',
    transactionType: TransactionType.RENT,
    propertyType: PropertyType.TOWNHOUSE,
  },
  {
    slug: 'cho-thue-mat-bang',
    label: 'Cho thuê mặt bằng',
    transactionType: TransactionType.RENT,
    propertyType: PropertyType.COMMERCIAL,
  },
  {
    slug: 'cho-thue-can-ho',
    label: 'Cho thuê căn hộ',
    transactionType: TransactionType.RENT,
    propertyType: PropertyType.APARTMENT,
  },
];

export function resolveGeoCategory(slug: string): GeoCategoryDefinition | undefined {
  return GEO_CATEGORIES.find((item) => item.slug === slug);
}

export function getCategorySlugForProperty(
  transactionType: TransactionType,
  propertyType: PropertyType,
): string {
  const match = GEO_CATEGORIES.find(
    (c) => c.transactionType === transactionType && c.propertyType === propertyType,
  );
  if (match) return match.slug;
  return transactionType === TransactionType.SALE ? 'ban-nha-pho' : 'cho-thue-nha-pho';
}

export interface LeadScoreInput {
  phone: string;
  horizon: DemandHorizon;
  requestedViewingOrLegal?: boolean;
  budgetMaxVnd?: number | null;
  targetPropertyPriceVnd?: number | null;
  deepEngagement?: boolean;
  futureMonthsAhead?: number | null;
}

export interface LeadScoreResult {
  score: number;
  tier: LeadTier;
  recommendedDemandStatus: DemandStatus;
  breakdown: Array<{ rule: string; points: number }>;
}

export function calculateLeadScore(input: LeadScoreInput): LeadScoreResult {
  const breakdown: Array<{ rule: string; points: number }> = [];
  let score = 0;

  if (VN_PHONE_REGEX.test(input.phone.trim())) {
    score += 15;
    breakdown.push({ rule: 'VALID_VN_PHONE', points: 15 });
  }

  if (input.requestedViewingOrLegal) {
    score += 40;
    breakdown.push({ rule: 'VIEWING_OR_LEGAL_REQUEST', points: 40 });
  }

  if (
    input.horizon === DemandHorizon.PRESENT &&
    input.budgetMaxVnd &&
    input.targetPropertyPriceVnd &&
    input.targetPropertyPriceVnd > 0 &&
    input.budgetMaxVnd >= input.targetPropertyPriceVnd * 0.85
  ) {
    score += 25;
    breakdown.push({ rule: 'BUDGET_MATCH_85_PRESENT', points: 25 });
  }

  if (input.deepEngagement) {
    score += 15;
    breakdown.push({ rule: 'DEEP_ENGAGEMENT', points: 15 });
  }

  if (input.horizon === DemandHorizon.FUTURE) {
    const months = input.futureMonthsAhead ?? 6;
    if (months >= 3 && months <= 12) {
      score += 10;
      breakdown.push({ rule: 'FUTURE_HORIZON_3_12M', points: 10 });
    } else {
      score += 10;
      breakdown.push({ rule: 'FUTURE_HORIZON_PLANNED', points: 10 });
    }
  }

  const tier: LeadTier =
    score >= 80 ? LeadTier.HOT : score >= 45 ? LeadTier.WARM : LeadTier.COLD;

  const recommendedDemandStatus: DemandStatus =
    input.horizon === DemandHorizon.FUTURE
      ? DemandStatus.SCHEDULED
      : input.horizon === DemandHorizon.PAST
        ? DemandStatus.FULFILLED
        : DemandStatus.ACTIVE;

  return {
    score,
    tier,
    recommendedDemandStatus,
    breakdown,
  };
}

export function slugifyVietnamese(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

export function buildPropertySlug(title: string, code: string): string {
  const base = slugifyVietnamese(title);
  const codeSlug = slugifyVietnamese(code);
  if (base.endsWith(`-${codeSlug}`)) {
    return base;
  }
  return `${base}-${codeSlug}`;
}

export function buildCleanCanonicalUrl(baseUrl: string, pathname: string, rawSearch?: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const url = new URL(`${cleanBase}${cleanPath}`);

  if (rawSearch) {
    const params = new URLSearchParams(rawSearch);
    const forbiddenPrefixes = ['utm_'];
    const forbiddenKeys = new Set(['ref', 'sort', 'fbclid', 'gclid', 'zarsrc']);
    for (const [key, val] of params.entries()) {
      const lower = key.toLowerCase();
      const isForbidden =
        forbiddenKeys.has(lower) || forbiddenPrefixes.some((prefix) => lower.startsWith(prefix));
      if (!isForbidden && val.trim() !== '') {
        url.searchParams.set(key, val);
      }
    }
  }

  return url.toString();
}

export function formatVndPrice(priceVnd: number | string | bigint, transactionType?: TransactionType): string {
  const numeric = typeof priceVnd === 'bigint' ? Number(priceVnd) : Number(priceVnd);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return 'Thỏa thuận';
  }
  const suffix = transactionType === TransactionType.RENT ? '/tháng' : '';
  if (numeric >= 1_000_000_000) {
    const ty = numeric / 1_000_000_000;
    const formatted = ty % 1 === 0 ? ty.toFixed(0) : ty.toFixed(2).replace(/\.?0+$/, '');
    return `${formatted} tỷ${suffix}`;
  }
  if (numeric >= 1_000_000) {
    const trieu = numeric / 1_000_000;
    const formatted = trieu % 1 === 0 ? trieu.toFixed(0) : trieu.toFixed(1).replace(/\.0$/, '');
    return `${formatted} triệu${suffix}`;
  }
  return `${numeric.toLocaleString('vi-VN')} đ${suffix}`;
}
