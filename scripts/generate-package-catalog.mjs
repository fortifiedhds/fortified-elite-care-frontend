import { copyFileSync } from "node:fs";
copyFileSync(
  new URL(
    "../../fortified-elite-care-backend/resources/package-pricing.json",
    import.meta.url,
  ),
  new URL("../src/features/billing/package-pricing.json", import.meta.url),
);
