# Dashboard PDF previews

PDF actions open a new tab instead of immediately downloading or replacing the dashboard. The browser's own viewer supplies download/print controls. No paid service or PDF viewer dependency is installed. Users who have configured their browser to always download PDFs may still get a download; mobile controls follow that browser's PDF/share UI.

The affected actions are the doctor's welcome pack, FEC reference/manual PDFs, existing certificate links, returned signed copies in admin Documents, and invoice/receipt PDF links both in the list and in the invoice modal. The invoice's existing HTML View action still opens the summary modal; its separate Open PDF action opens the actual PDF. Online registration/consent/consultation forms remain digital portal records.

Preview anchors use `target="_blank"` and `rel="noopener noreferrer"`. They point to protected API routes, not permanent public storage URLs. Signed returns use `/doctor-document-submissions/:id/preview` so a normal anchor opens the tab directly; there is no asynchronous `window.open` popup race and the original dashboard stays in place. Backend account, role, ownership and reviewer checks apply on every request. See the sibling backend's [PDF preview reference](../../fortified-elite-care-backend/docs/pdf-previews.md).

Component tests verify invoice/receipt paths, FEC originals, welcome links, signed-return links, new-tab targets and opener/referrer protection. Frontend and API versions should be deployed together for the new signed-return route. No frontend environment changes are required.
