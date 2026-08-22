import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";
import { createPrismaClient } from "@/lib/prisma-client";

let temporaryDirectory: string | null = null;

export async function setupIsolatedDatabase() {
  temporaryDirectory = await mkdtemp(path.join(tmpdir(), "bscan-profile-isolated-"));
  const databasePath = path.join(temporaryDirectory, "profile.test.db");
  const databaseUrl = `file:${databasePath.replaceAll("\\", "/")}`;
  
  const sqlite = new Database(databasePath);
  const migrationsRoot = path.resolve("prisma/migrations");
  const directories = (await readdir(migrationsRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  try {
    for (const directory of directories) {
      const sql = await readFile(
        path.join(migrationsRoot, directory, "migration.sql"),
        "utf8",
      );
      sqlite.exec(sql);
    }
  } finally {
    sqlite.close();
  }
  
  const prisma = createPrismaClient(databaseUrl);
  return { prisma, databaseUrl };
}

export async function teardownIsolatedDatabase(prisma: PrismaClient) {
  await prisma.$disconnect();
  if (temporaryDirectory) {
    await rm(temporaryDirectory, { recursive: true, force: true });
    temporaryDirectory = null;
  }
}
