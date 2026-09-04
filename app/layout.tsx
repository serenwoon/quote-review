import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './globals.css'

export const metadata: Metadata = {
  title: 'quote-review — 인용이 원문에 서는지, 사람이 본다',
  description:
    '문서 AI 가 공공기관 채용공고 20건에서 낸 인용 793칸을, 원본 PDF 와의 대조 격자 여덟 칸과 그 줄의 자리를 놓고 사람이 판정한다.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  )
}
