import { adminConsolePath, isAppRoute } from "./routes";
export function authReturnPath(value: unknown, admin: boolean) {
  if (
    !admin &&
    typeof value === "string" &&
    value.startsWith("/portal/payments/return?")
  ) {
    const url = new URL(value, "https://fec.invalid");
    const reference =
      url.searchParams.get("reference") ?? url.searchParams.get("trxref");
    if (
      url.hash ||
      url.pathname !== "/portal/payments/return" ||
      [...url.searchParams.keys()].some(
        (key) => !["reference", "trxref"].includes(key),
      ) ||
      !reference ||
      !/^FEC-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(
        reference,
      )
    )
      return undefined;
    return "/portal/payments/return?reference=" + encodeURIComponent(reference);
  }
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.includes("?") ||
    value.includes("#")
  )
    return undefined;
  if (admin)
    return (value.startsWith(adminConsolePath + "/enrolments/") ||
      value === adminConsolePath + "/doctor-payments") &&
      isAppRoute(value, "admin")
      ? value
      : undefined;
  return value.startsWith("/portal") && isAppRoute(value, "dashboard")
    ? value
    : undefined;
}
