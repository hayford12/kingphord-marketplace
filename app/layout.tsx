import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/jost';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Kingphord Unisex Marketplace', template: '%s | Kingphord' },
  description: 'Book salons and independent hair professionals in Accra. No sign-in, and you pay at the visit.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#12292d', viewportFit: 'cover' };
// everything shown depends on live bookings
export const dynamic = 'force-dynamic';
export default ({ children }: { children: React.ReactNode }) => <html lang="en-GH"><body><div className="app">{children}</div></body></html>;
