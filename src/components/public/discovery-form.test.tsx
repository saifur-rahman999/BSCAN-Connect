import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DiscoveryResults } from "@/components/public/discovery-form";

describe("DiscoveryResults pluralization and announcements", () => {
  it("announces zero opportunities with the irregular plural", () => {
    render(
      <DiscoveryResults count={0} singular="opportunity" plural="opportunities">
        {null}
      </DiscoveryResults>,
    );
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("0 opportunities found.");
    expect(screen.getByText("No published records match these filters yet.")).toBeInTheDocument();
  });

  it("announces exactly one opportunity in the singular", () => {
    render(
      <DiscoveryResults
        count={1}
        singular="opportunity"
        plural="opportunities"
      >
        <li>One record</li>
      </DiscoveryResults>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("1 opportunity found.");
  });

  it("announces multiple opportunities with the irregular plural", () => {
    render(
      <DiscoveryResults
        count={2}
        singular="opportunity"
        plural="opportunities"
      >
        <li>Record one</li>
        <li>Record two</li>
      </DiscoveryResults>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("2 opportunities found.");
    expect(screen.getByText("Record two")).toBeInTheDocument();
  });

  it("keeps regular plurals correct for organizations and services", () => {
    const { rerender } = render(
      <DiscoveryResults count={0} singular="organization">
        {null}
      </DiscoveryResults>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("0 organizations found.");

    rerender(
      <DiscoveryResults count={3} singular="service">
        <li>A</li>
        <li>B</li>
        <li>C</li>
      </DiscoveryResults>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("3 services found.");
  });
});
