import type { NextConfig } from "next";

// Browser-side protections (2026-09-30). 'unsafe-inline' scripts are needed
// for Next's inline bootstrapping and the JSON-LD blocks; everything else is
// same-origin except ViaCEP (address lookup). `blob:` images = the admin's
// photo previews. (Vercel Blob hosts removed 2026-10-05: photos live in the repo.)
// Mercado Pago (2026-10-06): the card form inside the site is Mercado Pago's
// Card Payment Brick — its SDK, secure-field iframes, fonts and API calls.
// 3DS (2026-11-09): the bank confirmation screen is the card issuer's own page
// (any bank's https host), opened in an iframe by a form POST — hence the
// https: in frame-src and form-action.
const MP = "https://*.mercadopago.com https://*.mercadopago.com.br https://*.mercadolibre.com https://*.mercadolivre.com https://*.mlstatic.com";
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://sdk.mercadopago.com ${MP}`,
  `style-src 'self' 'unsafe-inline' ${MP}`,
  `img-src 'self' data: blob: ${MP}`,
  `font-src 'self' data: ${MP}`,
  "media-src 'self'",
  `connect-src 'self' https://viacep.com.br ${MP}`,
  `frame-src ${MP} https:`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https:",
  "object-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Shorter srcset lists (speed pass 2026-10-31): every <Image> listed ~16
  // widths, and the homepage has ~100 of them. Phones top out near 1080 px.
  images: {
    deviceSizes: [640, 828, 1080, 1200, 1920],
    imageSizes: [96, 256, 384],
  },
  // the wedding page grew into events & companies (2026-10-24)
  async redirects() {
    return [{ source: "/casamento", destination: "/eventos", permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: CSP },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
        ],
      },
    ];
  },
  // Default Server Action body limit is 1MB, too small for real photo
  // uploads from the admin's modelo Foto field (see updateModeloAction in
  // app/admin/actions.ts) -- a phone/export photo easily clears a few MB.
  // Browsers still request /favicon.ico directly; serve the generated app/icon.
  async rewrites() {
    return {
      // Google Shopping size variants (/cadeira/<slug>?tamanho=infantil|reclinavel):
      // serve the pre-rendered page of that size, so the server HTML shows the
      // feed's price instead of the normal chair's until JS runs (2026-12-11).
      beforeFiles: [
        {
          source: "/cadeira/:slug",
          has: [{ type: "query", key: "tamanho", value: "(?<tipo>infantil|reclinavel)" }],
          destination: "/cadeira/:slug/tamanho/:tipo",
        },
      ],
      afterFiles: [{ source: "/favicon.ico", destination: "/icon" }],
      fallback: [],
    };
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
