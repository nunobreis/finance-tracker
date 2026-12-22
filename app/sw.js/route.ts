import { createSerwistRoute } from '@serwist/turbopack'

/*
 * Builds app/sw.ts into /sw.js during `next build`, after the client files it
 * precaches exist. Its Cache-Control is set in next.config.ts.
 */
const serwist = createSerwistRoute({
  swSrc: 'app/sw.ts',
  globDirectory: process.cwd(),
  globPatterns: ['.next/static/**/*.{js,css,woff2}', 'public/logo.png'],
  useNativeEsbuild: true,
  nextConfig: { distDir: '.next/', basePath: '/', assetPrefix: '' },
  esbuildOptions: {
    sourcemap: false,
    define: {
      'process.env.NODE_ENV': '"production"',
      'process.env.NORTE_BUILD_ID': JSON.stringify(process.env.NORTE_BUILD_ID),
    },
  },
})

export const dynamic = 'force-static'

export function GET(request: Request) {
  return serwist.GET(request, { params: Promise.resolve({ path: 'sw.js' }) })
}
