import type { NextConfig } from 'next'

// GitHub Pages 는 저장소 이름이 경로 앞에 붙는다. 빌드 때 NEXT_PUBLIC_BASE_PATH=/quote-review 로 준다.
// 로컬 개발과 시험에서는 비워 둔다.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? ''

const config: NextConfig = {
  output: 'export',
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
}

export default config
