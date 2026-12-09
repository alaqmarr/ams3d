import crypto from "crypto";
import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";
import { hashPassword } from "@/lib/crypto";

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(128),
  role: z.enum(["super_admin", "admin"]).default("admin"),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const db = getDb();
  const list = db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(asc(users.createdAt))
    .all();

  return NextResponse.json({ users: list });
}

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Check user name, valid email, and password (min 8 chars)." },
      { status: 400 }
    );
  }

  const db = getDb();
  const emailNorm = parsed.data.email.toLowerCase();
  const existing = db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, emailNorm))
    .get();

  if (existing) {
    return NextResponse.json(
      { error: "An admin with that email already exists." },
      { status: 409 }
    );
  }

  const id = crypto.randomUUID();
  const now = new Date();
  db.insert(users)
    .values({
      id,
      name: parsed.data.name,
      email: emailNorm,
      passwordHash: hashPassword(parsed.data.password),
      role: parsed.data.role,
      createdAt: now,
    })
    .run();

  return NextResponse.json(
    {
      user: {
        id,
        name: parsed.data.name,
        email: emailNorm,
        role: parsed.data.role,
        createdAt: now,
      },
    },
    { status: 201 }
  );
}
