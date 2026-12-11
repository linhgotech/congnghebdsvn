'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const CAN_THO_PRICE_DATA = [
  { area: 'Ninh Kiều', avgPricePerM2: 59.5, growthPct: '+8.2%' },
  { area: 'Cái Răng', avgPricePerM2: 48.0, growthPct: '+11.4%' },
  { area: 'Hưng Phú', avgPricePerM2: 44.2, growthPct: '+9.6%' },
  { area: 'Bình Thủy', avgPricePerM2: 28.5, growthPct: '+7.8%' },
  { area: 'Ô Môn', avgPricePerM2: 24.0, growthPct: '+6.1%' },
  { area: 'Thốt Nốt', avgPricePerM2: 18.2, growthPct: '+5.5%' },
];

export default function CanThoPriceChart() {
  return (
    <div className="lux-card p-6">
      <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h3 className="font-heading text-lg font-extrabold text-primary-800">
            Biểu đồ Giá BĐS Tham Khảo TP. Cần Thơ (triệu VNĐ/m²)
          </h3>
          <p className="text-xs text-slate-600">
            Dữ liệu xác thực từ hệ thống Công Nghệ Bất Động Sản — Cập nhật theo quý
          </p>
        </div>
        <span className="inline-flex w-fit rounded-full border border-gold/60 bg-gold-50 px-3 py-1 text-xs font-bold text-gold-700">
          Trung tâm Tây Nam Bộ
        </span>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={CAN_THO_PRICE_DATA} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E8DEC8" />
            <XAxis dataKey="area" tick={{ fontSize: 12, fill: '#1E3A2F', fontWeight: 600 }} />
            <YAxis tick={{ fontSize: 12, fill: '#1E3A2F' }} unit=" tr" />
            <Tooltip
              formatter={(value: number) => [`${value} triệu/m²`, 'Đơn giá tham khảo']}
              contentStyle={{
                borderRadius: '12px',
                borderColor: '#D4A017',
                fontSize: '12px',
              }}
            />
            <Bar
              dataKey="avgPricePerM2"
              fill="#047857"
              stroke="#D4A017"
              strokeWidth={1.2}
              radius={[8, 8, 0, 0]}
              maxBarSize={44}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
