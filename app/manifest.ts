import type { MetadataRoute } from 'next';
export default (): MetadataRoute.Manifest => ({ name: 'Kingphord Unisex Marketplace', short_name: 'Kingphord', start_url: '/', display: 'standalone',
  background_color: '#12292d', theme_color: '#12292d', icons: [{ src: '/icon.png', sizes: '1024x1024', type: 'image/png' }] });
