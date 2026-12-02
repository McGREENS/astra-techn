/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },

  /* ---------------------------------------------------------------- */
  /* Security & SEO headers                                           */
  /* ---------------------------------------------------------------- */
  async headers() {
    return [
      {
        // Apply to every route
        source: '/:path*',
        headers: [
          // Prevent the page from being framed by other origins (clickjacking)
          {
            key:   'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          // Stop browsers from MIME-sniffing away from the declared Content-Type
          {
            key:   'X-Content-Type-Options',
            value: 'nosniff',
          },
          // Send a minimal referrer on cross-origin requests
          {
            key:   'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          // Restrict access to powerful browser features
          {
            key:   'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=()',
          },
          // Force HTTPS for 1 year once visited (includeSubDomains excluded — subdomains may differ)
          {
            key:   'Strict-Transport-Security',
            value: 'max-age=31536000; preload',
          },
          // DNS prefetch — allow it (improves performance for external fonts/analytics)
          {
            key:   'X-DNS-Prefetch-Control',
            value: 'on',
          },
        ],
      },
      {
        // Static assets — long-lived cache, immutable
        source: '/_next/static/:path*',
        headers: [
          {
            key:   'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        // Public images and fonts in /public — cache for a week, revalidate
        source: '/(favicon.*|icon.*|apple-icon.*|Astra-Logo.*|.*\\.png|.*\\.svg|.*\\.jpg|.*\\.webp|.*\\.woff2)',
        headers: [
          {
            key:   'Cache-Control',
            value: 'public, max-age=604800, stale-while-revalidate=86400',
          },
        ],
      },
      {
        // robots.txt, sitemap.xml, manifest — short cache, always fresh
        source: '/(robots.txt|sitemap.xml|manifest.webmanifest)',
        headers: [
          {
            key:   'Cache-Control',
            value: 'public, max-age=3600, stale-while-revalidate=3600',
          },
        ],
      },
    ]
  },
}

export default nextConfig
