import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Home from "@/app/page";

describe("Home page", () => {
  it("communicates purpose, privacy, and non-guaranteed matching", () => {
    render(<Home />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Find relevant disability support and opportunities.",
      }),
    ).toBeVisible();
    expect(screen.getByText(/disability, support needs, and accessibility preferences are private/i)).toBeVisible();
    expect(screen.getByText(/potential matches, not guarantees/i)).toBeVisible();
  });
});
