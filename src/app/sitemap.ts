import type { MetadataRoute } from "next";
import { getAppOrigin } from "@/lib/env";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getAppOrigin();
  const routes = ["/", "/about", "/mock-tests", "/contact", "/login", "/register"];

  return routes.map((route) => ({
    url: `${origin}${route}`,
    changeFrequency: route === "/mock-tests" ? "daily" : "weekly",
    priority: route === "/" ? 1.0 : 0.7,
  }));
}

