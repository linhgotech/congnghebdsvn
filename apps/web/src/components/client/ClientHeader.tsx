'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { UserProfileDto, UserRole } from '@propflow/shared';
import {
  apiClient,
  clearStoredSession,
  USER_PROFILE_KEY,
} from '@/lib/api-client';

export function ClientHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserProfileDto | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(USER_PROFILE_KEY);
      if (raw) {
        setUser(JSON.parse(raw) as UserProfileDto);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    }
  }, [pathname]);

  const handleLogout = async () => {
    await apiClient.post('/api/v1/auth/logout').catch(() => undefined);
    clearStoredSession();
    setUser(null);
    router.refresh();
  };

  const isStaff =
    user &&
    [UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT].includes(user.role);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5D4B3] bg-[#FFFFFF]/95 shadow-sm backdrop-blur">
      <div className="container-grid flex h-16 items-center justify-between gap-3">
        <Link href="/" className="group flex items-center gap-2.5">
          <div className="lux-phoenix-crest h-11 w-11 p-1 transition group-hover:scale-105">
            <Image
              src="/brand/logo-phoenix.png"
              alt="Logo Công Nghệ Bất Động Sản"
              width={38}
              height={38}
              priority
              className="h-9 w-9 object-contain"
            />
          </div>
          <div>
            <span className="font-heading text-base font-extrabold tracking-tight text-primary-800 sm:text-lg">
              Công Nghệ <span className="text-gold-600">Bất Động Sản</span>
            </span>
            <p className="text-[11px] font-semibold leading-none text-slate-600">
              Cần Thơ &amp; 34 Tỉnh Thành
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-5 text-sm font-bold text-slate-700 lg:flex">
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

        <div className="flex items-center gap-2">
          {user ? (
            <div className="flex items-center gap-2">
              {isStaff && (
                <Link
                  href="/admin/dashboard"
                  className="lux-btn-emerald px-3 py-2 text-xs"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Quản trị</span>
                </Link>
              )}
              <div className="flex items-center gap-2 rounded-xl border border-[#DFC797] bg-ivory px-2.5 py-1.5">
                <Image
                  src={user.avatarUrl || '/brand/logo-phoenix.png'}
                  alt={user.fullName}
                  width={26}
                  height={26}
                  className="h-6 w-6 rounded-full border border-gold object-cover bg-white"
                />
                <span className="hidden max-w-[120px] truncate text-xs font-bold text-ink sm:inline">
                  {user.fullName}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Đăng xuất"
                  className="rounded-lg p-1 text-red-600 transition hover:bg-red-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <>
              <Link
                href="/auth/login"
                className="lux-btn-emerald px-3.5 py-2 text-xs sm:text-sm"
              >
                <LogIn className="h-4 w-4" />
                <span>Đăng nhập</span>
              </Link>
              <Link
                href="/auth/register"
                className="lux-btn-gold px-3.5 py-2 text-xs sm:text-sm"
              >
                <UserPlus className="h-4 w-4" />
                <span>Đăng ký</span>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function ClientFooter() {
  return (
    <footer className="mt-16 border-t border-[#E5D4B3] bg-white">
      <div className="container-grid py-12">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3">
              <div className="lux-phoenix-crest h-11 w-11 p-1">
                <Image
                  src="/brand/logo-phoenix.png"
                  alt="Logo Công Nghệ Bất Động Sản"
                  width={36}
                  height={36}
                  className="h-9 w-9 object-contain"
                />
              </div>
              <div>
                <span className="font-heading text-lg font-extrabold text-primary-800">
                  Công Nghệ <span className="text-gold-600">Bất Động Sản</span>
                </span>
                <p className="text-xs font-semibold text-slate-500">
                  Cần Thơ &amp; 34 Tỉnh Thành
                </p>
              </div>
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600">
              Hệ sinh thái Công Nghệ Bất Động Sản toàn diện: Kho nhà đất chuẩn pháp lý, phân phối đa
              kênh, truy vết bài đăng đa nền tảng, CRM 360° (Quá khứ – Hiện tại – Tương lai) và Trợ
              lý AI tư vấn 24/7.
            </p>
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary-700">
              <MapPin className="h-3.5 w-3.5 text-gold-600" />
              Trung tâm vận hành: TP. Cần Thơ — Kiến trúc nhân bản 34 Tỉnh Thành
            </p>
          </div>

          <div>
            <h4 className="font-heading text-sm font-bold text-primary-800">Khu vực Cần Thơ</h4>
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
                  Nhà đất Ô Môn &amp; Thốt Nốt
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-heading text-sm font-bold text-primary-800">Tài khoản &amp; Quản trị</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/auth/login" className="hover:text-primary">
                  Đăng nhập thành viên
                </Link>
              </li>
              <li>
                <Link href="/auth/register" className="hover:text-primary">
                  Đăng ký tài khoản Gmail
                </Link>
              </li>
              <li>
                <Link href="/auth/forgot-password" className="hover:text-primary">
                  Quên mật khẩu (OTP Gmail)
                </Link>
              </li>
              <li>
                <Link href="/admin/dashboard" className="hover:text-primary">
                  Admin Command Center
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[#ECE1CC] pt-6 text-xs text-slate-500 sm:flex-row">
          <p className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-primary" />
            © {new Date().getFullYear()} Công Nghệ Bất Động Sản - Cần Thơ &amp; 34 Tỉnh Thành.
          </p>
          <p>Phong cách Luxury 3D Emerald &amp; Gold · Bảo mật chuẩn OWASP &amp; RLS</p>
        </div>
      </div>
    </footer>
  );
}
