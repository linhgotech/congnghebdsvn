'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Eye,
  Globe,
  ScrollText,
  ShieldAlert,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { ActivityStatus, MemberActivityLogDto } from '@propflow/shared';
import { apiClient } from '@/lib/api-client';
import { EmptyState, StatusBadge, TableSkeleton } from '@/components/ui/UiPrimitives';
import { ListFilterBar, PaginationBar } from '@/components/ui/DataTableControls';

interface PaginatedMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface ActivityOptions {
  modules: string[];
  members: Array<{ id: string; fullName: string; email: string; role: string }>;
}

const MODULE_LABELS: Record<string, string> = {
  AUTH: 'Xác thực & Tài khoản',
  INVENTORY: 'Kho Bất động sản',
  SYNDICATION: 'Đăng tin Đa kênh',
  CRM: 'CRM & Lead 360°',
  POST_TRACE: 'Truy vết bài đăng',
};

const ACTION_LABELS: Record<string, string> = {
  LOGIN_SUCCESS: 'Đăng nhập thành công',
  LOGIN_FAILED: 'Đăng nhập sai thông tin',
  LOGIN_LOCKED: 'Khóa tạm 5s (sai > 3 lần)',
  OAUTH_LOGIN: 'Đăng nhập liên kết MXH',
  REGISTER_GMAIL: 'Đăng ký tài khoản Gmail',
  FORGOT_PASSWORD_OTP_SENT: 'Gửi OTP khôi phục mật khẩu',
  FORGOT_PASSWORD_FAILED: 'Nhập sai Email/OTP quên mật khẩu',
  PASSWORD_RESET_SUCCESS: 'Đặt lại mật khẩu thành công',
  LOGOUT: 'Đăng xuất hệ thống',
  PROPERTY_CREATE: 'Thêm mới BĐS',
  PROPERTY_UPDATE: 'Cập nhật BĐS',
  PROPERTY_STATUS_CHANGE: 'Đổi trạng thái BĐS',
  BATCH_PUBLISH: 'Đăng tin hàng loạt đa kênh',
  POST_TRACE_SCAN: 'Quét truy vết bài đăng đa kênh',
  LEAD_CAPTURE: 'Tiếp nhận / cập nhật Lead CRM',
};

function formatDateTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function AdminActivityLogsPage() {
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('');
  const [userIdFilter, setUserIdFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedLog, setSelectedLog] = useState<MemberActivityLogDto | null>(null);

  const optionsQuery = useQuery<ActivityOptions>({
    queryKey: ['activity-log-options'],
    queryFn: async () => {
      try {
        const res = await apiClient.get('/api/v1/activity-logs/options');
        if (res.data?.data) return res.data.data as ActivityOptions;
      } catch {
        // ignore
      }
      return {
        modules: ['AUTH', 'INVENTORY', 'SYNDICATION', 'CRM', 'POST_TRACE'],
        members: [],
      };
    },
  });

  const logsQuery = useQuery<{ items: MemberActivityLogDto[]; meta: PaginatedMeta }>({
    queryKey: [
      'activity-logs',
      search,
      moduleFilter,
      statusFilter,
      userIdFilter,
      dateFrom,
      dateTo,
      page,
      pageSize,
    ],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (moduleFilter && moduleFilter !== 'ALL') qs.set('module', moduleFilter);
      if (statusFilter) qs.set('status', statusFilter);
      if (userIdFilter) qs.set('userId', userIdFilter);
      if (dateFrom) qs.set('dateFrom', dateFrom);
      if (dateTo) qs.set('dateTo', dateTo);
      qs.set('page', String(page));
      qs.set('limit', String(pageSize));

      const res = await apiClient.get(`/api/v1/activity-logs?${qs.toString()}`);
      return {
        items: (res.data?.data as MemberActivityLogDto[]) || [],
        meta: (res.data?.meta as PaginatedMeta) || {
          total: 0,
          page,
          limit: pageSize,
          totalPages: 1,
        },
      };
    },
  });

  const allModules = Array.from(
    new Set([
      'AUTH',
      'INVENTORY',
      'SYNDICATION',
      'CRM',
      'POST_TRACE',
      ...(optionsQuery.data?.modules || []),
    ]),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
            Công Nghệ Bất Động Sản · Giám sát &amp; Kiểm toán
          </p>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-slate-900">
            <ScrollText className="h-6 w-6 text-emerald-700" />
            Log hoạt động thành viên hệ thống
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ghi nhận tự động theo thời gian thực mọi thao tác đăng nhập, đăng ký, quên mật khẩu,
            quản lý kho BĐS, đăng tin đa kênh, truy vết bài đăng và chăm sóc CRM của toàn bộ thành
            viên.
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm tabular-nums">
          Tổng nhật ký khớp bộ lọc:{' '}
          <span className="text-emerald-800">
            {(logsQuery.data?.meta.total ?? 0).toLocaleString('vi-VN')}
          </span>
        </div>
      </div>

      {/* Universal Filter Bar */}
      <ListFilterBar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Tìm theo tên thành viên, email, hành động, đối tượng, IP..."
        dateFrom={dateFrom}
        onDateFromChange={(v) => {
          setDateFrom(v);
          setPage(1);
        }}
        dateTo={dateTo}
        onDateToChange={(v) => {
          setDateTo(v);
          setPage(1);
        }}
        onReset={() => {
          setSearch('');
          setModuleFilter('ALL');
          setStatusFilter('');
          setUserIdFilter('');
          setDateFrom('');
          setDateTo('');
          setPage(1);
        }}
      >
        <select
          aria-label="Lọc theo phân hệ"
          value={moduleFilter}
          onChange={(e) => {
            setModuleFilter(e.target.value);
            setPage(1);
          }}
          className="lux-input rounded-xl px-3 py-2 text-xs font-semibold"
        >
          <option value="ALL">Tất cả phân hệ</option>
          {allModules.map((mod) => (
            <option key={mod} value={mod}>
              {MODULE_LABELS[mod] || mod}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo trạng thái"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="lux-input rounded-xl px-3 py-2 text-xs font-semibold"
        >
          <option value="">Tất cả trạng thái</option>
          <option value={ActivityStatus.SUCCESS}>Thành công (SUCCESS)</option>
          <option value={ActivityStatus.FAILED}>Thất bại (FAILED)</option>
          <option value={ActivityStatus.BLOCKED}>Bị chặn bảo mật (BLOCKED)</option>
        </select>

        <select
          aria-label="Lọc theo thành viên"
          value={userIdFilter}
          onChange={(e) => {
            setUserIdFilter(e.target.value);
            setPage(1);
          }}
          className="lux-input rounded-xl px-3 py-2 text-xs font-semibold"
        >
          <option value="">Tất cả thành viên</option>
          {(optionsQuery.data?.members || []).map((m) => (
            <option key={m.id} value={m.id}>
              {m.fullName} ({m.role})
            </option>
          ))}
        </select>
      </ListFilterBar>

      {/* Activity Table */}
      {logsQuery.isLoading ? (
        <TableSkeleton rows={8} />
      ) : (logsQuery.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          title="Chưa có bản ghi nhật ký nào khớp điều kiện lọc"
          description="Thử mở rộng khoảng ngày lọc hoặc đặt lại các bộ lọc phân hệ và thành viên."
        />
      ) : (
        <div className="lux-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-amber-200/80 bg-[#FAF7F2] text-slate-600">
                  <th className="px-4 py-3 font-bold">Thời gian</th>
                  <th className="px-4 py-3 font-bold">Thành viên</th>
                  <th className="px-4 py-3 font-bold">Phân hệ</th>
                  <th className="px-4 py-3 font-bold">Hành động &amp; Đối tượng</th>
                  <th className="px-4 py-3 font-bold">Trạng thái</th>
                  <th className="px-4 py-3 font-bold">IP / Thiết bị</th>
                  <th className="px-4 py-3 text-right font-bold">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logsQuery.data?.items.map((log) => (
                  <tr key={log.id} className="hover:bg-[#FAF7F2]/70">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600 tabular-nums">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-4 w-4 shrink-0 text-emerald-700" />
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-900">
                            {log.userFullName || log.userEmail || 'Khách / Chưa đăng nhập'}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {log.userEmail || '—'}
                            {log.userRole ? ` · ${log.userRole}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge variant="primary">
                        {MODULE_LABELS[log.module] || log.module}
                      </StatusBadge>
                    </td>
                    <td className="max-w-xs px-4 py-3">
                      <p className="font-bold text-slate-900">
                        {ACTION_LABELS[log.action] || log.action}
                      </p>
                      {log.targetLabel && (
                        <p className="mt-0.5 truncate text-[11px] text-slate-600">
                          {log.targetLabel}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {log.status === ActivityStatus.SUCCESS ? (
                        <StatusBadge variant="success">
                          <CheckCircle2 className="h-3 w-3" />
                          Thành công
                        </StatusBadge>
                      ) : log.status === ActivityStatus.BLOCKED ? (
                        <StatusBadge variant="warning">
                          <ShieldAlert className="h-3 w-3" />
                          Bị chặn
                        </StatusBadge>
                      ) : (
                        <StatusBadge variant="danger">
                          <XCircle className="h-3 w-3" />
                          Thất bại
                        </StatusBadge>
                      )}
                    </td>
                    <td className="max-w-[180px] px-4 py-3">
                      <p className="flex items-center gap-1 font-mono text-[11px] font-semibold text-slate-700">
                        <Globe className="h-3 w-3 text-slate-400" />
                        {log.ipAddress || '—'}
                      </p>
                      <p className="truncate text-[10px] text-slate-500" title={log.userAgent || ''}>
                        {log.userAgent || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedLog(log)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:border-emerald-600 hover:bg-emerald-50"
                      >
                        <Eye className="h-3 w-3" />
                        Xem
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <PaginationBar
            page={logsQuery.data?.meta.page || page}
            totalPages={logsQuery.data?.meta.totalPages || 1}
            total={logsQuery.data?.meta.total || 0}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(next) => {
              setPageSize(next);
              setPage(1);
            }}
          />
        </div>
      )}

      {/* Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="lux-card w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between border-b border-amber-200/80 bg-[#064E3B] px-5 py-3.5 text-white">
              <h3 className="font-heading text-sm font-extrabold">
                Chi tiết nhật ký hoạt động thành viên
              </h3>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                aria-label="Đóng"
                className="rounded-lg p-1 text-amber-200 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-amber-200/70 bg-[#FAF7F2] p-3">
                <div>
                  <p className="text-[11px] text-slate-500">Thành viên</p>
                  <p className="font-bold text-slate-900">
                    {selectedLog.userFullName || selectedLog.userEmail || 'Khách'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Thời gian</p>
                  <p className="font-bold text-slate-900 tabular-nums">
                    {formatDateTime(selectedLog.createdAt)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Phân hệ / Hành động</p>
                  <p className="font-bold text-emerald-800">
                    {selectedLog.module} · {selectedLog.action}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Địa chỉ IP</p>
                  <p className="font-mono font-bold text-slate-900">
                    {selectedLog.ipAddress || '—'}
                  </p>
                </div>
              </div>

              {selectedLog.targetLabel && (
                <div>
                  <p className="font-bold text-slate-700">Đối tượng thao tác:</p>
                  <p className="mt-1 rounded-lg border border-slate-200 bg-white p-2.5 text-slate-800">
                    {selectedLog.targetLabel}
                  </p>
                </div>
              )}

              <div>
                <p className="font-bold text-slate-700">Dữ liệu kỹ thuật (Metadata JSON):</p>
                <pre className="mt-1 max-h-56 overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-[11px] text-emerald-200">
                  {JSON.stringify(selectedLog.metadata ?? {}, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
