import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the localhost candidate's bottom navigation unobstructed. Errors remain visible.
  devIndicators: process.env.KC_FIREBASE_MODE === 'emulator' ? false : undefined,
};

export default nextConfig;
