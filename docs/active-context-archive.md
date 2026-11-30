## 2026-11-30 — Pre-publication skill candidate snapshot

---
doc_baseline_commit: 59a798bd92372ad593f989245588cc09790eb94f
doc_baseline_date: 2026-10-26
---

# Active Context

Scope: Current dashboard operating state, unresolved verification limits, and immediate next actions; durable contracts live in the indexed documentation.

## State now

Configure via chat supports ordinary and installed-skill proposals, explicit
Save, persisted discard and uncertain-write reconciliation. Skill proposals use
a readable localized summary with explicit proposed activation state, and exact
values remain under collapsed technical details. Resource-access refusals use
safe skill labels and connection/permission guidance rather than raw IDs.

The new pre-Save Google action targets an eligible unsaved, unnamed business
grant while retaining the original Save resource check. Account-level Google
authorization remains separate. Existing saved-instance authorization is
unchanged. See the [integration contract](integration/zylch-integration.md) and
[readable-preview plan](execution-plans/2026-10-26-readable-skill-preview.md).

The combined preview, pending/recovery and both authorization paths pass 110
local desktop/mobile browser checks, focused lint and a production build.
Google consent and backend responses in these browser checks are scripted.
Read-only TEST checks confirm the supported catalogue and current pending
proposal are compatible with the same eligibility helper, and that the reported
assistant has no active business grant despite an active account-level grant.
No real consent, grant write, live Save or activation is verified. These changes
remain local and unreleased.

## Unresolved

The existing AI chat SSE client uses native fetch and bypasses the required
Axios 401 interceptor; see [harness-backlog](harness-backlog.md). Real model
quality, actual Google consent/provider grants and deployed compatibility are
not established by local acceptance.

## Next

Release and deployment require separate authorization. Preserve uncertain
pending attempts on rollback. Resolve the SSE interceptor discrepancy in its
separately scoped application task.

# Active context archive

Historical snapshots preserved verbatim, newest first. This cold storage is not
startup context; it records prior state without making current capability claims.

## 2026-10-26 — Before readable preview and business authorization

Configure via chat supports ordinary and installed-skill proposals with readable
before/after preview, explicit Save, persisted discard and uncertain-write
reconciliation. Saved instances can open the existing supported Google Calendar
authorization editor with bound business/grant/owner/state and safe return.
The manual skill editor remains a separate flow. See the
[integration contract](integration/zylch-integration.md) and
[workstream plan](execution-plans/2026-10-08-agent-skills-chat-configuration.md).

Local desktop Chromium/mobile WebKit checks pass 20 pending and 50 OAuth cases;
the production build passes. An actual local browser/backend connected to
StarChat test passes disabled GenColor label Save/readback/restoration with
siblings and grants unchanged. Model replies are scripted; OAuth exchanges in
the focused browser cases are mocked. These changes remain local and unreleased.

## 2026-10-08 — Documentation bootstrap snapshot

---
doc_baseline_commit: 59a798bd92372ad593f989245588cc09790eb94f
doc_baseline_date: 2026-10-08
---

# Active Context

<!-- doc-scope:start -->
Scope: Current dashboard operating state, unresolved verification limits, and immediate next actions; durable contracts live in the indexed documentation.
<!-- doc-scope:end -->

## State now

- This repository owns the MrCall dashboard Vue 3 application, its configuration, and Playwright tests.
- Package scripts use Vue CLI for development and production builds.
- Existing architecture, development rules, and integration guides are indexed in docs/README.md.
- The baseline identifies the existing repository commit; local bootstrap edits are not part of that commit.

## Unresolved

- The AI chat SSE path uses native fetch and bypasses the required Axios 401 interceptor; see docs/harness-backlog.md.
- Client runtime compatibility and deployed backend behavior are not evaluated by the documentation migration.
- Application build and browser tests have not been run during this documentation bootstrap.

## Next

- Run doc-start before repository development.
- Resolve the authenticated SSE interceptor discrepancy in a separately scoped application task.
