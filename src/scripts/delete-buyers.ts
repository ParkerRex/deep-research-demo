import { eq } from "drizzle-orm";
import { readAppConfig } from "../config/env";
import { db } from "../db";
import { buyers } from "../db/schema";

const buyerIdArgument = process.argv.find((argument) =>
  argument.startsWith("--buyer-id="),
);
const confirmationArgument = process.argv.find((argument) =>
  argument.startsWith("--confirm-delete="),
);
const buyerId = buyerIdArgument?.slice("--buyer-id=".length) ?? "";
const confirmation =
  confirmationArgument?.slice("--confirm-delete=".length) ?? "";

async function main() {
  const config = readAppConfig();
  if (!config.destructiveMaintenanceEnabled) {
    throw new Error(
      "Deletion is disabled. Set DESTRUCTIVE_MAINTENANCE_ENABLED=true for this invocation.",
    );
  }

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      buyerId,
    ) ||
    confirmation !== buyerId
  ) {
    throw new Error(
      "Pass --buyer-id=<uuid> and --confirm-delete=<the-same-uuid> to delete one buyer.",
    );
  }

  const deleted = await db
    .delete(buyers)
    .where(eq(buyers.id, buyerId))
    .returning({ id: buyers.id });

  console.log(deleted.length === 0 ? "No matching buyer." : "Buyer deleted.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Deletion failed.");
  process.exitCode = 1;
});
