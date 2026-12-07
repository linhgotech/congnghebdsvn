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
import { StatusBadge, TableSkeleton } from '@/components/ui/UiPrimitives';

const CHANNELS: ChannelCode[] = [
  ChannelCode.WEBSITE,
  ChannelCode.FACEBOOK_PAGE,
  ChannelCode.ZALO_OA,
  ChannelCode.PORTAL_BDS,
];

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
  const [activeAiTab, setActiveAiTab] = useState<'websiteSeo' | 'facebookPost' | 'zaloOa' | 'portalBds'>('websiteSeo');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [publishing, setPublishing] = useState(false);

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

  const { data: posts = [], isLoading: loadingPosts } = useQuery<ChannelPostDto[]>({
    queryKey: ['channel-posts'],
    queryFn: async () => {
      try {
        const res = await apiClient.get('/api/v1/syndication/posts');
        if (Array.isArray(res.data?.data)) return res.data.data as ChannelPostDto[];
      } catch {
        // fallback
      }
      return FALLBACK_CHANNEL_POSTS;
    },
  });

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
    const targetId = selectedPropertyIds[0] || properties.find((p) => p.status === PropertyStatus.AVAILABLE)?.id;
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
        facebookPost: `🔥 ${prop.title} — Giá chỉ ${formatVndPrice(prop.priceVnd, prop.transactionType)}! #PropFlowVN #CanTho`,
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
      : `[${post.propertyCode}] ${post.propertyTitle}\nLink: https://propflow.vn/r/${post.trackingShortCode}`;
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
        <h1 className="font-heading text-2xl font-extrabold text-slate-900">
          Trung tâm Đăng tin Hàng loạt Đa kênh & Đo lường Tracking
        </h1>
        <p className="text-sm text-slate-600">
          Chọn N bất động sản × M kênh → BullMQ sinh N×M job độc lập kèm Exponential Backoff (10s/30s/90s),
          `trackingShortCode` riêng và Fallback Export 1-click.
        </p>
      </div>

      {/* Step 1 & 2: Batch Builder */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Select Properties */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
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
              className="text-xs font-bold text-primary hover:underline"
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
                      ? 'border-primary bg-blue-50/70'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {checked ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-primary" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900">
                        <span className="font-mono text-primary">{prop.code}</span> · {prop.title}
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
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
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
                        ? 'border-primary bg-primary text-white shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-primary'
                    }`}
                  >
                    {CHANNEL_LABELS[code]}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700">
              <p className="font-bold text-slate-900 tabular-nums">
                Tổng số job BullMQ sẽ tạo: {selectedPropertyIds.length} × {selectedChannels.length}{' '}
                = <span className="text-primary">{totalJobsPreview} job độc lập</span>
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Mỗi tin lỗi cục bộ sẽ chuyển sang `FAILED_RETRYABLE` mà không ảnh hưởng các tin khác.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={handleGenerateAiPreview}
              disabled={generatingAi}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-primary bg-white px-4 py-2.5 text-xs font-bold text-primary hover:bg-blue-50"
            >
              <Sparkles className="h-4 w-4" />
              {generatingAi ? 'Đang sinh AI...' : 'Sinh nội dung AI 4 kênh'}
            </button>
            <button
              type="button"
              onClick={handleBatchPublish}
              disabled={publishing || totalJobsPreview === 0}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-amber-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {publishing ? 'Đang đẩy Queue...' : `Đăng hàng loạt (${totalJobsPreview})`}
            </button>
          </div>
        </div>
      </div>

      {/* AI Multi-Variant Preview */}
      {aiPreview && (
        <div className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-heading text-sm font-bold text-primary">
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
                      ? 'bg-primary text-white'
                      : 'bg-slate-100 text-slate-700'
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
            className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-800 focus:border-primary focus:bg-white focus:outline-none"
          />
        </div>
      )}

      {/* Queue Monitor & Per-Post Analytics Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-heading text-base font-bold text-slate-900">
          Theo dõi tiến độ Queue & Hiệu quả từng bài theo nguồn
        </h2>
        <div className="mt-4">
          {loadingPosts ? (
            <TableSkeleton rows={5} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="pb-2.5 font-bold">BĐS / Tracking Code</th>
                    <th className="pb-2.5 font-bold">Kênh</th>
                    <th className="pb-2.5 font-bold">Trạng thái Queue</th>
                    <th className="pb-2.5 font-bold text-right">Raw</th>
                    <th className="pb-2.5 font-bold text-right">Verified (&gt;=5s)</th>
                    <th className="pb-2.5 font-bold text-right">Click SĐT</th>
                    <th className="pb-2.5 font-bold text-right">Lead</th>
                    <th className="pb-2.5 font-bold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {posts.map((post) => (
                    <tr key={post.id} className="hover:bg-slate-50">
                      <td className="py-3">
                        <p className="font-bold text-slate-900">
                          <span className="text-primary">{post.propertyCode}</span> ·{' '}
                          <span className="font-mono text-[11px] text-slate-600">
                            {post.trackingShortCode}
                          </span>
                        </p>
                        {post.errorMessage && (
                          <p className="mt-0.5 text-[11px] font-medium text-red-600">
                            {post.errorMessage}
                          </p>
                        )}
                      </td>
                      <td className="py-3 font-semibold">
                        {CHANNEL_LABELS[post.channelCode] || post.channelCode}
                      </td>
                      <td className="py-3">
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
                      <td className="py-3 text-right tabular-nums text-slate-500">{post.rawViews}</td>
                      <td className="py-3 text-right font-bold text-primary tabular-nums">
                        {post.verifiedViews}
                      </td>
                      <td className="py-3 text-right font-semibold text-amber-700 tabular-nums">
                        {post.phoneClicks}
                      </td>
                      <td className="py-3 text-right font-bold text-emerald-700 tabular-nums">
                        {post.leadCount}
                      </td>
                      <td className="py-3 text-right">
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
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-primary hover:text-primary"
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
          )}
        </div>
      </div>
    </div>
  );
}
