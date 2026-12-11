import {
  AdminUnitDto,
  buildCleanCanonicalUrl,
  PropertyDetailResponseDto,
  PropertyDto,
  PropertyStatus,
} from '@propflow/shared';
import {
  FALLBACK_CAN_THO_WARDS,
  FALLBACK_PROPERTIES,
  FALLBACK_PROVINCES,
} from './fallback-data';

const SERVER_API_URL =
  process.env.API_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://bds.lamthutuc.vn';

async function fetchApiJson<T>(path: string, revalidate = 60): Promise<T | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${SERVER_API_URL}${path}`, {
      next: { revalidate },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as { success?: boolean; data?: T };
    return json?.data ?? null;
  } catch {
    return null;
  }
}

export async function fetchProvincesServer(includeInactive = false): Promise<AdminUnitDto[]> {
  const data = await fetchApiJson<AdminUnitDto[]>(
    `/api/v1/admin-units/provinces?includeInactive=${includeInactive}`,
    300,
  );
  if (data && data.length > 0) return data;
  return includeInactive
    ? FALLBACK_PROVINCES
    : FALLBACK_PROVINCES.filter((p) => p.isActive);
}

export async function fetchWardsServer(provinceSlug: string): Promise<{
  province: AdminUnitDto;
  wards: AdminUnitDto[];
}> {
  const data = await fetchApiJson<{ province: AdminUnitDto; wards: AdminUnitDto[] }>(
    `/api/v1/admin-units/provinces/${encodeURIComponent(provinceSlug)}/wards`,
    300,
  );
  if (data) return data;
  const prov =
    FALLBACK_PROVINCES.find((p) => p.slug === provinceSlug || p.code === provinceSlug) ||
    FALLBACK_PROVINCES[0];
  return {
    province: prov,
    wards: prov.code === '92' ? FALLBACK_CAN_THO_WARDS : [],
  };
}

export async function fetchPropertiesServer(params: {
  provinceSlug?: string;
  wardSlug?: string;
  transactionType?: string;
  propertyType?: string;
  search?: string;
  priceMin?: string;
  priceMax?: string;
  sort?: string;
  limit?: number;
} = {}): Promise<PropertyDto[]> {
  const qs = new URLSearchParams();
  if (params.provinceSlug) qs.set('provinceSlug', params.provinceSlug);
  if (params.wardSlug) qs.set('wardSlug', params.wardSlug);
  if (params.transactionType) qs.set('transactionType', params.transactionType);
  if (params.propertyType) qs.set('propertyType', params.propertyType);
  if (params.search) qs.set('search', params.search);
  if (params.priceMin) qs.set('priceMin', params.priceMin);
  if (params.priceMax) qs.set('priceMax', params.priceMax);
  if (params.sort) qs.set('sort', params.sort);
  qs.set('limit', String(params.limit || 24));

  const data = await fetchApiJson<PropertyDto[]>(`/api/v1/properties?${qs.toString()}`, 60);
  if (data) return data;

  // Deterministic filtered fallback when API is offline during static build
  return FALLBACK_PROPERTIES.filter((p) => {
    if (params.provinceSlug && p.provinceSlug !== params.provinceSlug) return false;
    if (params.wardSlug && p.wardSlug !== params.wardSlug) return false;
    if (params.transactionType && p.transactionType !== params.transactionType) return false;
    if (params.propertyType && p.propertyType !== params.propertyType) return false;
    if (
      params.search &&
      !`${p.title} ${p.code} ${p.addressDetail ?? ''}`
        .toLowerCase()
        .includes(params.search.toLowerCase())
    ) {
      return false;
    }
    return true;
  }).slice(0, params.limit || 24);
}

export async function fetchPropertyBySlugServer(
  slug: string,
): Promise<PropertyDetailResponseDto | null> {
  const data = await fetchApiJson<PropertyDetailResponseDto>(
    `/api/v1/properties/slug/${encodeURIComponent(slug)}`,
    120,
  );
  if (data) return data;

  const found = FALLBACK_PROPERTIES.find((p) => p.slug === slug);
  if (!found) return null;

  const isSold = found.status === PropertyStatus.SOLD_LEASED;
  const similar = FALLBACK_PROPERTIES.filter(
    (p) => p.id !== found.id && p.status === PropertyStatus.AVAILABLE,
  ).slice(0, 6);

  return {
    property: found,
    similarProperties: similar,
    seo: {
      canonicalUrl: buildCleanCanonicalUrl(SITE_URL, `/bds/${found.slug}`),
      schemaAvailability: isSold
        ? 'https://schema.org/SoldOut'
        : 'https://schema.org/InStock',
      title: `${found.title} | Công Nghệ Bất Động Sản`,
      description: found.description.slice(0, 160),
    },
  };
}
