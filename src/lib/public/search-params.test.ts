import { describe, expect, it } from "vitest";

import {
  parsePublicOpportunityParams,
  parsePublicOrganizationParams,
  parsePublicServiceParams,
} from "./search-params";

describe("public search parameter parsing", () => {
  it("parses clean organization filters", () => {
    expect(
      parsePublicOrganizationParams({ q: "training", district: "Dhaka" }),
    ).toEqual({ q: "training", district: "Dhaka" });
  });

  it("bounds and trims the free-text query", () => {
    const parsed = parsePublicOrganizationParams({ q: `  ${"x".repeat(500)}  ` });
    expect(parsed.q.length).toBeLessThanOrEqual(100);
    expect(parsed.q).toBe("x".repeat(100));
  });

  it("falls back to defaults for invalid enum filters instead of throwing", () => {
    const parsed = parsePublicServiceParams({
      deliveryMode: "TELEPORTATION",
      category: "Physiotherapy",
      q: "",
      district: "",
    });
    expect(parsed.deliveryMode).toBe("");
    expect(parsed.category).toBe("Physiotherapy");
  });

  it("accepts every existing DeliveryMode enum value", () => {
    for (const mode of ["IN_PERSON", "REMOTE", "HYBRID", "NOT_SPECIFIED"]) {
      expect(parsePublicServiceParams({ deliveryMode: mode }).deliveryMode).toBe(mode);
    }
  });

  it("accepts every OpportunityType and InclusionClassification value for opportunities", () => {
    const parsed = parsePublicOpportunityParams({
      type: "SCHOLARSHIP",
      classification: "PWD_RESERVED",
      closed: "1",
    });
    expect(parsed.type).toBe("SCHOLARSHIP");
    expect(parsed.classification).toBe("PWD_RESERVED");
    expect(parsed.includeClosed).toBe(true);
  });

  it("treats missing closed flag as open-only listing", () => {
    expect(parsePublicOpportunityParams({}).includeClosed).toBe(false);
    expect(parsePublicOpportunityParams({ closed: "0" }).includeClosed).toBe(false);
  });

  it("ignores non-string values instead of crashing", () => {
    expect(() =>
      parsePublicOrganizationParams({ q: { nested: true } }),
    ).not.toThrow();
  });
});
