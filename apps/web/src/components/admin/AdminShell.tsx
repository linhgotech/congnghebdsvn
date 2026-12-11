'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ExternalLink,
  Globe2,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Radar,
  Radio,
  ScrollText,
  Send,
  Users,
} from 'lucide-react';
import { UserProfileDto } from '@propflow/shared';
import {
  apiClient,
  clearStoredSession,
  USER_PROFILE_KEY,
} from '@/lib/api-client';
import { useRealtimeMetrics } from '@/hooks/useRealtimeMetrics';

interface AdminRegionContextValue {
  provinceScope: string;
  setProvinceScope: (code: string) => void;
  user: UserProfileDto | null;
}

const AdminRegionContext = createContext<AdminRegionContextValue>({
  provinceScope: '92',
  setProvinceScope: () => undefined,
  user: null,
});

export function useAdminContext() {
  return useContext(AdminRegionContext);
}

const NAV_ITEMS = [
  { href: '/admin/dashboard', label: 'Dashboard Realtime', icon: LayoutDashboard },
  { href: '/admin/inventory', label: 'Kho BĐS & Audit Log', icon: Home },
  { href: '/admin/syndication', label: 'Đăng tin Đa kênh', icon: Send },
  { href: '/admin/crm', label: 'CRM 360° (3 Thời điểm)', icon: Users },
  { href: '/admin/post-trace', label: 'Truy vết bài đăng', icon: Radar },
  { href: '/admin/activity-logs', label: 'Log hoạt động thành viên', icon: ScrollText },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [provinceScope, setProvinceScope] = useState('92');
  const [user, setUser] = useState<UserProfileDto | null>(null);
  const realtime = useRealtimeMetrics();

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(USER_PROFILE_KEY);
      if (raw) {
        setUser(JSON.parse(raw) as UserProfileDto);
      }
    } catch {
      setUser(null);
    }
  }, [pathname]);

  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  const handleLogout = async () => {
    await apiClient.post('/api/v1/auth/logout').catch(() => undefined);
    clearStoredSession();
    setUser(null);
    router.push('/auth/login');
  };

  return (
    <AdminRegionContext.Provider value={{ provinceScope, setProvinceScope, user }}>
      <div className="flex min-h-screen bg-[#FAF7F2]">
        {/* Luxury 3D Emerald & Gold Sidebar */}
        <aside className="hidden w-72 shrink-0 flex-col border-r border-amber-200/80 bg-white/95 shadow-sm lg:flex">
          <div className="flex h-20 items-center gap-3 border-b border-amber-200/70 bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#065F46] px-4 text-white">
            <div className="lux-phoenix-crest relative h-11 w-11 shrink-0 overflow-hidden rounded-xl p-1">
              <Image
                src="/brand/logo-phoenix.png"
                alt="Logo Công Nghệ Bất Động Sản"
                width={44}
                height={44}
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="truncate font-heading text-sm font-extrabold tracking-tight text-white">
                Công Nghệ BĐS
              </p>
              <p className="truncate text-[11px] font-semibold text-amber-200">
                Cần Thơ &amp; 34 Tỉnh Thành
              </p>
            </div>
          </div>

          <nav className="flex-1 space-y-1.5 p-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'lux-btn-emerald text-white'
                      : 'text-slate-700 hover:bg-emerald-50/80 hover:text-emerald-800'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="space-y-2.5 border-t border-amber-200/70 bg-[#FAF7F2]/80 p-4">
            <Link
              href="/"
              className="flex items-center justify-between rounded-xl border border-amber-300/80 bg-white px-3 py-2 text-xs font-bold text-emerald-900 shadow-sm transition hover:border-emerald-500 hover:bg-emerald-50/60"
            >
              <span>Mở Cổng Khách Hàng</span>
              <ExternalLink className="h-3.5 w-3.5 text-amber-700" />
            </Link>
            {user ? (
              <div className="rounded-xl border border-emerald-200/80 bg-white p-3 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <div className="lux-phoenix-crest h-9 w-9 shrink-0 overflow-hidden rounded-full p-0.5">
                    <Image
                      src={user.avatarUrl || '/brand/logo-phoenix-192.png'}
                      alt={user.fullName}
                      width={36}
                      height={36}
                      className="h-full w-full rounded-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">{user.fullName}</p>
                    <p className="truncate text-[11px] font-bold text-emerald-700">{user.role}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:underline"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Đăng xuất
                </button>
              </div>
            ) : (
              <Link
                href="/auth/login"
                className="lux-btn-gold flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold"
              >
                <LogIn className="h-3.5 w-3.5" />
                Đăng nhập quản trị
              </Link>
            )}
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Command Header */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-amber-200/80 bg-white/95 px-4 shadow-sm backdrop-blur sm:px-6">
            <div className="flex items-center gap-3 overflow-x-auto">
              <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-[#FAF7F2] px-3 py-1.5">
                <Globe2 className="h-4 w-4 text-emerald-700" />
                <select
                  aria-label="Chọn phạm vi địa lý"
                  value={provinceScope}
                  onChange={(e) => setProvinceScope(e.target.value)}
                  className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none sm:text-sm"
                >
                  <option value="92">TP. Cần Thơ (Phase 1 Active)</option>
                  <option value="ALL">Toàn quốc (34 Tỉnh/Thành)</option>
                </select>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-600" />
                </span>
                <Radio className="h-3.5 w-3.5" />
                <span>Live Realtime</span>
                {realtime.eventCount > 0 && (
                  <span className="rounded bg-emerald-700 px-1.5 text-[10px] text-white tabular-nums">
                    +{realtime.eventCount}
                  </span>
                )}
              </div>
            </div>

            {/* Mobile Nav Quick Links */}
            <div className="flex items-center gap-1 lg:hidden">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-label={item.label}
                    title={item.label}
                    className={`rounded-lg p-2 ${
                      active
                        ? 'bg-emerald-700 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-800'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </Link>
                );
              })}
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </AdminRegionContext.Provider>
  );
}
