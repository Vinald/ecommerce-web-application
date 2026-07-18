/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // Point at your CDN/S3 domain in prod so next/image can optimize product photos
    remotePatterns: [
      { protocol: "https", hostname: process.env.NEXT_PUBLIC_MEDIA_HOST || "localhost" },
    ],
  },
  // Standalone output = smaller Docker image (only what's needed to run `next start`)
  output: "standalone",
};

module.exports = nextConfig;
