/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: process.cwd(),
  distDir: process.env.HR_QA === '1' ? '.next-qa' : '.next',
};
export default nextConfig;
