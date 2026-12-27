import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque } from 'next/font/google'
import './globals.css'
import SwRegister from '@/components/SwRegister'

const num = Bricolage_Grotesque({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-num', display: 'swap' })

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? ''

export const metadata: Metadata = {
  title: 'ディグリー道場',
  description: 'コードを数字で聴き取る、音感トレーニング',
  manifest: `${base}/manifest.json`,
  icons: { icon: `${base}/icons/icon-192.png`, apple: `${base}/icons/icon-192.png` },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#E8ECF1' },
    { media: '(prefers-color-scheme: dark)', color: '#111823' },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" className={num.variable}>
      <body>
        <SwRegister />
        <div className="mx-auto max-w-md">{children}</div>
      </body>
    </html>
  )
}
