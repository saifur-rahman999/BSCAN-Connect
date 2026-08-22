import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RegistrationForm } from "@/components/auth/registration-form";
import { SignInForm } from "@/components/auth/sign-in-form";
import {
  GENERIC_INVALID_CREDENTIALS_MESSAGE,
  GENERIC_REGISTRATION_MESSAGE,
} from "@/lib/auth/constants";

const router = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}));

describe("accessible authentication forms", () => {
  beforeEach(() => {
    router.push.mockClear();
    router.refresh.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("associates registration labels and moves focus to an error summary", async () => {
    const user = userEvent.setup();
    render(<RegistrationForm />);

    expect(screen.getByLabelText("Display name")).toHaveAttribute("autocomplete", "name");
    expect(screen.getByLabelText("Email address")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(
      /12–128 characters/i,
    );
    expect(screen.getByLabelText("Confirm password")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
    expect(
      screen.getByRole("checkbox", { name: /acknowledge.*privacy notice/i }),
    ).toBeVisible();
    expect(screen.queryByLabelText(/diagnosis|disability|support need/i)).toBeNull();

    await user.click(screen.getByRole("button", { name: "Create account" }));

    const summary = await screen.findByRole("alert");
    expect(summary).toHaveFocus();
    expect(screen.getByLabelText("Display name")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(
      screen.getByRole("checkbox", { name: /acknowledge.*privacy notice/i }),
    ).toHaveAttribute("aria-invalid", "true");
  });

  it("normalizes registration input and gives the generic completion response", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<RegistrationForm />);

    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "  Fictional Student  " },
    });
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "Student@Example.Invalid" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "fictional passphrase 123" },
    });
    fireEvent.change(screen.getByLabelText("Confirm password"), {
      target: { value: "fictional passphrase 123" },
    });
    await user.click(
      screen.getByRole("checkbox", { name: /acknowledge.*privacy notice/i }),
    );
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText(new RegExp(GENERIC_REGISTRATION_MESSAGE))).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.email).toBe("student@example.invalid");
    expect(body.name).toBe("Fictional Student");
    expect(body.privacyNoticeAcknowledged).toBe(true);
    expect(body).not.toHaveProperty("role");
    expect(body).not.toHaveProperty("status");
  });

  it("shows the same generic sign-in error without navigating", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("{}", { status: 401 })),
    );
    render(<SignInForm returnTo="/admin" />);

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "user@example.invalid" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "incorrect-password" },
    });
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    const summary = await screen.findByRole("alert");
    expect(summary).toHaveTextContent(GENERIC_INVALID_CREDENTIALS_MESSAGE);
    expect(summary).toHaveFocus();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("navigates only to the server-sanitized return destination after sign-in", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("{}", { status: 200 })),
    );
    render(<SignInForm returnTo="/admin" />);

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: " User@Example.Invalid " },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "fictional-password-123" },
    });
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/admin"));
    expect(router.refresh).toHaveBeenCalled();
  });
});
