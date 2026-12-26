import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DAYFLOW — Plan. Organize. Achieve.",
    short_name: "DAYFLOW",
    description:
      "Manage tasks, projects, studies, notes, deadlines, goals, and habits in one calm personal workspace.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#0e0e0f",
    theme_color: "#0e0e0f",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
