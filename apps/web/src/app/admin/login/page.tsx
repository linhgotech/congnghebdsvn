import React, { Suspense } from 'react';
import { LoginFormCard } from '@/components/auth/AuthForms';

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <LoginFormCard />
    </Suspense>
  );
}
