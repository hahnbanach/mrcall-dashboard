---
status: completed
owner: Platform Lead (Hahn Banach)
brief: ../briefs/2026-12-15-align-pricing-and-copy.md
created: 2026-12-15
---

# Plan: Align Dashboard Pricing Plans, Credits & Trial Copy to Website Messaging

Brief: [2026-12-15-align-pricing-and-copy.md](../briefs/2026-12-15-align-pricing-and-copy.md).

## Dependencies & Worktree Safety

- Implement exclusively in clean worktree `/home/mal/worktrees/mrcall-dashboard-copy-align` on branch `v2.2` (branched from `origin/v2.2` at `ab6df49`, above live `v2.2.59-production` tag `d09c2a0`). Never modify `/home/mal/hb/mrcall-dashboard` (`v2.1`).
- Commit brief + plan in their own separate commit on `v2.2` after receiving `APPROVED` from the independent plan reviewer, before modifying `src/i18n/locales/*.json`.
- Deploy tags in order: push `v2.2` -> tag `v2.2.60-test` -> verify live test bundle -> tag `v2.2.60-beta` + `v2.2.60-production` -> verify live production bundle.

## Steps

### D1. Update all 12 locale files (`src/i18n/locales/*.json`)

Across `da-DK`, `de-DE`, `el-GR`, `en-US`, `es-ES`, `et-EE`, `fi-FI`, `fr-FR`, `it-IT`, `nb-NO`, `nl-NL`, `sv-SE`:
1. `views.onboarding.chooseplan.plans`:
   - `essential` (`plans[0]`):
     - `items[0].value` -> native localized `"2,500 credits (~100 min) of Basic AI (approx. 50 calls)"`.
     - `items[1].value` -> native localized `"Quick chat-based setup with Before / After preview and browser voice test"`.
     - Remove trailing `MrCall Desktop` item from `items`.
   - `starter` (`plans[1]`):
     - `items[0].value` -> native localized `"5,500 credits (~220 min) of Advanced AI (approx. 110 calls)"`.
     - Update external call-transfer item (`The assistant transfers calls to extensions or phone numbers`) to end with localized `(on request)` / `(su richiesta)`.
     - Remove trailing `MrCall Desktop` item from `items`.
   - `professional` (`plans[2]`):
     - `items[0].value` -> native localized `"17,000 credits (~680 min) of Advanced AI (approx. 340 calls)"`.
     - Update external data read/write + 2h consulting item to end with localized `(on request)` / `(su richiesta)`.
     - Remove trailing `MrCall Desktop` item from `items`.
2. `views.onboarding.chooseplan.advisor.callVolumeOptions`:
   - `low`: native localized `"Up to 50"`
   - `medium`: `"50–150"`
   - `high`: `"150+"`
3. `views.sign.signup.benefit1`:
   - Replace `"Free 7-day trial, no credit card required"` (and Italian equivalent) across all 12 locales with native localized `"Free browser test without card + 7-day phone trial when choosing a plan"`.
4. `mrcallCredits.tooltip`:
   - Remove `Configurator chat` and `MrCall Desktop` wording while keeping `{factor}` intact across all 12 locales: native localized `"A phone call burns ~{factor} credits per minute, scaled by AI voice usage."`.

### D2. Verification & Build Gates

1. Run Python verification script checking all 12 locales: valid JSON, preserved key structure relative to `HEAD` per locale, `{factor}` in `mrcallCredits.tooltip`, `{amount}` in `mrcallCredits.debtNotice`, zero `"MrCall Desktop"`, zero `"no credit card"` / `"nessuna carta"` in `signup.benefit1`, updated credit allowances (`2,500`/`5,500`/`17,000` localized with native thousands separators and `~100`/`~220`/`~680` min).
2. Run `npx vitest run` (all unit specs green) and `npm run i18n:report`.
3. Run `NODE_ENV=production BABEL_ENV=production ./node_modules/.bin/vue-cli-service build --mode production --dest dist` and assert zero `"MrCall Desktop"` occurrences in `dist/js/`.
4. Commit `src/i18n/locales/*.json` explicitly on `v2.2`.

### D3. Rollout, Live Bundle Check & Closure

1. Push `v2.2`, tag `v2.2.60-test`, watch GitHub Actions workflow, verify `https://dashboard-test.mrcall.ai` bundle via `curl`.
2. Tag `v2.2.60-beta` and `v2.2.60-production`, watch GitHub Actions workflows, verify `https://dashboard.mrcall.ai` bundle via `curl`.
3. Sync the managed `<!-- mrcall-ai-kit:delivery:start --> ... <!-- mrcall-ai-kit:delivery:end -->` block in `AGENTS.md` to the canonical template (leaving dashboard rules untouched), reconcile `docs/active-context.md`, `docs/README.md`, `docs/integration/zylch-integration.md` (earlier line 258 `MrCall Desktop` mention, reconciled at lines 255–257), and this plan (`status: completed`); run full `doc-check.py --completion` closure (`init` -> `startup` -> prior `result` -> `impact` -> `reconciliation` -> `focused` -> `mechanical` -> `snapshot` -> fresh `doc-critic` -> `check --phase pre-review` -> separate fresh `final-review` -> `check` -> `finalize`), commit & push `origin v2.2`, then remove the worktree cleanly.

## Rollback

- Fastest production restore: tag known-good `v2.2.59-production` commit `d09c2a0` as `v2.2.61-{test,beta,production}` and push (existing `scripts/deploy-assets.sh` keeps superseded assets for 14 days).
- Clean source revert: `git revert <locale-commit>` on `v2.2`, re-run D2 gates, push `v2.2`, and tag `v2.2.61-{test,beta,production}`.
