import type { ContentStatus } from "@/generated/prisma/client";
import { contentTransitions } from "@/lib/workflows/status-transitions";
import type { TransitionOption } from "@/components/admin/status-transition-controls";

function describeTransition(from: ContentStatus, target: ContentStatus): TransitionOption {
  switch (target) {
    case "UNDER_REVIEW":
      return {
        target,
        buttonLabel: from === "NEEDS_REVIEW" ? "Resubmit for review" : "Submit for review",
        explanation:
          from === "NEEDS_REVIEW"
            ? "After correcting a record that needed review, send it back to the review queue. A new verification is required before it can be published again."
            : "Move this draft into the review queue. Publishing is only possible from Under review.",
      };
    case "PUBLISHED":
      return {
        target,
        buttonLabel: "Publish",
        explanation:
          "Publishing verifies that at least one safe source reference exists, source dates are consistent, a successful verification with a future next-review date exists, and any opportunity deadline has not passed.",
      };
    case "DRAFT":
      return from === "ARCHIVED"
        ? {
            target,
            buttonLabel: "Restore to draft",
            explanation:
              "Privileged restoration: the archived record becomes an editable draft again. Publication history and verification records are preserved.",
          }
        : {
            target,
            buttonLabel: "Return to draft",
            explanation: "Send the record back to Draft for further editing.",
          };
    case "NEEDS_REVIEW":
      return {
        target,
        buttonLabel: "Mark as needing review",
        explanation:
          "Keeps the record out of trusted publication state while its content is re-checked. Verification history is preserved.",
      };
    case "ARCHIVED":
      return {
        target,
        buttonLabel: "Archive record",
        explanation:
          "Archived records stay visible to administrators for history but are not treated as published.",
      };
  }
}

export function buildTransitionOptions(current: ContentStatus): TransitionOption[] {
  return contentTransitions[current].map((target) => describeTransition(current, target));
}
