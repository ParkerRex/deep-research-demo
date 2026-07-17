import { eq } from "drizzle-orm";
import { isAuthorizedSyntheticTestRequest } from "@/config/env";
import { db } from "@/db";
import { ensureDbSchema } from "@/db/ensure";
import { buyers } from "@/db/schema";
import {
  type Actor,
  AuthenticationRequiredError,
  InsufficientRoleError,
  requireActor,
} from "@/lib/security/auth";
import {
  ResourceNotFoundError,
  requireBuyerAccess,
} from "@/lib/security/authorization";
import { isReservedEmail } from "@/lib/synthetic-data";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!isAuthorizedSyntheticTestRequest(req)) {
    return new Response("Not found", { status: 404 });
  }

  let actor: Actor;
  try {
    actor = await requireActor("admin");
  } catch (error) {
    if (
      error instanceof AuthenticationRequiredError ||
      error instanceof InsufficientRoleError
    ) {
      return new Response("Not found", { status: 404 });
    }
    throw error;
  }
  await ensureDbSchema();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const buyerId = typeof body.buyerId === "string" ? body.buyerId.trim() : "";
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      buyerId,
    )
  ) {
    return new Response("Not found", { status: 404 });
  }

  try {
    await requireBuyerAccess({ actor, buyerId, permission: "mutate" });
  } catch (error) {
    if (error instanceof ResourceNotFoundError) {
      return new Response("Not found", { status: 404 });
    }
    throw error;
  }

  const buyer = await db.query.buyers.findFirst({
    columns: { email: true },
    where: eq(buyers.id, buyerId),
  });

  if (!buyer || !isReservedEmail(buyer.email)) {
    return new Response("Not found", { status: 404 });
  }

  await db.delete(buyers).where(eq(buyers.id, buyerId));
  return Response.json({ ok: true });
}
