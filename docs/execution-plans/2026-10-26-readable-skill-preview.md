---
status: completed
---

# Readable pending skill changes

## Approved basis and ownership

The [brief](../briefs/2026-10-26-readable-skill-preview.md) is approved by the
independent brief reviewer. The readable-skill-preview worker owns this UI-only
change. All pre-existing dirty edits remain owned by their original workstreams.
The lead's canonical managed AGENTS block repair is included in reconciliation.

## M1 — Integrated summary and exact disclosure

1. Run the existing mixed-preview browser smoke before edits.
2. Introduce a presentation helper and small summary component; use served labels,
   strict value shapes and localized booleans/weekdays. Labelled human primitives
   and complete schedule objects belong in the summary. Unknown structured or
   enum-like technical values remain in details, with a visible additional-settings
   notice. Show activation state explicitly, preserve remove/unknown semantics.
3. Replace only the raw skill preview region, retaining reconciliation controls
   and payload construction. Show resource-access Save refusals with the safe skill
   label and localized connection/permission guidance, retaining technical IDs and
   codes only in details. The native details disclosure contains every exact
   before/after value and identity, initially closed.
4. Translate new copy in all twelve locales.
5. Add desktop/mobile browser cases for the supplied booking-shaped proposal,
   Italian labels/booleans, unknown fields, edits/removals, escaped content,
   disclosure state, and exact Save payload. Run existing pending regression
   checks and production build. Capture actual receipts outside repository source.
6. Obtain an independent milestone integration review before documentation closure.

M1 has no dependency on authentication changes. Source stays below 500 lines per
new module. No new dependencies or schema catalogue are introduced.

## M2 — Business-scoped authorization before Save

Depends on approved revised brief/plan and M1 integration review. Parent owns
OAuth context normalization extension, callback preservation and a standalone
business connection component plus focused browser tests. Worker owns minimal
panel wiring and twelve-locale strings. Read only trusted served metadata to
show the supported action; allow applicable unnamed google_calendar grant only.
Bind explicit business target to owner, state/digest, PKCE, supported scopes and
safe same-business return; keep saved-instance context checks unchanged.
No fake instance IDs, global grant fallback, grant copying, schema mutation,
skill activation or probe bypass is allowed. Retain pending after cancelled,
failed or successful OAuth; the original explicit Save performs the resource
check. Exercise mock consent/callback, scope/owner/state/return tampering,
unsupported metadata, named grant exclusion and saved-instance regressions.
Obtain separate integration review after combined browser/build checks.

## Closure and final review

Update the integration contract's preview presentation and active-context snapshot,
preserving any superseded passage verbatim in the archive. Keep backend
resource-access refusal outside this change and preserve all reported limitations.
Run mechanical and keyword checks, explicit doc-critic including unchanged index
and scope declarations, then independent final review through the browser flow.
Only the checker may finalize the predeclared active-to-completed transition.
No commit, push or release is authorized for the worker. Real OAuth consent
and live grant changes are untested and require the user’s interactive consent.

## Risk and rollback

Incorrect value interpretation is prevented by strict shape checks and complete
exact details. UI regressions can be rolled back by restoring only task-owned
edits; stored pending operations and backend writes are unaffected. Build/browser
failure requires repair and rerun of affected checks before delivery.

## Verification receipts

M1 preview/error implementation passes all 28 desktop/mobile browser cases in
`tests/e2e/skills/pending.spec.js` and `readable-preview.spec.js`. The production
build succeeds; focused ESLint succeeds. The baseline mixed-preview case passes
after installing the missing Playwright browser binaries. Receipts are retained
outside the repository in `/tmp/readable-skill-preview/`.

M2 eligibility is deliberately narrowed to unsaved create proposals with no
instance ID and an applicable unnamed Google grant: an absent or explicitly empty
reference may use only an empty default. Named/default-named grants and edits use
the existing saved-instance path. This avoids guessing masked saved references.
The root verified that the existing server connect endpoint accepts the bound
businessId and empty grantName and needs no instance ID or API change.


## Integrated result

M1 and M2 integration reviews approve the implemented scope. The final focused
command runs all four affected browser specifications on desktop Chromium and
mobile WebKit: 110 passed. Focused ESLint and the production build pass.
Receipts: `/tmp/readable-skill-preview/combined-browser.log`, `combined-lint.log`,
`combined-build.log`, and checker `focused-output.json`.

The first candidate reused a retired catalogue route. A read-only TEST request
exposed its HTTP401 response, so the new action now uses the existing supported
apidomain catalogue endpoint (HTTP200, fourteen rows). The current real pending
operation and served row pass the unchanged eligibility helper. The existing
manual editor is outside that loader correction. The superseded combined run
was interrupted rather than being presented as success.

The reported TEST refusal has independent source and read-only evidence: one
active account-global grant, no active business grant, and a not_connected
resource probe. No credential columns were read for the retained count receipt.
Evidence remains outside repository source in `/tmp/mrcall-calendar-access/`.
Browser consent/callback tests are scripted. No real Google consent, provider
grant write, live Save/activation or deployment occurred. Checker finalization
requires the documentation critic and a separate final review.
