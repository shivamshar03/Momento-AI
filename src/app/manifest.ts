import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Memento AI",
    short_name: "Memento",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#7655dc",
    icons: [192, 512].map((size) => ({
      src: "/app-" + size + ".png",
      sizes: size + "x" + size,
      type: "image/png",
      purpose: "any",
    })),
  };
}
