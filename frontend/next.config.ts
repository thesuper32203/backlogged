import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // Old ticket routes were renamed to challenges (2026-05-30). Catch any
    // stale browser tabs, bookmarks, or cached HTML and forward them.
    return [
      { source: "/tickets", destination: "/challenges", permanent: true },
      { source: "/tickets/:id", destination: "/challenges/:id", permanent: true },
      { source: "/app/tickets", destination: "/app/challenges", permanent: true },
      { source: "/app/tickets/:id", destination: "/app/challenges/:id", permanent: true },
      { source: "/app/tickets/:id/code", destination: "/app/challenges/:id/code", permanent: true },
    ];
  },
};

export default nextConfig;
