'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Send, Sparkles, X } from 'lucide-react';
import { AiChatResponseDto, formatVndPrice } from '@propflow/shared';
import { apiClient } from '@/lib/api-client';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  suggestedProperties?: AiChatResponseDto['suggestedProperties'];
  leadCaptured?: AiChatResponseDto['extractedLead'];
}

function Friendly3DMascot({ size = 48 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="animate-float-slow drop-shadow-md"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="mascotHead" cx="35%" cy="28%" r="70%">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="55%" stopColor="#0F4C81" />
          <stop offset="100%" stopColor="#082C4C" />
        </radialGradient>
        <linearGradient id="mascotRoof" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id="mascotVisor" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
      </defs>

      {/* Soft ground shadow */}
      <ellipse cx="40" cy="74" rx="20" ry="4" fill="#0F172A" opacity="0.16" />

      {/* 3D House Roof Hat */}
      <path d="M16 27L40 10L64 27H16Z" fill="url(#mascotRoof)" />
      <path d="M40 10L64 27H40V10Z" fill="#B45309" opacity="0.35" />

      {/* 3D Rounded Head */}
      <rect x="17" y="25" width="46" height="38" rx="18" fill="url(#mascotHead)" />
      <ellipse cx="30" cy="31" rx="8" ry="3.5" fill="#FFFFFF" opacity="0.3" />

      {/* Glossy Visor Face */}
      <rect x="23" y="34" width="34" height="20" rx="10" fill="url(#mascotVisor)" />
      <circle cx="33" cy="43" r="3.5" fill="#38BDF8" />
      <circle cx="47" cy="43" r="3.5" fill="#38BDF8" />
      <circle cx="34.2" cy="41.8" r="1.2" fill="#FFFFFF" />
      <circle cx="48.2" cy="41.8" r="1.2" fill="#FFFFFF" />
      <path
        d="M35 49C37 51.5 43 51.5 45 49"
        stroke="#FBBF24"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Waving 3D Hand */}
      <g className="origin-[64px_52px] animate-wave-hand">
        <circle cx="67" cy="46" r="6" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="1.5" />
      </g>
    </svg>
  );
}

export function AiLeadChatWidget({
  propertyId,
  propertyTitle,
  propertyCode,
}: {
  propertyId?: string;
  propertyTitle?: string;
  propertyCode?: string;
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: propertyTitle
        ? `Chào anh/chị! Em là trợ lý AI PropFlow 24/7. Anh/chị đang xem căn **${propertyTitle}** (${propertyCode}). Anh/chị cần kiểm tra sổ hồng, tính trả góp ngân hàng hay đặt lịch xem nhà thực tế ạ?`
        : 'Chào anh/chị! Em là trợ lý AI PropFlow VN 24/7 tại TP. Cần Thơ. Anh/chị đang quan tâm nhà phố, đất nền hay dự kiến kế hoạch mua sau 3–12 tháng tới ạ?',
    },
  ]);

  const quickPrompts = [
    'Pháp lý và sổ hồng căn này thế nào?',
    'Tính giúp vay trả góp 70% trong 20 năm',
    'Dự kiến 6 tháng nữa mới mua, lưu giúp mình nhé',
  ];

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const nextUserMsg: ChatMessage = { role: 'user', content: trimmed };
    setMessages((prev) => [...prev, nextUserMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await apiClient.post('/api/v1/ai/chat', {
        message: trimmed,
        propertyId: propertyId || null,
        history: messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
      });
      const data = res.data?.data as AiChatResponseDto;
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data?.reply || 'Em đã tiếp nhận thông tin và sẵn sàng hỗ trợ anh/chị!',
          suggestedProperties: data?.suggestedProperties,
          leadCaptured: data?.extractedLead,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            'Hệ thống AI đang đồng bộ dữ liệu trực tiếp. Anh/chị vui lòng để lại số điện thoại 10 số, chuyên viên Cần Thơ sẽ gửi sổ hồng & tư vấn ngay trong 5 phút!',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open ? (
        <div className="flex h-[510px] w-[360px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between bg-primary px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                <Friendly3DMascot size={36} />
              </div>
              <div>
                <p className="font-heading text-sm font-bold leading-tight">
                  PropBot AI CSKH 24/7
                </p>
                <p className="flex items-center gap-1 text-[11px] text-blue-100">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  RAG dữ liệu thực · Chống báo sai giá
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng khung chat AI"
              className="rounded-lg p-1.5 text-blue-100 hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3.5 text-sm">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                    msg.role === 'user'
                      ? 'rounded-br-sm bg-primary text-white'
                      : 'rounded-bl-sm border border-slate-200 bg-white text-slate-800'
                  }`}
                >
                  {msg.content}
                </div>

                {msg.leadCaptured?.captured && (
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <Sparkles className="h-3 w-3" />
                    Đã lưu CRM 360° ({msg.leadCaptured.leadTier} · {msg.leadCaptured.horizon})
                  </span>
                )}

                {msg.suggestedProperties && msg.suggestedProperties.length > 0 && (
                  <div className="mt-2 w-full space-y-1.5">
                    {msg.suggestedProperties.slice(0, 2).map((p) => (
                      <Link
                        key={p.id}
                        href={`/bds/${p.slug}`}
                        className="block rounded-xl border border-slate-200 bg-white p-2.5 text-xs transition hover:border-primary"
                      >
                        <p className="font-bold text-slate-900 line-clamp-1">{p.title}</p>
                        <p className="mt-0.5 font-semibold text-primary tabular-nums">
                          {formatVndPrice(p.priceVnd, p.transactionType)} · {p.areaM2}m²
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
                <span className="h-2 w-2 animate-bounce rounded-full bg-primary" />
                PropBot đang kiểm tra dữ liệu thực tế...
              </div>
            )}
          </div>

          {/* Quick Chips */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-slate-200 bg-white px-3 py-2">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendMessage(prompt)}
                className="shrink-0 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-blue-100"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi giá, sổ hồng hoặc để lại SĐT..."
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Gửi tin nhắn"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white hover:bg-primary-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group flex items-center gap-2.5 rounded-full border border-blue-200 bg-white py-1.5 pl-2.5 pr-4 shadow-xl transition hover:-translate-y-0.5 hover:border-primary"
        >
          <Friendly3DMascot size={46} />
          <div className="text-left">
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-primary">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              Trợ lý AI 24/7
            </span>
            <p className="text-[11px] font-medium text-slate-600">Hỏi giá · Sổ hồng · Tính vay</p>
          </div>
        </button>
      )}
    </div>
  );
}
