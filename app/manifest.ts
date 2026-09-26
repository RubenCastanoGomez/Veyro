import type { MetadataRoute } from "next";

import {
  brandColors,
  productDescription,
  productName
} from "@/config/branding";

export default function manifest(): MetadataRoute.Manifest {
  return {
    background_color: brandColors.warmWhite,
    description: productDescription,
    display: "standalone",
    icons: [
      {
        sizes: "192x192",
        src: "/icons/pwa-icon-192x192.png",
        type: "image/png"
      },
      {
        sizes: "512x512",
        src: "/icons/pwa-icon-512x512.png",
        type: "image/png"
      },
      {
        purpose: "maskable",
        sizes: "512x512",
        src: "/icons/pwa-maskable-512x512.png",
        type: "image/png"
      }
    ],
    name: productName,
    short_name: productName,
    start_url: "/",
    theme_color: brandColors.navy
  };
}
