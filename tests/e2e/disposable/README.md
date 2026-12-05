# Disposable workflow infrastructure

- `npm run test:e2e:clients:isolated`: four owned-client create/edit/cancel/clear-IP cases.
- `npm run test:e2e:resellers:isolated`: one Admin-to-Admin impersonation-denial case, with independently verified actor/target roles and a non-Admin decoy. The reseller suite and full dispatcher provision it automatically.
- `npm run test:e2e:platform-support`: seven help/support cases, including synthetic image persistence and private/anonymous delivery checks.

`run-isolated-workflows-e2e.mjs` follows the existing funds/product runner architecture. It starts `WorkflowsFixture.php` using the sibling backend's guarded `scripts/ai/backend-test` (SQLite in memory), then exposes that app through a loopback HTTP broker. A scratch Next.js instance receives generated credentials and the broker URL. No environment files or live database settings are changed. The fixture binds `mikrotik.connect` to a mock service and fakes queues, notifications and HTTP for every request; local fake storage persists between requests inside the scratch directory.

The actual test connection is reused across fresh Laravel applications so persistence is tested through real controllers/services/validators. Multipart bodies become test-owned UploadedFiles, and streamed image responses return their real bytes. This fixture is not an endpoint mock or a skipped mutation suite. Both app and API origins are embedded in generated guard files and checked before mutations.

Set `WF_E2E_ARTIFACT_DIR` to retain private logs/results. The runner closes the broker and terminates its children in `finally`, then removes only its own scratch directory. No package installation is required. It uses the existing local registered tenant domains on ephemeral ports, never localhost authentication.

Four unit tests in `tests/unit/e2e/disposable-client-target.test.ts` verify matching app/API targets, reject stale app/API ports, and retain the explicit opt-in requirement. Do not replace these guards with permanent skips or manually attest that a live target is isolated.

The reseller role guard has five unit regressions in `tests/unit/e2e/disposable-reseller-target.test.ts`: accept the matching scratch target; reject changed app/API ports, missing opt-in, and a customer-data fixture. Browser assertions use fresh API roles and the browser proxy identity, not only the fixture metadata.
