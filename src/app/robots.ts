import type { MetadataRoute } from "next";

const BASE_URL = (
  process.env.NEXT_PUBLIC_APP_URL || "https://dayflow.cc.cd"
).replace(/\/+$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/about", "/contact", "/privacy", "/terms", "/login", "/signup"],
        disallow: [
          "/api/",
          "/dashboard",
          "/inbox",
          "/tasks",
          "/calendar",
          "/projects",
          "/studies",
          "/notes",
          "/workspace",
          "/analytics",
          "/goals",
          "/settings",
          "/profile",
          "/trash",
        ],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
