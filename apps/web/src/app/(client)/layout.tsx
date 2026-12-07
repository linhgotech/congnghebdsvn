import React from 'react';
import { ClientFooter, ClientHeader } from '@/components/client/ClientHeader';

export default function ClientPortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <ClientHeader />
      <main className="flex-1">{children}</main>
      <ClientFooter />
    </div>
  );
}
