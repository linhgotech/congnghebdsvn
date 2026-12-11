'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, UserPlus } from 'lucide-react';
import { RegisterGmailSchema } from '@propflow/shared';
import { apiClient, setStoredSession } from '@/lib/api-client';
import { useToast } from '@/components/ui/ToastProvider';
import { FieldError } from '@/components/ui/UiPrimitives';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { SocialOAuthButtons } from '@/components/auth/AuthForms';

export default function RegisterGmailPage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = RegisterGmailSchema.safeParse({
      fullName,
      email,
      phone,
      password,
      confirmPassword,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || '_root');
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }

    setErrors({});
    setLoading(true);
    try {
      const res = await apiClient.post('/api/v1/auth/register', parsed.data);
      const token = res.data?.data?.accessToken as string | undefined;
      const user = res.data?.data?.user;
      if (token) {
        setStoredSession(token, user);
        pushToast({
          type: 'success',
          title: 'Đăng ký tài khoản Gmail thành công!',
          description: `Chào mừng ${user?.fullName} gia nhập Công Nghệ Bất Động Sản.`,
        });
        router.push('/');
      }
    } catch (err: any) {
      setErrors({
        _root:
          err?.response?.data?.error?.message ||
          'Đăng ký không thành công. Vui lòng kiểm tra lại thông tin Gmail.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="lux-card w-full max-w-md p-8">
        <div className="flex flex-col items-center text-center">
          <div className="lux-phoenix-crest h-16 w-16 p-1.5">
            <Image
              src="/brand/logo-phoenix.png"
              alt="Logo Công Nghệ Bất Động Sản"
              width={56}
              height={56}
              priority
              className="h-14 w-14 object-contain"
            />
          </div>
          <h1 className="mt-4 font-heading text-2xl font-extrabold text-primary-800">
            Đăng ký tài khoản Gmail
          </h1>
          <p className="mt-1 text-xs font-semibold text-slate-600">
            Công Nghệ Bất Động Sản - Cần Thơ &amp; 34 Tỉnh Thành
          </p>
        </div>

        {errors._root && (
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errors._root}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-3.5" noValidate>
          <div>
            <label htmlFor="reg-name" className="block text-xs font-bold text-slate-800">
              Họ và tên *
            </label>
            <input
              id="reg-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="VD: Nguyễn Minh Anh"
              className="lux-input mt-1 w-full"
            />
            <FieldError message={errors.fullName} />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-bold text-slate-800">
              Địa chỉ Gmail (@gmail.com) *
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tenban@gmail.com"
              className="lux-input mt-1 w-full"
            />
            <FieldError message={errors.email} />
          </div>

          <div>
            <label htmlFor="reg-phone" className="block text-xs font-bold text-slate-800">
              Số điện thoại (tùy chọn)
            </label>
            <input
              id="reg-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0912345678"
              className="lux-input mt-1 w-full tabular-nums"
            />
            <FieldError message={errors.phone} />
          </div>

          <PasswordInput
            id="reg-password"
            label="Mật khẩu (tối thiểu 8 ký tự gồm chữ & số) *"
            value={password}
            autoComplete="new-password"
            onChange={setPassword}
            error={errors.password}
          />

          <PasswordInput
            id="reg-confirm"
            label="Xác nhận mật khẩu *"
            value={confirmPassword}
            autoComplete="new-password"
            onChange={setConfirmPassword}
            placeholder="Nhập lại mật khẩu..."
            error={errors.confirmPassword}
          />

          <button
            type="submit"
            disabled={loading}
            className="lux-btn-gold w-full px-4 py-3 text-sm disabled:opacity-55"
          >
            <UserPlus className="h-4 w-4" />
            <span>{loading ? 'Đang tạo tài khoản...' : 'Đăng ký bằng Gmail'}</span>
          </button>
        </form>

        <SocialOAuthButtons />

        <div className="mt-6 flex items-center justify-between border-t border-[#ECE1CC] pt-4 text-xs">
          <Link href="/" className="font-semibold text-slate-600 hover:text-primary">
            ← Về trang chủ
          </Link>
          <Link href="/auth/login" className="font-bold text-primary hover:underline">
            Đã có tài khoản? Đăng nhập →
          </Link>
        </div>
      </div>
    </div>
  );
}
