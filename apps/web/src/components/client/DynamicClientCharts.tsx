'use client';

import dynamic from 'next/dynamic';
import { PropertyDto } from '@propflow/shared';

const CanThoPriceChartLazy = dynamic(
  () => import('@/components/client/CanThoPriceChart'),
  {
    ssr: false,
    loading: () => (
      <div className="h-80 w-full animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
    ),
  },
);

const InteractiveSplitMapLazy = dynamic(
  () => import('@/components/client/InteractiveSplitMap'),
  {
    ssr: false,
    loading: () => (
      <div className="h-[540px] w-full animate-pulse rounded-2xl border border-slate-200 bg-white" />
    ),
  },
);

export function DynamicCanThoPriceChart() {
  return <CanThoPriceChartLazy />;
}

export function DynamicInteractiveSplitMap({ properties }: { properties: PropertyDto[] }) {
  return <InteractiveSplitMapLazy properties={properties} />;
}
