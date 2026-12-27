import type { NextConfig } from 'next'

// GitHub Pages ではリポジトリ名の下に置かれる。ローカルでは空。
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? ''

const nextConfig: NextConfig = {
  output: 'export',
  basePath,
  images: { unoptimized: true },
  trailingSlash: true,
}

export default nextConfig
