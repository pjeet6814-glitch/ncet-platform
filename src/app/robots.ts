import type { MetadataRoute } from "next";
import { getAppOrigin } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const origin = getAppOrigin();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/about", "/mock-tests", "/contact"],
        disallow: ["/admin", "/dashboard", "/exam", "/results", "/api"],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  };
}

