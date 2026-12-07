import Link from 'next/link';
import { Building2, LayoutDashboard, MapPin, ShieldCheck } from 'lucide-react';

export function ClientHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="container-grid flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <span className="font-heading text-lg font-extrabold tracking-tight text-slate-900">
              PropFlow <span className="text-primary">VN</span>
            </span>
            <p className="text-[11px] font-medium leading-none text-slate-500">
              BĐS Chuẩn Pháp Lý · Cần Thơ & 34 Tỉnh
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-semibold text-slate-700 md:flex">
          <Link href="/can-tho" className="transition hover:text-primary">
            BĐS Cần Thơ
          </Link>
          <Link
            href="/can-tho/ban-nha-pho/ninh-kieu"
            className="transition hover:text-primary"
          >
            Nhà phố Ninh Kiều
          </Link>
          <Link
            href="/can-tho/ban-dat-nen/binh-thuy"
            className="transition hover:text-primary"
          >
            Đất nền Bình Thủy
          </Link>
          <Link
            href="/can-tho/ban-shophouse/cai-rang"
            className="transition hover:text-primary"
          >
            Shophouse Cái Răng
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <span className="hidden items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 lg:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5" />
            Phase 1: TP. Cần Thơ
          </span>
          <Link
            href="/admin/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary-700 sm:text-sm"
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>Admin CRM</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

export function ClientFooter() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="container-grid py-12">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
                <Building2 className="h-4 w-4" />
              </div>
              <span className="font-heading text-lg font-extrabold text-slate-900">
                PropFlow VN
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600">
              Nền tảng công nghệ bất động sản tích hợp Đăng tin đa kênh, Kho BĐS minh bạch, CRM
              360° theo 3 thời điểm (Quá khứ – Hiện tại – Tương lai) và Trợ lý AI CSKH 24/7.
            </p>
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              Trụ sở vận hành Phase 1: Trung tâm Phường Ninh Kiều, TP. Cần Thơ (Sẵn sàng mở rộng 34 Tỉnh/Thành)
            </p>
          </div>

          <div>
            <h4 className="font-heading text-sm font-bold text-slate-900">Khu vực Cần Thơ</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/can-tho/ban-nha-pho/ninh-kieu" className="hover:text-primary">
                  Bán nhà phố Ninh Kiều
                </Link>
              </li>
              <li>
                <Link href="/can-tho/ban-nha-pho/hung-phu" className="hover:text-primary">
                  Bán nhà phố Hưng Phú
                </Link>
              </li>
              <li>
                <Link href="/can-tho/ban-dat-nen/binh-thuy" className="hover:text-primary">
                  Bán đất nền Bình Thủy
                </Link>
              </li>
              <li>
                <Link href="/can-tho/ban-shophouse/cai-rang" className="hover:text-primary">
                  Shophouse Cái Răng
                </Link>
              </li>
              <li>
                <Link href="/can-tho/ban-nha-pho/o-mon" className="hover:text-primary">
                  Nhà đất Ô Môn & Thốt Nốt
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-heading text-sm font-bold text-slate-900">Hệ thống Quản trị</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/admin/dashboard" className="hover:text-primary">
                  Realtime Command Center
                </Link>
              </li>
              <li>
                <Link href="/admin/inventory" className="hover:text-primary">
                  Quản lý Kho BĐS & Audit Log
                </Link>
              </li>
              <li>
                <Link href="/admin/syndication" className="hover:text-primary">
                  Đăng tin hàng loạt đa kênh
                </Link>
              </li>
              <li>
                <Link href="/admin/crm" className="hover:text-primary">
                  CRM 360° (Quá khứ · Hiện tại · Tương lai)
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} PropFlow VN. Bảo mật dữ liệu chuẩn OWASP & RLS.</p>
          <p>Kiến trúc Geo-Silo 34 Tỉnh/Thành · Zero-404 SEO Equity</p>
        </div>
      </div>
    </footer>
  );
}
