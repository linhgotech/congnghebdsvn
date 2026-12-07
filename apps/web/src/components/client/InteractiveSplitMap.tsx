'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MapPin, Navigation } from 'lucide-react';
import { formatVndPrice, PropertyDto } from '@propflow/shared';

export default function InteractiveSplitMap({ properties }: { properties: PropertyDto[] }) {
  const withCoords = properties.filter((p) => p.latitude !== null && p.longitude !== null);
  const [selectedId, setSelectedId] = useState<string | null>(withCoords[0]?.id ?? null);

  const lats = withCoords.map((p) => p.latitude as number);
  const lngs = withCoords.map((p) => p.longitude as number);
  const minLat = lats.length ? Math.min(...lats) - 0.02 : 9.98;
  const maxLat = lats.length ? Math.max(...lats) + 0.02 : 10.28;
  const minLng = lngs.length ? Math.min(...lngs) - 0.02 : 105.5;
  const maxLng = lngs.length ? Math.max(...lngs) + 0.02 : 105.84;

  const selected = withCoords.find((p) => p.id === selectedId) || withCoords[0];

  return (
    <div className="flex h-[540px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex items-center gap-2">
          <Navigation className="h-4 w-4 text-primary" />
          <span className="text-sm font-bold text-slate-900">Bản đồ BĐS tương tác (PostGIS)</span>
        </div>
        <span className="text-xs font-medium text-slate-600 tabular-nums">
          {withCoords.length} vị trí định vị
        </span>
      </div>

      <div className="relative flex-1 overflow-hidden bg-gradient-to-br from-blue-50 via-sky-50 to-emerald-50">
        {/* Stylized river & grid backdrop representing Hau River / Can Tho */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full opacity-50"
          viewBox="0 0 600 420"
          preserveAspectRatio="none"
        >
          <defs>
            <pattern id="pf-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#CBD5E1" strokeWidth="0.7" />
            </pattern>
          </defs>
          <rect width="600" height="420" fill="url(#pf-grid)" />
          <path
            d="M 40 30 C 160 120, 310 150, 420 260 C 480 320, 540 350, 600 390"
            fill="none"
            stroke="#93C5FD"
            strokeWidth="26"
            strokeLinecap="round"
          />
          <text x="330" y="195" fill="#1E40AF" fontSize="12" fontWeight="700" opacity="0.6">
            Sông Hậu · TP. Cần Thơ
          </text>
        </svg>

        {withCoords.map((item) => {
          const xPct =
            maxLng === minLng
              ? 50
              : 10 + (((item.longitude as number) - minLng) / (maxLng - minLng)) * 80;
          const yPct =
            maxLat === minLat
              ? 50
              : 88 - (((item.latitude as number) - minLat) / (maxLat - minLat)) * 76;
          const isSelected = selected?.id === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              style={{ left: `${xPct}%`, top: `${yPct}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2.5 py-1 text-xs font-extrabold shadow-md transition tabular-nums ${
                isSelected
                  ? 'z-20 scale-110 border-amber-500 bg-amber-600 text-white'
                  : 'z-10 border-primary/30 bg-primary text-white hover:scale-105'
              }`}
            >
              {formatVndPrice(item.priceVnd, item.transactionType)}
            </button>
          );
        })}

        {selected && (
          <div className="absolute bottom-3 left-3 right-3 z-30 rounded-xl border border-slate-200 bg-white/95 p-3.5 shadow-lg backdrop-blur">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-primary">{selected.code}</p>
                <p className="truncate font-heading text-sm font-bold text-slate-900">
                  {selected.title}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  {selected.wardName}, {selected.provinceName} · {selected.areaM2}m²
                </p>
              </div>
              <Link
                href={`/bds/${selected.slug}`}
                className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-700"
              >
                Chi tiết
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
