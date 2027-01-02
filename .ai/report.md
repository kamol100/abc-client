## Print report on Fund Transactions — 2027-01-02

Branch `feat/print-fund-transactions` in isp-backend and shadcn-client. Committed and merged locally 2027-01-02: backend main d6323d8d (commit 893e1c3e), web master f28479cb (commit 5efca02a). **Not pushed.**

**Asked:** add Print to the fund transactions list.

Backend
- `FundTransactionController`: `index` (all transactions) and `show` (one fund's) share a new `listPage()`: `listPerPage()`; a print is ordered oldest first (created_at, id) and skips the advance-payment delete chain (only the row actions use it).
- `show` used to eager-load `Fund` (capital F), which the resource's `whenLoaded('fund')` never saw; it now loads `fund`, so one fund's list also sends the fund name (the dialog hides that column).
- Test: 1 new in `FundTransactionControllerTest` (12 rows on one page, oldest first, type totals; both endpoints).

Web
- `components/fund-transactions/fund-transaction-print.ts`: `fundTransactionPrintReport({ url, showFund })`. The amount prints as **Received** (deposits, including the receiving side of a transfer) and **Paid** (transfer out, withdraw, expense, salary), so each total means something; both follow the list's Amount column. Extra: the other fund of a transfer ("to Bank · TNS-3"). One fund's list has no fund column and its own saved settings.
- Print on the /fund-transactions page and in one fund's transactions dialog (Funds → View).
- Shared: a money value of `null` now prints as a blank cell (undefined still prints 0); existing reports do not return null for money.
- No new i18n keys (Received/Paid from the cash book, "Linked fund transfer" label).
- Tests: `tests/unit/fund-transactions/fund-transaction-print.test.ts` (4).

Checks
- Backend: `FundTransactionControllerTest` 50 passed; Pint passed on the controller (the test file already failed Pint before this change; not reformatted).
- Web: typecheck passed; `test-related` 260 passed. Whole suite not run.
- Browser (scripted, cp): all-time 4,842 rows, oldest first; this month 79 rows, Received 56,260 = API deposits, Paid 11,760 = transfer 7,000 + expense 3,860 + salary 900; Cash fund dialog this month 46 rows, 27,260 / 2,260 (same as its Fund Statement row). PDF 5 pages. No console errors.
- **Not done:** real paper print; a staff login that sees only its own fund.

Rollout: deploy backend with the web; no migration or permission.

## Print report on Funds and the Fund Statement — 2027-01-02

Branch `feat/print-funds` in isp-backend and shadcn-client. Committed and merged locally 2027-01-02: backend main e77b10f3 (commit 3fd868ee), web master c343d656 (commit a5adcd0d). **Not pushed.**

**Asked:** add Print to the fund list and the fund statement.

Backend
- `FundController@index`: `listPerPage()`; a print skips the `transactions` eager load (the list never shows it, and it loads every transaction of every fund on each list request too — left as it is for the normal list).
- `GET /fund-statement` needs no change: it is not paginated.
- Test: 1 new in `FundControllerTest` (12 funds on one page, total balance).

Web
- Shared print config, two new optional fields: `rowsOf(data)` for an endpoint that is not a paginated list, and `footerTotal` (the money column the dialog footer totals). `PrintReportButton` takes `table` as optional: without a table, columns with a `listColumn` start ticked.
- `components/funds/fund-print.ts`: `FUND_PRINT_REPORT` (7 columns, no date filter; names capitalised as on screen) and `FUND_STATEMENT_PRINT_REPORT` (the statement's 8 columns; extras staff, withdraw, expense, salary, balance now; footer = closing). Filters: period (sent as from/to; an emptied date means today) and one fund.
- Funds list toolbar: `print: FUND_PRINT_REPORT`. Statement dialog on /funds: a Print button next to the period, starting from the dialog's period.
- Statement types moved from `fund-statement.tsx` to `fund-type.ts` (shared with the print config).
- No new i18n keys: existing labels used.
- Tests: `tests/unit/funds/fund-print.test.ts` (5).
- The /fund-statement page (cash book / fund cards) keeps its own Print: it prints that two-sided layout, which the column report cannot.

Checks
- Backend: `FundControllerTest` 28 passed; Pint passed on the 2 files (it also tidied 2 old `\Carbon\Carbon` lines in the test).
- Web: typecheck passed; `test-related` 49 files / 256 passed. Whole suite not run.
- Browser (scripted, cp): funds print 15 rows, totals 808,775 / 13,000 / 49,260; statement print (this month) 15 funds, totals equal the on-screen statement (opening 764,275 → closing 808,775), one landscape page. No console errors.
- **Not done:** real paper print; a staff login that sees only its own fund.

Rollout: deploy backend with the web; no migration or permission.

## List print report on Payments and Invoices — 2027-01-02

Branch `feat/print-payments-invoices` in isp-backend and shadcn-client. Committed and merged locally 2027-01-02: backend main 2976b8d1 (commit 457fbb90), web master 0263c9aa (commit 13cc5ca5). **Not pushed.**

**Asked:** add the Print report (built for Expenses) to the payments list and the invoice list.

Backend
- `PaymentsController@index`: `listPerPage()`; a print is ordered by payment date, oldest first, and skips the delete-chain eager load (`linked`).
- `InvoicesController@index`: `listPerPage()`; a print is ordered by created date, oldest first, and skips the invoice lines and the receipt-only loads (last payment, advance payment).
- Tests: one each in `PaymentsControllerTest` and `InvoiceFlowTest` (all rows, date order, totals, extras left out).

Web
- Print config gets an optional `params` hook: the query as the list sends it. Payments: `scopePaymentParams` (new, shared with `paymentListParams`) forces the staff's own collections without `payments.view.all`. Invoices: `invoiceListParams` (new, shared with the table) also sends `track_id` as `trackID`.
- `components/payments/payment-print.ts` (14 columns; extras PPPoE ID, phone, transaction ID, reference, note; payer = client or "reseller (Reseller)"; wallet payments print "Wallet" as fund).
- `components/invoices/invoice-list-print.ts` (16 columns; extras PPPoE ID, phone, created by, sub total, discount, paid, due). `PaymentRow` gets `transactionID` (the API's name); `InvoiceRow` gets `total_discount`, `amount_due`, `create_by`.
- Footer total follows the first money column being printed (invoices showed the sub total before).
- Print CSS: the total row prints once after the last row instead of repeating on every page (also Expenses).
- en/bn: `payment.list_report_title`, `invoice.list_report_title`.
- Tests: `tests/unit/payments/payment-print.test.ts` (2), `tests/unit/invoices/invoice-list-print.test.ts` (2).
- Two payment files are CRLF; kept CRLF.

Checks
- Backend: both test files 134 passed; whole suite 5,204 passed; Pint passed on the 4 files. PHPStan on the 2 controllers: 9 errors, the same 9 without this change.
- Web: typecheck passed; `test-related` 106 files / 643 passed; `scripts/ai/check` 395 files / 2,712 passed.
- API on local cp: payments print 2,266 rows, sum 2,417,060 = reports.amount (December: 140 / 174,650); invoices print 2,141 rows, sum 2,484,940 = reports.after_discount_amount (December: 161 / 198,500); each print answered in about 0.2 s.
- Browser (scripted, cp): both dialogs open with all rows, Last month preset applies, footers match the API. Invoice December PDF: 7 landscape pages, header row repeated, "n / 7" numbers, reseller and hotspot bills shown. No console errors.
- **Not done:** a staff login without `payments.view.all` (unit-tested only); real paper print.
- **Existing gap (not changed):** the API does not enforce `payments.view.all`; only the web adds `staff_id`. A staff member calling the API directly can list every payment.

Rollout: deploy backend with the web; no migration or permission.

## List print report, starting with Expenses — 2027-01-02

Branch `feat/list-print-report` in isp-backend and shadcn-client. Committed and merged locally 2027-01-02: backend main d47a0dcb (commit 8e02f231), web master bb59a0b4 (commit 7951f59d). **Not pushed.**

**Asked:** a Print button on the list toolbar that opens a dialog with the same list, every column the list has (choose which to print), a date filter and the other filters, then print. Start with Expenses; it will go on many tables. Prototype approved first: https://claude.ai/artifact/L3fH3NGeR1e9Txg5Afocu9

Backend
- `Controller::listPerPage()` / `isListPrint()`: `?print=1` returns every matching row in one page, up to `PRINT_MAX_ROWS` (5,000); `pagination.total` still says how many matched. Any list opts in by calling `listPerPage()` instead of `item_per_page()`.
- `ExpenseController@index` uses it; a print is ordered by expense date, oldest first (the list stays newest first).
- Tests: 2 new in `ExpenseControllerTest` (all rows on one page with filters and totals; date order).

Web
- Shared module `components/data-table/print/`: `PrintReportButton` (toolbar, lazy-loads the dialog), `PrintReportDialog`, `PrintReportPaper` (A4 sheet), `PrintColumnList` (dnd-kit, tick + drag), `PrintFilterSummary`, pure helpers `print-report-build` (rows, groups, subtotals, totals), `print-report-settings` (saved per list and account in browser storage, merged with today's columns), `print-date-presets`.
- Toolbar: new `features.print` (a `PrintReportConfig`), button placed after the columns menu.
- Expenses: `components/expenses/expense-print.ts` (11 columns; Vendor and Note are extras; grouping by staff, fund, zone, type, vendor, status).
- Dialog: starts from the list's current filters and visible columns; date presets Today / This month / Last month / This year; the list's filter fields; columns (All / Reset, serial number column); page options: title, portrait/landscape, group by with subtotals, totals, filter summary, signature lines. Preview fits the sheet to the available width. Footer: row count (all pages), total, Cancel, Print. Warning when more rows match than one report holds.
- Print CSS (globals.css): A4 named pages by orientation with "page / pages" numbers, white sheet in either theme, white page background behind a report.
- en/bn keys `data_table.print.*`, `expense.print.title`, `expense.vendor.label`.
- Tests: `tests/unit/data-table/print-report.test.ts` (8).

Checks
- Backend: `ExpenseControllerTest` 32 passed; whole suite 5,202 passed; Pint on the 3 changed files (it also respaced 3 old lines of the test file). PHPStan on the changed controllers: 3 errors, all in the untouched `expenseType()` method.
- Web: typecheck passed; `test-related` 67 files / 380 passed; new tests 8 passed; `scripts/ai/check` 2,707 passed, 1 failed: `invoice-print-settings.test.tsx` timed out at 5 s under full-suite load and passes alone (7/7). Not caused by this change.
- API on local cp (company 5): list 10 of 125; `print=1` 125 rows, per_page 5000, oldest first; with December dates 4 rows, total 52,600.
- Browser (Chromium, scripted, cp.isp.test): Print opens the dialog; Last month preset applies and lights up; Note ticked; landscape; printed PDF is one landscape A4 page with header, period, table, total and "1 / 1"; dark theme keeps a white sheet; phone width 390 stacks the settings above the preview; reopening keeps the choices; keyboard drag moved Expense ID two places down in the printed header and back. No console errors.
- **Not done:** a real paper print from a browser print dialog; mouse drag (keyboard drag checked); other tables.
- Known: switching between the phone and desktop layouts while the dialog is open closes it (the toolbar is rebuilt for the other layout).

Rollout: backend deploy with the web; no migration, no new permission (uses `expenses.access`).

## Tutorial statistics: who watches the help videos, for how long, and which are popular — 2027-01-02

Branch `feat/help-video-stats` in isp-backend and shadcn-client. **Not committed.**

**Asked:** statistics for the help videos (/videos): which tenant and which employee watches each tutorial, how much time they spend, and tutorial popularity.

**User decisions:** ISPTIK (platform) only; time = seconds actually played (plus how much was finished); popularity ranked by unique staff viewers; signed-in staff only (no public /watch or login-page views).

Backend
- New table `help_video_views` (migration `2027_01_13_100000`): one row per visit (view_key), article, company, reseller, user, distinct seconds played, video length, finished (≥ 90 %).
- `POST /help-library/{article}/watch` (`help-library.watch`, throttle 60/min): the player's running total; the largest total wins, capped at the video length. Not recorded for ISPTIK's own staff (company 1) or while impersonating. Only for articles the person may open (`HelpLibrary::mayOpen`, moved out of the media endpoint, same cache).
- `GET /platform-help-admin/video-stats` (tutorials + summary), `/tenants` (per company and reseller), `/viewers` (per staff member), filters date / article / company / search. Three new platform-only permissions `platform-help-admin.video-stats.{access,tenants,viewers}`.
- Tests: `HelpVideoStatsTest` (3 new).

Web
- Player: `help-video-watch.ts` counts distinct played seconds (pauses, seeks, replays add nothing), reports after 3 s, then every 15 s while playing, on pause/end and when leaving (keepalive), through the same-origin route `app/api/help/video/[articleId]/watch`. YouTube embeds report through the player's message channel (`enablejsapi=1`, no YouTube script loaded).
- New page Help management → Tutorial statistics (`/help-management/statistics`): summary chips, tabs Tutorials / Tenants / Staff, shared date range; clicking a tutorial opens who watched it, clicking a company opens its staff. en/bn keys `help.stats.*`.
- Tests: `video-watch.test.ts` (5), `video-stats.test.tsx` (2); menu test updated for the new link.

Checks
- Backend: `HelpVideoStatsTest` + `HelpLibraryTest` 9 passed; route/permission sweep files (ResellerArchitecture, PermissionGaps, PlatformSupportAuthorization, UpdatePermissionCommand, …) passed after adding the reseller scope to the model; PHPStan on changed files: no errors; Pint passed. Tests run on SQLite only.
- Web: typecheck passed; `scripts/ai/test-related` 77 files, 449 passed; new test files 7 passed.
- Local (approved): migration run alone with `--path`, `update:permission` created the 3 permissions. The first run failed on MariaDB: two NOT NULL `timestamp` columns (MariaDB refuses the second and gives the first ON UPDATE CURRENT_TIMESTAMP); both are `dateTime` now.
- Browser (Chrome, headless, scripted): tenant staff on cp.isp.test played the hosted video 20 s → stored 20 of 274 s; played a YouTube video → reports 3, 18, 26 s, stored 26 s. ISPTIK admin played a video → reports answered 204, nothing stored. Stats page as ISPTIK at 1440 px: summary, ranking, pick tutorial → staff tab, tenants tab; 390 px: no sideways scroll. Breadcrumb said "Dashboard" on all Help management pages: entries added for articles, categories and statistics (+ test).
- After the fixes: backend HelpVideoStats + HelpLibrary + ResellerArchitecture 32 passed; web typecheck passed, related 78 files / 455 passed, new tests 7 passed.
- **Not done:** dark theme look (the app's theme setting, not the system's, was not switched), whole suites. Local DB keeps the 2 test visits (user 8, company 5).

Rollout: `php artisan migrate`, `php artisan update:permission` (grants for platform roles other than Super Admin).

## Heavy data use notification (100 GB a day) — 2027-01-02

Branch `feat/client-daily-usage-alert` in isp-backend, shadcn-client and isptik-mobile. **Not committed.**

**Asked:** when a client's data use reaches 100 GB in a day, create a notification.

Backend
- New bell event `client_daily_usage_high` (category client, so it has its own switch under notification settings and in staff push settings; it follows the usual audience: company staff for company clients, that reseller's staff for reseller clients).
- `ClientDailyUsageAlert` (new): after each usage poll, one query per network finds clients whose day total (upload + download, usage day in `usage.timezone`, Asia/Dhaka) crossed the limit in that poll, and emits once. Event key `client.daily_usage:{client uuid}:{date}` keeps it to one per client per day. Data: client name, PPPoE username, usage GB, limit GB, date; opens the client view.
- `ClientUsageCollector` returns the bytes each poll added per day and calls the alert; client query also loads `uuid` and `name`.
- `config/notifications.php`: `client_daily_usage_gb` (env `NOTIFICATIONS_CLIENT_DAILY_USAGE_GB`, default 100, 1 GB = 1024³ bytes like the apps; 0 turns it off).
- Push text strings (en/bn) in `resources/push/notification-strings.json`.
- Tests: 3 new in `ClientUsageTest` (once on crossing, again next day + reseller audience, off at 0).

Web: catalog entry + en/bn `notifications.events.client_daily_usage_high`.

Mobile: strings in `notification_strings.dart`, event added to the Client group of the staff push page.

Checks
- Backend: `ClientUsageTest` + `ClientTrafficReportTest` 30 passed; notification/push/settings feature tests 366 passed; PHPStan on changed files: no errors in the code (only the usual unmatched ignore pattern when run on a subset). Whole suite not run.
- Web: typecheck passed; `scripts/ai/test-related` 26 files, 148 passed.
- Mobile: `flutter test test/push_test.dart` 9 passed; `flutter analyze` on the 2 files: only the existing deprecation notice.
- **Not done:** browser/phone check, real router poll.

Rollout: no migration, no permission. Needs a queue restart so the usage job picks up the new code.

## Client create: packages follow the network; first invoice full month or rest of month — 2027-01-02

Branch `feat/new-client-invoice-period` in isp-backend, shadcn-client and isptik-mobile. **Not committed.**

**Asked:** (1) on client create, load packages from the selected network, add a server check, and do the same on mobile; (2) when "Create invoice for billing type auto" is on, after picking the package let staff choose the first invoice: full month (default) or the rest of the month, with amounts, on web and mobile.

**User decisions:** a request without the choice bills the full month (older app versions change too); both amounts use the package price only, with no client discount (same as the old rule); an old client already on another network's package still saves while its package and network are unchanged; the mobile form gets a Billing type field that defaults to Auto, like the web (app clients used to be saved as `manual`).

Backend
- `ClientService`: a package must be on the client's network (`package_other_network`, 422) on create, on edit when the package or network changes, and on change package. The edit check (and the owner check, moved next to it) now runs before any router call.
- `NewClientInternetBillService::createFor(..., $period)`: `full_month` = package price (the default), `rest_of_month` = price ÷ 30 × days left (as before). `preview()` feeds the new `GET /client-new-invoice-preview?package_id=` (`clients.new-invoice-preview`, checks `clients.create` itself; `enabled` is false for resellers or when the setting is off; only the caller's own packages).
- `StoreClientRequest`: `invoice_period` nullable, `full_month|rest_of_month`.
- Tests: `ClientPackageNetworkTest` (new, 6), `NewClientInternetBillTest` (default is now the full month, + period / preview tests), 2 `ClientControllerTest` cases updated for the earlier refusal.

Web
- Client form: Package `dependsOn` Network (`/dropdown-network-packages/{network}`, cleared when the network changes; the edit form keeps its pair). New "First invoice" radio (`client-invoice-period-field.tsx`) under Package, full width, only on a company create with the setting on, and only while a package is chosen, billing type Auto and status Active. Hidden, it holds `full_month`. Amounts come from the preview; while they load, a fixed-size skeleton holds their place. Rest of month is disabled on the 30th/31st.
- The change package dialog now lists only the client's network (the API refuses others). `networkPackagesApi` replaces two copies of the same URL builder. `RadioField` options take `labelValues` and `trailing`.
- `invoice_period` added to the client Zod schema (not sent by the edit form). en/bn keys `client.invoice_period.*`.

Mobile
- New client: a Network dropdown (selected automatically when there is only one), Package lists only that network's packages, then Billing type (Auto/Manual/No bill this month) and a "First invoice" card (full month / rest of month with amounts) under the same conditions as the web. Older APIs without `/dropdown-networks` or the preview keep the old form.
- Client edit: the package list is `/dropdown-network-packages/{network.id}`; the dropdown URL template now fills any dotted `{key}` from the record (`optionsPath`).

Checks
- Backend: whole suite 5,178 passed; the 4 touched files 199 passed after the last edit; pint passed; PHPStan on the changed files: 12 errors, all in lines not touched.
- Web: `scripts/ai/check`: typecheck passed, 390 files, 2,692 tests passed. One snapshot updated (the client edit payload; the sample numbers moved by one field).
- Mobile: `flutter test` 784 passed (7 new); `flutter analyze` on the changed folders shows only the existing deprecation notices.
- **Not done:** browser check (no browser tool in this session; the local app was running), phone check, lint, Playwright. Needed: open New client at 390 and 1440 px, choose a network and then a package, watch the First invoice row appear and its amounts load, switch the network, save both choices, and check the invoice amount.

Leftovers / rollout: no migration or permission (`update:permission` not needed). After deploy, older app versions create full-month bills. Existing clients whose package is on another network were not listed or repaired.

## Salary form: no "Approved" status — 2027-01-01

**Asked:** remove the approved status from the salary form.

- `components/salaries/salary-form-schema.ts`: the Status dropdown offers Pending, Paid, Cancelled and Repay. The backend never acted on "approved". The badge colour for old rows that still hold it is kept; such a salary opens in the edit form with an empty Status.
- With the backend change of the same day, a paid salary's expense becomes approved.
- Checks: typecheck passed; `scripts/ai/test-related` 1 file, 20 passed. Not opened in a browser. Whole suite not run.

## Fund dropdowns: the chosen fund's balance shows beside the label — 2027-01-01

**Asked:** show the fund's amount when a fund is selected or changed. The staff form has no fund dropdown; the user chose "every fund dropdown". A first version put "Current Balance: ৳…" on a line under the field; the user asked for it beside the label instead: `Fund   Balance: ৳6,705`.

- `components/funds/fund-balance-hint.tsx` (new): `fundBalanceHint`, the chosen fund's balance as "Balance: ৳6,705" in the label's own line. Nothing is added under the field, so the form keeps its height. The fund transfer form keeps its own "Current Balance" line and takes that component from the same file.
- `SelectDropdown` and the FormBuilder dropdown field take `selectedHint`: something drawn at the end of the label line from the chosen option. A dropdown with a hint asks the API again each time it is drawn (no 30 s cache), so the balance is not an old one.
- Forms that now show it: expense, salary, invoice create/edit, invoice pay, bulk pay, client wallet recharge, reseller wallet recharge, company wallet, subscription invoice pay, my-bill expense, product in. Filter dropdowns are unchanged.
- Expense form locked to the user's own fund: the balance comes from the profile's fund (`assignedFundBalance`), since that list is not loaded from the API.
- No API change: `/dropdown-funds` already returns `balance`. No new translation keys (`fund.balance.label`).
- "Payment Method" → "Fund" (asked afterwards): the fund label, placeholder and "is required" text on invoice add/edit, invoice pay and bulk pay; the Payments list column and filter; the client form's fund field; the salary view (now `salary.fund.label`); the expense field list on the marketing finance page. English and Bengali. Left alone: the wallet/online choice on the subscription pay dialog and the referral payout method, which are real payment methods. `common.payment_method` is now unused.
- Checks: typecheck passed; `tests/unit/funds/fund-balance-hint.test.tsx` 3 passed; `scripts/ai/test-related` 143 files, 1,073 passed after the rename. Whole suite not run. The renamed labels were not opened in a browser.
- Browser (vp.isp.test, headless Chromium, 1440 and 390 px): Add Expense dialog and `/salaries/create`: balance appears beside the Fund label on choosing a fund, changes with the fund, every label stays at the same position, no sideways overflow. Not seen in a browser: the other forms, dark theme, Bengali, a locked fund, an edit form.

## Invoice print: shows when the bill was paid, not when it was printed — 2027-01-01

Branch `feat/receipt-paid-at` in isp-backend (36c97721), shadcn-client and isptik-mobile, committed and merged locally into `main` / `master` 2027-01-01 (backend 0aa2b47f, web 19fb45b9, mobile fccef01). Not pushed. After merging: web `scripts/ai/check` 2,678 passed, backend suite 5,156 passed.

**Asked:** the receipt's `I7284 / January-1, 2027 7:07am` line showed the time of printing; it should show when the invoice was paid.

- Backend: `Invoices::loadLastPaymentAmounts` already finds each invoice's newest payment; it now also sets `last_payment_at` (that payment's `created_at`, ISO 8601, null when none). `InvoiceResource` sends it wherever `last_payment_amount` is sent: list, view, pay response, client portal. It reads the raw `created_at`, because the `Payments::createdAt()` accessor formats it as `d-F-Y` and drops the time. `payment_date` is not used: it has no time, and staff can back-date it.
- Frontend: `last_payment_at` added to `InvoiceRowSchema`. `InvoiceReceipt` stamps `printedAt ?? receiptPaidAt(invoices) ?? now`. `receiptPaidAt` takes the newest payment across the receipt's invoices. This applies to both the basic stamp and the advanced "Date" row. `printedAt` is still a manual override (used by the settings preview and tests).
- Checks: backend `WalletMoneyFlowsTest` 86 passed (1 new), and the invoice-related test files 857 passed; pint passed. Frontend `scripts/ai/typecheck` passed; `scripts/ai/test tests/unit/invoices tests/unit/settings` 541 passed (2 new); `scripts/ai/test-related` 460 passed. Not run: whole suites, lint, Playwright.
- Browser check 2027-01-01 (headless Chromium, vp.isp.test, 1440 px, Asia/Dhaka): the print dialog for INV43 (paid 2026-12-15 11:55:52 UTC, `payments.created_at`) shows `INV43 / December-15, 2026 5:55pm`, not the time of printing. Unpaid bills have no Print action in the list, so the fallback to the current time is covered only by unit tests. Not seen: the advanced layout, Bengali, the mobile app on a device.
- Mobile: `ReceiptInvoice.lastPaymentAt` is read from `last_payment_at` and converted to local time. `receiptPaidAt()` is in `receipt_data.dart`. `ThermalReceipt` stamps bill receipts (basic and advanced) with the newest payment time, or with `printedAt` when there is none. The payment (money) receipt already used the payment's own date. The PDF file name still uses the print time. Checks: `flutter test` 730 passed (2 new); `flutter analyze` on the changed files shows only the 5 existing deprecation notices. Not checked on a device.

## Footer: "Webgen Solutions" link under Business address — 2026-12-31

Branch `feat/footer-webgen-link` in shadcn-client, committed and merged locally into `master` 2026-12-31. Not pushed. No backend change.

**Asked:** on the home page footer, under "Business address", show "Webgen Solutions" with a link.

- `app/(public)/public-footer.tsx`: on the platform's own site the first line under the "Business address" heading is "Webgen Solutions", linked to https://webgenbd.com (new tab), above the address. An ISP's own site does not show it.
- The name and the address of the site are now in `BUSINESS` (`lib/marketing/business.ts`: `owner`, `ownerUrl`); the About page's Webgen link reads the same value in place of its own constant. The name is not translated.
- `components/marketing/chrome.css`: `.mkt-foot-owner` (semi-bold).
- Checks: `scripts/ai/typecheck` passed; `scripts/ai/test tests/unit/marketing`: 20 passed (the two footer tests in `legal-pages.test.tsx` extended, one renamed to name the link). Not run: the whole suite, lint, Playwright.
- Browser check (headless Chromium, http://isp.test/home, Bangla): 1440 px and 390 px, the link sits under the heading and above the address, no sideways overflow. The footer is always dark, so there is one look. Not seen: English, the click itself.
- The policy pages' contact block (`legal-page.tsx`) is unchanged.

## Payment gateway form: logo upload with a copyable link — 2026-12-31

Branch `feat/payment-gateway-logo` in shadcn-client (worktree `shadcn-client.worktrees/payment-gateway-logo`) and isp-backend (worktree `isp-backend.worktrees/payment-gateway-logo`). Committed and merged locally into `master` / `main` 2026-12-31. Not pushed. No mobile change.

**Asked:** the Add payment gateway form needs a logo upload; the provider shows that logo on its side, so the logo's link must be copyable to send to the provider.

- New field `components/payment-gateways/payment-gateway-logo-field.tsx`, a full-width `custom` field in the form schema, above Description (add and edit). Left: a 96 px frame, the upload button (click or drop) or the logo with a remove button. Right: "Logo link" with the full public address and a copy button (tick for 2 s, toast "Logo link copied").
- Choosing a file uploads it at once to `POST /payment-gateways/logo`; the form keeps the returned path and sends it as `logo` on save. The link is the API origin + path (`resolveApiAssetUrl`), the same address the browser loads the picture from.
- Limits checked before upload: JPG, PNG or WebP, up to 1 MB (`paymentGatewayLogoFileError` in `payment-gateway-type.ts`). No SVG.
- Layout: frame and link box have one size with and without a logo, so nothing moves on upload or remove.
- Keys under `payment_gateway.logo` in en and bn (the unused "Logo URL" label and placeholder are replaced).
- `tests/unit/payment-gateways/paystation-provider.test.ts` now mocks `@/app/actions`, because the form schema imports the upload field.
- Checks: `scripts/ai/typecheck` passed. `scripts/ai/test tests/unit/payment-gateways`: 8 passed (6 new). `scripts/ai/test-related`: 23 files, 141 tests passed. Not run: the whole suite, lint, Playwright.
- After merging, `scripts/ai/check`: typecheck passed; 2,675 tests passed, 1 file (`tests/unit/settings/invoice-print-settings.test.tsx`) timed out while the backend suite ran beside it and passed when run alone (7 tests).
- Browser check (headless Chromium, vp.isp.test, 1440 px): upload shows the logo and the link; the link answers 200 `image/png` without a login; copy shows the tick and the toast; remove brings the upload button back. Description and the dialog stay at the same position and height through upload and remove. Saved a Manual gateway with a logo, reopened it in dark theme: logo and link shown. Phone width (390 px, dark): no sideways overflow, the link wraps. Removing the logo and saving makes the old link answer 404. The test gateway and its uploads were deleted afterwards. Not seen: Bengali, drag and drop, a file refused for type or size (unit tests only), the clipboard content itself (the local site is http, so the copy uses the fallback command).
- To know: a replaced logo gets a new link (the old file is removed), so the provider needs the new link. An upload that is never saved with a gateway is removed after 24 hours.

## Invoice view: who applied each discount — 2026-12-31

Branch `feat/invoice-discount-by` in shadcn-client and isptik-mobile, committed and merged locally into `master` / `main` 2026-12-31. Not pushed. No backend change: `GET /invoices/{uuid}` already returns `discounts` (backend entry "Invoice discount: who applied it is recorded", same day).

- Web invoice view (`invoice-view-document.tsx`, `invoice-view-model.ts`): under the Discount row of the totals, one small line for each discount: amount, who applied it, date (key `invoice.view.discount_by`, en and bn). The lines are on screen only (`print:hidden`): the printed invoice goes to the customer.
- Mobile invoice detail: the same lines under "Invoice discount" (`AppliedDiscount`, two new strings in en and bn).
- A bill discounted before the record existed, or through the invoice form, shows the Discount row without these lines.
- Checks: `scripts/ai/typecheck` passed; `scripts/ai/test-related` passed (2 new tests in `tests/unit/invoices/invoice-view-model.test.ts` and `invoice-view-document.test.tsx`). Mobile `flutter test`: 728 passed (2 new). Before merging, `scripts/ai/check`: typecheck and the whole web suite passed. Not run: lint, Playwright.
- Not checked in a browser or on a phone: the local database has no recorded discount yet, and making one changes a bill.

## Pay Invoices dialog: "Payment received SMS" checkbox — 2026-12-31

Branch `feat/bulk-pay-sms-checkbox` in shadcn-client and isp-backend, committed and merged locally into `master` / `main` 2026-12-31. Not pushed. No mobile change.

**Asked:** a "Payment received SMS" checkbox beside Status in the bulk invoice pay dialog, ticked by default; unticked, no SMS is sent.

- Dialog (`components/invoices/bulk-invoice-pay-dialog.tsx`): the checkbox sits in the Status cell, on its own line under Paid / Partial Paid (half the dialog is too narrow for both on one line). Ticked on every open. The payment sends `payment_sms: true | false`.
- The checkbox shows only when the "SMS after payment received" setting is on. With the setting off no SMS goes out anyway, so there is nothing to tick.
- Schema `BulkInvoicePaySchema` has `payment_sms`. Key `invoice.bulk_pay.payment_sms.label` in en and bn.
- Backend: see the same entry in the backend `.ai/report.md`. This amends the 2026-11-30 decision (SMS review, issue 9) that the setting alone decides: the setting still decides whether an SMS can go; the collector can now leave it out of one collection.
- Checks: `scripts/ai/typecheck` passed. `scripts/ai/test-related`: 83 files, 547 tests passed before the last class-only change; after it `tests/unit/invoices/bulk-invoice-pay-sms.test.tsx` (4 new) passed. Before merging, `scripts/ai/check`: typecheck passed, 2,668 tests passed. Not run: lint, Playwright suite.
- Browser check (headless Chromium, vp.isp.test, light, 1440 px and 390 px): checkbox shown and ticked, unticks; at 1440 px nothing moves when Partial Paid is chosen. At 390 px the Status row moves about 11 px when Partial Paid is chosen, because the dialog grows by the Partial Amount field and re-centres; that was so before this change. Not seen: dark theme, Bengali, a real payment with the tick off (covered by the backend tests only), the linked-connections dialog.

## "Confirming your payment…" stayed after a paid return — 2026-12-31

Branch `fix/subscription-payment-notice` in shadcn-client, committed and merged locally into `master` 2026-12-31. Not pushed. No backend change.

- Cause: `/subscription` and `/my-wallets` confirmed a returned payment with a `useMutation` started in a mount effect. In development React mounts twice (`reactStrictMode`); the second mount detaches the mutation's observer, so `isPending` never ended although the call succeeded and the toast showed. The page ended on `?payment=success` with the grey "Confirming your payment…" box. A production build does not mount twice, so it is most likely a development-only fault; not checked on a build.
- Fix: new shared hook `usePaymentReturn` (`components/bkash-payment/use-payment-return.ts`). It confirms once per payment (a module-level map shared by every mount), reports success or failure once, and returns `confirming`. A failed confirmation is forgotten, so a reload asks again. Both pages use it; their endpoints, toasts and redirects are unchanged.
- Checks: `scripts/ai/check` typecheck passed, 2,664 tests passed (4 new in `tests/unit/bkash-payment/payment-return.test.tsx`, run under StrictMode). Not run: lint, Playwright suite.
- Browser check (headless Chromium, vp.isp.test, 1440 px light): the paid return link now goes "Confirming your payment…" → toast "Invoices paid." → `/subscription?payment=success` with the green "Payment completed." box. Not seen: `/my-wallets` return in a browser, a failed or pending return, Bengali, phone width.

## PayStation payment gateway for the platform's own bills — 2026-12-31

Branch `feat/paystation-gateway` in shadcn-client (worktree `shadcn-client.worktrees/paystation`) and isp-backend. Committed and merged locally into `master` 2026-12-31 (backend into `main`). Not pushed. Full detail, the API facts and the go-live steps: top entry of the backend `.ai/report.md` on the same branch.

- Payment gateway form: provider "PayStation (bKash, Nagad, card)", offered only to platform staff (`company-subscriptions.access`); it needs Merchant Number (the merchant ID) and Password.
- Subscription pay dialog: when the API says `online = paystation`, the online option reads "Pay online (bKash, Nagad, card)" with a card icon. It posts to the same endpoint and follows the returned link.
- My wallet: the recharge buttons read "Recharge online" / "Pay online" when that balance is bought through PayStation (`my-wallet` → `online`). A reseller's account balance still goes to its company's bKash.
- The return handlers on `/subscription` and `/my-wallets` are unchanged: the API's return link carries `status=success&paymentID=…`.
- Labels: method `paystation` on subscription invoices (chip and payments), wallet method filter, and "PayStation · Nagad" under the payment ID on the payments list. The "payment received, kept for review" and "confirming payment" texts no longer name bKash. Keys added to en and bn.
- Checks: `scripts/ai/typecheck` passed. `scripts/ai/test` on `tests/unit/payment-gateways` (2 new), `bkash-payment`, `wallets`, `subscription`, `menu`: all passed (206 tests). Not run: the whole suite, lint, Playwright, a browser check.

## Policy pages: "MFS" instead of "bKash", card payment line — 2026-12-30

Branch `fix/legal-mfs-wording` in shadcn-client (commit f0b8d784), not merged, not pushed. Text only: `public/lang/en.json` and `public/lang/bn.json`.

**Asked:** replace the billing line of the Privacy Policy with the given text (MFS payment; card transactions: transaction ID, name on the card, last 4 digits) and use "MFS" instead of "bKash" everywhere.

**Changed**
- 12 sentences in each language under `legal.*` (Terms 3, Refund 4, Privacy 2, Delivery 3). No "bKash" / "বিকাশ" is left in the four policy pages.
- Privacy billing line: the given text, with "eceive" corrected to "receive" and small grammar fixes ("the MFS system", "the name on the card"). Bangla is my translation.
- Terms, payment section: "We do not store your bKash PIN or card details" became "…your MFS PIN or your full card number", because the Privacy Policy now says the card name and last 4 digits are received.
- Where bKash was named as a company, the text now says "MFS providers" / "the MFS provider".

**Not changed**
- The marketing pages (home, modules, about, navigation) still say bKash: they describe the product's bKash feature and its "Pay with bKash" button. "Everywhere" was read as the policy pages.
- The Terms still list MFS, wallet, cash and bank as the ways to pay; card is not listed as a way to pay, because the software has no card payment.

**Checks**
- `scripts/ai/test tests/unit/marketing/legal-pages.test.tsx`: 10 passed. Whole suite not run (text values only).
- http://isp.test, English and Bangla: the four policy pages answer 200, 0 mentions of bKash and the MFS wording shown in the page body.

## Marketing site: business details in the footer and four policy pages — 2026-12-30

Branch `feat/legal-pages` in shadcn-client, merged locally into `master` 2026-12-30. Not pushed. Frontend only; no API change. `master` was already inside the branch, so the merged tree is the one the full check ran on.

**Asked:** the business address (with postal code), contact number and trade licence number in the footer; Terms & Conditions, Return & Refund Policy, Privacy Policy and Delivery Policy pages, linked from the footer, with text written from how ISPTIK works.

**Built**
- `lib/marketing/business.ts`: the contact number (01973611422), the trade licence number (TRAD/DNCC/048078/2025) and the list of policy pages. The address is in the language files (`marketing.business.address`): House-16, Road-4, Block-A, Banasree, Dhaka 1219, Bangladesh.
- Footer (`app/(public)/public-footer.tsx`, new `platform` prop set by the layout): on the platform's own site it shows a "Policies" column with the four links and a "Business address" block with the address, "Contact: …" and "Trade License No.: …". On an ISP's subdomain the footer is as before (that ISP's own contact, no trade licence, no policy links).
- Pages: `/terms-and-conditions`, `/return-and-refund-policy`, `/privacy-policy`, `/delivery-policy`, all through one component (`components/marketing/legal/legal-page.tsx`, `legal.css`): head, the four policies as an index, numbered sections, and the business details at the end. Added to the public routes and to the proxy's marketing paths (Bangla by default, as the other marketing pages).
- Text: `legal.*` in `public/lang/en.json` and `public/lang/bn.json` (15 / 7 / 11 / 7 sections). Written from the code and docs: slab pricing by client range, bills on the 1st, bKash / wallet / cash or bank payment with no automatic charge, trial once, grace then read-only with no data deletion, failed SMS credited back, upgrades prorated and downgrades after the paid period with no credit, the data kept (subscribers, staff, staff location, activity log with IP, push tokens), third parties (bKash, SMS gateways, Telegram, Firebase, the ISP's devices), retention (staff locations 30 days, notifications 90 days).

**Assumptions in the text the owner must confirm** (no code or document gives them)
- Refund request window: 7 days from payment; answer within 3 working days; refund completed within 7 to 10 working days; refund goes back by the paying bKash or bank account, or stays as wallet balance.
- New account ready within 1 to 3 working days of approval; cash or bank payment recorded within 1 working day; a missing payment looked at after 30 minutes and corrected within 1 working day.
- Liability limited to the fees of the last three months; disputes go to the courts of Dhaka.
- VAT is described as "at the rate shown on the Pricing page and on your bill", no number.
- The policies name ISPTIK as a brand of Webgen Solutions; the trade licence holder's legal name is not stated anywhere.
- The system has no refund action: a refund is paid by hand and the recharge is undone by a Super Admin (only while unspent).
- This is a draft written from the software's behaviour, not legal advice.

**Not done (in the pasted checklist, not in the request)**
- A tick box with links to the Terms, Refund and Privacy policies before payment. Where: the subscription bill payment (bKash) and wallet top-up inside the admin. Not built.
- Prices in BDT: the pricing page already shows ৳ amounts; nothing changed.
- The demo request form's existing terms tick was not pointed at the new Terms page.

**Checks**
- `tests/unit/marketing/legal-pages.test.tsx` (10): public addresses, English and Bangla in the same shape, page layout, Bangla page, footer on the platform site and on an ISP's site.
- `scripts/ai/check`: typecheck passes, 2,658 unit tests in 384 files pass.
- Headless browser on http://isp.test, English and Bangla: the four pages answer 200 with no raw keys, no console errors and no sideways scroll at 1280 px and 390 px; the footer shows the four links and the business block; on mk.isp.test the footer has neither.

## About page: the "Who makes ISPTik" section removed — 2026-12-30

Branch `chore/about-remove-company-section` in shadcn-client, merged locally into `master` 2026-12-30. Not pushed.

- The section with the label "Company", the heading "Who makes ISPTik / Software for ISPs in Bangladesh" and the placeholder "The owner's story goes here…" is gone from `components/marketing/about/about-page.tsx`. The hero now tells who makes it (ISPTIK is a brand of Webgen Solutions).
- The contact block (address, phone, email) lived in the same section, beside the story, and went with it. It only showed when the company has contact details; the local site has none. The footer still shows the same details on every page.
- Removed with it: `about_page.story` and `about_page.contact` in `public/lang/en.json` and `public/lang/bn.json`, and the `.mkt-about-contact*` and `.mkt-about-fill` rules in `about.css`.
- Checks: `scripts/ai/typecheck` passes; `scripts/ai/test-related` passes (123 tests in 20 files); both JSON files parse and differ from before only in those two blocks. Seen in a headless browser on http://isp.test/about: four sections remain (hero, modules, built for Bangladesh, demo). Before the merge, on the branch: `scripts/ai/check` passed (typecheck, then 2,648 unit tests); `master` had not moved.

## About page: company story in place of the one-line intro — 2026-12-30

Branch `chore/about-page-company-story` in shadcn-client, merged locally into `master` 2026-12-30. Not pushed.

- `about_page.hero.lead` in `public/lang/en.json` and `public/lang/bn.json`: the sentence "… makes management software for internet service providers in Bangladesh." is replaced by the text the user gave (ISPTIK is a brand of Webgen Solutions …). The label "About Us (brief story of company) :" was not put on the page. "a operation" was written "an operation". The Bangla text is my translation of it.
- The text names ISPTIK itself and no longer uses the `{{name}}` placeholder.
- "Webgen Solutions" in that sentence links to https://webgenbd.com in a new tab (`<webgen>` in both language files, `Trans` in `about-page.tsx`), underlined by a new rule in `about.css` since marketing links are not underlined by default.
- The "Request a demo" button in the hero is removed, with its unused string `about_page.hero.cta`. The button in the closing section at the foot of the page stays.
- Checks: on the branch before the merge, `scripts/ai/check` passed (typecheck, then 2,648 unit tests in 383 files); `master` had not moved. Seen in a headless browser on http://isp.test/about in English and Bangla: the link, its target, no button in the hero. No test names this text.

## Marketing pages: the footer stayed blank after moving between pages — 2026-12-30

Branch `fix/marketing-footer-reveal` in shadcn-client, merged locally into `master` 2026-12-30 (merge after 1059ff62). Not pushed.

- **Cause:** the scroll reveal (`components/marketing/motion-root.tsx`) hides each footer part until it scrolls into view. The footer is in the shared layout and stays when a link opens another marketing page, while each page change drops the observer and starts a new one that skipped parts already tagged. A footer not scrolled to on the first page was then watched by nothing and stayed at `opacity: 0` until a full reload.
- **Fix:** on a page change, a tagged part that was never shown is watched again (observer and scroll sweep). Parts already shown are left alone.
- **Checks:** new `tests/unit/marketing/motion-root.test.tsx` (3; two fail without the fix); `scripts/ai/typecheck` passes; `scripts/ai/test-related` passes. In a headless browser on http://isp.test, Home → Pricing by the top nav then scroll to the end: 24 of 24 footer parts hidden before, 0 after; a direct load of Pricing 0 before and after.
- Before the merge, on the branch: `scripts/ai/check` passed (typecheck, then 2,648 unit tests in 383 files). `master` had not moved, so the merged tree is the tested one.

## Investigation: testreseller cannot see Invoice types — 2026-12-29

No code changed. Local data only: the 7 Genfive reseller logins on mk.isp.test were set to `12345678` (users + reseller.password).

- testreseller (reseller 42, prod id) is on Reseller Basic, and Basic includes the Billing feature that holds `invoice-types.*`. The plan only says what the reseller may hold; the reseller's Admin role says what it does hold.
- Role `Admin_7_42` holds none of the 5 `invoice-types.*` permissions, on production (`genfive_1228`) as well as locally. It also lacks zones.*, sub-zones.*, packages.*, invoices.edit, invoices.change-payment-date, invoices.change-fund, invoices.bkash-fund-access, clients.advanced-payment. Every other Genfive reseller Admin role has invoice types.
- History (activity_log): granted at creation 29 Oct; gone by 25 Nov with no log line (direct DB removal, the same unlogged early-November cut hit every reseller role). On 7 and 9 Nov Fardus (user 24) re-ticked the other five reseller Admin roles by hand; Admin_7_42 was skipped. Fardus re-ticked part of it on 2 and 14 Dec, but not invoice types.
- Plan permissions only reach the Admin role when the plan changes, a trial starts, or a feature or permission is added (`SubscriberRoles::grantToAdmins`). `subscription:reseller-plans` moves nobody and grants nothing, so being put on Basic did not fill the gap.
- Fix awaiting the user's choice: tick the permissions on the role, or a resync of reseller Admin roles to their plan.

## Invoice due zone wise: one invoice date for both tabs — 2026-12-29

Branch `feat/invoice-due-zone-shared-date` in shadcn-client, merged locally into `master` 2026-12-29. Not pushed. Follows the two-tab change below.

- The invoice date filter moved out of the zone table's filter row to the tab row, beside the tabs (`DateRangeInput`, the control the fund statement uses). It shows on both tabs and filters both lists, so the Due bills list always matches the zone totals. Clear (×) removes it from both.
- Why not a second filter inside the Due bills table: each table's filter form keeps its own state, and closing the filter row clears it, so two date filters would drift apart.
- The Due bills table keeps its own search (client name, phone or username). The zone table no longer has a filter button. `InvoiceDueZoneFilterSchema` was removed; `createDateParam` (in `invoice-due-zone-type.ts`) builds `from,to`, or one day.
- Layout: the date box has a fixed width (256 px on desktop, full width under the tabs on a phone) and stays in the same place when a date is picked, cleared, or the tab changes.
- Checks: `scripts/ai/check` typecheck passed, 2,645 tests passed (`tests/unit/reports/invoice-due-zone-report.test.tsx`: date test rewritten, 1 new for `createDateParam`). Not run: lint, Playwright suite.
- Browser check (headless Chromium, mk.isp.test Genfive copy, owner Fardus, no page errors), 1440 px light and 390 px dark: picking 1 Dec sent `create_date=2026-12-01,2026-12-01` to both `reports/invoice-due-zone` and `/invoices`. The date stayed shown on the Due bills tab, and the date box did not move. A range of several days was not picked in the browser (the script's second click did not register); the unit test covers `from,to`. Not seen: Bengali.

## Invoice due zone wise: two tabs — 2026-12-29

Branch `feat/invoice-due-zone-tabs` in shadcn-client, merged locally into `master` 2026-12-29. Not pushed. No backend change.

- `/reports/invoice-due-zone` now has two tabs (shared `PillTabs`): "Due by zone" (the zone table) and "Due bills" (the bill list, titled "Due bills: {zone}"). It opens on Due by zone. Clicking a zone opens Due bills for that zone. Keys `invoice_due_zone.tabs.*` added to en and bn.
- Both tables stay mounted and the closed panel is hidden, so filters, the page number, data and the chosen zone stay the same when you switch tabs. The open panel fills the page frame and its table scrolls inside it. The zone table's 8-row limit (`maxVisibleRows`) was removed, because it no longer shares the screen with the bill list.
- Unchanged: the invoice date filter is still on the Due by zone tab and still applies to both lists, so the Due bills tab follows a date you set there without showing it. On a phone the table title is hidden (existing toolbar behaviour), so the zone name does not show on Due bills at that width.
- Checks: `scripts/ai/check` typecheck passed, 2,644 tests passed (`tests/unit/reports/invoice-due-zone-report.test.tsx`: 1 new, 2 updated). Not run: lint, Playwright suite.
- Browser check (headless Chromium, mk.isp.test Genfive copy, owner Fardus, no page errors): 1440 px light and 390 px dark. The tab bar stays at y = 80 on open, after a zone click (it switched to Due bills, "Tarek Hazari hat") and on the way back. A first run found the tab bar squashed to 8 px by the page frame's flex column; fixed with `shrink-0` on the tab bar and flex panels. Not seen: Bengali, a slow load, a reseller login.

## Dashboard graph: billed and collected — 2026-12-28

Branch `feat/dashboard-billed-collected-graph` in shadcn-client and isp-backend, committed and merged locally into `master` 2026-12-28 (d4577cfb). Not pushed. On merged `master`: `scripts/ai/check` typecheck passed, 2,643 tests passed. The graph groups by the invoice's bill date (see the backend report). The user picked option A from the prototype canvas (https://claude.ai/artifact/6NNAUATPTRZtf8EX5gwVJ5).

- `components/dashboard/items/DashboardRevenueChart.tsx` rebuilt: one bar per month for what was billed in it, split into collected (green) and still due (orange), the share collected above the bar and a short amount under it. Four tiles above with the year's billed, collected, still due (full amounts) and collection rate. Hover or focus on a month shows its three amounts. Title is now "Billed and collected".
- Billed is collected + due (the bill after discount), so the two parts always make the whole bar. Model: `components/dashboard/dashboard-graph-model.ts`. Same API (`dashboard-graph-chart`), no new field.
- Layout: the loading placeholder has the loaded card's shape (header, four tiles, plot, legend); an empty year keeps the plot's height. On a phone the plot scrolls inside its own box and opens at the latest months.
- Backend (same branch): the graph API now always returns January to December in order. Before, months with invoices came first and the empty ones after (Oct, Nov, Dec, Jan, …).
- Checks: `scripts/ai/check` typecheck passed, 2,643 tests passed (6 new in `tests/unit/dashboard/dashboard-graph-model.test.ts`). Backend `scripts/ai/test` 5,124 passed; no backend test covers the graph endpoint (it uses `MONTH()`, which the SQLite test database lacks). Not run: lint, Playwright suite.
- Browser check (headless Chromium, mk.isp.test, owner, no page or console errors): 1440 px light and dark, 390 px loaded as a phone; tooltip for December read 380,864.70 billed, 334,245.34 collected, 46,619.36 due, 88%. Not seen: Bengali, another year in the filter, a reseller login.
- Not changed: the graph still groups invoices by the month they were created, so "collected" is collected against that month's bills, not money received in that month.

## Fund figures: one meaning per screen (expense card, collection by fund and by collector) — 2026-12-28

Branch `fix/fund-figures-consistency` in shadcn-client and isp-backend, committed and merged locally into `master` 2026-12-28 (6916b607). Not pushed. On merged `master`: `scripts/ai/check` typecheck passed, 2,637 tests passed. Backend rules and the investigation behind it: top of `isp-backend/.ai/report.md`.

- Dashboard expense card: the API now sends money paid out; the card has a fourth line, "Awaiting approval" (`pending_expense_amount`), always shown so the card keeps its height.
- Fund statement (`/fund-statement`), under both layouts: new "Collection" card (`components/fund-statement/fund-statement-collection.tsx`, model `buildCollection`). Left: the money that went into each fund. Right: what each collector took, cash + bKash = total, with "Online / no collector" last. Both sides show the same total; if they ever differ the card says so. At phone width cash and bKash sit under the collector's name. It follows the fund filter. With an API that sends no `collectors`, only the fund side shows.
- `/funds`: columns renamed "Received Today" / "Received This Month" (bn আজ জমা / এই মাসে জমা).
- Checks: `scripts/ai/typecheck` passed. `scripts/ai/check`: 2,636 passed, 1 failed (`tests/unit/settings/invoice-print-settings.test.tsx`, not touched; it passed alone, 7 tests, and the backend suite was running at the same time). 5 new tests in `tests/unit/fund-statement/fund-statement-model.test.ts`. Not run: lint, Playwright suite.
- Browser check (headless Chromium, mk.isp.test = Genfive copy of 28 Dec, owner login, no page or console errors): dashboard expense card 736,916 this month, 798,895 last month, 306,955 awaiting approval; `/funds` shows the new headers and mamun 218,750; the statement's Collection card for December shows mamun fund 218,750 and collector Mamun 218,750 + 29,200 = 247,950, both sides 1,169,392.01. Seen at 1440 px and 390 px. Not seen: dark theme, Bengali, the print view, a staff login.
- Not done: the mobile app still labels the fund figures "Today" / "This month".

## Dashboard: network devices card console error — 2026-12-28

Branch `fix/dashboard-devices-skeleton-nesting`, merged locally 2026-12-28 into `master`. Not pushed.

- Error: "In HTML, <div> cannot be a descendant of <p>" on every dashboard load, since the card was added (3b2f60c6). While loading, the ONU count line (a `<p>`) held the `Skeleton`, which is a `<div>`.
- Fix: that line is now a `<div>` with the same classes (`components/dashboard/items/DashboardDeviceSummaryCard.tsx`). Same height, nothing moves.
- Checks: `scripts/ai/typecheck` passed; the card's test file 4 passed (1 new, which fails without the fix). Browser (headless Chromium, 1440 px, cp.isp.test and app.isp.test): before the fix 1 console error on each; after it 0, and the card still shows. Before the merge `scripts/ai/check`: typecheck passed, 2,632 tests passed.

## Platform notice: optional image — 2026-12-28

Branch `feat/notice-image` in shadcn-client, isp-backend and isptik-mobile, merged locally 2026-12-28 into web `master`, backend `main` and mobile `main`. Not pushed. Backend rules: top of `isp-backend/.ai/report.md`.

- Compose form (`/platform-notices/create` and edit): new optional "Image" field under Button link, platform only (`components/notice-authoring/notice-image-field.tsx`). Choosing or dropping a file uploads it at once to `POST /platform-notices/image`; the form keeps the returned path and sends it as `image` when saved. JPG, PNG or WebP, up to 1,000 KB (the upload goes through the Server Action, whose body limit is 1 MB). The × button takes the image off.
- Readers see the image when they open the notice (`NoticeDialog`: banner, board, inbox, popup, client portal) and on the full-page lock (`NoticeBlockPanel`), through `components/notices/notice-image.tsx`. Board, inbox and banner rows stay text only. The form's preview column shows it too.
- Layout: the field and the shown image use one 16:9 frame, so nothing moves when an image is chosen, removed or finishes loading. An image that fails to load leaves no frame.
- Not offered to companies and resellers on `/my-notices` (the request was for the platform; the API refuses `image` from them).
- Checks: `scripts/ai/typecheck` passed; `scripts/ai/test-related` 169 passed (3 new tests in `tests/unit/notice-authoring/notice-authoring-logic.test.ts` and `tests/unit/notices/notice-host.test.tsx`). Before the merge: `scripts/ai/check` typecheck passed; the whole suite had 1 failure in the first run (name not captured) and passed twice after, 2,631 tests, so that one is a flaky test. Mobile `flutter test` 698 passed, 26 skipped (1 new); `flutter analyze` no errors or warnings. Not run: lint, Playwright suite.
- Browser check 2026-12-28 (headless Chromium, local `isp` after the one migration, no page errors), at 1440 px and 390 px:
  - Form on app.isp.test: a PDF is refused with the message before any upload; a PNG uploads and shows in the frame; the Type row under the field stays at the same place empty, with an image and after removing it. The first run found a 24 px move (the remove button's tooltip wrapper took a line); fixed by positioning the corner slot itself, then re-measured at 0.
  - Saved and published to all tenants; on cp.isp.test the inbox opens the notice with the image. With the image held back 2 s, the text under it and the dialog height were the same before and after it arrived; the page scroll stayed at 0 on open and close.
  - The test notice was ended and deleted afterwards, and its file went with it. Six unused test uploads remain in `isp-backend/public/uploads/files/notice` (git-ignored); the API removes them at the first upload after 24 hours.
  - Not seen: the popup and the full-page lock with an image, the client portal, dark theme, the app on a phone.
- Found, not changed: staff / client / reseller photo uploads allow 2 MB in `lib/images/private-image.ts` but also travel through the Server Action, whose default body limit is 1 MB, so a photo between 1 and 2 MB is likely refused.

## Wallet recharge: default balance type by account — 2026-12-28

Branch `feat/wallet-recharge-default-type` in shadcn-client and isptik-mobile, merged locally 2026-12-28 into web `master` and mobile `main`. Not pushed. No backend change (the API still reads a missing `balance_type` as account).

Rule (user, 2026-12-28): a company's own recharge opens on SMS balance; a reseller's own recharge opens on account balance, as before. Either can pick the other.

- Web: `defaultRechargeBalanceType()` in `components/wallets/wallet-type.ts`; `BkashWalletForm` uses it and resets to it every time the dialog opens or closes.
- Mobile: the wallet page's top-up starts on SMS balance for a company and on account balance for a reseller until the user picks one.
- Not changed: the platform Super Admin's top-up dialog for a company still opens on account balance (not asked).
- Checks: web `scripts/ai/check`: typecheck passed, 2,628 tests passed (1 new). Mobile `flutter analyze` no errors or warnings, `flutter test` 697 passed, 26 skipped (1 new, 1 extended). Browser (headless Chromium, cp.isp.test): the dialog opens with SMS balance chosen, and opens on it again after account balance was picked and the dialog closed. Not seen: a reseller's dialog in the browser (no local reseller login), the app on a phone.

## Top bar wallet: one balance at a time — 2026-12-28

Branch `feat/wallet-balance-ticker` in shadcn-client and isptik-mobile, merged locally 2026-12-28 into web `master` (13aad4bd) and mobile `main` (772791e). Not pushed. No backend change. Prototype the user approved: https://claude.ai/artifact/76dW6FggvfGqJVHDBGKE4f

Rule (user, 2026-12-28): the top bar shows one balance at a time. Both above 0: account and SMS balance take turns with a smooth slide. One of them 0: only the other, no animation. Both 0: the account balance as 0, still (my choice, shown in the prototype and accepted).

- Web: `WalletBalanceButton` (`components/wallets/my-wallet.tsx`) has one fixed slot (`h-9 w-28 sm:w-48`). The roll is a CSS animation `animate-balance-roll` (new keyframes in `tailwind.config.ts`, 7 s loop, about 3 s per balance), off under reduce motion.
- Mobile: new `WalletBalanceChip` (`lib/features/field/wallet_balance_chip.dart`, 136 × 44) on the staff dashboard bar between the title and search, for `wallets.my`. A tap opens the wallet page; there a company now reads "Paid to ISPTIK. Subscription bills are paid from this balance." for account balance. The reseller home keeps its wallet card.
- Checks: web `scripts/ai/check`: typecheck passed, 2,627 tests passed (6 new in `tests/unit/wallets/wallet-balance-button.test.tsx`). Mobile `flutter analyze` no errors or warnings, `flutter test` 696 passed, 26 skipped (7 new). Not run: lint, Playwright suite.
- Browser (headless Chromium, local): cp.isp.test and app.isp.test at 1440 px and cp at 390 px show the SMS balance alone, still (their account balance is 0); the slot kept its size and place over 3 s; the roll animation is in the stylesheet; no page errors. Not seen live: the two balances taking turns (no local login has both above 0), and the app on a phone.

## Wallet: SMS balance — 2026-12-27

Branch `feat/wallet-sms-balance` (also in isp-backend and isptik-mobile). Uncommitted, not merged, not pushed. Rules and backend changes: top of `isp-backend/.ai/report.md`.

- Top bar and /my-wallets show the account balance and the SMS balance; transactions have a Balance type column and filter, and a reseller's client recharge names its client with a link.
- "Recharge with bKash" asks for the balance type (account / SMS) and says who is paid.
- Companies list: SMS Balance column; the Super Admin top-up dialog takes a balance type. Reseller SMS list of a company: each reseller's SMS balance and an "Add SMS balance" button for a Super Admin (`CompanyWalletForm` with `smsOnly`).
- Resellers list: SMS Balance column. SMS send confirm says "SMS balance".
- The web had no "pay client bill from reseller wallet" button, so nothing was removed here.
- Checks: `scripts/ai/check`: typecheck passed, 2,621 tests passed (380 files; 8 new tests in `tests/unit/company-wallets/` and `tests/unit/wallets/wallet-balance-type.test.ts`). Not run: lint, Playwright. Not checked in a browser: the local database is not migrated.
- Line endings: seven touched files use CRLF and were kept that way.
- Browser check 2026-12-27 (headless Chromium, local `isp` after the migration, no page errors): cp.isp.test /my-wallets shows Balance 0 and SMS Balance 500 in the top bar and chips, the Balance type column, and the bKash dialog with both choices (dialog height 357 px for either); /resellers has the SMS Balance column; app.isp.test /companies has the SMS Balance column, the company top-up dialog with the balance type, and the Resellers SMS access dialog, where "Add SMS balance" of ৳10 for reseller Abdul Karim was saved and the list showed 10.00. Not checked: a reseller's own login (no password known locally), a real bKash payment, sending an SMS.

## Wallet system: current-state report — 2026-12-27

Investigation only, for the planned wallet refactor (tenant and reseller). No code changed, no branch.

- Report: `isp-backend/docs/wallet-system-current-state-2026-12-27.md` (data model, balance mechanics, money in / out, undo, screens and permissions, local data, 14 structural obstacles, 5 decisions needed).
- Read: backend wallet models, services, controllers, requests, migrations; SMS, hotspot, subscription, bKash callers; web and mobile wallet screens (the last three groups by search agents, key claims spot-checked).
- Ran: read-only SQL on local `isp` (wallet counts, duplicates, balance against transactions). No tests, typecheck or lint run; nothing checked in a browser; production data not looked at.
- Working tree: this entry and the new doc are uncommitted.

## Funds list: "This Month" column, "Today" label — 2026-12-27

Branch `feat/fund-month-collection` in shadcn-client and isp-backend, uncommitted, not merged, not pushed.

- API: `GET /funds` rows carry `this_month_collection` beside `today_collection`: money paid into the fund from the 1st of this month to today, not transfers from other funds (the fund statement's "collected", via `FundLedger::statements`), in taka.
- Web: /funds has a "This Month" column (bn "এই মাস") right after the today column; the today column's label is now "Today" (bn "আজ"). `fund-column.tsx`, `fund-type.ts`, en/bn `fund.this_month_collection.label`.
- Checks: backend `FundControllerTest` 26 passed (1 new: this month vs last month); Pint clean. Web `scripts/ai/typecheck` passed; `scripts/ai/test-related` 126 passed (21 files, `fund-column.test.ts` updated). Not run: full suites, lint, Playwright. Not checked in a browser.
- Not changed: the mobile app's funds list still shows only today's collection.

## Client list counts follow the filters — 2026-12-27

Branch `fix/client-activity-filters` in shadcn-client and isp-backend, uncommitted, not merged, not pushed.

- Cause: the Online / Offline / Disabled counts on /clients come from `GET /client-activity`, which counted every client of the caller. It took no filters and ignored the staff member's assigned zones, so a status or zone filter changed the list total but not those three numbers.
- API: `getClientsActivity` now builds its client set with the same filter pipeline (`Filters::clientFilter()`: search, status, zone, package, network, quick filter…) and `AssignedZoneQuery::constrain()` as `GET /clients`. With no params the result is unchanged.
- Web: `client-table.tsx` splits the list params into the filter params and the selected count (`connection` / `status=0`). `ClientCount` gets only the filter params, so clicking Online does not drop Offline and Disabled to 0.
- Checks: backend `ClientControllerTest` 151 passed (1 new: zone and status filters; fails without the fix, 5 vs 3). Web `scripts/ai/typecheck` passed; `client-count.test.tsx`, new `client-table-activity-params.test.tsx`, `reseller-client-table.test.tsx` 12 passed; `scripts/ai/test-related` 12 passed. Not run: full suites, lint, Playwright. Not checked in a browser.
- Not changed: the mobile app's client list (`isptik-mobile`, `clientActivity()`) still asks for unfiltered counts; it keeps working as before.

## Client wallets filter: merged — 2026-12-26

`feat/client-wallet-filter` merged locally into shadcn-client `master` (3dad34ba) and isp-backend `main` (c30657f6). Not pushed. No conflicts.

**Checks after merge:** web `scripts/ai/check`: typecheck passed, 2,610 tests passed (377 files). Backend wallet tests (`WalletsControllerTest`, `WalletMoneyFlowsTest`, `WalletTransactionControllerTest`): 195 passed. Not run: backend full suite, lint, Playwright suite. No migration or permission change.

## Client wallets: client and note filter — 2026-12-26

Branch `feat/client-wallet-filter` in shadcn-client and isp-backend, committed, not merged, not pushed.

- /client-wallets had no filter. The toolbar now has the filter button (inline / below position from ⚙, like other lists) with a note box ("Search note", contains) and a client dropdown (`/dropdown-clients`, as on payments). `components/wallets/client-wallet-filter-schema.ts`; existing en/bn keys reused.
- API: `GET /client-wallet` accepts `client_id` and `note`. The list stays limited to the caller's own company and reseller, so another tenant's client id returns nothing. The note match (LIKE with "%"/"_" as text) is one helper shared with the wallet transactions filter.
- Checks: backend `WalletsControllerTest` 61 passed (2 new), `WalletMoneyFlowsTest` + `WalletTransactionControllerTest` 134 passed; Pint clean; PHPStan on the controller: no new errors (4 older ones left, 1 removed). Web `scripts/ai/typecheck` passed; no unit test imports the changed files. Headless Chromium on cp.isp.test: API totals 209 → note "created" 209, note "zzqq" 0 ("No results" shown), note + client Liton Islam 1; client Moushumi Islam alone 1. No page errors. Not run: full suites, lint, Playwright suite.

## Form switch + page margin scroll: merged into `master` — 2026-12-26

`fix/form-switch-align` (87315ed0) and `fix/page-margin-scroll` (8b2981ad) merged locally into `master`. Not pushed. Only conflict: both report entries at the top of this file, both kept.

**Checks on merged `master`:** `scripts/ai/check`: typecheck passed; 2,610 tests passed (377 files). Not run: lint (the config does not run), Playwright suite. Switch alignment still not looked at in a browser.

## Wheel scrolls the page from the side margins — 2026-12-26

Branch `fix/page-margin-scroll` (from `master`), committed, not merged, not pushed. Separate from `fix/form-switch-align`.

- Cause: centred pages scroll inside their own box (`md:w-3/4 mx-auto` FormBuilder `fullPage` forms such as Add staff; `max-w-6xl` page roots that the fixed layout turns into the scroller, such as /my-notices/create). On wide screens a wheel over the margins beside that box hit nothing scrollable.
- Fix, once for every dashboard and client-portal page: `PageContainer` uses `hooks/use-margin-wheel-scroll.ts` (logic in `lib/margin-wheel.ts`). A wheel inside the page area that would scroll nothing is passed to the scrollable box under the middle of the page at the pointer's height. No style change: the form keeps its width and its scroll bar where it was. Wheels that already scroll something, pinch zoom (Ctrl), sideways scrolling and dialogs (rendered outside the page area) are untouched. Public pages scroll the window and did not have the problem.
- Checks: `scripts/ai/typecheck` passed; `tests/unit/lib/margin-wheel.test.ts` 5 passed; `scripts/ai/test-related` 7 passed. Headless Chromium on cp.isp.test at 1600×900: /staffs/create and /my-notices/create, wheel down 300 / up 200 over left margin, right margin and form all moved the form 0 → 300 → 100; with the change stashed the margins moved nothing (0 → 0). No page errors. Not run: full suite, lint, Playwright suite. Not checked: a real trackpad (momentum), phone width (no margins there, so nothing changes).
## Form switch lines up with the boxes beside it — 2026-12-26

Branch `fix/form-switch-align`, committed, not merged, not pushed.

- Cause: FormBuilder's switch drew its label beside the toggle at the top of the grid cell, while every other field draws the label, then a 36 px box. On Add staff, "Location tracking (staff app)" therefore sat above the line of "Status" / "Duty starts".
- Fix at the field, not the page: `components/form/switch.tsx` gets a `stacked` option (label above, toggle centred in an `h-9` row); `components/form-builder/fields/switch.tsx` always uses it. Every FormBuilder switch now lines up the same way (staff, hotspot zone/package, device, payment gateway, notice, reseller, product out, OLT access, demo request, subscription plan). The subscription plan's one-off `items-end pb-1.5` patch is removed. The three direct uses outside FormBuilder (reseller settings, current plan card, login support settings) keep the label beside the toggle.
- Checks: `scripts/ai/typecheck` passed; `scripts/ai/test-related` 833 passed after updating the FormBuilder field-markup snapshots (only the switch markup changed). Not run: full suite, lint, Playwright. Not checked in a browser.

## Login page support: new greeting + open on page load — 2026-12-26

Branch `fix/login-support-welcome` in isp-backend and shadcn-client, uncommitted, not merged.

- Default greeting now speaks to existing customers and to ISPs that want to start: "Hi! How can we help you? Need help with your account, or want to run your ISP on ISPTIK? …" (en + bn). A saved setting keeps its own text; the local `isp` copy was updated to the new text.
- New setting `open_by_default` (default on, also for settings saved before it existed): the window is open when /admin loads on screens from 768 px; phones keep the round button so the login form stays free. Switch under Support inbox → Login page support → Help window.
- Checks: `tests/Feature/LoginSupportTest.php` 6 passed; Pint and PHPStan clean on changed files; web typecheck passed, login-support unit tests 4 passed. Headless Chromium on cp.isp.test/admin: desktop loads open with the new greeting and closes on click; 390 px phone loads closed and opens on tap; no page errors.

## Login page support: merged into `master` — 2026-12-26

`feat/login-support` (4df591cb) merged locally into `master` (d8bbeb29). Not pushed. API half merged into isp-backend `main` the same day.

**Checks on merged `master`:** `scripts/ai/check`: typecheck passed; 2,605 tests passed (376 files). Not run: lint (the config does not run), Playwright suite.

## Login page support: built (web; API in isp-backend) — 2026-12-26

Branch `feat/login-support` in shadcn-client and isp-backend, uncommitted, not merged, not pushed. Replaces the 2026-12-26 prototype (same screens, now on the API).

**Built**
- `/admin`: the help window, fed server-side from `GET public/login-support?host=` (60 s cache, nothing drawn when off). Guest chat and ticket go to the API; the browser keeps name, phone and one 64-hex secret per thread (`login-support:guest`); an open chat asks for new replies every 5 s (tickets 20 s) while the page is visible; closed, resolved and "moved to ticket" states; pictures sent by support show as a note.
- Support inbox → Login page support: loads and saves `platform-support-admin/login-support`, Save only with `platform-support-admin.login-support-update`, "Undo changes" back to the saved copy, preview on an in-memory stand-in (nothing sent). Menu item needs `platform-support-admin.login-support`.
- Inbox: "Guest" tag and phone in the list, guest name, phone (WhatsApp link) and issue type in the thread panel, company = the login page's company, filter "Who wrote".
- `login_support.*` keys in en/bn; `tests/unit/login-support/login-support-model.test.ts` (4); menu test for the new permission.

**Checks**
- `scripts/ai/typecheck` passed; `scripts/ai/test-related`: 451 passed; new unit file: 4 passed (it caught a +880 phone bug, fixed).
- Headless Chromium on the local stack: platform saved the setting, the window appeared on cp.isp.test/admin, guest chat PS-C-4 reached the inbox with guest details, the platform reply reached the guest by polling, guest reply sent, conversation still listed after reload. No page errors besides NextAuth session fetches cut off by navigation.
- Not run: full suite, lint, Playwright suite. Not checked: Bangla and dark theme in the browser.

**Local data left:** local `isp` has login support switched on with test number 01712345678 and the guest chat PS-C-4 ("Rahim Test").

**Unrelated working-tree changes:** none.

## Login page support window: prototype (web only, no API) — 2026-12-26

Branch `feat/login-support-prototype` in shadcn-client, uncommitted, awaiting the user's review. No backend change. Settings and guest conversations are kept in the browser (localStorage) until the real API is built.

**User decisions (2026-12-25):** ISPTIK's support only (one platform setting, every company's /admin shows it); guest chat continues live in the window (browser remembers it), tickets get a reference; guest gives name + phone; the platform keeps its own editable issue type list, each type switched on for tickets, chat or both.

**Built**
- `/admin`: round help button bottom right → window with greeting and hours, WhatsApp numbers (copy, open in WhatsApp via wa.me), "Start a chat" / "Create a ticket", "Your requests" list; chat and ticket forms (name, phone, issue type chips, message); conversation view with a stand-in first reply.
- Support inbox → "Login page support" (`/platform-support-admin/login-support`): on/off, heading, greeting, hours (English + Bangla), WhatsApp numbers (label, number, shown, order, delete), allow tickets / allow live chat, first chat reply, issue types (English + Bangla name, ticket / chat switches, order, delete), live preview beside the form.
- `components/login-support/`; `WhatsAppIcon` exported from `client-whatsapp-link.tsx`; menu item, breadcrumb, `login_support.*` keys in en/bn; menu tests list the new link.

**Checks**
- `scripts/ai/typecheck` passed. `scripts/ai/test tests/unit/menu`: 40 passed.
- Headless Chromium on localhost:3000: guest chat and ticket flows, validation, copy (clipboard held the number), WhatsApp link `https://wa.me/8801712345678`, 390 px phone; platform login (app tenant): settings page, chat switched off → preview hides chat, Save stored. No page errors. Not run: full suite, lint, Playwright suite.

**Unrelated working-tree changes:** none.

## Wi-Fi hotspot zones: merged into `master` — 2026-12-23

`feat/hotspot-finish` (segments 2 to 9) merged locally into `master` (82b47632). Not pushed. One conflict, in this report file only: both entries kept. API half merged into `main` of isp-backend the same day.

**Checks on merged `master`:** `scripts/ai/check`: typecheck passed; 2,600 tests passed (375 files). Not run: lint (the config does not run), Playwright.

## Wi-Fi hotspot zones, segment 9: finish (web; API in isp-backend) — 2026-12-22

Branch `feat/hotspot-finish` (from `feat/hotspot-zone-owner`) in shadcn-client (worktree `shadcn-client.worktrees/hotspot-zones`) and in isp-backend, committed, not merged, not pushed. Plan and rollout list: `isp-backend/docs/hotspot-zones-plan.md` (sections 9 and 10).

**Built**
- System health: the texts of the four hotspot checks (`hotspot_router_silent`, `hotspot_zone_without_package`, `hotspot_online_sale_closed`, `hotspot_owner_without_access`) in English and Bengali, their columns ("Zone", "Last read", "Reason", "What is missing", "Detail"), and two cells in `system-health-finding.tsx`: "Last read" as a date (or "Never"), and what blocks an online sale in words.

**Checks**
- `scripts/ai/check`: typecheck passed; 2,598 tests passed (375 files). New: 1 in `tests/unit/system-health/system-health-text.test.ts`.
- Not run: lint (the config does not run), Playwright.

**Last browser pass (headless Chromium, local `isp` database, demo company CP)**
- Bengali: Zones, Packages, Vouchers, Voucher batches, Online users and Sales showed Bengali headings and no raw translation key. The public login page showed Bengali for a visitor whose language is Bengali.
- Phone 390 px: none of the six pages overflows sideways. The load shift of the shared chips toolbar is 0.03 to 0.08 on the pages with chips (0.01 on Voucher batches, which has none); not fixed here, as on every other chip page.
- System health: after "Run now" the report showed "2 hotspot zone(s) were not read from the router lately" with its explanation, which is true on this machine: the scheduler is stopped. No raw key, no console error.

**Unrelated working-tree changes:** none.

**Open after this work** (also in the plan, section 10): the phone-width chips shift; the mobile app (its health strings need regenerating, its hotspot screens are not built).

## Wi-Fi hotspot zones, segment 8: "My hotspot" for the zone owner (web; API in isp-backend) — 2026-12-22

Branch `feat/hotspot-zone-owner` (from `feat/hotspot-sales`) in shadcn-client (worktree `shadcn-client.worktrees/hotspot-zones`) and in isp-backend, committed, not merged, not pushed. Plan: `isp-backend/docs/hotspot-zones-plan.md`. Prototype board 8.

**Built**
- `/my-hotspot`: five figures (wallet balance, unused vouchers, online now, sales today, profit today), "Sell one voucher", a card per zone (state, router warning, unused, online, sold today, and its packages with "Sell at", "Your cost", "Your profit"), a note on who does what, and the batches list with "Make vouchers" under it.
- Menu item "My hotspot", first in the Hotspot group, for a reseller's staff only. The company's staff do not see it: their zones are on the Zones page.
- Zones list: "Cannot open the hotspot screens yet" under the owner's name when the reseller has no hotspot add-on, with what that means in a tooltip.
- Breadcrumb title; English and Bengali text (`hotspot.owner.*`, `hotspot.zone.owner.no_access*`).

**How it follows the owner's instructions**
- Built-in components: `StatChips`, `Card`, `MyBadge`, `MyTooltip`, `Skeleton`, and the existing batches table and sell form as they are. No shared component was changed.
- Theme tokens only.

**Layout stability**
- The figures are always rendered. The zones area keeps the height of a card with a few packages while it loads. Measured in the browser check below.

**Checks**
- `scripts/ai/check`: typecheck passed; 2,597 tests passed (375 files). New: 7 in `tests/unit/hotspot-owner/hotspot-owner.test.tsx`, 1 in `tests/unit/menu/menu-items.test.ts`.
- Not run: lint (the config does not run), Playwright.

**Browser check (headless Chromium, local `isp` database, demo company CP)**
- Zones list as the company: "Bus Stand", given to the demo reseller "Abdul Karim", showed "Cannot open the hotspot screens yet" under the owner; after the reseller got the hotspot add-on it showed "Reseller". Layout shift 0.
- As the owner (the company's staff switched to the reseller from the Resellers list): the Hotspot menu held "My hotspot", Vouchers, Voucher batches, Online users and Sales, and no Zones or Packages. "My hotspot" showed the wallet (৳ 35,780), the zone "Bus Stand" as running, and its three packages with "Sell at", "Your cost" and "Your profit".
- "Make vouchers" offered only "Bus Stand", said "wallet is charged ৳ 70 now" for five 1-day cards, and opened the cards (codes `BS-…`). The page then showed wallet ৳ 35,710, 5 unused vouchers and the batch in the list.
- The company's pages typed by address (`/hotspot-zones`, `/hotspot-packages`) load nothing for the owner: the API answers 403. The Sales page opened with the owner's own sums.
- Found and fixed during the check: the zone card was taller than the space kept for it, so the note and the list moved when it arrived (shift 0.07). The zones area now keeps the height of a card with a few packages; the shift is 0.016.
- Dark looked right. Not checked in the browser: Bengali and phone width on this page.

**Left in the local database (demo company CP):** the zone "Bus Stand" belongs to the reseller "Abdul Karim" (id 22); that reseller's subscription has the "Wi-Fi hotspot" add-on (free, given by the platform's own service); batch 1 of "Bus Stand" with five vouchers, paid with ৳ 70 from the reseller's wallet.

**Unrelated working-tree changes:** none.

**Next:** segment 9 (finish).

## Wi-Fi hotspot zones, segment 7: Sales page and "Sell one voucher" (web; API in isp-backend) — 2026-12-22

Branch `feat/hotspot-sales` (from `feat/hotspot-login-page`) in shadcn-client (worktree `shadcn-client.worktrees/hotspot-zones`) and in isp-backend, committed, not merged, not pushed. Plan: `isp-backend/docs/hotspot-zones-plan.md`. Prototype board 6.

**Built**
- `/hotspot-sales`: four sums (sold, sales value, company income, owners' profit; a reseller's staff read "Paid to the company" and "Your profit"), a switch between "By zone", "By package", "By day" and "Each sale", filters by sale date, code or phone, zone and how it was sold.
- "Money of sold cards still in hand": one line above the list with each holder's amount, and "Record my ৳ …" for the signed-in holder (permission `hotspot-sales.record`), with a confirmation. Company staff only.
- "Sell one voucher" (the page's add button, and a button on the Vouchers page): zone, package, optional mobile number; after the save the code is shown large to hand over.
- Each sale shows where its money is: "In the books", "With the holder" or "Owner's wallet".
- Menu item "Sales"; list page `hotspot_sales`; breadcrumb title; English and Bengali text (`hotspot.sale.*`).

**How it follows the owner's instructions**
- Built-in components: `DataTable`, `StatChips`, `ToggleGroup` (as the language switch uses it), `FormBuilder` (dropdown with `dependsOn`), `MyDialog` (confirm footer), `MyButton`, `MyBadge`. No shared component was changed.
- Theme tokens only.

**Layout stability**
- The four sums and the four view buttons are always rendered. The view switch and the "in hand" line share one line of one height above the list. Measured in the browser check below.

**Checks**
- `scripts/ai/check`: typecheck passed; 2,589 tests passed (374 files). New: 18 in `tests/unit/hotspot-sales/hotspot-sale.test.tsx` (21 with the parameterised cases counted one by one).
- Updated expectations: `tests/unit/menu/menu-items.test.ts`, `tests/unit/dashboard/dashboard-breadcrumb.test.ts`, `tests/unit/settings/fixtures/setting-values.json` (the new list's two settings).
- Not run: lint (the config does not run), Playwright.
**Browser check (headless Chromium, local `isp` database, demo company CP), after the owner approved migration `2027_01_08_100007` and `update:permission`**
- Sales page: the four sums; "By zone", "By package", "By day" and "Each sale" each showed the four used cards (৳ 80). Desktop layout shift 0.004 on load and through the view changes; no console error.
- Money in hand: "Rafiqul Islam: ৳ 80 (4 cards)" with "Record my ৳ 80"; the confirmation; after "Record" the toast, the line gone, and every sale "In the books".
- "Sell one voucher": zone and package chosen, the code shown large; the Sales list and its sums followed without a reload; the button is also on the Vouchers page (shift 0.003).
- Dark looked right. Phone 390 px: no sideways overflow; the load shift of the shared chips toolbar is there as on the other chip pages (0.07).
- Found and fixed during the check:
  - the "money in hand" line stretched to half the page, because the page gives its children the full height: the list and the line now sit in their own column and the line has one height;
  - with the view switch in the toolbar the toolbar wrapped on load (shift 0.16 to 0.23): the switch moved to the line above the list;
  - the Sales list did not follow a voucher sold by hand: the sell form now refreshes the sales as well.
- Not checked in the browser: an online sale (no bKash sandbox), a reseller's side, deleting a hotspot payment (the demo company refuses deletes; the API tests cover it), Bengali on this page.

**Left in the local database (demo company CP):** three hotspot receipts in the "cash" fund of the signed-in admin (৳ 80 for four cards, ৳ 15 and ৳ 5 for two vouchers sold by hand), the invoice type "Hotspot voucher", two more vouchers. The demo company's Admin role was given the new permission `hotspot-sales.record` by hand (see the backend report).

**Unrelated working-tree changes:** none.

**Next:** segment 8 (zone owner).

## Wi-Fi hotspot zones, segment 6: customer login page (web; API in isp-backend) — 2026-12-22

Branch `feat/hotspot-login-page` (from `feat/hotspot-sessions`) in shadcn-client (worktree `shadcn-client.worktrees/hotspot-zones`) and in isp-backend, committed, not merged, not pushed. Plan: `isp-backend/docs/hotspot-zones-plan.md`. Prototype board 9.

**Built**
- `/hotspot/{zone}`: the public login page of a zone, outside the marketing layout and made for a phone. Code box with "Connect"; when the zone sells online, the packages with their prices, a mobile number and "Pay with bKash"; after the payment the code in large type with "Connect". The page keeps what the router handed over (login address, device, where the customer wanted to go) across the trip to bKash.
- A right code is sent to the router's login address as a form, like the router's own page does. Opened away from the zone's Wi-Fi, the page only says the code is right.
- Messages for: wrong code (the API's own reason), zone switched off, payment cancelled or failed, money received but the code not made yet (do not pay again, call the help number), code not on the router yet.
- Zones list: "Login page" on a zone that is set up: the page's address (open, copy), "Download login.html" and the three steps for the technician, the hosts the router lets through before login.
- `/hotspot` is a public path (`lib/auth/public-routes.ts`); the staff pages `/hotspot-zones` and the like stay behind the sign-in.
- bKash payments list knows the purpose "Hotspot voucher".
- English and Bengali text (`hotspot.portal.*`, `hotspot.zone.login_page.*`, `bkash_payment.purpose.hotspot_voucher`).

**How it follows the owner's instructions**
- Built-in components: `InputField` in `react-hook-form` forms with zod (as the pay page does), `MyButton`, `Card`, `MyDialog`, `Skeleton`, `RowActions`. No shared component was changed; `usePackageLine` only takes a narrower type now.
- Theme tokens only.

**Layout stability**
- Both inputs reserve their error line; the problem line under each form keeps its height; the dialog's address box has one height for loading, address and error. Measured in the browser check below.

**Checks**
- `scripts/ai/check`: typecheck passed; 2,568 tests passed (373 files). New: 27 in `tests/unit/hotspot-portal/hotspot-portal.test.tsx`.
- Not run: lint (the config does not run), Playwright.
**Browser check (headless Chromium, local `isp` database, demo company CP, demo router), after the owner approved migration `2027_01_08_100006`**
- Zones list, "Login page" of "City Hostel": the address, the three steps, the hosts (`cp.isp.test, localhost, *.bka.sh, *.bkash.com`); "Download login.html" saved a 1,550-byte file whose redirect points at the zone's page with the router's variables.
- The page with nobody signed in, phone 390 px, light and dark: title, code box, the three packages with prices, mobile number, "Pay ৳ 5 with bKash" (follows the chosen package). Layout shift 0 on load and 0 after the errors showed; no sideways overflow.
- Wrong code and cancelled code: the API's reason under the field. Wrong mobile number: the format message, and no payment started.
- Right code with a router login address in the link: the page posted `username=CH-252206&password=&dst=…` to that address (a stand-in for the router) and the browser went there. Right code without one: "This code is right (1 day)…".
- `?status=cancel`: "You cancelled the payment." Unknown zone: the "not available" card. A zone without online sale: the code box only.
- Found and fixed during the check: the API's reason sat one empty line under the field, and the two main buttons were outlined. The reason now uses the field's own error line and the buttons are primary.
- Not checked: paying (no bKash sandbox to pay in; the tests fake bKash), the page inside a phone's captive browser, Bengali on this page.
- The only console messages were the browser's own notes of the two refused codes (HTTP 422).

**Left in the local database (demo company CP):** online sale switched on for "City Hostel"; eight walled garden rows on the demo router.

**Unrelated working-tree changes:** none.

**Next:** segment 7 (money and sales).

## Wi-Fi hotspot zones, segment 5: Online users page (web; API in isp-backend) — 2026-12-22

Branch `feat/hotspot-sessions` (from `feat/hotspot-vouchers`) in shadcn-client (worktree `shadcn-client.worktrees/hotspot-zones`) and in isp-backend, committed, not merged, not pushed. Plan: `isp-backend/docs/hotspot-zones-plan.md`. Prototype board 5.

**Built**
- `/hotspot-sessions` "Online users": list (code, zone, package, device, IP address, state, online for, time left, data used), chips (online, ended), search by code, phone, device or IP, zone and state filters. Who is online comes first.
- The list and the zone readings refresh by themselves every minute, without a skeleton over rows that are already there.
- Toolbar: one line saying when the routers were last read, or how many zones have a router that does not answer (the reasons in a tooltip), and "Read the routers now".
- "Disconnect" on an online session of a zone the signed-in side sells in, with a confirmation that says the voucher keeps its time.
- Zones list: "Router does not answer" under the state of a zone that is set up, with the reason in a tooltip.
- Menu item "Online users"; list page `hotspot_sessions`; breadcrumb title; English and Bengali text (`hotspot.session.*`, `hotspot.zone.router_no_answer`).

**How it follows the owner's instructions**
- Built-in components only: `DataTable`, `StatChips`, `RowActions`, `MyDialog` (confirm footer), `MyBadge`, `MyButton` (`action="sync"`), `MyTooltip`; `useMonitoringFormat` for durations and "x ago", `formatDataUsage` for data. No shared component was changed.
- Theme tokens only (`theme-tone-warning`, `text-muted-foreground`).

**Layout stability**
- Chips are always rendered. The reading line keeps a fixed minimum width and height while the zones load and when its text changes. Measured in the browser check below.

**Checks**
- `scripts/ai/check`: typecheck passed; 2,541 tests passed (372 files). New: 25 in `tests/unit/hotspot-sessions/hotspot-session.test.tsx` (two of them for the zones list's router state).
- Updated expectations: `tests/unit/menu/menu-items.test.ts`, `tests/unit/dashboard/dashboard-breadcrumb.test.ts`, `tests/unit/settings/fixtures/setting-values.json` (the new list's two settings).
- Not run: lint (the config does not run), Playwright.
**Browser check (headless Chromium, local `isp` database, demo company CP, demo router), after the owner approved migration `2027_01_08_100005`**
- Four test devices logged in on the demo router (one logged out again) and the router read: the list showed three online and one ended, with device, IP, online for, time left and data used; chips 3 and 1; "Read from the routers 23 seconds ago".
- "Read the routers now": toast "The routers were read.", the line moved to "1 second ago".
- Disconnect of one session: confirmation text, toast, the row turned to "Ended" and lost its button.
- Desktop layout shift 0.0003 on load and 0.0006 after the refresh. Dark mode and Bengali looked right; no raw translation key. No console error.
- Phone 390 px: no sideways overflow; the reading line sits on its own row. The load shift of the shared chips toolbar is there as on the other chip pages (0.05); not fixed here.
- Zones list: both zones "Running", no router warning.
- Not checked in the browser: the "router does not answer" texts (the demo router always answers; unit and API tests cover them), a reseller's side.

**Left in the local database (demo company CP):** four sessions of "City Hostel" (two online, two ended) and four vouchers in use. The scheduler is stopped, so nothing reads the router again by itself.

**Unrelated working-tree changes:** none.

**Next:** segment 6 (customer login page).

## Wi-Fi hotspot zones, segment 4: Vouchers and Voucher batches pages (web; API in isp-backend) — 2026-12-22

Branch `feat/hotspot-vouchers` (from `feat/hotspot-packages`) in shadcn-client (worktree `shadcn-client.worktrees/hotspot-zones`) and in isp-backend, committed, not merged, not pushed. Plan: `isp-backend/docs/hotspot-zones-plan.md`. Prototype boards 4 and 7.

**Built**
- `/hotspot-vouchers`: list (code, package, zone, status, sold by, first login, ends, device), status chips (unused, in use, finished, cancelled), search by code or phone, zone and status filters. "Cancel voucher" on an unused voucher of a zone the signed-in side sells in, with a confirmation.
- "Make vouchers" dialog (`FormBuilder`): zone, package (the packages of the chosen zone, each with its price), how many, code style, who holds the cards (company staff only). A summary box shows what there is to collect, and what the wallet is charged in a reseller's zone. After the save the cards open for printing.
- "Print cards" dialog: the unused codes of a batch as cards (Wi-Fi name, price, package line, code, how to use it, help number), printed through the shared `printElement` helper.
- `/hotspot-voucher-batches`: batch and zone, package, unused of quantity, card value, wallet charge, held by, made; "Print cards" and, when the router missed some, "Send to the router".
- Menu items "Vouchers" and "Voucher batches"; list pages `hotspot_vouchers` and `hotspot_voucher_batches`; breadcrumb titles; English and Bengali text (`hotspot.voucher.*`).

**How it follows the owner's instructions**
- Built-in components only: `DataTable`, `StatChips`, `FormBuilder` (dropdown with `dependsOn`, number, custom), `MyDialog` (its own confirm footer for the cancel), `RowActions`, `MyBadge`, `MyButton`, `DisplayCount`, `Skeleton`, `printElement`. No shared component was changed in this segment.
- Theme tokens only; the cards use `bg-card`, `bg-muted`, `border-border`, and print dark text on white through the print helper's light palette.

**Layout stability**
- Chips are always rendered. The summary box in the form has a fixed minimum height: the dialog measured 465 px before and after it filled in. Desktop layout shift 0 on both pages.

**Browser check (headless Chromium, local `isp` database, demo company CP, demo router)**
- Made a batch of 12 in "City Hostel" from the dialog; the cards opened; the printed sheet was saved as a PDF and read (12 cards, three across, dark text on white cards).
- Vouchers list and chips; cancelled one voucher (the list and the chips followed); batches list.
- Phone 390 px: no sideways overflow, dialogs fit. The load shift of the shared chips toolbar is there as on the other chip pages (0.08 on Vouchers, 0.01 on Batches, which has no chips); not fixed here.
- Not checked in the browser: a reseller's side (the demo company has no reseller login at hand; the API tests cover it and the zone owner's screens are segment 8), "Send to the router" (the push did not fail; unit and API tests cover it), Bengali and dark on these two pages beyond the card dialog in dark.
- No console error from these pages.

**Left in the local database (demo company CP):** batch 1 of "City Hostel" with 12 vouchers, one of them cancelled.

**Checks**
- `scripts/ai/check`: typecheck passed; 2,516 tests passed (371 files). New: 26 in `tests/unit/hotspot-vouchers/hotspot-voucher.test.tsx`.
- Updated expectations: `tests/unit/menu/menu-items.test.ts`, `tests/unit/dashboard/dashboard-breadcrumb.test.ts`, `tests/unit/settings/fixtures/setting-values.json` (the four new list settings).
- Not run: lint (broken config, as before), Playwright suite.

**Unrelated working-tree changes:** none. During the browser check the main `shadcn-client` and `isp-backend` checkouts were pointed at this branch (detached); both are back on `master` / `main`.

## Wi-Fi hotspot zones, segment 3: Packages page, and the browser check of segments 2 and 3 (web; API in isp-backend) — 2026-12-22

Branch `feat/hotspot-packages` (from `feat/hotspot-zones`) in shadcn-client (worktree `shadcn-client.worktrees/hotspot-zones`) and in isp-backend, committed, not merged, not pushed. Plan: `isp-backend/docs/hotspot-zones-plan.md`. Prototype board 3.

**Built**
- `/hotspot-packages`: list (package, speed, valid for, data, devices, price, reseller's cost, sold in, status), count chips (on sale, off), search, zone and status filters, add, edit, delete.
- Add/edit dialog (`FormBuilder`, two columns): speeds in Mbps, time as a number and a unit (days, hours, minutes), data limit in GB (empty: no limit), devices, price, reseller's cost, "Sold in all zones" switch, and a zone list that shows only while that switch is off. The form refuses a reseller's cost above the price, a time over one year, and chosen zones with no zone.
- After a save the API names the routers that did not answer; the form shows them in a warning toast.
- Menu item "Packages" in the Hotspot group; list page `hotspot_packages` registered; breadcrumb titles for both hotspot pages; English and Bengali text (`hotspot.package.*`).
- Zone form: shorter labels with the explanation in a tooltip (they wrapped to two lines), no required mark on the router while editing.

**A shared component was changed: `components/form-builder/layout/visible-field.tsx`**
- Defect found in the browser: on edit, a field that is hidden until the record arrives (the zone list, hidden until "Sold in all zones" is known to be off) lost its saved value. The hide effect cleared the field from a stale render when React ran it again after the form was filled (strict mode, so development only; the ordering was fragile everywhere).
- Fix: before clearing, the effect asks the form itself whether the rule still hides the field. Nothing else changes: a hidden field is still set to its reset value.
- Tests: two new cases in `tests/unit/form/builder/form-builder-conditions.test.tsx` (one fails without the fix); all 333 form tests pass.

**Browser check (headless Chromium, local `isp` database, demo company CP, demo router)**
- Zones: empty list, add dialog, interface list from the router, router check lines, save → "Running"; edit dialog; a second zone made by API.
- Packages: empty list, required-field messages, add (all zones), add (hours, data limit, two chosen zones), edit with the zones loaded, the cost-above-price message, save.
- Desktop 1440 px: layout shift 0 on both pages, also with the list delayed by 1.5 s. Dark theme and Bengali: read correctly, no fixed colour.
- Phone 390 px: no sideways overflow; dialogs fit. A layout shift of 0.03 (packages) and 0.08 (zones) on load, when the chips row takes its phone layout. The existing Funds page does the same (0.03): it comes from the shared chips toolbar, not from these pages, and is **not fixed here**.
- Delete: the confirmation opens; the demo company refuses the delete itself ("This action is turned off in the demo"), so deleting was proven only by the API tests.
- No console error from these pages.

**Left in the local database (demo company CP only)**
- The add-on "Wi-Fi hotspot" given to CP's subscription (through the platform API), two zones on the demo router "Mirpur Core" (City Hostel, Bus Stand) and three packages (1 day, Night pack, 30 minutes). They cannot be deleted as the demo user.

**Checks**
- `scripts/ai/check`: typecheck passed; 2,484 tests passed (370 files). New: 17 in `tests/unit/hotspot-packages/hotspot-package.test.tsx`, 2 in the form-builder conditions file, 1 breadcrumb case.
- Updated expectations: `tests/unit/menu/menu-items.test.ts`, `tests/unit/settings/fixtures/setting-values.json` (the two new list settings).
- Not run: lint (broken config, as before), Playwright suite.

**Unrelated working-tree changes:** none. During the browser check the main `shadcn-client` and `isp-backend` checkouts were pointed at this branch (detached) so the running dev server and container served it; both are back on `master` / `main`.

## Wi-Fi hotspot zones, segment 2: Zones page (web; API in isp-backend) — 2026-12-22

Branch `feat/hotspot-zones` in shadcn-client (worktree `shadcn-client.worktrees/hotspot-zones`) and in isp-backend, committed, not merged, not pushed. Plan: `isp-backend/docs/hotspot-zones-plan.md` (approved 2026-12-22). Prototype: https://claude.ai/artifact/EcfcBcqLvxrMWyRy6PyKLQ (boards 1 and 2).

**Built**
- `/hotspot-zones`: list (zone and Wi-Fi name, router, interface, address range, sold by, status), count chips in the toolbar (running, switched off, not set up), search and router filter, add, edit, delete, and "Set up on the router" on a zone that is not set up.
- Add/edit dialog (`FormBuilder`, two columns): on create the interface dropdown loads from the chosen router and marks an interface that PPPoE, another hotspot or another zone uses; a "Router check" box under the fields reads the router again when the router, interface or a complete range changes. On edit the router, interface and range are shown and cannot be changed.
- Menu group "Hotspot" (id 48, Wi-Fi icon, feature `hotspot`) with "Zones", shown with `hotspot-zones.access`.
- List page `hotspot_zones` registered, so the page has the filter position and row actions settings.
- English and Bengali text (`hotspot.zone.*`, `menu.hotspot.*`).

**How it follows the owner's instructions (2026-12-22)**
- Built-in components only: `DataTable`, `StatChips`, `FormBuilder` field types (text, tel, dropdown, switch, custom), `MyDialog`, `FormTrigger`, `RowActions`, `deleteRowAction`, `MyBadge`, `Skeleton`. No shared component was changed.
- Theme tokens only (`border-border`, `bg-muted`, `text-muted-foreground`, `theme-tone-*`); no fixed colour.
- Different from the prototype: the form is the usual dialog, not a full page with a side panel, and the status is shown with the existing badge.

**Layout stability**
- The chips are always rendered (0 while loading). The router check box keeps a fixed minimum height for its five possible lines and keeps the last answer, dimmed, while the next one loads.

**Checks**
- `scripts/ai/check`: typecheck passed; 2,461 tests passed (369 files), 11 new in `tests/unit/hotspot-zones/hotspot-zone.test.tsx`.
- Updated expectations: `tests/unit/menu/menu-items.test.ts` (one more group and link), `tests/unit/settings/fixtures/setting-values.json` (the two new list settings, copied from an existing page of the same kind).
- **Not checked in a browser** (light, dark, phone width, slow load): the page needs the new tables and permissions in a local database, and migrating one needs the owner's approval. This is still owed before the segment counts as complete.
- Not run: lint (broken config, as before), Playwright.

**Unrelated working-tree changes:** none.

## Activate client after payment (web; backend in isp-backend) — 2026-12-22

Branch `feat/activate-client-after-payment` in isp-backend (worktree `isp-backend.worktrees/activate-after-payment`, from `main`) and in shadcn-client. Merged locally into backend `main` (122d731b) and web `master` (aa68e146) on 2026-12-22, not pushed. Mobile app: not changed.

**Before:** an inactive client stayed inactive after paying, by bKash or in cash. Staff had to press Activate.

**Decisions (user, 2026-12-22):** activate a client switched off by the overdue rule and one switched off by hand; only when no overdue internet bill is left (a part payment keeps it off); a company setting, off by default; a reseller's clients are left out.

**Backend**
- `App\Services\Client\ActivateAfterPayment`: setting `auto_active_client_after_payment` (General settings → Clients, `company-settings.general.clients`, company-only: refused for a reseller). `InvoicePayService::record` asks it after every payment on an invoice, so cash, bulk pay, wallet and bKash share one rule.
- It queues `ClientActivateAfterPaymentJob` (after commit) when the paid invoice is an internet bill and the client is inactive, served by the company, with the switch on. The job checks again: no internet bill past its deadline, and not past its termination date while the termination date rule is on. It then runs the normal activation (`ClientService::updateStatus`): router, status, activated SMS, Telegram, notification.
- A router failure never fails the payment: it is logged and the client stays inactive.
- `OverdueInternetBills::clientOwes()` answers for an inactive client too. `ClientService::updateStatus` accepts no user (online payment).

**Web**
- General settings → Clients and the clients list ⚙ dialog: switch "Activate Client After Payment" with a description, hidden from reseller staff. English and Bengali text.

**Checks**
- Backend: `tests/Feature/ActivateClientAfterPaymentTest.php` 15 new tests passed; `scripts/ai/test`: 4,813 passed; Pint and PHPStan clean on the changed files, except 6 PHPStan errors in `ClientService.php` that were there before the change.
- Web: `scripts/ai/check`: typecheck passed, 2,447 tests passed.

**Browser check (2026-12-22, local, cp demo tenant, headless Chromium, dev server on port 3000, merged `main` and `master`; desktop 1440×900 light and phone 390×844 dark):**
- General settings → Clients: the switch and its description are there. It saves on click and survives a reload, on and off. Row 63px and card 542px (desktop), row 107px and card 810px (phone) before, while saving (save slowed by 1.5 s), after and after reload; no horizontal overflow; no console errors.
- Clients list ⚙ dialog: the switch is there, after "Auto Inactive Client On Termination Date", and shows the saved value.
- Bengali label and description show.
- Real payment: with the switch on, the inactive client demo.mizanur91 (switched off by hand, one overdue internet bill of 500) was paid in cash from the clients list Pay dialog. The bill became paid and `ClientActivateAfterPaymentJob` (client, company 5, the paying staff) was on the redis queue. No queue worker runs locally and 24 older jobs were waiting, so only this job was run by hand with tinker and its queued copy removed. The client became active (termination option cleared), left the Disabled list (8 → 7).
- Left as is on cp: the switch on, that client active, the 500 payment.

**Not checked:** a real bKash payment, a real router (the demo router simulator was used), the job run by a real queue worker, a reseller login (tests cover that the switch is hidden and refused).

**Production needs:** no migration and no new permission. Switch the setting on per company. The activation job runs on the queue.

## Client portal: clients change their own router's Wi-Fi and reboot it (web; backend in isp-backend) — 2026-12-21

Branch `feat/client-router-portal` in isp-backend and in shadcn-client (worktree `shadcn-client.worktrees/client-router-portal`), not committed, not merged, not pushed. Mobile customer app: not built (agreed as a second step).

**Decisions (user, 2026-12-21):** Wi-Fi name, Wi-Fi password and reboot; a setting that is off by default, per company and per reseller; web portal first; 5 Wi-Fi changes and 5 reboots a day per client.

**Backend**
- `App\Services\Acs\ClientRouterPortal`: the setting `client_router_portal` (General settings → Clients, `company-settings.general.clients`), read from the client's owner (a reseller's own for its clients). Offered when the ACS is on, the setting is on, the owner's subscription has the Client routers feature (or there is no subscription) and a router is linked.
- `GET /client-router`, `PUT /client-router/wifi`, `POST /client-router/reboot` (`V1\Client\RouterController`, client login only). The router is the one linked to the signed-in client; the request names none. The answer leaves out the serial, WAN address and who sent a request.
- Limits: `acs.portal_daily_limit` (5) Wi-Fi changes and 5 reboots in 24 hours, counted from the client's own requests; 6 requests a minute. A request the ACS did not take is not counted. An ACS error reaches the client as a plain message without server names.
- Migration `2027_01_07_100000`: `client_router_actions.by_client`. `RouterActions` takes a staff user or a client; a client's request has `by_client` true, no `user_id`, and an activity entry caused by the client. The staff router screen shows it under the client's name with `by_client`.
- `GET /client-profile` lists the permission `client.router` while "My router" is offered (the portal menu follows it).
- `docs/client-router-acs.md` section 6.1.

**Web** (shadcn-client)
- `/client/router` ("My router"): model, online state, Change Wi-Fi, Reboot, what is left in 24 hours, Wi-Fi list, connected devices, last five requests. Menu item shown only with `client.router`.
- The staff Wi-Fi and reboot dialogs are shared with the portal (they take the URL and query key).
- General settings → Clients: the switch, shown to staff with `client-routers.view`.
- Staff Router dialog: a client's request reads "name (client)".
- Shared form fix: the room `reserveErrorSpace` keeps under a field was 20px while an error line takes 24px, so a form grew 4px when an error showed. Now 24px (`FieldError`, and the matching spacer in the field array). Two snapshots and three tests updated.
- English and Bengali text.

**Checks**
- Backend: `tests/Feature/Acs/ClientPortalRouterTest.php` 12 new tests; `scripts/ai/test-full`: 4,798 + 35 slow tests passed; Pint and PHPStan clean on the changed files.
- Web: `scripts/ai/check`: typecheck passed, 2,444 tests passed (10 new). The first run had 2 timeouts in `invoice-print-settings.test.tsx` while the backend suite ran beside it; alone and in the final run it passed. `npm run help:check` ok.

**Local database (with the user's approval):** only `2027_01_07_100000` was run on `isp`, by path. The cp setting "Clients can control their router" was switched on in the browser and left on.

**Browser check (local, cp tenant, headless Chromium, worktree dev server on port 3300, real backend and the GenieACS simulator; desktop 1440×900 light and phone 390×844 dark):**
- Setting off: no "My router" in the client menu; `/client/router` shows the "not available" message.
- General settings: the switch is there, saves, survives a reload; its row and card do not move (gap 51px, card 479px before and after).
- Setting on: "My router" in the sidebar and in the phone menu; the header reads "My router".
- The page is 828px (desktop) and 860px (phone) while loading (requests slowed by 1.5 s), loaded and after each request; the cards keep their heights; no horizontal overflow; no console errors on the client pages.
- Wi-Fi: "nothing to change" error shown, dialog height 399px before and after; a new name was sent and showed in the list. Reboot: asks first with the client's wording, sent. The "left in 24 hours" line counted down after each.
- Staff Router dialog lists the four requests as "Mehedi Hasan (client)".
- Seen once on the staff side: two "ClientFetchError: Failed to fetch" console lines from the session check when the script left a page mid-request; not from this change.

**Not checked:** Bengali in the browser; a reseller's client in the browser (tests cover it); the limit reached in the browser (tests cover it; the buttons are disabled at 0); a real router; the simulator showed as Offline during the check because it had stopped checking in, so the Online state was not seen on this page.

**Production needs:** `php artisan migrate` (one column). No new permission, so no `update:permission`.

## Client view: note row in the basic card — 2026-12-21

Branch `feat/client-view-note-row`, committed 2026-12-21, not merged.

- `components/clients/basic-view.tsx`: new row "Note" after Balance in the Basic Information card. One line; a long note is cut with an ellipsis and the whole note shows in a tooltip on hover (`TruncatedText`). No note shows a dash. Uses the existing key `client.note.label` (English and Bengali), no new strings.
- `CLIENT_INFO_ROWS.basic` 8 → 9, so the loading skeleton draws the same number of rows and nothing moves on load.

**Checks:** typecheck passed; `scripts/ai/test-related` passed (1 new test in `client-info-cards.test.tsx`). Full suite not run.

**Not checked:** in a browser.

## Session expire time: idle logout setting (web part) — 2026-12-21

Branch `feat/session-expire-time`, committed 2026-12-21, not merged. Needs the backend branch of the same name. The full entry is in `isp-backend/.ai/report.md`.

- General settings → Security: select "Session expire time" (`session_expire_minutes`), Not set first, then 5, 10, 15, 30 minutes, 1 hour, 5 hours, 1 day, 1 week. English and Bengali.
- `components/login/idle-logout.tsx` + `lib/auth/session-idle.ts`: use of the app (click, key, wheel, touch, mouse move) is noted in `localStorage` for all tabs and reported to `POST /session/activity` at most every 30 seconds. The first use after the time is over logs out and opens `/admin`; a page opened after the time is over logs out at once.
- The login sends `X-Client-App: web`; logout calls `POST /logout` so the API token is deleted.
- `logOutStaffToLogin()` moved to `lib/auth/staff-sign-out.ts`, shared with the browser-close logout.

**Checks:** typecheck passed; unit suite 2,432 passed, 1 failed (`invoice-print-settings.test.tsx` timed out while the backend suite ran at the same time; passed alone). 8 new tests.

**Browser check:** done locally on the cp tenant after the migration; every scenario passed (setting, report of use, idle logout on first use, API refusal on the next page load, two tabs, Not set). Details in the backend report.

**Not done:** merge.

## Client routers (TR-069): health check text and help article (segment 6, web part) — 2026-12-21

Branch `feat/client-router-acs`, committed 2026-12-21, not merged. The full entry is in `isp-backend/.ai/report.md`.

- Text of the two new system health checks (`router_sync_stopped`, `client_routers_silent`) and the columns "Router" and "Last check-in", English and Bengali.
- Help article "Client routers" for `/client-routers` (`content/help/{en,bn}/clientrouters/setup.md`), with its catalog and coverage entries. The five `client-routers.*` names were added to `permission-catalog.json` by hand: the export script would also have dropped names that exist only in the backend's `update:permission`.

**Checks:** `scripts/ai/check`: typecheck passed, 2,424 tests passed (1 new). `npm run help:check`: 183 articles ok.

**Not done:** merge; the findings and the article seen in a browser.

## Client routers (TR-069): Router dialog and setup page (segment 4) — 2026-12-21

Branch `feat/client-router-acs` (web), committed 2026-12-21, not merged. Needs the backend branch of the same name (segments 2 and 3 and the picker follow-up, committed there).

**What it adds**
- Client view: a new action "Router" (`client-routers.view`), after Bind ONU. It opens `ClientRouterDialog`: model, online / offline, serial, firmware, PPPoE username, WAN IP and MAC, last check-in; Wi-Fi networks; connected devices; the last 10 requests with their state (waiting / done / failed).
- From that dialog, each behind its own permission: Change Wi-Fi (`client-routers.wifi`, name and / or password, only what changed is sent), Reboot (`client-routers.reboot`, asks first), Refresh details, Link router and Unlink (`client-routers.bind`).
- While a request waits for the router's check-in the dialog asks the API again every 15 seconds.
- New page `/client-routers` (`client-routers.setup`), in the Networks menu: ACS URL, username and password with copy buttons, "Create login" for company staff, and the steps to enter them in a router.
- 86 new strings, the same keys in `en.json` and `bn.json`.

**Backend change with it** (isp-backend, same branch): `GET /client-routers/unlinked` returns `{id, name}` rows, the shape the dropdown field reads.

**Checks:** `scripts/ai/check`: typecheck passed, 365 files / 2,423 tests passed (36 new in 5 files). `npm run help:check` passed. ESLint not run (it does not work in this repo).

**Browser check (local, cp tenant, headless Chromium, real backend + local GenieACS + simulated router):**
- Local setup done with the user's approval: the three `2027_01_04_*` migrations (by path), `update:permission`, `ACS_*` in the backend `.env`, the add-on and its five permissions for cp's Admin role. `cache:clear` was also run.
- Setup page: login created through the API, the three values and the menu entry show; desktop dark and phone light.
- Router dialog, desktop light (1440×900) and phone dark (390×844), every server action slowed by 1.5 s: opened with no router, linked the simulated router through the picker, changed the Wi-Fi name (read back from the router, request "Done"), rebooted, refreshed details (6 connected devices appeared), unlinked, linked again. No console or page errors.
- Layout: the dialog body is the same height while loading, with a router, without one and after every action (696 px desktop, 840 px phone), and the request list did not move. The setup page's steps card stays at the same position before and after the login loads (418 px desktop, 479 px phone).
- Found and fixed in the browser: a placeholder `div` inside a `p` (hydration error) on the setup page; the dialog was 480 px while loading and 704 px with a router; on a phone a two-line URL made its row grow; the setup cards shrank and clipped their rows on a short screen, because the page layout lays the content out as a flex column.

**Not checked:** a pending request seen in the browser (the simulator answers at once; covered by unit and backend tests); the Wi-Fi form's error states in the browser (unit tested); a reseller's staff; Bengali in the browser; scroll position of the client view behind the dialog; a real router through this UI.

**Not done:** merge; the mobile app (segment 5); a help article for the new page.

## Remote router control (TR-069): proof test — 2026-12-21

No product code changed in any repo. Proof stack lives outside the repos in `/Users/kamol/Documents/www/acs-proof` (docker compose project `acs-proof`: GenieACS 1.2.16, MongoDB 6, router simulator; API 127.0.0.1:7557, UI 127.0.0.1:3100).

Passed on a simulated router, through the GenieACS API: Wi-Fi name + password change, admin password change, reboot (simulator patched to answer it), a change sent while the router was offline applied when it returned, one ACS login per company (wrong password refused).

Findings: the GenieACS login rule needs one clause per company (`AUTH("name", EXT(...)) OR …`), so the backend must regenerate it; GenieACS keeps the passwords it sets in its own database in clear text; the admin password setting is vendor-specific; HTTP 200 = applied, 202 = queued, failures sit under `/faults`.

Real router (TP-Link TL-WR850N v3, home network, ACS on the Mac): connected only with the CWMP interface set to LAN; read settings, WAN MAC (= PPPoE session MAC, so matching a client by MAC is feasible) and connected devices; remote reboot passed (about 30 s outage, router reported the reboot); Wi-Fi name + password change passed (TP-Link-only password field `X_TP_PreSharedKey`). Every request was queued and ran at the next 30 s check-in. This model exposes no router-login field over TR-069, so the admin password cannot be changed on it.

**Not tested:** admin password on real hardware, a router reaching a central ACS through its WAN side, any other router model.

## Reports: invoice due zone wise — 2026-12-20

Branch `feat/invoice-due-zone-report` in backend and web, merged locally 2026-12-20 into backend main and web master. Not pushed. Mobile not part of it.

User decisions: zone totals on top, the chosen zone's bills below with pages; every unpaid bill (any month) with an optional invoice-date filter; due = after-discount amount minus paid; own permission `reports.invoice-due-zone`, given once to roles holding `invoices.access`.

- Backend: `GET /reports/invoice-due-zone` (zones: bills, clients, due; "No zone" row; totals) and `GET /reports/invoice-due-zone/invoices` (paged bills, `zone_id` = id or `none`, `create_date`, `any`), both under `reports.invoice-due-zone`. `App\Services\Reports\InvoiceDueByZone`. Client bills only (`bill_to_type` client); tenant, reseller and assigned-zone scopes apply. `update:permission` registers the permission and grants it once to `invoices.access` holders.
- Web: Reports → "Invoice Due Zone Wise" (`/reports/invoice-due-zone`): zone table (All zones first, click a zone, date filter, fixed 8-row box so the list below does not move) and bill table (search, pages, client link, bill / paid / due). Breadcrumb and Reports page link added.

**Checks:** backend 4,679 passed (7 report tests + 1 update:permission test); both queries run read-only on local MariaDB (company 5: 57 bills, 6 zones, ৳48,300). Web 2,398 passed (4 new), typecheck passed, help content check passed. Local `update:permission` run (gave the permission to 23 roles holding `invoices.access`). Browser (cp, 1440 px light + dark, Bengali, 390 px): figures match the database (57 bills, ৳48,300; Uttara ৳18,450), clicking a zone loads its bills without moving the list (top stays at 609 px), search finds the one Liton bill, pages work. From the check: the chosen zone now shows as a filled pill and the others have a dotted underline. On a phone the toolbar titles are hidden, as on other lists; the pill still shows the chosen zone.

Noticed: the Reports menu group needs `reports.access`, so a role with the new permission but without `reports.access` will not see the menu entry (same as the other report links). Pint wants to reformat `UpdatePermission.php` lines from commit 4c1ede53 (not this change); left as is.

## Dashboard fund card: every fund for Admin, own money for others — 2026-12-20

Branch `fix/dashboard-fund-card-scope` in backend, web and mobile, merged locally 2026-12-20 (backend c31d3cc2, web 37d33ca5, mobile fac42ca). Not pushed.

User decisions: "admin" = whoever sees every fund on the fund statement (`FundAccess::seesAllFundsInStatement`: Admin roles, `fund-transactions.statement-all`, manage-all); admin cash = every fund except the bKash fund; a non-admin's card is hidden only when they have no fund and no bKash share.

- Backend: `/dashboard-fund-summary` adds `scope` (all / own) and `has_fund`; `StaffMoneyOnHand::summaryFor()` + `allFunds()`. Existing keys unchanged.
- Web: title "All Funds" / "My Fund"; card left out when `has_fund` is false; Cash and bKash rows unchanged.
- Mobile: same title rule on the "Money on hand" card, left out when `has_fund` is false.

**Checks:** backend 4,671 passed (fund card tests rewritten, 5 cases); web 2,394 passed (3 new), typecheck passed; mobile 668 passed (2 new). Browser (cp Admin): All Funds 763,675 = cash 735,975 + bKash 27,700, matching the database. Staff view checked read-only on company 5 logins (billing staff see own cash + bKash share; support/technicians have no fund → hidden).

Noticed, not changed: on the demo company the billing staff's bKash shares add up to about 236,450 while the bKash fund holds 27,700.

## Dashboard: network devices card — 2026-12-20

Branch `feat/dashboard-device-card` in backend, web and mobile, merged locally 2026-12-20 into backend main, web master and mobile main. Not pushed.

User decisions: down ONUs split by cause, both weak-signal levels shown, port outages included, web and mobile in one round, company only.

- Backend: `GET /dashboard-device-summary` (`dashboard.device.summary`), permission `dashboard-card.devices` (OLT feature, company-only via `ResellerDashboardCards::COMPANY_CARDS`, gated by the `permissions` middleware). `App\Services\Dashboard\DeviceSummary` returns OLT states, ONUs by signal and down cause, open outages / PON ports / uplinks down, and how current the ONU data is (newest successful poll of any OLT). Counting rules are shared, not copied: `OltOverview::onuSlices()` (the OLT grid uses it too) and the NOC's port logic moved into `App\Services\Monitoring\OltPortStatus`. New ONU list filter `?near_limit=1`.
- Web: full-width card under the summary cards: ONUs online / total with a bar of every ONU, "as of" + OLTs not polled, 4 groups × 4 fixed-height lines (OLTs, down ONUs, signal, outages). Each line opens `/olts`, `/onus?status=…`, `/onus?near_limit=1`, `/onus?low_power=1` or `/noc` when the user may open it. Refreshes every 60 s without a skeleton. Setting switch "Network Devices Card". ONU list: "near limit" filter + deep link.
- Mobile: same card on the admin home after "Needs attention"; lines open the OLT list, the ONU list on that chip (new chips: fiber cut, power off, near limit) or the Network tab.

**Checks:** backend suite 4,668 passed (5 new card tests + NOC agreement check). Web full suite 2,390: 3 failed, 2 from this change (ONU filter list, settings fixture) fixed and passing, 1 invoice print timeout that passes alone; typecheck passed. Mobile full suite 666 passed (2 new). Read-only run on local Genfive matches SQL counts. Local `update:permission` run (Admin roles of companies 1, 3, 5, 7). Browser (cp, 1440 px and 390 px, light, dark, Bengali): figures match, LOS line opens the 8 LOS ONUs, near limit opens an empty list (0), height stays 255 px across the 60 s refresh. Two fixes from the check: the card collapsed to its border in the page's flex column (now `shrink-0`), and red counts were too dark in dark mode. Phone not checked.

## Dashboard: invoice paid and invoice due cards show clients only — 2026-12-20

Branch `fix/dashboard-client-only-paid-due` (backend + web), uncommitted. Not pushed.

The invoice paid card counted reseller wallet recharges too (each is booked as a paid "Reseller bill"), so that money showed on both the invoice paid card and the reseller collection card.

- Backend `DashboardCardQueries`: `invoiceCollections()` keeps only payments with `bill_to_type = client`; `dueInvoices()` keeps only invoices billed to a client. The card figures and the lists they open use these, so both change together. The invoice card (total billed) is unchanged.
- Web labels (en + bn): "Invoice Paid from Clients", "Invoice Due from Clients", the list titles and the dashboard setting switches.
- Mobile reads the same endpoints, so its home figures now show clients only too; its labels were not changed.

**Checks:** backend DashboardSummariesTest, DashboardCardDetailsTest, StaffZoneAssignmentTest: 56 passed (2 new). Web: dashboard unit tests 45 passed, typecheck passed. Not browser-checked.

## Corporate client type: no PPPoE user on MikroTik — 2026-12-20

Branch `feat/corporate-client-type` (backend, web, mobile), merged locally 2026-12-20 into master. Not pushed. Rules and backend detail are in the backend report of the same date.

- Client form: "Client Type" is now the first field of Basic Information, options "Home (PPPoE user)" and "Corporate (Static IP)", default Home, "Others" removed. With Corporate chosen, Client ID and Password are hidden and not required. All errors of the form still show in one pass (`ClientFormSchema` picks the Home or Corporate schema by the chosen type).
- `components/clients/client-kind.ts`: the two type values and `isCorporateClient`.
- Client list: the connection column shows "Static IP" for a corporate client (same cell size); "Reset session" is not in its row actions.
- Client view: the server card badge reads "Static IP" in place of PPPOE + Online/Offline, and the router is not asked for its rows. The "Reset session" button stays in the view's action bar (the bar is counted by the loading skeleton); the API refuses it with a clear message.
- en + bn: `client.type.home`, `client.type.corporate`, new `client.type.static_ip`; `client.type.others` removed.

**Checks:** typecheck passed. 4 new cases in `tests/unit/clients/client-payload.test.ts`; `test-related`: 74 files, 488 passed (client form payload snapshot renumbered by the moved field). Browser (vp, simulator, English, 1440 px): create form hides and shows the two fields by type, corporate client saved, list and view show "Static IP", card heights unchanged, type changed both ways from the edit form. Bengali and dark theme not seen in the browser.

## Client form: extra charge and its reason in one column — 2026-12-20

Branch `fix/client-extra-charge-same-column`, merged locally 2026-12-20 into master. Not pushed.

User feedback: "Extra Monthly Charge" sat in the left column and "Charge Reason" in the right, which read as two unrelated fields. The form fills two columns row by row, so the fields were reordered: Send Welcome SMS | Extra Monthly Charge, then Payment Date | Charge Reason. The right column now reads Permanent Discount, Extra Monthly Charge, Charge Reason; both columns keep the same number of fields. Only `components/clients/client-form-schema.ts` changed (order only).

On a phone-width screen (one column) the order is Extra Monthly Charge, Payment Date, Charge Reason, so one field sits between the pair there.

**Checks:** typecheck passed; client form schema, payload and form payload tests pass (snapshot renumbered by the new field order). Browser (vp, edit form, 1440 px): layout as described.

## Client extra monthly charge — 2026-12-20

Branch `feat/client-extra-charge` (backend + web), merged locally 2026-12-20 into master (59a2f520). Not pushed.

Backend rules and reasons are in the backend report of the same date.

- Client form: "Extra Monthly Charge" (number) and "Charge Reason" (text) after "Permanent Discount", each with a tooltip saying what it does. The form sends an empty amount as 0.
- Client view, billing card: one new row "Extra Monthly Charge", shown as "100 (Static IP)", "100" without a reason, a dash when there is none. `CLIENT_INFO_ROWS.billing` 8 → 9 so the loading skeleton draws the same rows.
- en + bn: `client.extra_charge.*`, `client.charge_reason.*`.

**Checks:** typecheck passed. `tests/unit/clients/client-payload.test.ts` 5 new cases. `test-related`: 74 files, one snapshot (client form payload) updated for the two new fields, then passing.

**Browser (vp, Playwright, English):** edit form shows both fields; "-5" is refused with the whole-number message; 100 + "Static IP" saves; the client view row reads "100 (Static IP)" in light and dark and the three cards keep the same height; the generated bill shows 5,100 on the client's invoice page and two lines on the invoice edit page; with the reason cleared the bill has one line of 5,100. Bengali text and the create form not seen in the browser.

## Refused list message: subscription invoices and help management — 2026-12-20

Branch `fix/list-error-subscription-help`, merged locally 2026-12-20 into master (8575fc2b). Not pushed.

Follow-up to the entry below. Of the five files left unwired, three (referrals table, both platform-support homes) already show their own error with Retry and were left alone, as the user decided.

- `subscription/my-subscription.tsx`: the invoice list passes its request error to `DataTable`, so a refused or failed list no longer reads as "no invoices".
- `help/admin/help-management.tsx`: both tables pass their error. The separate `help.error` line now shows only for what the table cannot say (rows still on screen, or categories failing under a working article list), so an empty failed table shows one message, not an error line above "No results".

Typecheck passed. No test imports these two files; `tests/unit/subscription`, `tests/unit/help` and the list-error test pass. Not browser-checked.

## A refused list says so, not "No results" — 2026-12-20

Branch `fix/list-refused-message`, merged locally 2026-12-20 into master (14eef553). Not pushed.

**Symptom:** /resellers showed "No results" when the API refused the list (403, vp Admin role had lost its reseller permissions).

**Cause:** `DataTable` never saw the request's error: a failed list and an empty list rendered the same cell. True for every list page, not only Resellers.

**Fix**
- `DataTable` takes `error` (the `error` of `useApiQuery`). With no rows on screen it shows, in the same empty cell: the API's own translation key when the refusal carries one, the subscription key ("not in your plan"), "You do not have permission to see this list." for a plain 403, otherwise "Could not load this list. Please try again." Rows already on screen stay. `components/data-table/list-error.ts`.
- `useApiQuery` no longer retries a 403 (`isRefusal` in `lib/api/api-request-error.ts`): the message appears after one request instead of after three.
- 74 list pages with one query and one table now pass the error (`error: listError` → `error={listError}`), Resellers included. Line endings kept.
- en + bn: `data_table.no_permission`, `data_table.load_failed`.

**Not wired (several queries or tables in one file):** `referrals/referral-table.tsx`, `subscription/my-subscription.tsx`, `platform-support/admin/inbox-home.tsx`, `platform-support/support-home.tsx`, `help/admin/help-management.tsx`; tables fed by a parent's data (dashboard tables, `resellers/reseller-package-table.tsx`).

**Checks:** typecheck passed. New `tests/unit/data-table/list-error.test.tsx` (5 passed). `test-related`: 163 files, 1133 passed. Browser (vp, Playwright): /resellers lists both resellers again; with the list request answered 403 the table shows the no-permission message in the empty cell, one request, light and dark. Bengali text not seen in the browser (the script did not switch the language).

## Reseller restore of an archived client — 2026-12-20

Branch `fix/reseller-restore-archived-client`, merged locally 2026-12-20 into backend main (0733fbff) and web master (310904b4). Not pushed.

**Why:** a reseller restoring an archived client was asked "Restore as own / reseller client", which means nothing for a reseller: the client is always its own. User's rules (2026-12-20): reseller sees only the package (current one selected; must choose when the client has none); the client comes back inactive in the app and on MikroTik; restore by company staff stays exactly as it is.

**Cause:** the dialog and the API had one flow for both. A reseller had to send `mode=reseller` plus its own reseller id; `mode=own` was refused (422), which is also what the mobile app sends.

**Backend** (`ClientService::restoreArchivedClient`, `RestoreArchivedClientRequest`)
- Reseller staff: owner is always their reseller; `mode` and `reseller_id` are optional and not read.
- Reseller staff: the client must end on one of the reseller's packages. No package (or a deleted one) and none sent: 422 `package_required`.
- Reseller staff: client saved with status 0 (`termination_option` auto), PPPoE secret disabled on the router (created disabled when it was removed on archive), live session dropped. No deactivation SMS. Router unreachable: 422 "Mikrotik connection failed!" and nothing is saved (the restore now rolls back on any refusal). A client with no network is restored inactive without a router call.
- Company staff: unchanged (status kept, router not touched, package rules as before).
- Tests: 5 new in `ClientPackageOwnerTest`; the reseller part of one `ArchivedClientControllerTest` test removed (it asserted the old refusals). Ran those two files plus `ClientLinkedConnectionsTest` and `ClientLimitTest`: 71 passed. Pint passed. PHPStan on the two changed app files: 6 errors before and after (none new).

**Web**
- `archived-client-column.tsx`: reseller staff (`profile.reseller`) get `ResellerRestoreBody`: one mandatory Package dropdown (own packages on the client's network), pre-selected when the client's package is still one of theirs, plus a line saying the client comes back inactive. Company staff get the old form untouched.
- `archived-client-type.ts`: `ResellerRestoreSchema`, `ownPackagesApi`, `restorablePackageId`.
- en + bn: `archived_client.restore_description_reseller`, `inactive_note`, `package.choose`, `package.errors.required`. Help pages `clients/restore.md` (en, bn): one paragraph for resellers.
- Tests: `tests/unit/archived-clients/reseller-restore.test.ts` (4 passed). Typecheck passed. `test-related`: 21 files, 125 passed.

**Mobile:** no change. It sends `mode=own`, which a reseller's restore now accepts; it has no package picker, so a reseller's client with no package cannot be restored from the app (API answers "This client has no package. Choose a package.").

**Browser check (2026-12-20, vp reseller 3 on the MikroTik simulator, Playwright, light theme, English):** two throwaway reseller clients. A (active, secret enabled, online, own package 10MB): dialog has no "Restore as" choice, Package pre-selected, inactive note shown; after Restore: status 0, secret disabled, live session gone. B (secret removed on archive, package cleared): Package empty, Restore without it shows "Package is required" and sends nothing; after choosing 10MB: restored, status 0, secret created disabled. Both requests carried only `package_id`. Test clients, token and the temporary permissions removed afterwards.

**Found during the check:** reseller role `Admin_3_3` (vp) has no `archived-clients.*` permission, so that reseller cannot open Archived clients at all (granted for the check, then revoked). As vp company user `vpc`, `/resellers` lists no resellers (not looked into).

**Not done:** dark theme and Bengali not opened in the browser; company-side restore not re-checked in the browser (covered by backend tests); full suites not run; restore does not check that the chosen package is on the client's network (the web list is limited to that network).

## Fund statement bKash holder dots aligned — 2026-12-17

On master, uncommitted. `components/fund-statement/fund-statement-bkash.tsx`: the dots beside "Online / company's own" and each "· to hand over" row sat on a fixed `mt-1`, which did not match the 13 px text's line height, so they were off centre. New `LineSwatch` puts the dot in a box one text line tall (`h-[1lh]`) and centres it, so it lines up with the first line whatever the font size or wrapping. Typecheck passed. No tests touch this markup. Browser-checked on cp (light + dark, Playwright): every dot centre is within 0.5 px of its text line centre.

## Client list quick filter — 2026-12-17

Branch `feat/client-quick-filter`, merged locally 2026-12-17 into backend main (61ac3ee6) and web master (1197d4b6). Not pushed.

**Why:** the user wanted the billing type and shared phone filters merged into one filter with more ready-made client questions. Name chosen: "Quick filter" / "দ্রুত ফিল্টার"; one choice at a time.

**Backend**
- `QuickFilter` (`?quick_filter=<key>`), added to the client filter pipeline (client list and archived list). Keys: `billing_auto`, `billing_manual`, `no_invoice_this_month`, `invoice_due` (due or part paid), `invoice_paid` (at least one paid bill, nothing owed), `expired_active` (status on, termination date today or earlier: the same rule auto-inactive uses), `wallet_advance` (wallet balance > 0), `locked`, `due_sms_sent` (same month window as the list's SMS mark), `no_onu`, `linked` (another live connection in the same group, listed together), `shared_phone_unlinked` (reuses `ClientLinks::sharingPhoneUnlinked`). Unknown key: list unchanged.
- `billing_type` and `shared_phone` parameters kept: the mobile app still sends `billing_type`.
- Locked clients stay hidden from non-Admins (`HideLockedClients`), so `locked` returns nothing for them.
- Tests: `ClientQuickFilterTest` (10). With ClientLinkedConnections, FiltersEmptyValue, ClientController, ArchivedClientController: 175 passed. Pint + PHPStan clean on the new class.

**Web**
- `client-filter-schema.ts`: one `quick_filter` dropdown (clearable) replaces `billing_type` and `shared_phone`. "Same number, not linked" only on the client list (as before); "Locked" only for Admin / Super Admin (`useCanLockClients`), on client list, reseller clients report and archived list.
- The shared dropdown has no option groups, so the list is flat in a fixed order.
- en + bn: `client.quick_filter.*`; old `client.shared_phone` filter block removed.
- Tests: schema (3 new/changed), reseller client table field list. Typecheck passed; `test-related` 24 files, 138 passed.

**API check (local MariaDB):** every key answers 200. On cp (company 5) and Genfive (company 7, temporary Admin token, deleted afterwards) each count matches direct SQL: Genfive all 2339, auto 2329, manual 8, no bill this month 2, due 1393, paid 761, expired active 1, advance 9, due SMS 1946, no ONU 2312, linked 0, locked 0. `quick_filter=shared_phone_unlinked` = old `shared_phone=1` (139, same rows).

**Browser check (cp Admin, Playwright):** filter row shows "Quick filter" with all 12 choices (Locked included for Admin); choosing "Has due bill" sends `quick_filter=invoice_due`, count 50, every row has a due amount; clear (×) shown. Bengali labels and dark mode right; long labels wrap inside the menu.

**After merge:** backend 32 passed (quick filter, linked connections, empty filters); web `tests/unit/clients` 250 passed; typecheck passed.

**Mobile (2026-12-17):** isptik-mobile branch `feat/client-quick-filter` (c30d461), merged locally into main 2026-12-17 (97fedef), not pushed. `clientFilters` has one `quick_filter` field in place of billing type, with the web's keys and order (searchable picker, as it has more than 6 choices). Locked only for Admins (`canDo('clients.lock')`) on the clients and archived lists; "Same number, not linked" on the clients list. The reseller clients report (back-office catalog, built without a session) shows the quick filter without Locked. en + bn strings. `flutter analyze`: no errors or warnings; `flutter test`: 663 passed, 26 skipped. Not device-checked.

**Not done:** archived list and reseller report not opened in the browser (same schema, covered by tests); the full suites; no data locally for linked or locked clients.

## Client payment link to copy and send by any messenger — 2026-12-17

Branch `feat/client-payment-link`, merged locally 2026-12-17 into backend main (c872e6f4) and web master (21c53469). Not pushed.

**Why:** staff want to send a client the pay link (the one the invoice-due SMS carries, e.g. `https://genfive.isptik.com/pay/vFhpaw`) by WhatsApp or another messenger, from the client list (after Tickets) and the client view, only when the client owes something.

**Backend**
- `ClientPaymentLink` is the one definition of the link: a short link on the company domain to `/pay/{client uuid}`. The SMS (`BuildSms::paymentLink`) now calls it and still makes one link per message.
- `GET /clients/{client}/payment-link` (`clients.payment-link`): the client's open link again when it still has 7+ days, else a new one open to the end of the month and at least 7 days (an SMS link closes at month end). Tenant/reseller scope by route binding; assigned-zone check like the other client actions; 422 when the company has no domain.
- Permission: in `update:permission`, granted once to roles holding `invoices.pay` or `sms-send.access`; Admin roles (company and reseller) keep it; new reseller roles get it (`ResellerConfigJob`).
- Tests: `ClientPaymentLinkTest` (6). With every test that mentions BuildSms, payment_link, update:permission, ResellerConfigJob or ClientController: 768 passed. One existing assertion updated (`ResellerAuditFixesTest`: a collector that sends SMS now also gets the link permission).

**Web**
- Client row: "Payment link" right after Tickets, only while the total due > 0.
- Client view: `pay_link`, first of the other actions; disabled while nothing is due (like SMS without a phone), so the buttons keep their place and the skeleton count stays right.
- Dialog: help text, total due, the link with a copy button (tick for 2 s + toast), and the last day the link works. One fixed-height box for loading / link / error.
- en + bn texts. Tests: dialog (3), row menu (2), action keys (+1). Typecheck passed; `test-related` 46 files, 281 passed.

**Local (user approved, 2026-12-17):** `update:permission` on `isp`: 1 permission created, given to 23 roles holding `invoices.pay` or `sms-send.access`.

**Browser check (cp, Playwright):** client view of a client with 2,500 due: button on, dialog shows 2,500 and `https://cp.isp.test/pay/…`; copy shows the tick and "Link copied" (http, so the execCommand fallback); the same link on a second open; light and dark look right; the box and dialog keep one height (50 / 276 px) from loading to loaded. A fully paid client: button off in the view, no "Payment link" in its row menu. Client list: "Payment link" right after Create Ticket for the due client, same link. The short link answers 307 to `https://cp.isp.test/pay/{uuid}` (no https locally, so opened over http): the client's pay page with 2,500 due.

**Not done:** mobile app. The expiry reads "1 Jan 2027" locally because the app timezone is UTC (link ends 31 Dec 23:59 UTC = 1 Jan 05:59 Dhaka); see the today-clock note. The pay page always offers bKash; a company without a working gateway gets a link its customer cannot pay through (same as the SMS link today).

**Production needs:** `update:permission`, the web deploy.

## Communication logs refresh silently — 2026-12-17

Branch `fix/communication-logs-silent-refresh`, merged locally into master 2026-12-17, not pushed. Web only.

**Why:** `/communication-logs` refetches every 60 s. The table passed `isLoading || isFetching`, so each refresh swapped the rows for the skeleton and the page jumped. Rows were also kept by their position, so when a new log arrived at the top an open "Show more" would have moved to the log below it.

**Web**
- `communication-log-table.tsx`: skeleton only on the first load and while a new filter or page is loading (`isLoading || isPlaceholderData`). The timed refresh keeps the rows on screen and swaps them in place.
- `DataTable`: new optional `getRowId` prop (passed to TanStack). The logs table passes the log id, so an expanded body stays open on the same log after a refresh, even when new logs push it down.
- Test: "Rows keyed by id, refresh adds a row above an open one: it stays open on the same record" in `cell-state-survives-rerender.test.tsx`. `tests/unit/data-table/` 16 files, 77 passed; typecheck passed.

**Not run:** the full unit suite; browser check of the page (wait 60 s with a body expanded).

## Demo company keeps some bills due for visitors — 2026-12-17

Branch `fix/demo-keep-due-bills` in isp-backend, merged into main and pushed 2026-12-17 (commit 3fddbcde, merge db3ba7ba). Web and mobile unchanged.

**Why:** on production every demo (company 5) bill showed paid, so a visitor had nothing to pay. The reset leaves recent bills due (local copy after the 2026-12-10 reset: 48 company clients owing). The every-minute `demo:tick` cleared them: billing collectors visit the clients who owe first and pay all their bills, and a random owing client pays online by bKash.

**Backend**
- `config/demo.php`: `keep_due_clients` (`DEMO_KEEP_DUE_CLIENTS`, default 40).
- `DemoDay::fewLeftOwing()`: counts active company clients with a `due`/`partial` bill. The tick's door collection and online payment skip while that count is at or below the floor. The visitor's own payments are never blocked.
- `DemoClientPlanner`: about 1 in 5 company clients (`keeps_due`, not the churned ones) leave their latest bill unpaid. A reset on any day of the month starts with dues.
- `docs/demo-tenant.md` updated.
- Test: "keeps some company bills due after the reset and through the tick for visitors to pay" (reset on the 25th → more than 25 clients owing; a full day of ticks at the floor takes no bill). With the reset, tick and weekly-days tests: 4 passed. Pint clean on the changed files.

**Not run:** the full backend suite.

**Production needs:** pull, then `php artisan demo:reset --force` (or wait for Friday 03:00). Dues also return with each monthly `invoice:generate`.

## Staff name and login name kept in sync; apps show the staff name — 2026-12-17

Branch `fix/staff-name-sync` in all 3 repos, committed and merged locally 2026-12-17 (backend main 864240ab, web master f8d11637, mobile main 171582d). Not pushed.

**Why:** the profile menu read `users.name`. A staff rename on the staff form changed only `staffs.name`, so the menu kept the old name. The user wants the staff name shown everywhere (company and reseller staff, web and mobile), with the login name kept the same.

**Backend**
- `App\Services\Staff\StaffUserName`, called from `StaffObserver` (created; updated when name or user_id changes) and `UserObserver` (updated when name changes). It copies the name to the other side only when they differ, so it cannot loop. Matched by `user_id` + `company_id`, bypassing the reseller scope, so reseller staff are included and no other company is touched.
- `StaffAccountController::update` no longer copies the name by hand (the observer does).
- Reseller create: the owner's staff record now gets the typed `name`, not the username.
- `User::displayName()` (loaded staff name, else `users.name`), used for `name` in `AuthResource` (login, impersonation) and `UserProfileResource` (`/user-settings`).
- Migration `2026_12_31_100000_sync_user_names_from_staff`: copies each staff name onto its login where they differ (plain SQL, MariaDB + SQLite). On `isptik_copy` (prod platform + Genfive): 0 of 33 differ. On local `isp`: 3 test rows differ.
- Tests: `StaffUserNameSyncTest` (9). With the staff, staff-account, auth, username, impersonation, reseller, user and demo suites: 223 passed. Pint clean. PHPStan: the 5 errors reported are older lines of `User.php`.

**Web**
- `profileDisplayName()` in `profile-helpers.ts`, used by the company menu, the sidebar user (`nav-user`) and the reseller menu.
- Reseller menu: the staff name is the main line and the reseller's name is the subtitle (previously the reseller's name was the main line). The avatar is the staff photo, else the reseller logo.
- Tests: `profile-display-name.test.tsx` (3). Profiles folder 19 passed; typecheck passed; `test-related` 8 passed.

**Mobile**
- `StaffAccess.name` from `/user-settings` (`profile.staff.name`, else `profile.name`). `SignedIn.name` prefers it, so a rename reaches the app on the 30-second access refresh without signing in again (used for the collector on receipts).
- Tests: 2 added in `permissions_follow_web_test.dart`; full suite 660 passed; analyze shows only the 2 existing deprecation notes.

**Checked on the local API (branch code):** login and `/user-settings` for `cp` return "Rafiqul Islam" (the staff name), while `users.name` is still "cp" (migration not run).

**Local migrate (user approved, 2026-12-17):** only this migration (`--path`) on `isp`; the 3 drifted logins now carry their staff names (cp → Rafiqul Islam, vp-staff → vp-manager, vp-staff2 → vp-bill); 0 left differing.

**Not run:** the full backend/web suites, a browser or phone check, and a reseller-create test (no existing test covers that endpoint).

**Production needs:** `migrate`, the web deploy and an app release.

## Pricing page comparison table managed from the platform — 2026-12-17

Branch `feat/pricing-page-rows` (web and backend), built on `feat/public-pricing-plans`. Not merged, not pushed.

**Why:** the user wants to control from the platform which rows the marketing comparison table shows (English and Bangla labels) and which plan has each one. Prototype approved: https://claude.ai/artifact/Tf3aKidApxd8TiCPPDKAA8 (artboard "Platform — Subscription › Pricing page").

**User decisions:** start with the old site's 14 rows and their old ticks (add-ons: ✓ on every plan); cells ✓/✗ only; own menu item; warning against the plan's real features later.

**Backend**
- Migration `2026_12_30_100000_create_pricing_features_tables`: `pricing_features` (label_en, label_bn, group feature|addon, sort_order, is_visible) and `pricing_feature_plan` (a row = a tick). Fills the 14 rows; ticks go to production's Basic, Standard, Premium found by uuid (none if a plan is missing).
- Display only: never touches `plan_feature` or access.
- `GET/PUT /pricing-features` (`pricing-features.access`, `pricing-features.edit`), platform only (`PlatformPermissionRules` prefix), in `update:permission` and `PermissionSeeder`. PUT saves the whole table in order: adds, edits, deletes. Ticks change only for the plans shown now; a tick for a plan that is private today is kept.
- `PricingPagePlans` is the one definition of the page's plans (cards and columns). `GET /v1/public/plans` now returns `{ plans, rows }`: visible rows, ticks for shown plans only. Access feature names are no longer sent.
- Tests: `PricingFeatureControllerTest` (6), `PublicPlanControllerTest` (5). Permission-related suites: 576 passed.

**Web**
- Subscription › Pricing page (`/subscription-pricing-page`): ✓/✗ cells, Shown switch, drag to reorder inside a group (keyboard too, dnd-kit), add/edit row dialog (FormBuilder, both labels required), delete; changes stay in a draft until Save; Discard; "Open /pricing" goes to the marketing domain. Read only without `pricing-features.edit`.
- Marketing `/pricing`: the comparison table is back under the cards, built from the rows (features, then add-ons), Premium column highlighted, labels in the site's language. Each card's "Software features" lists the rows ticked for it (add-ons marked).
- Not done from the prototype: up/down buttons (dnd-kit's keyboard dragging covers keyboard users); an English/বাংলা switch on the editor (each row shows both labels, the page's language first).
- Checks: typecheck passed; new/updated tests 33 passed; `scripts/ai/test-related` 72 files, 420 passed.

**Local run (2026-12-17, user approved):** pricing migration only (`--path`; the two referral migrations stay pending) and `update:permission` (2 permissions created) on `isp`. `GET /v1/public/plans` returns 200: Basic, Standard, Premium and 14 rows.

**Browser check:** marketing `/pricing` table in light, dark and phone (scrolls sideways), ticks match the old site. Platform editor on app.isp.test as Super Admin: untick, tick, untick on HR & payroll / Basic, checked in the database after each save; ends at the starting state (Standard, Premium). Add row dialog opens; dark mode and the amber pending state look right.

**Two bugs found in the browser and fixed:**
- After Save the editor showed the old ticks. `useApiQuery` paginates by default, so its cache key was `["pricing-features", {page: 1}]` while the save wrote to `["pricing-features"]`. Now `pagination: false`; regression test added (7 editor tests pass).
- The Features card cut off its last 3 rows. In the fixed table layout `PageContainer` makes the page a flex column that scrolls, and a card with `overflow-hidden` shrinks there. Cards are `shrink-0` now.
- After the fixes: typecheck passed; pricing, marketing and menu tests 34 passed.

**Production needs:** `migrate`, `update:permission`, then the web deploy.

## Marketing /pricing reads the plans from the backend — 2026-12-17

Branch `feat/public-pricing-plans` (web and backend). Not merged, not pushed.

**Why:** the pricing page had prices typed into `pricing-data.ts`. The user wants the page to show the backend's subscription plans (Basic, Standard, Premium), so editing a plan changes the page. Layout chosen by the user from a reference image: one card per plan, each listing its own client ranges with the monthly price; the big price is the picked range's; "Most popular" on Premium; "Order now" goes to the demo request page. Prototype: https://claude.ai/artifact/Tf3aKidApxd8TiCPPDKAA8

**Backend**
- `GET /v1/public/plans` (`public.plans`, no sign-in, 60 a minute per IP), `PublicPlanController`. Returns company plans that are public and active, by `sort_order`, with slabs (min, max, monthly price; null = not sold monthly), included features and `tax_percent`. Private, reseller and the demo tenant's plan never appear.
- `tests/Feature/PublicPlanControllerTest.php`: 4 passed.

**Web**
- `lib/api/public-plans.ts`: server fetch, cached 60 seconds; an unreachable API gives no plans and the page shows an "ask for a price" note.
- `pricing-page.tsx` rewritten to the cards; `pricing-plans.ts` helpers (range text, popular plan by name, highest tax). VAT note only when a plan has tax.
- Range bar, comparison table and custom band removed, with their strings. New `pricing_page` strings in en and bn.
- Theme: colours from the marketing tokens and the skin (panel, night header, accent, button), so light (Mint) and dark (Glow) follow. Dead skin rules for the old cards removed; the scroll-in animation targets the new card.
- Not changed: the home page price strip and the FAQ figures still read `pricing-data.ts` (follow-up).

**Local data (`isp`)**
- Production's Basic, Standard, Premium imported with their production uuids (local ids 12, 13, 14), with slabs, features (by key) and limits.
- Made private so the page matches production: Test sub (1), old Basic (2, renamed "Basic (old local)"), Full (3), Demo (4, 5).
- Backup and script: `isp-backend/storage/app/local-db-backups/pricing-plans-2026-12-17/` (`before.sql`, `import.sql`).

**Checks**
- Typecheck passed. `tests/unit/marketing/pricing-page.test.tsx`: 5 passed. `scripts/ai/test-related`: 21 files, 126 passed.
- Browser, http://isp.test/pricing: light and dark at 1440 px, dark at 390 px; picking a range changes the big price; features open under their bar. A slab price changed in the DB showed on the page after the 60-second cache, then was put back.

**Production data to fix in the plan editor:** Basic 8,001–12,000 is ৳90,000 (probably ৳9,000); Standard and Premium have no features; tax is 0 on every plan (no VAT line).

**Production needs:** the backend deploy (no migration, no permission). Then the web deploy.

## Reseller "My settings" behind a permission the platform controls — 2026-12-16

Branch `feat/my-settings-permission` (web and backend). Not merged, not pushed.

**Why:** the platform wants to control the reseller "My settings" page (today one switch: create an invoice when recharging a client) through the reseller subscription or add-ons. The page had no permission, so no plan or add-on could hold it.

**Web**
- `SETTINGS_PERMISSIONS.mySettings` = `my-settings.edit`, the backend route permission. `MY_SETTINGS_PAGE` carries it.
- Menu: the "My settings" link needs the permission (still reseller only). The Settings group also opens for a reseller holding only this permission.
- Page: opened by its address without the permission, it shows the "no permission" notice; the switch is hidden.
- `canOpenSettingsPage` knows the page. It does not ask for `company-settings.access`, since the page saves through its own API.
- No new text: permission names are shown as they are on the role screen.

**Checks**
- Typecheck passed.
- `tests/unit/settings/my-settings.test.tsx`: tests updated for the permission, plus 2 new ones (link hidden without the permission; notice when opened by address). 15 passed together with the invoice print file.
- `scripts/ai/test-related`: 62 files; 436 passed, 1 failed: the invoice print settings preview test, which timed out (5 s) under load. It passes alone, as it did on master earlier today.

- **Local run (2026-12-16):** `update:permission` on `isp` created the permission and the add-on feature (id 16: add-on, not offered, price 0, in no plan, 0 role grants).
- **Browser (cp, company admin switched to demo reseller Ashulia Link (reseller 22), 1440 px and 390 px):**
  - Without the add-on: no My settings link; the page opened by its address shows "You do not have permission to open this settings page."
  - Add-on given to its subscription (the platform's give path): the link shows; the switch shows the saved value (on); off and back on saved through `/reseller/my-settings`, the switch did not move; no horizontal overflow.
  - Add-on removed: the link is hidden again, the setting reads as off, the saved value (on) is kept, and no role holds the permission.
  - Left as found: reseller 22 without the add-on. Note: the local demo reseller stops showing recharge bills until the next `demo:reset`, which gives it the add-on.

**Production needs:** the backend deploy and `update:permission`. Until the platform gives a reseller the "My settings" add-on, the link is hidden and the setting is off.

## Support ticket: multiple assignees — 2026-12-16

Branch `feat/ticket-multiple-assignees` in all 3 repos: backend 73201ec2, web 8f879589, mobile 737ac96. Not pushed.

**Backend**
- New table `ticket_assignees` (company, ticket, staff, assigned_by). Migration `2026_12_29_100000` copies every `tickets.assigned_to` into it. An assignee that is deleted or belongs to another company is cleared; locally 2 such tickets exist.
- `tickets.assigned_to` stays as the **first** assignee, for app versions that know one.
- `App\Services\Tickets\TicketAssignees` is the only way assignees change:
  - Checks that each staff member belongs to the ticket's company and side (company staff, or that reseller's staff).
  - Locks the ticket row while saving.
  - Writes one activity log line with the names before and after.
  - A deleted staff member leaves every ticket it was on.
  - `assigned_to` is no longer fillable on Ticket.
- Visibility (`TicketVisibility`): an assigned ticket is seen by **every** one of its assignees. Admins and `tickets.view-all` are unchanged. Bell recipients follow.
- API:
  - `assigned_to_ids[]` on create, edit and `PUT /ticket-assignee`. The response has `assignees[]`.
  - `staff`, a single `assigned_to` and `assigned_to_uuid` still work. An older app's single assignee **replaces** all assignees (user decision).
  - The `assigned_to` filter matches any assignee, so the app's "My tickets" keeps working.
- New `ticket_assigned` notification (bell + push, en/bn) to the staff **just added**, not to the person who assigned them. Its setting key and push switch come from the enum.
- Fixed:
  - Staff create/edit accepted any `assigned_to` without a check.
  - The client portal could set an assignee; it now ignores all assignee fields.
- Telegram lists every assignee. Seeders and demo code assign through the service. New demo invariant checks assignee scope and the mirrored first assignee.

**Web**
- List and ticket page: an assignee menu with a checkbox per staff member, plus "Remove all assignees".
  - The new list is saved **once, when the menu closes**.
  - The label reads "Rasel, Karim +1", with every name on hover. The width is capped (`max-w-56`) so the column doesn't grow. Only the names are cut short; "+1" sits apart and stays visible (found in the browser check).
  - The column ID stays `staff`, so saved column layouts keep working.
- Create/edit form: multi-select `assigned_to_ids` (prefilled from `assignees`).
- Client portal ticket view lists every assignee.
- New notification in the catalog. en + bn text.

**Mobile**
- Reassign opens a sheet of checkboxes with Done and Remove all; nothing is sent until Done. The new-ticket form uses the same sheet.
- `Ticket.staff` now holds every name, so all "Assigned to …" lines show everyone.
- Requests send `assigned_to_ids` plus `assigned_to` (the first one), so a server that hasn't been updated still gets one assignee.
- Notification text and the staff push switch.

**Checks run**
- Backend: new `TicketMultipleAssigneesTest` has 17 tests, including the migration backfill. All ticket test files pass. Full suite (parallel, without the slow group): 4,576 passed. Slow demo group (rebuilds the demo company through the new assignee path): 34 passed. Pint run on changed files only. PHPStan on changed app files: 14 errors, all pre-existing (16 before).
- Web: typecheck passed. Related unit tests (`scripts/ai/test-related`): 47 files, 285 passed. Assignee column tests rewritten for checkboxes and save-on-close.
- Mobile: `flutter test` all 658 passed. `flutter analyze` 129 info, the same count as on `main` (an SDK deprecation), none from this change.
- Local migration: only `2026_12_29_100000` was run. Result: 325 assignee rows; 325 tickets keep `assigned_to` (327 before; the 2 bad ones were cleared); first assignee mirrored on every ticket. The 2 pending referral migrations from 2026-12-23 were left alone.
- Browser (Playwright, cp tenant, ticket TKT286, 1440 px and 390 px):
  - Menu: 10 checkboxes; it stays open while ticking; nothing is saved until it closes; then one save with `[191, 182, 183]`, first assignee first; server stored all three.
  - Layout: the row doesn't move when the menu opens; row height stays 57 px after saving; scroll unchanged.
  - Label and hover title correct; ticket page and edit form show all three.
  - Phone: the menu fits the screen; the ticket page control fits.
  - Found and fixed: a long first name truncated the "+1" away. It is now a separate span that doesn't shrink. Unit tests updated; ticket tests 23 passed; typecheck passed.
  - TKT286 was set back to its one assignee (Shakil Ahmed) afterwards.
- Not done: phone app check on a device.

**Production needs:** `php artisan migrate`, then an app release. No new permission.

## Support ticket: multiple assignees: investigation — 2026-12-16

Investigation only. No code changed.

- Today a ticket has one `tickets.assigned_to` (staff id). Visibility rule (2026-12-08): unassigned = every staff member, assigned = only that staff member, Admins and `tickets.view-all` = all. It lives in `App\Services\Tickets\TicketVisibility` (global scope, ticket messages, bell recipients).
- Code that reads the single assignee: TicketController (store/update/updateAssignee), TicketResource (`staff`), the `assigned_to` filter, NotificationService, Telegram TicketNotice, DemoDay and the demo/plain seeders, the web list picker/form/filter/view, the client portal view, and the mobile desk API, "My tickets" (`?assigned_to=me`) and ticket screens.
- Gaps found: staff create/edit accept any `assigned_to` without a check (2 local tickets point to missing or other-company staff). The client portal ticket create passes `assigned_to` through too. Staff get no "assigned to you" notification.
- Proposed: a `ticket_assignees` table (ticket, staff, company, assigned_by), backfilled from `assigned_to`. Visibility becomes "no assignees, or I am one". The API sends `assignees[]` and keeps `staff` / `assigned_to` working for older apps. Decisions are listed in the reply.

## History: real values and names, wallet balance no longer tracked — 2026-12-16

Backend only. Branch `fix/history-values` (e54441ab), merged locally into isp-backend `main` (df302067), not pushed. No frontend change.

- **Null new value fixed.** `ActivityHistory::transformData()` returned nothing for fields other than status/package_id/client_id, and the new value had no fallback (every wallet balance and package name row was null). It is replaced by `historyValue()`: each model maps its own fields, and any other field is stored as it is.
- **Package ID instead of name fixed.** The name lookup ran under the reseller scope, so company staff changing a reseller client's package saved the ID. `HistoryText::name()` now looks names up without global scopes, inside the row's own company. A package that no longer exists still shows its ID.
- **Wallet balance no longer tracked.** Most balance changes are direct database increments that skip history, so balance history was incomplete. Wallets track only the owner (`client_id`, shown as the client's name). The wallet transaction ledger is the balance history.
- **`php artisan histories:repair`** (saves nothing without `--apply`; `--company=` optional) fixes old rows. It fills null values from the matching activity_log entry (same subject, within 5 s), replaces stored package/client IDs with names, and rebuilds the description, keeping "(by …)". Rows it can't resolve are left as they are and counted.

Checks:
- New `HistoryRecordingTest` (9 tests) passes. On the old code, 3 fail: reseller package name, package rename, wallet balance. `HistoryControllerTest` passes.
- Full backend suite: 4,558 passed. Pint run on the changed files only. PHPStan on changed files: 18 errors, the same 18 as before the change; the new files are clean.
- `histories:repair` dry run on local `isp`: 4,001 rows looked at, 310 would be fixed (all null balance/name rows matched the activity log), 0 nulls without a match. 5,009 IDs not found, expected on the Genfive copy because its IDs are shifted by 1,000,000. `--apply` not run locally.
- Not done: browser check of the History page.

**Production needs:** pull, then `php artisan histories:repair` (read the counts), then `php artisan histories:repair --apply`. No migration.

## Faster test runs: targeted unit tests — 2026-12-16

- `scripts/ai/test` passes its arguments to `vitest run`. Before, it ran `npm test` and ignored them, so "run the test for that file" ran all 2,337 tests.
- New `scripts/ai/test-related [base]`: `vitest related` on every file this branch changed (commits since `master`, uncommitted edits, new files).
- `AGENTS.md` and `.ai/commands.md`: run only the tests a change touches while working, and the whole suite once before merging.

Checks:
- Whole suite: 1 min 45 s. Tests related to `feat/bulk-recharge-permission`'s changes: 4 files, 15 tests, 5 s.
- `scripts/ai/test tests/unit/permissions`: 5 files, 27 passed.
- `scripts/ai/test-related` with no changes prints "Nothing to test"; against `HEAD~3`: 69 files, 398 passed, 33 s.

Backend part of this change: `isp-backend` branch `chore/faster-tests`. Not pushed.

## Reseller bulk recharge: its own permission — 2026-12-16

Branch `feat/bulk-recharge-permission` in all 3 repos, merged locally into backend `main` (6abc356a), web `master` (30982cea) and mobile `main` (294c1c7), not pushed.

- Before: bulk recharge had no permission of its own. The API accepted any of `client-wallet.recharge`, `wallets.access`, `clients.advanced-payment` or `clients.wallet-recharge`. The web checked the same list plus "is a reseller". The app showed it to every reseller staff member, whatever their permissions.
- Now `clients.bulk-recharge` is a real permission that **only a reseller's roles may hold**. This uses a new rule, `ResellerOnlyPermissions` (the reverse of the company-only `ResellerPermissionRules`):
  - Routes are renamed to `clients.bulk-recharge` (POST) and `clients.bulk-recharge.clients` (the list). Company staff are refused with 403 `permission.errors.reseller_only_permission`, Super Admin included.
  - A company role cannot be given it (422, same key). Company users never count as holding it (`/user-permissions`, `/user-settings`, login permissions). Company Admin roles never get it from a plan (`get_admin_permissions`, `SubscriberRoles::grantToAdmins`).
  - The `/permissions` catalog marks it `reseller_only` and also lists it to company users, so they can give it to their resellers. Roles now carry `reseller_role`. The web (Role & Permission, user/reseller permission pages) and the app's role permissions page list it only for a reseller's role.
  - `update:permission` creates it in the `clients` feature (Write), without giving it to company Admin roles. It gives it **once** to every role that holds one of the four old recharge permissions, so no reseller loses bulk recharge on deploy, then removes it from company roles. Later runs leave reseller grants alone. New resellers get it by default.
- Web: the bulk recharge icon checks only `clients.bulk-recharge`. App: Home and Clients bulk recharge check only `clients.bulk-recharge`. New en/bn message in both.

**Checks run**
- Backend: `ResellerBulkRechargeTest` + `ResellerArchitectureTest` all passed (new: company staff and Super Admin refused, reseller with only the one-client permissions refused, company role grant refused, never shown to company users, catalog/role marking, grant-once to reseller roles only and stays removed). Pint passed on all 16 changed files.
- Backend full suite (parallel, run at about 01:15 +06): 4,573 passed, 8 failed, 2 skipped. 7 of these are probably the known after-midnight date tests (see today-clock note). The 8th is `DemoTenantResetTest` "rebuilds when another tenant…" (`demo:reset --force` exit 1), which also failed in a role/permission subset run (4 failed, 534 passed). It is being rerun alone, and on `main` from before the change, to see whether this change caused it. **Not yet settled.**
- Web: typecheck passed. Permission + bulk recharge tests 45 passed. Full unit suite 2,336 passed, 1 failed (`invoice-print-settings.test.tsx`, the known full-run timeout; it passes alone with and without this change).
- Mobile: `flutter test` all 653 passed. `flutter analyze` has the same 120 info items as before, none in changed files.
- Not done: `update:permission` on the local `isp` DB, browser check, phone check.

**Production needs:** `php artisan update:permission`, plus an app release for the mobile change. Until the app updates, older apps keep showing the button to every reseller staff member, but the API refuses those without the permission.

## Subscription guide on Company subscriptions — 2026-12-16

Branch `feat/subscription-guide` (from `master`). Committed, not merged, not pushed. Web only.

- **Information button** on `/company-subscriptions`, right before the ⚙ settings button. It opens a text-only dialog, "How subscriptions work", in 11 short sections: plans, client slabs, features, add-ons, free add-ons kept automatically, bills, payment, trial / grace / expiry, discounts and special prices, resellers, and what happens after a plan is changed.
- **Both languages:** the dialog opens in the app's language and has an English / বাংলা switch inside it, which changes only the guide's text. Text is in `public/lang/en.json` and `bn.json` under `subscription.guide`.
- New `components/subscription/subscription-guide.tsx`; one line in `company-subscription-table.tsx`.
- Bangla wording: the guide and the two `reseller_billing` slab strings (added on 2026-12-15) now say "ধাপ", the word the subscription pages already use for a slab.

**Checks run**
- `tests/unit/subscription/subscription-guide.test.tsx`: 3 passed (opens with every section; Bangla switch leaves the app language alone; both languages have the same sections and point counts). `tests/unit/subscription`: all passed.
- `scripts/ai/typecheck`: passed.
- Browser on local app.isp.test: button sits before ⚙, dialog opens with 11 sections, the page does not scroll or shift, Bangla switch works. The dialog itself was not looked at on a phone width.
- Full unit suite not rerun.

## Resellers' subscriptions: its own permission — 2026-12-15

Branch `feat/reseller-subscription-billing-permission`, merged locally into backend `main` (4f9ebf9a) and frontend `master` (fa78df0e), not pushed. After the merge: backend permission/billing tests 75 passed, web typecheck + menu/help tests 71 passed. Mobile has no such page.

- Before: the menu item Resellers → "Resellers' subscriptions" (`/reseller-subscription-billing`) and its API had no permission of their own; both followed `resellers.access` (an alias in `CheckRolePermissions`). It could not be granted or removed without the reseller list.
- Now `resellers.subscription-billing` is a real permission. It shows under the "resellers" group on Role & Permission, and the menu item and the API check it. The alias is gone, so `resellers.access` alone no longer opens the page.
- `update:permission` creates it and gives it once to every company role that holds `resellers.access` (nobody loses the page on deploy). Later runs leave it alone, so an admin's untick stays. It is put on the `resellers` subscription feature, and company Admin roles get it.
- Company-only (`ResellerPermissionRules`): a reseller's role cannot be given it, `update:permission` sweeps it off reseller roles, and a reseller login is refused (its own plan answers 402 first, the role check 403).
- The Resellers menu group also opens for a role that has only this permission. Demo seeder: the company 2 Admin gets it with the other reseller permissions. Plan doc line updated.

**Checks run**
- Backend: full `tests/Feature` 4,269 passed; Pint passed. `MyBillsTest` 10 passed (new: list permission alone is refused, own permission alone opens it, company-only, grant-once to company roles only and stays removed).
- Web: typecheck passes; full unit suite 2,330 passed, 2 failed (`invoice-print-settings.test.tsx`, the known full-run flake). Menu tests updated (own permission shows the link; list permission alone hides it).
- Local `isp`: `update:permission` run from the backend worktree. It gave the permission to the 4 roles with `resellers.access` (Admin of companies 1, 5, 7 and Manager of 7) and, through the feature, to the company 3 Admin. No reseller role got it.
- Browser (worktree servers): cp (both permissions) sees Resellers → Resellers, Resellers' subscriptions, Agents, Agent Transactions, Reseller Clients. vp (only the new permission) sees the Resellers group with only Resellers' subscriptions, and the page loads its 2 resellers. On vp's Role & Permission screen the permission sits in the "resellers" group; unticking it saved, the Resellers menu group disappeared, and the page no longer loads data. The grant was put back afterwards (by SQL, see below) and vp sees the page again.
- Found, not changed: the Role & Permission screen only offers permissions the signed-in admin holds, so an admin who unticks a permission on their own role cannot tick it back. And no page has a page-level permission guard: typing the URL of a refused page shows that list's empty state ("You have no resellers") instead of a "no access" message. Both are app-wide and older than this change.

## Telegram list: status as a badge — 2026-12-15

Branch `feat/telegram-status-badge`, merged locally into frontend `master` (8820180c), not pushed. After the merge: telegram unit tests 7 passed, typecheck passes.

- The Status column on /telegram shows a small soft `MyBadge`: Active = green with a check-circle, Inactive = muted grey with a "circle off" icon. Text still from `telegram.status.options.*` (en/bn), so no new keys.

**Checks run**
- `tests/unit/telegram` 7 passed (new: both statuses render as badges with an icon and the right tone). Typecheck passes.
- Browser (platform tenant, one inactive test row added by SQL and deleted after): light and dark theme, 1400 and 390 px; row heights unchanged (about 49 px).

## Telegram: missing bot token report, Test button, activation check — 2026-12-15

Branch `feat/telegram-config-check`, merged locally into backend `main` (e0538a30), frontend `master` (8450bd42) and mobile `main` (9eefc5c), not pushed. After the merge: backend Telegram/health/permission tests 128 passed, web typecheck + 336 related unit tests passed, mobile system health tests 15 passed.

- **Missing bot token:** when a Telegram message (either send job, including ticket notices) finds no bot token for the channel owner, every active channel of that owner is switched off (logged in activity), and the owner's System health report runs at once. Owners whose channels are already off are left alone, so a burst of messages reports once. Company and reseller are separate owners: a company's missing token never touches reseller channels, and the reverse.
- **New System health check `telegram_bot_missing`** (warning, company + reseller): the owner has channels but no bot token. The card lists the channels and has 5 steps (create a bot with @BotFather, add it as admin with "Post messages", find the channel ID, paste the token in Telegram ⚙ Settings, Test and activate). Card text keeps line breaks (`whitespace-pre-line`).
- **Test button** on each Telegram row, before Edit (`POST /telegram/{uuid}/test`, permission `telegram.test`, 10 per minute). It checks token → getMe → getChat → getChatMember (channel: admin with Post messages; group: may send), then posts a test message. The toast says the configuration is correct, or names the reason (no token, wrong token, chat not found, bot not admin, cannot post, Telegram unreachable).
- **Activation check:** creating an active channel, switching one to Active, or changing the chat of an active one runs the same check (without posting). If it fails, nothing is saved and the toast says "The channel configuration is not correct: …". Renaming or changing zones/events of an active channel does not re-check.
- Mobile: System health strings regenerated from the web text; the app shows the channel status cell.

**Checks run**
- Backend: full `tests/Feature` 4,264 passed. New tests in `TelegramControllerTest` (test button ok / reasons / permission, activation refused/allowed, create refused without token, reseller uses its own bot), `TelegramNotificationJobTest` (switch off + report, reseller only, once), `SystemHealthTest` (warns per owner, passes with token or no channels). `ResellerArchitectureTest` updated: the reseller's channel is now switched off when it has no bot. Pint on changed files.
- Web: typecheck passes; full unit suite 2,328 passed, 2 failed (`invoice-print-settings.test.tsx`, the known full-run flake; 7/7 alone). New `tests/unit/telegram/telegram-test-action.test.tsx` and health card/text tests.
- Mobile: `flutter test test/system_health_test.dart` 15 passed.
- Browser (worktree servers, company 5 cp): the health card with steps and the channel table at 1400 and 390 px. A test channel row was inserted by SQL for this and removed after; cp's report was re-run and is clean.
- `update:permission` fix: it created `telegram.test` but gave it to no role. It now gives it once to roles that hold `telegram.edit` (an admin can take it away later), and puts it in the `sms` feature with the other `telegram.*` permissions. New test in `TelegramControllerTest`; permission command tests pass (66).
- Local `isp`: `update:permission` run from the worktree (the container runs the main checkout). The first run created the permission with no roles before the fix, so that empty row (no role, user or feature held it) was deleted and the command run again: 13 roles with `telegram.edit` got it, plus one company Admin role through the `sms` feature.
- Browser, platform tenant (app, company 1, real bot) with a made-up channel ID so nothing was posted: Test sits before Edit; Test → "not correct: the bot cannot find this channel"; Save as Active (create and edit) → same refusal, nothing saved; Save as Inactive works; phone width 390 checked. The first create answered "Telegram could not be reached" once (a slow first connection); repeat checks gave "chat not found" in about 2.5 s. The test row was deleted afterwards.
- Not checked in a browser: the success toast with a real test message (needs a channel where a test post is fine), and the vp tenant (its Admin role has no `telegram.*` locally).

**Production:** deploy + `php artisan update:permission` (creates `telegram.test` and gives it once to roles with `telegram.edit`). Mobile needs an app release for the new strings. No migration.

## OLT default view setting — 2026-12-15

Branch `feat/olt-default-view`, merged locally into backend `main` and frontend `master`, not pushed.

- New company setting **OLT default view** (List / Grid (cards)) under OLT settings (`/settings/olt` and the ⚙ on `/olts`). Default List. Saved in the database as company meta `olt_default_view`.
- `/olts` opens in the saved view for every staff member. The page's grid/list button switches only for that visit; a reload or a new visit opens the saved view again. Saving a new default shows it at once and drops the visit's choice.
- The per-browser memory of the button (localStorage, from the grid view change) is removed: the setting is now the one source.
- API: `settings.olt_default_view` must be `list` or `grid` (null allowed = list), needs `company-settings.olt` like the other OLT settings, and is company-only (a reseller cannot save it).
- Section description (en/bn) now mentions the default view.

**Checks run**
- Backend: `tests/Feature/Olt` 224 passed (3 new cases in `OltSettingsTest`: invalid value refused, stored list/grid, refused without the OLT settings permission). Settings-related files (`SettingPermissionsTest` and every test that uses company-settings.edit or the reseller rules): 416 passed. Pint passed.
- Web: typecheck passes. Full unit suite 2,323 passed, 1 failed (`invoice-print-settings.test.tsx`, the known full-run flake; passes alone). Settings fixtures updated for the new key (sections order, value conversion fixture generated from the real conversion code).
- Browser (worktree servers on :3100/:8101, company 5): picking Grid saved `grid` in `meta`; `/olts` opened as grid; the button switched to the table; reload opened grid again; picking List saved `list` and `/olts` opened as the table. The test row was removed afterwards (company 5 had no value before).
- Not checked: Bangla rendering.

## OLT list: grid view (cards with an ONU signal ring) — 2026-12-15

Branch `feat/olt-grid-view`, merged locally into backend `main` and frontend `master`, not pushed.

- **/olts** has a toolbar button (before the filter) that switches between the table (default) and a card grid. It shows the other view's icon. The choice is kept in this browser per signed-in account.
- **Card:** OLT name (link) with the poll/test warning, model · network, vendor, Up/Down badge; a ring of all ONUs (total in the middle) with a legend: Good RX, Near limit, Low RX, High RX, Offline, Unknown; the "as of" note when the ONU data is old (ring and legend dimmed); clients count, last poll time; and **View OLT, Health check and Ping** at the bottom right (the same action list as the table row, always as icons; on phones they fold into ⋯).
- Grid: 1 / 2 / 3 / 4 columns (mobile / md / xl / 2xl). Every card part has a fixed height, and the skeleton has the same shape.
- **API:** `GET /olts` rows carry `onus_signal` {good, near_limit, low, too_strong, offline, unknown}. It uses one grouped query per OLT and replaces the two count queries; `onus_total` and `onus_online` are now derived from it. The slices follow the OLT page's rule (company RX threshold; near limit = threshold to threshold + 2; too strong above −8 dBm). Offline = offline, LOS and dying gasp. Unknown = status unknown, or online without a reading.
- `DataTable` has a new optional `cards` prop: it draws the page of rows as cards and keeps the toolbar, filter and pagination. The columns menu and the table-width toggle are hidden in grid view.
- The ring is a shared `OnuDonut`; the health page's ONU card now uses it (same drawing).

**Checks run**
- Backend: `tests/Feature/OltControllerTest.php` + `tests/Feature/Olt`: 247 passed (new: every ONU in exactly one slice). Pint passed on the 2 files. The query also ran on local MariaDB through the API (company 5: 5 OLTs, slices add up to the ONU total).
- Web: typecheck passes. Full unit suite: 2,320 passed, 2 failed (`invoice-print-settings.test.tsx`, the known full-run flake; passes alone). New `tests/unit/olt/olt-grid-view.test.tsx` (5 tests).
- Browser (Chromium, worktree backend on :8101 against local `isp`, worktree web on :3100 with `--webpack`, company 5 login): table → grid switch; reload keeps grid; desktop 1600 and 1100, phone 390, dark theme; all cards 326 px; layout shift 0.0004 during a 2.5 s slowed load; Ping dialog opened from a card.
- Not checked: Bangla rendering, a real OLT with fresh data (local data is 3 days old, so cards show dimmed), and the skeleton frame itself (the screenshot came after the cards had loaded).

**Note:** `next dev` with Turbopack does not start in a worktree whose `node_modules` is a symlink ("Could not find the Next.js package"). `--webpack` works.

## Reseller wallet payments are never refunded — 2026-12-15

Branch `fix/reseller-wallet-payment-no-refund` in backend and frontend (main checkouts). Not committed, not merged, not pushed. Mobile not changed: it has no delete for payments, invoices, wallet or fund transactions.

Why: Genfive complaint. Reseller jabed (reseller 20) deleted client recharges whose days were already used, got the buying price back (7 deletes, 46.69 BDT, 11 and 15 Dec) and recharged again. The undo could not take back past days but still refunded.

- A payment taken from a reseller's own wallet (`source = reseller_wallet`: a client recharge, or a client bill paid with "Pay from wallet") cannot be deleted by the reseller's staff, or by company staff impersonating them. Every path gives 422: `DELETE /payments`, `/wallet-transactions`, `/invoices` (its bill).
- Deleted from the company side: the payment goes and the bill is due again. The wallet charge stays, marked "payment … deleted, not refunded". The client keeps its days.
- `Wallets::reverseTransaction` never undoes a deduction on a reseller wallet, so no delete path can refund one. This includes extension charges with no bill, and company bills ("My bills") paid from a reseller wallet.
- Removed: the days-back / switch-off undo (`ClientExtensionUndo`, `ResellerClientDeactivateJob`), the `deactivate_client` parameter and the "Client will be inactive" tick box.
- API `linked` adds `delete_locked` (Delete is hidden for that user) and `wallet_kept`, and drops `client_extension_days`. The web dialog shows "The reseller wallet charge stays. Nothing goes back to the wallet." (en/bn).
- Doc: `isp-backend/docs/architecture/multi-tenancy.md`.

**Checks run**
- Backend full suite: 4,547 passed, 2 skipped. Pint on the changed files only.
- Web: typecheck passes. Full vitest: 2,315 passed, 2 failed. The 2 (`invoice-print-settings.test.tsx`) fail the same way on unchanged master in a full run and pass alone.
- Not browser-checked.

**Open:** company staff cannot reach reseller rows (the reseller scope hides them), so in practice nobody can delete these payments from the panel. The company-side delete exists only in code. The 46.69 BDT is left for Genfive to deduct by hand. A queued `ResellerClientDeactivateJob` at deploy time would fail, because the class is gone.

## Invoices on both ends, segment 7: the web screens — 2026-12-15

Branch `feat/account-invoicing-web` in worktree `shadcn-client.worktrees/account-invoicing`. Committed, not merged, not pushed. Needs the backend branch `feat/invoice-backfill` (segments 1 to 6).

- **Platform, `/subscription-invoices`** (Subscription menu): every subscription bill of every company and reseller, totals as chips (billed, received, bKash, cash / bank, from wallet, still owed, overdue), filters for status, payer and company, and **Record payment** (fund, date, reference, note) for a bill paid in cash or by bank.
- **Company and reseller, `/my-bills`** (Invoice menu): what another account billed this one. Chips for billed, paid, due, subscription and wallet recharge; filters for kind and status; view and print; pay (a reseller's company bill from its wallet, a subscription bill on the Subscription page); **Record as expense** once per bill. It replaces the reseller-only list. Linked from the Subscription invoices tab and from My wallet.
- **Company, `/reseller-subscription-billing`** (Resellers menu): each reseller's plan, slab, clients, price, paid-until date, last bill and what it owes ISPTIK. Read only.
- **Menu:** "My bills" needs no permission and stays open when the billing feature is locked; it is hidden from platform staff. So the Invoice group now shows for every company and reseller account.
- A bill view shows the issuer as the merchant, without the reader's own logo (`ownLogo` on `InvoiceViewDialog`).
- English and Bangla strings for all of it.

**Found and fixed in the browser:** both dialogs sent the date as a Date, which the API refused; they now send `YYYY-MM-DD` (covered by a unit test).

**Checks run**
- `scripts/ai/typecheck`: passed.
- Full unit suite: 2,315 passed, 2 failed. The 2 (`invoice-print-settings.test.tsx`) fail the same way on master in a full run and pass when run alone; not touched here.
- Browser (Chromium, a second dev server on port 3100 against a throwaway API on the neutralised production copy `isptik_copy`): the three screens as platform, company and reseller staff; Record payment end to end (bill paid on both ends, fund credited); Record as expense end to end (expense written, fund debited, row shows the expense number); the closed-period refusal shows its message.
- Not checked: Bangla rendering, phone widths, dark theme, printing on paper.

**Not done:** a link from an expense back to its bill (the expense API does not return the bill); a month filter on the platform list (no month field in the filter set); the list pages have no ⚙ settings entry (`page: null`), so the old `reseller_bills` row-action setting no longer applies to anything.

## Funds list: Today's Collection column — 2026-12-14

Merged locally into backend `main` and frontend `master`, not pushed.

- New column after Balance on /funds. Value = money paid into the fund today, without transfers from other funds (the fund statement's "Collected" for today).
- API: `GET /funds` rows carry `today_collection` (taka), from `FundLedger::statements()`.
- en/bn key `fund.today_collection.label`.

**Checks run**
- Backend full suite: 4,521 passed. Web: typecheck passes; full vitest 2,309 passed (first run had 1 failure that did not repeat).
- Not browser-checked. Mobile app not changed.

## Reseller dashboard cards follow the reseller's features — 2026-12-14

Merged locally into backend `main` (aa9f5257) and frontend `master` (ac41133c), not pushed.

- Reseller count and Reseller collection cards are company-only: never shown or served to a reseller; reseller roles can no longer be given them.
- Every other card shows for a reseller's staff exactly when they hold a permission of its feature (clients, invoices incl. chart/top due/zone due, expenses, funds, tickets, products). Giving the feature gives the card. Company staff unchanged.
- Rule in `isp-backend/app/Services/Resellers/ResellerDashboardCards.php`, applied by `/user-permissions`, the permission middleware and a new `dashboard-card:{card}` route middleware on the dashboard endpoints. Web and mobile follow without code change.
- Permission editors: the reseller permission page (API `hidden_permissions`) and a reseller's own role editor (`/permissions` catalog, web + app) no longer list card permissions.

**Checks run**
- Backend full suite: 4,520 passed. Web `scripts/ai/check`: typecheck + 2,307 tests passed.
- Not browser- or phone-checked. Production needs `php artisan update:permission`.
- Unrelated changes in the working tree: none.

## System health: reseller package with selling price 0 (text) — 2026-12-13

Branch `feat/health-zero-package-price`, uncommitted.

- en and bn text for `reseller_package_zero_price`, with company and reseller wording. How to fix: the company opens Networks → Reseller Package; the reseller opens Networks → Client Package (its own price editor). New column label `package`.
- No component change: the finding card already draws plain columns.
- New `tests/unit/system-health/system-health-text.test.ts`: every check has the same parts and placeholders in en and bn.

**Checks run**
- Typecheck passes. `tests/unit/system-health`: 18 passed. Not browser-checked.

## Top bar icons: show or hide from General settings — 2026-12-13

Branch `feat/top-bar-icons` (from master 89f402a0), uncommitted. Backend part on `feat/top-bar-icons` in `../isp-backend`.

- New **Top bar** block on General settings with four switches: support, notifications, system health, notice board. Support, notifications and system health start shown; only the notice board icon starts hidden.
- Saved on the account's owner: a company's choice is its own, and a reseller admin's choice applies to that reseller's staff only. Same permission as the page (`company-settings.general`).
- `components/top-bar/top-bar-icons.ts` (keys and defaults), `use-top-bar-icon.ts` (hook), used in `app/(dashboard)/top-navbar.tsx`. Settings come with the page, so no icon appears and then disappears.
- Hiding the notice icon removes only the header link. Notice popups and banners still show, and the inbox is still reachable from the dashboard notice card. There is no sidebar link to it.
- en and bn strings added.

**Checks run**
- Typecheck passes. `tests/unit/settings`: 309 passed (new `top-bar-icons.test.tsx`; four key lists and the values fixture extended, additions only).
- Full vitest: 2302 passed, 2 failed in `invoice-print-settings.test.tsx`. That file passes alone with and without this change (timeout under full-suite load).
- Not browser-checked. Mobile app not changed (it has no such header icons).
- Unrelated changes in the working tree: none.

## NOC and System health: same left edge as other pages — 2026-12-13

On `master`, uncommitted.

- `/noc` and `/system-health` wrapped their content in a centred narrow column (`mx-auto max-w-5xl` / `max-w-6xl`). On wide screens that pushed the content right, so the left gap was bigger than on other pages. Both now fill the page width like the rest (`components/noc/noc-view.tsx`, `components/system-health/system-health-view.tsx`).

**Checks run**
- Typecheck passes. No tests touch these wrappers; not browser-checked.
- Unrelated changes in the working tree: none.

## Notice board: low fixes from the review (web) — 2026-12-13

Branch `fix/notice-review` (worktree `shadcn-client.worktrees/notice-fixes`), on top of the receipts change below. Committed, not merged, not pushed.

- **Popup once per tab session.** A popup that stays due on the server ("every login", must acknowledge) no longer opens on every page load: the keys shown are kept in the tab's session storage (`lib/notices/popup-memory.ts`) and forgotten at sign-out (staff and client), so it shows again after the next sign-in. A new tab still shows it once.
- **A banner that arrives while a page is open waits for the next page**, so the feed's refresh every few minutes never pushes the page down. A banner the viewer closes still leaves at once.
- **Dates and times are read as the API wrote them** (`apiWallClock`): the server and the browser print the same day (no hydration mismatch on the board card), and editing a notice from another time zone no longer shifts its window.
- **The lock also covers what sits beside the page:** the client view overlay and the client limit dialog are not drawn on a locked page (`WhileUnlocked`).
- **Button link:** `/\host` is refused, as on the API.

**Not changed, and why**
- Raw `<button>` in five notice lists and tab rows: turning them into `MyButton` changes their box (height, no wrapping, centred content) and I cannot look at the result here. Left for a pass with a browser.
- Navbar crowding at phone width: not checked.

**Checks run**
- Typecheck passes. `tests/unit/notices` and `tests/unit/notice-authoring`: 5 files, 38 tests passed (3 new, 2 extended).
- Full vitest not run; not browser-checked.
- Unrelated changes in the working tree: none.

## Notice board: fixes from the review (web part) — 2026-12-13

Branch `fix/notice-review` in worktree `shadcn-client.worktrees/notice-fixes` (from `feat/notice-authoring` dbe8190a). Committed, not merged, not pushed. The backend part is in `../isp-backend/.ai/report.md` (same branch name).

- The receipts screen of a notice that sends SMS shows what became of the SMS: not gone out yet, queued for N clients, or a warning that none was sent (balance did not cover it, or the gateway refused). The line has a fixed place and a box of its height while loading, so the table below does not move.
- New en and bn strings under `notice_authoring.delivery`.
- The other fixes need no web change: an ended notice stops asking for "I understand" because the API no longer sets `needs_ack`; changing a published notice between clients and staff, and publishing without the permission, are refused by the API and the form shows the API's message.

**Checks run**
- Typecheck passes.
- `tests/unit/notice-authoring` and `tests/unit/notices`: 5 files, 35 tests passed (3 new in `notice-receipts.test.tsx`).
- Full vitest not run; not browser-checked.
- Unrelated changes in the working tree: none.

## Notice board browser check fixes — 2026-12-13

Local browser check (platform on app.isp.test, tenant on cp.isp.test, notice branch on :3001) found four problems, fixed here:

- Compose form ignored `visibleWhen` and `permission`: a custom FormBuilder layout must wrap each field in `VisibleFormField`, and the notice layout did not. Staff notices showed zone/package/network pickers, a required "Staff with this permission" box, popup frequency with Popup off, and SMS on the platform form.
- Banners took half the page height in fixed table layout: `PageContainer` gives every direct child `flex-1`. New `data-page-strip` marker opts a strip out; the notice banners use it.
- The dashboard notice board card collapsed to 2 px in fixed layout (overflow-hidden card shrinking in a flex column): `shrink-0`.
- Row radio/checkbox groups squeezed their labels (Send To with 7 options): row groups now wrap. FormBuilder markup snapshots updated for the new classes only.
- "Reaches about 1 accounts": singular keys added (en + bn).

Checks: source typecheck passes (the only `tsc` error is in `.next/dev/types`, generated by the webpack dev server, about the older `fetchHostName` export in app/layout.tsx); vitest 2,278 passed, 1 failed (known `invoice-print-settings` timeout).

- `MyDialog` default buttons showed raw keys ("cancel", "confirm"): the defaults now use `common.cancel` / `common.confirm`. This fixes every dialog that does not pass its own labels.

Browser-checked after local `migrate` (notice table only) and `update:permission` (11 permissions):
- Platform: list, rules, compose, save, row actions.
- Tenant CP: banner, popup once, board card, inbox, dismiss kept after reload; My notices compose with reach + SMS cost, publish on save, Who saw it, End now.
- Client portal (CP demo client): banner, "Notices from CP" card, popup once, receipt counted.

Not checked: push and SMS delivery (queue and scheduler stopped locally), the mobile app on a phone.

---

## Notice board segment 4: web, writing notices — 2026-12-13

Branch `feat/notice-authoring` (frontend, from `feat/notice-display`; same worktree). Needs the backend branch `feat/notice-authoring` (adds `GET /{platform-notices|notices}/options/{type}`). Not merged, not pushed.

- **Screens** (`components/notice-authoring/`, pages under `app/(dashboard)/platform-notices` and `app/(dashboard)/my-notices`):
  - List: tabs (all, active, scheduled, drafts, ended), counts, search, publish / end / delete, "Who saw it".
  - Compose (new and edit) in three sections: message, who sees it, how and when it shows. A sticky side panel shows the live preview (the real banner plus a board card) and the reach count ("Reaches about 30 accounts"; asked from `/reach` 400 ms after typing stops, on one fixed line).
  - Receipts: by account (who acknowledged and when) and by person.
  - Automatic rules (platform only): a timeline, the "when an account expires" choice (banner only or lock), one card per rule with an on/off switch, and an edit drawer (texts, places, reminder days, back to default).
- `/my-notices` writes as the signed-in company or reseller (`profile.reseller` decides). Each author sees only the audiences and fields the API accepts for it: platform gets subscription states and the lock; company gets "also my resellers' clients" and SMS; reseller gets its own clients only.
- Choices for tenants, resellers, zones, packages and networks come from the new options endpoint. Those are the same backend queries that check a saved choice.
- Sidebar: "Notice board" (Notices, Automatic rules) behind `platform-notices.access` / `platform-notices.rules`, and "My notices" behind `notices.access`. Menu ids 46 and 47 are new, so they show at their default place in a customised menu. Breadcrumbs added.
- Company and reseller subscription edit forms get "Lock the dashboard when it expires": follow the platform rule, always lock, never lock (`notice_lock_on_expiry`: null / true / false). Shown on edit only, because the API reads it on update.
- The list toolbar uses `page: null`. It is not in `list-pages.ts`, so it has no ⚙ list settings and the filter opens inline.
- Texts: `notice_authoring.*`, `menu.notices.*` and `subscription.notice_lock.*` in en and bn (text-level insert). A script checked that all 236 keys used exist in both files.
- Checks: typecheck passes; full unit suite 340 files, 2,278 passed. New tests: `tests/unit/notice-authoring` (12: form rules, payload per author, edit values, reach, reminder days, lock mapping, rules page). There is also one new menu test, and the menu order test is updated.
- Segment 5 follow-up: when "Also send an SMS" is ticked, the reach line adds "SMS to N numbers, about ৳X" (or why it cannot go), from the backend `sms` quote. Same fixed line, cut off with the full text on hover. 13 notice-authoring tests pass; typecheck passes.
- **Not browser-checked** (same reason as segment 3). To do at the end: compose at phone and desktop widths (the preview panel must not move the form), reach line, options dropdowns, receipts, rules drawer, and the lock field on the subscription forms.

---

## Notice board segment 3: web, showing notices — 2026-12-13

Branch `feat/notice-display` (frontend, worktree `shadcn-client.worktrees/notice-display`, from master). Needs the backend branch `feat/notice-api`. Not merged, not pushed.

- The staff layout loads `/notice-feed` (the client portal layout loads `/client-notice-board`) on the server next to its settings call. Banners and the board are in the first paint, so nothing below moves. If the call fails, the page works without notices.
- `components/notices/`:
  - `NoticeHost`: banners above every page, one popup at a time (each once per page load; a must-acknowledge popup comes back on the next load), the full-page lock (`NoticeGate`; `/subscription` and the notice's own link stay open) and the notice dialog.
  - Banners keep one fixed line. Long text scrolls only with "Scroll long text" and only when the device allows motion. It pauses on hover, keyboard focus and tap. Otherwise the line is cut off with "…" and the eye button opens the full notice.
  - Megaphone button in the navbar with the unread count, linking to the new inbox page `/notice-board` (filters: all, unread, needs action, subscription, ended; mark all as read; "I understand").
  - Notice board card on the staff dashboard and on the client portal home ("Notices from {ISP}").
  - Actions update the cached feed at once, then reload it.
- `SubscriptionBanner` keeps only the client-limit warning. The grace and expired alerts are now the automatic notices. Their four unused text keys were removed.
- Texts in `en.json` and `bn.json` (`notices.*`).
- Checks: typecheck passes; full unit suite 2,265 passed (new: `tests/unit/notices`, 21 tests; banner tests rewritten).
- **Not browser-checked.** It needs the backend notice branch on the local stack and its migration on the local `isp` database, which needs your approval. To do at the end: phone and desktop widths, banner and marquee, popup, lock, inbox, client portal.

---
## Subscription page rebuilt after the prototype — 2026-12-13

Branch `feat/subscription-page-prototype` in worktree `shadcn-client.worktrees/subscription-page` (from `master`). Committed, not merged, not pushed. Needs the backend branch of the same name (`isp-backend.worktrees/subscription-page`); against the old API the page still works and only leaves out the new parts.

`/subscription` follows the prototype's "Tenant / reseller — Subscription page" board:
- **Header:** "Subscription" with its subtitle, and the two tabs as one rounded bar (new reusable `components/pill-tabs.tsx`).
- **Current plan card:** label, state, "Renews date · monthly"; plan name with "Slab N · up to X clients" and the price; a green discount strip (amount, end date, months left, "stays when you change slab or plan"); the usage bar with a sentence (room left, which client moves it to which slab at what price, or that it will be refused, or that this is the last slab); "View plan details" and "Change plan" (scrolls to the plans).
- **Slab setting card** beside it: the automatic-move switch with what on / off means, and the admin / 80% / 95% note.
- **Plan details** (opens on the button): features as cards with their description; features of other offered plans as locked cards naming the plan that unlocks them.
- **Plans:** "Prices shown for your slab (N clients)", the period toggle as a rounded bar ("Yearly · 2 months free" only when that is true of every plan), and on each card the full slab ladder with the subscriber's slab marked, full-width "Upgrade to X" / "Current plan" and "Try X free for N days".
- **Invoices:** the note column is headed "For"; a discounted amount shows what was taken off.

Kept from the built page although the prototype has none: pending upgrade / scheduled change / trial notices, the add-ons section, payment notices, the data table for invoices.

Differences from the prototype on purpose: plan details start closed (opening them by default would push the plans down when the locked features arrive); the price shows the amount to pay with the list price struck through beside it (the existing price tag), not the list price large with the discounted one below.

**Checks run**
- Typecheck passes.
- `tests/unit/subscription`: 16 files, 76 tests passed (new `subscription-page.test.tsx`, 6 tests).
- Full vitest: 2,259 passed, 1 failed (`invoice-print-settings`, a 5 s timeout, untouched); a second full run while the backend suite was using the machine also timed out two `theme-builder` tests. None touch this change.

**Not done**
- Not browser-checked (desktop, phone, light, dark): no browser tool in this session. The layout-stability check of `UI-update.mdc` is open.
- The mobile app reads the same API; it ignores the new fields and was not changed.
- Unrelated changes in the working tree: none.

## Plan editor matches the prototype — 2026-12-13

Branch `feat/plan-editor-prototype-design` (from `master`). Committed, not merged, not pushed. Web only; the plan API is unchanged.

The plan dialog (Subscription plans → Create / Edit) is rebuilt after the prototype's "Platform — Plan editor with slabs" board. It is still a dialog, now wide (`5xl`), with four cards:
- **Basics:** plan name, "Sold to" as a two-button bar (new reusable `components/form/segmented-field.tsx`), visibility and status as selects with the prototype's wording (status Retired = inactive), grace days, trial and tax with their hint under the box, yearly price rule. Kept although the prototype has none: default billing period, sort order, default plan, description, and the customer pick of a private plan.
- **Client slabs:** a table with Slab, From clients (fills itself from the slab above), Up to clients, Monthly price, Yearly price, remove. "After the last slab": No upper limit (the last slab's limit is not typed) or Stop and show "Contact us" (the last slab needs a limit). An empty yearly price shows what the yearly rule comes to; a typed one still overrides it. When editing: the price-change note with a link to the rollout page (new tab, so unsaved edits stay).
- **Other limits:** Limit / Value on this plan / Enforced; staff, routers and OLTs are typed in the table.
- **Features in this plan:** the plan's features as cards and "Change features", which opens the existing feature screen (kept because it shows the effect of a removal before saving). A new plan shows "Save the plan first". Highlights are one text box, one per line, at most 5.

Form values changed, payload not: `highlights` is text split into lines, `status` becomes `is_active`, `after_last_slab` only decides whether the last slab's limit is sent.

**Alignment fixes after the first look (2026-12-13)**
- The "Default plan" switch rests on the line of the boxes beside it instead of sitting at the top of its cell.
- Under the slab table: "After the last slab" at the left edge and "Add slab" at the right edge, on one bottom line (the choice no longer keeps an empty error line under it, which had lifted it); the "From" hint is a line of its own below.

**Checks run**
- Typecheck passes.
- `tests/unit/subscription`: 15 files, 70 tests passed (3 new form tests, new `subscription-plan-editor.test.tsx` renders the real dialog and saves).
- Full vitest: 2,253 passed, 1 failed in `invoice-print-settings` (untouched; `tests/unit/settings` alone: 302 passed).

**Not done**
- Not browser-checked at desktop or phone width, light or dark: no browser tool in this session. The layout-stability check of `UI-update.mdc` is therefore still open.
- Unrelated changes in the working tree: none.

## Staff location: fixes for the five causes — 2026-12-13

Branch `fix/staff-location-tracking` in worktrees `isp-backend.worktrees/`, `shadcn-client.worktrees/` and `isptik-mobile.worktrees/staff-location-tracking` (from backend main, frontend master, mobile main). Committed, not merged, not pushed. Analysis: the entry below this one in the main checkout's report.

**Backend** (5fcf2397, 16e05f31)
- Migration 2026_12_26_100000: `staff_duties.started_at`, `staff_locations.recorded_at`, `short_url_visits.visited_at` get `DEFAULT CURRENT_TIMESTAMP` without ON UPDATE; duty starts put back from `created_at` (or the first point when earlier: demo duties). Proven on MySQL with explicit_defaults_for_timestamp=OFF in a throwaway database. `MigrationTimestampColumnsTest` refuses new plain NOT NULL `timestamp()` columns.
- `record()`: rough fixes (> 150 m) become the last position when no accurate fix is recent, never route points; `sent_at` corrects a phone clock more than 30 s off; a fix up to 60 s before the duty start counts as the start.
- Migration 2026_12_26_100100: `staffs.location_battery_restricted`, `staffs.location_app_build`. `location-access` accepts `approximate`, `service_off`, `battery_restricted`, `build`. Staff map rows carry `phone_state`. System health lists approximate, location off and battery-restricted phones.

**Web** (826325d): the map's status line adds the phone's report and "position ± distance" for a rough fix (same single line, full text on hover). New en/bn keys under `staff_location.phone` and `system_health.location_access`; the check text covers the new states.

**Mobile** (237586d): problem card for staff on fixed hours (only while something is wrong), retry every minute for location off / no fix, battery-optimisation prompt at most once in 20 h, wifi lock, approximate and location-off reporting with battery flag and build, Location access row covers them, `sent_at` with points, last known position when no GPS fix. Android `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`; iOS `NSLocationTemporaryUsageDescriptionDictionary`.

**Checks run**
- Backend: location + system health files 61 passed; staff/demo/architecture files + tests/Unit 563 passed; full suite 4,347 passed. Debug Android build (arm64) succeeds.
- Web: typecheck passes; full vitest 2,208 passed, 2 failed in `invoice-print-settings` (untouched; passes alone, 7 passed).
- Mobile: `flutter analyze` no errors or warnings (only existing info notes); full `flutter test` 616 passed, 26 skipped.

**Not done / needs you**
- Local `isp` DB: both migrations run on 2026-12-13 with the user's approval (only these two, from the worktree files; the two pending referral migrations left pending). All three columns now have no ON UPDATE; 25 moved duty starts repaired, 0 left. Backup before: `isp-backend/storage/app/local-db-backups/before-staff-location-fix-2026-12-13.sql`. Not browser-checked, not phone-checked (Docker serves the main checkouts).
- Cause 1 (old builds): builds before the in-app update screen (Dart 3.13 builds, used by Choton, Jabed, Antor) can only be updated by installing the new APK by hand. Raising `min_build` in the next release forces every admin-app user to update: your decision.
- Production: migrate, then a new app release.
## Subscription review: low fixes (web) — 2026-12-13

Branch `fix/subscription-review-low` (from `fix/subscription-review-medium`). Not merged, not pushed.
- **Limit dialog:** numbers are written with separators; when the next slab has no upper limit the sentence says "no client limit" (`subscription.limit.reached_open`) instead of leaving a gap.
- **Discount dialog:** no discount shows ৳0, not "৳-0".
- **Support assignee selects:** "Any assignee" and "Unassigned" show their own label instead of the placeholder; the value sent is still empty. Agent names still pass through `t()` in `SelectBox` (no supported way around it without changing the control).
- **Plan form:** a slab limit must be at least 1 client, as the API requires.
- **Subscription page:** a failed request shows an error line with "Try again" (page and plan list); a missing current price shows nothing instead of "Not sold for this period".
- **Banner:** dismissal is read while rendering, so a due banner is in the first paint and no longer pushes the dashboard down a moment later. After a hard reload, someone who dismissed it today can still see it until the page hydrates.
- New en and bn strings: `subscription.limit.reached_open`, `subscription.plan.slab.limit_min`, `subscription.plans.load_failed`, `subscription.load_failed`, `subscription.retry`.
- Typecheck passes; `tests/unit/subscription` and `tests/unit/platform-support`: 22 files, 117 tests passed. Full vitest not run; not browser-checked.
- Unrelated changes in the working tree: none.

## Subscription review: medium fixes (web part) — 2026-12-13

Branch `fix/subscription-review-medium` (from `fix/subscription-review-critical`). The backend part is in `../isp-backend/.ai/report.md`.
- **Stale data after a plan action:** the pay dialog's payable list is refreshed after an upgrade, a withdrawal and the automatic-move switch; a wallet or bKash payment also refreshes the plan cards, and the wallet payment the permissions.
- **Buttons the API refuses:** Upgrade, Change and Try free are enabled only while the subscription is active or trialing (not in grace); add-ons keep their rule. The current plan offers no "Switch to yearly/monthly" when it is not sold for that period.
- **Upgrade preview:** no retry on a refusal, and the box shows the API's own reason, translated (a failed query's error now keeps the API's `message_key`).
- **Rollout:** Apply and Apply all show the real applied and skipped counts; Apply all sends the keys 100 per request, stops on a failed request, says what was done before it, and reads the list again once.
- **New en and bn strings:** `subscription.rollout.result_applied`, `result_skipped`, `result_stopped` (replacing `applied_one`, `applied_all`), and `subscription.payment.errors.slab_first`.
- Typecheck passes; `tests/unit/subscription` and `tests/unit/usage-meter.test.tsx`: 65 passed. Full vitest not run; not browser-checked.
- Unrelated changes in the working tree: none.

## Subscription review: critical fixes (web part) — 2026-12-13

Branch `fix/subscription-review-critical` (from `feat/subscription-verification`). The full report is the top entry of `../isp-backend/.ai/report.md`.
- Plan editor: a blank monthly price is saved as "not sold by the month" (null), never ৳0; every slab needs a price for the plan's billing period; a plan loaded without a monthly price shows an empty box.
- Plan list: a yearly-only plan shows "from ৳…/yr".
- New en and bn strings: `subscription.plan.yearly_price_required`, `subscription.plan.slab.monthly_price_hint`, `subscription.plan.slab.summary_yearly`.
- Typecheck passes; `tests/unit/subscription` 56 passed. Full vitest not run; not browser-checked.
- Unrelated changes in the working tree: none.

## Staff location: why some tracked staff are not tracked — analysis, 2026-12-13

No code changed. Data: Genfive (company 7) in local `isp` (copy up to 2026-12-09 ~21:00 Dhaka for locations, 2026-12-11 for the activity log); schema check in `isp_mk`.

**Who was tracked:** 19 staff have tracking on; 9 have duties with points, 10 never had a duty.

**Causes found (reproduced where marked):**
1. Never used an app that has tracking (10 staff, 0 duties). Soyeb, sazzad, polash, Asheq, pabel: no login at all. shubo, Junaid: browser logins only. Choton, Jabed, Antor: only `Dart/3.13` app builds (before the feature). Every `app_releases` row has `min_build = 0`, so old builds are never forced to update. The health check `staff_location_access` cannot catch this until the reporting build is out.
2. Approximate location / poor fix dropped silently (reproduced): a point with accuracy > 150 m gets 200 OK, nothing is saved, `last_located_at` stays empty. Android 12+ "Approximate" gives about 1–3 km, so the phone "sends" but the map shows nothing. The app never checks precise vs approximate.
3. Production `started_at ON UPDATE CURRENT_TIMESTAMP` drops points (reproduced in `isp_mk`, rolled back): every saved fix moves `started_at` to now, and `record()` skips points older than `started_at`. Stored live points: 5,239 aged ≤ 15 s, only 36 older, though the app sends fixes up to 45 s old. Hits standing-still staff and phones whose clock is behind (reproduced: a 10-minute-behind clock gives 200 OK and nothing saved).
4. Duty opened, nothing ever sent (Joy 3 days, Shanto 2, Test-k 2, Babu 1): the server opens the duty on `GET /staff-duty` before the phone proves it can share. When the app's location check fails (permission refused, GPS off, no fix in 20 s) the tracker never starts and the reason is shown only on the duty card, which staff without `staffs.duty-start-end` never see. Nothing retries until the app comes back to the front.
5. Sharing stops 10–17 minutes after starting (Jihad on 3 days, Shanto, Foysal) and gaps of hours: the foreground service is being stopped. The app asks for no battery-optimisation exemption, `autoRunOnBoot` is false, and only "While using" access is held, so Android cannot restart location from the background. Needs a phone check (brand and Android version of these staff).
6. Data: Junaid's hours are 07:00–07:58 (a 58-minute window), probably an entry mistake.

**Clean-up:** the 2 test duties and 3 temporary tokens made for the reproduction were deleted.
**Unrelated changes in the working tree:** frontend `components/subscription/*`, `public/lang/*`, a subscription unit test; backend subscription files on `fix/subscription-review-critical`. Not touched.

---

## Subscription refactor, phases 7 and 8 (web part) — 2026-12-13

The full reports are the top entries of `isp-backend/.ai/report.md`.
- Phase 7 (`feat/subscription-rollout`): the Rollout page `/subscription-rollout` (StatChips, DataTable, Apply per row, Apply all after a confirmation), a menu entry, the six subscription pages named in the breadcrumb, and en and bn strings. Typecheck passes, and full vitest passed (334 files, 2,231 tests). Checked in the browser at 1440 px and 390 px.
- Phase 8 (`feat/subscription-verification`): the plan list says "1 slab", not "1 slabs" (en and bn).
- Unrelated changes in the working tree: none.

## Subscription refactor, phases 3–6 — 2026-12-13

The full reports, frontend included, are at the top of `../isp-backend/.ai/report.md` (phase 3: client limit text and events; phase 4: backend only; phase 5: plan editor with slabs, plan list columns, discount and accept-price dialogs). Frontend branch for phase 5: `feat/subscription-platform-ui`; phase 6 (customer Subscription page, limit banner and dialog, raw controls): `feat/subscription-customer-ui`.

---

## Subscription refactor, phase 1: core or add-on on the feature form — 2026-12-12

Branch `feat/subscription-feature-kind` (from master), uncommitted. Backend report has the API and migration.

**What changed**
- Feature form: Type (Core / Add-on). For an add-on: sold to (company, reseller, both), company price and reseller price (each shown only for its buyers), discount %, discount months, trial days, expired mode. Built with FormBuilder radio, number and dropdown fields. Empty boxes save as 0.
- Features list: Type column with a Core / Add-on badge.
- Plan features dialog: the per-plan "Sold as add-on" checkbox and its price boxes are gone. An add-on shows an Add-on badge and a line saying the plan includes it free (ticked) or that it is sold on its own (not ticked). The raw `<select>` for moving a function to another feature is now the built-in `SelectBox`.
- Platform add-ons dialog: the customer's own terms table lists only add-ons, and its text says an empty box uses the add-on's own value.
- Plan and subscription row types drop `is_addon` and the plan add-on prices; they carry `kind`.
- The customer add-on card needs no change: while add-on sales are off, the API sends no available add-ons, so only held ones show.
- en + bn keys added; obsolete `subscription.plan.inspector.addon*` keys replaced.

**Checks run**
- Typecheck passes. Subscription unit tests 35 passed (new: add-on form values and limits, add-on field visibility, plan dialog add-on badge; feature columns include Type).
- Full unit run: 2208 passed, 1 failed: `invoice-print-settings` timed out at 5 s under load; it passes alone (7 passed) and was not touched.

**Not checked**: browser.

---

## ONU list: a down ONU's RX power is its last reading — 2026-12-12

Branch `fix/onu-last-reading` in worktrees `shadcn-client.worktrees/onu-last-reading` (from master) and `isptik-mobile.worktrees/onu-last-reading` (from main). Committed and merged locally into frontend master and mobile main on 2026-12-12; not pushed. No backend change.

**Question**: offline / LOS ONUs showed a normal RX power (for example −15.10 dBm). Not a data bug: a down ONU sends no optical readings, so the poll keeps the last one (`OnuSyncService`, on purpose, for diagnosis). The screens showed it in green or red as if it were live, and "Low for 23 d" kept counting while the ONU was down.

**What changed**
- Web: `OnuRxReading` (new) and `onuIsDown` in `onu-power.ts`. On the ONU list, the client page's ONU section and the OLT's client table, a down ONU's value is grey with "Before it went down" (hover: when it was last online). A low state from before the outage reads "Was low before it went down", with no running timer. en + bn.
- Mobile: `onuStatusDown`; ONU card, client view ONU card and the bind-ONU screen show the value grey or with "Before it went down". en + bn.

**Checks run**
- Web: typecheck passes. `tests/unit/onu/onu-rx-reading.test.tsx` 4 new. Full unit run: 2201 passed, 5 failed (`invoice-print-settings`, `theme-builder`, `client-termination-date`); all three files pass alone (17 passed).
- Mobile: `flutter analyze` no new issues; `test/onu_last_reading_test.dart` 3 new; full suite 607 passed.

**Not checked**: browser and phone.

---

## Activity log: record the visitor's IP on every entry — 2026-12-12

Branch `fix/activity-log-ip` in worktrees `isp-backend.worktrees/activity-log-ip` (from main) and `shadcn-client.worktrees/activity-log-ip` (from master). Committed, merged into backend main and frontend master and pushed on 2026-12-12. Local `isp` database migrated (1556 login entries backfilled).

**Cause**
- The web app calls the API from its own server (Server Actions, the read proxy), so Laravel saw the Next.js server's IP on every call. Only the login call forwarded the visitor's IP (with `LOGIN_FORWARD_SECRET`).
- Only the login entry stored an IP, in `properties.ip`. The ~45 models that log changes stored none, and the API and the activity log screen had no IP field.

**What changed**
- Backend: new column `activity_log.ip_address` (backfilled for login entries from `properties.ip`). `ActivityRequestIp` fills it on every entry written during a request: the forwarded visitor IP when the shared secret matches, else the request's own IP. Entries from queue jobs, the scheduler and artisan keep none. `ip_address` is in the activity log API.
- Web: `useFetch`, `getData` and the read proxy forward the visitor IP with the secret on every call (`lib/auth/request-forward-headers.ts`). `lib/auth/login-forwarding.ts` renamed to `visitor-ip-forwarding.ts` (header names unchanged). IP address column on the activity log page, en + bn.

**Checks run**
- Backend: `ActivityLogIpTest` (4 new), activity log and login throttle tests: 42 passed. Full suite (parallel): 4339 passed.
- Web: typecheck passes. Full unit run: 2198 passed, 4 failed (`invoice-print-settings`, `theme-builder`) while the backend suite ran at the same time; both files pass alone (11 passed).

**Not checked**
- Browser.
- `LOGIN_FORWARD_SECRET` is not set in the local `.env` files, so locally the log shows the Next.js server's IP. Production login entries already show real visitor IPs, so the secret is set there.
- Mobile app calls go straight to the API, so they record the phone's IP as the server sees it.

**Deploy**: `php artisan migrate`, then `php artisan queue:restart`. No `update:permission`. Entries written before the deploy (other than logins) have no IP.

---

## OLT health check page + "OLT on but shown down" fixes — 2026-12-12

Branch `feat/olt-health` in three worktrees: `isp-backend.worktrees/olt-health` (from main), `shadcn-client.worktrees/olt-health` (from master), `isptik-mobile.worktrees/olt-health` (from main). Committed and merged locally into backend main, frontend master and mobile main on 2026-12-12; not pushed.

**Decisions (user)**: new page, old OLT view kept as is; history table for trends and high-value alerts; PON capacity GPON 128 / EPON 64 with a per-OLT override; mobile in the same round; simulator first, real hardware later.

**Backend**
- `systemHealth()` on the OLT driver contract: sysUpTime for every vendor, plus CPU / memory / chassis temperature columns from `config('monitoring.olt.health.oids')`. Huawei (hwMusaBoardTable) and BDCOM (CPU, memory used/free) are filled in; VSOL has none yet. **None of these addresses has been checked on a real OLT.** A missing column reads as "not reported", and a failed read never fails the poll.
- `olt_health_samples`: one row per successful poll (CPU, memory, chassis temperature, hottest optic, uptime, ONU counts by status). Pruned after 90 days (`model:prune`, 03:50). Also new: `device.pon_port_capacity`, editable in the device form.
- `GET /olts/{device}/health?range=24h|7d|30d` (`olts.health`, an alias of `olts.show`, so production needs no `update:permission`). It returns the gauges with levels, ONU counts (power off = dying gasp, wire down = LOS), PON ports with capacity and source, and a trend averaged to at most 144 points. The SNMP endpoint is included only for users with `olts.access-settings`.
- Alert `olt_health_high` (bell and push, category network): sent when CPU (≥ 80), memory (≥ 85) or chassis temperature (≥ 60 °C) enters high. It re-arms only after the value falls 5 below the limit.
- Simulator and demo OLTs report health values that drift over time. State `health: false` turns them off.

**Web**: `/olts/view/[id]/health`, built with hand-drawn SVG (no chart library):
- 3 gauges and an info strip (hottest optic, uptime, SNMP endpoint)
- ONU status donut and rows
- PON capacity bars, with a summary strip
- Trend chart: CPU, RAM, temperature or ONUs online, over 24 h, 7 d or 30 d, with the high limit dashed

Entry points: a "Health check" button on the OLT view (that page's only change), a row action on the OLT list, and the breadcrumb title. New `pon_port_capacity` field in the device form.

**Mobile**: `OltHealthPage`, opened from the OLT detail page (`olts.show`), with the same sections drawn with CustomPainter. Also: en + bn ARB strings, the notification sentence, and a mock API route.

**Checks run**
- Backend: `tests/Feature/Olt/OltHealthTest.php` 16 passed. OLT, device and monitoring suites 324 passed. Full suite (parallel) **4296 passed**. Pint passes on the changed files, except `app/Models/Device.php`, which already failed with the same rules before this change.
- Web: `scripts/ai/typecheck` passes. Full unit run: 2188 passed, 2 failed (`invoice-print-settings` and `referral-enrollment-status`, both timeouts). Both pass when run alone. Two device-form payload snapshots were updated, to add `pon_port_capacity` and the shifted fixture counter.
- Mobile: `flutter analyze`: no new issues. `test/olt_health_test.dart` 5 passed. Full suite: 602 passed, 26 skipped (after adding `olt_health_high` to the staff push list, which push_test requires).
- Backend demo tests (`DemoTenantResetTest`, `DemoSeederTest`) after the DemoDevices wipe change: 36 passed.

**Not checked**
- **Browser and phone.** Both migrations have run on the local `isp` database (copied into the app container and run with `--path`, so the main checkout's two pending referral migrations were left alone). The Docker app still serves the main backend checkout, so the new code is not live locally until this branch is merged or the app points at the worktree.
- The new reachability rules on real equipment: they will act on the next ping or poll after deploy.
- Real OLT CPU, memory and temperature columns.
- Demo trends start empty after a reset and fill as `demo:tick` polls.

**Deploy**: `php artisan migrate` (2 migrations), then `php artisan queue:restart`. No `update:permission`. Stuck-down OLTs recover on their own: the next poll marks those that answer SNMP up, and the next failed ping marks those with online customers "Not reachable".

### Investigation: OLT on, but the app shows it down

Verified in code and on the Genfive copy (company 7, read-only SQL).
1. **A working SNMP poll never counts as "alive".** The state comes from ICMP ping only (`DeviceMonitorService::applyCheck`).
2. **Once down, the OLT is never polled again.** `PollOlts::dueOlts` skips `monitor_state = down`, so only a ping reply can bring it back. If ICMP is blocked or rate-limited, it stays down for good.
3. **Down is kept after checks stop**: monitoring turned off, interval 0, or IP cleared. Nothing resets it.
4. **An IP change does not reset the state.** `OltDeviceObserver` resets only the access fields.
5. Likely, not proven: the ping is short. 3 probes, `-W 1`, about a 1.4 s window.

Evidence on the copy:
- **Notunbajar_BDcom** (1000026): ping OK at 23:30, SNMP poll OK at 23:34:51, then 3,434 failed pings in a row (0 of 3 replies each). It has shown down since 27 Nov. Its customer used data every day after that (17.2 GB on 28 Nov).
- **Somrat_kobirhat_4port** (1000017): down since 20 Nov, and the manual SNMP poll on 3 Dec timed out. Its customer was online from 2 Dec. The server cannot reach the OLT's management address, but the OLT is passing traffic.

**Fixes built (user decision: a, b, c, d and e)**
- (a) **One reachability decision.** Once pings fail as often as the company's fail threshold, `DeviceReachability` checks other evidence before calling a device down. An OLT whose latest poll succeeded within max(10 min, 2 x poll interval + 1) stays **up (via snmp)**. A successful poll also marks a monitored OLT up at once (`DeviceMonitorService::snmpAnswered`), closes its outage and sends "OLT online". The web and app say "Ping gets no reply, but the OLT answers SNMP, so it counts as up".
- (b) **Down OLTs are still polled.** `olts:poll` and the demo tick no longer skip them. A demo OLT in a simulated outage now fails its poll too (`OltDriverFactory`), so demo outages still happen.
- (c) **New state "Not reachable"** (`monitor_state = unreachable`, via traffic). Ping and SNMP fail, but customers behind the device (attached to it or to a device below it, or bound to its ONUs) had a PPPoE session seen by `clients:collect-usage` in the last 15 minutes. No outage and no "OLT offline" alert, and an open outage is closed. Amber badge with "The server cannot reach it, but its customers are online"; the NOC line shows the count. Works for any device with customers, not only OLTs.
- (d) **Reset.** When the Device IP changes or monitoring is turned off, the state goes back to unknown, the failure count to 0, and an open outage closes (`DeviceMonitorObserver`).
- (e) **Longer ping.** 5 probes, each waiting up to 2 s (`monitoring.ping_count`, `ping_wait_seconds`). The manual Ping button sends 5 too.
- New column `device.monitor_via` (ping / snmp / traffic). `monitor_state` widened to 16 characters. API: `monitor_via` on the OLT list and detail, the device monitoring page and the ping reply; `counts.unreachable` on `/monitoring/summary`.

Local-copy caveat: TIMESTAMP columns (for example `last_poll_at`) read 6 h earlier than DATETIME columns (`last_poll_ok_at`, `device_checks.checked_at`). This comes from the dump's time zone conversion, not from the app.

---

## Reseller edit would not save — 2026-12-11

Branch `fix/reseller-edit-password`, commit `fad5641`, merged locally into master (`e494e79`). Not pushed. Backend unchanged.

**Cause**
- The reseller API sends the stored `reseller.password` (plaintext). The edit form loaded it into its values.
- Since the strong-password rule (`1648563`), the form checked that value. All 12 local resellers have a weak stored password, so the check failed.
- The edit form has no password field, so the error had nowhere to show. The save stopped with no request and no message.

**What changed**
- Reseller edit no longer checks or sends a password (`reseller-form-payload.ts`). Before, every edit also sent the stored copy back, and the API wrote it to the login password. Create still requires a strong password.
- Form builder (all forms): if a value with no shown field fails validation, a toast names it (`common.form_hidden_field_error`, en + bn) instead of blocking silently.

**Checks run**
- `scripts/ai/typecheck`: passes.
- Unit: reseller + form builder suites, 316 passed. Full `scripts/ai/check`: 2175 passed, 1 failed (`invoice-print-settings`, a different test on each run, one a 5 s timeout). That file passes alone on this branch and on the untouched checkout, so it is flaky under load.

**Not checked**: browser save of a real reseller.

**Decision**: keep the plaintext `reseller.password` (shown on the reseller view page). No backend change.

---

## Subscription page: two tabs (Subscription, Invoices) — 2026-12-11

Branch `feat/reseller-subscription`, uncommitted. Web only.

**What changed**
- `/subscription` (tenant and reseller) has two tabs. **Subscription** is the default: the plan card and the add-ons. **Invoices** holds the subscription invoice list with its Pay action.
- The open tab is in the address (`?tab=invoices`), so a reload or a shared link opens the same tab.
- The invoice list is asked for only when its tab is first opened, then stays loaded.
- The payment notice (after a bKash payment) stays above the tabs.
- The tab bar is the existing `SupportTabs` (keyboard arrows, Home and End work). Lang (en/bn): `subscription.tabs.*`.

**Checks run**
- `scripts/ai/check`: typecheck passes; unit 2172 passed, 0 failed.
- Browser (mk.isp.test, reseller `testreseller`, 1366 px and 390 px): Subscription is selected first and the invoice list is not on it; Invoices shows the 2 invoices and sets `?tab=invoices`; the tab bar does not move (0 px) when switching; a reload stays on Invoices; switching back shows the add-ons again. No horizontal overflow, no page errors. The temporary password used for this was restored.

**Not checked**: the same page as a tenant login (it is the same component; no Genfive tenant password is known locally).

---

## Platform: confirm a manual subscription invoice (period, amounts, discount) — 2026-12-11

Branch `feat/reseller-subscription`, uncommitted.

**What changed**
- "Generate invoice" on Company subscriptions and Reseller subscriptions now opens a confirmation dialog (`subscription-invoice-dialog.tsx`) instead of making the invoice at once.
- The dialog shows what will be billed (the plan, then each paid add-on) and lets the platform:
  - choose **Full month** or **Rest of the month** (today to the end of the month, by the day);
  - change the amount of each line;
  - give a discount in taka. The invoice total updates as you type.
- It refuses a discount above the total, says when the month is already invoiced, and says when nothing is left to pay (no invoice is made; the period is renewed).
- Lang (en/bn): `subscription.invoice.*`.

**API** (backend): `GET /company-subscriptions/{id}/invoice/preview?period=full|rest`, and `POST /company-subscriptions/{id}/invoice` with `period`, `amounts` (one per previewed line, in order) and `discount`.

**Checks run**
- `scripts/ai/check`: typecheck passes; unit 2172 passed, 0 failed.
- Backend: invoice and subscription suites 96 passed (2 new tests).
- Browser (app.isp.test, platform login, Genfive resellers, 1440 px): a reseller already invoiced for December shows the message with Generate disabled; for another reseller, switching Full month ↔ Rest of the month did not move the buttons (0 px); the line was changed to 500 and the discount to 50 (total ৳450); a discount of 900 showed the error and disabled Generate; Generate made invoice INV84: total 500, discount 50, payable 450, note "rest of December (21 of 31 days)", billed to the reseller for the platform. That test invoice was deleted afterwards.

**Not checked**: the dialog at 390 px (my script could not open the row action on the mobile layout; the page itself has no overflow there).

---

## Platform: separate Reseller subscriptions page — 2026-12-11

Branch `feat/reseller-subscription`, uncommitted. Backend: same branch.

**What changed**
- New page `/reseller-subscriptions` (menu: Subscription → Reseller subscriptions, permission `company-subscriptions.access`). A company dropdown (every company except the platform's) sits in the toolbar; after choosing one, each of its resellers is listed with plan, add-on count, status, grace days, start and end. The chosen company stays in the address (`?company=…`).
- A reseller with a plan has the same actions as a company row: Plan features, Edit (plan, status, grace days, dates), Add-ons (with "Prices for this customer"), Generate invoice, Cancel, Delete. A reseller without one has **Assign plan**. The plan dropdown lists reseller plans only.
- Company subscriptions now lists companies only; its form no longer has a reseller field and lists company plans only.
- `SubscriptionActions` and the status, date and plan cells are shared by both lists; each list brings its own edit form (`reseller-subscription-form.tsx`).
- `DataTable` has a new optional `emptyMessage` (a translation key shown in place of "No results"): here "Choose a company to see its resellers."
- Lang (en/bn): `subscription.reseller.*`, `menu.subscription.resellers`. Removed `subscription.company.reseller_placeholder`.

**API** (backend): `GET /company-subscriptions/resellers?company_id=<uuid>` now returns that company's resellers, each with its subscription or null (it used to return every reseller of every tenant for a dropdown). `GET /company-subscriptions?subscriber=company` keeps the company list to companies.

**Checks run**
- `scripts/ai/check`: typecheck passes; unit 2172 passed, 0 failed (322 files). Menu and form tests updated; one form test added; the settings fixture got the new list's row-actions setting.
- Backend: subscription suites 89 passed (1 new test for the list and assigning a plan to a reseller).
- Browser (app.isp.test, platform login, real Genfive data): 1440 px: choosing Genfive lists its 7 resellers, the picker does not move, the edit dialog saved grace days 3 and back to 0 with the row updating each time; Company subscriptions shows 4 companies and no reseller rows. 390 px: no horizontal overflow, no page errors, layout shift 0.016 while the rows load.

**Not checked in a browser**: Assign plan (every Genfive reseller already has a plan), Generate invoice, Cancel and Delete from this page (same actions as the company list, covered by API tests).

---

## Add-ons for tenants too, with discount, trial and per-customer price: web part — 2026-12-11

Branch `feat/reseller-subscription`, uncommitted. Backend report has the decisions, the access proof on the Genfive copy and the rollout steps.

**What changed**
- Add-on card (`subscription-addons.tsx`, shown to a company and a reseller): price with the discount struck through and "50% off for 3 months"; "Try free for N days"; a trial row with its last day, Buy and End trial; a trial that ended is offered again without the trial.
- Plan feature matrix: an add-on has Monthly price, Discount %, Discount months and Free trial days.
- Platform, Add-ons dialog of a subscription: new "Prices for this customer" table (`subscription-addon-terms.tsx`). An empty box uses the plan's value, shown as the placeholder.
- Confirmation texts for removing a feature from a plan and moving a permission now say that current users keep it as a free add-on.
- Lang (en/bn): `subscription.addon_terms.*`, trial and discount keys under `subscription.addons.*`, System health legacy notice reworded for companies and resellers.

**Checks run**
- `scripts/ai/check`: typecheck passes; unit 2169 passed, 1 failed (`invoice-print-settings`, known full-suite timeout).
- Browser (mk.isp.test, reseller, 1366 px and 390 px): discount and trial on the card, starting a trial; layout shift 0, no overflow, no page errors.

**Not checked in a browser**: the two platform screens above, and the tenant's own add-on card (see the backend report).

---

## Reseller subscriptions: web part — 2026-12-11

Branch `feat/reseller-subscription` (from master), uncommitted. Backend: same branch in isp-backend; its `.ai/report.md` has the full change list, decisions, checks and rollout steps.

**What changed**
- Subscription page (`/subscription`) is now in a reseller's menu. New "Add-ons" card (`subscription-addons.tsx`): the reseller's add-ons (status, price, Pay / Remove / Withdraw) and the ones its plan offers (Add, or Add and pay, which opens the pay dialog on the new invoice). Only the Admin role sees the buttons.
- Pay dialog: no wallet option when the API returns no wallet (a reseller pays by bKash).
- Platform: plan form has For (company / reseller), Default plan, Grace days; the feature matrix has "Sold as add-on" with a monthly price; the subscriptions list shows reseller rows, the add-on count, **Generate invoice** and an **Add-ons** dialog (give a feature free, remove one); the assign form takes a reseller instead of a company.
- Reseller permission page: lists only what the reseller's plan and add-ons allow (plus what it already holds) and says how many are outside the plan.
- System health: texts and cells for `subscription_setup` and `reseller_legacy_addons`.
- Lang (en/bn): `subscription.addons.*`, `subscription.plan.*`, `subscription.company.*`, `permission.errors.reseller_plan_ceiling`, `permission.reseller.plan_limit`, `system_health.*`.

**Checks run**
- `scripts/ai/check`: typecheck passes; unit 2168 passed, 2 failed, both in `invoice-print-settings` (known full-suite timeout, passes alone).
- Browser (mk.isp.test, reseller `testreseller`): 1366 px and 390 px, layout shift 0, no page errors; add, remove dialog, pay dialog checked.

**Not checked in a browser**: the platform screens and the company's reseller permission page (see the backend report).

---

## Referral seller types: tenant staff + reseller staff — 2026-12-12

Branch `feat/referral-staff-sellers` in worktrees `isp-backend.worktrees/referral-staff-sellers` (from main) and `shadcn-client.worktrees/referral-staff-sellers` (from master). Uncommitted.

**What changed**
- Two new seller types for platform enrollment: `tenant_staff` (any account of a tenant, outside every reseller; platform company excluded) and `reseller_staff` (any account of a reseller that belongs to the user's own tenant). Origin company/reseller are recorded as for the existing types.
- Backend: migration `2026_12_23_100000_add_staff_seller_types_to_referral_sellers` widens the `seller_type` enum (rollback refuses while staff sellers exist); request validation and `ReferralSellerService::validateEnrollment` accept the new types.
- Web: `sellerTypes` gains both types (enroll dropdown, list column, badge); user and profile types now reuse that one list; en/bn keys `referral.seller_type.*` and `referral.enrolled_as.*`; feature README and schema.sql updated.

**Checks**
- Backend referral tests (5 files): 28 passed, including the new staff-type test. MySQL ALTER tried on a throwaway database: existing rows kept, new values accepted.
- `tsc --noEmit` clean. Vitest full run: 2177 passed, 1 timeout under load (`invoice-print-settings`), which passes 7/7 alone.

**Add referral: description or note (same branch)**
- New nullable `referrals.note` (migration `2026_12_23_100100_add_note_to_referrals`), max 2000, trimmed, blank saved as null. Accepted on the seller's own Add referral and on the platform's assisted attribution; returned to both and shown in Referral details.
- Web: textarea "Description or note" (en/bn) at the end of both dialogs.
- Checks: 129 referral-related backend tests pass (new note test); referral/user unit tests 22 passed; tsc clean.

**Open**
- "Reseller representative" accepts any reseller account, the same check as "reseller staff" (resellers have no owner column). Tightening it to reseller Admin/Manager is a separate decision.
- Needs `migrate` (2 migrations) locally and on production; browser check of the enroll dialog and the Add referral note.

## Reseller architecture tests + reseller's own Telegram — 2026-12-10

Branch `test/reseller-architecture` (from main) in isp-backend; web: `fix/reseller-own-telegram` (from master). File: `tests/Feature/ResellerArchitectureTest.php`, 18 tests. Each checks a reseller rule across the whole application, so a new model, route or permission that breaks it fails CI.

**What the tests check**
- **Data:**
  - Every model whose table has `reseller_id` uses the reseller scope, or is listed in `RESELLER_SCOPE_EXCEPTIONS` with the reason. The list may not hold stale entries.
  - Every reseller-scoped model also has the company scope.
  - Read as a reseller's staff, every scoped model's query is limited to that reseller; read as company staff, to company rows.
  - A new row of every scoped model gets the acting reseller.
- **Routes:**
  - Every company-only route has the permission check and refuses a reseller holding the permission, while staying open to company staff.
  - Every platform-only route has the permission check (or the platform-support guard) and refuses a tenant Super Admin.
- **Grants:**
  - A new reseller's three roles hold only real permissions a reseller may hold.
  - The grant endpoint refuses every company-only and every platform-only permission for a reseller role.
  - A reseller whose role holds every permission is shown none of them in `/user-permissions` or `/user-settings`.
  - `update:permission` removes them and changes nothing on a second run.
- **New reseller:**
  - Owner on the Admin role, a wallet, cash and bKash funds the owner can collect into, invoice types, and an active ISPTIK SMS account.
  - Running the setup again makes nothing twice.
- **What a reseller keeps** (`ResellerPermissionRules::RESELLER_FEATURES`: Telegram, payment gateways, monitoring summary, ONUs):
  - None of them is company-only or platform-only, and each matches a real permission.
  - The company can grant all of them to a reseller's Admin role; the reseller sees them and `update:permission` keeps them.
  - Every route of them passes the permission check for a reseller holding it.
  - A reseller's Telegram is its own: its channels send with its own bot only, a reseller with no bot sends nothing (never the company's bot), the company does not see its channels, the reseller does not see the company's, and the bot token is a reseller-own setting.

**Telegram back to resellers, fully separate (user decision 2026-12-10)**
- `telegram.*` is no longer company-only: a reseller creates its own notification channels.
- Bot token: each owner's own. `TelegramBot::token()` reads the channel owner's token (reseller meta for a reseller channel, company meta for a company channel) with no fallback. Both send jobs take the reseller id from `TelegramNotifier`, which already picked channels by owner.
- Settings: `telegram_bot_token` left `companyOnlyKeys` and joined `ResellerSettingRules::OWN_KEYS` (with client next ID and SID prefix): a reseller saves its own; the company or a parent reseller saving it for a reseller gets 403 `settings.errors.reseller_own`.
- Web: the bot token field is no longer company-only, so a reseller sets its bot from the ⚙ on its Telegram page; section text explains "add the bot to each channel as an admin". New key `settings.errors.reseller_own`; System Health text no longer lists Telegram.
- Tests: restored the two reseller tests in `TelegramControllerTest`; reseller-bot tests in `TelegramNotificationJobTest`, `TelegramNotificationTest`, `SettingPermissionsTest`; audit test datasets moved Telegram to "kept". Mutation check: putting Telegram back as company-only, or falling back to the company bot, fails 6 tests.

**Problems the tests found, fixed**
- `olts.access-detect-community` had no permission middleware. The controller checked `olts.access-settings` on the raw role grants, so a reseller role still holding it (before `update:permission`) could call it. The route now has the `permissions` middleware, with an alias to `olts.access-settings`; the controller check is removed.
- `ResellerConfigJob` looked up invoice types by mixed-case name while they are stored in lower case. On a case-sensitive database a second run made 3 more types. It now looks them up in lower case (MySQL's case-insensitive collation hid it in production).
- Permission grants: the platform-only rule now answers before the platform-support check, so a tenant role always gets the platform-only message.

**Found, not changed**
- `networks.reseller_id` exists in the migrations but not in production (Genfive copy). Networks are company-only, so it is listed as an exception; nothing should rely on that column.

**Checks run**
- `ResellerArchitectureTest` 18 passed; Telegram, settings and audit tests 133 passed. Full backend suite: 4266 passed, 2 skipped, 1 failed: `PlatformSupportAuthorizationTest` expected the old platform-support message, which changed with the grant-order fix. Test updated to the platform-only message key; that file now passes 12/12.
- Web: `scripts/ai/check` typecheck passed; unit 2 failed, both in `invoice-print-settings` (fails on master too); `company-only-fields` updated and passing.

**Needs after deploy**
- `update:permission` already removed `telegram.*` from reseller roles where it ran after the audit merge (locally yes; production if it was run). Re-grant Telegram to those resellers.
- Each reseller adds its own bot token and adds that bot to its channels. Until then its channels send nothing. Genfive copy: 0 reseller channels (2 company channels), so nothing stops there; check other tenants before deploy.

**Not changed**
- Mobile app: has no Telegram screens.
- Uncommitted elsewhere: none.

---

## Reseller audit fixes: web part — 2026-12-10

Branch `fix/reseller-audit` (from master). Backend: same branch in isp-backend; its `.ai/report.md` has the full change list.

**What changed**
- Payment forms (invoice, bulk pay, client wallet recharge) use one hook, `usePaymentFundAccess`: the reseller owner (`profile.reseller_owner`) chooses from the reseller's funds like `invoices.change-fund`; other staff keep their rule.
- Lang (en/bn): `permission.errors.platform_only_permission`; System health texts for the payment, SMS, platform-permission and company-feature checks follow the new rules.
- Send SMS already used `sms-send.access`, which is now the only send permission. OLT, device and Telegram screens disappear for resellers because the API withholds those permissions.

**Checks run**
- `scripts/ai/check`: typecheck passes; unit 2168 passed, 1 failed: `invoice-print-settings.test.tsx` (fails in the full suite on master too). New tests in `payment-fund-access.test.ts` (owner chooses; non-owner stays on own fund).

---

## System health: tracked staff whose phone has not allowed location — 2026-12-10

Same branch (`feat/system-health`). Mobile: branch `feat/location-access-report` in isptik-mobile.

**What changed**
- New warning check `staff_location_access` (company and reseller): active staff with location tracking on whose phone has not allowed the ISPTIK app to read the location. Columns: staff, phone, location access (Refused / Refused for good / Not reported / No app login), reported at, last location.
- The server had no record of the phone permission, so the app now reports it: `POST /staff-duty/location-access` (`access`: granted / denied / denied_forever), the caller's own staff only, no activity log. Saved in new columns `staffs.location_access` and `staffs.location_access_at` (migration `2026_12_21_100000`).
- Staff who never reported (older app) are skipped when a location arrived within the last 7 days, so working phones are not flagged.
- Mobile reports the permission without prompting, at sign-in, app start, resume, and right after Location access is allowed. Errors are ignored, so older servers still work.

**Checks run**
- Backend: `SystemHealthTest` + `StaffLiveLocationTest` 53 passed (new: saves the permission and refuses a bad value; warns about refused / never reported / no login, skips allowed and recently located staff, reseller scope).
- Frontend: typecheck passes; system health unit tests 16 passed (new: location access cell).
- Mobile: staff tests 30 passed, full suite 566 passed; `flutter analyze` 4 issues, same as main.
- Browser (mk.isp.test, Fardus): the card lists 8 company staff as "Not reported"; no overflow at 390 px. Reseller jabed has 3.

**Production:** migrate, then `system-health:run`. Staff stay "Not reported" until they install the new app and open it once.

---

## System health: Set date for reseller clients, "How to fix" instead of "Go to fix" — 2026-12-10

Same branches (`feat/system-health`).

**What changed**
- **Set date** (check "active reseller clients with no termination date"): a company manager inside a reseller's panel by impersonation sees a **Set date** button on each client row of the reseller's System health page. The dialog asks for the termination date (required) and Active / Inactive (starts on **Inactive**; Inactive switches the client off on its router now, through the same status service as the client status button). After saving, the reseller's and the company's reports are made again and the client leaves the list.
  - API `PUT /system-health/clients/{client}/termination` (`termination_date` Y-m-d, `status` 0/1). Allowed only when the session is an impersonation whose original user is company staff of the same company holding `clients.update-termination-date` and `clients.status` (`ImpersonatingTenantManager`). The reseller's own staff are refused (403), and a client that already has a date is refused (422). Date and status save together: if the router step fails, the date is rolled back.
  - The report has `actions.set_client_termination` so only that manager sees the button.
- **"Go to fix" removed** from every card. The third part is now **How to fix**: a short description of the steps that solve the problem (menu path, what to change). The manager inside a reseller panel gets their own wording for the termination date problem.

**Checks run**
- Backend: `SystemHealthTest` 23 passed (5 new: manager sets the date and keeps the client active; failed router step keeps the date unsaved; manager without the client permissions refused; the reseller itself refused; client with a date refused). With permission, subscription, route binding and impersonation suites: 90 passed. PHPStan on the changed files: clean.
- Frontend: typecheck passes; system health and menu unit tests 48 passed (new: Set date only for the manager, dialog requires a date, sends Inactive by default and Active when switched).
- Browser (mk.isp.test, Fardus switched to reseller faruq): 3 Set date buttons; Active + 2026-12-28 saved, client 8272 left the list; Inactive on the next client showed "Mikrotik connection failed!" (local routers point to 127.0.0.1) and its date stayed empty. The browser run found the date being sent as a Date instead of Y-m-d; fixed. Client 8272 was set back to no date afterwards.

---

## System health: daily diagnosis for platform, company and reseller admins — 2026-12-10

Branches `feat/system-health` in isp-backend (from main 6acfbc1c) and shadcn-client (from master 5661b86). Design: the approved prototype (claude.ai artifact "System diagnosis").

**What it does**
- A **System health** page (sidebar, before Settings) and a **top-bar badge**: solid red when a critical problem is open, yellow for a warning, blue for a notice, green when healthy. The badge menu lists the three most urgent problems and links to the page. Phones (< 640 px) have no badge (no room in the top bar); the page is in the menu.
- Each problem says what is wrong, why it matters and what to do, lists the affected records (clients open the client view), and has **Go to fix** to the page that fixes it. A reseller gets no link for what only the company can fix; its text says what to ask the provider.
- Notices that may be on purpose (company auto inactive off, reseller automatic SMS off) can be hidden (**Hide: on purpose**) and shown again; warnings and critical problems cannot be hidden.
- Checks run **daily at 02:30** (`system-health:run`) and on **Run now**. Only the latest report per owner is kept. Checks only read.
- Who sees what: the platform administrator (Super Admin of company 1) sees platform checks, a tenant table and any tenant's report (`?company_id=`); a company sees itself and its resellers; a reseller sees only itself.

**Checks** (`app/Services/SystemHealth/Checks`)
| Check | Severity | Seen by |
|---|---|---|
| Platform-only permissions on a tenant role (`PlatformOnlyPermissions`) | critical | platform, company |
| Company features on reseller roles (OLT, devices, payment gateways, Telegram, monitoring + existing company-only list) | warning | platform |
| Reseller owner may pay bills but has no fund | warning | company, reseller |
| Reseller owner login locked | warning | company, reseller |
| Active reseller clients with no termination date | warning | company, reseller |
| SMS setup incomplete (screen, send right, gateway account, settings) | notice (company) / warning (reseller) | company, reseller |
| Company auto inactive on invoice due off, with overdue own clients | notice, can hide | company |
| Overdue clients still active while the switch is on | notice | company, reseller |
| Clients active after their termination date while the switch is on (with a deleted network flagged) | notice | company, reseller |
| Reseller automatic SMS all off | notice, can hide | reseller |
| Tenants whose own report has critical problems or warnings | notice | platform |

"Overdue" and "past termination" count only what the hourly jobs should already have handled (today once the owner's auto-inactive hour has passed, else yesterday).

**API**: `GET /system-health`, `GET /system-health/summary`, `POST /system-health/run`, `POST /system-health/dismissals`, `DELETE /system-health/dismissals/{check}`. Permissions `system-health.access`, `.run`, `.dismiss`: `update:permission` gives them to every company Admin (feature `core`) and every reseller Admin; `ResellerConfigJob` gives them to new resellers. Tables `system_health_reports`, `system_health_dismissals` (migration `2026_12_20_100000`).

**Checks run**
- Backend: `SystemHealthTest` 18 passed (each check, scopes, hide/show, permission 403, platform tenant table). Related suites (permissions, subscription gate, reseller boundary, update:permission, route binding) 169 passed. PHPStan on the new files: clean (one unmatched ignore pattern from the config).
- Frontend: typecheck passes. New unit tests 13 passed (model, finding card, badge). Full suite: 2175 passed, 1 file failed (invoice print settings: times out at 5 s under full-suite load; fails the same way on master, passes alone). Menu test updated for the new item.
- Genfive copy (`isp_mk`, migrated + `update:permission` locally): at the dump time (2026-12-09 22:00, rolled-back run) the report matches the reseller audit exactly: 2 roles with platform permissions; resellers 24/39/40/42 cannot collect; jabed locked; 3 clients without termination date; SMS gaps for 20/23/43 and the company; 518 overdue own clients with the switch off; 7528 overdue but active; 7643 past its date on a deleted network. Run today it also lists ~700 clients due today, because the local scheduler is stopped (production's hourly jobs handle them).
- Browser (Playwright, mk.isp.test, company admin Fardus): page at 1440 px and 390 px (no horizontal overflow), light and dark theme, badge menu, Run now (tiles did not move: 148 px before / during / after), Hide and Show again (notice count 4 → 3 → 4), breadcrumb.

**Not checked**: the reseller and platform pages in a browser (no reseller password locally; `isp_mk` has no platform company). Both are covered by the API tests.

**Production rollout**: migrate, `update:permission`, then `system-health:run` once (or wait for 02:30).

---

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
