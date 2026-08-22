import "server-only";

const AUTH_BASE_PATH = "/api/auth";

const ALLOWED_AUTH_ENDPOINTS = new Map<string, ReadonlySet<string>>([
  ["/sign-up/email", new Set(["POST"])],
  ["/sign-in/email", new Set(["POST"])],
  ["/sign-out", new Set(["POST"])],
]);

type AuthHandler = (request: Request) => Promise<Response>;

function endpointPath(request: Request) {
  const pathname = new URL(request.url).pathname;
  if (!pathname.startsWith(`${AUTH_BASE_PATH}/`)) {
    return null;
  }

  return pathname.slice(AUTH_BASE_PATH.length);
}

export function createRestrictedAuthHandler(authHandler: AuthHandler) {
  return async function restrictedAuthHandler(request: Request) {
    const path = endpointPath(request);
    const methods = path ? ALLOWED_AUTH_ENDPOINTS.get(path) : undefined;

    if (!methods) {
      return new Response("Not Found", {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    }

    if (!methods.has(request.method.toUpperCase())) {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: {
          Allow: [...methods].join(", "),
          "Cache-Control": "no-store",
        },
      });
    }

    return authHandler(request);
  };
}

