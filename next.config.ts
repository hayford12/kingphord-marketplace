import type { NextConfig } from 'next';
export default {
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Frame-Options', value: 'DENY' }, { key: 'X-Content-Type-Options', value: 'nosniff' },
      // booking links are secret, so never pass them on to other sites
      { key: 'Referrer-Policy', value: 'same-origin' },
    ] }];
  },
} satisfies NextConfig;
