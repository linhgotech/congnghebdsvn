'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BellRing,
  Bot,
  CalendarClock,
  Clock,
  Flame,
  History,
  Phone,
  Plus,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ActorType,
  Customer360Dto,
  DEMAND_STATUS_LABELS,
  DemandHorizon,
  formatVndPrice,
  FutureReminderDto,
  HORIZON_LABELS,
  LeadTier,
} from '@propflow/shared';
import { apiClient } from '@/lib/api-client';
import {
  FALLBACK_CAN_THO_WARDS,
  FALLBACK_CUSTOMERS,
  FALLBACK_FUTURE_REMINDERS,
} from '@/lib/fallback-data';
import { useAdminContext } from '@/components/admin/AdminShell';
import { useToast } from '@/components/ui/ToastProvider';
import { EmptyState, StatusBadge, TableSkeleton } from '@/components/ui/UiPrimitives';
import { ListFilterBar, PaginationBar } from '@/components/ui/DataTableControls';

interface PaginatedMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export default function AdminCrm360Page() {
  const { provinceScope } = useAdminContext();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [tierFilter, setTierFilter] = useState('ALL');
  const [horizonFilter, setHorizonFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [selectedCustomer, setSelectedCustomer] = useState<Customer360Dto | null>(null);
  const [activeTab, setActiveTab] = useState<DemandHorizon>(DemandHorizon.PRESENT);
  const [addingDemand, setAddingDemand] = useState(false);

  const [newDemand, setNewDemand] = useState({
    horizon: DemandHorizon.FUTURE,
    wardCode: FALLBACK_CAN_THO_WARDS[0].code,
    budgetMaxBillion: '4.5',
    targetDate: new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10),
    notes: '',
  });

  const { data: queryResult, isLoading } = useQuery<{
    items: Customer360Dto[];
    meta: PaginatedMeta;
  }>({
    queryKey: [
      'leads',
      provinceScope,
      tierFilter,
      horizonFilter,
      search,
      dateFrom,
      dateTo,
      page,
      pageSize,
    ],
    queryFn: async () => {
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(pageSize),
          ...(provinceScope !== 'ALL' ? { provinceCode: provinceScope } : {}),
          ...(tierFilter !== 'ALL' ? { tier: tierFilter } : {}),
          ...(horizonFilter !== 'ALL' ? { horizon: horizonFilter } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(dateFrom ? { dateFrom } : {}),
          ...(dateTo ? { dateTo } : {}),
        });
        const res = await apiClient.get(`/api/v1/leads?${params.toString()}`);
        if (Array.isArray(res.data?.data)) {
          const items = res.data.data as Customer360Dto[];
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
      const filtered = FALLBACK_CUSTOMERS.filter((c) => {
        if (tierFilter !== 'ALL' && c.leadTier !== tierFilter) return false;
        if (horizonFilter !== 'ALL' && c.demands[horizonFilter as DemandHorizon].length === 0) {
          return false;
        }
        if (
          search.trim() &&
          !`${c.fullName} ${c.phone}`.toLowerCase().includes(search.toLowerCase())
        ) {
          return false;
        }
        if (dateFrom && c.createdAt < dateFrom) return false;
        if (dateTo && c.createdAt.slice(0, 10) > dateTo) return false;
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

  const customers = queryResult?.items ?? [];
  const meta = queryResult?.meta ?? { total: 0, page, limit: pageSize, totalPages: 1 };

  const { data: reminders = [] } = useQuery<FutureReminderDto[]>({
    queryKey: ['future-reminders'],
    queryFn: async () => {
      try {
        const res = await apiClient.get('/api/v1/leads/reminders/future?days=14');
        if (Array.isArray(res.data?.data)) return res.data.data as FutureReminderDto[];
      } catch {
        // fallback
      }
      return FALLBACK_FUTURE_REMINDERS;
    },
  });

  const openCustomer360 = async (customer: Customer360Dto) => {
    setSelectedCustomer(customer);
    setActiveTab(
      customer.demands.PRESENT.length > 0
        ? DemandHorizon.PRESENT
        : customer.demands.FUTURE.length > 0
          ? DemandHorizon.FUTURE
          : DemandHorizon.PAST,
    );
    try {
      const res = await apiClient.get(`/api/v1/leads/${customer.id}`);
      if (res.data?.data) {
        setSelectedCustomer(res.data.data as Customer360Dto);
      }
    } catch {
      // keep existing
    }
  };

  const handleAddDemand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    setAddingDemand(true);
    try {
      await apiClient.post(`/api/v1/leads/${selectedCustomer.id}/demands`, {
        horizon: newDemand.horizon,
        provinceCode: '92',
        wardCodes: [newDemand.wardCode],
        propertyTypes: ['TOWNHOUSE'],
        budgetMax: Math.round(Number(newDemand.budgetMaxBillion || 0) * 1_000_000_000) || null,
        targetDate: newDemand.targetDate ? new Date(newDemand.targetDate).toISOString() : null,
        notes: newDemand.notes.trim() || null,
      });
      const refreshed = await apiClient.get(`/api/v1/leads/${selectedCustomer.id}`);
      if (refreshed.data?.data) {
        setSelectedCustomer(refreshed.data.data as Customer360Dto);
      }
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['future-reminders'] });
      setActiveTab(newDemand.horizon);
      setNewDemand({ ...newDemand, notes: '' });
      pushToast({
        type: 'success',
        title: `Đã thêm nhu cầu ${HORIZON_LABELS[newDemand.horizon]}`,
        description: 'Hồ sơ khách hàng 360° đã được cập nhật mà không ghi đè lịch sử cũ.',
      });
    } catch (err: any) {
      pushToast({
        type: 'error',
        title: 'Không thể thêm nhu cầu',
        description:
          err?.response?.data?.error?.message ||
          'Vui lòng đăng nhập tài khoản nhân viên để lưu nhu cầu khách hàng.',
      });
    } finally {
      setAddingDemand(false);
    }
  };

  const tierVariant = (tier: LeadTier) =>
    tier === LeadTier.HOT ? 'danger' : tier === LeadTier.WARM ? 'warning' : 'neutral';

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
          Công Nghệ Bất Động Sản · Quản trị Khách hàng
        </p>
        <h1 className="font-heading text-2xl font-extrabold text-slate-900">
          CRM 360° — Vòng đời Nhu cầu 3 Thời điểm
        </h1>
        <p className="text-sm text-slate-600">
          Tự động gộp trùng SĐT (UNIQUE), chấm điểm HOT / WARM / COLD và tách bạch Quá khứ (PAST) ·
          Hiện tại (PRESENT) · Tương lai (FUTURE).
        </p>
      </div>

      {/* 14-day Future Demand Reminders Banner */}
      {reminders.length > 0 && (
        <div className="lux-card border-amber-300/80 bg-gradient-to-r from-amber-50/90 via-[#FAF7F2] to-emerald-50/60 p-4">
          <div className="flex items-center gap-2">
            <BellRing className="h-5 w-5 text-amber-700" />
            <h2 className="font-heading text-sm font-bold text-amber-950">
              Nhắc lịch Nhu cầu Tương lai (FUTURE) sắp tới hạn trong 14 ngày ({reminders.length})
            </h2>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {reminders.slice(0, 3).map((rem) => (
              <div
                key={rem.demand.id}
                className="rounded-xl border border-amber-200/80 bg-white p-3.5 text-xs shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{rem.customer.fullName}</span>
                  <StatusBadge variant="warning">
                    Còn {Math.max(0, rem.daysUntilTarget)} ngày
                  </StatusBadge>
                </div>
                <p className="mt-0.5 font-mono text-[11px] font-bold text-emerald-800">
                  {rem.customer.phone}
                </p>
                <p className="mt-1.5 line-clamp-2 text-slate-600">{rem.demand.notes}</p>
                {rem.matchedProperties[0] && (
                  <p className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                    Khớp sẵn: {rem.matchedProperties[0].code} (
                    {formatVndPrice(rem.matchedProperties[0].priceVnd)})
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Universal Filter Bar */}
      <ListFilterBar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Tìm theo tên khách hàng, SĐT, email..."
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
          setTierFilter('ALL');
          setHorizonFilter('ALL');
          setSearch('');
          setDateFrom('');
          setDateTo('');
          setPage(1);
        }}
      >
        {(['ALL', LeadTier.HOT, LeadTier.WARM, LeadTier.COLD] as const).map((tier) => (
          <button
            key={tier}
            type="button"
            onClick={() => {
              setTierFilter(tier);
              setPage(1);
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              tierFilter === tier
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'border border-amber-200 bg-[#FAF7F2] text-slate-700 hover:border-emerald-500'
            }`}
          >
            {tier === 'ALL' ? 'Mọi hạng' : tier}
          </button>
        ))}
        <span className="mx-1 text-amber-300">|</span>
        {(['ALL', DemandHorizon.PAST, DemandHorizon.PRESENT, DemandHorizon.FUTURE] as const).map(
          (hz) => (
            <button
              key={hz}
              type="button"
              onClick={() => {
                setHorizonFilter(hz);
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                horizonFilter === hz
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'border border-amber-200 bg-[#FAF7F2] text-slate-700 hover:border-amber-500'
              }`}
            >
              {hz === 'ALL' ? '3 Thời điểm' : HORIZON_LABELS[hz]}
            </button>
          ),
        )}
      </ListFilterBar>

      {/* Customer List Table */}
      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : customers.length === 0 ? (
        <EmptyState
          title="Chưa có khách hàng khớp bộ lọc"
          description="Khi khách để lại SĐT trên Cổng Khách Hàng, Facebook/Zalo Webhook hoặc AI Chat 24/7, hồ sơ sẽ tự động hiển thị tại đây."
        />
      ) : (
        <div className="lux-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-amber-200/80 bg-[#FAF7F2] text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-bold">Khách hàng / SĐT (UNIQUE)</th>
                  <th className="px-4 py-3 font-bold">Điểm &amp; Phân hạng</th>
                  <th className="px-4 py-3 font-bold">Nguồn Lead</th>
                  <th className="px-4 py-3 text-center font-bold">Quá khứ (PAST)</th>
                  <th className="px-4 py-3 text-center font-bold">Hiện tại (PRESENT)</th>
                  <th className="px-4 py-3 text-center font-bold">Tương lai (FUTURE)</th>
                  <th className="px-4 py-3 text-right font-bold">Hồ sơ 360°</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => openCustomer360(c)}
                    className="cursor-pointer hover:bg-emerald-50/50"
                  >
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{c.fullName}</p>
                      <p className="mt-0.5 flex items-center gap-1 font-mono text-[11px] font-bold text-emerald-800">
                        <Phone className="h-3 w-3" />
                        {c.phone}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <StatusBadge variant={tierVariant(c.leadTier)}>
                          {c.leadTier === LeadTier.HOT && <Flame className="h-3 w-3" />}
                          {c.leadTier}
                        </StatusBadge>
                        <span className="font-extrabold text-slate-900 tabular-nums">
                          {c.leadScore} điểm
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-600">
                      <p>{c.sourceChannel || 'WEBSITE'}</p>
                      <p className="text-[10px] text-slate-400 tabular-nums">
                        {new Date(c.createdAt).toLocaleDateString('vi-VN')}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-slate-500 tabular-nums">
                      {c.demands.PAST.length}
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-emerald-800 tabular-nums">
                      {c.demands.PRESENT.length}
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-amber-700 tabular-nums">
                      {c.demands.FUTURE.length}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openCustomer360(c);
                        }}
                        className="lux-btn-emerald rounded-lg px-3 py-1.5 text-xs font-bold"
                      >
                        Mở 360°
                      </button>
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

      {/* Customer 360° Slide-Over Drawer (3 Tabs: PAST | PRESENT | FUTURE + Timeline) */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-amber-200 bg-[#064E3B] px-6 py-4 text-white">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-heading text-lg font-extrabold">
                    {selectedCustomer.fullName}
                  </h2>
                  <StatusBadge variant={tierVariant(selectedCustomer.leadTier)}>
                    {selectedCustomer.leadTier} · {selectedCustomer.leadScore}đ
                  </StatusBadge>
                </div>
                <p className="mt-1 text-xs font-medium text-emerald-100">
                  SĐT:{' '}
                  <strong className="font-mono text-amber-200">{selectedCustomer.phone}</strong> ·
                  Nguồn: {selectedCustomer.sourceChannel || 'WEBSITE'} · Phụ trách:{' '}
                  {selectedCustomer.assignedAgentName || 'Sale Cần Thơ'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="rounded-lg p-1.5 text-amber-200 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* 3 Clear Horizon Tabs */}
            <div className="grid grid-cols-3 border-b border-amber-200/80 bg-[#FAF7F2] px-6 pt-2">
              {(
                [
                  { key: DemandHorizon.PAST, label: 'Quá khứ (PAST)', icon: History },
                  { key: DemandHorizon.PRESENT, label: 'Hiện tại (PRESENT)', icon: Clock },
                  { key: DemandHorizon.FUTURE, label: 'Tương lai (FUTURE)', icon: CalendarClock },
                ] as const
              ).map(({ key, label, icon: Icon }) => {
                const count = selectedCustomer.demands[key].length;
                const active = activeTab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveTab(key)}
                    className={`flex items-center justify-center gap-1.5 border-b-2 py-2.5 text-xs font-bold transition ${
                      active
                        ? 'border-emerald-700 text-emerald-800'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                    <span className="rounded-full bg-amber-100 px-1.5 text-[10px] text-amber-900 tabular-nums">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {/* Demands under Active Horizon Tab */}
              <div className="space-y-3">
                {selectedCustomer.demands[activeTab].length === 0 ? (
                  <p className="rounded-xl border border-dashed border-amber-300 bg-[#FAF7F2] p-4 text-center text-xs text-slate-500">
                    Chưa có bản ghi nhu cầu nào trong giai đoạn {HORIZON_LABELS[activeTab]}.
                  </p>
                ) : (
                  selectedCustomer.demands[activeTab].map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl border border-amber-200/80 bg-white p-4 text-xs shadow-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge
                          variant={
                            d.horizon === DemandHorizon.PRESENT
                              ? 'primary'
                              : d.horizon === DemandHorizon.FUTURE
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          {HORIZON_LABELS[d.horizon]} · {DEMAND_STATUS_LABELS[d.status]}
                        </StatusBadge>
                        {d.targetDate && (
                          <span className="font-semibold text-amber-700 tabular-nums">
                            Mốc thời gian: {new Date(d.targetDate).toLocaleDateString('vi-VN')}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 font-bold text-slate-900 tabular-nums">
                        Ngân sách:{' '}
                        {d.budgetMin ? formatVndPrice(d.budgetMin) : 'Linh hoạt'} –{' '}
                        {d.budgetMax ? formatVndPrice(d.budgetMax) : 'Thỏa thuận'}
                      </p>
                      {d.notes && <p className="mt-1.5 text-slate-600">{d.notes}</p>}
                    </div>
                  ))
                )}
              </div>

              {/* Quick Add Demand Form */}
              <form
                onSubmit={handleAddDemand}
                className="space-y-3 rounded-2xl border border-amber-200/80 bg-[#FAF7F2] p-4"
              >
                <p className="flex items-center gap-1.5 font-heading text-xs font-bold text-slate-900">
                  <Plus className="h-4 w-4 text-emerald-700" />
                  Ghi nhận thêm nhu cầu mới (giữ nguyên lịch sử cũ)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={newDemand.horizon}
                    onChange={(e) =>
                      setNewDemand({ ...newDemand, horizon: e.target.value as DemandHorizon })
                    }
                    className="lux-input bg-white px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value={DemandHorizon.PAST}>Quá khứ (PAST)</option>
                    <option value={DemandHorizon.PRESENT}>Hiện tại (PRESENT)</option>
                    <option value={DemandHorizon.FUTURE}>Tương lai (FUTURE)</option>
                  </select>
                  <input
                    type="number"
                    step="0.1"
                    value={newDemand.budgetMaxBillion}
                    onChange={(e) =>
                      setNewDemand({ ...newDemand, budgetMaxBillion: e.target.value })
                    }
                    placeholder="Ngân sách (Tỷ)"
                    className="lux-input bg-white px-2.5 py-2 text-xs tabular-nums"
                  />
                  <input
                    type="date"
                    value={newDemand.targetDate}
                    onChange={(e) => setNewDemand({ ...newDemand, targetDate: e.target.value })}
                    className="lux-input bg-white px-2.5 py-2 text-xs tabular-nums"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newDemand.notes}
                    onChange={(e) => setNewDemand({ ...newDemand, notes: e.target.value })}
                    placeholder="Ghi chú khu vực quan tâm, kế hoạch dòng tiền..."
                    className="lux-input flex-1 bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={addingDemand}
                    className="lux-btn-emerald rounded-lg px-4 py-2 text-xs font-bold disabled:opacity-50"
                  >
                    {addingDemand ? 'Đang lưu...' : 'Lưu nhu cầu'}
                  </button>
                </div>
              </form>

              {/* Interaction Timeline (AI & Sale) */}
              <div>
                <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-500">
                  Timeline tương tác AI &amp; Chuyên viên Sale
                </h3>
                <div className="mt-3 space-y-2.5">
                  {selectedCustomer.activities.length === 0 ? (
                    <p className="text-xs text-slate-500">Chưa có lịch sử tương tác.</p>
                  ) : (
                    selectedCustomer.activities.map((act) => (
                      <div
                        key={act.id}
                        className="flex items-start gap-2.5 rounded-xl border border-amber-200/70 bg-white p-3 text-xs"
                      >
                        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                          {act.actorType === ActorType.AI_AGENT ? (
                            <Bot className="h-4 w-4" />
                          ) : (
                            <UserCheck className="h-4 w-4" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900">{act.activityType}</span>
                            <span className="text-[10px] text-slate-400 tabular-nums">
                              {new Date(act.createdAt).toLocaleString('vi-VN')}
                            </span>
                          </div>
                          <p className="mt-0.5 text-slate-600">{act.summary}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
