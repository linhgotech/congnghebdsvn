'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Building2,
  ExternalLink,
  Globe2,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Radio,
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
    router.push('/admin/login');
  };

  return (
    <AdminRegionContext.Provider value={{ provinceScope, setProvinceScope, user }}>
      <div className="flex min-h-screen bg-slate-50">
        {/* Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
          <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="font-heading text-base font-extrabold text-slate-900">
                PropFlow <span className="text-primary">Admin</span>
              </p>
              <p className="text-[11px] font-medium text-slate-500">Command Center v1.0</p>
            </div>
          </div>

          <nav className="flex-1 space-y-1 p-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-primary'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-slate-200 p-4 space-y-2">
            <Link
              href="/"
              className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-primary hover:text-primary"
            >
              <span>Mở Client Portal</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            {user ? (
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="truncate text-xs font-bold text-slate-900">{user.fullName}</p>
                <p className="text-[11px] font-semibold text-primary">{user.role}</p>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Đăng xuất
                </button>
              </div>
            ) : (
              <Link
                href="/admin/login"
                className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-700"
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
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
            <div className="flex items-center gap-3 overflow-x-auto">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
                <Globe2 className="h-4 w-4 text-primary" />
                <select
                  aria-label="Chọn phạm vi địa lý"
                  value={provinceScope}
                  onChange={(e) => setProvinceScope(e.target.value)}
                  className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none sm:text-sm"
                >
                  <option value="92">TP. Cần Thơ (Phase 1 Active)</option>
                  <option value="ALL">Toàn quốc (Khung 34 Tỉnh/Thành)</option>
                </select>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-600" />
                </span>
                <Radio className="h-3.5 w-3.5" />
                <span>Live Realtime</span>
                {realtime.eventCount > 0 && (
                  <span className="rounded bg-emerald-600 px-1.5 text-[10px] text-white tabular-nums">
                    +{realtime.eventCount}
                  </span>
                )}
              </div>
            </div>

            {/* Mobile Nav Quick Links */}
            <div className="flex items-center gap-1.5 lg:hidden">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-label={item.label}
                    className={`rounded-lg p-2 ${
                      active ? 'bg-primary text-white' : 'text-slate-600 hover:bg-slate-100'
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
