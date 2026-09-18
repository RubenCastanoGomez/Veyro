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
    name: productName,
    short_name: productName,
    start_url: "/",
    theme_color: brandColors.navy
  };
}
