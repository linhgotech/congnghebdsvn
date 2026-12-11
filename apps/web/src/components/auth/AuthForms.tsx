'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  Clock,
  LogIn,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  CaptchaChallengeDto,
  LoginSchema,
  UserRole,
} from '@propflow/shared';
import { apiClient, setStoredSession } from '@/lib/api-client';
import { useToast } from '@/components/ui/ToastProvider';
import { FieldError } from '@/components/ui/UiPrimitives';
import { PasswordInput } from '@/components/ui/PasswordInput';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/+$/, '');

export function SocialOAuthButtons() {
  return (
    <div className="space-y-2.5">
      <div className="relative my-5 flex items-center justify-center">
        <div className="h-px w-full bg-[#E5D4B3]" />
        <span className="bg-white px-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Hoặc đăng nhập nhanh bằng
        </span>
        <div className="h-px w-full bg-[#E5D4B3]" />
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3">
        <a
          href={`${API_BASE}/api/v1/auth/oauth/google`}
          className="flex items-center justify-center gap-2 rounded-xl border border-[#DFD1B5] bg-white px-3 py-2.5 text-xs font-bold text-slate-800 shadow-xs transition hover:border-red-300 hover:bg-red-50/40"
        >
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z" />
          </svg>
          <span>Gmail</span>
        </a>

        <a
          href={`${API_BASE}/api/v1/auth/oauth/facebook`}
          className="flex items-center justify-center gap-2 rounded-xl border border-[#DFD1B5] bg-white px-3 py-2.5 text-xs font-bold text-slate-800 shadow-xs transition hover:border-blue-400 hover:bg-blue-50/50"
        >
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#1877F2" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.3l-.5 3.5h-2.8v8.4A12 12 0 0 0 24 12z" />
          </svg>
          <span>Facebook</span>
        </a>

        <a
          href={`${API_BASE}/api/v1/auth/oauth/zalo`}
          className="flex items-center justify-center gap-2 rounded-xl border border-[#DFD1B5] bg-white px-3 py-2.5 text-xs font-bold text-slate-800 shadow-xs transition hover:border-sky-400 hover:bg-sky-50/50"
        >
          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#0068FF] text-[10px] font-black text-white">
            Z
          </span>
          <span>Zalo</span>
        </a>
      </div>
    </div>
  );
}

export function CaptchaBox({
  captcha,
  answer,
  onAnswerChange,
  onRefresh,
  loading,
}: {
  captcha: CaptchaChallengeDto | null;
  answer: string;
  onAnswerChange: (v: string) => void;
  onRefresh: () => void;
  loading?: boolean;
}) {
  return (
    <div className="rounded-xl border border-gold bg-amber-50/60 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-800">
          <ShieldCheck className="h-4 w-4 text-gold-600" />
          Xác thực CAPTCHA bảo mật
        </span>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-lg border border-gold/60 bg-white px-2 py-1 text-[11px] font-bold text-primary hover:bg-amber-50"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
          Đổi mã
        </button>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        {captcha ? (
          <img
            src={captcha.svgDataUri}
            alt="Mã xác thực CAPTCHA"
            className="h-[52px] w-[190px] rounded-lg border border-gold/50 bg-white object-contain"
          />
        ) : (
          <div className="h-[52px] w-[190px] animate-pulse rounded-lg bg-amber-100" />
        )}
        <input
          type="text"
          value={answer}
          onChange={(e) => onAnswerChange(e.target.value.toUpperCase())}
          placeholder="Nhập 6 ký tự trên hình"
          maxLength={8}
          className="lux-input flex-1 font-mono text-sm font-bold uppercase tracking-widest"
        />
      </div>
    </div>
  );
}

export function LoginFormCard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { pushToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  // 3-fail 5-second lockout + CAPTCHA state
  const [failedCount, setFailedCount] = useState(0);
  const [lockSeconds, setLockSeconds] = useState(0);
  const [captchaRequired, setCaptchaRequired] = useState(false);
  const [captcha, setCaptcha] = useState<CaptchaChallengeDto | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [loadingCaptcha, setLoadingCaptcha] = useState(false);

  const oauthError = searchParams.get('oauthError');

  const fetchCaptcha = useCallback(async () => {
    setLoadingCaptcha(true);
    try {
      const res = await apiClient.get('/api/v1/auth/captcha');
      setCaptcha(res.data?.data as CaptchaChallengeDto);
      setCaptchaAnswer('');
    } catch {
      setCaptcha(null);
    } finally {
      setLoadingCaptcha(false);
    }
  }, []);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = setInterval(() => {
      setLockSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockSeconds]);

  useEffect(() => {
    if (captchaRequired && !captcha) {
      fetchCaptcha();
    }
  }, [captchaRequired, captcha, fetchCaptcha]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockSeconds > 0) return;

    const parsed = LoginSchema.safeParse({
      email,
      password,
      ...(captchaRequired ? { captchaToken: captcha?.captchaToken, captchaAnswer } : {}),
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        next[String(issue.path[0])] = issue.message;
      }
      setErrors(next);
      return;
    }

    if (captchaRequired && (!captcha?.captchaToken || captchaAnswer.trim().length < 4)) {
      setErrors({ _root: 'Vui lòng nhập đầy đủ mã xác thực CAPTCHA.' });
      return;
    }

    setErrors({});
    setLoading(true);
    try {
      const res = await apiClient.post('/api/v1/auth/login', parsed.data);
      const token = res.data?.data?.accessToken as string | undefined;
      const user = res.data?.data?.user;
      if (token) {
        setStoredSession(token, user);
        pushToast({
          type: 'success',
          title: 'Đăng nhập thành công!',
          description: `Chào mừng ${user?.fullName || email} đến với Công Nghệ Bất Động Sản.`,
        });
        const isStaff = [UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT].includes(
          user?.role,
        );
        router.push(isStaff ? '/admin/dashboard' : '/');
      }
    } catch (err: any) {
      const errBody = err?.response?.data?.error;
      const details = errBody?.details as
        | { failedAttempts?: number; lockoutSecondsRemaining?: number; captchaRequired?: boolean }
        | undefined;

      const nextFailed = details?.failedAttempts ?? failedCount + 1;
      setFailedCount(nextFailed);

      if (details?.lockoutSecondsRemaining && details.lockoutSecondsRemaining > 0) {
        setLockSeconds(details.lockoutSecondsRemaining);
      } else if (nextFailed >= 3) {
        setLockSeconds(5);
      }

      if (details?.captchaRequired || nextFailed >= 3) {
        setCaptchaRequired(true);
        fetchCaptcha();
      }

      setErrors({
        _root:
          errBody?.message ||
          'Thông tin đăng nhập không chính xác. Vui lòng kiểm tra lại email và mật khẩu.',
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
            Đăng nhập hệ thống
          </h1>
          <p className="mt-1 text-xs font-semibold text-slate-600">
            Công Nghệ Bất Động Sản - Cần Thơ &amp; 34 Tỉnh Thành
          </p>
        </div>

        {(oauthError || errors._root) && (
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errors._root || oauthError}</span>
          </div>
        )}

        {lockSeconds > 0 && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-900 tabular-nums">
            <Clock className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Nhập sai quá 3 lần — Tạm khóa đăng nhập trong {lockSeconds} giây...
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className="block text-xs font-bold text-slate-800">
              Email / Gmail đăng nhập
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              disabled={lockSeconds > 0}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tenban@gmail.com"
              className="lux-input mt-1 w-full disabled:bg-slate-100"
            />
            <FieldError message={errors.email} />
          </div>

          <PasswordInput
            id="login-password"
            label="Mật khẩu"
            value={password}
            disabled={lockSeconds > 0}
            autoComplete="current-password"
            onChange={setPassword}
            error={errors.password}
          />

          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">
              {failedCount > 0 ? `Số lần nhập sai: ${failedCount}/3` : ''}
            </span>
            <Link
              href="/auth/forgot-password"
              className="font-bold text-primary hover:text-gold-600 hover:underline"
            >
              Quên mật khẩu? Nhận OTP Gmail
            </Link>
          </div>

          {captchaRequired && (
            <CaptchaBox
              captcha={captcha}
              answer={captchaAnswer}
              onAnswerChange={setCaptchaAnswer}
              onRefresh={fetchCaptcha}
              loading={loadingCaptcha}
            />
          )}

          <button
            type="submit"
            disabled={loading || lockSeconds > 0}
            className="lux-btn-emerald w-full px-4 py-3 text-sm disabled:opacity-55"
          >
            <LogIn className="h-4 w-4" />
            <span>
              {lockSeconds > 0
                ? `Đang khóa tạm (${lockSeconds}s)`
                : loading
                  ? 'Đang xác thực...'
                  : 'Đăng nhập'}
            </span>
          </button>
        </form>

        <SocialOAuthButtons />

        <div className="mt-6 flex items-center justify-between border-t border-[#ECE1CC] pt-4 text-xs">
          <Link href="/" className="font-semibold text-slate-600 hover:text-primary">
            ← Về trang chủ
          </Link>
          <Link href="/auth/register" className="font-bold text-primary hover:underline">
            Chưa có tài khoản? Đăng ký Gmail →
          </Link>
        </div>
      </div>
    </div>
  );
}
