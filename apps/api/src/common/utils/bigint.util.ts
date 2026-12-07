export function toSafeNumber(value: bigint | number | string | { toNumber?: () => number } | null | undefined): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Number(value) || 0;
  if (typeof value === 'object' && typeof value.toNumber === 'function') {
    return value.toNumber();
  }
  return Number(value) || 0;
}

export function toNullableNumber(
  value: bigint | number | string | { toNumber?: () => number } | null | undefined,
): number | null {
  if (value === null || value === undefined) return null;
  return toSafeNumber(value);
}
