import type { Metadata, Viewport } from 'next';
import { Inter, Outfit } from 'next/font/google';
import { SiteNav } from '@/components/shunshi/SiteNav';
import { LocaleProvider } from '@/components/LocaleProvider';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const outfit = Outfit({ subsets: ['latin'], variable: '--font-outfit' });

export const metadata: Metadata = {
    title: 'Shunshi 顺势 · 八卦占卜',
    description: '时辰八字 × 紫微斗数 × 周易六十四卦 × 打圣杯 — follow the momentum: read the action against the timing.',
};

export const viewport: Viewport = { themeColor: '#0B1B33' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="zh-Hans" className={`${inter.variable} ${outfit.variable}`}>
            <body className="min-h-screen bg-[#F8FAFC] font-sans text-[#111827]">
                <LocaleProvider>
                    <SiteNav />
                    {children}
                </LocaleProvider>
            </body>
        </html>
    );
}
