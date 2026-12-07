'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardMetricsDto } from '@propflow/shared';

export default function DashboardCharts({
  channelPerformance,
}: {
  channelPerformance: DashboardMetricsDto['channelPerformance'];
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={channelPerformance}
          margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="channelName" tick={{ fontSize: 11, fill: '#334155' }} />
          <YAxis tick={{ fontSize: 11, fill: '#334155' }} />
          <Tooltip
            contentStyle={{
              borderRadius: '12px',
              borderColor: '#E2E8F0',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="rawViews" name="Lượt xem thô (Raw)" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
          <Bar
            dataKey="verifiedViews"
            name="Lượt xem thực (>=5s)"
            fill="#0F4C81"
            radius={[4, 4, 0, 0]}
          />
          <Bar dataKey="phoneClicks" name="Click SĐT / Zalo" fill="#D97706" radius={[4, 4, 0, 0]} />
          <Bar dataKey="leadCount" name="Lead CRM" fill="#059669" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
