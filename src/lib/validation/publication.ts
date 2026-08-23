import { z } from "zod";

type Clock = () => Date;

const systemClock: Clock = () => new Date();
export const publicSourceProtocols = new Set(["http:", "https:"]);

export const publicSourceUrlSchema = z
  .string()
  .trim()
  .min(1, "Source URL is required.")
  .superRefine((value, context) => {
    let parsedUrl: URL;

    try {
      parsedUrl = new URL(value);
    } catch {
      context.addIssue({
        code: "custom",
        message: "Source URL must be a valid absolute URL.",
      });
      return;
    }

    if (!publicSourceProtocols.has(parsedUrl.protocol)) {
      context.addIssue({
        code: "custom",
        message: "Source URL must use the http: or https: protocol.",
      });
    }

    if (parsedUrl.username || parsedUrl.password) {
      context.addIssue({
        code: "custom",
        message: "Source URL must not contain a username or password.",
      });
    }
  });

export const sourceReferenceInputSchema = z.object({
  url: publicSourceUrlSchema,
  title: z.string().trim().min(1).max(300),
  accessedAt: z.date({ error: "Access date must be a valid date." }),
});

export function createVerifiedPublicationEvidenceSchema(clock: Clock = systemClock) {
  return z
    .object({
      sources: z
        .array(sourceReferenceInputSchema)
        .min(1, "At least one source is required for publication."),
      verification: z.object({
        status: z.literal("VERIFIED"),
        verifiedById: z.string().trim().min(1, "A verifier is required."),
        verifiedAt: z.date({ error: "Verification date must be a valid date." }),
        nextReviewAt: z.date({ error: "Next review date must be a valid date." }),
        internalNotes: z.string().trim().max(4000).optional(),
      }),
    })
    .superRefine((evidence, context) => {
      const currentTime = clock();
      const currentTimestamp = currentTime.getTime();
      const verifiedTimestamp = evidence.verification.verifiedAt.getTime();
      const nextReviewTimestamp = evidence.verification.nextReviewAt.getTime();

      if (verifiedTimestamp > currentTimestamp) {
        context.addIssue({
          code: "custom",
          path: ["verification", "verifiedAt"],
          message: "Verification date cannot be in the future.",
        });
      }

      evidence.sources.forEach((source, index) => {
        const accessedTimestamp = source.accessedAt.getTime();

        if (accessedTimestamp > currentTimestamp) {
          context.addIssue({
            code: "custom",
            path: ["sources", index, "accessedAt"],
            message: "Access date cannot be in the future.",
          });
        }

        if (accessedTimestamp > verifiedTimestamp) {
          context.addIssue({
            code: "custom",
            path: ["sources", index, "accessedAt"],
            message: "Access date must be earlier than or equal to the verification date.",
          });
        }
      });

      if (nextReviewTimestamp <= verifiedTimestamp) {
        context.addIssue({
          code: "custom",
          path: ["verification", "nextReviewAt"],
          message: "Next review date must be later than the verification date.",
        });
      }

      if (nextReviewTimestamp <= currentTimestamp) {
        context.addIssue({
          code: "custom",
          path: ["verification", "nextReviewAt"],
          message: "Next review date must be in the future for evidence to be currently verified.",
        });
      }
    });
}

export const verifiedPublicationEvidenceSchema =
  createVerifiedPublicationEvidenceSchema();

export type VerifiedPublicationEvidence = z.infer<
  ReturnType<typeof createVerifiedPublicationEvidenceSchema>
>;

export function toPublicVerificationSummary(evidence: unknown, clock: Clock = systemClock) {
  const validatedEvidence = createVerifiedPublicationEvidenceSchema(clock).parse(evidence);

  return {
    status: validatedEvidence.verification.status,
    lastVerifiedDate: validatedEvidence.verification.verifiedAt,
    nextReviewDate: validatedEvidence.verification.nextReviewAt,
    sources: validatedEvidence.sources.map(({ url, title, accessedAt }) => ({
      url,
      title,
      accessedAt,
    })),
  };
}
