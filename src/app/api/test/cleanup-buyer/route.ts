import { eq } from "drizzle-orm";
import { db } from "@/db";
import { ensureDbSchema } from "@/db/ensure";
import { buyers } from "@/db/schema";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (process.env.NODE_ENV === "production") {
    return new Response("Not found", { status: 404 });
  }

  await ensureDbSchema();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (!email) return Response.json({ ok: false, error: "missing_email" });

  await db.delete(buyers).where(eq(buyers.email, email));
  return Response.json({ ok: true });
}
