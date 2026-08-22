import { z } from "zod";

const PLACEHOLDER_MARKERS = ["replace-with", "example-secret", "changeme"];

function isPlaceholder(value: string) {
  const normalized = value.toLowerCase();
  return PLACEHOLDER_MARKERS.some((marker) => normalized.includes(marker));
}

export function readAuthEnvironment(
  environment: Record<string, string | undefined> = process.env,
) {
  const secret = environment.BETTER_AUTH_SECRET;
  const baseURL = environment.BETTER_AUTH_URL;

  if (!secret || Buffer.byteLength(secret, "utf8") < 32 || isPlaceholder(secret)) {
    throw new Error(
      "BETTER_AUTH_SECRET must be set to at least 32 random bytes and must not be an example placeholder.",
    );
  }

  const parsedBaseURL = z.url().safeParse(baseURL);
  if (!parsedBaseURL.success) {
    throw new Error("BETTER_AUTH_URL must be set to the application origin.");
  }

  const url = new URL(parsedBaseURL.data);
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("BETTER_AUTH_URL must contain only the application origin.");
  }

  const isProduction = environment.NODE_ENV === "production";
  const isLoopbackHost = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const hasAllowedProtocol =
    url.protocol === "https:" ||
    (!isProduction && url.protocol === "http:" && isLoopbackHost);

  if (!hasAllowedProtocol) {
    throw new Error(
      "BETTER_AUTH_URL must use HTTPS, except for loopback HTTP during local development.",
    );
  }

  return {
    secret,
    baseURL: url.origin,
  };
}
