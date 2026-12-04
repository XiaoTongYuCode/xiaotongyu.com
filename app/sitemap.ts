import type { MetadataRoute } from "next";

import { SITE_URL } from "./_seo/site";
import { SITE_PATHS, localizedPath } from "./_i18n/routing";

const WORK_UPDATED = new Date("2026-12-03T00:00:00+08:00");
const ABOUT_UPDATED = new Date("2026-11-10T00:00:00+08:00");

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = SITE_PATHS.flatMap((path) => {
    const languages = {
      "en-US": `${SITE_URL}${path}`,
      "zh-CN": `${SITE_URL}${localizedPath(path, "zh-CN")}`,
      "x-default": `${SITE_URL}${path}`,
    };
    return (["en-US", "zh-CN"] as const).map((locale) => ({
      url: `${SITE_URL}${localizedPath(path, locale)}`,
      lastModified: path === "/about" ? ABOUT_UPDATED : WORK_UPDATED,
      changeFrequency: "monthly" as const,
      priority: path === "/" ? 1 : path === "/work" ? 0.8 : 0.7,
      alternates: { languages },
    }));
  });
  const help = ["privacy", "support", "terms"].flatMap((name) => {
    const base = `${SITE_URL}/pawshift/${name}`;
    const languages = {
      "zh-CN": `${base}.html`,
      "en-US": `${base}-en.html`,
      "x-default": `${base}.html`,
    };
    return [languages["zh-CN"], languages["en-US"]].map((url) => ({
      url,
      alternates: { languages },
    }));
  });
  return [...pages, { url: `${SITE_URL}/pawshift` }, ...help];
}
