import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Bundle Admin/JWKS ESM dependencies: the hosted Node runtime disables require(ESM).
  transpilePackages: ['firebase-admin', 'jwks-rsa', 'jose'],
  // Keep the localhost candidate's bottom navigation unobstructed. Errors remain visible.
  devIndicators: process.env.KC_FIREBASE_MODE === 'emulator' ? false : undefined,
};

export default nextConfig;
