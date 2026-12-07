/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'flagcdn.com' },
    ],
  },
  // Allow Lightweight Charts ESM package
  transpilePackages: ['lightweight-charts'],
};

export default nextConfig;
