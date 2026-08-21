# Explainable Matching Design

## Purpose and boundary

The matcher ranks published services and opportunities against a consenting user's private needs profile. It is deterministic, explainable, and advisory. It does not diagnose disability, decide eligibility, or predict acceptance. The complete matcher is not implemented in Phase 0; only typed contracts and weights are present.

## Eligibility gates

Evaluate gates before scoring:

1. Record is `PUBLISHED` and not archived or awaiting review.
2. Current date is not before `activeFrom` and not after `deadline`, when present.
3. Every mandatory criterion with known facts is evaluated.
4. An explicit mandatory failure excludes the record.
5. An unknown mandatory fact does not pass the criterion. The record may remain a potential match, but it receives no weight for that fact, confidence is reduced, and the explanation says eligibility needs confirmation.
6. A user profile is read only after matching consent.

## Weighted scoring

| Criterion | Weight |
| --- | ---: |
| Need or category | 30 |
| Location | 15 |
| Disability eligibility/inclusion | 15 |
| Education | 10 |
| Skills | 10 |
| Age | 10 |
| Accessibility/accommodations | 5 |
| Preferred delivery method | 5 |

For each applicable criterion:

- Match earns full weight.
- Partial match earns half weight and a qualified explanation.
- Known non-match earns zero; if mandatory, exclude.
- Unknown earns zero and adds a missing-information warning.

`score = earned weight / total possible weight × 100`

`confidence = weight with known evidence / total possible weight × 100`

Keeping these denominators fixed prevents unknown data from increasing rank. Scores are ranking aids, not probabilities.

## Explanations

Every returned item is labelled **Potential match** and includes:

- concise positive or partial reasons, such as “Matches your selected employment interest”;
- explicit missing facts, such as “The source does not confirm wheelchair access”;
- evidence-aware inclusion wording;
- the source/verification freshness available on the public record; and
- a disclaimer that the external organization makes the final decision.

Do not expose a user's disability label in public URLs, analytics, logs, or organization-facing explanations.

## Pseudocode

```text
function evaluate(profile, candidate, now):
  require profile.matchingConsent

  if candidate.status != PUBLISHED:
    return excluded("Not publicly active")
  if candidate.activeFrom exists and now < candidate.activeFrom:
    return excluded("Not active yet")
  if candidate.deadline exists and now > candidate.deadline:
    return excluded("Deadline passed")

  for mandatory criterion:
    result = compare(profile, candidate, criterion)
    if result == FAIL:
      return excluded(explainFailure(criterion))
    if result == UNKNOWN:
      add missing-information warning

  for weighted criterion:
    result = compare(profile, candidate, criterion)
    add full, half, or zero weight
    add plain-language reason or missing-information warning

  return potentialMatch(
    score = earned / 100,
    confidence = knownWeight / 100,
    reasons,
    missingInformation,
    disclaimer
  )
```

## Fictional scenarios

These are logic examples, not real listings.

1. **Strong category and location, accessibility unknown:** a fictional training record matches the user's selected category and district. Its source does not mention screen-reader support. It ranks as a potential match, earns category/location points, earns no accessibility points, and visibly asks the user to confirm accessibility.
2. **Explicit mandatory failure:** a fictional scholarship requires an age range that the user's known age does not meet. The record is excluded and is not described as a potential match.
3. **Unverified inclusion:** a fictional general job matches skills and location but contains no disability-inclusion evidence. It remains `GENERAL_UNVERIFIED`; matching reasons may mention skills/location but must not call it disability-specific or accessible.
4. **Unknown user education:** a fictional course has a required education level, but the user has not provided education. The record may remain visible with reduced score/confidence and an “education requirement needs confirmation” warning.

## Limitations and fairness

- Structured data can reproduce geographic and institutional gaps; ranking must not hide low-data regions.
- Disability categories are imperfect and user-provided context must remain voluntary.
- Do not infer disability, gender, age, skills, or accessibility from unrelated behavior.
- Review aggregate outcomes for systematic exclusion, but suppress small groups and avoid sensitive profiling.
- Let users inspect and change the inputs used for their match.
- Provide discovery outside personalized ranking so incomplete profiles do not block access.
- Review weights with persons with disabilities and B-SCAN before real-world use; document every change.
