'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { AdminUnitDto, GEO_CATEGORIES } from '@propflow/shared';

export function HeroSearchBar({
  provinces,
  wards,
}: {
  provinces: AdminUnitDto[];
  wards: AdminUnitDto[];
}) {
  const router = useRouter();
  const [provinceSlug, setProvinceSlug] = useState(provinces[0]?.slug || 'can-tho');
  const [categorySlug, setCategorySlug] = useState('ban-nha-pho');
  const [wardSlug, setWardSlug] = useState('');
  const [keyword, setKeyword] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const qs = keyword.trim() ? `?q=${encodeURIComponent(keyword.trim())}` : '';
    if (wardSlug) {
      router.push(`/${provinceSlug}/${categorySlug}/${wardSlug}${qs}`);
    } else if (categorySlug) {
      router.push(`/${provinceSlug}/${categorySlug}${qs}`);
    } else {
      router.push(`/${provinceSlug}${qs}`);
    }
  };

  return (
    <form
      onSubmit={handleSearch}
      className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-lg md:grid-cols-12"
    >
      <div className="md:col-span-3">
        <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">
          Tỉnh / Thành phố (34 tỉnh)
        </label>
        <select
          value={provinceSlug}
          onChange={(e) => setProvinceSlug(e.target.value)}
          className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-primary focus:bg-white focus:outline-none"
        >
          {provinces.map((p) => (
            <option key={p.code} value={p.slug}>
              {p.name} {p.isActive ? '' : '(Sắp mở)'}
            </option>
          ))}
        </select>
      </div>

      <div className="md:col-span-3">
        <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">
          Loại hình giao dịch
        </label>
        <select
          value={categorySlug}
          onChange={(e) => setCategorySlug(e.target.value)}
          className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-primary focus:bg-white focus:outline-none"
        >
          <option value="">Tất cả loại hình</option>
          {GEO_CATEGORIES.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      <div className="md:col-span-3">
        <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">
          Phường / Xã (TP. Cần Thơ)
        </label>
        <select
          value={wardSlug}
          onChange={(e) => setWardSlug(e.target.value)}
          className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-primary focus:bg-white focus:outline-none"
        >
          <option value="">Tất cả phường/xã</option>
          {wards.map((w) => (
            <option key={w.code} value={w.slug}>
              {w.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col justify-end md:col-span-3">
        <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">
          Từ khóa / KDC / Mã BĐS
        </label>
        <div className="mt-1 flex gap-2">
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="VD: Hồng Phát, CT00101"
            className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-primary-700"
          >
            <Search className="h-4 w-4" />
            <span className="hidden sm:inline">Tìm</span>
          </button>
        </div>
      </div>
    </form>
  );
}
