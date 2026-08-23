# Accessibility

## Standard and approach

B-SCAN Connect aims toward WCAG 2.2 Level AA. This is a design and engineering target, not a claim of compliance; a formal claim requires an independent audit with representative users and assistive technologies.

Accessibility is a release criterion, not a later visual polish task. Prefer server-rendered semantic HTML and simple interactions that work under low bandwidth and zoom.

## Required behaviors

- Use one descriptive page `<h1>` and a logical heading hierarchy.
- Include a first-focusable “Skip to main content” link targeting a focusable `<main>`.
- Use landmark elements and descriptive navigation labels.
- Mark the current navigation destination with `aria-current="page"` and a persistent non-color-only style that remains distinct from keyboard focus.
- Give every route, including the custom 404 page, a document title that describes the page and product.
- Use native buttons, links, inputs, lists, tables, and dialogs before ARIA substitutes.
- Keep primary controls at least 44 by 44 CSS pixels where practical.
- Show visible focus with at least a 3px outline and sufficient contrast.
- Do not communicate state, inclusion, verification, or errors by color alone.
- Respect `prefers-reduced-motion`; no essential information may depend on animation.
- Preserve content and operation at 200% zoom and narrow 320px layouts.
- Avoid automatic timeouts; warn and allow extension if a secure session later requires one.

## Keyboard behavior

- Tab order follows visual and reading order.
- Enter activates links and buttons; Space activates native buttons and checkboxes.
- No keyboard trap. Escape closes future modal/popover interactions and returns focus to the trigger.
- Do not create custom arrow-key widgets unless the pattern and focus management are fully implemented.
- After server validation, move focus to an error summary; after successful actions, announce the result without unexpectedly moving focus.

## Screen-reader behavior

- Page titles identify the route and product.
- Link text makes sense out of context; avoid “click here.”
- Status changes use a concise `aria-live="polite"` region; urgent validation may use `role="alert"`.
- Decorative marks are hidden. Meaningful graphics require text alternatives.
- Tables include captions and proper headers. Lists remain semantic lists.
- Inclusion and verification badges contain visible text, not only icons or color.

## Forms and errors

- Every control has a persistent visible label; placeholder text is never the label.
- Required/optional state and expected formats are stated before submission.
- Help and error text connect with `aria-describedby`; invalid controls use `aria-invalid="true"`.
- An error summary links to each invalid field and uses plain corrective language.
- Preserve entered non-sensitive values after a validation failure.
- Never reveal whether another person's account exists through an authentication error.
- Registration and sign-in use visible labels, instructions, autocomplete, linked field errors, a focusable error summary, live completion feedback, logical native keyboard order, and touch targets of at least 44 CSS pixels.
- Administrator forms (Demo Phase 1) follow the same contract: fieldset/legend grouping for contacts and grouped controls, `aria-invalid` plus `aria-describedby` on invalid fields, a focusable error summary that receives focus after failed validation, preserved safe form values, understandable concurrency errors, disabled/pending submission buttons that keep their accessible name, textual status badges with distinct labels (never color alone), and explicit archive confirmation checkboxes. Current administration sections are marked with `aria-current="page"` plus supplementary hidden text.
- Current-page indication and keyboard focus remain separate. Guest/account/admin header states keep the same responsive navigation semantics. An inactive session reveals no identity or account-status detail, announces that the session is no longer active, and retains a keyboard-accessible Sign out control at narrow widths.
- Authentication timeout behavior is limited to a seven-day prototype session; production timeout warnings and extension behavior require later user research.
- Consent controls explain why sensitive information is requested and how it will be used.

## Color and visual design

The central palette uses page `#F7FAF8`, surface `#FFFFFF`, primary `#0B7A53`, soft green `#DFF4EA`, border `#D4E3DA`, text `#17231D`, muted text `#52655B`, and error `#B42318`. Text/background combinations must be checked when tokens or font sizes change. Borders are supportive; text always conveys the same state.

Do not place body-sized primary-green text on soft green without verifying contrast. Use the stronger primary token where needed. Support Windows high-contrast/forced-colors behavior before production.

## Bangla and English preparation

- Keep user-facing messages in locale modules rather than embedding them in reusable logic.
- Use UTF-8 and a font stack that can render Bangla; never encode Bangla as images.
- Allow text expansion, multiline labels, and flexible cards/navigation.
- Set the document `lang` and mark language changes within mixed content.
- Localize dates, numbers, and plurals with `Intl` APIs in the later i18n layer.
- Test translated terminology with Bangla-speaking persons with disabilities; do not mechanically translate sensitive terms without review.

## Manual test checklist

- [ ] Tab from the address bar: the skip link appears first and moves focus to main content.
- [ ] Reach and activate every navigation item and control without a mouse.
- [ ] Confirm focus never disappears behind sticky content and remains clearly visible.
- [ ] Navigate with NVDA + Firefox/Chrome on Windows; landmarks, headings, lists, labels, and status are announced sensibly.
- [ ] Test at 200% and 400% zoom, 320px width, tablet, and desktop without horizontal content loss.
- [ ] Enable reduced motion and confirm transitions are effectively removed.
- [ ] Check normal, hover, focus, disabled, success, warning, and error contrast.
- [ ] Submit every form empty and with invalid data; verify summary, field errors, focus, and preserved values.
- [ ] Verify badges and charts remain understandable in grayscale and with colors overridden.
- [ ] Inspect public responses to ensure sensitive and internal fields are absent.
- [ ] Test representative pages with images/CSS disabled and on a throttled network.
- [ ] Repeat critical journeys with Bangla content when localization is added.
