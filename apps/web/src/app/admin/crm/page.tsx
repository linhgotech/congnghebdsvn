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
  Search,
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

export default function AdminCrm360Page() {
  const { provinceScope } = useAdminContext();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [tierFilter, setTierFilter] = useState('ALL');
  const [horizonFilter, setHorizonFilter] = useState('ALL');
  const [search, setSearch] = useState('');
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

  const { data: customers = [], isLoading } = useQuery<Customer360Dto[]>({
    queryKey: ['leads', provinceScope, tierFilter, horizonFilter, search],
    queryFn: async () => {
      try {
        const params = new URLSearchParams({
          ...(provinceScope !== 'ALL' ? { provinceCode: provinceScope } : {}),
          ...(tierFilter !== 'ALL' ? { tier: tierFilter } : {}),
          ...(horizonFilter !== 'ALL' ? { horizon: horizonFilter } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
        });
        const res = await apiClient.get(`/api/v1/leads?${params.toString()}`);
        if (Array.isArray(res.data?.data)) return res.data.data as Customer360Dto[];
      } catch {
        // fallback
      }
      return FALLBACK_CUSTOMERS.filter((c) => {
        if (tierFilter !== 'ALL' && c.leadTier !== tierFilter) return false;
        if (horizonFilter !== 'ALL' && c.demands[horizonFilter as DemandHorizon].length === 0) {
          return false;
        }
        if (search.trim() && !`${c.fullName} ${c.phone}`.toLowerCase().includes(search.toLowerCase())) {
          return false;
        }
        return true;
      });
    },
  });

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
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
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
                <p className="mt-0.5 font-mono text-[11px] text-primary">{rem.customer.phone}</p>
                <p className="mt-1.5 line-clamp-2 text-slate-600">{rem.demand.notes}</p>
                {rem.matchedProperties[0] && (
                  <p className="mt-2 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-primary">
                    Khớp sẵn: {rem.matchedProperties[0].code} (
                    {formatVndPrice(rem.matchedProperties[0].priceVnd)})
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', LeadTier.HOT, LeadTier.WARM, LeadTier.COLD] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setTierFilter(tier)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                tierFilter === tier
                  ? 'bg-primary text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tier === 'ALL' ? 'Mọi hạng' : tier}
            </button>
          ))}
          <span className="mx-1 text-slate-300">|</span>
          {(['ALL', DemandHorizon.PAST, DemandHorizon.PRESENT, DemandHorizon.FUTURE] as const).map(
            (hz) => (
              <button
                key={hz}
                type="button"
                onClick={() => setHorizonFilter(hz)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                  horizonFilter === hz
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {hz === 'ALL' ? '3 Thời điểm' : HORIZON_LABELS[hz]}
              </button>
            ),
          )}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên khách hàng, SĐT..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {/* Customer List Table */}
      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : customers.length === 0 ? (
        <EmptyState
          title="Chưa có khách hàng khớp bộ lọc"
          description="Khi khách để lại SĐT trên Client Portal, Facebook/Zalo Webhook hoặc AI Chat 24/7, hồ sơ sẽ tự động hiển thị tại đây."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-bold">Khách hàng / SĐT (UNIQUE)</th>
                  <th className="px-4 py-3 font-bold">Điểm & Phân hạng</th>
                  <th className="px-4 py-3 font-bold">Nguồn Lead</th>
                  <th className="px-4 py-3 font-bold text-center">Quá khứ (PAST)</th>
                  <th className="px-4 py-3 font-bold text-center">Hiện tại (PRESENT)</th>
                  <th className="px-4 py-3 font-bold text-center">Tương lai (FUTURE)</th>
                  <th className="px-4 py-3 font-bold text-right">Hồ sơ 360°</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => openCustomer360(c)}
                    className="cursor-pointer hover:bg-blue-50/40"
                  >
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{c.fullName}</p>
                      <p className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-primary">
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
                      {c.sourceChannel || 'WEBSITE'}
                    </td>
                    <td className="px-4 py-3 text-center tabular-nums font-bold text-slate-500">
                      {c.demands.PAST.length}
                    </td>
                    <td className="px-4 py-3 text-center tabular-nums font-bold text-primary">
                      {c.demands.PRESENT.length}
                    </td>
                    <td className="px-4 py-3 text-center tabular-nums font-bold text-amber-700">
                      {c.demands.FUTURE.length}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openCustomer360(c);
                        }}
                        className="rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white hover:bg-primary-700"
                      >
                        Mở 360°
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Customer 360° Slide-Over Drawer (3 Tabs: PAST | PRESENT | FUTURE + Timeline) */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-heading text-lg font-extrabold text-slate-900">
                    {selectedCustomer.fullName}
                  </h2>
                  <StatusBadge variant={tierVariant(selectedCustomer.leadTier)}>
                    {selectedCustomer.leadTier} · {selectedCustomer.leadScore}đ
                  </StatusBadge>
                </div>
                <p className="mt-1 text-xs font-medium text-slate-600">
                  SĐT: <strong className="font-mono text-primary">{selectedCustomer.phone}</strong> ·
                  Nguồn: {selectedCustomer.sourceChannel || 'WEBSITE'} · Phụ trách:{' '}
                  {selectedCustomer.assignedAgentName || 'Sale Cần Thơ'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* 3 Clear Horizon Tabs */}
            <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 px-6 pt-2">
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
                        ? 'border-primary text-primary'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                    <span className="rounded-full bg-slate-200 px-1.5 text-[10px] text-slate-800 tabular-nums">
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
                  <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500">
                    Chưa có bản ghi nhu cầu nào trong giai đoạn {HORIZON_LABELS[activeTab]}.
                  </p>
                ) : (
                  selectedCustomer.demands[activeTab].map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-xs"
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
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3"
              >
                <p className="flex items-center gap-1.5 font-heading text-xs font-bold text-slate-900">
                  <Plus className="h-4 w-4 text-primary" />
                  Ghi nhận thêm nhu cầu mới (giữ nguyên lịch sử cũ)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={newDemand.horizon}
                    onChange={(e) =>
                      setNewDemand({ ...newDemand, horizon: e.target.value as DemandHorizon })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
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
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs tabular-nums"
                  />
                  <input
                    type="date"
                    value={newDemand.targetDate}
                    onChange={(e) => setNewDemand({ ...newDemand, targetDate: e.target.value })}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs tabular-nums"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newDemand.notes}
                    onChange={(e) => setNewDemand({ ...newDemand, notes: e.target.value })}
                    placeholder="Ghi chú khu vực quan tâm, kế hoạch dòng tiền..."
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={addingDemand}
                    className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-700 disabled:opacity-50"
                  >
                    {addingDemand ? 'Đang lưu...' : 'Lưu nhu cầu'}
                  </button>
                </div>
              </form>

              {/* Interaction Timeline (AI & Sale) */}
              <div>
                <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-500">
                  Timeline tương tác AI & Chuyên viên Sale
                </h3>
                <div className="mt-3 space-y-2.5">
                  {selectedCustomer.activities.length === 0 ? (
                    <p className="text-xs text-slate-500">Chưa có lịch sử tương tác.</p>
                  ) : (
                    selectedCustomer.activities.map((act) => (
                      <div
                        key={act.id}
                        className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-xs"
                      >
                        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-primary">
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
