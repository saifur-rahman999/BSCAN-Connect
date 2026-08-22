import "server-only";

import { createBscanAuth } from "@/lib/auth/auth-config";
import { readAuthEnvironment } from "@/lib/auth/environment";
import { db } from "@/lib/db";

const environment = readAuthEnvironment();

export const auth = createBscanAuth({
  prisma: db,
  secret: environment.secret,
  baseURL: environment.baseURL,
  isProduction: process.env.NODE_ENV === "production",
  enableRateLimit: process.env.NODE_ENV !== "test",
});
