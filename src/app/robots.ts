import type { MetadataRoute } from "next";

const BASE_URL = (
  process.env.NEXT_PUBLIC_APP_URL || "https://dayflow.cc.cd"
).replace(/\/+$/, "");

const PUBLIC_ALLOW = [
  "/",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
  "/login",
  "/signup",
  "/llms.txt",
];

const PRIVATE_DISALLOW = [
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
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
      {
        userAgent: [
          "Googlebot",
          "Bingbot",
          "OAI-SearchBot",
          "GPTBot",
          "PerplexityBot",
          "ClaudeBot",
          "Google-Extended",
        ],
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
    host: BASE_URL,
  };
}
