import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth-guard";
import { syncProductsToMetaCatalog } from "@/lib/meta";

export async function POST() {
  const { error } = await requireAdminApi();
  if (error) return error;

  try {
    const result = await syncProductsToMetaCatalog();
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Meta Commerce Catalog sync failed.",
      },
      { status: 400 }
    );
  }
}
