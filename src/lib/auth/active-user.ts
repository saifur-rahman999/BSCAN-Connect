import "server-only";

import type { PrismaClient } from "@/generated/prisma/client";
import type { AppRole } from "@/lib/auth/permissions";
import { db } from "@/lib/db";

export type CurrentUser = {
  id: string;
  email: string;
  displayName: string;
  role: Exclude<AppRole, "GUEST">;
  status: "ACTIVE";
};

export async function loadActiveUserById(
  userId: string,
  prisma: PrismaClient = db,
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      displayName: true,
      role: true,
      status: true,
    },
  });

  if (!user || user.status !== "ACTIVE") {
    return null;
  }

  return {
    ...user,
    status: "ACTIVE" as const,
  } satisfies CurrentUser;
}
