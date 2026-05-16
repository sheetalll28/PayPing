import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow local network access for testing on mobile devices
  allowedDevOrigins: ["192.168.29.124"],
};

export default nextConfig;
