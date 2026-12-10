## Agent transactions: Total Amount chip — 2026-12-10

Branches `feat/agent-transaction-total` in isp-backend (from main 279e233a) and shadcn-client (from master 0d232da).

**What changed**
- API: `GET /agent-transactions` and `GET /agent-transactions/{agent}` return `data.reports.total_amount`. It is the sum of the whole filtered list (type, agent, date), not just the current page, in taka.
- Frontend: a **Total Amount** chip in the toolbar centre (`AgentTransactionReports`, `StatChips`), built the same way as on the expense list. The title becomes a count chip when space is short; on phones the chip goes on its own row. It shows on the Agent Transactions page and in the agent's transactions dialog. Labels: `agent_transaction.reports.total` (en and bn).

**Checks**
- Backend: `AgentTransactionControllerTest` 32 passed (totals for the agent ledger, the full list and the type filter); PHPStan on the 2 changed files: no errors.
- Frontend: typecheck passes. New `agent-transaction-reports` test passes. Full suite: 2150 passed, 1 file failed (invoice print settings, which fails only under full-suite load and passes alone).
- Genfive copy (mk.isp.test): API total 24,952.25 equals the database sum for the 37 rows; with the withdrawal filter, 0. In the browser at 1440 px and 390 px the chip shows 24,952.25/-, no horizontal overflow and no page errors.

---

## Fund statement: Print, fund colours, bKash split, date clear — 2026-12-10

Branches `feat/fund-statement-print-bkash` (shadcn-client, from master 57f958d) and `feat/fund-statement-bkash-split` (isp-backend, from main 306d1a1f).

**What changed**
- **Print** (both layouts): toolbar button, as in the prototype. `lib/print-element.ts` copies the statement into `#print-element-root`; `globals.css` prints only that root, in the light palette, A4, cash book sides side by side. A paper-only heading names the period and the fund filter.
- **"Where the money is"**: one colour per fund (`--fund-1…6`, the prototype's navy / blue / pink / amber / teal / violet, light and dark values); swatches match on cards, legend and closing-balance chips. Cash book bars and headers use the prototype's green (received) and orange (paid).
- **bKash split** (user chose option a): the statement API gives each bKash fund `bkash` = each collector's share at the end of the period, `online` (company's own: link payments, reseller recharges), and the period's collections per collector / online. Fund cards: split bar (online solid, staff striped) and holders list on the bKash card; the bKash segment of "Where the money is" stripes the staff part, legend "X still with staff". Cash book: "Collected through bKash" on Received; "Who holds the bKash money" under Closing balance. Shares above the balance show a warning instead of a negative online amount.
- **Date filter clear**: shows when the period is not today; clears back to today (a statement always has a period). Also in the Funds → Statement dialog.

**Checks**
- Frontend: typecheck passes; fund statement, funds and menu unit tests 57 passed. Full suite: 2143 passed, 1 failed (invoice print settings test; passes alone with and without this change: timing under full-suite load).
- Backend: `FundLedgerArchitectureTest` 34 passed (new split test; the one-transaction test now covers the split); PHPStan: 13 errors, all present on main, none in new lines.
- Browser (cp tenant, Playwright): both layouts, dark mode, 390 px (no horizontal overflow), Print to A4 PDF for both layouts, Clear returns to Today.
- Demo tenant data: bKash staff shares (236,450) exceed the bKash balance (27,700) because demo transfers out of bKash do not name collectors; the page shows the warning. Production copy (tenant 7): shares 8,900 of 96,958.

**Not changed**: the invoice print keeps its own print root.

---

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
