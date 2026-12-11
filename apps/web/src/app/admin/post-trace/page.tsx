'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  FileSearch,
  History,
  Image as ImageIcon,
  Link2,
  Radar,
  Sparkles,
  Tag,
  User,
} from 'lucide-react';
import {
  CHANNEL_LABELS,
  ChannelCode,
  formatVndPrice,
  PostTraceMatchDto,
  PostTraceRunDto,
  PostTraceScanInput,
  PostTraceScanSchema,
} from '@propflow/shared';
import { apiClient } from '@/lib/api-client';
import { useToast } from '@/components/ui/ToastProvider';
import {
  EmptyState,
  FieldError,
  StatusBadge,
  TableSkeleton,
} from '@/components/ui/UiPrimitives';
import { ListFilterBar, PaginationBar } from '@/components/ui/DataTableControls';

interface PaginatedMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const CHANNEL_BADGE_MAP: Record<string, string> = {
  WEBSITE: 'Website SEO',
  FACEBOOK_PAGE: 'Facebook Page',
  ZALO_OA: 'Zalo OA',
  PORTAL_BDS: 'Cổng tin BĐS',
  EXTERNAL_WEB: 'Nguồn ngoài',
};

function formatDateTime(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function ScorePill({ label, value }: { label: string; value: number }) {
  const tone =
    value >= 75
      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
      : value >= 45
        ? 'border-amber-300 bg-amber-50 text-amber-800'
        : 'border-slate-200 bg-slate-50 text-slate-600';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold tabular-nums ${tone}`}
    >
      <span>{label}:</span>
      <span>{value}%</span>
    </span>
  );
}

export default function AdminPostTracePage() {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  // Scan Form State
  const [sourceUrl, setSourceUrl] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [fallbackTitle, setFallbackTitle] = useState('');
  const [fallbackDescription, setFallbackDescription] = useState('');
  const [fallbackPriceBillion, setFallbackPriceBillion] = useState('');
  const [fallbackImageUrl, setFallbackImageUrl] = useState('');
  const [minSimilarity, setMinSimilarity] = useState(25);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [latestRun, setLatestRun] = useState<PostTraceRunDto | null>(null);

  // Active Tab & Filters
  const [activeTab, setActiveTab] = useState<'MATCHES' | 'RUNS'>('MATCHES');
  const [selectedRunId, setSelectedRunId] = useState<string>('');

  // Matches Filters & Pagination
  const [matchSearch, setMatchSearch] = useState('');
  const [matchChannel, setMatchChannel] = useState('ALL');
  const [matchMinScore, setMatchMinScore] = useState('');
  const [matchDateFrom, setMatchDateFrom] = useState('');
  const [matchDateTo, setMatchDateTo] = useState('');
  const [matchPage, setMatchPage] = useState(1);
  const [matchPageSize, setMatchPageSize] = useState(10);

  // Runs Filters & Pagination
  const [runSearch, setRunSearch] = useState('');
  const [runDateFrom, setRunDateFrom] = useState('');
  const [runDateTo, setRunDateTo] = useState('');
  const [runPage, setRunPage] = useState(1);
  const [runPageSize, setRunPageSize] = useState(10);

  const matchesQuery = useQuery<{ items: PostTraceMatchDto[]; meta: PaginatedMeta }>({
    queryKey: [
      'post-trace-matches',
      selectedRunId,
      matchChannel,
      matchMinScore,
      matchSearch,
      matchDateFrom,
      matchDateTo,
      matchPage,
      matchPageSize,
    ],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (selectedRunId) qs.set('traceRunId', selectedRunId);
      if (matchChannel && matchChannel !== 'ALL') qs.set('channelCode', matchChannel);
      if (matchMinScore) qs.set('minScore', matchMinScore);
      if (matchSearch.trim()) qs.set('search', matchSearch.trim());
      if (matchDateFrom) qs.set('dateFrom', matchDateFrom);
      if (matchDateTo) qs.set('dateTo', matchDateTo);
      qs.set('page', String(matchPage));
      qs.set('limit', String(matchPageSize));

      const res = await apiClient.get(`/api/v1/post-trace/matches?${qs.toString()}`);
      return {
        items: (res.data?.data as PostTraceMatchDto[]) || [],
        meta: (res.data?.meta as PaginatedMeta) || {
          total: 0,
          page: matchPage,
          limit: matchPageSize,
          totalPages: 1,
        },
      };
    },
  });

  const runsQuery = useQuery<{ items: PostTraceRunDto[]; meta: PaginatedMeta }>({
    queryKey: ['post-trace-runs', runSearch, runDateFrom, runDateTo, runPage, runPageSize],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (runSearch.trim()) qs.set('search', runSearch.trim());
      if (runDateFrom) qs.set('dateFrom', runDateFrom);
      if (runDateTo) qs.set('dateTo', runDateTo);
      qs.set('page', String(runPage));
      qs.set('limit', String(runPageSize));

      const res = await apiClient.get(`/api/v1/post-trace/runs?${qs.toString()}`);
      return {
        items: (res.data?.data as PostTraceRunDto[]) || [],
        meta: (res.data?.meta as PaginatedMeta) || {
          total: 0,
          page: runPage,
          limit: runPageSize,
          totalPages: 1,
        },
      };
    },
  });

  const scanMutation = useMutation({
    mutationFn: async (payload: PostTraceScanInput) => {
      const res = await apiClient.post('/api/v1/post-trace/scan', payload);
      return res.data?.data as PostTraceRunDto;
    },
    onSuccess: (run) => {
      setLatestRun(run);
      setSelectedRunId(run.id);
      setActiveTab('MATCHES');
      setMatchPage(1);
      queryClient.invalidateQueries({ queryKey: ['post-trace-matches'] });
      queryClient.invalidateQueries({ queryKey: ['post-trace-runs'] });
      pushToast({
        type: 'success',
        title: `Đã quét ${run.totalScanned} bài đăng đa kênh!`,
        description: `Phát hiện ${run.matchesCount} bài đăng tương tự theo nội dung, hình ảnh và giá cả.`,
      });
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.error?.message ||
        'Không thể thực hiện quét truy vết. Vui lòng kiểm tra phiên đăng nhập Admin và đường dẫn.';
      pushToast({ type: 'error', title: 'Truy vết bài đăng thất bại', description: msg });
    },
  });

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice =
      fallbackPriceBillion.trim() && Number(fallbackPriceBillion) > 0
        ? Math.round(Number(fallbackPriceBillion) * 1_000_000_000)
        : undefined;

    const payload = {
      sourceUrl: sourceUrl.trim(),
      fallbackTitle: fallbackTitle.trim() || undefined,
      fallbackDescription: fallbackDescription.trim() || undefined,
      fallbackPriceVnd: parsedPrice,
      fallbackImages: fallbackImageUrl.trim() ? [fallbackImageUrl.trim()] : undefined,
      minSimilarity,
    };

    const parsed = PostTraceScanSchema.safeParse(payload);
    if (!parsed.success) {
      const nextErr: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || '_root');
        if (!nextErr[key]) nextErr[key] = issue.message;
      }
      setFormErrors(nextErr);
      return;
    }

    setFormErrors({});
    scanMutation.mutate(parsed.data);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
            Công Nghệ Bất Động Sản · Quản trị Đa kênh
          </p>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-slate-900">
            <Radar className="h-6 w-6 text-emerald-700" />
            Truy vết bài đăng bất động sản đa kênh
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Nhập đường dẫn sản phẩm/bài đăng bất động sản để tự động phân tích nội dung, hình ảnh
            sản phẩm, mức giá, thời gian đăng &amp; người đăng trên toàn bộ các kênh đã phát hành.
          </p>
        </div>
      </div>

      {/* Scan Form Card */}
      <form onSubmit={handleScanSubmit} className="lux-card p-5" noValidate>
        <div className="grid gap-3 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <label className="text-xs font-bold uppercase tracking-wide text-slate-700">
              Link sản phẩm / bài đăng BĐS cần truy vết *
            </label>
            <div className="relative mt-1.5">
              <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-700" />
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://bds.lamthutuc.vn/bds/... hoặc link Facebook / Zalo / Cổng tin BĐS"
                className="lux-input w-full py-2.5 pl-9 pr-3 text-sm"
              />
            </div>
            <FieldError message={formErrors.sourceUrl} />
          </div>

          <div className="lg:col-span-2">
            <label className="text-xs font-bold uppercase tracking-wide text-slate-700">
              Ngưỡng khớp ({minSimilarity}%)
            </label>
            <input
              type="range"
              min={15}
              max={90}
              step={5}
              value={minSimilarity}
              onChange={(e) => setMinSimilarity(Number(e.target.value))}
              className="mt-3.5 w-full accent-[#047857]"
            />
          </div>

          <div className="flex items-end lg:col-span-3">
            <button
              type="submit"
              disabled={scanMutation.isPending}
              className="lux-btn-emerald flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              <span>{scanMutation.isPending ? 'Đang quét đa kênh...' : 'Quét & Truy vết'}</span>
            </button>
          </div>
        </div>

        {/* Optional Metadata Hints for walled-garden links (Facebook/Zalo private posts) */}
        <div className="mt-3 border-t border-amber-200/70 pt-3">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 hover:underline"
          >
            {showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            Bổ sung thông tin đối chiếu (dành cho link Facebook/Zalo bị giới hạn đọc công khai)
          </button>

          {showAdvanced && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="text-xs font-semibold text-slate-700">Tiêu đề bài đăng gốc</label>
                <input
                  type="text"
                  value={fallbackTitle}
                  onChange={(e) => setFallbackTitle(e.target.value)}
                  placeholder="VD: Bán nhà phố KDC Hồng Phát Ninh Kiều"
                  className="lux-input mt-1 w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Mức giá (Tỷ VNĐ)</label>
                <input
                  type="number"
                  step="0.1"
                  value={fallbackPriceBillion}
                  onChange={(e) => setFallbackPriceBillion(e.target.value)}
                  placeholder="VD: 4.8"
                  className="lux-input mt-1 w-full px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Link ảnh đại diện sản phẩm</label>
                <input
                  type="url"
                  value={fallbackImageUrl}
                  onChange={(e) => setFallbackImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="lux-input mt-1 w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Mô tả tóm tắt</label>
                <input
                  type="text"
                  value={fallbackDescription}
                  onChange={(e) => setFallbackDescription(e.target.value)}
                  placeholder="Diện tích, pháp lý, vị trí..."
                  className="lux-input mt-1 w-full px-3 py-2 text-xs"
                />
              </div>
            </div>
          )}
        </div>
      </form>

      {/* Latest Scan Highlight Summary */}
      {latestRun && (
        <div className="lux-card border-emerald-300/80 bg-gradient-to-r from-emerald-50/80 via-[#FAF7F2] to-amber-50/70 p-4">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge variant="success">Kết quả truy vết mới nhất</StatusBadge>
                <span className="text-xs font-bold text-slate-700">
                  Nguồn: {CHANNEL_BADGE_MAP[latestRun.sourceChannel || ''] || latestRun.sourceChannel || 'Đa kênh'}
                </span>
                {latestRun.sourcePriceVnd && (
                  <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-extrabold text-amber-900 tabular-nums">
                    Giá gốc: {formatVndPrice(latestRun.sourcePriceVnd)}
                  </span>
                )}
              </div>
              <p className="mt-1.5 truncate font-heading text-base font-extrabold text-slate-900">
                {latestRun.sourceTitle || latestRun.sourceUrl}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Người đăng gốc: <strong>{latestRun.sourceAuthor || 'Chưa xác định'}</strong> · Đã
                quét <strong className="tabular-nums">{latestRun.totalScanned}</strong> bài đăng →
                Tìm thấy <strong className="text-emerald-800 tabular-nums">{latestRun.matchesCount}</strong>{' '}
                bài tương tự trên các kênh.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedRunId('')}
              className="shrink-0 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-emerald-500 hover:text-emerald-800"
            >
              Xem tất cả bài đã thu thập
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-amber-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab('MATCHES')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${
              activeTab === 'MATCHES'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-slate-600 hover:text-emerald-800'
            }`}
          >
            <FileSearch className="h-3.5 w-3.5" />
            Danh sách bài tương tự đa kênh
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('RUNS')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${
              activeTab === 'RUNS'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-slate-600 hover:text-emerald-800'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Lịch sử phiên quét truy vết
          </button>
        </div>

        {selectedRunId && activeTab === 'MATCHES' && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900">
            <span>Đang lọc theo phiên quét #{selectedRunId.slice(0, 8)}</span>
            <button
              type="button"
              onClick={() => {
                setSelectedRunId('');
                setMatchPage(1);
              }}
              className="font-extrabold text-red-600 hover:underline"
            >
              × Bỏ lọc phiên
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: MULTI-CHANNEL MATCHES */}
      {activeTab === 'MATCHES' && (
        <div className="space-y-4">
          <ListFilterBar
            search={matchSearch}
            onSearchChange={(v) => {
              setMatchSearch(v);
              setMatchPage(1);
            }}
            searchPlaceholder="Tìm tiêu đề bài đăng, người đăng, URL..."
            dateFrom={matchDateFrom}
            onDateFromChange={(v) => {
              setMatchDateFrom(v);
              setMatchPage(1);
            }}
            dateTo={matchDateTo}
            onDateToChange={(v) => {
              setMatchDateTo(v);
              setMatchPage(1);
            }}
            onReset={() => {
              setSelectedRunId('');
              setMatchSearch('');
              setMatchChannel('ALL');
              setMatchMinScore('');
              setMatchDateFrom('');
              setMatchDateTo('');
              setMatchPage(1);
            }}
          >
            <select
              aria-label="Lọc kênh đăng tin"
              value={matchChannel}
              onChange={(e) => {
                setMatchChannel(e.target.value);
                setMatchPage(1);
              }}
              className="lux-input rounded-xl px-3 py-2 text-xs font-semibold"
            >
              <option value="ALL">Tất cả kênh đã đăng</option>
              {Object.entries(CHANNEL_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>

            <select
              aria-label="Mức độ tương đồng tối thiểu"
              value={matchMinScore}
              onChange={(e) => {
                setMatchMinScore(e.target.value);
                setMatchPage(1);
              }}
              className="lux-input rounded-xl px-3 py-2 text-xs font-semibold"
            >
              <option value="">Mọi mức tương đồng</option>
              <option value="80">Rất cao (&gt;= 80%)</option>
              <option value="60">Cao (&gt;= 60%)</option>
              <option value="40">Trung bình (&gt;= 40%)</option>
              <option value="25">Mở rộng (&gt;= 25%)</option>
            </select>
          </ListFilterBar>

          {matchesQuery.isLoading ? (
            <TableSkeleton rows={6} />
          ) : (matchesQuery.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              title="Chưa có bài đăng tương tự nào trong bộ lọc hiện tại"
              description="Dán một link bài đăng BĐS vào khung phía trên và bấm Quét & Truy vết để hệ thống phân tích đa kênh."
            />
          ) : (
            <div className="lux-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-amber-200/80 bg-[#FAF7F2] text-slate-600">
                      <th className="px-4 py-3 font-bold">Bài đăng &amp; Hình ảnh</th>
                      <th className="px-4 py-3 font-bold">Kênh phát hành</th>
                      <th className="px-4 py-3 text-right font-bold">Giá &amp; Chênh lệch</th>
                      <th className="px-4 py-3 font-bold">Ai đăng / Thời gian</th>
                      <th className="px-4 py-3 font-bold">Điểm phân tích (Nội dung · Ảnh · Giá)</th>
                      <th className="px-4 py-3 text-right font-bold">Liên kết</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {matchesQuery.data?.items.map((item) => (
                      <tr key={item.id} className="hover:bg-[#FAF7F2]/70">
                        <td className="max-w-xs px-4 py-3">
                          <div className="flex items-start gap-3">
                            <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-amber-200 bg-slate-100">
                              {item.thumbnailUrl ? (
                                <img
                                  src={item.thumbnailUrl}
                                  alt={item.title}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-slate-400">
                                  <ImageIcon className="h-4 w-4" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="line-clamp-2 font-bold text-slate-900">{item.title}</p>
                              {item.matchReasons.length > 0 && (
                                <p className="mt-1 line-clamp-1 text-[11px] text-emerald-700">
                                  • {item.matchReasons[0]}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge variant="primary">
                            {CHANNEL_LABELS[item.channelCode as ChannelCode] ||
                              CHANNEL_BADGE_MAP[item.channelCode] ||
                              item.channelCode}
                          </StatusBadge>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          <p className="font-extrabold text-emerald-800">
                            {item.priceVnd ? formatVndPrice(item.priceVnd) : 'Thỏa thuận'}
                          </p>
                          {item.priceDiffPct !== null && (
                            <p
                              className={`mt-0.5 text-[11px] font-semibold ${
                                Math.abs(item.priceDiffPct) <= 5
                                  ? 'text-emerald-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {item.priceDiffPct > 0
                                ? `+${item.priceDiffPct}%`
                                : `${item.priceDiffPct}%`}{' '}
                              so với gốc
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <p className="flex items-center gap-1 font-bold text-slate-800">
                            <User className="h-3.5 w-3.5 text-amber-700" />
                            {item.authorName || 'Chưa rõ'}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 tabular-nums">
                            <Clock className="h-3 w-3" />
                            {formatDateTime(item.postedAt)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            <ScorePill label="Tổng" value={item.overallScore} />
                            <ScorePill label="ND" value={item.contentScore} />
                            <ScorePill label="Ảnh" value={item.imageScore} />
                            <ScorePill label="Giá" value={item.priceScore} />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <a
                            href={item.postUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:border-emerald-600 hover:bg-emerald-50"
                          >
                            Mở tin
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <PaginationBar
                page={matchesQuery.data?.meta.page || matchPage}
                totalPages={matchesQuery.data?.meta.totalPages || 1}
                total={matchesQuery.data?.meta.total || 0}
                pageSize={matchPageSize}
                onPageChange={setMatchPage}
                onPageSizeChange={(next) => {
                  setMatchPageSize(next);
                  setMatchPage(1);
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SCAN HISTORY */}
      {activeTab === 'RUNS' && (
        <div className="space-y-4">
          <ListFilterBar
            search={runSearch}
            onSearchChange={(v) => {
              setRunSearch(v);
              setRunPage(1);
            }}
            searchPlaceholder="Tìm URL gốc, tiêu đề, người đăng gốc..."
            dateFrom={runDateFrom}
            onDateFromChange={(v) => {
              setRunDateFrom(v);
              setRunPage(1);
            }}
            dateTo={runDateTo}
            onDateToChange={(v) => {
              setRunDateTo(v);
              setRunPage(1);
            }}
            onReset={() => {
              setRunSearch('');
              setRunDateFrom('');
              setRunDateTo('');
              setRunPage(1);
            }}
          />

          {runsQuery.isLoading ? (
            <TableSkeleton rows={5} />
          ) : (runsQuery.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              title="Chưa có lịch sử truy vết bài đăng"
              description="Mỗi lần bạn quét link bài đăng BĐS, toàn bộ kết quả phân tích sẽ được lưu tại đây."
            />
          ) : (
            <div className="lux-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-amber-200/80 bg-[#FAF7F2] text-slate-600">
                      <th className="px-4 py-3 font-bold">Thời gian quét</th>
                      <th className="px-4 py-3 font-bold">Bài đăng nguồn &amp; URL</th>
                      <th className="px-4 py-3 text-right font-bold">Giá gốc</th>
                      <th className="px-4 py-3 font-bold">Người quét</th>
                      <th className="px-4 py-3 text-right font-bold">Đã quét / Khớp</th>
                      <th className="px-4 py-3 text-right font-bold">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {runsQuery.data?.items.map((run) => (
                      <tr key={run.id} className="hover:bg-[#FAF7F2]/70">
                        <td className="px-4 py-3 text-slate-600 tabular-nums">
                          {formatDateTime(run.createdAt)}
                        </td>
                        <td className="max-w-sm px-4 py-3">
                          <p className="truncate font-bold text-slate-900">
                            {run.sourceTitle || 'Chưa trích xuất tiêu đề'}
                          </p>
                          <p className="truncate font-mono text-[11px] text-slate-500">
                            {run.sourceUrl}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-emerald-800 tabular-nums">
                          {run.sourcePriceVnd ? formatVndPrice(run.sourcePriceVnd) : '—'}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-700">
                          {run.createdByName || 'Quản trị viên'}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          <span className="font-semibold text-slate-600">{run.totalScanned}</span>
                          {' / '}
                          <span className="font-extrabold text-emerald-700">
                            {run.matchesCount} khớp
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedRunId(run.id);
                              setActiveTab('MATCHES');
                              setMatchPage(1);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800"
                          >
                            <Tag className="h-3 w-3" />
                            Xem bài khớp
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <PaginationBar
                page={runsQuery.data?.meta.page || runPage}
                totalPages={runsQuery.data?.meta.totalPages || 1}
                total={runsQuery.data?.meta.total || 0}
                pageSize={runPageSize}
                onPageChange={setRunPage}
                onPageSizeChange={(next) => {
                  setRunPageSize(next);
                  setRunPage(1);
                }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
