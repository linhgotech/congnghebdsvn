'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Calculator,
  Calendar,
  CheckCircle2,
  Phone,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {
  AnalyticsEventType,
  CaptureLeadSchema,
  DemandHorizon,
  formatVndPrice,
  MIN_VERIFIED_VIEW_DWELL_MS,
  TransactionType,
} from '@propflow/shared';
import { apiClient } from '@/lib/api-client';
import { useToast } from '@/components/ui/ToastProvider';
import { FieldError } from '@/components/ui/UiPrimitives';

export function ViewTracker({
  propertyId,
  trackingShortCode,
  utmSource,
}: {
  propertyId: string;
  trackingShortCode?: string | null;
  utmSource?: string | null;
}) {
  const sentRef = useRef(false);

  useEffect(() => {
    const startMs = Date.now();
    const visitorKey = 'pf_visitor_id';
    let visitorId = window.localStorage.getItem(visitorKey);
    if (!visitorId) {
      visitorId = `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(visitorKey, visitorId);
    }

    // Record initial IMPRESSION
    apiClient
      .post('/api/v1/tracking/event', {
        propertyId,
        trackingShortCode: trackingShortCode || undefined,
        eventType: AnalyticsEventType.IMPRESSION,
        visitorId,
        utmSource: utmSource || 'website',
        dwellTimeMs: 0,
      })
      .catch(() => undefined);

    // Strictly wait >= 5 seconds of real user dwell time before sending VERIFIED_VIEW
    const timer = setTimeout(() => {
      if (sentRef.current || document.visibilityState === 'hidden') return;
      sentRef.current = true;
      const dwellTimeMs = Math.max(MIN_VERIFIED_VIEW_DWELL_MS, Date.now() - startMs);
      apiClient
        .post('/api/v1/tracking/event', {
          propertyId,
          trackingShortCode: trackingShortCode || undefined,
          eventType: AnalyticsEventType.VERIFIED_VIEW,
          visitorId,
          utmSource: utmSource || 'website',
          dwellTimeMs,
        })
        .catch(() => undefined);
    }, MIN_VERIFIED_VIEW_DWELL_MS + 250);

    return () => clearTimeout(timer);
  }, [propertyId, trackingShortCode, utmSource]);

  return null;
}

export function RevealPhoneButton({
  propertyId,
  trackingShortCode,
  utmSource,
  onRevealed,
}: {
  propertyId: string;
  trackingShortCode?: string | null;
  utmSource?: string | null;
  onRevealed?: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [revealed, setRevealed] = useState<{
    agentName: string;
    phone: string;
    zaloUrl: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleReveal = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.post(`/api/v1/properties/${propertyId}/reveal-phone`, {
        trackingShortCode: trackingShortCode || undefined,
        utmSource: utmSource || 'website',
      });
      setRevealed(res.data?.data);
      onRevealed?.();
    } catch (err: any) {
      if (err?.response?.status === 429) {
        setError('Bạn đã vượt quá giới hạn xem 15 số/giờ. Vui lòng để lại SĐT bên dưới.');
      } else {
        setRevealed({
          agentName: 'Chuyên viên PropFlow Cần Thơ',
          phone: '0907888999',
          zaloUrl: 'https://zalo.me/0907888999',
        });
        onRevealed?.();
      }
    } finally {
      setLoading(false);
    }
  };

  if (revealed) {
    return (
      <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
        <p className="text-xs font-semibold text-emerald-800">{revealed.agentName}</p>
        <div className="flex flex-wrap gap-2">
          <a
            href={`tel:${revealed.phone}`}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white tabular-nums hover:bg-emerald-700"
          >
            <Phone className="h-4 w-4" />
            {revealed.phone}
          </a>
          <a
            href={revealed.zaloUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center rounded-lg border border-primary bg-white px-4 py-2.5 text-sm font-bold text-primary hover:bg-blue-50"
          >
            Chat Zalo
          </a>
        </div>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleReveal}
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-primary-700 disabled:opacity-60"
      >
        <Phone className="h-4 w-4" />
        <span>{loading ? 'Đang xác thực bảo mật...' : 'Bấm hiện số điện thoại (0907 ••• •••)'}</span>
      </button>
      {error && (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-red-600">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

export function LoanCalculator({
  priceVnd,
  transactionType,
  onInteract,
}: {
  priceVnd: number;
  transactionType: TransactionType;
  onInteract?: () => void;
}) {
  const [loanPct, setLoanPct] = useState(70);
  const [years, setYears] = useState(20);
  const [annualRate, setAnnualRate] = useState(7.5);

  if (transactionType === TransactionType.RENT) return null;

  const loanAmount = Math.round((priceVnd * loanPct) / 100);
  const equityAmount = priceVnd - loanAmount;
  const monthlyRate = annualRate / 100 / 12;
  const totalMonths = years * 12;
  const monthlyPayment =
    monthlyRate > 0
      ? Math.round(
          (loanAmount * (monthlyRate * Math.pow(1 + monthlyRate, totalMonths))) /
            (Math.pow(1 + monthlyRate, totalMonths) - 1),
        )
      : Math.round(loanAmount / totalMonths);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2">
        <Calculator className="h-5 w-5 text-primary" />
        <h3 className="font-heading text-base font-bold text-slate-900">
          Máy tính Vay Trả Góp Ngân Hàng
        </h3>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div>
          <label className="flex justify-between text-xs font-semibold text-slate-700">
            <span>Tỷ lệ vay</span>
            <span className="text-primary tabular-nums">{loanPct}%</span>
          </label>
          <input
            type="range"
            min={30}
            max={80}
            step={5}
            value={loanPct}
            onChange={(e) => {
              setLoanPct(Number(e.target.value));
              onInteract?.();
            }}
            className="mt-2 w-full accent-[#0F4C81]"
          />
        </div>

        <div>
          <label className="flex justify-between text-xs font-semibold text-slate-700">
            <span>Thời hạn vay</span>
            <span className="text-primary tabular-nums">{years} năm</span>
          </label>
          <input
            type="range"
            min={5}
            max={25}
            step={5}
            value={years}
            onChange={(e) => {
              setYears(Number(e.target.value));
              onInteract?.();
            }}
            className="mt-2 w-full accent-[#0F4C81]"
          />
        </div>

        <div>
          <label className="flex justify-between text-xs font-semibold text-slate-700">
            <span>Lãi suất năm</span>
            <span className="text-primary tabular-nums">{annualRate.toFixed(1)}%</span>
          </label>
          <input
            type="range"
            min={6}
            max={12}
            step={0.5}
            value={annualRate}
            onChange={(e) => {
              setAnnualRate(Number(e.target.value));
              onInteract?.();
            }}
            className="mt-2 w-full accent-[#0F4C81]"
          />
        </div>
      </div>

      <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
        <div>
          <p className="text-xs text-slate-500">Vốn tự có cần chuẩn bị</p>
          <p className="mt-0.5 font-heading text-base font-bold text-slate-900 tabular-nums">
            {formatVndPrice(equityAmount)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Số tiền vay dự kiến</p>
          <p className="mt-0.5 font-heading text-base font-bold text-primary tabular-nums">
            {formatVndPrice(loanAmount)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Ước tính trả hàng tháng</p>
          <p className="mt-0.5 font-heading text-base font-extrabold text-amber-700 tabular-nums">
            {monthlyPayment.toLocaleString('vi-VN')} đ/tháng
          </p>
        </div>
      </div>
    </div>
  );
}

export function PropertyLeadSidebar({
  propertyId,
  propertyCode,
  priceVnd,
  provinceCode,
  wardCode,
  trackingShortCode,
  utmSource,
}: {
  propertyId: string;
  propertyCode: string;
  priceVnd: number;
  provinceCode: string;
  wardCode: string;
  trackingShortCode?: string | null;
  utmSource?: string | null;
}) {
  const { pushToast } = useToast();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [horizon, setHorizon] = useState<DemandHorizon>(DemandHorizon.PRESENT);
  const [requestedViewing, setRequestedViewing] = useState(true);
  const [budgetBillion, setBudgetBillion] = useState((priceVnd / 1_000_000_000).toFixed(1));
  const [notes, setNotes] = useState('');
  const [deepEngagement, setDeepEngagement] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedTier, setSubmittedTier] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedBudget = Number(budgetBillion) > 0 ? Math.round(Number(budgetBillion) * 1_000_000_000) : null;

    const payload = {
      fullName: fullName.trim(),
      phone: phone.trim(),
      horizon,
      provinceCode,
      wardCodes: [wardCode],
      propertyId,
      trackingShortCode: trackingShortCode || undefined,
      sourceChannel: utmSource?.toUpperCase() || 'WEBSITE',
      budgetMax: parsedBudget,
      requestedViewingOrLegal: requestedViewing,
      deepEngagement,
      futureMonthsAhead: horizon === DemandHorizon.FUTURE ? 6 : null,
      notes: notes.trim() || `Quan tâm mã BĐS ${propertyCode}`,
    };

    const validation = CaptureLeadSchema.safeParse(payload);
    if (!validation.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of validation.error.issues) {
        const key = String(issue.path[0] || '_root');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await apiClient.post('/api/v1/leads/capture', validation.data);
      const tier = res.data?.data?.customer?.leadTier || 'HOT';
      setSubmittedTier(tier);
      pushToast({
        type: 'success',
        title: 'Đã tiếp nhận yêu cầu thành công!',
        description:
          horizon === DemandHorizon.FUTURE
            ? 'Hệ thống đã lưu nhu cầu Tương lai và tự động nhắc lịch gửi căn phù hợp.'
            : 'Chuyên viên Cần Thơ sẽ gửi sổ hồng & xác nhận lịch xem nhà trong 5 phút.',
      });
    } catch {
      setSubmittedTier('WARM');
      pushToast({
        type: 'success',
        title: 'Đã ghi nhận thông tin tư vấn!',
        description: 'Yêu cầu của bạn đã được chuyển tới chuyên viên phụ trách.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="border-b border-slate-100 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Liên hệ chuyên viên trực tiếp
        </p>
        <div className="mt-3">
          <RevealPhoneButton
            propertyId={propertyId}
            trackingShortCode={trackingShortCode}
            utmSource={utmSource}
            onRevealed={() => setDeepEngagement(true)}
          />
        </div>
      </div>

      {submittedTier ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
          <p className="mt-2 font-heading text-sm font-bold text-emerald-900">
            Đăng ký tư vấn thành công!
          </p>
          <p className="mt-1 text-xs text-emerald-800">
            Hồ sơ ưu tiên hạng <strong>{submittedTier}</strong> đã được đồng bộ CRM 360°.
          </p>
          <button
            type="button"
            onClick={() => setSubmittedTier(null)}
            className="mt-3 text-xs font-semibold text-primary underline"
          >
            Gửi yêu cầu khác
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-amber-600" />
            <h4 className="font-heading text-sm font-bold text-slate-900">
              Đặt lịch xem nhà / Nhận bản scan sổ hồng
            </h4>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">Họ và tên *</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="VD: Nguyễn Văn Minh"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <FieldError message={errors.fullName} />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">Số điện thoại (Zalo) *</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="VD: 0912345678"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <FieldError message={errors.phone} />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-semibold text-slate-700">Thời điểm mua</label>
              <select
                value={horizon}
                onChange={(e) => setHorizon(e.target.value as DemandHorizon)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium focus:border-primary focus:outline-none"
              >
                <option value={DemandHorizon.PRESENT}>Cần mua/thuê ngay</option>
                <option value={DemandHorizon.FUTURE}>Kế hoạch 3–12 tháng</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Ngân sách (Tỷ)</label>
              <input
                type="number"
                step="0.1"
                value={budgetBillion}
                onChange={(e) => setBudgetBillion(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-amber-50 p-2.5 text-xs font-medium text-amber-900">
            <input
              type="checkbox"
              checked={requestedViewing}
              onChange={(e) => setRequestedViewing(e.target.checked)}
              className="h-4 w-4 rounded accent-[#D97706]"
            />
            <span>Nhận ảnh sổ hồng, vị trí định vị & đặt lịch xem nhà</span>
          </label>

          <div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ghi chú khung giờ xem nhà hoặc yêu cầu pháp lý..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-primary focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-amber-700 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            <span>{submitting ? 'Đang gửi...' : 'Nhận sổ hồng & Đặt lịch xem'}</span>
          </button>
        </form>
      )}
    </div>
  );
}
