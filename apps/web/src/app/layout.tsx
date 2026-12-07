import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { AppProviders } from '@/components/providers/AppProviders';

const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-inter',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-jakarta',
  display: 'swap',
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://propflow.vn';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'PropFlow VN | Nền tảng BĐS Đa Kênh & CRM 360° — TP. Cần Thơ & Toàn Quốc',
    template: '%s | PropFlow VN',
  },
  description:
    'Hệ sinh thái bất động sản chuẩn pháp lý tại TP. Cần Thơ (Ninh Kiều, Cái Răng, Bình Thủy, Ô Môn, Thốt Nốt) và sẵn sàng mở rộng 34 tỉnh/thành. Trợ lý AI tư vấn 24/7, tính vay và đặt lịch xem thực tế.',
  openGraph: {
    type: 'website',
    locale: 'vi_VN',
    siteName: 'PropFlow VN',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${inter.variable} ${plusJakarta.variable}`}>
      <body className="min-h-screen bg-slate-50 font-sans text-ink antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
