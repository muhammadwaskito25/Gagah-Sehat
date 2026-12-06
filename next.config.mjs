/** @type {import('next').NextConfig} */
const nextConfig = {
  // Upload foto dari Admin > Foto lewat server action (foto sudah diperkecil di browser, biasanya di bawah 1 MB).
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
}
export default nextConfig
