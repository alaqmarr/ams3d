import { NextResponse } from "next/server";
import { getActiveProducts } from "@/lib/catalog";
import { getSiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

function csvCell(value: string): string {
  const clean = value.replace(/\r?\n/g, " ").trim();
  if (clean.includes(",") || clean.includes('"')) {
    return `"${clean.replace(/"/g, '""')}"`;
  }
  return clean;
}

export async function GET() {
  const [config, products] = await Promise.all([
    getSiteConfig(),
    getActiveProducts(),
  ]);

  const baseUrl = (config.seo.siteUrl || "https://ams4printing.com").replace(
    /\/+$/,
    ""
  );
  const currency = config.brand.currencyCode || "INR";

  const header = [
    "id",
    "title",
    "description",
    "availability",
    "condition",
    "price",
    "link",
    "image_link",
    "brand",
    "google_product_category",
    "custom_label_0",
  ].join(",");

  const rows = products.map((p) => {
    const id = p.sku || p.id;
    const price = `${(p.basePricePaise / 100).toFixed(2)} ${currency}`;
    const link = `${baseUrl}/products/${p.slug}`;
    const rawImg = p.images[0]?.url || "/brand/ams3d-logo-light.jpg";
    const imageLink = rawImg.startsWith("http")
      ? rawImg
      : `${baseUrl}${rawImg.startsWith("/") ? "" : "/"}${rawImg}`;

    return [
      csvCell(id),
      csvCell(p.name),
      csvCell(p.shortDescription || p.description || p.name),
      "in stock",
      "new",
      price,
      csvCell(link),
      csvCell(imageLink),
      csvCell(config.brand.businessName),
      csvCell("Home & Garden > Decor"),
      csvCell(p.isCultural ? "Cultural" : p.categoryName),
    ].join(",");
  });

  const csv = [header, ...rows].join("\n");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'inline; filename="ams3d-meta-catalog.csv"',
      "Cache-Control": "public, max-age=300",
    },
  });
}
