/** @type {import('next').NextConfig} */
const nextConfig = { distDir: process.env.HR_QA === '1' ? '.next-qa' : '.next' };
export default nextConfig;
