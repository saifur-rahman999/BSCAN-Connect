import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppShell } from "@/components/layout/app-shell";
import { primaryNavigation } from "@/lib/navigation";

const navigationState = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigationState.pathname,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

describe("AppShell", () => {
  beforeEach(() => {
    navigationState.pathname = "/";
  });

  it("provides a skip link, semantic main region, and complete primary navigation", () => {
    const { container } = render(
      <AppShell>
        <h1>Test content</h1>
      </AppShell>,
    );

    const firstLink = container.querySelector("a");
    expect(firstLink).toHaveTextContent("Skip to main content");
    expect(firstLink).toHaveAttribute("href", "#main-content");

    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main-content");
    expect(within(main).getByRole("heading", { name: "Test content" })).toBeVisible();

    const navigation = screen.getByRole("navigation", {
      name: "Primary navigation",
    });
    for (const item of primaryNavigation) {
      expect(within(navigation).getByRole("link", { name: item.label })).toHaveAttribute(
        "href",
        item.href,
      );
    }
    expect(within(navigation).queryByRole("link", { name: /admin/i })).not.toBeInTheDocument();
    const accountNavigation = screen.getByRole("navigation", {
      name: "Account navigation",
    });
    expect(within(accountNavigation).getByRole("link", { name: "Register" })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(within(accountNavigation).getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/sign-in",
    );
  });

  it("marks the homepage brand as the current accessible home link", () => {
    render(<AppShell>Home content</AppShell>);

    const brandLink = screen.getByRole("link", { name: "B-SCAN Connect home" });
    expect(brandLink).toHaveAttribute("href", "/");
    expect(brandLink).toHaveAttribute("aria-current", "page");

    const navigation = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(within(navigation).queryByRole("link", { current: "page" })).not.toBeInTheDocument();
  });

  it("marks exactly the current primary navigation link", () => {
    navigationState.pathname = "/support";
    render(<AppShell>Support content</AppShell>);

    const navigation = screen.getByRole("navigation", { name: "Primary navigation" });
    const currentLink = within(navigation).getByRole("link", {
      name: "Find Support",
      current: "page",
    });

    expect(currentLink).toHaveAttribute("aria-current", "page");
    expect(screen.getAllByRole("link", { current: "page" })).toHaveLength(1);

    for (const item of primaryNavigation.filter((item) => item.href !== "/support")) {
      expect(within(navigation).getByRole("link", { name: item.label })).not.toHaveAttribute(
        "aria-current",
      );
    }
  });

  it("marks a parent navigation section for a nested route", () => {
    navigationState.pathname = "/support/example";
    render(<AppShell>Nested support content</AppShell>);

    expect(
      screen.getByRole("link", { name: "Find Support", current: "page" }),
    ).toHaveAttribute("href", "/support");
  });

  it("keeps persistent current-page styling distinct from ordinary and focus styling", () => {
    navigationState.pathname = "/support";
    render(<AppShell>Support content</AppShell>);

    const currentLink = screen.getByRole("link", {
      name: "Find Support",
      current: "page",
    });
    const otherLink = screen.getByRole("link", { name: "Opportunities" });

    expect(currentLink.className).not.toBe(otherLink.className);
    expect(currentLink.className.split(/\s+/)).toContain("underline");
    expect(otherLink.className.split(/\s+/)).not.toContain("underline");

    currentLink.focus();
    expect(currentLink).toHaveFocus();
    expect(currentLink).toHaveAttribute("aria-current", "page");
  });

  it("shows account state and Admin only when server authorization permits it", () => {
    const { rerender } = render(
      <AppShell account={{ displayName: "Fictional User", canAccessAdmin: false }}>
        Account content
      </AppShell>,
    );

    const accountNavigation = screen.getByRole("navigation", {
      name: "Account navigation",
    });
    expect(within(accountNavigation).getByText(/Signed in as/)).toHaveTextContent(
      "Fictional User",
    );
    expect(within(accountNavigation).getByRole("button", { name: "Sign out" })).toBeVisible();
    expect(within(accountNavigation).queryByRole("link", { name: "Admin" })).toBeNull();
    expect(within(accountNavigation).queryByRole("link", { name: "Register" })).toBeNull();

    rerender(
      <AppShell account={{ displayName: "Fictional Admin", canAccessAdmin: true }}>
        Account content
      </AppShell>,
    );
    expect(within(accountNavigation).getByRole("link", { name: "Admin" })).toHaveAttribute(
      "href",
      "/admin",
    );
  });

  it("keeps a generic sign-out action available for an inactive session", () => {
    render(<AppShell hasInactiveSession>Inactive session content</AppShell>);

    const accountNavigation = screen.getByRole("navigation", {
      name: "Account navigation",
    });
    expect(within(accountNavigation).getByRole("status")).toHaveTextContent(
      "Your session is no longer active. Please sign in again.",
    );
    expect(within(accountNavigation).getByRole("button", { name: "Sign out" })).toBeVisible();
    expect(within(accountNavigation).queryByText(/Signed in as/)).toBeNull();
    expect(within(accountNavigation).queryByRole("link", { name: "Admin" })).toBeNull();
  });
});
