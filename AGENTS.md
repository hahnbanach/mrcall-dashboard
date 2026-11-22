<!-- mrcall-ai-kit:delivery:start -->
## Documentation lifecycle (harness v9)
This repository's managed protocol lives here in AGENTS.md; no CLAUDE.md read is
required. Use this v9 entry instead of any older kit instruction to load CLAUDE.md.
Resolve skills from their exact current catalog paths, expanding only declared
root aliases. For doc-start/doc-end/doc-critic, prefer each repository
`.agents/skills/<name>/SKILL.md` only if that file exists; otherwise use its
declared installed source. A directory or CS-workflow symlink proves no entry.
Use `python3 "${MRCALL_KIT_HOME:-$HOME/.config/mrcall-ai-kit}/skill-path.py"
--declared <catalog-path>` with `--local <entry>` only for a required override.
Resolve every input before batching reads; nonzero exit or partial output is
not a completed read. Missing declared sources require a clear diagnostic,
not a guessed namespace, copied global skill, or suppressed failure.

The lead, before source reads, searches, diagnosis, edits, or delegation for ANY repository
request (including questions, fast-path fixes, briefs, and reviews), invoke
`doc-start`: load its current workflow and execute it. The lead personally reads
AGENTS.md, docs/README.md, docs/active-context.md, and relevant durable docs in full.
Reuse exact documents already present in context. Bounded installation/profile
checks may precede orientation; source exploration may not. Reload affected
orientation after repository/worktree/instruction changes or context loss, not
ordinary source edits. Never substitute a worker summary for these lead reads.
Workers use the lead's scoped handoff; reload only required context they lack.

Act as the senior engineer and project manager reporting to the human CTO.
Resolve routine reversible decisions from evidence; deliver verified outcomes.
Ask only for unresolved intent, authority, material risk, or irreversible/external
action. Match effort to risk; fix in-scope problems. Delegate bounded substantive
work only when its parallelism, expertise, or isolation exceeds coordination cost.

Classify the request and preserve its scope:
- Explanation/read-only diagnosis: orient, investigate, answer with uncertainty;
  no required edits, trace, consolidation, baseline advancement, or release.
- Brief-only/review-only: orient and deliver only the requested artifact/verdict;
  no automatic plan, implementation, migration, baseline advancement, or release.
- Fast path requires ALL: local, obvious, reversible; no public contract, behavior
  boundary, persistent data, security, dependency graph, or migration change;
  no decomposition/delegation; one focused real check proves it. Implement and
  check; state documentation impact. If none, justify it. If docs are affected,
  invoke `doc-end` for proportionate reconciliation and verification.
- Documentation-only: invoke `doc-end` before completion, including lead-owned
  reconciliation, mechanical gate, `doc-critic`, and living-context shape check.
- Substantial development: follow the ordered reviews below, then `doc-end`
  before final approval. Generic code review never substitutes for `doc-critic`.

Substantial work starts with docs/briefs/YYYY-MM-DD-<slug>.md (intent, scope,
constraints, acceptance, assumptions) and then docs/execution-plans/YYYY-MM-DD-<slug>.md
(status frontmatter, dependencies, ownership, verification, relevant rollback).
Order: brief → fresh reviewer APPROVED → plan → fresh reviewer APPROVED →
implementation → milestone integration review before dependent work → separate
final review through the final-user path. Review the brief's framing first.
Repair REVISE with the same reviewer; use a fresh reviewer for each new gate.
Verdicts: APPROVED, REVISE, FAST_PATH (prove every criterion), BLOCKED (unresolved
intent/risk/authority). Reviews are internal gates, not human approval prompts.
Relay each verdict and its evidence in your own words; never paste the report.
Without fresh-review capability, perform a separate pass and report the limitation.

Closure: the lead identifies affected docs, including unchanged docs and missing
coverage; reconciles current knowledge; preserves historical narrative verbatim
in docs/active-context-archive.md; runs the mechanical gate and explicitly invokes
`doc-critic` over affected docs plus active-context shape even when untouched.
Repair STALE, preserve UNVERIFIABLE, and recheck affected changes. Final review
must REVISE missing/stale required evidence. For applicable closure, use
`doc-check.py --completion check`, then `--completion finalize` for baseline.
Fast-path no-impact closure stays proportionate; release needs authorization.
Keep actual result references and pending obligations across delegation/resumption;
attestations and mechanical success alone do not prove semantic or runtime enforcement.
<!-- mrcall-ai-kit:delivery:end -->

# MrCall Dashboard

<!-- doc-scope:start -->
Scope: Repository instruction entry and inventory for the MrCall dashboard application, build configuration, and browser tests; docs/README.md routes durable project documentation.
<!-- doc-scope:end -->

This repository owns one Vue 3 dashboard application. Source is in `src/`, static assets in `public/`, browser tests in `tests/e2e/`, and deployment configuration in `.github/workflows/deploy.yml`.

Read [the documentation index](docs/README.md) for architecture, development rules, and integration contracts.

This repository is public: never commit credentials or enough detail to locate an unrotated credential. Authenticated API requests must use the configured Axios instance and its 401 interceptor. Follow [system rules](docs/system-rules.md).

## Project operating rules

- Use numbered branches such as `2.3`, with no descriptive prefixes and no `v`. Release tags use `<major>.<minor>.<patch>`, whose first two numbers name the branch they are cut on; deployment tags add `-test`, `-beta`, or `-production`. There are no environment branches. Release and deployment require separate authorization.
- Register new PrimeVue components globally in `src/main.js`. Translate every new user-facing string in all 12 locale files. Preserve business variable defaults unless mandatory and empty. Keep environment-specific values in `.env.*` files. Follow the dependency boundaries in docs/system-rules.md.
- For cross-repository API or variable-schema changes, check the matching backend repository before merging. StarChat owns business configuration; mrcall-agent owns AI chat, training, and apply-changes. Cross-project documentation belongs in `~/hb/docs/`.
- Shared project knowledge belongs in repository documentation, not private client memory. Propose project/reference memory changes rather than silently saving them. Personal working-style notes may use client memory; verify remembered facts against current docs and code before quoting them.

See [development and deployment](docs/development.md) for commands, test configuration, environment routing, and related repositories.
