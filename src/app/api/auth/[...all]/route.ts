import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth/auth";
import { createRestrictedAuthHandler } from "@/lib/auth/auth-route";

const betterAuthHandlers = toNextJsHandler(auth);
const restrictedHandler = createRestrictedAuthHandler(betterAuthHandlers.POST);

export const GET = restrictedHandler;
export const POST = restrictedHandler;
