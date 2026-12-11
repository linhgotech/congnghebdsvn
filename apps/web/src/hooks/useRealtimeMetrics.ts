'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSupabaseBrowserClient } from '@/lib/supabase-browser';

export interface RealtimeState {
  status: 'LIVE' | 'SYNCING';
  lastEventAt: string | null;
  lastTable: string | null;
  eventCount: number;
}

export function useRealtimeMetrics(invalidateKeys: string[][] = [['dashboard-metrics'], ['leads'], ['properties'], ['channel-posts']]) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<RealtimeState>({
    status: 'SYNCING',
    lastEventAt: null,
    lastTable: null,
    eventCount: 0,
  });

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      // Fallback live polling indicator when Supabase anon env isn't wired yet
      setState((prev) => ({
        ...prev,
        status: 'LIVE',
        lastEventAt: new Date().toISOString(),
      }));
      const interval = setInterval(() => {
        for (const key of invalidateKeys) {
          queryClient.invalidateQueries({ queryKey: key });
        }
        setState((prev) => ({
          ...prev,
          lastEventAt: new Date().toISOString(),
        }));
      }, 15_000);
      return () => clearInterval(interval);
    }

    const tables = [
      'cnbds_properties',
      'cnbds_channel_posts',
      'cnbds_customers',
      'cnbds_post_analytics_events',
      'cnbds_post_trace_runs',
      'cnbds_member_activity_logs',
    ];
    const channel = supabase.channel('propflow-admin-realtime');

    for (const table of tables) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table },
        () => {
          for (const key of invalidateKeys) {
            queryClient.invalidateQueries({ queryKey: key });
          }
          setState((prev) => ({
            status: 'LIVE',
            lastEventAt: new Date().toISOString(),
            lastTable: table,
            eventCount: prev.eventCount + 1,
          }));
        },
      );
    }

    channel.subscribe((subscriptionStatus) => {
      if (subscriptionStatus === 'SUBSCRIBED') {
        setState((prev) => ({
          ...prev,
          status: 'LIVE',
          lastEventAt: new Date().toISOString(),
        }));
      }
    });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return state;
}
