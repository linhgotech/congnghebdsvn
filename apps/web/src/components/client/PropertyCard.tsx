import Image from 'next/image';
import Link from 'next/link';
import {
  BedDouble,
  Eye,
  MapPin,
  Maximize2,
  ShieldCheck,
} from 'lucide-react';
import {
  formatVndPrice,
  PROPERTY_STATUS_LABELS,
  PROPERTY_TYPE_LABELS,
  PropertyDto,
  PropertyStatus,
} from '@propflow/shared';
import { StatusBadge } from '@/components/ui/UiPrimitives';

export function PropertyCard({
  property,
  priority = false,
}: {
  property: PropertyDto;
  priority?: boolean;
}) {
  const isSold = property.status === PropertyStatus.SOLD_LEASED;
  const isReserved = property.status === PropertyStatus.RESERVED_DEPOSIT;
  const coverImage =
    property.images[0] ||
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80';

  return (
    <Link
      href={`/bds/${property.slug}`}
      className="lux-card lux-card-hover group flex flex-col overflow-hidden"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-ivory-200">
        <Image
          src={coverImage}
          alt={property.title}
          fill
          priority={priority}
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className={`object-cover transition duration-300 group-hover:scale-105 ${isSold ? 'grayscale-[40%]' : ''}`}
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <StatusBadge
            variant="primary"
            className="border-gold/60 bg-white/95 text-primary-800 backdrop-blur"
          >
            {PROPERTY_TYPE_LABELS[property.propertyType]}
          </StatusBadge>
          {isSold && (
            <StatusBadge variant="danger" className="border-red-700 bg-red-600 text-white">
              {PROPERTY_STATUS_LABELS[PropertyStatus.SOLD_LEASED]}
            </StatusBadge>
          )}
          {isReserved && (
            <StatusBadge variant="warning" className="border-gold-700 bg-gold-600 text-white">
              Đã nhận cọc
            </StatusBadge>
          )}
        </div>
        <div className="absolute bottom-3 left-3 rounded-lg border border-gold/50 bg-primary-900/85 px-2.5 py-1 text-xs font-extrabold text-gold-200 backdrop-blur">
          {property.code}
        </div>
        {property.metrics && (
          <div className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg border border-gold/40 bg-white/92 px-2 py-1 text-xs font-bold text-primary-800 backdrop-blur tabular-nums">
            <Eye className="h-3.5 w-3.5 text-primary" />
            {property.metrics.verifiedViews.toLocaleString('vi-VN')}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 font-heading text-base font-extrabold text-ink group-hover:text-primary">
          {property.title}
        </h3>

        <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-slate-600">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-gold-600" />
          <span className="truncate">
            {property.wardName || property.wardCode}, {property.provinceName || 'TP. Cần Thơ'}
          </span>
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Maximize2 className="h-3.5 w-3.5 text-primary" />
            {property.areaM2} m²
          </span>
          {property.bedrooms !== null && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <BedDouble className="h-3.5 w-3.5 text-primary" />
              {property.bedrooms} PN
            </span>
          )}
          {property.legalStatus && (
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span className="max-w-[140px] truncate">{property.legalStatus}</span>
            </span>
          )}
        </div>

        <div className="mt-auto flex items-baseline justify-between border-t border-[#EFE5D1] pt-3">
          <span className="font-heading text-lg font-extrabold text-primary tabular-nums">
            {formatVndPrice(property.priceVnd, property.transactionType)}
          </span>
          <span className="text-xs font-extrabold text-gold-600 group-hover:underline">
            Xem chi tiết →
          </span>
        </div>
      </div>
    </Link>
  );
}
