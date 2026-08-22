import { describe, it, expect } from "vitest";
import * as schemas from "./profile-schemas";

describe("Profile Schemas", () => {
  it("rejects duplicate locations ignoring case and whitespace", () => {
    const data = {
      updatedAt: "NEW_PROFILE",
      preferredLocations: [
        { purpose: "BOTH", division: "Dhaka", district: " Dhaka " },
        { purpose: "BOTH", division: "DHAKA", district: "dhaka" },
      ]
    };
    const result = schemas.locationSchema.safeParse(data);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain("Duplicate");
    }
  });

  it("normalizes and validates Bangladesh phone numbers", () => {
    const validNumbers = [
      "01712345678",
      "8801712345678",
      "+8801712345678",
      "+88 017 1234 5678",
    ];
    for (const num of validNumbers) {
      const parsed = schemas.phoneSchema.safeParse(num);
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data).toBe("+8801712345678");
      }
    }
  });

  it("rejects invalid phone numbers", () => {
    const invalidNumbers = [
      "01212345678", // starts with 012 (invalid in BD)
      "+1 234 567 8900", // foreign
      "0171234567", // too short
    ];
    for (const num of invalidNumbers) {
      const parsed = schemas.phoneSchema.safeParse(num);
      expect(parsed.success).toBe(false);
    }
  });

  it("requires updatedAt", () => {
    const data = { displayName: "Test" };
    const result = schemas.personalInfoSchema.safeParse(data);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toContain("updatedAt");
    }
  });
});

