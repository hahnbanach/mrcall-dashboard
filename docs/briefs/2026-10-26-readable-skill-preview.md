# Readable pending skill changes

## Intent

The configurator currently exposes instance IDs, raw enum values, JSON schedules,
and repeated empty Before values when proposing a new skill. Customers need a
concise review of what they are about to save without losing access to exact
values or uncertain-write recovery controls.

## Scope and constraints

Change the dashboard pending skill presentation and add an explicit supported
business-scoped Google authorization action before Save. Keep ordinary proposals,
backend payloads, authoritative pending snapshots, Save/discard/reconciliation,
and existing saved-instance authorization handoffs unchanged. Preserve the existing dirty
working tree. Use served skill and field labels, not calendar skill IDs or a
second schema catalogue. Render human values when their shape is unambiguous:
booleans, primitives, and complete weekly schedule objects. Unknown structured
values and raw identities remain available under a native disclosure closed by
default. Do not invent meaning for unknown enum strings such as ranges.

The main card shows the served skill title, translated operation description,
explicit enabled/disabled/unchanged-or-unknown status and meaningful labelled
fields. New creates omit meaningless Before dashes; edits preserve before/after
semantics. A summary tells the user when additional settings are in details.
No HTML rendering of served strings. All new UI strings cover all twelve locales.
Save refusals identify the affected skill by its safe label and explain the
generic resource_access_refused code as an access/connection/permissions issue;
raw operation IDs and codes are available only in collapsed technical details.
Do not infer a specific provider or a missing Google login from that generic code.

## Acceptance

- The supplied appointment example shows weekday hours, 15-minute duration,
  two-hour notice, chosen calendar, and confirmation as readable labelled values.
- No raw JSON, ranges token, draft ID or instance ID is visible before opening
  details. Disabled is explicit, and missing activation state is not guessed.
- Complete technical before/after fields remain inspectable, including unknown
  fields; operation IDs continue to bind existing actions.
- Existing mixed Save, conflict and uncertain-create browser checks still pass.
- Focused desktop and mobile browser checks exercise summary, disclosure,
  localization, safe text rendering and unchanged Save request. Production build
  succeeds. No live Google or model calls are needed for this display change.

## Assumptions and limits

The backend already provides safe projections and localized labels; it does not
provide typed enum labels in pending preview. Therefore opaque lowercase mode
values belong in details rather than receiving fabricated translations. This
work explains but does not resolve or mask the separately reported
resource_access_refused Save error; its pending operation remains retained. Release is separately authorized.

## Pre-Save business authorization

The separate Save diagnosis establishes that an account-level Google connection
does not authorize a business skill. The reported TEST operation was refused
with probe code not_connected: the existing active Google grant has empty
business scope, and no grant exists for the selected business. StarChat intentionally requires the exact
business scope; no account-global fallback or token copying is allowed.
Offer an explicit “Connect Google for this assistant” action before Save when
trusted catalogue metadata confirms an applicable google_calendar OAuth field
for a pending skill. The action connects the business-wide empty grant reference,
without fabricating a saved instance ID or changing pending skill parameters.
Named grants remain separate and must not be silently rebound.

Extend the existing GoogleAuthFlow context with an explicit business target,
owner/state/digest/PKCE/scope binding and safe same-business return. Existing
saved-instance checks remain. The existing callback sends businessId and an
empty grantName to the supported connect endpoint; it does not write skill
configuration or enable anything. The user must still explicitly Save and pass
the original resource probe. Do not claim connection or calendar access merely
from returning from consent. Failed, cancelled or owner-changed flows fail closed
and retain the pending proposal.

Acceptance additionally requires scripted browser consent/callback coverage for
the explicit business action, exact business/grant payload, unknown/unsupported
metadata refusal, named grant exclusion, tampered state/return/owner rejection,
and unchanged saved-instance authorization tests. No real Google consent, grant
write or live activation is authorized; this limit must remain explicit.
The parent owns authentication implementation and its tests; the UI worker owns
preview, minimal panel wiring and translations.
