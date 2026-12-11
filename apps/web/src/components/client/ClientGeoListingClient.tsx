'use client';

import React, { useMemo, useState } from 'react';
import { PropertyDto, PropertyStatus, PropertyType } from '@propflow/shared';
import { PropertyCard } from '@/components/client/PropertyCard';
import { DynamicInteractiveSplitMap } from '@/components/client/DynamicClientCharts';
import { EmptyState } from '@/components/ui/UiPrimitives';
import { ListFilterBar, PaginationBar } from '@/components/ui/DataTableControls';

export function ClientGeoListingClient({
  initialProperties,
}: {
  initialProperties: PropertyDto[];
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    const startMs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const endMs = dateTo ? new Date(`${dateTo}T23:59:59`).getTime() : null;
    const q = search.trim().toLowerCase();

    return initialProperties.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && p.propertyType !== typeFilter) return false;
      if (q && !`${p.code} ${p.title} ${p.addressDetail || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      if (startMs || endMs) {
        const createdMs = new Date(p.createdAt).getTime();
        if (startMs && createdMs < startMs) return false;
        if (endMs && createdMs > endMs) return false;
      }
      return true;
    });
  }, [initialProperties, search, statusFilter, typeFilter, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleReset = () => {
    setSearch('');
    setStatusFilter('ALL');
    setTypeFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  return (
    <div className="mt-6 space-y-5">
      <ListFilterBar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Tìm theo tên KDC, đường, mã BĐS..."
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
        onReset={handleReset}
      >
        <select
          aria-label="Lọc trạng thái"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="lux-input py-1.5 text-xs font-bold"
        >
          <option value="ALL">Mọi trạng thái</option>
          <option value={PropertyStatus.AVAILABLE}>Đang mở bán / cho thuê</option>
          <option value={PropertyStatus.RESERVED_DEPOSIT}>Đã nhận cọc</option>
          <option value={PropertyStatus.SOLD_LEASED}>Đã giao dịch</option>
        </select>

        <select
          aria-label="Lọc loại hình"
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="lux-input py-1.5 text-xs font-bold"
        >
          <option value="ALL">Mọi loại hình</option>
          <option value={PropertyType.TOWNHOUSE}>Nhà phố</option>
          <option value={PropertyType.LAND}>Đất nền</option>
          <option value={PropertyType.VILLA}>Biệt thự</option>
          <option value={PropertyType.SHOPHOUSE}>Shophouse</option>
          <option value={PropertyType.APARTMENT}>Căn hộ</option>
          <option value={PropertyType.COMMERCIAL}>Mặt bằng</option>
        </select>
      </ListFilterBar>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          {paginated.length === 0 ? (
            <EmptyState
              title="Chưa có bất động sản khớp bộ lọc hiện tại"
              description="Hãy điều chỉnh khoảng ngày đăng, khu vực hoặc đặt lại bộ lọc để xem toàn bộ kho nhà đất."
              ctaLabel="Đặt lại bộ lọc"
              onCtaClick={handleReset}
            />
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                {paginated.map((prop, idx) => (
                  <PropertyCard key={prop.id} property={prop} priority={idx < 2} />
                ))}
              </div>
              <div className="lux-card overflow-hidden">
                <PaginationBar
                  page={safePage}
                  totalPages={totalPages}
                  total={filtered.length}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={(size) => {
                    setPageSize(size);
                    setPage(1);
                  }}
                />
              </div>
            </>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="sticky top-20">
            <DynamicInteractiveSplitMap properties={filtered} />
          </div>
        </div>
      </div>
    </div>
  );
}
