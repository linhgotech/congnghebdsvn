'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Building2, Lock, LogIn } from 'lucide-react';
import { LoginSchema } from '@propflow/shared';
import { apiClient, setStoredSession } from '@/lib/api-client';
import { useToast } from '@/components/ui/ToastProvider';
import { FieldError } from '@/components/ui/UiPrimitives';

export default function AdminLoginPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [email, setEmail] = useState('admin@propflow.vn');
  const [password, setPassword] = useState('PropFlow@2026');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = LoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        next[String(issue.path[0])] = issue.message;
      }
      setErrors(next);
      return;
    }

    setErrors({});
    setLoading(true);
    try {
      const res = await apiClient.post('/api/v1/auth/login', parsed.data);
      const token = res.data?.data?.accessToken;
      const user = res.data?.data?.user;
      if (token) {
        setStoredSession(token, user);
        pushToast({
          type: 'success',
          title: 'Đăng nhập thành công!',
          description: `Chào mừng ${user?.fullName || email} quay trở lại Command Center.`,
        });
        router.push('/admin/dashboard');
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        'Không thể xác thực tài khoản. Kiểm tra lại email/mật khẩu hoặc trạng thái API.';
      setErrors({ _root: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-heading text-xl font-extrabold text-slate-900">
              PropFlow VN Command Center
            </h1>
            <p className="text-xs text-slate-600">Xác thực JWT + RBAC (Super Admin / Manager / Agent)</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {errors._root && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {errors._root}
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-slate-700">Email công việc</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <FieldError message={errors.email} />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Mật khẩu</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <FieldError message={errors.password} />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-primary-700 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            <span>{loading ? 'Đang đăng nhập...' : 'Đăng nhập hệ thống'}</span>
          </button>
        </form>

        <div className="mt-6 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
          <p className="flex items-center gap-1.5 font-bold text-slate-800">
            <Lock className="h-3.5 w-3.5 text-primary" />
            Tài khoản Seed mặc định (TP. Cần Thơ):
          </p>
          <p className="mt-1 font-mono text-[11px]">admin@propflow.vn / PropFlow@2026</p>
          <p className="font-mono text-[11px]">sale.cantho@propflow.vn / PropFlow@2026</p>
        </div>

        <div className="mt-5 text-center">
          <Link href="/" className="text-xs font-semibold text-primary hover:underline">
            ← Quay lại Client Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
