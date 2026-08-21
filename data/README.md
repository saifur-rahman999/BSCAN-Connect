# Researched data intake

Place the reviewed workbook here in a later phase, for example:

```text
data/import/bscan-connect-research.xlsx
```

Do not import it during Phase 0. Manual administrator CRUD, source management, verification, audit, and safe public projections must work first.

The expected workbook may contain sheets for organizations, contacts, services, education, employment, a PwD job shortlist, access links, data gaps, sources, and a data dictionary. Before adding or committing a workbook, review licensing, private contact details, accidental personal data, and repository size.

## Import requirements

- Preserve original sheet and row identifiers for traceability.
- Preserve source URLs, source titles, access dates, source dates, and verification dates.
- Keep confirmed facts distinct from inferred or missing information.
- Never infer disability inclusion from a general listing.
- Treat internal notes and non-public contacts as internal fields.
- Stage and validate rows before creating domain records.
- Detect likely duplicates without automatically merging them.
- Require administrator review; imported records start as `DRAFT` or `UNDER_REVIEW`, never `PUBLISHED`.
- Retain a rejected-row report with safe error messages and no secrets.
- Do not invent missing organizations, contacts, services, eligibility, or opportunity details.

Test fixtures must use unmistakably fictional names and reserved domains such as `example.invalid`.
