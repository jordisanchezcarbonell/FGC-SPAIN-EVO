/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  // Optional: Add a base path if deploying to a subdirectory
  // basePath: '/your-subdirectory',
  // Optional: Disable image optimization for static export
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
