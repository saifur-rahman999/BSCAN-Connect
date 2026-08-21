import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";

describe("reusable UI components", () => {
  it("activates a native button with Enter", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save item</Button>);

    const button = screen.getByRole("button", { name: "Save item" });
    await user.tab();
    await user.keyboard("{Enter}");

    expect(button).toHaveFocus();
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("activates a native button with Space", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save item</Button>);

    const button = screen.getByRole("button", { name: "Save item" });
    await user.tab();
    await user.keyboard("[Space]");

    expect(button).toHaveFocus();
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("renders status and empty-state meaning as visible text", () => {
    render(
      <>
        <StatusBadge>Planned</StatusBadge>
        <EmptyState title="Nothing saved" description="Saved records will appear here." />
      </>,
    );

    expect(screen.getByText("Planned")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Nothing saved" })).toBeVisible();
    expect(screen.getByText("Saved records will appear here.")).toBeVisible();
  });
});
