/**
 * Integer-paise currency utilities.
 * Keeps all financial calculations in integer paise (₹100.00 = 10000).
 * Replace formatPaise implementation with Kavya's lib/formatters.ts when available.
 */

export function formatPaise(paise: number): string {
  if (!Number.isFinite(paise)) {
    return "₹0.00";
  }

  const safePaise = Math.trunc(paise);
  const sign = safePaise < 0 ? "-" : "";
  const absPaise = Math.abs(safePaise);
  const rupees = Math.floor(absPaise / 100);
  const remPaise = absPaise % 100;

  const formattedRupees = rupees.toLocaleString("en-IN");
  const formattedPaise = String(remPaise).padStart(2, "0");

  return `${sign}₹${formattedRupees}.${formattedPaise}`;
}

export function sumPaise(amounts: readonly number[]): number {
  let total = 0;
  for (const amount of amounts) {
    if (!Number.isInteger(amount)) {
      throw new Error(`Expected integer paise amount, received: ${amount}`);
    }
    total += amount;
  }
  return total;
}

/**
 * Splits totalPaise across `count` shares as evenly as possible.
 * Remainder paise go one by one to the first shares so sum(shares) === totalPaise.
 */
export function splitPaiseEqually(totalPaise: number, count: number): number[] {
  if (!Number.isInteger(totalPaise) || totalPaise < 0) {
    throw new Error("totalPaise must be a non-negative integer");
  }
  if (!Number.isInteger(count) || count <= 0) {
    throw new Error("Split count must be a positive integer");
  }

  const base = Math.floor(totalPaise / count);
  const remainder = totalPaise % count;

  return Array.from({ length: count }, (_, index) =>
    index < remainder ? base + 1 : base
  );
}

/**
 * Parses a decimal rupee string (e.g. "250.50") into integer paise without floating-point math.
 * Returns null if the input is not a valid non-negative rupee amount with up to 2 decimals.
 */
export function parseRupeesToPaise(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(trimmed);
  if (!match) {
    return null;
  }

  const rupeesPart = Number.parseInt(match[1], 10);
  const paiseStr = (match[2] ?? "").padEnd(2, "0");
  const paisePart = Number.parseInt(paiseStr, 10);

  const result = rupeesPart * 100 + paisePart;
  if (!Number.isSafeInteger(result)) {
    return null;
  }
  return result;
}
