import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'GRID.CITY',
  description: '3D frequency bar city music visualizer',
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
