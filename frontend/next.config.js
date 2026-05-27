const path = require('path');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Vercel'de path ikileşmesini önlemek için sadece local'de kullan.
  ...(process.env.VERCEL ? {} : { outputFileTracingRoot: path.join(__dirname, '../') }),
  // Backend API isteklerini proxy'lemek için rewrite kuralları.
  // Production'da NEXT_PUBLIC_API_URL env'ini kullan.
  async rewrites() {
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || process.env.API_URL || 'http://localhost:3000';
    return [
      {
        source: '/api/:path*',
        destination: `${backendUrl}/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
