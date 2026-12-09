export function formatMoney(
  paise: number,
  currencySymbol = "₹"
): string {
  const rupees = Math.round(paise) / 100;
  const formatted = Number.isInteger(rupees)
    ? rupees.toLocaleString("en-IN")
    : rupees.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
  return `${currencySymbol}${formatted}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export interface CustomChoice {
  label: string;
  value: string;
  priceDeltaPaise?: number;
  hex?: string;
}

export function safeParseChoices(jsonStr: string | null | undefined): CustomChoice[] {
  if (!jsonStr) return [];
  try {
    const parsed = JSON.parse(jsonStr);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
