import type { NextConfig } from "next";

// STATIC_EXPORT=1 builds plain HTML/JS files for GitHub Pages, served at
// https://thamaleed.github.io/shore-critter-trail/ (see "npm run export").
const staticExport = process.env.STATIC_EXPORT === "1";
const BASE = staticExport ? "/shore-critter-trail" : "";

// Tailwind runs through Turbopack (dev and build)
const turbopack: NextConfig["turbopack"] = {
  rules: {
    "*.css": {
      loaders: ["@tailwindcss/turbopack"],
      as: "*.css",
    },
  },
};

const nextConfig: NextConfig = staticExport
  ? {
      output: "export",
      basePath: BASE,
      trailingSlash: true, // /map/ -> map/index.html, which GitHub Pages can serve
      images: { unoptimized: true },
      turbopack,
      env: { NEXT_PUBLIC_BASE_PATH: BASE },
    }
  : {
      cacheComponents: true,
      partialPrefetching: true,
      turbopack,
      env: { NEXT_PUBLIC_BASE_PATH: BASE },
    };

export default nextConfig;
