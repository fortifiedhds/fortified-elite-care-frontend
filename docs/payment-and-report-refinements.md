# Report choices, payment modals and notification actions — 3 December 2026

## Registration preferences

The existing report-recipient field now uses checkboxes, allowing several existing categories to be selected. Client only is presented as Client. Older single selections remain selected, including drafts retained in memory. Other recipient remains visible when Other is among the choices. No recipient email-address questions or other new fields were added to registration.

Registration preferences do not grant access or send reports. Care Permissions records sharing consent and named telephone contacts separately. Automatic report delivery and recipient email collection remain outside this change. See the backend's [compatibility and sharing notes](../../fortified-elite-care-backend/docs/report-preferences-and-invoice-periods.md).

## Invoice and receipt modal

View invoice/receipt now opens `InvoicePreview` through the shared native `Modal` component, immediately above the page. It no longer inserts a section below the invoice list. Download remains a separate action targeting the authenticated PDF endpoint.

The modal is named by its heading, puts focus on Close, uses the browser's modal top layer, locks background scrolling and restores focus to the opening button after dismissal. Close, native Escape/cancel and backdrop click dismiss it; content clicks do not. Its content scrolls within the viewport and the close header remains visible. The browser supplies focus containment and background inertness; unit tests emulate jsdom's missing dialog open/close methods rather than claiming a full browser test.

The preview shows the invoice/receipt reference, package, billing period, due date, total, payment status, payment date/method when recorded and next invoice date for confirmed receipts. Upcoming invoices explicitly show month/year through the period and due date. `billing-dates.ts` uses calendar dates for boundaries and Africa/Lagos for billing instants, avoiding a previous-UTC-day display around midnight. Period end is exclusive in storage and inclusive in the displayed range. Start-only historical records remain readable.

## Notification actions

Inbox rows use a dedicated stylesheet rather than the generic list-row layout. Message text is 1 px smaller and can wrap within a flexible, zero-minimum-width area. Mark as read has a non-shrinking, single-line layout. At widths below 560 px it moves below the message at its natural width. Full message content is retained; nothing is truncated.

## Parent-company website

The company name in the shared public footer links to https://www.fortifiedhds.com/ in a new tab. It retains the supplied RC number, includes an accessible new-tab label, and uses `noopener noreferrer`.

## Verification

`test/unit/payment-preview-reporting.test.tsx` covers modal opening, receipt/invoice state, due/period dates, close/cancel/backdrop behaviour, focus/scroll restoration, PDF links, legacy/multiple report choices, and the long-message action with computed non-shrinking styles. Backend tests cover persistence, validation and complete renewal periods. Native dialog behaviour and small-screen presentation remain appropriate staging browser smoke checks.

Verified on Node 22.22: all 223 frontend unit/component tests passed. The production build, Cloudflare hosting output, formatting, UTF-8 and Git whitespace checks passed. The footer attribution test checks the website destination and safe new-tab attributes. Native browser smoke checks remain outstanding as described above.

Deploy the matching backend first, then the frontend. There is no new environment setting or schema migration for these refinements.
