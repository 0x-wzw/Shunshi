import type { Metadata, Viewport } from 'next';
import { Figtree, Libre_Baskerville, Noto_Serif_SC } from 'next/font/google';
import { SiteNav } from '@/components/shunshi/SiteNav';
import { LocaleProvider } from '@/components/LocaleProvider';
import { VisitorGuard } from '@/components/VisitorGuard';
import './globals.css';

const figtree = Figtree({ subsets: ['latin'], variable: '--font-sans' });
const libre = Libre_Baskerville({ weight: ['400', '700'], subsets: ['latin'], variable: '--font-display' });
const notoSerif = Noto_Serif_SC({ weight: ['400', '600', '700'], subsets: ['latin'], variable: '--font-serif-cn' });

export const metadata: Metadata = {
    title: 'Shunshi 顺势 · 八卦占卜',
    description: '时辰八字 × 紫微斗数 × 周易六十四卦 × 打圣杯 — follow the momentum: read the action against the timing.',
};

export const viewport: Viewport = { themeColor: '#0B1B33' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="zh-Hans" className={`${figtree.variable} ${libre.variable} ${notoSerif.variable}`}>
            <body className="min-h-screen font-sans text-[var(--fg)] antialiased">
                <LocaleProvider>
                    <VisitorGuard />
                    <SiteNav />
                    {children}
                </LocaleProvider>
            </body>
        </html>
    );
}
