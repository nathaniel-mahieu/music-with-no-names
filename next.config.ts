import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";
const githubPagesBasePath = "/music-with-no-names";

const nextConfig: NextConfig = {
  output: isGitHubPages ? "export" : undefined,
  // Vinext prerenders from /. Page links stay relative so the exported
  // home and Sound Finder pages can also run under the project prefix.
  basePath: "",
  assetPrefix: isGitHubPages ? githubPagesBasePath : "",
  trailingSlash: isGitHubPages,
  images: { unoptimized: true },
};

export default nextConfig;
