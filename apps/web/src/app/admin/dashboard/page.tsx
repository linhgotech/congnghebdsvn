'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Building2,
  Eye,
  Flame,
  Radar,
  ScrollText,
  TrendingUp,
} from 'lucide-react';
import { CHANNEL_LABELS, DashboardMetricsDto, LeadTier, PageSizeOption } from '@propflow/shared';
import { apiClient } from '@/lib/api-client';
import { FALLBACK_DASHBOARD_METRICS } from '@/lib/fallback-data';
import { useAdminContext } from '@/components/admin/AdminShell';
import { StatusBadge, TableSkeleton } from '@/components/ui/UiPrimitives';
import { ListFilterBar, PaginationBar } from '@/components/ui/DataTableControls';

const DashboardChartsLazy = dynamic(
  () => import('@/components/admin/DashboardCharts'),
  {
    ssr: false,
    loading: () => <div className="h-72 w-full animate-pulse rounded-xl bg-slate-100" />,
  },
);

export default function AdminDashboardPage() {
  const { provinceScope } = useAdminContext();
  const [postSearch, setPostSearch] = useState('');
  const [postChannel, setPostChannel] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<PageSizeOption>(10);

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

  const filteredTopPosts = useMemo(() => {
    const source = metrics?.topPosts ?? [];
    return source.filter((post) => {
      if (postChannel && post.channelCode !== postChannel) return false;
      if (
        postSearch.trim() &&
        !`${post.propertyCode} ${post.propertyTitle} ${post.trackingShortCode}`
          .toLowerCase()
          .includes(postSearch.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [metrics?.topPosts, postChannel, postSearch]);

  const totalTopPosts = filteredTopPosts.length;
  const totalTopPages = Math.max(1, Math.ceil(totalTopPosts / limit));
  const paginatedTopPosts = filteredTopPosts.slice((page - 1) * limit, page * limit);

  if (isLoading || !metrics) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="lux-card h-28 animate-pulse" />
          ))}
        </div>
        <TableSkeleton rows={5} />
      </div>
    );
  }

  const { kpis } = metrics;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
            Công Nghệ Bất Động Sản · Cần Thơ &amp; 34 Tỉnh Thành
          </p>
          <h1 className="font-heading text-2xl font-extrabold text-slate-900">
            Trung tâm Điều hành Realtime
          </h1>
          <p className="text-sm text-slate-600">
            Theo dõi trực tuyến kho BĐS, lượt xem thực chống bot, truy vết bài đăng đa kênh &amp; phễu
            Lead CRM 360°.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/post-trace"
            className="lux-btn-emerald inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <Radar className="h-4 w-4" />
            Truy vết bài đăng
          </Link>
          <Link
            href="/admin/activity-logs"
            className="lux-btn-gold inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <ScrollText className="h-4 w-4" />
            Log thành viên
          </Link>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            Cập nhật: {new Date(metrics.generatedAt).toLocaleTimeString('vi-VN')}
          </span>
        </div>
      </div>

      {/* 4 Luxury 3D KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="lux-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Kho BĐS khả dụng
            </span>
            <div className="lux-icon-3d flex h-9 w-9 items-center justify-center rounded-xl text-emerald-700">
              <Building2 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 font-heading text-3xl font-extrabold text-slate-900 tabular-nums">
            {kpis.availableProperties}
            <span className="ml-1.5 text-sm font-semibold text-slate-400">
              / {kpis.totalProperties} căn
            </span>
          </p>
          <p className="mt-1 text-xs font-semibold text-emerald-700">
            {kpis.soldLeasedProperties} căn đã giao dịch (giữ SEO SoldOut)
          </p>
        </div>

        <div className="lux-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Lượt xem thực (&gt;=5s)
            </span>
            <div className="lux-icon-3d flex h-9 w-9 items-center justify-center rounded-xl text-emerald-700">
              <Eye className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 font-heading text-3xl font-extrabold text-emerald-800 tabular-nums">
            {kpis.totalVerifiedViews.toLocaleString('vi-VN')}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums">
            Raw: {kpis.totalRawViews.toLocaleString('vi-VN')} · Đã lọc{' '}
            <strong className="text-amber-700">{kpis.botFilterRatioPct}%</strong> bot/lướt nhanh
          </p>
        </div>

        <div className="lux-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Tổng Lead &amp; Khách HOT
            </span>
            <div className="lux-icon-3d flex h-9 w-9 items-center justify-center rounded-xl text-red-600">
              <Flame className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 font-heading text-3xl font-extrabold text-slate-900 tabular-nums">
            {kpis.totalLeads}
            <span className="ml-2 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-extrabold text-red-700">
              {kpis.hotLeads} HOT
            </span>
          </p>
          <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums">
            WARM: {kpis.warmLeads} · COLD: {kpis.coldLeads} (tự động gộp theo SĐT)
          </p>
        </div>

        <div className="lux-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Chuyển đổi &amp; Tin đa kênh
            </span>
            <div className="lux-icon-3d flex h-9 w-9 items-center justify-center rounded-xl text-amber-700">
              <TrendingUp className="h-4 w-4" />
            </div>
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
        <div className="lux-card p-5 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-heading text-base font-bold text-slate-900">
                So sánh Lượt xem thực vs Tương tác &amp; Lead theo từng kênh
              </h2>
              <p className="text-xs text-slate-500">
                Website SEO · Facebook Page · Zalo OA · Cổng tin BĐS
              </p>
            </div>
            <Link
              href="/admin/syndication"
              className="text-xs font-bold text-emerald-700 hover:underline"
            >
              Mở trung tâm đăng tin →
            </Link>
          </div>
          <DashboardChartsLazy channelPerformance={metrics.channelPerformance} />
        </div>

        {/* Lead Conversion Funnel */}
        <div className="lux-card p-5 lg:col-span-4">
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
                  <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-amber-100/70">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#D4A017] transition-all"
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
        <div className="lux-card p-5 lg:col-span-7">
          <h2 className="font-heading text-base font-bold text-slate-900">
            Bản đồ nhiệt Nguồn hàng &amp; Nhu cầu theo Phường/Xã
          </h2>
          <p className="text-xs text-slate-500">
            Nhận diện khu vực cầu vượt cung để ưu tiên gom hàng &amp; đẩy quảng cáo
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-amber-200/80 text-slate-500">
                  <th className="pb-2.5 font-bold">Phường / Xã</th>
                  <th className="pb-2.5 text-right font-bold">Nguồn cung</th>
                  <th className="pb-2.5 text-right font-bold">Nhu cầu khách</th>
                  <th className="pb-2.5 text-right font-bold">Đơn giá TB/m²</th>
                  <th className="pb-2.5 text-right font-bold">Tín hiệu nhiệt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.wardHeatmap.map((w) => {
                  const hotRatio = w.demandCount >= w.supplyCount;
                  return (
                    <tr key={w.wardCode} className="hover:bg-[#FAF7F2]">
                      <td className="py-2.5 font-bold text-slate-900">{w.wardName}</td>
                      <td className="py-2.5 text-right font-semibold tabular-nums">
                        {w.supplyCount} căn
                      </td>
                      <td className="py-2.5 text-right font-bold text-emerald-700 tabular-nums">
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
        <div className="lux-card p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-slate-900">
              <Activity className="h-4 w-4 text-emerald-700" />
              Luồng sự kiện CRM &amp; AI Realtime
            </h2>
            <Link href="/admin/crm" className="text-xs font-bold text-emerald-700 hover:underline">
              Mở CRM 360° →
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {metrics.recentActivities.slice(0, 6).map((act) => (
              <div
                key={act.id}
                className="rounded-xl border border-amber-200/70 bg-[#FAF7F2]/80 p-3 text-xs"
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

      {/* Top Performing Posts with Universal Filters & Pagination */}
      <div className="lux-card overflow-hidden">
        <div className="border-b border-amber-200/70 p-5">
          <h2 className="font-heading text-base font-bold text-slate-900">
            Top bài đăng đa kênh hiệu quả nhất
          </h2>
          <p className="text-xs text-slate-500">
            Lọc theo kênh đăng tin, từ khóa hoặc khoảng thời gian
          </p>
          <div className="mt-3">
            <ListFilterBar
              search={postSearch}
              onSearchChange={(v) => {
                setPostSearch(v);
                setPage(1);
              }}
              searchPlaceholder="Tìm mã BĐS, tiêu đề, mã tracking..."
              dateFrom={dateFrom}
              dateTo={dateTo}
              onDateFromChange={(v) => {
                setDateFrom(v);
                setPage(1);
              }}
              onDateToChange={(v) => {
                setDateTo(v);
                setPage(1);
              }}
              onReset={() => {
                setPostSearch('');
                setPostChannel('');
                setDateFrom('');
                setDateTo('');
                setPage(1);
              }}
            >
              <select
                aria-label="Lọc theo kênh đăng"
                value={postChannel}
                onChange={(e) => {
                  setPostChannel(e.target.value);
                  setPage(1);
                }}
                className="lux-input rounded-xl px-3 py-2 text-xs font-semibold"
              >
                <option value="">Tất cả kênh</option>
                {Object.entries(CHANNEL_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </ListFilterBar>
          </div>
        </div>

        <div className="overflow-x-auto px-5 py-3">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-amber-200/70 text-slate-500">
                <th className="pb-2.5 font-bold">Mã BĐS / Tiêu đề</th>
                <th className="pb-2.5 font-bold">Kênh</th>
                <th className="pb-2.5 font-bold">Tracking Code</th>
                <th className="pb-2.5 text-right font-bold">Raw Views</th>
                <th className="pb-2.5 text-right font-bold">Verified (&gt;=5s)</th>
                <th className="pb-2.5 text-right font-bold">Click SĐT</th>
                <th className="pb-2.5 text-right font-bold">Lead</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedTopPosts.map((post) => (
                <tr key={post.id} className="hover:bg-[#FAF7F2]">
                  <td className="py-2.5">
                    <span className="font-bold text-emerald-800">{post.propertyCode}</span>{' '}
                    <span className="text-slate-700">{post.propertyTitle}</span>
                  </td>
                  <td className="py-2.5 font-semibold">
                    {CHANNEL_LABELS[post.channelCode] || post.channelCode}
                  </td>
                  <td className="py-2.5 font-mono text-[11px] text-slate-600">
                    {post.trackingShortCode}
                  </td>
                  <td className="py-2.5 text-right text-slate-500 tabular-nums">{post.rawViews}</td>
                  <td className="py-2.5 text-right font-bold text-emerald-700 tabular-nums">
                    {post.verifiedViews}
                  </td>
                  <td className="py-2.5 text-right font-semibold text-amber-700 tabular-nums">
                    {post.phoneClicks}
                  </td>
                  <td className="py-2.5 text-right font-bold text-emerald-800 tabular-nums">
                    {post.leadCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={page}
          totalPages={totalTopPages}
          total={totalTopPosts}
          pageSize={limit}
          onPageChange={setPage}
          onPageSizeChange={(nextLimit) => {
            setLimit(nextLimit as PageSizeOption);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
}
