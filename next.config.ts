import type { NextConfig } from "next";

// STATIC_EXPORT=1 builds plain HTML/JS files for GitHub Pages, served at
// https://thamaleed.github.io/shore-critter-trail/app/ (see "npm run export").
const staticExport = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = staticExport
  ? {
      output: "export",
      basePath: "/shore-critter-trail/app",
      trailingSlash: true, // /map/ -> map/index.html, which GitHub Pages can serve
      images: { unoptimized: true },
    }
  : {
      cacheComponents: true,
      partialPrefetching: true,
      turbopack: {
        rules: {
          "*.css": {
            loaders: ["@tailwindcss/turbopack"],
            as: "*.css",
          },
        },
      },
    };

export default nextConfig;
