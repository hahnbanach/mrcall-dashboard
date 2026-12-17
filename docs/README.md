# MrCall Dashboard — Documentation Index

<!-- doc-scope:start -->
Scope: Routes repository-wide dashboard architecture, development rules, integration guides, and work traces; application inventory belongs to the root AGENTS.md.
<!-- doc-scope:end -->

Entry point for this repository's documentation. Start here.

## Architecture and development

| File | Contents |
|------|----------|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Vue component map, Vuex store, routing and data flow |
| [system-rules.md](system-rules.md) | Tech stack, coding standards |
| [execution-plans/](execution-plans/) | One file per workstream; lifecycle lives in YAML frontmatter, never in prose |

## Guides

| File | Contents |
|------|----------|
| [development.md](development.md) | Commands, browser tests, deployment and related repositories |
| [active-context-archive.md](active-context-archive.md) | Historical snapshots, preserved verbatim; outside startup context |
| [active-context.md](active-context.md) | Current state, unresolved constraints and next actions |
| [briefs/](briefs/) | Workstream objectives and design decisions |
| [harness-backlog.md](harness-backlog.md) | Documentation maintenance decisions |

## Integrations

| File | Contents |
|------|----------|
| [integration/google-oauth.md](integration/google-oauth.md) | Google sign-in, per-skill calendar authorization (chat handoff and manual editor) and scope ownership |
| [integration/zylch-integration.md](integration/zylch-integration.md) | mrcall-agent integration: chat, installed-skill preview/Save/recovery and supported OAuth handoff |
| [integration/restaurant-booking.md](integration/restaurant-booking.md) | Restaurant bookings page: what it owns versus the skill form, the page switch, what every booking carries, staff warnings, call-back requests (apply, Undo), the StarChat routes it uses |
| [integration/whatsapp-cloud.md](integration/whatsapp-cloud.md) | WhatsApp page: when the channel and its menu entry exist, Meta's Embedded Signup as the browser runs it, the StarChat routes and answers it reads, what the Meta app must be configured with |

The call insights contract (what calls said: outcomes and the calls without a conversation, topics, quality signals,
assistants to review, call reports and their jobs, callers' requests by category, and the conversation list's own
resolution, message, booked, transferred and unanswered filters) is StarChat's own, read by
`src/utils/CallInsights.js`: its conversation-analytics API reference, §7-12, and its customer conversation API
guide, both in the StarChat repository. No copy of either lives here. A call's judgements, their corrections, undo
and queues, the caller rules, a category's requests, the access record and the conversation search's filters a
count opens are read by `src/utils/Classifications.js`, against StarChat's brief
`docs/briefs/2026-10-26-classification-feedback.md` and its routes (this repository's brief
[2026-10-27-classification-feedback](briefs/2026-10-27-classification-feedback.md) states which; its
[plan](execution-plans/2026-10-27-classification-feedback.md)).

- [Readable review and assistant Google connection](briefs/2026-10-26-readable-skill-preview.md)
  — [clean TEST delivery plan](execution-plans/2026-10-26-readable-skill-preview.md).

- [Analytics navigation and quality drill-down](briefs/2026-10-31-analytics-ux.md) —
  [plan](execution-plans/2026-10-31-analytics-ux.md): calls and counts open over the page, sticky headers and column
  help, the narrowed admin page, quality signals that explain themselves and lead to where they happened (StarChat's
  S1-S4, live since 9.34.128).

- [Dashboard load](briefs/2026-10-23-dashboard-load.md) — [plan](execution-plans/2026-10-23-dashboard-load.md): bundles
  gzipped (since `v2.2.47`); pages, locales and heavy libraries on demand, a splash and mounting without waiting for the
  router, one auth readiness with a claim check, the upload with retention and a per-environment cache header (since
  `v2.2.49`).

- [OAuth Google Sheets call log](briefs/2026-10-27-sheets-oauth-call-log.md) —
  [source plan](execution-plans/2026-10-27-sheets-oauth-call-log.md), account consent and editable post-call columns.

- [The `redirected` outcome](briefs/2026-11-02-redirected-outcome.md) — [plan](execution-plans/2026-11-02-redirected-outcome.md):
  StarChat insight version 8's `redirected` as a resolution, an outcome line and a request outcome, and `handed_over`
  labelled as staff.

- [Billing data chip](briefs/2026-11-04-billing-data-chip.md) — [plan](execution-plans/2026-11-04-billing-data-chip.md):
  the business card says whether the owner's billing data is entered, names what is missing, and links to the billing
  section.

- [Call id](briefs/2026-11-06-call-id-copy.md) — [plan](execution-plans/2026-11-06-call-id-copy.md): every call panel
  shows the call's id, its first 16 characters, and copies the whole id for StarChat's tools.

- [Caller checks corrected from the call view](briefs/2026-11-09-caller-checks-correction.md) —
  [plan](execution-plans/2026-11-09-caller-checks-correction.md): `caller_repeated` and `caller_unsatisfied` as chips,
  their cause and the call's subject (StarChat 9.34.131 or later); a call link without its business.

- [Dependency audit](briefs/2026-11-09-dependency-audit.md) — [plan](execution-plans/2026-11-09-dependency-audit.md):
  runtime first (`axios` 1.21.0, unused packages removed), then the development tools (`vite`, `webpack`, `vitest` 4);
  the residual advisories recorded.

- [Pricing plans, credits and trial copy alignment](briefs/2026-12-15-align-pricing-and-copy.md) —
  [plan](execution-plans/2026-12-15-align-pricing-and-copy.md): 12-locale alignment to website positioning (`2,500 / 5,500 / 17,000`
  credits, chat Before / After setup in Essential, `(on request)` qualifiers, two-step trial signup copy, `MrCall Desktop` removed from plan cards and tooltip).

## Quick context

- **Stack**: Vue 3, PrimeVue 4, Vuex, Firebase Auth, Axios, vue-i18n (12 locales)
- **Firebase**: always `talkmeapp-e696c` (shared with StarChat)
- **Backends**: StarChat directly for business CRUD, mrcall-agent for AI/chat only
- **Environments**: `.env.development`, `.env.test`, `.env.beta`, `.env.production`
- **Key env vars**: `VUE_APP_STARCHAT_URL`, `VUE_APP_ZYLCH_URL`, `VUE_APP_MRZ_DOMAIN`
- **Dev**: `npm run serve` (:8080)

Cross-repo facts (architecture spanning repos, incident log, operator access)
live in `~/hb/docs/`, not here.

- [Chat skills production release](execution-plans/2026-10-29-chat-skills-production.md) — verified backend and dashboard promotion of the tested booking/Sheets flow.
