import { describe, expect, it } from "vitest";

import { metadata } from "@/app/global-not-found";

describe("global not-found metadata", () => {
  it("describes the missing page and product in the document title", () => {
    expect(metadata.title).toBe("Page not found | B-SCAN Connect");
  });
});
