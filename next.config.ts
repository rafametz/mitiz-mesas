import type { NextConfig } from "next";

// Headers básicos em todas as rotas (pendência 3 da varredura de segurança de
// 2026-10-06), necessários agora que existe uma página pública. CSP fica para
// uma etapa própria, começando em modo Report-Only.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
