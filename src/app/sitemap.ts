import type { MetadataRoute } from "next";
import { ALL_WORDS } from "@/lib/data/content";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const now = new Date();
  const staticPages = [
    "",
    "/pricing",
    "/library",
    "/practice",
    "/contact",
    "/privacy",
    "/terms",
    "/login",
    "/signup",
  ].map((p) => ({
    url: `${base}${p}`,
    lastModified: now,
    changeFrequency: p === "" ? ("weekly" as const) : ("monthly" as const),
    priority: p === "" ? 1 : p === "/library" ? 0.9 : 0.6,
  }));
  const words = ALL_WORDS.slice(0, 600).map((w) => ({
    url: `${base}/library/${w.id}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));
  return [...staticPages, ...words];
}
