import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/jost';
import './globals.css';
import { demo } from '@/lib/env';

export const generateMetadata = (): Metadata => ({
  robots: demo() ? { index: false } : undefined,
  title: { default: 'Kingphord Unisex Marketplace', template: '%s | Kingphord' },
  description: 'Book salons and independent hair professionals in Accra. No sign-in, and you pay at the visit.',
});
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#12292d', viewportFit: 'cover' };
// everything shown depends on live bookings
export const dynamic = 'force-dynamic';
export default ({ children }: { children: React.ReactNode }) => <html lang="en-GH"><body><div className="app">{demo() && <p className="demo">Test version. Salons are made up and no SMS is sent. Please use a made-up name and number.</p>}{children}</div></body></html>;
