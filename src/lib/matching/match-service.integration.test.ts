import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupIsolatedDatabase, teardownIsolatedDatabase } from "@/test/isolated-db";

let prisma: PrismaClient;
vi.mock("@/lib/db", () => ({
  get db() {
    return prisma;
  },
}));

import {
  buildOpportunityMatchPanel,
  buildServiceMatchPanel,
} from "./match-service";
import { loadPrivateMatchProfile } from "./profile-adapter";
import type { CurrentUser } from "@/lib/auth/active-user";

const FAR_FUTURE = new Date("2099-01-01T00:00:00.000Z");

function pwdUser(overrides: Partial<CurrentUser> = {}): CurrentUser {
  return {
    id: "pwd-user-1",
    email: "pwd@bscan.test",
    displayName: "Demo PwD User",
    role: "PWD_USER",
    status: "ACTIVE",
    ...overrides,
  };
}

async function seedVisibleContent() {
  const organization = await prisma.organization.create({
    data: { id: "org-m1", name: "Match Org", slug: "match-org", description: "D", status: "PUBLISHED" },
  });
  await prisma.verificationRecord.create({
    data: { id: "v-org-m1", organizationId: organization.id, status: "VERIFIED", verifiedAt: new Date(), nextReviewAt: FAR_FUTURE },
  });
  const service = await prisma.service.create({
    data: {
      id: "svc-m1", organizationId: organization.id, title: "T", slug: "match-service",
      summary: "S", description: "D", category: "SKILLS_TRAINING", deliveryMode: "REMOTE", status: "PUBLISHED",
    },
  });
  await prisma.verificationRecord.create({
    data: { id: "v-svc-m1", serviceId: service.id, status: "VERIFIED", verifiedAt: new Date(), nextReviewAt: FAR_FUTURE },
  });
  const opportunity = await prisma.opportunity.create({
    data: {
      id: "opp-m1", organizationId: organization.id, title: "O", slug: "match-opportunity",
      summary: "S", description: "D", type: "EMPLOYMENT", status: "PUBLISHED",
      deadline: new Date("2098-01-01T00:00:00.000Z"),
    },
  });
  await prisma.verificationRecord.create({
    data: { id: "v-opp-m1", opportunityId: opportunity.id, status: "VERIFIED", verifiedAt: new Date(), nextReviewAt: FAR_FUTURE },
  });
  return { service, opportunity };
}

async function seedProfile(userId: string, options: { consent?: boolean; revoked?: boolean } = {}) {
  await prisma.userProfile.create({
    data: {
      userId,
      division: "Dhaka",
      district: "Dhaka",
      educationLevel: "Bachelor",
      preferredDeliveryMode: "REMOTE",
      dateOfBirth: new Date("1998-01-15"),
      consentToMatching: options.consent ?? true,
      consentRevokedAt: options.revoked ? new Date() : null,
      needs: { create: [{ category: "SKILLS_TRAINING" }] },
      disabilities: { create: [{ category: "PHYSICAL" }] },
      skills: { create: [{ skill: "COMPUTER" }] },
      accessibility: { create: [{ category: "SCREEN_READER", isRequired: true }] },
      opportunityTypes: { create: [{ type: "EMPLOYMENT" }] },
    },
  });
}

describe("personalized match orchestration", () => {
  beforeAll(async () => {
    const setup = await setupIsolatedDatabase();
    prisma = setup.prisma;
  });

  afterAll(async () => {
    await teardownIsolatedDatabase(prisma);
  });

  it("returns nothing for guests without any database access", async () => {
    const findUnique = vi.spyOn(prisma.userProfile, "findUnique");
    expect(await buildServiceMatchPanel("svc-m1", null)).toBeNull();
    expect(findUnique).not.toHaveBeenCalled();
    findUnique.mockRestore();
  });

  it("returns nothing for authenticated non-PwD roles before loading anything sensitive", async () => {
    const officer = pwdUser({ id: "officer-1", role: "REFERRAL_OFFICER" });
    const findUnique = vi.spyOn(prisma.userProfile, "findUnique");
    expect(await buildServiceMatchPanel("svc-m1", officer)).toBeNull();
    expect(findUnique).not.toHaveBeenCalled();
    findUnique.mockRestore();
  });

  it("asks for consent WITHOUT loading disability or needs data", async () => {
    const user = pwdUser({ id: "no-consent-user" });
    await prisma.user.create({
      data: { id: user.id, email: "nc@bscan.test", displayName: "NC", role: "PWD_USER", status: "ACTIVE" },
    });
    await seedProfile(user.id, { consent: false });

    const findUnique = vi.spyOn(prisma.userProfile, "findUnique");
    const result = await buildServiceMatchPanel("svc-m1", user);
    expect(result).toEqual({ kind: "consent-required" });
    // Exactly one minimal lookup happened and it selected only consent fields.
    expect(findUnique).toHaveBeenCalledTimes(1);
    const argument = findUnique.mock.calls[0][0];
    expect(argument?.select).toHaveProperty("consentToMatching");
    expect(argument?.include).toBeUndefined();
    findUnique.mockRestore();
  });

  it("treats revoked consent as inactive", async () => {
    const user = pwdUser({ id: "revoked-user" });
    await prisma.user.create({
      data: { id: user.id, email: "rev@bscan.test", displayName: "REV", role: "PWD_USER", status: "ACTIVE" },
    });
    await seedProfile(user.id, { consent: true, revoked: true });
    const result = await buildServiceMatchPanel("svc-m1", user);
    expect(result).toEqual({ kind: "consent-required" });
  });

  it("computes an allowlisted explanation for a consenting PwD user", async () => {
    const user = pwdUser({ id: "consenting-user" });
    await prisma.user.create({
      data: { id: user.id, email: "cons@bscan.test", displayName: "CONS", role: "PWD_USER", status: "ACTIVE" },
    });
    await seedProfile(user.id);
    await seedVisibleContent();

    const result = await buildServiceMatchPanel("svc-m1", user);
    expect(result?.kind).toBe("match");
    if (result?.kind !== "match") return;
    expect(result.explanation.label).toBe("Potential match");
    expect(result.explanation.reasons.length).toBeGreaterThan(0);
    // The serialized DTO must not contain raw private values.
    const serialized = JSON.stringify(result.explanation);
    expect(serialized).not.toContain("PHYSICAL");
    expect(serialized).not.toContain("SCREEN_READER");
    expect(serialized).not.toContain("1998");
  });

  it("reports a privacy-preserving exclusion when a mandatory rule contradicts known facts", async () => {
    const user = pwdUser({ id: "contradicting-user" });
    await prisma.user.create({
      data: { id: user.id, email: "con2@bscan.test", displayName: "CON2", role: "PWD_USER", status: "ACTIVE" },
    });
    await seedProfile(user.id);
    await prisma.opportunityEligibility.create({
      data: {
        id: "crit-1",
        opportunityId: "opp-m1",
        criterionType: "DISABILITY",
        operator: "INCLUDES_ANY",
        value: "HEARING",
        isMandatory: true,
        explanation: "Fictional hearing-focused program.",
      },
    });

    const result = await buildOpportunityMatchPanel("opp-m1", user);
    expect(result?.kind).toBe("excluded");
    if (result?.kind !== "excluded") return;
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("HEARING");
    expect(serialized).not.toContain("PHYSICAL");
    expect(result.reasons.join(" ")).toContain(
      "mandatory requirement does not appear to match",
    );
    // The area hint names the record-side requirement class only.
    expect(result.reasons.join(" ")).toContain("disability-related requirement");
  });

  it("maps profile facts including derived age into the matcher input", async () => {
    const user = pwdUser({ id: "mapping-user" });
    await prisma.user.create({
      data: { id: user.id, email: "map@bscan.test", displayName: "MAP", role: "PWD_USER", status: "ACTIVE" },
    });
    await seedProfile(user.id);
    const now = new Date("2026-08-20T00:00:00.000Z");
    const profile = await loadPrivateMatchProfile(user, now);
    expect(profile).not.toBeNull();
    expect(profile!.ageYears).toBe(28);
    expect(profile!.location).toBe("Dhaka");
    expect(profile!.disabilityContext).toEqual(["PHYSICAL"]);
    expect(profile!.matchingConsent).toBe(true);
  });
});
