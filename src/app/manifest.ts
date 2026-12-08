import type { MetadataRoute } from "next";
import { SITE } from "@/lib/env";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE.name,
    short_name: "Nagarkot",
    description: SITE.description,
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#d1202b",
    lang: "ne",
    icons: [{ src: "/logo.png", sizes: "512x512", type: "image/png" }],
  };
}
