## Ticket view and edit refused with 403 — 2026-12-09

**Result: fixed in the backend (`isp-backend`, branch `fix/ticket-show-permission-order`). No frontend change.**

### Symptom

`/tickets/view/{uuid}` and the Edit dialog on `/tickets` did not open for the company Admin (vp, user `vpc`). `GET /api/v1/tickets/{uuid}` answered `403 Insufficient permission!`. The ticket list worked. The Admin role holds `tickets.show`, `tickets.edit` and `tickets.view-all`.

### Root cause

The ticket visibility rule (`TicketVisibilityScope`, added 2026-12-08) is a global scope on `Ticket`. It reads `$user->roles` to decide whether the user is an Admin. On a `{ticket}` route, that scope runs during route-model binding (`SubstituteBindings`).

`CompanyPermission`, which sets the Spatie permission team (the company), was not in the middleware priority list, so it ran **after** binding. The roles were read with no team, loaded empty, and stayed cached on the user model. `CheckRolePermissions` then saw zero permissions and refused. The list route has no binding, so it was not affected.

The existing tests did not catch it because they set the team during setup, and the team stays set for the test requests.

### Fix

`bootstrap/app.php`: `CompanyPermission` and `SetImpersonationContext` are now in the priority list before `SubstituteBindings`, after `SetCompany`. Every binding scope now reads roles for the right company, including under impersonation. This is a framework-level fix, not a ticket-only patch.

Regression test: `tests/Feature/TicketAssigneeVisibilityTest.php`, "lets an Admin open and edit a ticket when the request starts with no permission team". It clears the team before the request.

### Checks

- New test: fails without the fix (403), passes with it.
- Ticket feature tests (6 files): 86 passed.
- Full backend suite, without `DemoTenantResetTest`: 4142 passed, 2 skipped, 6 failed. The same 6 fail without this fix: `FundLedgerArchitectureTest` (4), `WalletMoneyFlowsTest` (1), `WalletsControllerTest` reseller collection card (1). They ran at 00:23 Dhaka / 18:23 UTC, so they look like date-boundary failures in "today" totals.
- `DemoTenantResetTest` passes alone (with and without the fix). In a full-suite run it stalls at about 2 GB memory, also without this fix. This was already happening before this change.
- Live API: `GET /tickets/a31d4c06-…` 403 → 200.
- Browser (Playwright, vp): the ticket view renders (conversation, details, client); the Edit dialog loads the ticket message; no failed ticket requests.

### Not done

- Committed (de698653) and merged into backend main locally (7299af01), not pushed. Production needs only the deploy (no migration, no `update:permission`).

## Breadcrumb on the ticket view — 2026-12-10

**Result: fixed on frontend branch `fix/ticket-view-breadcrumb` (uncommitted).**

The ticket view showed "Dashboard › Dashboard". The breadcrumb fell back to Dashboard for every path it had no entry for. `app/(dashboard)/dashboard-breadcrumb.tsx` now:
- names `/tickets/view/{id}` "Ticket Details" (`ticket.view_title`, already in en/bn);
- for any other path without an entry, uses the nearest parent page that has one (`/clients/create` → Clients, `/products/in/{id}` → Products). Dashboard only when no parent is known.

### Checks

- `tests/unit/dashboard/dashboard-breadcrumb.test.ts`: 3 passed.
- `scripts/ai/typecheck`: passed.
- `scripts/ai/test`: 2139 passed, 2 failed, neither from this change. `payment-column.test.tsx` (reseller label) fails the same way without this change. `invoice-print-settings.test.tsx` passes alone, with and without this change, and failed only in the full run.
- Browser (vp): `/tickets/view/…` → "Dashboard › Ticket Details"; `/clients/create` → "Dashboard › Clients"; `/tickets` unchanged.
