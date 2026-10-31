import type { MetadataRoute } from "next";
import { getCategories, getProducts } from "@/lib/api";
import { SITE_URL } from "@/lib/constants";
import { SHOP_PAGE_SIZE } from "@/lib/shop";

// Rebuilt at most hourly; product URLs come from the API.
export const revalidate = 3600;
const MAX_PAGES = 200; // 4,800 products; split into multiple sitemaps beyond that

async function allProducts() {
  const first = await getProducts();
  const pages = Math.min(Math.ceil(first.count / SHOP_PAGE_SIZE), MAX_PAGES);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) => getProducts({ page: i + 2 }).then((r) => r.results))
  );
  return [first.results, ...rest].flat();
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = ["", "/shop", "/flash-sales", "/about", "/contact", "/terms", "/privacy"].map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: path === "" || path === "/shop" ? "daily" : "monthly",
    priority: path === "" ? 1 : 0.5,
  }));
  try {
    const [products, { results: categories }] = await Promise.all([allProducts(), getCategories()]);
    return [
      ...pages,
      ...categories.map((c) => ({ url: `${SITE_URL}/shop?category=${c.slug}`, changeFrequency: "daily" as const, priority: 0.7 })),
      ...products.map((p) => ({ url: `${SITE_URL}/products/${p.slug}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ];
  } catch {
    return pages; // API unreachable (e.g. at build time): static pages only, refreshed later
  }
}
