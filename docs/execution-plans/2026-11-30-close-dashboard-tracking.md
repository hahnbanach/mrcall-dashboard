---
status: completed
created: 2026-11-30
brief: ../briefs/2026-11-30-close-dashboard-tracking.md
---

# Close Dashboard and Tracking

## Approved basis and ownership

The approved brief SHA-256 is
`08d003b5a153238c25b83130d7fbf952f10220dc27ef557aca484209c0c773fd`.
Its immutable approved copy and actual report are retained under
`/tmp/dashboard-tracking-close-20261130/brief-review/`. The lead owns mutations,
current/history decisions and publication. A read-only verifier checks the existing
Dashboard candidate and runs its actual browser/build/lint path. Fresh reviewers
cover this plan, milestone M1 and final readiness; a separate critic covers docs.

## M1 — Verified preservation and candidate

1. Retain original HEAD recovery refs, indexes, staged/unstaged patches and archives
   of all 240 starting entries. Verify exact archive contents, symlinks and deletions.
   Actual safe pulls use --no-rebase --ff-only with autostash disabled and succeed
   for both existing upstreams. No stash or force push is used.
2. Create a local-only Tracking preservation branch/worktree at original HEAD and
   commit only the original five-line CLAUDE orientation addition using an explicit
   path. Verify the preserved blob against the original archive. Never publish it.
3. Verify Dashboard's complete existing application/test candidate and actual
   caller wiring. Restore declared dependencies with npm ci if absent, without
   source/lock edits. Run production build, focused ESLint without fixes, and all
   four affected Playwright specs on desktop Chromium and mobile WebKit. Limit
   workers and intercept external writes/analytics. Keep real consent/provider/
   activation/deployment limitations explicit. A demonstrated in-scope defect is
   repaired before the candidate is called ready; broader features remain outside.
4. Obtain a fresh M1 integration review over preservation, original/current source
   identity, actual UI checks, privacy and the proposed per-path dispositions.
   This approval precedes primary Tracking restoration/exclusions and source commits.

## M2 — Reconcile and version

1. Guard current Tracking bytes/index/HEAD against captured state. Restore only
   CLAUDE.md to its exact canonical HEAD after verified preservation. Keep the
   unsupported legacy profile and all other tracked bytes identical to published
   main; no migration, consolidation or legacy baseline advancement is claimed.
2. Retain the 193 exact untracked runtime/environment paths in place under local
   Git exclusions. Verify every hash/symlink, including nine empty snapshots.
   Do not ignore any currently tracked snapshot, source or maintained document.
3. Version Dashboard's coherent existing source, tests, completed trace and already
   applied v9 documentation as explicit source/documentation cohorts. Reconcile
   current docs to actual current verification and publication readiness. Retain
   old narrative verbatim. Do not claim deployment or live provider acceptance.
4. Run doc-end in Dashboard: lead impact/current-history decisions, mechanical
   gate, explicit doc-critic including unchanged affected contracts and context
   shape, real focused check, then separate fresh final review. Use checker
   completion check/finalize for baseline and this plan's active-to-completed
   transition only after approval. No Tracking docs changed means no migration
   or unsupported doc-end is implied by the canonical Git restoration.

## M3 — Publish and read back

After final approval and checker finalization, commit only the approved metadata
changes. Pull safely again; if upstream advances, retain and reconcile the change
before normal nonforcing publication. Push Dashboard v2.1, its existing maintained
branch, and read back its exact remote tip. Tracking main must remain at its
published canonical tree and its current remote is verified. No tag or deployment.
Confirm both primary trees clean, all 240 original dispositions recoverable,
Tracking's runtime files unchanged, and private preservation branches unpublished.
Retain private final receipts and report exact commits and verification limits.

## Recovery and concurrency

Private originals live under
`~/.local/share/mrcall-workspace-reconciliation/2026-11-30-dashboard-tracking/`.
Guard hashes/index/HEAD before any removal or restoration. New concurrent changes
are preserved and classified. Only explicit staged paths enter a commit; verify
that no foreign staged path is included. Runtime services, cron, pauses, credentials
and databases stay untouched. Reconstruct original Tracking source from its local
preservation commit and data/index from the verified archive if recovery is needed.

## Execution evidence

M1 is independently APPROVED. All 240 initial entries remain recoverable:
239 existing files/symlinks and the original Dashboard CLAUDE deletion. Both
safe pulls succeed. Tracking's original header is preserved exactly in local
unpublished commit 80d5d5b7ba64c17a344eab53e0d69875c74d7db9.

Fresh browser execution exits zero with 110 successes: 55 desktop Chromium and
55 mobile WebKit, no skipped, unexpected or flaky cases. Production build and
focused source ESLint exit zero. The complete 31-file source/test candidate remains
byte-identical; 70 new locale keys across twelve locales pass structural and
placeholder checks. Initial missing dependencies/browser revisions are repaired
through declared installation, not product changes. Actual receipts are retained
under /tmp/dashboard-tracking-close-20261130/checks/.

Tracking main has clean Git state and the exact published tracked tree. Its 193
runtime/environment inputs retain their bytes, symlink targets and paths under
exact local exclusions. All five tracked snapshot fixtures remain tracked. Its
legacy v3 documentation is unchanged; no migration, consolidation or baseline
advancement is claimed. Dashboard documentation keeps actual local acceptance
separate from live provider/backend/deployment and translation-semantic limits.
Old context narrative and prior archive bytes remain preserved verbatim, except
that historical scope-marker metadata is omitted from the inserted snapshot.
Documentation critic, final approval and checker finalization precede publication.
