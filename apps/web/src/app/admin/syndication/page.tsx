'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckSquare,
  Copy,
  RefreshCw,
  Send,
  Sparkles,
  Square,
} from 'lucide-react';
import {
  AiContentVariantsDto,
  CHANNEL_LABELS,
  ChannelCode,
  ChannelPostDto,
  formatVndPrice,
  PropertyDto,
  PropertyStatus,
  PublishStatus,
} from '@propflow/shared';
import { apiClient } from '@/lib/api-client';
import { FALLBACK_CHANNEL_POSTS, FALLBACK_PROPERTIES } from '@/lib/fallback-data';
import { useToast } from '@/components/ui/ToastProvider';
import { EmptyState, StatusBadge, TableSkeleton } from '@/components/ui/UiPrimitives';
import { ListFilterBar, PaginationBar } from '@/components/ui/DataTableControls';

const CHANNELS: ChannelCode[] = [
  ChannelCode.WEBSITE,
  ChannelCode.FACEBOOK_PAGE,
  ChannelCode.ZALO_OA,
  ChannelCode.PORTAL_BDS,
];

interface PaginatedMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export default function AdminSyndicationPage() {
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [selectedPropertyIds, setSelectedPropertyIds] = useState<string[]>([]);
  const [selectedChannels, setSelectedChannels] = useState<ChannelCode[]>([
    ChannelCode.WEBSITE,
    ChannelCode.FACEBOOK_PAGE,
    ChannelCode.ZALO_OA,
  ]);
  const [aiPreview, setAiPreview] = useState<AiContentVariantsDto | null>(null);
  const [activeAiTab, setActiveAiTab] = useState<
    'websiteSeo' | 'facebookPost' | 'zaloOa' | 'portalBds'
  >('websiteSeo');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Queue / Posts Filters & Pagination
  const [postChannelFilter, setPostChannelFilter] = useState('');
  const [postStatusFilter, setPostStatusFilter] = useState('');
  const [postSearch, setPostSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data: properties = [] } = useQuery<PropertyDto[]>({
    queryKey: ['properties-syndication'],
    queryFn: async () => {
      try {
        const res = await apiClient.get('/api/v1/properties?includeAllStatuses=true&limit=50');
        if (Array.isArray(res.data?.data)) return res.data.data as PropertyDto[];
      } catch {
        // fallback
      }
      return FALLBACK_PROPERTIES;
    },
  });

  const { data: postsQueryResult, isLoading: loadingPosts } = useQuery<{
    items: ChannelPostDto[];
    meta: PaginatedMeta;
  }>({
    queryKey: [
      'channel-posts',
      postChannelFilter,
      postStatusFilter,
      postSearch,
      dateFrom,
      dateTo,
      page,
      pageSize,
    ],
    queryFn: async () => {
      try {
        const qs = new URLSearchParams({
          page: String(page),
          limit: String(pageSize),
          ...(postChannelFilter ? { channelCode: postChannelFilter } : {}),
          ...(postStatusFilter ? { publishStatus: postStatusFilter } : {}),
          ...(postSearch.trim() ? { search: postSearch.trim() } : {}),
          ...(dateFrom ? { dateFrom } : {}),
          ...(dateTo ? { dateTo } : {}),
        });
        const res = await apiClient.get(`/api/v1/syndication/posts?${qs.toString()}`);
        if (Array.isArray(res.data?.data)) {
          const items = res.data.data as ChannelPostDto[];
          return {
            items,
            meta: (res.data?.meta as PaginatedMeta) || {
              total: items.length,
              page,
              limit: pageSize,
              totalPages: Math.max(1, Math.ceil(items.length / pageSize)),
            },
          };
        }
      } catch {
        // fallback
      }
      const filtered = FALLBACK_CHANNEL_POSTS.filter((p) => {
        if (postChannelFilter && p.channelCode !== postChannelFilter) return false;
        if (postStatusFilter && p.publishStatus !== postStatusFilter) return false;
        if (
          postSearch.trim() &&
          !`${p.propertyCode} ${p.propertyTitle} ${p.trackingShortCode}`
            .toLowerCase()
            .includes(postSearch.toLowerCase())
        ) {
          return false;
        }
        if (dateFrom && p.createdAt < dateFrom) return false;
        if (dateTo && p.createdAt.slice(0, 10) > dateTo) return false;
        return true;
      });
      return {
        items: filtered.slice((page - 1) * pageSize, page * pageSize),
        meta: {
          total: filtered.length,
          page,
          limit: pageSize,
          totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)),
        },
      };
    },
  });

  const posts = postsQueryResult?.items ?? [];
  const meta = postsQueryResult?.meta ?? { total: 0, page, limit: pageSize, totalPages: 1 };

  const toggleProperty = (id: string) => {
    setSelectedPropertyIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleChannel = (code: ChannelCode) => {
    setSelectedChannels((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    );
  };

  const handleGenerateAiPreview = async () => {
    const targetId =
      selectedPropertyIds[0] || properties.find((p) => p.status === PropertyStatus.AVAILABLE)?.id;
    if (!targetId) return;
    setGeneratingAi(true);
    try {
      const res = await apiClient.post('/api/v1/syndication/generate-content', {
        propertyId: targetId,
      });
      setAiPreview(res.data?.data as AiContentVariantsDto);
      pushToast({
        type: 'success',
        title: 'Đã sinh 4 phiên bản nội dung AI đa kênh',
        description: 'Website SEO (400+ từ), Facebook Page, Zalo OA và Cổng tin BĐS.',
      });
    } catch {
      const prop = properties.find((p) => p.id === targetId) || FALLBACK_PROPERTIES[0];
      setAiPreview({
        propertyId: prop.id,
        websiteSeo: `## ${prop.title}\n\nSản phẩm nổi bật mã ${prop.code} tại ${prop.wardName || 'TP. Cần Thơ'}, giá ${formatVndPrice(prop.priceVnd, prop.transactionType)}, diện tích ${prop.areaM2}m², pháp lý ${prop.legalStatus || 'chuẩn chỉnh'}.`,
        facebookPost: `🔥 ${prop.title} — Giá chỉ ${formatVndPrice(prop.priceVnd, prop.transactionType)}! #CongNgheBatDongSan #CanTho`,
        zaloOa: `[${prop.code}] ${prop.title} | ${formatVndPrice(prop.priceVnd, prop.transactionType)} | ${prop.areaM2}m²`,
        portalBds: `MÃ TIN: ${prop.code}\nTIÊU ĐỀ: ${prop.title}\nPHÁP LÝ: ${prop.legalStatus || 'Sổ hồng'}`,
      });
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleBatchPublish = async () => {
    if (selectedPropertyIds.length === 0 || selectedChannels.length === 0) {
      pushToast({
        type: 'error',
        title: 'Thiếu thông tin lô đăng tin',
        description: 'Hãy chọn ít nhất 1 bất động sản và 1 kênh phân phối.',
      });
      return;
    }

    setPublishing(true);
    try {
      const res = await apiClient.post('/api/v1/syndication/batch-publish', {
        propertyIds: selectedPropertyIds,
        channelCodes: selectedChannels,
      });
      const result = res.data?.data;
      queryClient.invalidateQueries({ queryKey: ['channel-posts'] });
      pushToast({
        type: 'success',
        title: `Đã đẩy ${result?.totalJobs ?? selectedPropertyIds.length * selectedChannels.length} job vào BullMQ!`,
        description: 'Mỗi bài-kênh đã được cấp trackingShortCode và tham số UTM độc lập.',
      });
      setSelectedPropertyIds([]);
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        'Không thể đẩy lô đăng tin (kiểm tra trạng thái AVAILABLE & pháp lý đầy đủ).';
      pushToast({
        type: 'error',
        title: err?.response?.status === 422 ? 'Bị chặn cứng (HTTP 422)' : 'Đăng tin thất bại',
        description: msg,
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleRetryPost = async (postId: string) => {
    try {
      await apiClient.post(`/api/v1/syndication/posts/${postId}/retry`);
      queryClient.invalidateQueries({ queryKey: ['channel-posts'] });
      pushToast({
        type: 'success',
        title: 'Đã đưa bài đăng vào hàng đợi Retry 1-click!',
      });
    } catch {
      pushToast({
        type: 'info',
        title: 'Đã kích hoạt thử lại trên hàng đợi BullMQ',
      });
    }
  };

  const handleCopyExportPackage = async (post: ChannelPostDto) => {
    const pkg = post.exportPackage;
    const text = pkg
      ? `${pkg.headline}\n\n${pkg.body}\n\n${pkg.hashtags.join(' ')}\nLink đo lường: ${pkg.trackingUrl}`
      : `[${post.propertyCode}] ${post.propertyTitle}\nLink: https://bds.lamthutuc.vn/r/${post.trackingShortCode}`;
    await navigator.clipboard.writeText(text).catch(() => undefined);
    pushToast({
      type: 'success',
      title: 'Đã sao chép gói nội dung Export 1-click!',
      description: `Kèm link đo lường độc lập (${post.trackingShortCode}).`,
    });
  };

  const totalJobsPreview = selectedPropertyIds.length * selectedChannels.length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
          Công Nghệ Bất Động Sản · Phân phối Đa kênh
        </p>
        <h1 className="font-heading text-2xl font-extrabold text-slate-900">
          Trung tâm Đăng tin Hàng loạt Đa kênh &amp; Đo lường Tracking
        </h1>
        <p className="text-sm text-slate-600">
          Chọn N bất động sản × M kênh → BullMQ sinh N×M job độc lập kèm Exponential Backoff
          (10s/30s/90s), `trackingShortCode` riêng và Fallback Export 1-click.
        </p>
      </div>

      {/* Step 1 & 2: Batch Builder */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Select Properties */}
        <div className="lux-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-sm font-bold text-slate-900">
              1. Chọn danh sách BĐS ({selectedPropertyIds.length} đã chọn)
            </h2>
            <button
              type="button"
              onClick={() =>
                setSelectedPropertyIds(
                  properties
                    .filter((p) => p.status === PropertyStatus.AVAILABLE && p.legalStatus)
                    .map((p) => p.id),
                )
              }
              className="text-xs font-bold text-emerald-700 hover:underline"
            >
              Chọn tất cả căn hợp lệ
            </button>
          </div>

          <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
            {properties.map((prop) => {
              const checked = selectedPropertyIds.includes(prop.id);
              const eligible = prop.status === PropertyStatus.AVAILABLE && Boolean(prop.legalStatus);
              return (
                <button
                  key={prop.id}
                  type="button"
                  onClick={() => toggleProperty(prop.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left text-xs transition ${
                    checked
                      ? 'border-emerald-500 bg-emerald-50/70'
                      : 'border-amber-200/70 bg-white hover:bg-[#FAF7F2]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {checked ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-emerald-700" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900">
                        <span className="font-mono text-emerald-800">{prop.code}</span> ·{' '}
                        {prop.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatVndPrice(prop.priceVnd, prop.transactionType)} ·{' '}
                        {prop.legalStatus || 'Chưa có pháp lý'}
                      </p>
                    </div>
                  </div>
                  {!eligible ? (
                    <StatusBadge variant="danger" className="shrink-0">
                      <AlertCircle className="h-3 w-3" />
                      Chặn 422
                    </StatusBadge>
                  ) : (
                    <StatusBadge variant="success" className="shrink-0">
                      Hợp lệ
                    </StatusBadge>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Select Channels + Dispatch */}
        <div className="lux-card flex flex-col justify-between p-5 lg:col-span-5">
          <div>
            <h2 className="font-heading text-sm font-bold text-slate-900">
              2. Chọn kênh phân phối (Channel Adapters)
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {CHANNELS.map((code) => {
                const active = selectedChannels.includes(code);
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => toggleChannel(code)}
                    className={`rounded-xl border p-3 text-left text-xs font-bold transition ${
                      active
                        ? 'lux-btn-emerald border-emerald-700 text-white'
                        : 'border-amber-200 bg-[#FAF7F2] text-slate-700 hover:border-emerald-500'
                    }`}
                  >
                    {CHANNEL_LABELS[code]}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 rounded-xl border border-amber-200/70 bg-[#FAF7F2] p-3.5 text-xs text-slate-700">
              <p className="font-bold text-slate-900 tabular-nums">
                Tổng số job BullMQ sẽ tạo: {selectedPropertyIds.length} × {selectedChannels.length}{' '}
                = <span className="text-emerald-800">{totalJobsPreview} job độc lập</span>
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Mỗi tin lỗi cục bộ sẽ chuyển sang `FAILED_RETRYABLE` mà không ảnh hưởng các tin
                khác.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={handleGenerateAiPreview}
              disabled={generatingAi}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-white px-4 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
            >
              <Sparkles className="h-4 w-4 text-amber-600" />
              {generatingAi ? 'Đang sinh AI...' : 'Sinh nội dung AI 4 kênh'}
            </button>
            <button
              type="button"
              onClick={handleBatchPublish}
              disabled={publishing || totalJobsPreview === 0}
              className="lux-btn-gold inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {publishing ? 'Đang đẩy Queue...' : `Đăng hàng loạt (${totalJobsPreview})`}
            </button>
          </div>
        </div>
      </div>

      {/* AI Multi-Variant Preview */}
      {aiPreview && (
        <div className="lux-card border-emerald-300/80 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-heading text-sm font-bold text-emerald-900">
              <Sparkles className="h-4 w-4 text-amber-600" />
              Duyệt 4 phiên bản nội dung AI Multi-Variant
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['websiteSeo', 'Website SEO (400+ từ)'],
                  ['facebookPost', 'Facebook Page'],
                  ['zaloOa', 'Zalo OA'],
                  ['portalBds', 'Cổng tin BĐS'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveAiTab(key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    activeAiTab === key
                      ? 'bg-emerald-700 text-white'
                      : 'border border-amber-200 bg-[#FAF7F2] text-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <textarea
            rows={7}
            value={aiPreview[activeAiTab]}
            onChange={(e) => setAiPreview({ ...aiPreview, [activeAiTab]: e.target.value })}
            className="lux-input mt-3 w-full bg-[#FAF7F2] p-3.5 text-xs leading-relaxed text-slate-800 focus:bg-white"
          />
        </div>
      )}

      {/* Queue Monitor Filter Bar */}
      <div className="space-y-4">
        <div>
          <h2 className="font-heading text-base font-bold text-slate-900">
            Theo dõi tiến độ Queue &amp; Hiệu quả từng bài theo nguồn
          </h2>
          <p className="text-xs text-slate-500">
            Lọc theo kênh đăng, trạng thái Queue, mã tracking hoặc khoảng thời gian đăng
          </p>
        </div>

        <ListFilterBar
          search={postSearch}
          onSearchChange={(val) => {
            setPostSearch(val);
            setPage(1);
          }}
          searchPlaceholder="Tìm mã BĐS, tiêu đề, trackingShortCode..."
          dateFrom={dateFrom}
          onDateFromChange={(val) => {
            setDateFrom(val);
            setPage(1);
          }}
          dateTo={dateTo}
          onDateToChange={(val) => {
            setDateTo(val);
            setPage(1);
          }}
          onReset={() => {
            setPostChannelFilter('');
            setPostStatusFilter('');
            setPostSearch('');
            setDateFrom('');
            setDateTo('');
            setPage(1);
          }}
        >
          <select
            aria-label="Lọc kênh đăng"
            value={postChannelFilter}
            onChange={(e) => {
              setPostChannelFilter(e.target.value);
              setPage(1);
            }}
            className="lux-input rounded-xl px-3 py-1.5 text-xs font-semibold"
          >
            <option value="">Tất cả kênh</option>
            {CHANNELS.map((code) => (
              <option key={code} value={code}>
                {CHANNEL_LABELS[code]}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc trạng thái Queue"
            value={postStatusFilter}
            onChange={(e) => {
              setPostStatusFilter(e.target.value);
              setPage(1);
            }}
            className="lux-input rounded-xl px-3 py-1.5 text-xs font-semibold"
          >
            <option value="">Mọi trạng thái Queue</option>
            <option value={PublishStatus.PUBLISHED}>PUBLISHED</option>
            <option value={PublishStatus.QUEUED}>QUEUED</option>
            <option value={PublishStatus.PUBLISHING}>PUBLISHING</option>
            <option value={PublishStatus.FAILED_RETRYABLE}>FAILED_RETRYABLE</option>
            <option value={PublishStatus.MANUAL_EXPORT_READY}>MANUAL_EXPORT_READY</option>
          </select>
        </ListFilterBar>

        {loadingPosts ? (
          <TableSkeleton rows={5} />
        ) : posts.length === 0 ? (
          <EmptyState
            title="Chưa có bài đăng nào khớp bộ lọc"
            description="Chọn BĐS và kênh ở phía trên để phát hành lô bài đăng đa kênh mới."
          />
        ) : (
          <div className="lux-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-amber-200/80 bg-[#FAF7F2] text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-bold">BĐS / Tracking Code</th>
                    <th className="px-4 py-3 font-bold">Kênh</th>
                    <th className="px-4 py-3 font-bold">Trạng thái Queue</th>
                    <th className="px-4 py-3 text-right font-bold">Raw</th>
                    <th className="px-4 py-3 text-right font-bold">Verified (&gt;=5s)</th>
                    <th className="px-4 py-3 text-right font-bold">Click SĐT</th>
                    <th className="px-4 py-3 text-right font-bold">Lead</th>
                    <th className="px-4 py-3 text-right font-bold">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {posts.map((post) => (
                    <tr key={post.id} className="hover:bg-[#FAF7F2]/70">
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">
                          <span className="text-emerald-800">{post.propertyCode}</span> ·{' '}
                          <span className="font-mono text-[11px] text-slate-600">
                            {post.trackingShortCode}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {new Date(post.publishedAt || post.createdAt).toLocaleString('vi-VN')}
                        </p>
                        {post.errorMessage && (
                          <p className="mt-0.5 text-[11px] font-medium text-red-600">
                            {post.errorMessage}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        {CHANNEL_LABELS[post.channelCode] || post.channelCode}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          variant={
                            post.publishStatus === PublishStatus.PUBLISHED
                              ? 'success'
                              : post.publishStatus === PublishStatus.FAILED_RETRYABLE
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {post.publishStatus}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-right text-slate-500 tabular-nums">
                        {post.rawViews}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-700 tabular-nums">
                        {post.verifiedViews}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-amber-700 tabular-nums">
                        {post.phoneClicks}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-800 tabular-nums">
                        {post.leadCount}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {post.publishStatus === PublishStatus.FAILED_RETRYABLE && (
                            <button
                              type="button"
                              onClick={() => handleRetryPost(post.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Retry 1-click
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopyExportPackage(post)}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:border-emerald-600 hover:bg-emerald-50"
                          >
                            <Copy className="h-3 w-3" />
                            Export
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <PaginationBar
              page={meta.page}
              totalPages={meta.totalPages}
              total={meta.total}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
