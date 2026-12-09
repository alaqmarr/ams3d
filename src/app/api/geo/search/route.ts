import { NextResponse } from "next/server";
import { cacheGet, cacheSet, rateLimitCheck } from "@/lib/redis";

export async function GET(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rate = await rateLimitCheck(`geo-search:${ip}`, 30, 60);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many location searches. Please wait a moment." },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  if (q.length < 3) {
    return NextResponse.json({ results: [] });
  }

  const cacheKey = `geo:search:${q.toLowerCase()}`;
  const cached = await cacheGet<
    Array<{
      displayName: string;
      lat: number;
      lng: number;
      city: string;
      state: string;
      pincode: string;
    }>
  >(cacheKey);
  if (cached) {
    return NextResponse.json({ results: cached });
  }

  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("q", q);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("limit", "5");

    const res = await fetch(url.toString(), {
      headers: {
        "User-Agent": "AMS3DPrinting/1.0 (RapidShift Labs Storefront)",
        Accept: "application/json",
      },
    });
    if (!res.ok) {
      return NextResponse.json({ results: [] });
    }

    const raw = (await res.json()) as Array<{
      display_name: string;
      lat: string;
      lon: string;
      address?: {
        city?: string;
        town?: string;
        village?: string;
        state_district?: string;
        state?: string;
        postcode?: string;
      };
    }>;

    const results = raw.map((item) => ({
      displayName: item.display_name,
      lat: Number(item.lat),
      lng: Number(item.lon),
      city:
        item.address?.city ||
        item.address?.town ||
        item.address?.village ||
        item.address?.state_district ||
        "",
      state: item.address?.state || "",
      pincode: item.address?.postcode || "",
    }));

    await cacheSet(cacheKey, results, 3600);
    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ results: [] });
  }
}
