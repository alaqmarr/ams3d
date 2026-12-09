import { NextResponse } from "next/server";
import { z } from "zod";
import { validatePincode } from "@/lib/pincode";

const schema = z.object({
  pincode: z.string().trim().min(4).max(12),
  subtotalPaise: z.number().int().min(0).optional(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const pincode = searchParams.get("pincode") || "";
  const subtotalPaise = Number(searchParams.get("subtotalPaise") || "0");
  const result = await validatePincode({ pincode, subtotalPaise });
  return NextResponse.json(result);
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid postal PIN code." },
      { status: 400 }
    );
  }
  const result = await validatePincode(parsed.data);
  return NextResponse.json(result);
}
