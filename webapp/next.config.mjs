/** @type {import('next').NextConfig} */
const nextConfig = {
  // Produces .next/standalone: a minimal server.js + only the node_modules actually used.
  // This is what lets the Docker image stay small enough for a t3.micro.
  output: "standalone",

  // Don't advertise the framework/version in an "X-Powered-By" response header.
  poweredByHeader: false,

  // Next.js 14 has unpatched advisories in the image optimizer; this app has no images,
  // so we turn the optimizer off completely to remove that attack surface.
  images: { unoptimized: true },

  // Browser security headers on every response.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" }, // no embedding in iframes (clickjacking)
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },

  experimental: {
    // Keep these as plain Node modules (not bundled by webpack): pg has optional native
    // bindings and the AWS SDK is large; bundling them causes warnings and bigger chunks.
    serverComponentsExternalPackages: ["pg", "@aws-sdk/client-secrets-manager"],
  },
};

export default nextConfig;
