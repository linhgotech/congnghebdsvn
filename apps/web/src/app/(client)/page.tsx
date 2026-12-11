import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { PropertyStatus } from '@propflow/shared';
import {
  fetchPropertiesServer,
  fetchProvincesServer,
  fetchWardsServer,
} from '@/lib/server-api';
import { HeroSearchBar } from '@/components/client/HeroSearchBar';
import { PropertyCard } from '@/components/client/PropertyCard';
import { DynamicCanThoPriceChart } from '@/components/client/DynamicClientCharts';
import { AiLeadChatWidget } from '@/components/client/AiLeadChatWidget';

export const revalidate = 60;

export default async function ClientHomePage() {
  const [provinces, canThoData, properties] = await Promise.all([
    fetchProvincesServer(false),
    fetchWardsServer('can-tho'),
    fetchPropertiesServer({ provinceSlug: 'can-tho', limit: 9 }),
  ]);

  const featured = properties
    .filter((p) => p.status === PropertyStatus.AVAILABLE)
    .slice(0, 6);

  const quickGeoLinks = [
    { label: 'Nhà phố Ninh Kiều', href: '/can-tho/ban-nha-pho/ninh-kieu' },
    { label: 'Nhà phố Hưng Phú', href: '/can-tho/ban-nha-pho/hung-phu' },
    { label: 'Đất nền Bình Thủy', href: '/can-tho/ban-dat-nen/binh-thuy' },
    { label: 'Shophouse Cái Răng', href: '/can-tho/ban-shophouse/cai-rang' },
    { label: 'Nhà phố Ô Môn', href: '/can-tho/ban-nha-pho/o-mon' },
    { label: 'Đất nền Thốt Nốt', href: '/can-tho/ban-dat-nen/thot-not' },
  ];

  return (
    <>
      {/* Luxury 3D Emerald & 24K Gold Hero Section */}
      <section className="lux-hero-emerald relative overflow-hidden border-b-2 border-gold/60 pb-20 pt-14 text-white">
        <div className="container-grid relative z-10">
          <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/50 bg-white/10 px-4 py-1.5 text-xs font-bold text-gold-200 shadow-sm backdrop-blur">
                <Sparkles className="h-3.5 w-3.5 text-gold-400" />
                Hệ sinh thái Công Nghệ Bất Động Sản · Cần Thơ &amp; 34 Tỉnh Thành
              </div>
              <h1 className="mt-4 font-heading text-3xl font-extrabold tracking-tight sm:text-5xl">
                Công Nghệ Bất Động Sản{' '}
                <span className="bg-gradient-to-r from-[#FFF3C4] via-[#F0C75E] to-[#D4A017] bg-clip-text text-transparent">
                  Cần Thơ &amp; 34 Tỉnh Thành
                </span>
              </h1>
              <p className="mt-4 text-base leading-relaxed text-emerald-50/90 sm:text-lg">
                Nền tảng công nghệ bất động sản thế hệ mới: 100% kho nhà đất xác thực sổ hồng,
                phân phối đa kênh thông minh, truy vết bài đăng đa nền tảng, CRM 360° 3 thời điểm
                và Trợ lý AI tư vấn 24/7.
              </p>
            </div>

            {/* Sculpted 3D Golden Phoenix Brand Crest */}
            <div className="hidden lg:flex lg:shrink-0">
              <div className="lux-phoenix-crest animate-float-slow h-36 w-36 rounded-3xl p-3">
                <Image
                  src="/brand/logo-phoenix.png"
                  alt="Biểu tượng Phượng Hoàng Công Nghệ Bất Động Sản"
                  width={120}
                  height={120}
                  priority
                  className="h-full w-full object-contain drop-shadow-md"
                />
              </div>
            </div>
          </div>

          <div className="mt-8 text-ink">
            <HeroSearchBar provinces={provinces} wards={canThoData.wards} />
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {quickGeoLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/45 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white backdrop-blur transition hover:border-gold-200 hover:bg-gold-500 hover:text-primary-900"
              >
                <MapPin className="h-3.5 w-3.5 text-gold-200" />
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Luxury 3D Emerald & Gold Trust Medallions */}
      <section className="-mt-9 relative z-20">
        <div className="container-grid">
          <div className="lux-card grid gap-5 p-6 sm:grid-cols-3">
            <div className="flex items-center gap-3.5">
              <div className="lux-icon-3d h-12 w-12 shrink-0">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <p className="font-heading text-sm font-extrabold text-primary-800">
                  100% Pháp lý thẩm định
                </p>
                <p className="text-xs text-slate-600">
                  Chặn đăng tin thiếu pháp lý ngay từ lõi hệ thống
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3.5">
              <div className="lux-icon-3d h-12 w-12 shrink-0">
                <TrendingUp className="h-6 w-6" />
              </div>
              <div>
                <p className="font-heading text-sm font-extrabold text-primary-800">
                  Truy vết &amp; Đo lường thực
                </p>
                <p className="text-xs text-slate-600">
                  Lọc bot &gt;= 5s &amp; quét đối chiếu bài đăng đa kênh
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3.5">
              <div className="lux-icon-3d h-12 w-12 shrink-0">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <p className="font-heading text-sm font-extrabold text-primary-800">
                  AI CSKH 24/7 Chuẩn Giá
                </p>
                <p className="text-xs text-slate-600">
                  Đồng bộ RAG tức thời khi đổi giá hoặc đã giao dịch
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Properties */}
      <section className="mt-14">
        <div className="container-grid">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-gold-600">
                Giỏ hàng tuyển chọn · Cần Thơ &amp; 34 Tỉnh Thành
              </p>
              <h2 className="mt-1 font-heading text-2xl font-extrabold text-primary-900 sm:text-3xl">
                Bất động sản nổi bật đang mở giao dịch
              </h2>
            </div>
            <Link
              href="/can-tho"
              className="inline-flex items-center gap-1.5 text-sm font-extrabold text-primary hover:text-gold-600 hover:underline"
            >
              Xem toàn bộ kho BĐS Cần Thơ
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((property, index) => (
              <PropertyCard key={property.id} property={property} priority={index < 3} />
            ))}
          </div>
        </div>
      </section>

      {/* Reference Price Chart & Geo-Silo Directory */}
      <section className="mt-16">
        <div className="container-grid grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <DynamicCanThoPriceChart />
          </div>

          <div className="lux-card p-6 lg:col-span-5">
            <h3 className="font-heading text-lg font-extrabold text-primary-800">
              Khám phá theo Phường/Xã trọng điểm
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Kiến trúc SEO Geo-Silo chuẩn cho TP. Cần Thơ và sẵn sàng mở rộng đồng bộ 34 Tỉnh Thành.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {canThoData.wards.slice(0, 10).map((ward) => (
                <Link
                  key={ward.code}
                  href={`/can-tho/ban-nha-pho/${ward.slug}`}
                  className="flex items-center justify-between rounded-xl border border-[#E5D4B3] bg-ivory px-3 py-2.5 text-xs font-bold text-ink transition hover:border-gold hover:bg-primary hover:text-white"
                >
                  <span className="truncate">{ward.name}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <AiLeadChatWidget />
    </>
  );
}
