# Platform support browser tests

`npm run test:e2e:platform-support` runs all seven cases through the disposable workflow runner. The standard all-suite command uses this same runner for platform support.

The runner starts a real Laravel Pest application on SQLite `:memory:`, a scratch Next.js checkout, generated CP/MK staff credentials, a loopback request broker and private scratch storage. It fakes queues, notifications, outbound HTTP and the router connection. Synthetic image bytes travel through the browser, Next upload proxy, Laravel validation/storage and authenticated delivery route. Multipart uploads and streamed responses are handled by the test broker. The database and scratch files are removed after the run.

`E2E_PLATFORM_SUPPORT_DISPOSABLE=1` alone is insufficient: the runner supplies a fixture file containing the initialized database identity, synthetic-image/no-customer-data flags, and matching `baseURL`/`backendURL`. The loader rejects a mismatched origin/API, so an old file cannot enable writes to the live app. Direct execution of the isolated Playwright project without this environment still fails its guard.

Use `WF_E2E_ARTIFACT_DIR=/private/path npm run test:e2e:platform-support` for private reports. No real staff/customer records, routers, support threads or files are changed. These broker tests do not prove real database concurrency or external service delivery.
