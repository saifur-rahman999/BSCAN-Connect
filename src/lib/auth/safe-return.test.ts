import { describe, expect, it } from "vitest";

import { sanitizeReturnTo } from "@/lib/auth/safe-return";

describe("sanitizeReturnTo", () => {
  it("keeps safe application paths and queries", () => {
    expect(sanitizeReturnTo("/profile")).toBe("/profile");
    expect(sanitizeReturnTo("/support?category=training")).toBe(
      "/support?category=training",
    );
  });

  it.each([
    "https://attacker.example/",
    "//attacker.example/path",
    "/\\attacker.example",
    "/profile%5Cadmin",
    "/%2Fattacker.example",
    "/profile%0Aadmin",
    "/%E0%A4%A",
    "/profile\u0000",
    "/sign-in",
    "/sign-in/",
    "/sign-in/help",
    "/sign%2Din",
    "/sign%252Din",
    "/sign%25252525252Din",
    "/register/",
    "/register/help",
    "/%72egister/",
    "/register?returnTo=/admin",
    "/section/../sign-in",
  ])("rejects unsafe return destination %s", (value) => {
    expect(sanitizeReturnTo(value)).toBe("/profile");
  });

  it("uses the caller's safe fallback", () => {
    expect(sanitizeReturnTo(undefined, "/")).toBe("/");
  });
});
