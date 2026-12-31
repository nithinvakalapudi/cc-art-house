import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: ["127.0.0.1"],
  ...(process.env.WALLET_TEST_DIST_DIR ? { distDir: process.env.WALLET_TEST_DIST_DIR } : {}),
  experimental: {
    serverActions: { bodySizeLimit: '5mb' },
    agentUpgrade: "security",
  },
  async headers() {
    const development = process.env.NODE_ENV === 'development';
    const scripts = ["'self'", "'unsafe-inline'", 'https://checkout.razorpay.com'];
    if (development) scripts.push("'unsafe-eval'");

    const contentSecurityPolicy = [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      "script-src " + scripts.join(" "),
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.razorpay.com https://lumberjack.razorpay.com",
      "frame-src https://api.razorpay.com https://checkout.razorpay.com",
      ...(process.env.NODE_ENV === 'production' ? ['upgrade-insecure-requests'] : []),
    ].join('; ');

    return [{
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: contentSecurityPolicy },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ...(process.env.NODE_ENV === 'production'
          ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }]
          : []),
      ],
    }, {
      source: '/gallery',
      headers: [{
        key: 'Content-Security-Policy',
        value: contentSecurityPolicy.replace('script-src ' + scripts.join(' '),
          'script-src ' + [...scripts, "'wasm-unsafe-eval'"].join(' ')),
      }],
    }];
  },
  images: {
    qualities: [75, 85],
    unoptimized: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

