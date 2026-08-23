/**
 * Single, centralized implementation of the deterministic
 * "most recent verification" selection shared by the administrator
 * publication guard (Demo Phase 1) and the public visibility policy
 * (Demo Phase 2). Do not create a second sorting implementation.
 *
 * The primary key is the creation time of the verification record; when the
 * creation time is missing, the verified date is used as a fallback. The ID is
 * used ONLY as a deterministic tie-breaker for identical timestamps. A greater
 * lexicographic ID does NOT prove a later creation time; it only guarantees
 * that the same input always produces the same selection.
 */
export type OrderingVerification = {
  id?: string;
  status?: string;
  createdAt?: Date | null;
  verifiedAt?: Date | null;
};

function verificationTimestamp(verification: OrderingVerification): number {
  return (verification.createdAt ?? verification.verifiedAt ?? new Date(0)).getTime();
}

export function compareVerificationsDesc(
  a: OrderingVerification,
  b: OrderingVerification,
): number {
  const aTime = verificationTimestamp(a);
  const bTime = verificationTimestamp(b);
  if (aTime !== bTime) {
    return bTime - aTime;
  }
  const aId = a.id ?? "";
  const bId = b.id ?? "";
  return aId < bId ? 1 : aId > bId ? -1 : 0;
}

export function latestVerificationRecord<T extends OrderingVerification>(
  records: readonly T[],
): T | null {
  if (records.length === 0) {
    return null;
  }
  return [...records].sort(compareVerificationsDesc)[0];
}
