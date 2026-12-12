/** @type {import('next').NextConfig} */
const backend = process.env.FUNFARM_API_ORIGIN || (process.env.NODE_ENV === 'development' ? 'http://localhost:5000' : '');
const nextConfig = {
  images: { unoptimized: true },
  async rewrites() {
    return backend ? [{source:'/api/funfarm/:path*',destination:backend.replace(/\/$/,'')+'/api/:path*'}] : [];
  },
}
export default nextConfig
