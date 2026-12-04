# AUTHENTICATION-001 — Authentication

- Status: Source-inventoried draft; business and detailed backend review pending; four staff-session regression slices implemented (the complete draft scenarios remain unverified).
- Date: 2026-11-12.
- Workflow: investigate → specify → review → implement → verify.
- Scope routes: `/client/login`, `/login`, `/admin`, `/forgot-password`, `/reset-password`

## Source evidence and investigation limits

Pages and nearest feature files were statically inventoried. The evidence file records literal fields, permission checks, API templates and matching backend route declarations. These are observed references, not proof of active UI reachability, effective middleware, valid payloads or approved behavior. Detailed controller/service/validator and business review remains required before implementing ambiguous cases. Do not invent CRUD for read-only screens.

- [Source trace](source-evidence.md)
- Existing unit candidates: `tests/unit/auth/login-form.test.tsx`, `tests/unit/auth/client-login-form.test.tsx`, `tests/unit/client-area/client-dashboard-payment-card.test.tsx`, `tests/unit/client-area/client-account-page.test.tsx`, `tests/unit/client-area/client-dashboard-info.test.tsx`, `tests/unit/client-area/traffic-report-format.test.ts`, `tests/unit/client-area/client-invoice-row-actions.test.tsx`, `tests/unit/client-area/client-invoice-columns.test.tsx`

## Personas, fixtures, and review

Use dedicated test database/cache/storage/queue, tenant A and B registered hosts, full-feature actor, restricted/read-only actor, reseller/zone actor when applicable, and subscriber owner/non-owner for portal features. Public pages use anonymous contexts. Seed known included/excluded rows, stable identifiers and relation IDs; create test-owned mutation fixtures per worker with failure-safe cleanup.

Record exact required fields/defaults/validation boundaries and permissions from source trace, then verify them against Laravel requests/resources/services. Decide dependencies, duplicate handling, relation ownership, monetary units, date boundaries and failure recovery. Selectors/API templates are clues, not new endpoint definitions. Cross-tenant direct API enforcement needs backend tests as well.

For money/stock/subscription/permissions/identity changes, approve independently calculated expected effects before implementation. Use sandbox/fake router, provider, payment and notification adapters; never send real customer messages or mutate real devices. Coordinate backend/browser Asia/Dhaka time. Generated auth state is secret and stays out of commits/artifacts.

## Feature-specific acceptance scenarios

- FT006-01 [P0, pending review]: Staff and subscriber valid/invalid login, redirect callback and legacy login routes honor identity type and host.
- FT006-02 [P1, pending review]: Logout, expiry, reset-password valid/expired/reused token and change credentials enforce approved session lifecycle.
- FT006-03 [P0, pending review]: Same username on two tenant hosts resolves intended account; callback URL cannot produce unsafe external redirect.
- FT006-04 [P1, pending review]: Open every scoped route as intended actor, assert named feature-specific content and seeded identity/value, then reload; a visible body or HTTP200 alone is insufficient.
- FT006-05 [P1, pending review]: For each actually exposed create/edit/save form: valid payload persists after fresh read/reload; edit hydrates saved relations before changing them, cancel leaves saved state unchanged.
- FT006-06 [P1, pending review]: Required/invalid/boundary input stays recoverable with approved field errors; server rejection and delayed save produce no false success or duplicate persisted mutation. Use exact feature fields/constraints from reviewed schemas.
- FT006-07 [P0, pending review]: For each exposed capability, test allowed actor and separately denied actor, including direct URLs/API calls; absent menu/button does not prove backend protection. Public pages must remain available without inventing staff permissions.
- FT006-08 [P0, pending review]: Known foreign tenant/owner identifiers cannot expose or mutate protected data or relations; identity switch/back/reload cannot restore previous user data. Public-host data is isolated by approved host rules.
- FT006-09 [P1, pending review]: Controlled delay/failure/empty response has distinct truthful loading/error/no-data state; retry recovers and stale earlier responses cannot replace latest selection.
- FT006-10 [P1, pending review]: Rapid submission/retry and interrupted session do not duplicate side effects or record them under a subsequent user. For read-only features assert no mutations are offered rather than fabricate an action.
- FT006-11 [P2, pending review]: Representative mobile width, keyboard, English/Bangla and light/dark checks keep actual primary controls usable; inspect exported/printed artifacts where present instead of treating screenshot existence as correctness.

## AI implementation handoff / done criteria

Review exact feature fields, source-linked backend contracts and domain decisions first. Split multi-surface/financial cases into independent Given/When/Then tests and expand the coverage register before coding. Do not count generic draft cases as implemented coverage. Shared prerequisites: strict login assertion, validation-safe submit helper, persona sessions, isolated fixture cleanup and controlled integrations. Preserve existing uncommitted work.

Use semantic locators scoped to correct row/dialog and exact UUID/relation types. Next.js server-action outbound calls cannot be intercepted with browser page.route; use real isolated backend or a server-reachable stub. No fixed sleeps, swallowed errors, first-option guesses, unconditional skips, production calculation helpers as expected answers, or weakened assertions to accept defects.

Each case needs reviewed expected values, linked spec/test title, executed run evidence and final status. Blocked/skipped/failing cases remain uncovered. Document backend contract/security gaps separately. Run appropriate checks and record environment/commands/results/artifacts and .ai/report.md. No installs/push/deploy without required approval.

## Reviewed staff-session regression slices — 2026-12-04

The user authorized repairing Playwright authentication while preserving the implemented staff logout/browser-close feature. `tests/e2e/clients/staff-session.spec.ts` adds four narrowly scoped FT006-02 slices:

- Given a real UI login in the current tab, reload and open a second tab while the first remains open; both must retain the same verified username/company.
- Given two independently signed-in contexts, including a mobile context, sign out of one; the original context must remain authenticated after reload.
- Given an authenticated test page, use the real Sign out action; reopening/reloading the dashboard must remain at staff login and the protected profile proxy must return 401. Fixtures must not log back in automatically.
- Given browser-close logout already enabled, close every authenticated tab/context, then reopen with only old cookies in memory; the application must sign out, show staff login after reload, and deny the protected proxy. Do not inject sessionStorage markers or change the setting.

Run with `E2E_TENANT=cp npx playwright test --config=playwright.clients.config.ts --project=clients-chromium staff-session.spec.ts`. Four cases passed on local CP with its existing browser-close setting enabled; see `.ai/report.md` for current branch and private artifacts. No application changes were required. This is browser-context closure/reopen coverage, not real OS crash/session-restore coverage.

The parent FT006-02 retains pending review/draft status because expiry, password resets and credential-change variants are not covered by these slices. Other draft authentication scenarios are unchanged.
