const USD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** Dollar display for the US calculators, to the nearest dollar. Rounding happens only here. */
export function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return "$0";
  const rounded = Math.round(value);
  return USD.format(rounded === 0 ? 0 : rounded);
}
