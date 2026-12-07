'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ExternalLink,
  History,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ALLOWED_PROPERTY_STATUS_TRANSITIONS,
  CreatePropertySchema,
  formatVndPrice,
  LEGAL_STATUS_OPTIONS,
  PROPERTY_STATUS_LABELS,
  PROPERTY_TYPE_LABELS,
  PropertyDto,
  PropertyStatus,
  PropertyType,
  TransactionType,
} from '@propflow/shared';
import { apiClient } from '@/lib/api-client';
import { FALLBACK_CAN_THO_WARDS, FALLBACK_PROPERTIES } from '@/lib/fallback-data';
import { useAdminContext } from '@/components/admin/AdminShell';
import { useToast } from '@/components/ui/ToastProvider';
import {
  EmptyState,
  FieldError,
  StatusBadge,
  TableSkeleton,
} from '@/components/ui/UiPrimitives';

const STATUS_FILTERS: Array<{ value: string; label: string }> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: PropertyStatus.AVAILABLE, label: 'Đang mở bán' },
  { value: PropertyStatus.RESERVED_DEPOSIT, label: 'Đã nhận cọc' },
  { value: PropertyStatus.SOLD_LEASED, label: 'Đã giao dịch' },
  { value: PropertyStatus.DRAFT, label: 'Bản nháp' },
  { value: PropertyStatus.OFF_MARKET, label: 'Ngừng giao dịch' },
];

export default function AdminInventoryPage() {
  const { provinceScope } = useAdminContext();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'form' | 'audit'>('form');
  const [editingProperty, setEditingProperty] = useState<PropertyDto | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [formState, setFormState] = useState({
    code: '',
    title: '',
    description: '',
    transactionType: TransactionType.SALE,
    propertyType: PropertyType.TOWNHOUSE,
    priceVnd: '4500000000',
    areaM2: '90',
    bedrooms: '3',
    bathrooms: '3',
    legalStatus: LEGAL_STATUS_OPTIONS[0] as string,
    status: PropertyStatus.AVAILABLE,
    wardCode: FALLBACK_CAN_THO_WARDS[0].code,
    addressDetail: '',
  });

  const { data: properties = [], isLoading } = useQuery<PropertyDto[]>({
    queryKey: ['properties', provinceScope, statusFilter, search],
    queryFn: async () => {
      try {
        const params = new URLSearchParams({
          includeAllStatuses: 'true',
          limit: '100',
          ...(provinceScope !== 'ALL' ? { provinceCode: provinceScope } : {}),
          ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
        });
        const res = await apiClient.get(`/api/v1/properties?${params.toString()}`);
        if (Array.isArray(res.data?.data)) return res.data.data as PropertyDto[];
      } catch {
        // Fallback preview data
      }
      return FALLBACK_PROPERTIES.filter((p) => {
        if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
        if (search.trim() && !`${p.code} ${p.title}`.toLowerCase().includes(search.toLowerCase())) {
          return false;
        }
        return true;
      });
    },
  });

  const openCreateDrawer = () => {
    setEditingProperty(null);
    setDrawerTab('form');
    setFormErrors({});
    setFormState({
      code: `CT${Math.floor(10000 + Math.random() * 89999)}`,
      title: '',
      description: '',
      transactionType: TransactionType.SALE,
      propertyType: PropertyType.TOWNHOUSE,
      priceVnd: '4500000000',
      areaM2: '90',
      bedrooms: '3',
      bathrooms: '3',
      legalStatus: LEGAL_STATUS_OPTIONS[0],
      status: PropertyStatus.AVAILABLE,
      wardCode: FALLBACK_CAN_THO_WARDS[0].code,
      addressDetail: '',
    });
    setDrawerOpen(true);
  };

  const openEditDrawer = async (prop: PropertyDto, initialTab: 'form' | 'audit' = 'form') => {
    setDrawerTab(initialTab);
    setFormErrors({});
    setEditingProperty(prop);
    setFormState({
      code: prop.code,
      title: prop.title,
      description: prop.description,
      transactionType: prop.transactionType,
      propertyType: prop.propertyType,
      priceVnd: String(prop.priceVnd),
      areaM2: String(prop.areaM2),
      bedrooms: prop.bedrooms !== null ? String(prop.bedrooms) : '',
      bathrooms: prop.bathrooms !== null ? String(prop.bathrooms) : '',
      legalStatus: prop.legalStatus || '',
      status: prop.status,
      wardCode: prop.wardCode,
      addressDetail: prop.addressDetail || '',
    });
    setDrawerOpen(true);

    try {
      const res = await apiClient.get(`/api/v1/properties/${prop.id}`);
      if (res.data?.data) {
        setEditingProperty(res.data.data as PropertyDto);
      }
    } catch {
      // keep current prop
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawPayload = {
      code: formState.code.trim(),
      title: formState.title.trim(),
      description: formState.description.trim(),
      transactionType: formState.transactionType,
      propertyType: formState.propertyType,
      priceVnd: Number(formState.priceVnd),
      areaM2: Number(formState.areaM2),
      bedrooms: formState.bedrooms ? Number(formState.bedrooms) : null,
      bathrooms: formState.bathrooms ? Number(formState.bathrooms) : null,
      legalStatus: formState.legalStatus.trim() || null,
      status: formState.status,
      provinceCode: '92',
      wardCode: formState.wardCode,
      addressDetail: formState.addressDetail.trim() || null,
      images:
        editingProperty?.images?.length
          ? editingProperty.images
          : ['https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80'],
    };

    const parsed = CreatePropertySchema.safeParse(rawPayload);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || '_root');
        if (!next[key]) next[key] = issue.message;
      }
      setFormErrors(next);
      return;
    }

    setFormErrors({});
    setSaving(true);
    try {
      if (editingProperty) {
        const updateData = { ...parsed.data } as Partial<typeof parsed.data>;
        delete updateData.code;
        await apiClient.patch(`/api/v1/properties/${editingProperty.id}`, updateData);
        pushToast({
          type: 'success',
          title: `Đã cập nhật BĐS ${editingProperty.code}`,
          description: 'Audit Log và dữ liệu AI RAG đã được đồng bộ tức thời.',
          actionLabel: 'Xem trang SEO',
          actionHref: `/bds/${editingProperty.slug}`,
        });
      } else {
        const res = await apiClient.post('/api/v1/properties', parsed.data);
        const created = res.data?.data as PropertyDto | undefined;
        pushToast({
          type: 'success',
          title: `Đã thêm mới BĐS ${parsed.data.code}`,
          description: 'Sản phẩm đã sẵn sàng phân phối đa kênh.',
          actionLabel: created?.slug ? 'Xem trang SEO' : undefined,
          actionHref: created?.slug ? `/bds/${created.slug}` : undefined,
        });
      }
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      setDrawerOpen(false);
    } catch (err: any) {
      pushToast({
        type: 'error',
        title: 'Lưu BĐS không thành công',
        description:
          err?.response?.data?.error?.message ||
          'Vui lòng đăng nhập tài khoản quản trị trước khi thao tác ghi dữ liệu.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (prop: PropertyDto, nextStatus: PropertyStatus) => {
    if (nextStatus === prop.status) return;
    try {
      await apiClient.patch(`/api/v1/properties/${prop.id}/status`, { status: nextStatus });
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      pushToast({
        type: 'success',
        title: `Đã chuyển ${prop.code} -> ${PROPERTY_STATUS_LABELS[nextStatus]}`,
        description:
          nextStatus === PropertyStatus.SOLD_LEASED
            ? 'Đã tự động cập nhật Schema SoldOut & đồng bộ AI RAG để không báo nhầm căn đã bán.'
            : 'Đã ghi nhận lịch sử vào Property Audit Log.',
      });
    } catch (err: any) {
      pushToast({
        type: 'error',
        title: 'Không thể đổi trạng thái',
        description:
          err?.response?.data?.error?.message ||
          'Chỉ Manager / Super Admin mới có quyền đổi vòng đời trạng thái.',
      });
    }
  };

  const badgeVariantForStatus = (status: PropertyStatus) => {
    if (status === PropertyStatus.AVAILABLE) return 'success';
    if (status === PropertyStatus.RESERVED_DEPOSIT) return 'warning';
    if (status === PropertyStatus.SOLD_LEASED) return 'danger';
    return 'neutral';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-slate-900">
            Kho BĐS & Vòng đời Trạng thái
          </h1>
          <p className="text-sm text-slate-600">
            Kiểm soát chặt DRAFT → AVAILABLE → RESERVED_DEPOSIT → SOLD_LEASED → OFF_MARKET kèm Audit Log.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateDrawer}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-primary-700"
        >
          <Plus className="h-4 w-4" />
          Thêm BĐS mới
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                statusFilter === f.value
                  ? 'bg-primary text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã BĐS, tên KDC..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {/* High-Density Inventory Table */}
      {isLoading ? (
        <TableSkeleton rows={7} />
      ) : properties.length === 0 ? (
        <EmptyState
          title="Không tìm thấy bất động sản nào"
          description="Thử chọn bộ lọc trạng thái khác hoặc thêm sản phẩm mới vào kho TP. Cần Thơ."
          ctaLabel="Thêm BĐS mới"
          onCtaClick={openCreateDrawer}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-bold">Mã / Sản phẩm</th>
                  <th className="px-4 py-3 font-bold">Khu vực</th>
                  <th className="px-4 py-3 font-bold text-right">Giá / DT</th>
                  <th className="px-4 py-3 font-bold">Pháp lý</th>
                  <th className="px-4 py-3 font-bold">Trạng thái vòng đời</th>
                  <th className="px-4 py-3 font-bold text-right">View thực / Lead</th>
                  <th className="px-4 py-3 font-bold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {properties.map((prop) => {
                  const allowedNext = ALLOWED_PROPERTY_STATUS_TRANSITIONS[prop.status] || [];
                  return (
                    <tr key={prop.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-bold text-primary">
                            {prop.code}
                          </span>
                          <span className="font-bold text-slate-900 line-clamp-1 max-w-xs">
                            {prop.title}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {PROPERTY_TYPE_LABELS[prop.propertyType]}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700">
                        {prop.wardName || prop.wardCode}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        <p className="font-extrabold text-primary">
                          {formatVndPrice(prop.priceVnd, prop.transactionType)}
                        </p>
                        <p className="text-[11px] text-slate-500">{prop.areaM2} m²</p>
                      </td>
                      <td className="px-4 py-3">
                        {prop.legalStatus ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {prop.legalStatus}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-red-600">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            Thiếu pháp lý (Chặn đăng)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <StatusBadge variant={badgeVariantForStatus(prop.status)}>
                            {PROPERTY_STATUS_LABELS[prop.status]}
                          </StatusBadge>
                          <select
                            aria-label={`Đổi trạng thái ${prop.code}`}
                            value={prop.status}
                            onChange={(e) =>
                              handleQuickStatus(prop, e.target.value as PropertyStatus)
                            }
                            className="mt-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
                          >
                            <option value={prop.status}>Chuyển nhanh...</option>
                            {allowedNext.map((st) => (
                              <option key={st} value={st}>
                                → {PROPERTY_STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        <p className="font-bold text-slate-900">
                          {prop.metrics?.verifiedViews ?? 0} view
                        </p>
                        <p className="text-[11px] font-semibold text-emerald-700">
                          {prop.metrics?.leadCount ?? 0} lead
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditDrawer(prop, 'form')}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-primary hover:text-primary"
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditDrawer(prop, 'audit')}
                            title="Xem Audit Log"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-primary hover:text-primary"
                          >
                            <History className="h-3.5 w-3.5" />
                          </button>
                          <Link
                            href={`/bds/${prop.slug}`}
                            target="_blank"
                            title="Mở trang SEO"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-primary hover:text-primary"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Slide-over Drawer (Create / Edit + Audit Log) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="font-heading text-lg font-bold text-slate-900">
                  {editingProperty
                    ? `Chỉnh sửa ${editingProperty.code}`
                    : 'Thêm bất động sản mới vào kho'}
                </h2>
                <p className="text-xs text-slate-500">
                  Tự động ghi Audit Log và đồng bộ dữ liệu AI RAG `cnbds_knowledge_chunks`.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editingProperty && (
              <div className="flex border-b border-slate-200 px-6">
                <button
                  type="button"
                  onClick={() => setDrawerTab('form')}
                  className={`border-b-2 px-4 py-2.5 text-xs font-bold ${
                    drawerTab === 'form'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-slate-500'
                  }`}
                >
                  Thông tin BĐS
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('audit')}
                  className={`border-b-2 px-4 py-2.5 text-xs font-bold ${
                    drawerTab === 'audit'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-slate-500'
                  }`}
                >
                  Audit Log ({editingProperty.auditLogs?.length ?? 0})
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-6">
              {drawerTab === 'audit' && editingProperty ? (
                <div className="space-y-3">
                  {editingProperty.auditLogs && editingProperty.auditLogs.length > 0 ? (
                    editingProperty.auditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-primary">Trường: {log.fieldName}</span>
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {new Date(log.createdAt).toLocaleString('vi-VN')}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-700">
                          <span className="line-through text-slate-400">{log.oldValue || '(trống)'}</span>{' '}
                          → <strong className="text-slate-900">{log.newValue}</strong>
                        </p>
                        {log.changedByName && (
                          <p className="mt-1 text-[11px] text-slate-500">
                            Thực hiện bởi: {log.changedByName}
                          </p>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500">
                      Chưa có lịch sử chỉnh sửa hoặc bạn cần đăng nhập quản trị để tải Audit Log trực tiếp.
                    </p>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSave} className="space-y-4" noValidate>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700">Mã BĐS *</label>
                      <input
                        type="text"
                        disabled={Boolean(editingProperty)}
                        value={formState.code}
                        onChange={(e) => setFormState({ ...formState, code: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono disabled:bg-slate-100"
                      />
                      <FieldError message={formErrors.code} />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700">Phường/Xã (Cần Thơ) *</label>
                      <select
                        value={formState.wardCode}
                        onChange={(e) => setFormState({ ...formState, wardCode: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        {FALLBACK_CAN_THO_WARDS.map((w) => (
                          <option key={w.code} value={w.code}>
                            {w.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700">Tiêu đề chuẩn SEO *</label>
                    <input
                      type="text"
                      value={formState.title}
                      onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                      placeholder="VD: Bán nhà phố 1 trệt 2 lầu KDC Hồng Phát Ninh Kiều"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <FieldError message={formErrors.title} />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700">Giao dịch</label>
                      <select
                        value={formState.transactionType}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            transactionType: e.target.value as TransactionType,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value={TransactionType.SALE}>Mua bán</option>
                        <option value={TransactionType.RENT}>Cho thuê</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700">Loại hình</label>
                      <select
                        value={formState.propertyType}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            propertyType: e.target.value as PropertyType,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        {Object.entries(PROPERTY_TYPE_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700">Giá (VNĐ) *</label>
                      <input
                        type="number"
                        value={formState.priceVnd}
                        onChange={(e) => setFormState({ ...formState, priceVnd: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums"
                      />
                      <FieldError message={formErrors.priceVnd} />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700">Diện tích (m²) *</label>
                      <input
                        type="number"
                        value={formState.areaM2}
                        onChange={(e) => setFormState({ ...formState, areaM2: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums"
                      />
                      <FieldError message={formErrors.areaM2} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700">
                        Pháp lý (Bắt buộc để đăng đa kênh)
                      </label>
                      <input
                        type="text"
                        value={formState.legalStatus}
                        onChange={(e) => setFormState({ ...formState, legalStatus: e.target.value })}
                        placeholder="Sổ hồng riêng hoàn công"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700">Trạng thái</label>
                      <select
                        value={formState.status}
                        onChange={(e) =>
                          setFormState({ ...formState, status: e.target.value as PropertyStatus })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        {Object.entries(PROPERTY_STATUS_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700">Địa chỉ chi tiết</label>
                    <input
                      type="text"
                      value={formState.addressDetail}
                      onChange={(e) => setFormState({ ...formState, addressDetail: e.target.value })}
                      placeholder="Đường số 4, KDC Hồng Phát, Phường Ninh Kiều, TP. Cần Thơ"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700">Mô tả chi tiết *</label>
                    <textarea
                      rows={4}
                      value={formState.description}
                      onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <FieldError message={formErrors.description} />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setDrawerOpen(false)}
                      className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-primary-700 disabled:opacity-60"
                    >
                      {saving ? 'Đang lưu...' : editingProperty ? 'Cập nhật BĐS' : 'Tạo BĐS'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
