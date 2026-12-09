import { NextResponse } from "next/server";
import { getActiveProducts } from "@/lib/catalog";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") || undefined;
  const featured = searchParams.get("featured") === "true";

  const items = await getActiveProducts({
    categorySlug: category,
    featuredOnly: featured,
  });

  return NextResponse.json({ products: items });
}
