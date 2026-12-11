'use client';

import React, { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { UserProfileDto, UserRole } from '@propflow/shared';
import { setStoredSession } from '@/lib/api-client';
import { useToast } from '@/components/ui/ToastProvider';

function OAuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { pushToast } = useToast();

  useEffect(() => {
    const accessToken = searchParams.get('accessToken');
    const userB64 = searchParams.get('user');
    if (!accessToken) {
      router.replace('/auth/login?oauthError=Thiếu+mã+xác+thực+OAuth');
      return;
    }

    let user: UserProfileDto | undefined;
    if (userB64) {
      try {
        const padded = userB64.replace(/-/g, '+').replace(/_/g, '/');
        user = JSON.parse(atob(padded)) as UserProfileDto;
      } catch {
        user = undefined;
      }
    }

    setStoredSession(accessToken, user);
    pushToast({
      type: 'success',
      title: 'Đăng nhập liên kết thành công!',
      description: `Chào mừng ${user?.fullName || 'thành viên'} đến với Công Nghệ Bất Động Sản.`,
    });

    const isStaff =
      user &&
      [UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.AGENT].includes(user.role);
    router.replace(isStaff ? '/admin/dashboard' : '/');
  }, [router, searchParams, pushToast]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="lux-card p-8 text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-gold" />
        <p className="mt-4 font-heading text-sm font-bold text-primary-800">
          Đang hoàn tất xác thực tài khoản liên kết...
        </p>
      </div>
    </div>
  );
}

export default function OAuthCallbackPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <OAuthCallbackInner />
    </Suspense>
  );
}
