'use client';

import React, { useState } from 'react';
import Image from 'next/image';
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
        ? `Chào anh/chị! Em là Trợ lý AI của **Công Nghệ Bất Động Sản**. Anh/chị đang xem căn **${propertyTitle}** (${propertyCode}). Anh/chị cần kiểm tra sổ hồng, tính trả góp ngân hàng hay đặt lịch xem nhà thực tế ạ?`
        : 'Chào anh/chị! Em là Trợ lý AI 24/7 của **Công Nghệ Bất Động Sản - Cần Thơ & 34 Tỉnh Thành**. Anh/chị đang quan tâm nhà phố, đất nền hay dự kiến kế hoạch mua sau 3–12 tháng tới ạ?',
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

    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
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
            'Hệ thống AI đang đồng bộ dữ liệu trực tiếp. Anh/chị vui lòng để lại số điện thoại 10 số, chuyên viên Công Nghệ Bất Động Sản sẽ gửi sổ hồng & tư vấn ngay trong 5 phút!',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open ? (
        <div className="lux-card flex h-[510px] w-[365px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden border-2 border-gold shadow-2xl">
          <div className="lux-hero-emerald flex items-center justify-between border-b border-gold/60 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="lux-phoenix-crest h-10 w-10 p-1">
                <Image
                  src="/brand/logo-phoenix.png"
                  alt="AI Công Nghệ Bất Động Sản"
                  width={34}
                  height={34}
                  className="h-8 w-8 object-contain"
                />
              </div>
              <div>
                <p className="font-heading text-sm font-extrabold leading-tight text-gold-200">
                  AI Công Nghệ BĐS 24/7
                </p>
                <p className="flex items-center gap-1 text-[11px] text-emerald-100">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  RAG dữ liệu thực · Cần Thơ &amp; 34 Tỉnh
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng khung chat AI"
              className="rounded-lg p-1.5 text-emerald-100 hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-ivory p-3.5 text-sm">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                    msg.role === 'user'
                      ? 'rounded-br-sm border border-gold/60 bg-primary text-white'
                      : 'rounded-bl-sm border border-[#E5D4B3] bg-white text-ink'
                  }`}
                >
                  {msg.content}
                </div>

                {msg.leadCaptured?.captured && (
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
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
                        className="block rounded-xl border border-[#E5D4B3] bg-white p-2.5 text-xs transition hover:border-gold"
                      >
                        <p className="line-clamp-1 font-bold text-ink">{p.title}</p>
                        <p className="mt-0.5 font-extrabold text-primary tabular-nums">
                          {formatVndPrice(p.priceVnd, p.transactionType)} · {p.areaM2}m²
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-[#E5D4B3] bg-white px-3 py-2 text-xs text-slate-600">
                <span className="h-2 w-2 animate-bounce rounded-full bg-primary" />
                Trợ lý AI đang kiểm tra dữ liệu thực tế...
              </div>
            )}
          </div>

          <div className="flex gap-1.5 overflow-x-auto border-t border-[#E5D4B3] bg-white px-3 py-2">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendMessage(prompt)}
                className="shrink-0 rounded-full border border-gold/60 bg-gold-50 px-2.5 py-1 text-[11px] font-bold text-primary-800 hover:bg-gold-100"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-[#E5D4B3] bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi giá, sổ hồng hoặc để lại SĐT..."
              className="lux-input flex-1 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Gửi tin nhắn"
              className="lux-btn-emerald h-9 w-9 p-0 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="lux-card group flex items-center gap-2.5 rounded-full border-2 border-gold py-1.5 pl-2 pr-4 shadow-xl transition hover:-translate-y-0.5"
        >
          <div className="lux-icon-3d animate-float-slow h-11 w-11 rounded-full p-1">
            <Image
              src="/brand/logo-phoenix.png"
              alt="Trợ lý AI Công Nghệ Bất Động Sản"
              width={36}
              height={36}
              className="h-9 w-9 object-contain"
            />
          </div>
          <div className="text-left">
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-primary-800">
              <Sparkles className="h-3.5 w-3.5 text-gold-600" />
              Trợ lý AI 24/7
            </span>
            <p className="text-[11px] font-semibold text-slate-600">Hỏi giá · Sổ hồng · Tính vay</p>
          </div>
        </button>
      )}
    </div>
  );
}
