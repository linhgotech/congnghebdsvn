import Link from 'next/link';
import { ArrowRight, CheckCircle2, MapPin, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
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
    { label: 'Nhà phố Ninh Kiều', href: '/can-tho/ban-nha-pho/ninh-kieu', tag: 'Trung tâm' },
    { label: 'Nhà phố Hưng Phú', href: '/can-tho/ban-nha-pho/hung-phu', tag: 'KDC Nam Long' },
    { label: 'Đất nền Bình Thủy', href: '/can-tho/ban-dat-nen/binh-thuy', tag: 'Gần sân bay' },
    { label: 'Shophouse Cái Răng', href: '/can-tho/ban-shophouse/cai-rang', tag: 'Võ Nguyên Giáp' },
    { label: 'Nhà phố Ô Môn', href: '/can-tho/ban-nha-pho/o-mon', tag: 'KCN Trà Nóc' },
    { label: 'Đất nền Thốt Nốt', href: '/can-tho/ban-dat-nen/thot-not', tag: 'Cầu Vàm Cống' },
  ];

  return (
    <>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-[#0F4C81] via-[#135A96] to-[#082C4C] pb-20 pt-14 text-white">
        <div className="container-grid relative z-10">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-amber-200 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              Phase 1 TP. Cần Thơ · Kiến trúc Geo-Silo 34 Tỉnh/Thành
            </div>
            <h1 className="mt-4 font-heading text-3xl font-extrabold tracking-tight sm:text-5xl">
              Tìm Bất Động Sản Chuẩn Pháp Lý Tại{' '}
              <span className="text-amber-300">TP. Cần Thơ</span>
            </h1>
            <p className="mt-4 text-base leading-relaxed text-blue-100 sm:text-lg">
              100% sản phẩm xác thực sổ hồng, cập nhật trạng thái giao dịch theo thời gian thực,
              công cụ tính vay minh bạch và Trợ lý AI CSKH 24/7 đồng hành suốt hành trình mua bán.
            </p>
          </div>

          <div className="mt-8 text-slate-900">
            <HeroSearchBar provinces={provinces} wards={canThoData.wards} />
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {quickGeoLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white hover:text-primary"
              >
                <MapPin className="h-3.5 w-3.5 text-amber-300" />
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Trust Metrics Bar */}
      <section className="-mt-8">
        <div className="container-grid">
          <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-md sm:grid-cols-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-primary">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <p className="font-heading text-sm font-bold text-slate-900">100% Pháp lý thẩm định</p>
                <p className="text-xs text-slate-600">Chặn đăng tin thiếu pháp lý ngay tại hệ thống</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <TrendingUp className="h-6 w-6" />
              </div>
              <div>
                <p className="font-heading text-sm font-bold text-slate-900">Lượt xem thực Anti-Bot</p>
                <p className="text-xs text-slate-600">Đo lường phiên đọc thực &gt;= 5 giây trên đa kênh</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <p className="font-heading text-sm font-bold text-slate-900">AI CSKH 24/7 Chuẩn Giá</p>
                <p className="text-xs text-slate-600">Đồng bộ RAG tức thời khi đổi giá hoặc đã bán</p>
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
              <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                Giỏ hàng tuyển chọn TP. Cần Thơ
              </p>
              <h2 className="mt-1 font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
                Bất động sản nổi bật đang mở giao dịch
              </h2>
            </div>
            <Link
              href="/can-tho"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"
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

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
            <h3 className="font-heading text-lg font-bold text-slate-900">
              Khám phá theo Phường/Xã trọng điểm
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Cấu trúc URL Geo-Silo chuẩn SEO — sẵn sàng nhân bản cho 34 tỉnh/thành trên cả nước.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {canThoData.wards.slice(0, 10).map((ward) => (
                <Link
                  key={ward.code}
                  href={`/can-tho/ban-nha-pho/${ward.slug}`}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-primary hover:bg-blue-50 hover:text-primary"
                >
                  <span className="truncate">{ward.name}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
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
