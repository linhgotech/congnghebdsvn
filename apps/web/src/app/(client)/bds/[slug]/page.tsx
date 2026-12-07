import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  Bath,
  BedDouble,
  ChevronRight,
  Compass,
  Layers,
  MapPin,
  Maximize2,
  Route,
  ShieldCheck,
} from 'lucide-react';
import {
  formatVndPrice,
  getCategorySlugForProperty,
  PROPERTY_STATUS_LABELS,
  PROPERTY_TYPE_LABELS,
  PropertyStatus,
} from '@propflow/shared';
import { fetchPropertyBySlugServer } from '@/lib/server-api';
import { PropertyCard } from '@/components/client/PropertyCard';
import {
  LoanCalculator,
  PropertyLeadSidebar,
  ViewTracker,
} from '@/components/client/PropertyDetailInteractions';
import { AiLeadChatWidget } from '@/components/client/AiLeadChatWidget';
import { StatusBadge } from '@/components/ui/UiPrimitives';

export const revalidate = 120;

interface DetailPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: DetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const detail = await fetchPropertyBySlugServer(slug);
  if (!detail) {
    return { title: 'Không tìm thấy bất động sản' };
  }

  return {
    title: detail.seo.title,
    description: detail.seo.description,
    alternates: {
      canonical: detail.seo.canonicalUrl,
    },
    openGraph: {
      title: detail.seo.title,
      description: detail.seo.description,
      images: detail.property.images[0] ? [{ url: detail.property.images[0] }] : [],
    },
  };
}

export default async function PropertyDetailPage({ params, searchParams }: DetailPageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  const detail = await fetchPropertyBySlugServer(slug);

  if (!detail) {
    notFound();
  }

  const { property, similarProperties, seo } = detail;
  const isSold = property.status === PropertyStatus.SOLD_LEASED;
  const trackingShortCode = typeof sp.tc === 'string' ? sp.tc : typeof sp.utm_content === 'string' ? sp.utm_content : null;
  const utmSource = typeof sp.utm_source === 'string' ? sp.utm_source : 'website';

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://propflow.vn';
  const provinceSlug = property.provinceSlug || 'can-tho';
  const wardSlug = property.wardSlug || 'ninh-kieu';
  const categorySlug = getCategorySlugForProperty(property.transactionType, property.propertyType);

  // JSON-LD RealEstateListing (Zero-404 Equity: SoldOut for SOLD_LEASED)
  const listingJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: property.title,
    description: property.description,
    url: seo.canonicalUrl,
    datePosted: property.createdAt,
    image: property.images,
    offers: {
      '@type': 'Offer',
      price: property.priceVnd,
      priceCurrency: 'VND',
      availability: seo.schemaAvailability,
      url: seo.canonicalUrl,
    },
    address: {
      '@type': 'PostalAddress',
      streetAddress: property.addressDetail || property.wardName,
      addressLocality: property.wardName || property.wardCode,
      addressRegion: property.provinceName || 'TP. Cần Thơ',
      addressCountry: 'VN',
    },
    floorSize: {
      '@type': 'QuantitativeValue',
      value: property.areaM2,
      unitCode: 'MTK',
    },
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: siteUrl },
      {
        '@type': 'ListItem',
        position: 2,
        name: property.provinceName || 'TP. Cần Thơ',
        item: `${siteUrl}/${provinceSlug}`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: property.wardName || property.wardCode,
        item: `${siteUrl}/${provinceSlug}/${categorySlug}/${wardSlug}`,
      },
      {
        '@type': 'ListItem',
        position: 4,
        name: property.code,
        item: seo.canonicalUrl,
      },
    ],
  };

  const gallery =
    property.images.length > 0
      ? property.images
      : ['https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80'];

  return (
    <div className="container-grid py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(listingJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      {/* Anti-bot Verified View Tracker (fires VERIFIED_VIEW only after >= 5 seconds dwell time) */}
      <ViewTracker
        propertyId={property.id}
        trackingShortCode={trackingShortCode}
        utmSource={utmSource}
      />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-600">
        <Link href="/" className="hover:text-primary">
          Trang chủ
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
        <Link href={`/${provinceSlug}`} className="hover:text-primary">
          {property.provinceName || 'TP. Cần Thơ'}
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
        <Link href={`/${provinceSlug}/${categorySlug}/${wardSlug}`} className="hover:text-primary">
          {property.wardName || property.wardCode}
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
        <span className="font-bold text-slate-900">{property.code}</span>
      </nav>

      {/* Zero-404 Equity Banner for SOLD_LEASED */}
      {isSold && (
        <div className="mb-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="font-heading text-sm font-bold text-amber-950">
                Bất động sản này đã giao dịch (SoldOut)
              </p>
              <p className="mt-0.5 text-xs text-amber-900">
                Thông tin được giữ lại để quý khách tham khảo mặt bằng giá khu vực. Xem ngay{' '}
                <strong>{similarProperties.length} bất động sản tương tự (±15% giá)</strong> đang mở
                bán bên dưới!
              </p>
            </div>
          </div>
          <a
            href="#similar-properties"
            className="shrink-0 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-800"
          >
            Xem căn tương tự ↓
          </a>
        </div>
      )}

      {/* Bento Photo Gallery */}
      <div className="grid gap-3 overflow-hidden rounded-2xl md:grid-cols-12">
        <div className="relative aspect-[16/10] bg-slate-200 md:col-span-8 md:aspect-[16/9]">
          <Image
            src={gallery[0]}
            alt={property.title}
            fill
            priority
            sizes="(max-width: 768px) 100vw, 66vw"
            className="object-cover"
          />
          <div className="absolute left-4 top-4 flex flex-wrap gap-2">
            <StatusBadge variant="primary" className="bg-white/95">
              {PROPERTY_TYPE_LABELS[property.propertyType]}
            </StatusBadge>
            <StatusBadge
              variant={isSold ? 'danger' : 'success'}
              className={isSold ? 'bg-red-600 text-white border-red-700' : 'bg-emerald-600 text-white border-emerald-700'}
            >
              {PROPERTY_STATUS_LABELS[property.status]}
            </StatusBadge>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 md:col-span-4 md:grid-cols-1">
          {[gallery[1] || gallery[0], gallery[2] || gallery[0]].map((img, i) => (
            <div key={i} className="relative aspect-[16/10] overflow-hidden rounded-xl bg-slate-200 md:aspect-auto md:h-full">
              <Image
                src={img}
                alt={`${property.title} - ảnh ${i + 2}`}
                fill
                sizes="(max-width: 768px) 50vw, 33vw"
                className="object-cover"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Main Two-Column Content */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-extrabold text-primary">
                MÃ BĐS: {property.code}
              </span>
              {property.legalStatus && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                  <ShieldCheck className="h-4 w-4" />
                  {property.legalStatus}
                </span>
              )}
            </div>

            <h1 className="mt-3 font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
              {property.title}
            </h1>

            <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-slate-600">
              <MapPin className="h-4 w-4 shrink-0 text-primary" />
              {property.addressDetail || `${property.wardName}, ${property.provinceName}`}
            </p>

            {/* Golden Specs Bar */}
            <div className="mt-6 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Mức giá niêm yết</p>
                <p className="mt-0.5 font-heading text-xl font-extrabold text-primary tabular-nums">
                  {formatVndPrice(property.priceVnd, property.transactionType)}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Diện tích</p>
                <p className="mt-0.5 flex items-center gap-1 font-heading text-lg font-bold text-slate-900 tabular-nums">
                  <Maximize2 className="h-4 w-4 text-primary" />
                  {property.areaM2} m²
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Đơn giá / m²</p>
                <p className="mt-0.5 font-heading text-lg font-bold text-slate-900 tabular-nums">
                  {property.areaM2 > 0
                    ? `${Math.round(property.priceVnd / property.areaM2 / 1_000_000)} tr/m²`
                    : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Lộ giới</p>
                <p className="mt-0.5 flex items-center gap-1 font-heading text-lg font-bold text-slate-900 tabular-nums">
                  <Route className="h-4 w-4 text-primary" />
                  {property.roadWidthM ? `${property.roadWidthM}m` : 'Ô tô tới cửa'}
                </p>
              </div>
            </div>

            {/* Secondary Specs */}
            <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold text-slate-700">
              {property.bedrooms !== null && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 tabular-nums">
                  <BedDouble className="h-4 w-4 text-slate-500" />
                  {property.bedrooms} Phòng ngủ
                </span>
              )}
              {property.bathrooms !== null && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 tabular-nums">
                  <Bath className="h-4 w-4 text-slate-500" />
                  {property.bathrooms} WC
                </span>
              )}
              {property.floors !== null && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 tabular-nums">
                  <Layers className="h-4 w-4 text-slate-500" />
                  {property.floors} Tầng
                </span>
              )}
              {property.direction && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5">
                  <Compass className="h-4 w-4 text-slate-500" />
                  Hướng {property.direction}
                </span>
              )}
            </div>

            {/* Description */}
            <div className="mt-6 border-t border-slate-100 pt-5">
              <h2 className="font-heading text-lg font-bold text-slate-900">
                Thông tin chi tiết & Ưu điểm nổi bật
              </h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {property.description}
              </p>
            </div>
          </div>

          <LoanCalculator
            priceVnd={property.priceVnd}
            transactionType={property.transactionType}
          />
        </div>

        {/* Sticky Lead Sidebar (No raw phone in SSR HTML!) */}
        <div className="lg:col-span-4">
          <div className="sticky top-20">
            <PropertyLeadSidebar
              propertyId={property.id}
              propertyCode={property.code}
              priceVnd={property.priceVnd}
              provinceCode={property.provinceCode}
              wardCode={property.wardCode}
              trackingShortCode={trackingShortCode}
              utmSource={utmSource}
            />
          </div>
        </div>
      </div>

      {/* Similar Properties (±15% Price — Essential for Zero-404 Equity on SOLD_LEASED) */}
      <section id="similar-properties" className="mt-14">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
              {isSold ? 'Thay thế tốt nhất cùng khu vực' : 'Gợi ý cùng phân khúc (±15% giá)'}
            </p>
            <h2 className="mt-1 font-heading text-2xl font-extrabold text-slate-900">
              6 Bất động sản tương tự đang mở giao dịch
            </h2>
          </div>
        </div>

        <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {similarProperties.slice(0, 6).map((sim) => (
            <PropertyCard key={sim.id} property={sim} />
          ))}
        </div>
      </section>

      <AiLeadChatWidget
        propertyId={property.id}
        propertyTitle={property.title}
        propertyCode={property.code}
      />
    </div>
  );
}
