import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";
import { hashPassword } from "@/lib/crypto";

const patchUserSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  role: z.enum(["super_admin", "admin"]).optional(),
  password: z.string().min(8).max(128).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid fields" }, { status: 400 });
  }

  const db = getDb();
  const existing = db.select().from(users).where(eq(users.id, id)).get();
  if (!existing) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  db.update(users)
    .set({
      name: parsed.data.name ?? existing.name,
      role: parsed.data.role ?? existing.role,
      passwordHash: parsed.data.password
        ? hashPassword(parsed.data.password)
        : existing.passwordHash,
    })
    .where(eq(users.id, id))
    .run();

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error, session } = await requireAdminApi();
  if (error) return error;

  const { id } = await context.params;
  if (session?.user?.id === id) {
    return NextResponse.json(
      { error: "You cannot delete your own active admin account." },
      { status: 400 }
    );
  }

  const db = getDb();
  const allUsers = db.select({ id: users.id }).from(users).all();
  if (allUsers.length <= 1) {
    return NextResponse.json(
      { error: "At least one admin account must remain." },
      { status: 400 }
    );
  }

  db.delete(users).where(eq(users.id, id)).run();
  return NextResponse.json({ ok: true });
}
