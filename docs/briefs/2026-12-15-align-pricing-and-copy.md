# Brief: Align Dashboard Pricing Plans, Credits & Trial Copy to Website Messaging

- **Date:** 2026-12-15
- **Owner:** Platform Lead (Hahn Banach)
- **Target Branch:** `v2.2` (`v2.2.60-test` -> `v2.2.60-beta` -> `v2.2.60-production`)
- **Meta Reference:** `/home/mal/hb/docs/briefs/2026-12-15-dashboard-and-legal-alignment.md` (`APPROVED` by `f9d62122`)

## Intent

Align all 12 dashboard locale files (`src/i18n/locales/*.json`) with live website SaaS positioning (`https://www.mrcall.ai`):
- Remove `"MrCall Desktop: ... (incluso/included)"` from `essential`, `starter`, and `professional` plan cards (MrCall Desktop is now positioned exclusively on the website as a bespoke MCP consultancy blueprint, never bundled into self-serve phone plans).
- Align credit allowances and minute estimates to StarChat's real `template.json` packs (`2,500 credits (~100 min)`, `5,500 credits (~220 min)`, `17,000 credits (~680 min)`).
- Highlight quick chat-based setup with Before / After preview and browser voice test inside Essential, qualify external call transfer (Starter) and external source read/write + 2h consulting (Professional) as `"on request"` / `"su richiesta"`, update advisor call-volume brackets (`Up to 50`, `50–150`, `150+`), replace misleading `"Free 7-day trial, no credit card required"` signup copy (`views.sign.signup.benefit1`) with accurate two-step trial wording (free browser test without card + 7-day phone trial when choosing a plan), and remove `"MrCall Desktop"` / chat token-consumption wording from `mrcallCredits.tooltip` while preserving `{factor}`.

## Scope & Constraints

- Files modified for product behavior: strictly `src/i18n/locales/{da-DK,de-DE,el-GR,en-US,es-ES,et-EE,fi-FI,fr-FR,it-IT,nb-NO,nl-NL,sv-SE}.json`.
- Documentation harness maintenance: update the managed `<!-- mrcall-ai-kit:delivery:start --> ... <!-- mrcall-ai-kit:delivery:end -->` block in `AGENTS.md` (preserving all dashboard rules below it) plus leaf docs in `docs/` (`briefs/`, `execution-plans/`, `active-context.md`, `README.md`, `integration/zylch-integration.md`) so `doc-check.py --completion` passes cleanly without template drift.
- No Vue template, Vuex store, or API client changes required (`OnboardingChoosePlan.vue`, `WizardConfiguration.vue`, and `Signup.vue` bind locale entries dynamically).
- Do not modify `/home/mal/hb/mrcall-dashboard` (`v2.1`).

## Acceptance Criteria

1. Fresh plan reviewer approves the leaf plan & brief before editing `src/i18n/locales/*.json`, and brief + plan are committed separately first on `v2.2`.
2. All 12 locale JSON files parse cleanly, preserve identical key structure (outside intentional item list edits), retain `{factor}` in `mrcallCredits.tooltip` and `{amount}` in `mrcallCredits.debtNotice`, contain `0` occurrences of `"MrCall Desktop"`, contain `0` `"no credit card"` / `"nessuna carta"` promises in `views.sign.signup.benefit1`, carry aligned `2,500 / 5,500 / 17,000` credits (`~100 / ~220 / ~680` min) + chat Before/After + localized `(on request)` qualifiers + `50 / 50–150 / 150+` call-volume brackets.
3. `npx vitest run`, `npm run i18n:report`, and `NODE_ENV=production BABEL_ENV=production ./node_modules/.bin/vue-cli-service build --mode production --dest dist` pass cleanly with `0` `"MrCall Desktop"` occurrences in emitted `dist/js/*`.
4. Fresh milestone integration reviewer returns `APPROVED`.
5. `v2.2.60-test`, `v2.2.60-beta`, and `v2.2.60-production` deploy cleanly and live JS bundles at `https://dashboard-test.mrcall.ai` and `https://dashboard.mrcall.ai` verify aligned strings.
6. Leaf documentation closure completes cleanly with fresh `doc-critic`, separate fresh `final-review`, and `--completion finalize` passing `doc-check.py --json`.
