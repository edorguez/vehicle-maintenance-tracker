const usMileage = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** docs/domain.md: the app speaks miles and USD for a US owner. */
export function formatMileage(mileage: number): string {
  return usMileage.format(mileage);
}
