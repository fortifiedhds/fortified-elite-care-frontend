export function billingDate(value: string) {
  const calendarDate = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(calendarDate ? value + "T12:00:00Z" : value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: calendarDate ? "UTC" : "Africa/Lagos",
  }).format(date);
}

export function billingPeriod(start?: string | null, end?: string | null) {
  if (!start || !billingDate(start)) return "One month, starting after payment";
  if (end && /^\d{4}-\d{2}-\d{2}$/.test(end) && end > start) {
    const last = new Date(end + "T12:00:00Z");
    if (Number.isFinite(last.getTime())) {
      last.setUTCDate(last.getUTCDate() - 1);
      return `${billingDate(start)} – ${billingDate(last.toISOString().slice(0, 10))}`;
    }
  }
  return `Starts ${billingDate(start)}`;
}
