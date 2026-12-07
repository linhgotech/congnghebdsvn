import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, Filter } from 'lucide-react';
import {
  buildCleanCanonicalUrl,
  GEO_CATEGORIES,
  resolveGeoCategory,
} from '@propflow/shared';
import { fetchPropertiesServer, fetchWardsServer } from '@/lib/server-api';
import { PropertyCard } from '@/components/client/PropertyCard';
import { DynamicInteractiveSplitMap } from '@/components/client/DynamicClientCharts';
import { AiLeadChatWidget } from '@/components/client/AiLeadChatWidget';
import { EmptyState } from '@/components/ui/UiPrimitives';

export const revalidate = 60;

interface PageProps {
  params: Promise<{ province: string; filters?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function parseGeoSegments(filters?: string[]) {
  const first = filters?.[0];
  const second = filters?.[1];
  const category = first ? resolveGeoCategory(first) : undefined;
  const wardSlug = category ? second : first;
  return { category, wardSlug };
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { province, filters } = await params;
  const sp = await searchParams;
  const { category, wardSlug } = parseGeoSegments(filters);
  const { province: provInfo, wards } = await fetchWardsServer(province);
  const wardInfo = wards.find((w) => w.slug === wardSlug);

  const pathSegments = [province, ...(category ? [category.slug] : []), ...(wardSlug ? [wardSlug] : [])];
  const pathname = `/${pathSegments.join('/')}`;
  const rawQuery = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (typeof v === 'string') rawQuery.set(k, v);
  }
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://propflow.vn';
  const canonical = buildCleanCanonicalUrl(siteUrl, pathname, rawQuery.toString());

  const titleParts = [
    category?.label || 'Mua bán & Cho thuê Bất động sản',
    wardInfo?.name,
    provInfo.name,
  ].filter(Boolean);

  return {
    title: titleParts.join(' tại '),
    description: `Danh sách ${titleParts.join(' ')} pháp lý minh bạch, cập nhật giá thực tế và bản đồ tương tác trên PropFlow VN.`,
    alternates: { canonical },
  };
}

export default async function GeoSiloListingPage({ params, searchParams }: PageProps) {
  const { province, filters } = await params;
  const sp = await searchParams;
  const { category, wardSlug } = parseGeoSegments(filters);

  const q = typeof sp.q === 'string' ? sp.q : undefined;
  const sort = typeof sp.sort === 'string' ? sp.sort : 'newest';

  const [{ province: provInfo, wards }, properties] = await Promise.all([
    fetchWardsServer(province),
    fetchPropertiesServer({
      provinceSlug: province,
      wardSlug,
      transactionType: category?.transactionType,
      propertyType: category?.propertyType,
      search: q,
      sort,
      limit: 30,
    }),
  ]);

  const wardInfo = wards.find((w) => w.slug === wardSlug);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://propflow.vn';

  const heading = [
    category?.label || 'Bất động sản',
    wardInfo ? wardInfo.name : null,
    provInfo.name,
  ]
    .filter(Boolean)
    .join(' · ');

  // Structured Data: BreadcrumbList + FAQPage (Agent 4 Technical SEO)
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: provInfo.name, item: `${siteUrl}/${provInfo.slug}` },
      ...(category
        ? [
            {
              '@type': 'ListItem',
              position: 3,
              name: category.label,
              item: `${siteUrl}/${provInfo.slug}/${category.slug}`,
            },
          ]
        : []),
      ...(wardInfo
        ? [
            {
              '@type': 'ListItem',
              position: category ? 4 : 3,
              name: wardInfo.name,
              item: `${siteUrl}/${provInfo.slug}/${category ? `${category.slug}/` : ''}${wardInfo.slug}`,
            },
          ]
        : []),
    ],
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: `Giá bất động sản tại ${wardInfo?.name || provInfo.name} hiện nay khoảng bao nhiêu?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `Thị trường ${wardInfo?.name || provInfo.name} có mức giá phổ biến từ 18 triệu đến 65 triệu/m² tùy vị trí trục đường và loại hình nhà phố, đất nền hay shophouse. Toàn bộ tin đăng trên PropFlow VN đều cập nhật giá thực tế theo thời gian thực.`,
        },
      },
      {
        '@type': 'Question',
        name: `Mua nhà đất tại ${provInfo.name} qua PropFlow VN có được hỗ trợ kiểm tra pháp lý và vay ngân hàng không?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Có. Mọi tin mở bán trên PropFlow VN đều bắt buộc có tình trạng pháp lý rõ ràng (sổ hồng riêng/sổ đỏ thổ cư) và hỗ trợ vay ngân hàng tối đa 70% trong 20–25 năm.',
        },
      },
    ],
  };

  return (
    <div className="container-grid py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      {/* SEO Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-600">
        <Link href="/" className="hover:text-primary">
          Trang chủ
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
        <Link href={`/${provInfo.slug}`} className="hover:text-primary">
          {provInfo.name}
        </Link>
        {category && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <Link href={`/${provInfo.slug}/${category.slug}`} className="hover:text-primary">
              {category.label}
            </Link>
          </>
        )}
        {wardInfo && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-bold text-slate-900">{wardInfo.name}</span>
          </>
        )}
      </nav>

      {/* Page Title & Quick Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-slate-900">{heading}</h1>
            <p className="mt-1 text-sm text-slate-600 tabular-nums">
              Hiển thị <strong>{properties.length}</strong> bất động sản đã kiểm duyệt pháp lý
              {q ? ` cho từ khóa "${q}"` : ''}.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {GEO_CATEGORIES.slice(0, 5).map((cat) => {
              const active = category?.slug === cat.slug;
              const targetHref = wardSlug
                ? `/${provInfo.slug}/${cat.slug}/${wardSlug}`
                : `/${provInfo.slug}/${cat.slug}`;
              return (
                <Link
                  key={cat.slug}
                  href={targetHref}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-primary bg-primary text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-primary hover:text-primary'
                  }`}
                >
                  {cat.label}
                </Link>
              );
            })}
          </div>
        </div>

        {/* Ward Pills */}
        {wards.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500">
              <Filter className="h-3.5 w-3.5" />
              Phường/Xã:
            </span>
            <Link
              href={category ? `/${provInfo.slug}/${category.slug}` : `/${provInfo.slug}`}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                !wardSlug
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Tất cả
            </Link>
            {wards.map((w) => {
              const active = wardSlug === w.slug;
              const href = category
                ? `/${provInfo.slug}/${category.slug}/${w.slug}`
                : `/${provInfo.slug}/ban-nha-pho/${w.slug}`;
              return (
                <Link
                  key={w.code}
                  href={href}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? 'bg-primary text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-primary'
                  }`}
                >
                  {w.name}
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Split View: Listings + Interactive Map */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {properties.length === 0 ? (
            <EmptyState
              title="Chưa có bất động sản khớp bộ lọc hiện tại"
              description="Hãy mở rộng khu vực lân cận tại TP. Cần Thơ hoặc để lại nhu cầu với Trợ lý AI để nhận cảnh báo ngay khi có căn mới."
              ctaLabel="Xem toàn bộ BĐS Cần Thơ"
              ctaHref="/can-tho"
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {properties.map((prop, idx) => (
                <PropertyCard key={prop.id} property={prop} priority={idx < 2} />
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="sticky top-20">
            <DynamicInteractiveSplitMap properties={properties} />
          </div>
        </div>
      </div>

      {/* SEO FAQ Block */}
      <section className="mt-12 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="font-heading text-lg font-bold text-slate-900">
          Câu hỏi thường gặp về {heading}
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {faqJsonLd.mainEntity.map((qa) => (
            <div key={qa.name} className="rounded-xl bg-slate-50 p-4">
              <h3 className="font-heading text-sm font-bold text-slate-900">{qa.name}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{qa.acceptedAnswer.text}</p>
            </div>
          ))}
        </div>
      </section>

      <AiLeadChatWidget />
    </div>
  );
}
