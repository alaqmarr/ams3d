import { NextResponse } from "next/server";
import { cacheGet, cacheSet, rateLimitCheck } from "@/lib/redis";

export async function GET(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rate = await rateLimitCheck(`geo-rev:${ip}`, 45, 60);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit reached for map reverse lookup." },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(req.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
  }

  const key = `geo:rev:${lat.toFixed(4)}:${lng.toFixed(4)}`;
  const cached = await cacheGet<{
    displayName: string;
    addressLine: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
  }>(key);

  if (cached) {
    return NextResponse.json(cached);
  }

  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("lat", String(lat));
    url.searchParams.set("lon", String(lng));
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("addressdetails", "1");

    const res = await fetch(url.toString(), {
      headers: {
        "User-Agent": "AMS3DPrinting/1.0 (RapidShift Labs Storefront)",
        Accept: "application/json",
      },
    });
    if (!res.ok) {
      return NextResponse.json({
        displayName: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        addressLine: "",
        city: "",
        state: "",
        pincode: "",
        country: "India",
      });
    }

    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        house_number?: string;
        road?: string;
        suburb?: string;
        neighbourhood?: string;
        city?: string;
        town?: string;
        village?: string;
        state_district?: string;
        state?: string;
        postcode?: string;
        country?: string;
      };
    };

    const addr = data.address || {};
    const addressLine = [
      addr.house_number,
      addr.road,
      addr.neighbourhood || addr.suburb,
    ]
      .filter(Boolean)
      .join(", ");

    const payload = {
      displayName: data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      addressLine,
      city:
        addr.city || addr.town || addr.village || addr.state_district || "",
      state: addr.state || "",
      pincode: (addr.postcode || "").replace(/\s+/g, ""),
      country: addr.country || "India",
    };

    await cacheSet(key, payload, 3600);
    return NextResponse.json(payload);
  } catch {
    return NextResponse.json({
      displayName: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      addressLine: "",
      city: "",
      state: "",
      pincode: "",
      country: "India",
    });
  }
}
