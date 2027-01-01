export function walletMoney(kobo: string) {
  const value = BigInt(kobo),
    absolute = value < 0n ? -value : value;
  return (
    (value < 0n ? "-" : "") +
    "₦" +
    new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 }).format(
      absolute / 100n,
    ) +
    "." +
    String(absolute % 100n).padStart(2, "0")
  );
}
export function walletDate(date: string) {
  return new Date(date).toLocaleString("en-NG", {
    timeZone: "Africa/Lagos",
    dateStyle: "medium",
    timeStyle: "short",
  });
}
export function walletLabel(status: string) {
  return (
    (
      {
        AWAITING_APPROVAL: "Awaiting FEC approval",
        MANUAL_PENDING: "Bank transfer in progress",
        PROCESSING: "Processing with Paystack",
        REVIEW_REQUIRED: "Being checked by FEC",
        SUCCESS: "Paid",
        FAILED: "Failed · funds returned",
        REJECTED: "Declined · funds returned",
        REVERSED: "Reversed · funds returned",
        VISIT_CREDIT: "Visit earnings",
        MANUAL_CREDIT: "Additional credit",
        WITHDRAWAL_RESERVED: "Withdrawal reserved",
        PAYOUT_COMPLETED: "Withdrawal paid",
        PAYOUT_RETURNED: "Funds returned",
        OPEN: "Under review",
        CONFIRMED_UNPAID: "Funds returned after review",
        PAYMENT_CONFIRMED: "Payment confirmed after review",
      } as Record<string, string>
    )[status] ?? status.replaceAll("_", " ").toLowerCase()
  );
}
