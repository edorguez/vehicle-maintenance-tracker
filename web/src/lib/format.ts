const usMileage = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

// A record date is a calendar day, not an instant: format it in UTC so no
// reader's time zone can move "2026-12-08" to the 7th.
const recordDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** docs/domain.md: the app speaks miles and USD for a US owner. */
export function formatMileage(mileage: number): string {
  return usMileage.format(mileage);
}

/** Service-record costs arrive as JSON numbers or string decimals. */
export function formatUsd(amount: number | string): string {
  return usd.format(Number(amount));
}

/** docs/api.md: `performedOn` is `YYYY-MM-DD`. */
export function formatRecordDate(date: string): string {
  return recordDate.format(new Date(`${date}T00:00:00Z`));
}
