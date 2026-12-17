import type { NextConfig } from "next";
const backend = process.env.API_ORIGIN ?? "http://127.0.0.1:8080";
const config: NextConfig = {
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backend}/api/:path*` }];
  },
};
export default config;
