import { describe, expect, it } from "vitest";

import { readAuthEnvironment } from "@/lib/auth/environment";

describe("authentication environment", () => {
  it("accepts a sufficiently long non-placeholder secret and origin", () => {
    expect(
      readAuthEnvironment({
        BETTER_AUTH_SECRET: "x".repeat(32),
        BETTER_AUTH_URL: "http://localhost:3000",
        NODE_ENV: "development",
      }),
    ).toEqual({
      secret: "x".repeat(32),
      baseURL: "http://localhost:3000",
    });
  });

  it.each([
    undefined,
    "too-short",
    "replace-with-at-least-32-random-bytes",
  ])("rejects a missing, short, or placeholder secret", (secret) => {
    expect(() =>
      readAuthEnvironment({
        BETTER_AUTH_SECRET: secret,
        BETTER_AUTH_URL: "http://localhost:3000",
        NODE_ENV: "development",
      }),
    ).toThrow(/BETTER_AUTH_SECRET/);
  });

  it.each([
    undefined,
    "not-a-url",
    "https://user:password@example.invalid",
    "https://example.invalid/path",
    "ftp://example.invalid",
    "file:///tmp/bscan",
    "data:text/plain,bscan",
    "javascript:alert(1)",
    "http://example.invalid",
  ])("rejects an invalid application origin", (baseURL) => {
    expect(() =>
      readAuthEnvironment({
        BETTER_AUTH_SECRET: "x".repeat(32),
        BETTER_AUTH_URL: baseURL,
        NODE_ENV: "development",
      }),
    ).toThrow(/BETTER_AUTH_URL/);
  });

  it.each([
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://[::1]:3000",
  ])("allows loopback HTTP during development: %s", (baseURL) => {
    expect(
      readAuthEnvironment({
        BETTER_AUTH_SECRET: "x".repeat(32),
        BETTER_AUTH_URL: baseURL,
        NODE_ENV: "development",
      }).baseURL,
    ).toBe(baseURL);
  });

  it("requires HTTPS in production, including for loopback hosts", () => {
    expect(() =>
      readAuthEnvironment({
        BETTER_AUTH_SECRET: "x".repeat(32),
        BETTER_AUTH_URL: "http://localhost:3000",
        NODE_ENV: "production",
      }),
    ).toThrow(/HTTPS/);

    expect(
      readAuthEnvironment({
        BETTER_AUTH_SECRET: "x".repeat(32),
        BETTER_AUTH_URL: "https://bscan.example.invalid",
        NODE_ENV: "production",
      }).baseURL,
    ).toBe("https://bscan.example.invalid");
  });
});
