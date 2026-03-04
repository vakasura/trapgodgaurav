import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'PULSE.SPHERE',
  description: '3D reactive spiky globe music visualizer',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="bg-black text-white min-h-screen overflow-hidden">
        {children}
      </body>
    </html>
  )
}
