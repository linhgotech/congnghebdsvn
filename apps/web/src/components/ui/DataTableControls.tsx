'use client';

import React from 'react';
import { Calendar, ChevronLeft, ChevronRight, RotateCcw, Search } from 'lucide-react';
import { PAGE_SIZE_OPTIONS } from '@propflow/shared';

export function ListFilterBar({
  search,
  onSearchChange,
  searchPlaceholder = 'Tìm kiếm...',
  dateFrom,
  onDateFromChange,
  dateTo,
  onDateToChange,
  onReset,
  children,
}: {
  search: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder?: string;
  dateFrom: string;
  onDateFromChange: (val: string) => void;
  dateTo: string;
  onDateToChange: (val: string) => void;
  onReset?: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="lux-card p-4">
      <div className="flex flex-col gap-3">
        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="lux-input w-full py-2 pl-9 pr-3 text-xs"
            />
          </div>

          <div className="flex items-center gap-2 lg:col-span-3">
            <Calendar className="h-4 w-4 shrink-0 text-gold-600" />
            <input
              type="date"
              aria-label="Từ ngày"
              title="Từ ngày"
              value={dateFrom}
              onChange={(e) => onDateFromChange(e.target.value)}
              className="lux-input w-full py-2 text-xs tabular-nums"
            />
          </div>

          <div className="flex items-center gap-2 lg:col-span-3">
            <span className="text-xs font-bold text-slate-500">→</span>
            <input
              type="date"
              aria-label="Đến ngày"
              title="Đến ngày"
              value={dateTo}
              onChange={(e) => onDateToChange(e.target.value)}
              className="lux-input w-full py-2 text-xs tabular-nums"
            />
          </div>

          {onReset && (
            <div className="flex items-center justify-end lg:col-span-1">
              <button
                type="button"
                onClick={onReset}
                title="Đặt lại bộ lọc"
                className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-xl border border-[#DFD1B5] bg-ivory px-3 text-xs font-bold text-slate-700 transition hover:border-gold hover:text-primary"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function PaginationBar({
  page,
  totalPages,
  total,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
}) {
  const safeTotalPages = Math.max(1, totalPages);
  const startItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(total, page * pageSize);

  const visiblePages: number[] = [];
  const startP = Math.max(1, page - 2);
  const endP = Math.min(safeTotalPages, page + 2);
  for (let p = startP; p <= endP; p++) visiblePages.push(p);

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-[#ECE1CC] bg-[#FDFBF7] px-4 py-3 text-xs sm:flex-row">
      <div className="flex items-center gap-3 text-slate-600 tabular-nums">
        <span>
          Hiển thị <strong className="text-slate-900">{startItem}</strong>–
          <strong className="text-slate-900">{endItem}</strong> /{' '}
          <strong className="text-primary">{total}</strong>
        </span>
        <div className="flex items-center gap-1.5">
          <select
            aria-label="Số dòng hiển thị"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="rounded-lg border border-[#D9C49A] bg-white px-2.5 py-1 text-xs font-extrabold text-primary tabular-nums focus:border-primary focus:outline-none"
          >
            {PAGE_SIZE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Trang trước"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DFD1B5] bg-white text-slate-700 transition hover:border-gold hover:text-primary disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {visiblePages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-bold tabular-nums transition ${
              p === page
                ? 'border border-gold bg-primary text-white shadow-sm'
                : 'border border-[#DFD1B5] bg-white text-slate-700 hover:border-gold hover:text-primary'
            }`}
          >
            {p}
          </button>
        ))}

        <button
          type="button"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Trang sau"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DFD1B5] bg-white text-slate-700 transition hover:border-gold hover:text-primary disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
