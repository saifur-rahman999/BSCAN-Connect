import "dotenv/config";

import { normalizeEmail } from "../src/lib/auth/email";
import { createPrismaClient } from "../src/lib/prisma-client";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required.");
  }

  const prisma = createPrismaClient(databaseUrl);

  try {
    const users = await prisma.user.findMany({
      select: { id: true, email: true },
      orderBy: { id: "asc" },
    });
    const idsByCanonicalEmail = new Map<string, string[]>();

    for (const user of users) {
      const canonicalEmail = normalizeEmail(user.email);
      const ids = idsByCanonicalEmail.get(canonicalEmail) ?? [];
      ids.push(user.id);
      idsByCanonicalEmail.set(canonicalEmail, ids);
    }

    const collisions = [...idsByCanonicalEmail.values()].filter((ids) => ids.length > 1);
    if (collisions.length > 0) {
      const affectedUsers = collisions.reduce((total, ids) => total + ids.length, 0);
      console.error(
        `Normalized email collision check failed: ${collisions.length} collision group(s) affect ${affectedUsers} user record(s). No email addresses were printed.`,
      );
      process.exitCode = 1;
      return;
    }

    console.log(
      `Normalized email collision check passed for ${users.length} user record(s).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(() => {
  console.error(
    "Normalized email collision check could not be completed. No database changes were made.",
  );
  process.exitCode = 1;
});
