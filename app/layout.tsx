import type { Metadata, Viewport } from 'next'
import { Plus_Jakarta_Sans } from 'next/font/google'
import { Toaster } from '@/components/ui/sonner'
import './globals.css'

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
  weight: ['400', '500', '600', '700'],
})

export const metadata: Metadata = {
  title: {
    default: 'Kost SCI Putri',
    template: '%s | Kost SCI Putri',
  },
  description:
    'Sistem Manajemen Kost Terpadu untuk cabang Kost SCI 1, SCI 2, SCI 3, dan SCI 4.',
  applicationName: 'Kost SCI Putri',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Kost SCI Putri',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
  },
}

export const viewport: Viewport = {
  themeColor: '#132147',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakartaSans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F0EFEB] text-[#132147] font-sans selection:bg-[#CBAB58]/25 selection:text-[#132147]">
        {children}
        <Toaster position="top-center" richColors theme="light" />
      </body>
    </html>
  )
}
