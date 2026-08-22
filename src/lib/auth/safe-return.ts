const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/;
const AUTH_LOOP_PATHS = new Set(["/register", "/sign-in"]);
const MAX_RETURN_TO_LENGTH = 2_048;
const MAX_DECODE_PASSES = 5;

function fullyDecodePathname(pathname: string) {
  let decoded = pathname;

  for (let pass = 0; pass < MAX_DECODE_PASSES; pass += 1) {
    const next = decodeURIComponent(decoded);
    if (next === decoded) {
      return decoded;
    }
    decoded = next;
  }

  if (decodeURIComponent(decoded) !== decoded) {
    throw new URIError("Return path is encoded too many times.");
  }

  return decoded;
}

function isAuthenticationPath(pathname: string) {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return [...AUTH_LOOP_PATHS].some(
    (authPath) => normalized === authPath || normalized.startsWith(`${authPath}/`),
  );
}

export function sanitizeReturnTo(
  value: string | null | undefined,
  fallback = "/profile",
) {
  if (
    !value ||
    value.length > MAX_RETURN_TO_LENGTH ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    CONTROL_CHARACTER_PATTERN.test(value)
  ) {
    return fallback;
  }

  let parsed: URL;
  let decodedPathname: string;

  try {
    parsed = new URL(value, "https://bscan-connect.invalid");
    decodedPathname = fullyDecodePathname(parsed.pathname);
  } catch {
    return fallback;
  }

  if (
    parsed.origin !== "https://bscan-connect.invalid" ||
    parsed.username ||
    parsed.password ||
    decodedPathname.startsWith("//") ||
    decodedPathname.includes("\\") ||
    CONTROL_CHARACTER_PATTERN.test(decodedPathname) ||
    isAuthenticationPath(decodedPathname)
  ) {
    return fallback;
  }

  return `${parsed.pathname}${parsed.search}`;
}
