import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { OpportunitiesForm } from "./form";
import type { OpportunitiesDTO } from "@/lib/profile/profile-projections";

describe("OpportunitiesForm", () => {
  vi.mock("@/lib/auth/environment", () => ({
  readAuthEnvironment: () => ({ secret: "phase-1b-final-fix-secret-at-least-32-characters" }),
  requireAuthEnvironment: () => ({ secret: "phase-1b-final-fix-secret-at-least-32-characters" })
}));
  const baseDTO: OpportunitiesDTO = {
    updatedAt: "2026-08-22T00:00:00.000Z",
    opportunityTypes: [],
    willingnessToRelocate: "UNSPECIFIED",
    generalAvailability: null,
  };

  it("renders with no selections correctly", () => {
    render(<OpportunitiesForm defaultValues={baseDTO} />);
    expect(screen.getByLabelText("Employment")).not.toBeChecked();
    expect(screen.getByLabelText("Education")).not.toBeChecked();
    expect(screen.getByLabelText("Training")).not.toBeChecked();
    expect(screen.getByLabelText("Scholarship")).not.toBeChecked();
  });

  it("renders with one selection correctly", () => {
    render(<OpportunitiesForm defaultValues={{ ...baseDTO, opportunityTypes: ["EMPLOYMENT"] }} />);
    expect(screen.getByLabelText("Employment")).toBeChecked();
    expect(screen.getByLabelText("Education")).not.toBeChecked();
    expect(screen.getByLabelText("Training")).not.toBeChecked();
    expect(screen.getByLabelText("Scholarship")).not.toBeChecked();
  });

  it("renders with multiple selections correctly", () => {
    render(
      <OpportunitiesForm 
        defaultValues={{ ...baseDTO, opportunityTypes: ["EMPLOYMENT", "TRAINING", "SCHOLARSHIP"] }} 
      />
    );
    expect(screen.getByLabelText("Employment")).toBeChecked();
    expect(screen.getByLabelText("Education")).not.toBeChecked();
    expect(screen.getByLabelText("Training")).toBeChecked();
    expect(screen.getByLabelText("Scholarship")).toBeChecked();
  });
});



