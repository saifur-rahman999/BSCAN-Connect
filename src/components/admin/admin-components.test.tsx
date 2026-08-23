import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AdminNav } from "@/components/admin/admin-nav";
import { ContentStatusBadge } from "@/components/admin/content-status-badge";
import { StatusTransitionControls } from "@/components/admin/status-transition-controls";
import type { TransitionOption } from "@/components/admin/status-transition-controls";
import { contentStatuses } from "@/lib/workflows/status-transitions";

const navigationState = vi.hoisted(() => ({ pathname: "/admin" }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigationState.pathname,
}));

describe("AdminNav", () => {
  it("marks exactly one current section with textual state and aria-current", () => {
    navigationState.pathname = "/admin/services/new";
    render(<AdminNav />);

    const nav = screen.getByRole("navigation", { name: "Administration sections" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Overview",
      "Organizations",
      "Services (current section)",
      "Opportunities",
    ]);

    const currentLink = within(nav).getByRole("link", { current: "page" });
    expect(currentLink).toHaveTextContent("Services");
    expect(currentLink.className).toContain("underline");

    const otherLink = within(nav).getByRole("link", { name: /Organizations/ });
    expect(otherLink).not.toHaveAttribute("aria-current");
  });

  it("treats the overview as current only for the exact hub route", () => {
    navigationState.pathname = "/admin/organizations";
    render(<AdminNav />);

    expect(screen.getByRole("link", { name: /Overview/ })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: /Organizations/, current: "page" })).toHaveAttribute(
      "href",
      "/admin/organizations",
    );
  });
});

describe("ContentStatusBadge", () => {
  it("renders every content status as distinct visible text, never color alone", () => {
    const labels = new Set<string>();

    render(
      <>
        {contentStatuses.map((status) => (
          <ContentStatusBadge key={status} status={status} />
        ))}
      </>,
    );

    for (const status of contentStatuses) {
      const badge = screen.getByText(
        status === "UNDER_REVIEW"
          ? "Under review"
          : status === "NEEDS_REVIEW"
            ? "Needs review"
            : status.charAt(0) + status.slice(1).toLowerCase(),
      );
      expect(badge).toBeVisible();
      labels.add(badge.textContent ?? "");
    }
    expect(labels.size).toBe(contentStatuses.length);
  });

  it("labels archived records as removed from publication without deletion", () => {
    render(<ContentStatusBadge status="ARCHIVED" />);
    expect(screen.getByText("Archived")).toBeVisible();
  });
});

describe("StatusTransitionControls", () => {
  const transitions: TransitionOption[] = [
    {
      target: "PUBLISHED",
      buttonLabel: "Publish",
      explanation:
        "Publishing verifies that at least one safe source reference exists, source dates are consistent, a successful verification with a future next-review date exists, and any opportunity deadline has not passed.",
    },
    {
      target: "ARCHIVED",
      buttonLabel: "Archive record",
      explanation: "Archived records stay visible to administrators only.",
    },
  ];

  it("explains each transition and requires an explicit archive confirmation checkbox", () => {
    render(
      <StatusTransitionControls
        recordId="record-1"
        currentStatus="UNDER_REVIEW"
        updatedAt="2026-01-01T00:00:00.000Z"
        transitions={transitions}
        action={vi.fn()}
      />,
    );

    const paragraphWithText = (pattern: RegExp) =>
      screen.getByText((_content, element) => element?.tagName === "P" && pattern.test(element.textContent ?? ""));

    expect(paragraphWithText(/Publishing verifies that at least one safe source reference exists/)).toBeVisible();
    expect(paragraphWithText(/^Archived records stay visible to administrators only\./)).toBeVisible();
    expect(screen.getByRole("button", { name: "Publish" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Archive record" })).toBeEnabled();

    const checkbox = screen.getByLabelText(/I understand this record will be archived/i);
    expect(checkbox).not.toBeChecked();
    expect(checkbox).toHaveAttribute("name", "confirmArchive");
  });

  it("carries the concurrency token as a hidden input on every transition form", () => {
    render(
      <StatusTransitionControls
        recordId="record-1"
        currentStatus="DRAFT"
        updatedAt="2026-02-02T02:02:02.000Z"
        transitions={[
          {
            target: "UNDER_REVIEW",
            buttonLabel: "Submit for review",
            explanation: "Move this draft into the review queue.",
          },
        ]}
        action={vi.fn()}
      />,
    );

    const tokenInput = document.querySelector('input[name="updatedAt"]');
    expect(tokenInput).toHaveValue("2026-02-02T02:02:02.000Z");
    expect(document.querySelector('input[name="targetStatus"]')).toHaveValue("UNDER_REVIEW");
  });

  it("states when no transitions are available", () => {
    render(
      <StatusTransitionControls
        recordId="record-1"
        currentStatus="ARCHIVED"
        updatedAt="2026-02-02T02:02:02.000Z"
        transitions={[]}
        action={vi.fn()}
      />,
    );
    expect(screen.getByText(/No status changes are available/i)).toBeVisible();
  });
});
