import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  turbopack: {
    resolveAlias: {
      // 미사용 'mediapipe' 런타임의 정적 import를 스텁으로 대체 (tfjs 런타임만 사용)
      "@mediapipe/hands": "./stubs/mediapipe-hands.ts",
    },
  },
};

export default nextConfig;
