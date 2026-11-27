import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      {
        source: "/labs",
        destination: "/studio/utility-labs",
        permanent: true,
      },
      {
        source: "/utility-labs",
        destination: "/studio/utility-labs",
        permanent: true,
      },
      {
        source: "/studio/labs",
        destination: "/studio/utility-labs",
        permanent: true,
      },
      {
        source: "/studio/labs/:path*",
        destination: "/studio/utility-labs/:path*",
        permanent: true,
      },
      {
        source: "/labs/:path*",
        destination: "/studio/utility-labs/:path*",
        permanent: true,
      },
      {
        source: "/utility-labs/:path*",
        destination: "/studio/utility-labs/:path*",
        permanent: true,
      },
    ];
  },
  webpack: (config, { dev, isServer }) => {
    config.resolve.alias["@"] = path.resolve(__dirname);
    config.resolve.alias.canvas = false;

    if (isServer) {
      if (Array.isArray(config.externals)) {
        config.externals.push("canvas");
      } else if (config.externals) {
        config.externals = [config.externals, "canvas"];
      } else {
        config.externals = ["canvas"];
      }
    }

    if (dev) {
      config.cache = false;
    }
    return config;
  },
};

export default nextConfig;
