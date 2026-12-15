# Signed-in devices in Settings

All three dashboards use the shared `SignedInDevices` component inside Settings, immediately before the existing global sign-out action. It calls the cookie-authenticated `GET /auth/sessions` on mount and on Refresh devices. `useLoad` cancels requests on unmount and provides retryable, friendly failure states. There is no periodic polling or external service.

Entries display a browser/OS label, This browser for the current session, and a browser-local sign-in timestamp when known. One entry represents one browser session, so a physical phone/computer can appear more than once. Legacy sessions may have no recoverable browser/date details; the list never fabricates a timestamp. The backend omits inactive, expired and revoked sessions and sends no tokens, token hashes, user IDs or IP addresses.

The component is unmounted during the password/global-logout OTP flow. After a password update it loads again, reflecting the revocation of other sessions. The existing Sign out all devices action still requires email OTP and signs out the current browser too. This change adds a read-only list, not individual session removal.

The API must have migration `20261215170000_session_device_details` before starting its matching build. No new environment keys or dependencies are required. See the sibling [API device/session reference](../../fortified-elite-care-backend/docs/signed-in-devices.md) for storage, derived labels, access checks, the 50-row limit and integration verification.
