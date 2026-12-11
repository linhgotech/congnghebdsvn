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

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://bds.lamthutuc.vn';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Công Nghệ Bất Động Sản - Cần Thơ & 34 Tỉnh Thành',
    template: '%s | Công Nghệ Bất Động Sản',
  },
  description:
    'Hệ sinh thái Công Nghệ Bất Động Sản - Cần Thơ & 34 Tỉnh Thành: Kho nhà đất chuẩn pháp lý, phân phối đa kênh thông minh, truy vết bài đăng đa nền tảng, CRM 360° 3 thời điểm và Trợ lý AI tư vấn 24/7.',
  keywords: [
    'Công Nghệ Bất Động Sản',
    'Bất động sản Cần Thơ',
    'Nhà đất Cần Thơ 34 tỉnh thành',
    'Mua bán nhà phố Ninh Kiều',
    'Đất nền Bình Thủy Cái Răng',
    'CRM bất động sản 360',
  ],
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32' },
      { url: '/brand/logo-phoenix-192.png', type: 'image/png', sizes: '192x192' },
    ],
    apple: [{ url: '/brand/logo-phoenix-192.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    locale: 'vi_VN',
    siteName: 'Công Nghệ Bất Động Sản',
    title: 'Công Nghệ Bất Động Sản - Cần Thơ & 34 Tỉnh Thành',
    description:
      'Nền tảng Công Nghệ Bất Động Sản hàng đầu tại Cần Thơ & 34 Tỉnh Thành với dữ liệu pháp lý minh bạch, AI tư vấn 24/7 và truy vết đa kênh.',
    images: [{ url: '/brand/logo-phoenix.png', width: 512, height: 512, alt: 'Công Nghệ Bất Động Sản' }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${inter.variable} ${plusJakarta.variable}`}>
      <body className="min-h-screen font-sans text-ink antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
