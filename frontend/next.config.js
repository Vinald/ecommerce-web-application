/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      // Local dev: Django serves media over plain HTTP on port 8000. Server
      // Components fetch via the compose service DNS name ("backend"), so
      // absolute media URLs in their responses use that host, not localhost.
      { protocol: "http", hostname: "localhost", port: "8000" },
      { protocol: "http", hostname: "backend", port: "8000" },
      // Prod: point NEXT_PUBLIC_MEDIA_HOST at your CDN/S3 domain so
      // next/image can optimize product photos there too.
      { protocol: "https", hostname: process.env.NEXT_PUBLIC_MEDIA_HOST || "localhost" },
    ],
  },
  // Standalone output = smaller Docker image (only what's needed to run `next start`)
  output: "standalone",
};

module.exports = nextConfig;
