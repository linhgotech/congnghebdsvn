'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Clock, KeyRound, Mail } from 'lucide-react';
import {
  CaptchaChallengeDto,
  ForgotPasswordSchema,
  ResetPasswordOtpSchema,
} from '@propflow/shared';
import { apiClient } from '@/lib/api-client';
import { useToast } from '@/components/ui/ToastProvider';
import { FieldError } from '@/components/ui/UiPrimitives';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { CaptchaBox } from '@/components/auth/AuthForms';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  // 3-fail 5-second lockout + CAPTCHA
  const [failedCount, setFailedCount] = useState(0);
  const [lockSeconds, setLockSeconds] = useState(0);
  const [captchaRequired, setCaptchaRequired] = useState(false);
  const [captcha, setCaptcha] = useState<CaptchaChallengeDto | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [loadingCaptcha, setLoadingCaptcha] = useState(false);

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

  const handleFailureResponse = (err: any, fallbackMessage: string) => {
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

    setErrors({ _root: errBody?.message || fallbackMessage });
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockSeconds > 0) return;

    const parsed = ForgotPasswordSchema.safeParse({
      email,
      ...(captchaRequired ? { captchaToken: captcha?.captchaToken, captchaAnswer } : {}),
    });
    if (!parsed.success) {
      setErrors({ email: parsed.error.issues[0]?.message || 'Gmail không hợp lệ' });
      return;
    }
    if (captchaRequired && (!captcha?.captchaToken || captchaAnswer.trim().length < 4)) {
      setErrors({ _root: 'Vui lòng nhập đầy đủ mã xác thực CAPTCHA.' });
      return;
    }

    setErrors({});
    setLoading(true);
    try {
      const res = await apiClient.post('/api/v1/auth/forgot-password', parsed.data);
      setStep('reset');
      setFailedCount(0);
      setCaptchaRequired(false);
      pushToast({
        type: 'success',
        title: 'Đã gửi mã OTP về Gmail!',
        description: res.data?.data?.message || 'Vui lòng kiểm tra hộp thư Gmail để lấy mã 6 số.',
      });
    } catch (err) {
      handleFailureResponse(err, 'Không thể gửi mã OTP. Vui lòng kiểm tra lại Gmail.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockSeconds > 0) return;

    const parsed = ResetPasswordOtpSchema.safeParse({
      email,
      otp,
      newPassword,
      confirmPassword,
      ...(captchaRequired ? { captchaToken: captcha?.captchaToken, captchaAnswer } : {}),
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
      await apiClient.post('/api/v1/auth/reset-password', parsed.data);
      pushToast({
        type: 'success',
        title: 'Đổi mật khẩu thành công!',
        description: 'Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ.',
      });
      router.push('/auth/login');
    } catch (err) {
      handleFailureResponse(err, 'Mã OTP không đúng hoặc đã hết hạn.');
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
            Khôi phục mật khẩu qua OTP Gmail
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

        {lockSeconds > 0 && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-900 tabular-nums">
            <Clock className="h-4 w-4 shrink-0 text-amber-700" />
            <span>Nhập sai quá 3 lần — Tạm khóa {lockSeconds} giây và yêu cầu CAPTCHA...</span>
          </div>
        )}

        {step === 'request' ? (
          <form onSubmit={handleRequestOtp} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="fp-email" className="block text-xs font-bold text-slate-800">
                Nhập địa chỉ Gmail đã đăng ký (@gmail.com)
              </label>
              <input
                id="fp-email"
                type="email"
                value={email}
                disabled={lockSeconds > 0}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tenban@gmail.com"
                className="lux-input mt-1 w-full disabled:bg-slate-100"
              />
              <FieldError message={errors.email} />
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
              <Mail className="h-4 w-4" />
              <span>
                {lockSeconds > 0
                  ? `Đang khóa tạm (${lockSeconds}s)`
                  : loading
                    ? 'Đang gửi mã OTP...'
                    : 'Nhận mã OTP qua Gmail'}
              </span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="mt-6 space-y-4" noValidate>
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>Đã gửi OTP 6 chữ số tới {email}. Nhập mã và mật khẩu mới bên dưới:</span>
            </div>

            <div>
              <label htmlFor="fp-otp" className="block text-xs font-bold text-slate-800">
                Mã OTP 6 chữ số từ Gmail *
              </label>
              <input
                id="fp-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                disabled={lockSeconds > 0}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="lux-input mt-1 w-full text-center font-mono text-lg font-extrabold tracking-[0.4em]"
              />
              <FieldError message={errors.otp} />
            </div>

            <PasswordInput
              id="fp-new-pass"
              label="Mật khẩu mới (tối thiểu 8 ký tự gồm chữ & số) *"
              value={newPassword}
              disabled={lockSeconds > 0}
              autoComplete="new-password"
              onChange={setNewPassword}
              error={errors.newPassword}
            />

            <PasswordInput
              id="fp-confirm-pass"
              label="Xác nhận mật khẩu mới *"
              value={confirmPassword}
              disabled={lockSeconds > 0}
              autoComplete="new-password"
              onChange={setConfirmPassword}
              error={errors.confirmPassword}
            />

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
              className="lux-btn-gold w-full px-4 py-3 text-sm disabled:opacity-55"
            >
              <KeyRound className="h-4 w-4" />
              <span>
                {lockSeconds > 0
                  ? `Đang khóa tạm (${lockSeconds}s)`
                  : loading
                    ? 'Đang cập nhật...'
                    : 'Xác nhận đổi mật khẩu'}
              </span>
            </button>
          </form>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-[#ECE1CC] pt-4 text-xs">
          <Link href="/auth/login" className="font-bold text-primary hover:underline">
            ← Quay lại Đăng nhập
          </Link>
          <Link href="/auth/register" className="font-semibold text-slate-600 hover:text-primary">
            Đăng ký Gmail mới
          </Link>
        </div>
      </div>
    </div>
  );
}
