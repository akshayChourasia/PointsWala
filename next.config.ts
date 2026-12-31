import type { NextConfig } from 'next';

// Static export: the screens are plain files, so Capacitor can bundle them
// inside the Android and iPhone apps. Data comes from a separate API.
const config: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
};

export default config;
