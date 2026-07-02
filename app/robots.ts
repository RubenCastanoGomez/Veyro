import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      allow: ["/", "/login", "/privacy", "/terms"],
      disallow: ["/client", "/coordinator", "/driver"],
      userAgent: "*"
    },
    sitemap: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/sitemap.xml`
  };
}
