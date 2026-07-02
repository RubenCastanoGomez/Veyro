import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  return [
    {
      changeFrequency: "weekly",
      priority: 1,
      url: `${baseUrl}/`
    },
    {
      changeFrequency: "monthly",
      priority: 0.4,
      url: `${baseUrl}/privacy`
    },
    {
      changeFrequency: "monthly",
      priority: 0.4,
      url: `${baseUrl}/terms`
    }
  ];
}
