import "dotenv/config";

import { z } from "zod";

import {
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "../src/lib/auth/constants";
import { normalizeEmail } from "../src/lib/auth/email";
import { hashPassword } from "../src/lib/auth/password";
import { createPrismaClient } from "../src/lib/prisma-client";

const PLACEHOLDER_MARKERS = [
  "replace-with",
  "example.invalid",
  "example.com",
  "changeme",
];

function requiredDevelopmentValue(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is required to seed the development administrator.`);
  }

  const normalized = value.toLowerCase();
  if (PLACEHOLDER_MARKERS.some((marker) => normalized.includes(marker))) {
    throw new Error(`${name} must not use an example placeholder.`);
  }

  return value;
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("The development administrator seed cannot run in production.");
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl?.startsWith("file:") || databaseUrl.startsWith("file://")) {
    throw new Error(
      "The development administrator seed supports only a local SQLite file database.",
    );
  }

  const email = z
    .email("DEV_ADMIN_EMAIL must be a valid email address.")
    .parse(normalizeEmail(requiredDevelopmentValue("DEV_ADMIN_EMAIL")));
  const password = z
    .string()
    .min(
      PASSWORD_MIN_LENGTH,
      `DEV_ADMIN_PASSWORD must contain at least ${PASSWORD_MIN_LENGTH} characters.`,
    )
    .max(
      PASSWORD_MAX_LENGTH,
      `DEV_ADMIN_PASSWORD must contain at most ${PASSWORD_MAX_LENGTH} characters.`,
    )
    .parse(requiredDevelopmentValue("DEV_ADMIN_PASSWORD"));
  const displayName = z
    .string()
    .trim()
    .min(DISPLAY_NAME_MIN_LENGTH)
    .max(DISPLAY_NAME_MAX_LENGTH)
    .parse(requiredDevelopmentValue("DEV_ADMIN_NAME"));

  const prisma = createPrismaClient(databaseUrl);

  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { role: true },
    });

    if (existing) {
      if (existing.role !== "BSCAN_ADMIN") {
        throw new Error(
          "The development administrator email already belongs to a non-administrator account. No account was changed.",
        );
      }

      console.log("Development administrator already exists; no changes were made.");
      return;
    }

    const passwordHash = await hashPassword(password);

    await prisma.$transaction(async (transaction) => {
      const user = await transaction.user.create({
        data: {
          email,
          displayName,
          emailVerified: false,
          role: "BSCAN_ADMIN",
          status: "ACTIVE",
          privacyNoticeAcknowledged: false,
          privacyNoticeAcknowledgedAt: null,
          privacyNoticeVersion: null,
        },
        select: { id: true },
      });

      await transaction.account.create({
        data: {
          accountId: user.id,
          providerId: "credential",
          issuer: "local:credential",
          userId: user.id,
          password: passwordHash,
        },
      });
    });

    console.log("Development administrator created.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(() => {
  console.error(
    "Development administrator seed failed. Review the documented environment requirements.",
  );
  process.exitCode = 1;
});
