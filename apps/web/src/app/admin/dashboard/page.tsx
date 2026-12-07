'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Building2,
  Eye,
  Flame,
  TrendingUp,
} from 'lucide-react';
import { CHANNEL_LABELS, DashboardMetricsDto, LeadTier } from '@propflow/shared';
import { apiClient } from '@/lib/api-client';
import { FALLBACK_DASHBOARD_METRICS } from '@/lib/fallback-data';
import { useAdminContext } from '@/components/admin/AdminShell';
import { StatusBadge, TableSkeleton } from '@/components/ui/UiPrimitives';

const DashboardChartsLazy = dynamic(
  () => import('@/components/admin/DashboardCharts'),
  {
    ssr: false,
    loading: () => <div className="h-72 w-full animate-pulse rounded-xl bg-slate-100" />,
  },
);

export default function AdminDashboardPage() {
  const { provinceScope } = useAdminContext();

  const { data: metrics, isLoading } = useQuery<DashboardMetricsDto>({
    queryKey: ['dashboard-metrics', provinceScope],
    queryFn: async () => {
      try {
        const res = await apiClient.get(`/api/v1/analytics/dashboard?provinceCode=${provinceScope}`);
        if (res.data?.data) return res.data.data as DashboardMetricsDto;
      } catch {
        // Fallback snapshot when unauthenticated preview or API offline
      }
      return { ...FALLBACK_DASHBOARD_METRICS, provinceScope };
    },
  });

  if (isLoading || !metrics) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
        <TableSkeleton rows={5} />
      </div>
    );
  }

  const { kpis } = metrics;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-slate-900">
            Realtime Command Center
          </h1>
          <p className="text-sm text-slate-600">
            Theo dõi trực tuyến kho BĐS, lượt xem thực chống bot, hiệu suất kênh đăng tin & phễu
            Lead CRM 360°.
          </p>
        </div>
        <p className="text-xs font-medium text-slate-500 tabular-nums">
          Cập nhật: {new Date(metrics.generatedAt).toLocaleTimeString('vi-VN')}
        </p>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Kho BĐS khả dụng
            </span>
            <Building2 className="h-5 w-5 text-primary" />
          </div>
          <p className="mt-2 font-heading text-3xl font-extrabold text-slate-900 tabular-nums">
            {kpis.availableProperties}
            <span className="ml-1.5 text-sm font-semibold text-slate-400">
              / {kpis.totalProperties} căn
            </span>
          </p>
          <p className="mt-1 text-xs font-medium text-emerald-700">
            {kpis.soldLeasedProperties} căn đã giao dịch (giữ SEO SoldOut)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Lượt xem thực (&gt;=5s)
            </span>
            <Eye className="h-5 w-5 text-primary" />
          </div>
          <p className="mt-2 font-heading text-3xl font-extrabold text-primary tabular-nums">
            {kpis.totalVerifiedViews.toLocaleString('vi-VN')}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums">
            Raw: {kpis.totalRawViews.toLocaleString('vi-VN')} · Đã lọc{' '}
            <strong className="text-amber-700">{kpis.botFilterRatioPct}%</strong> bot/lướt nhanh
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Tổng Lead & Khách HOT
            </span>
            <Flame className="h-5 w-5 text-red-600" />
          </div>
          <p className="mt-2 font-heading text-3xl font-extrabold text-slate-900 tabular-nums">
            {kpis.totalLeads}
            <span className="ml-2 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-extrabold text-red-700">
              {kpis.hotLeads} HOT
            </span>
          </p>
          <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums">
            WARM: {kpis.warmLeads} · COLD: {kpis.coldLeads} (tự động gộp theo SĐT)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Chuyển đổi & Tin đa kênh
            </span>
            <TrendingUp className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-2 font-heading text-3xl font-extrabold text-emerald-700 tabular-nums">
            {kpis.conversionRatePct}%
          </p>
          <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums">
            {kpis.activeChannelPosts} bài đăng đang chạy đo lường UTM
          </p>
        </div>
      </div>

      {/* Charts + Funnel */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-heading text-base font-bold text-slate-900">
                So sánh Lượt xem thực vs Tương tác & Lead theo từng kênh
              </h2>
              <p className="text-xs text-slate-500">
                Website SEO · Facebook Page · Zalo OA · Cổng tin BĐS
              </p>
            </div>
            <Link
              href="/admin/syndication"
              className="text-xs font-bold text-primary hover:underline"
            >
              Mở trung tâm đăng tin →
            </Link>
          </div>
          <DashboardChartsLazy channelPerformance={metrics.channelPerformance} />
        </div>

        {/* Lead Conversion Funnel */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-4">
          <h2 className="font-heading text-base font-bold text-slate-900">Phễu chuyển đổi Lead</h2>
          <p className="text-xs text-slate-500">Hành trình từ lượt hiển thị đến khách HOT</p>
          <div className="mt-4 space-y-3">
            {metrics.leadFunnel.map((step, idx) => {
              const widthPct = Math.max(
                14,
                Math.round((step.count / Math.max(metrics.leadFunnel[0]?.count || 1, 1)) * 100),
              );
              return (
                <div key={step.stage}>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700">
                      {idx + 1}. {step.label}
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {step.count.toLocaleString('vi-VN')} ({step.conversionPct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0F4C81] to-[#D97706] transition-all"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Ward Heatmap + Live Activity Feed */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <h2 className="font-heading text-base font-bold text-slate-900">
            Bản đồ nhiệt Nguồn hàng & Nhu cầu theo Phường/Xã
          </h2>
          <p className="text-xs text-slate-500">
            Nhận diện khu vực cầu vượt cung để ưu tiên gom hàng & đẩy quảng cáo
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2.5 font-bold">Phường / Xã</th>
                  <th className="pb-2.5 font-bold text-right">Nguồn cung</th>
                  <th className="pb-2.5 font-bold text-right">Nhu cầu khách</th>
                  <th className="pb-2.5 font-bold text-right">Đơn giá TB/m²</th>
                  <th className="pb-2.5 font-bold text-right">Tín hiệu nhiệt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.wardHeatmap.map((w) => {
                  const hotRatio = w.demandCount >= w.supplyCount;
                  return (
                    <tr key={w.wardCode} className="hover:bg-slate-50">
                      <td className="py-2.5 font-bold text-slate-900">{w.wardName}</td>
                      <td className="py-2.5 text-right font-semibold tabular-nums">{w.supplyCount} căn</td>
                      <td className="py-2.5 text-right font-semibold text-primary tabular-nums">
                        {w.demandCount} nhu cầu
                      </td>
                      <td className="py-2.5 text-right font-semibold tabular-nums">
                        {w.avgPricePerM2Vnd > 0
                          ? `${(w.avgPricePerM2Vnd / 1_000_000).toFixed(1)} tr/m²`
                          : '—'}
                      </td>
                      <td className="py-2.5 text-right">
                        <StatusBadge variant={hotRatio ? 'danger' : 'success'}>
                          {hotRatio ? 'Cầu cao · Thiếu hàng' : 'Cân bằng'}
                        </StatusBadge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Live Feed */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-slate-900">
              <Activity className="h-4 w-4 text-primary" />
              Luồng sự kiện CRM & AI Realtime
            </h2>
            <Link href="/admin/crm" className="text-xs font-bold text-primary hover:underline">
              Mở CRM 360° →
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {metrics.recentActivities.slice(0, 6).map((act) => (
              <div
                key={act.id}
                className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">
                    {act.customerName || 'Khách hàng'}
                  </span>
                  {act.leadTier && (
                    <StatusBadge
                      variant={
                        act.leadTier === LeadTier.HOT
                          ? 'danger'
                          : act.leadTier === LeadTier.WARM
                            ? 'warning'
                            : 'neutral'
                      }
                    >
                      {act.leadTier}
                    </StatusBadge>
                  )}
                </div>
                <p className="mt-1 text-slate-700">{act.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Performing Posts */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-heading text-base font-bold text-slate-900">
          Top bài đăng đa kênh hiệu quả nhất
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="pb-2.5 font-bold">Mã BĐS / Tiêu đề</th>
                <th className="pb-2.5 font-bold">Kênh</th>
                <th className="pb-2.5 font-bold">Tracking Code</th>
                <th className="pb-2.5 font-bold text-right">Raw Views</th>
                <th className="pb-2.5 font-bold text-right">Verified (&gt;=5s)</th>
                <th className="pb-2.5 font-bold text-right">Click SĐT</th>
                <th className="pb-2.5 font-bold text-right">Lead</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metrics.topPosts.map((post) => (
                <tr key={post.id} className="hover:bg-slate-50">
                  <td className="py-2.5">
                    <span className="font-bold text-primary">{post.propertyCode}</span>{' '}
                    <span className="text-slate-700">{post.propertyTitle}</span>
                  </td>
                  <td className="py-2.5 font-semibold">
                    {CHANNEL_LABELS[post.channelCode] || post.channelCode}
                  </td>
                  <td className="py-2.5 font-mono text-[11px] text-slate-600">
                    {post.trackingShortCode}
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-slate-500">{post.rawViews}</td>
                  <td className="py-2.5 text-right font-bold text-primary tabular-nums">
                    {post.verifiedViews}
                  </td>
                  <td className="py-2.5 text-right font-semibold text-amber-700 tabular-nums">
                    {post.phoneClicks}
                  </td>
                  <td className="py-2.5 text-right font-bold text-emerald-700 tabular-nums">
                    {post.leadCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
