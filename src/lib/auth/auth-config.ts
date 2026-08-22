import type { PrismaClient } from "@/generated/prisma/client";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { z } from "zod";

import {
  GENERIC_INVALID_CREDENTIALS_MESSAGE,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PRIVACY_NOTICE_VERSION,
  SESSION_EXPIRES_IN_SECONDS,
  SESSION_UPDATE_AGE_SECONDS,
} from "@/lib/auth/constants";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  registrationRequestSchema,
  signInRequestSchema,
} from "@/lib/auth/validation";

const ACTIVE_STATUS = "ACTIVE";

type CreateBscanAuthOptions = {
  prisma: PrismaClient;
  secret: string;
  baseURL: string;
  isProduction: boolean;
  enableRateLimit?: boolean;
  now?: () => Date;
};

function invalidCredentialsError() {
  return new APIError("UNAUTHORIZED", {
    code: "INVALID_EMAIL_OR_PASSWORD",
    message: GENERIC_INVALID_CREDENTIALS_MESSAGE,
  });
}

function replaceParsedBody(
  currentBody: unknown,
  allowedBody: Record<string, unknown>,
) {
  if (!currentBody || typeof currentBody !== "object" || Array.isArray(currentBody)) {
    return allowedBody;
  }

  const mutableBody = currentBody as Record<string, unknown>;
  for (const key of Object.keys(mutableBody)) {
    delete mutableBody[key];
  }
  Object.assign(mutableBody, allowedBody);
  return mutableBody;
}

export function createBscanAuth({
  prisma,
  secret,
  baseURL,
  isProduction,
  enableRateLimit = true,
  now = () => new Date(),
}: CreateBscanAuthOptions) {
  async function assertActiveUser(userId: string | undefined) {
    if (!userId) {
      throw invalidCredentialsError();
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { status: true },
    });

    if (!user || user.status !== ACTIVE_STATUS) {
      throw invalidCredentialsError();
    }
  }

  return betterAuth({
    appName: "B-SCAN Connect",
    baseURL,
    secret,
    database: prismaAdapter(prisma, { provider: "sqlite", transaction: true }),
    trustedOrigins: [baseURL],
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      autoSignIn: false,
      password: {
        hash: hashPassword,
        verify: verifyPassword,
      },
      customSyntheticUser: ({ coreFields, additionalFields, id }) => ({
        ...coreFields,
        ...additionalFields,
        id,
      }),
    },
    user: {
      fields: {
        name: "displayName",
      },
      additionalFields: {
        role: {
          type: [
            "PWD_USER",
            "BSCAN_ADMIN",
            "REFERRAL_OFFICER",
            "ORGANIZATION_REPRESENTATIVE",
          ],
          required: false,
          defaultValue: "PWD_USER",
          input: false,
          returned: false,
        },
        status: {
          type: ["ACTIVE", "SUSPENDED", "DEACTIVATED"],
          required: false,
          defaultValue: "ACTIVE",
          input: false,
          returned: false,
        },
        privacyNoticeAcknowledged: {
          type: "boolean",
          required: true,
          input: true,
          returned: false,
          validator: { input: z.literal(true) },
        },
        privacyNoticeAcknowledgedAt: {
          type: "date",
          required: false,
          input: false,
          returned: false,
        },
        privacyNoticeVersion: {
          type: "string",
          required: false,
          input: false,
          returned: false,
        },
      },
    },
    session: {
      expiresIn: SESSION_EXPIRES_IN_SECONDS,
      updateAge: SESSION_UPDATE_AGE_SECONDS,
      cookieCache: { enabled: false },
    },
    rateLimit: {
      enabled: enableRateLimit,
      storage: "memory",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 60, max: 3 },
      },
    },
    advanced: {
      useSecureCookies: isProduction,
      disableCSRFCheck: false,
      disableOriginCheck: false,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isProduction,
      },
    },
    logger: { disabled: true },
    telemetry: { enabled: false },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-up/email") {
          const parsed = registrationRequestSchema.safeParse(ctx.body);
          if (!parsed.success) {
            throw new APIError("BAD_REQUEST", {
              code: "INVALID_REGISTRATION",
              message: "Registration details are invalid.",
            });
          }

          return {
            context: {
              ...ctx,
              body: replaceParsedBody(ctx.body, {
                name: parsed.data.name,
                email: parsed.data.email,
                password: parsed.data.password,
                privacyNoticeAcknowledged: true,
              }),
            },
          };
        }

        if (ctx.path === "/sign-in/email") {
          const parsed = signInRequestSchema.safeParse(ctx.body);
          if (!parsed.success) {
            throw invalidCredentialsError();
          }

          return {
            context: {
              ...ctx,
              body: replaceParsedBody(ctx.body, {
                email: parsed.data.email,
                password: parsed.data.password,
              }),
            },
          };
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-in/email" && ctx.context.newSession) {
          return ctx.json({ success: true });
        }
      }),
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (user.privacyNoticeAcknowledged !== true) {
              throw new APIError("BAD_REQUEST", {
                code: "PRIVACY_NOTICE_REQUIRED",
                message: "The privacy notice must be acknowledged.",
              });
            }

            return {
              data: {
                ...user,
                role: "PWD_USER",
                status: ACTIVE_STATUS,
                privacyNoticeAcknowledged: true,
                privacyNoticeAcknowledgedAt: now(),
                privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
              },
            };
          },
        },
        update: {
          before: async (user) => {
            if (
              Object.hasOwn(user, "privacyNoticeAcknowledged") ||
              Object.hasOwn(user, "privacyNoticeAcknowledgedAt") ||
              Object.hasOwn(user, "privacyNoticeVersion")
            ) {
              throw new APIError("BAD_REQUEST", {
                code: "PRIVACY_NOTICE_UPDATE_NOT_ALLOWED",
                message: "This account field cannot be changed here.",
              });
            }

            return { data: user };
          },
        },
      },
      session: {
        create: {
          before: async (session) => {
            await assertActiveUser(session.userId);
            return { data: session };
          },
        },
        update: {
          before: async (session, context) => {
            const currentSession = context?.context.session;
            const userId =
              session.userId ??
              currentSession?.session.userId ??
              currentSession?.user.id;
            await assertActiveUser(userId);
            return { data: session };
          },
        },
      },
    },
  });
}
