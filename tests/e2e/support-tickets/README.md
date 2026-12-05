# SUPPORT-001 Playwright runner

Independent of `playwright.config.ts` and the tracked auth file. Login uses `http://cp.isp.test` and, for isolation, `http://mk.isp.test`. Credentials come from ignored `.env.e2e.tenants.local`.

```bash
npm run test:e2e:tickets
```

Creates and deletes tickets owned by the run. Ticket creation writes in-app staff notifications; it does not send customer SMS. Review-blocked scenarios are not implemented.

Subscriber session checks are not included: no subscriber credentials were supplied.

## Browser session lifecycle

Shared staff authentication is implemented in `tests/e2e/helpers/staff-session.ts`. The REST verification token is separate from the browser session. Each protected test performs a real UI sign-in in its own page; extra tenant contexts use `session.newContext(options)` and its existing `context.pages()[0]` sign-in tab. No saved authenticated cookies are replayed and browser-close logout stays enabled. A test that signs out stays signed out; the fixture does not automatically reauthenticate.

## Current detail and conversation assertions

Detail identity is the UUID URL plus the displayed ticket code; the page heading is the subject. `expectTicketDetails` scopes related data to Information and Client regions. Replies are checked in the Conversation region and independently reread from the API, including exact-one persistence after reload. The API exposes reply `created_at` as a relative `diffForHumans` string; the new-reply case asserts a recent relative time beside the correct author rather than parsing that string as an ISO date. The layout no longer has a `Replies (count)` heading.
