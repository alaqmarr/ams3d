import { NextResponse } from "next/server";
import { getCartoApiKey } from "@/lib/maps";

const SUBDOMAINS = ["a", "b", "c", "d"] as const;

export async function GET(
  req: Request,
  context: { params: Promise<{ z: string; x: string; y: string }> }
) {
  const { z: zRaw, x: xRaw, y: yRaw } = await context.params;
  const z = Number.parseInt(zRaw, 10);
  const x = Number.parseInt(xRaw, 10);
  const y = Number.parseInt(yRaw, 10);

  if (
    !Number.isFinite(z) ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    z < 0 ||
    z > 20 ||
    x < 0 ||
    y < 0
  ) {
    return NextResponse.json({ error: "Invalid tile coordinates" }, { status: 400 });
  }

  const { searchParams } = new URL(req.url);
  const rParam = searchParams.get("r") === "@2x" ? "@2x" : "";
  const sub = SUBDOMAINS[Math.abs(x + y) % SUBDOMAINS.length];
  const key = await getCartoApiKey();

  const upstreamUrl = key
    ? `https://${sub}.basemaps.cartocdn.com/rastertiles/voyager/${z}/${x}/${y}${rParam}.png?key=${encodeURIComponent(
        key
      )}`
    : `https://${sub}.basemaps.cartocdn.com/rastertiles/voyager/${z}/${x}/${y}${rParam}.png`;

  try {
    const upstream = await fetch(upstreamUrl, {
      headers: {
        "User-Agent": "AMS3DPrinting/1.0 (RapidShift Labs)",
      },
    });
    if (!upstream.ok) {
      return NextResponse.json(
        { error: "Tile unavailable" },
        { status: upstream.status }
      );
    }

    const buffer = await upstream.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "image/png",
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return NextResponse.json({ error: "Tile proxy error" }, { status: 502 });
  }
}
