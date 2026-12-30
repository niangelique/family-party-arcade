import type { Metadata, Viewport } from 'next';
import { Press_Start_2P, Nunito } from 'next/font/google';
import './globals.css';

const pressStart = Press_Start_2P({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-pixel',
});

const nunito = Nunito({
  subsets: ['latin'],
  weight: ['600', '700', '800', '900'],
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: 'FAMILY PARTY ARCADE!',
  description: 'One family. Countless memories. Let the games begin!',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${pressStart.variable} ${nunito.variable}`}>
      <body className="min-h-screen bg-cream text-ink font-sans antialiased overflow-x-hidden selection:bg-pastelYellow">
        {children}
      </body>
    </html>
  );
}
